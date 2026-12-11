/**
 * The CDN-cached public pages, against a running PRODUCTION build (not testing mode, which renders
 * everything per request). Run with `npm run test:cached-pages`; skipped everywhere else.
 *
 *  1. A signed-out request can never receive a signed-in render. A signed-in reader asks for each
 *     page first, so their request is the one that fills the cache; a signed-out request must then
 *     get a page with nothing of theirs in it.
 *  2. Publishing, editing and unpublishing show on the very next request, not a day later.
 *
 * It writes to the database, so it only runs against the disposable local one the script sets up.
 */
import { beforeAll, describe, expect, it } from 'vitest'

const BASE = process.env.CACHED_PAGES_BASE_URL
const ONE_DAY = 's-maxage=86400'

async function signIn(email: string, password: string) {
  const jar = new Map<string, string>()
  const keep = (response: Response) => {
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';')
      jar.set(pair.slice(0, pair.indexOf('=')), pair.slice(pair.indexOf('=') + 1))
    }
  }
  const cookie = () => [...jar].map(([name, value]) => `${name}=${value}`).join('; ')
  const csrf = await fetch(`${BASE}/api/auth/csrf`)
  keep(csrf)
  const { csrfToken } = await csrf.json()
  keep(await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookie() },
    body: new URLSearchParams({ csrfToken, email, password, json: 'true' }),
  }))
  const session = await (await fetch(`${BASE}/api/auth/session`, { headers: { cookie: cookie() } })).json()
  if (!session.user) throw new Error(`could not sign in as ${email}`)
  return { cookie: cookie(), user: session.user as { id: string; name: string; email: string } }
}

async function get(path: string, headers: Record<string, string> = {}) {
  const response = await fetch(`${BASE}${path}`, { headers, redirect: 'manual' })
  return {
    status: response.status,
    cache: response.headers.get('x-nextjs-cache'),
    cacheControl: response.headers.get('cache-control') ?? '',
    body: await response.text(),
  }
}

describe.skipIf(!BASE)('cached public pages on a production build', () => {
  let cached: string[]
  let filtered: string[]
  let reader: Awaited<ReturnType<typeof signIn>>

  beforeAll(async () => {
    reader = await signIn('reader.alice@consilium.test', 'reader1234')
    const sitemap = (await get('/sitemap.xml')).body
    const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname)
    const first = (prefix: string) => {
      const path = paths.find((p) => p.startsWith(prefix))
      if (!path) throw new Error(`no ${prefix} page in the sitemap`)
      return path
    }
    const author = first('/author/')
    cached = ['/', '/?category=news', first('/articles/'), '/category/news', '/team', '/archive', author]
    filtered = ['/archive?q=the', '/archive?category=news', '/archive?page=2', `${author}?category=news`]
  }, 60_000)

  it('serves one shared copy, filled by a signed-in request, with nothing of theirs in it', async () => {
    for (const path of cached) {
      const signedIn = await get(path, { cookie: reader.cookie })
      const signedOut = await get(path)
      expect(signedIn.status, path).toBe(200)
      expect(signedIn.cache, `${path}: the signed-in request should be the one that fills the cache`).toBe('MISS')
      expect(signedOut.cache, path).toBe('HIT')
      expect(signedOut.cacheControl, path).toContain(ONE_DAY)
      expect(signedOut.body, path).toBe(signedIn.body)
      for (const secret of [reader.user.id, reader.user.email, reader.user.name]) {
        expect(signedOut.body, `${path} contains the signed-in reader`).not.toContain(secret)
      }
    }
  }, 120_000)

  it('renders filtered views per request, still with nothing about the viewer', async () => {
    for (const path of filtered) {
      const signedIn = await get(path, { cookie: reader.cookie })
      const signedOut = await get(path)
      expect(signedOut.status, path).toBe(200)
      expect(signedOut.cacheControl, path).toContain('no-store')
      for (const response of [signedIn, signedOut]) {
        expect(response.body, path).not.toContain(reader.user.email)
      }
    }
  }, 60_000)

  it('filtered views really are filtered', async () => {
    const none = await get('/archive?q=zzzz-no-such-article')
    expect(none.body).toContain('Clear Filters')
    expect((await get('/archive')).body).not.toContain('Clear Filters')
  })

  it('publish, edit and unpublish show on the next request', async () => {
    const admin = await signIn('admin@theconsilium.com', 'consilium2024')
    const send = async (method: string, path: string, body: unknown) => {
      const response = await fetch(`${BASE}${path}`, {
        method,
        headers: { cookie: admin.cookie, 'content-type': 'application/json', origin: BASE! },
        body: JSON.stringify(body),
      })
      const json = await response.json()
      expect(response.ok, `${method} ${path}: ${JSON.stringify(json)}`).toBe(true)
      return json
    }
    const news = (await (await fetch(`${BASE}/api/articles?category=news&take=1`)).json())[0].category
    const author = `/author/${admin.user.id}`
    const lists = ['/', '/category/news', '/archive', author]
    const stamp = Date.now()
    const title = `Cache check ${stamp}`
    const edited = `Cache check edited ${stamp}`

    // Warm every list, so each assertion below is about a copy that already existed.
    for (const path of lists) await get(path)
    for (const path of lists) expect((await get(path)).body, path).not.toContain(title)

    const article = await send('POST', '/api/articles', {
      title,
      content: '<p>Checking that cached pages refresh.</p>',
      excerpt: 'Cache check.',
      categoryId: news.id,
      status: 'PUBLISHED',
    })
    for (const path of lists) expect((await get(path)).body, `published: ${path}`).toContain(title)
    const page = `/articles/${article.slug}`
    expect((await get(page)).body).toContain(title)

    await send('PUT', `/api/articles/${article.id}`, { title: edited, editKind: 'COPY_EDIT' })
    for (const path of [...lists, page]) expect((await get(path)).body, `edited: ${path}`).toContain(edited)

    await send('PUT', `/api/articles/${article.id}`, { status: 'DRAFT', publicationIntent: true })
    for (const path of lists) expect((await get(path)).body, `unpublished: ${path}`).not.toContain(edited)
    expect((await get(page)).status).toBe(404)
  }, 120_000)

  it('hiding a team card shows on /team on the next request', async () => {
    const admin = await signIn('admin@theconsilium.com', 'consilium2024')
    const name = `Cache Check Person ${Date.now()}`
    const send = async (method: string, path: string, body: unknown) => {
      const response = await fetch(`${BASE}${path}`, {
        method,
        headers: { cookie: admin.cookie, 'content-type': 'application/json', origin: BASE! },
        body: JSON.stringify(body),
      })
      const json = await response.json()
      expect(response.ok, `${method} ${path}: ${JSON.stringify(json)}`).toBe(true)
      return json
    }
    await get('/team')
    expect((await get('/team')).body).not.toContain(name)
    const card = await send('POST', '/api/team', { name, role: 'Writer', publicTier: 'writer', bio: 'A test card.', visible: true })
    expect((await get('/team')).body, 'added').toContain(name)
    await send('POST', `/api/admin/team-cards/${card.id}/visibility`, { visible: false })
    expect((await get('/team')).body, 'hidden').not.toContain(name)
  }, 60_000)
})
