import { test, expect, type Browser, type BrowserContext, type Page } from '@playwright/test'
import {
  PASSWORD,
  closeDb,
  db,
  email,
  resetTeamFixtures,
  type AccountKey,
} from './helpers/teamFixtures'
import { ArticleEditorPage, hydrated } from './helpers/workflow'
import { makePng, watch } from './helpers/e2eUtils'

/**
 * Team Profile, end to end, in a real browser against a production build, a local
 * Postgres and a local Supabase-Storage-compatible server. Run through
 * scripts/run-e2e.sh (it builds the app against those). Enabled in default CI.
 * Tests run in order and share scoped fixture state.
 */
test.describe.configure({ mode: 'serial' })

const STORAGE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:54321'

let ids: Record<AccountKey, string>

test.beforeAll(async () => {
  ids = await resetTeamFixtures()
})
test.afterAll(closeDb)

// ── helpers ────────────────────────────────────────────────────────────────────

async function loginAs(
  browser: Browser,
  key: AccountKey,
  options: { viewport?: { width: number; height: number } } = {},
): Promise<{ context: BrowserContext; page: Page; errors: string[] }> {
  const context = await browser.newContext({ baseURL: process.env.E2E_BASE_URL, ...options })
  const page = await context.newPage()
  const errors = watch(page)
  await page.goto('/editorial/login')
  await page.locator('input[type="email"]').fill(email(key))
  await page.locator('input[type="password"]').fill(PASSWORD)
  await page.locator('button[type="submit"]').click()
  // NOT /editorial/ in general — that also matches /editorial/login itself.
  await page.waitForURL((url) => url.pathname.startsWith('/editorial') && !url.pathname.includes('/login'), { timeout: 20_000 })
  return { context, page, errors }
}

const cardCount = (userId: string) => db().teamMember.count({ where: { userId } })
/** What an administrator does to put a card on the page: show it (the default title stays). */
const publish = (userId: string) => db().teamMember.update({ where: { userId }, data: { isActive: true } })
const storageObjects = async (): Promise<{ key: string }[]> => (await fetch(`${STORAGE_URL}/__objects`)).json()
const sidebarLink = (page: Page) => page.getByRole('link', { name: 'Team Profile' })

async function openProfile(page: Page) {
  await page.goto('/editorial/team-profile')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
}

// ── who sees it ────────────────────────────────────────────────────────────────

test.describe('access by role', () => {
  for (const key of ['writer', 'editor', 'growth'] as const) {
    test(`${key} sees Team Profile in the portal sidebar and can open it`, async ({ browser }) => {
      const { context, page, errors } = await loginAs(browser, key)
      await expect(sidebarLink(page)).toBeVisible()
      await sidebarLink(page).click()
      await expect(page).toHaveURL(/\/editorial\/team-profile$/)
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your team profile')
      expect(errors).toEqual([])
      await context.close()
    })
  }

  test('admin without an appointment gets an explanation, not a form', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'admin')
    await expect(sidebarLink(page)).toHaveCount(1)
    await openProfile(page)
    await expect(page.locator('p[role="alert"]')).toContainText(/no assigned public appointment/)
    await expect(page.locator('form')).toHaveCount(0)
    await context.close()
  })

  test('a reader cannot enter the portal at all', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'reader')
    await page.goto('/editorial/team-profile')
    await expect(page.getByText('Access Denied')).toBeVisible()
    await expect(page.locator('form')).toHaveCount(0)
    await context.close()
  })

  test('an account with no name gets an empty name field and cannot save until one is entered', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'noname')
    await openProfile(page)
    await expect(page.getByLabel('Name shown on the page')).toHaveValue('')
    await page.getByLabel('Description').fill('Hello.')
    await page.getByRole('button', { name: 'Create profile' }).click()
    await expect(page.locator('p[role="status"]')).toContainText('Enter the name you want shown')
    expect(await cardCount(ids.noname)).toBe(0)
    await page.getByLabel('Name shown on the page').fill('Nora Noname')
    await page.getByRole('button', { name: 'Create profile' }).click()
    await expect(page.locator('p[role="status"]')).toContainText('has been saved')
    expect(await db().teamMember.findUniqueOrThrow({ where: { userId: ids.noname } })).toMatchObject({ name: 'Nora Noname', isActive: false })
    await db().teamMember.delete({ where: { userId: ids.noname } })
    await context.close()
  })
})

// ── the create → edit flow ────────────────────────────────────────────────────

test.describe('writer: create then edit', () => {
  let context: BrowserContext
  let page: Page
  let errors: string[]

  test.beforeAll(async ({ browser }) => {
    ;({ context, page, errors } = await loginAs(browser, 'writer'))
  })
  test.afterAll(async () => {
    await context.close()
  })

  test('create state: the name is editable; the public title is read-only text, with no picker', async () => {
    await openProfile(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your team profile')
    await expect(page.getByLabel('Name shown on the page')).toHaveValue('Wendy Writer')
    await expect(page.locator('form').getByText('Writer', { exact: true })).toBeVisible()
    await expect(page.locator('form').getByText('Set by an administrator')).toBeVisible()
    // Nothing for the user to edit or choose:
    await expect(page.locator('select')).toHaveCount(0)
    await expect(page.locator('input[value="Writing"]')).toHaveCount(0)
    await expect(page.locator('input:not([type="file"]):not([type="hidden"])')).toHaveCount(1) // only the name
    await expect(page.getByRole('button', { name: 'Create profile' })).toBeEnabled()
    // placeholder, not a broken image
    await expect(page.locator('form img')).toHaveCount(0)
    await expect(page.locator('form').getByText('WW', { exact: true })).toBeVisible()
  })

  test('the description counter tracks input and the field stops at the limit', async () => {
    const bio = page.getByLabel('Description')
    await expect(page.locator('form').getByText('0/600')).toBeVisible()
    await bio.fill('Hello there')
    await expect(page.locator('form').getByText('11/600')).toBeVisible()
    await bio.fill('x'.repeat(700))
    await expect(page.locator('form').getByText('600/600')).toBeVisible()
    await expect(bio).toHaveValue('x'.repeat(600))
    await bio.fill('')
  })

  test('photo validation: an oversize file is refused in the browser, with a clear message', async () => {
    const big = Buffer.concat([makePng(), Buffer.alloc(4 * 1024 * 1024)])
    const before = (await storageObjects()).length
    await page.setInputFiles('#tp-photo', { name: 'big.png', mimeType: 'image/png', buffer: big })
    await expect(page.getByRole('status')).toContainText('too large (max 4 MB)')
    await expect(page.getByRole('button', { name: 'Remove' })).toHaveCount(0)
    expect((await storageObjects()).length).toBe(before)
    expect(await cardCount(ids.writer)).toBe(0)
  })

  test('photo validation: a non-image with an image name is refused by the server', async () => {
    await page.setInputFiles('#tp-photo', { name: 'evil.png', mimeType: 'image/png', buffer: Buffer.from('<svg onload=alert(1)>') })
    await page.getByLabel('Description').fill('should not be saved')
    await page.getByRole('button', { name: 'Create profile' }).click()
    // The team photo is also the account photo, so it follows the account photo types.
    await expect(page.getByRole('status')).toContainText('JPEG, PNG or WebP')
    expect(await cardCount(ids.writer)).toBe(0)
    expect((await storageObjects()).filter((o) => o.key.startsWith(`avatars/${ids.writer}/`))).toHaveLength(0)
  })

  test('selecting a photo previews it, and Remove clears the selection', async () => {
    await page.setInputFiles('#tp-photo', { name: 'me.png', mimeType: 'image/png', buffer: makePng() })
    await expect(page.getByAltText('New profile photo preview')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible()
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(page.getByAltText('New profile photo preview')).toHaveCount(0)
    await expect(page.locator('form').getByText('WW', { exact: true })).toBeVisible()
  })

  test('saving locks the form, a double-click sends ONE request, and one card exists', async () => {
    await page.reload()
    await page.route('**/api/team-profile', async (route) => {
      await new Promise((r) => setTimeout(r, 700)) // hold the response so the saving state is observable
      await route.continue()
    })
    const puts: string[] = []
    page.on('request', (r) => r.method() === 'PUT' && r.url().includes('/api/team-profile') && puts.push(r.url()))

    await page.setInputFiles('#tp-photo', { name: 'me.png', mimeType: 'image/png', buffer: makePng() })
    await page.getByLabel('Description').fill('I cover monetary policy.')
    const save = page.getByRole('button', { name: 'Create profile' })
    await save.dblclick()

    await expect(page.getByRole('button', { name: 'Saving…' })).toBeDisabled()
    await expect(page.getByLabel('Description')).toBeDisabled()
    await expect(page.getByRole('status')).toContainText('has been saved')
    await page.unroute('**/api/team-profile')
    // …and it stays: the refresh the form triggers must not remount it and wipe the message.
    await page.waitForTimeout(1200)
    await expect(page.getByRole('status')).toContainText('has been saved')

    expect(puts).toHaveLength(1)
    expect(await cardCount(ids.writer)).toBe(1)
    expect(await db().teamMember.count({ where: { name: 'Wendy Writer' } })).toBe(1)
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled()
    // the page reflects the persisted profile straight away — no manual refresh needed
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')
  })

  test('after a refresh the persisted profile is shown in the edit state', async () => {
    await page.reload()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')
    await expect(page.getByLabel('Description')).toHaveValue('I cover monetary policy.')
    await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create profile' })).toHaveCount(0)
    const img = page.locator('form img').first()
    await expect(img).toBeVisible()
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
  })

  test('editing the description updates the same row', async () => {
    const before = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    await page.getByLabel('Description').fill('Now I cover fiscal policy.')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    const after = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    expect(after.id).toBe(before.id)
    expect(after.bio).toBe('Now I cover fiscal policy.')
    expect(after.image).toBe(before.image)
    expect(await cardCount(ids.writer)).toBe(1)
  })

  test('replacing the photo stores the new file and deletes the old one', async () => {
    const before = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    await page.setInputFiles('#tp-photo', { name: 'new.png', mimeType: 'image/png', buffer: makePng(64, [20, 90, 200]) })
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    const after = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    expect(after.image).not.toBe(before.image)
    expect((await fetch(after.image!)).status).toBe(200)
    expect((await fetch(before.image!)).status).toBe(404)
    expect((await storageObjects()).filter((o) => o.key.startsWith(`avatars/${ids.writer}/`))).toHaveLength(1)
  })

  test('the public page shows them once, under Writers, with a rendered photo', async ({ browser }) => {
    // Hidden until an administrator shows the card.
    await publish(ids.writer)
    const anon = await browser.newContext({ baseURL: process.env.E2E_BASE_URL })
    const pub = await anon.newPage()
    const pubErrors = watch(pub)
    await pub.goto('/team')
    const writers = pub.locator('section[aria-labelledby="team-writers"]')
    await expect(writers.getByRole('heading', { level: 3, name: 'Wendy Writer' })).toHaveCount(1)
    await expect(pub.getByRole('heading', { level: 3, name: 'Wendy Writer' })).toHaveCount(1)
    // `.group` is the card. `:visible` matters: while Next streams the page, a hidden
    // copy of the server HTML briefly coexists with the live tree (then is removed).
    const img = writers.locator('div.group img[alt^="Wendy Writer"]:visible')
    await img.scrollIntoViewIfNeeded()
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true)
    expect(pubErrors).toEqual([])
    await anon.close()
  })

  test('removing the photo clears it everywhere and the card falls back to initials', async ({ browser }) => {
    const before = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    await page.reload()
    await page.getByRole('button', { name: 'Remove' }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    expect((await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })).image).toBeNull()
    expect((await fetch(before.image!)).status).toBe(404)

    const anon = await browser.newContext({ baseURL: process.env.E2E_BASE_URL })
    const pub = await anon.newPage()
    await pub.goto('/team')
    const card = pub.locator('section[aria-labelledby="team-writers"]').locator('div.group', { has: pub.getByRole('heading', { name: 'Wendy Writer' }) })
    await expect(card.getByText('WW')).toBeVisible()
    await expect(card.locator('img')).toHaveCount(0)
    await anon.close()
    // and restore a photo for the later public-page assertions
    await page.setInputFiles('#tp-photo', { name: 'again.png', mimeType: 'image/png', buffer: makePng(64, [40, 160, 90]) })
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
  })

  test('no console errors or page exceptions occurred during the whole flow', () => {
    // The one entry allowed is the browser's own log of the deliberate 400 from the
    // non-image upload test above; anything else — or a second one — fails.
    expect(errors).toEqual([
      'Failed to load resource: the server responded with a status of 400 (Bad Request) @ ' +
        `${process.env.E2E_BASE_URL}/api/team-profile`,
    ])
  })
})

// ── editor / growth ───────────────────────────────────────────────────────────

test.describe('other teams', () => {
  test('two tabs creating at the same moment still produce exactly one card', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'editor')
    const second = await context.newPage()
    await openProfile(page)
    await openProfile(second)
    await expect(page.locator('form').getByText('Editor', { exact: true })).toBeVisible()
    await page.getByLabel('Description').fill('Tab one')
    await second.getByLabel('Description').fill('Tab two')
    await Promise.all([
      page.getByRole('button', { name: 'Create profile' }).click(),
      second.getByRole('button', { name: 'Create profile' }).click(),
    ])
    // One card, whichever tab wins. The other tab started from the same (empty) description, so its
    // save is refused as stale instead of silently replacing what the first tab just saved.
    const outcome = async (tab: typeof page) => {
      await expect(tab.getByRole('status')).toContainText(/has been saved|changed since this page was opened/)
      return (await tab.getByRole('status').textContent()) ?? ''
    }
    const results = await Promise.all([outcome(page), outcome(second)])
    expect(results.filter((text) => text.includes('has been saved'))).toHaveLength(1)
    expect(results.filter((text) => text.includes('changed since this page was opened'))).toHaveLength(1)
    expect(await cardCount(ids.editor)).toBe(1)
    expect(await db().teamMember.count({ where: { name: 'Edgar Editor' } })).toBe(1)
    const winner = results[0].includes('has been saved') ? 'Tab one' : 'Tab two'
    expect((await db().teamMember.findUniqueOrThrow({ where: { userId: ids.editor } })).bio).toBe(winner)
    expect((await db().user.findUniqueOrThrow({ where: { id: ids.editor } })).bio).toBe(winner)
    await publish(ids.editor)
    await context.close()
  })

  test('growth creates a card that appears in Growth & Communications', async ({ browser }) => {
    const { context, page, errors } = await loginAs(browser, 'growth')
    await openProfile(page)
    await expect(page.locator('form').getByText('Growth & Communications', { exact: true })).toBeVisible()
    await page.getByLabel('Description').fill('I run our newsletter and socials.')
    await page.getByRole('button', { name: 'Create profile' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    expect(await cardCount(ids.growth)).toBe(1)
    await publish(ids.growth)
    expect(errors).toEqual([])
    await context.close()
  })
})

// ── people who already have a card ────────────────────────────────────────────

test.describe('existing members', () => {
  test('a legacy card with no email is NOT duplicated: the member is told to ask an admin', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'legacy')
    await openProfile(page)
    await expect(page.locator('p[role="alert"]')).toContainText(/already exists but isn.t linked/)
    await expect(page.locator('form')).toHaveCount(0)

    // and the API refuses too, if someone calls it directly
    const res = await page.request.put('/api/team-profile', { multipart: { bio: 'duplicate attempt' } })
    expect(res.status()).toBe(409)
    expect((await res.json()).code).toBe('LEGACY_CARD_NEEDS_LINK')
    expect(await cardCount(ids.legacy)).toBe(0)
    expect(await db().teamMember.count({ where: { name: 'Lena Legacy' } })).toBe(1)
    await context.close()
  })

  test('a card carrying the member’s email opens in the edit state, prefilled, and saving adopts it', async ({ browser }) => {
    const legacyCard = await db().teamMember.findFirstOrThrow({ where: { email: email('adopt') } })
    const { context, page } = await loginAs(browser, 'adopt')
    await openProfile(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')
    await expect(page.getByLabel('Description')).toHaveValue('Alan’s old bio.')
    await page.getByLabel('Description').fill('Alan’s new bio.')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    const rows = await db().teamMember.findMany({ where: { userId: ids.adopt } })
    expect(rows.map((r) => r.id)).toEqual([legacyCard.id])
    expect(rows[0]).toMatchObject({ role: 'Writer', order: 21, bio: 'Alan’s new bio.' })
    await context.close()
  })

  test('an already-linked member starts in the edit state', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'linked')
    await openProfile(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')
    await expect(page.getByLabel('Description')).toHaveValue('Linda’s existing bio.')
    await expect(page.locator('form img').first()).toBeVisible()
    await context.close()
  })
})

// ── admin linking, in the browser ─────────────────────────────────────────────

test.describe('admin: Linked account control', () => {
  test('offers eligible staff including Admin accounts, and linking makes the member edit their card', async ({ browser }) => {
    const card = await db().teamMember.findFirstOrThrow({ where: { name: 'Lena Legacy', userId: null } })
    const { context, page } = await loginAs(browser, 'admin')
    await page.goto('/editorial/members')
    const unowned = page.getByTestId(`card-${card.id}`)
    const select = unowned.getByLabel('Assign Lena Legacy to an account')

    const options = await select.locator('option').allTextContents()
    const joined = options.join('\n')
    expect(joined).toContain(email('legacy'))
    expect(joined).toContain(email('noname')) // a Writer with no card yet
    // Not offered: reader accounts, and accounts that already own a card.
    expect(joined).not.toContain(email('writer'))
    expect(joined).toContain(email('admin'))
    expect(joined).not.toContain(email('reader'))
    expect(joined).not.toContain(email('linked'))

    await select.selectOption(ids.legacy)
    await unowned.getByRole('button', { name: 'Assign', exact: true }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Linked "Lena Legacy"' })).toBeVisible()
    expect((await db().teamMember.findUniqueOrThrow({ where: { id: card.id } })).userId).toBe(ids.legacy)
    await context.close()

    // Lena's first visit now edits that same card.
    const lena = await loginAs(browser, 'legacy')
    await openProfile(lena.page)
    await expect(lena.page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')
    await expect(lena.page.getByLabel('Description')).toHaveValue('Lena’s admin-entered bio.')
    await lena.page.getByLabel('Description').fill('Lena’s own words.')
    await lena.page.getByRole('button', { name: 'Save changes' }).click()
    await expect(lena.page.getByRole('status')).toContainText('has been saved')
    const rows = await db().teamMember.findMany({ where: { userId: ids.legacy } })
    expect(rows.map((r) => r.id)).toEqual([card.id])
    expect(rows[0]).toMatchObject({ role: 'Senior Editor', order: 20, bio: 'Lena’s own words.' })
    expect(await db().teamMember.count({ where: { name: 'Lena Legacy' } })).toBe(1)
    await lena.context.close()
  })

  test('the API permits admin ownership, refuses readers and duplicate ownership', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'admin')
    const card = await db().teamMember.create({ data: { name: 'Throwaway Card', role: 'Writer', order: 99 } })
    const put = (userId: string) =>
      page.request.put(`/api/team/${card.id}`, { data: { name: 'Throwaway Card', role: 'Writer', userId } })
    expect((await put(ids.admin)).status()).toBe(200)
    expect((await put('')).status()).toBe(200)
    expect((await put(ids.reader)).status()).toBe(400)
    expect((await put(ids.writer)).status()).toBe(409) // Wendy already owns a card
    expect((await db().teamMember.findUniqueOrThrow({ where: { id: card.id } })).userId).toBeNull()
    await db().teamMember.delete({ where: { id: card.id } })
    await context.close()
  })
})

// ── the API, called directly ──────────────────────────────────────────────────

test.describe('API authorisation', () => {
  test('an unauthenticated caller cannot modify anything', async ({ playwright }) => {
    const anon = await playwright.request.newContext({ baseURL: process.env.E2E_BASE_URL })
    const before = await db().teamMember.count()
    const res = await anon.put('/api/team-profile', { multipart: { bio: 'x' } })
    expect(res.status()).toBe(401)
    expect(await db().teamMember.count()).toBe(before)
    await anon.dispose()
  })

  for (const key of ['reader', 'admin'] as const) {
    test(`a ${key} account is refused`, async ({ browser }) => {
      const { context, page } = await loginAs(browser, key)
      const res = await page.request.put('/api/team-profile', { multipart: { bio: 'x' } })
      expect(res.status()).toBe(403)
      expect(await cardCount(ids[key])).toBe(0)
      await context.close()
    })
  }

  test('forged userId / team / role / placement fields are rejected and change nothing about anyone', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'writer')
    const editorBefore = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.editor } })
    const writerBefore = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })
    const res = await page.request.put('/api/team-profile', {
      multipart: { bio: 'forged', team: 'editorial', role: 'EDITOR', publicTier: 'editor_in_chief', userId: ids.editor, order: '-1', isActive: 'false' },
    })
    expect(res.status()).toBe(400)
    expect((await res.json()).code).toBe('FORBIDDEN_FIELD')
    expect(await db().teamMember.findUniqueOrThrow({ where: { userId: ids.editor } })).toEqual(editorBefore)
    expect((await db().user.findUniqueOrThrow({ where: { id: ids.writer } })).role).toBe('WRITER')
    expect(await db().teamMember.findUniqueOrThrow({ where: { userId: ids.writer } })).toEqual(writerBefore)
    await context.close()
  })
})

// ── the public page ───────────────────────────────────────────────────────────

test.describe('public Our Team page', () => {
  test('the ADMIN owner edits the original leading chief card without changing its appointment', async ({ browser }) => {
    test.setTimeout(90_000)
    const original = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.chief } })
    expect((await db().user.findUniqueOrThrow({ where: { id: ids.chief } })).role).toBe('ADMIN')
    const { context, page, errors } = await loginAs(browser, 'chief')
    await openProfile(page)
    await expect(page.locator('form').getByText('Editor-in-Chief', { exact: true })).toBeVisible()
    await expect(page.locator('form select')).toHaveCount(0)
    await page.getByLabel('Description').fill('Chief description edited by its ADMIN owner.')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    const changed = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.chief } })
    expect(changed).toMatchObject({ id: original.id, userId: original.userId, role: 'Editor-in-Chief', order: 1, image: original.image, publicTier: original.publicTier })
    let previousImage: string | null = null
    const colours: [number, number, number][] = [[30, 80, 150], [90, 140, 30]]
    for (const colour of colours) {
      await page.setInputFiles('#tp-photo', { name: 'chief.png', mimeType: 'image/png', buffer: makePng(64, colour) })
      await expect(page.getByAltText('New profile photo preview')).toBeVisible()
      await page.getByRole('button', { name: 'Save changes' }).click()
      await expect(page.getByRole('status')).toContainText('has been saved')
      const saved = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.chief } })
      expect(saved).toMatchObject({ id: original.id, userId: original.userId, role: original.role, order: original.order, publicTier: original.publicTier })
      expect(saved.image).toContain(`/avatars/${ids.chief}/`)
      expect((await fetch(saved.image!)).status).toBe(200)
      if (previousImage) expect((await fetch(previousImage)).status).toBe(404)
      previousImage = saved.image
      await page.reload()
      await expect(page.getByAltText('Your profile photo')).toBeVisible()
      expect(await cardCount(ids.chief)).toBe(1)
      expect((await db().user.findUniqueOrThrow({ where: { id: ids.chief } })).role).toBe('ADMIN')
    }
    await page.getByRole('button', { name: 'Remove', exact: true }).click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    expect((await db().teamMember.findUniqueOrThrow({ where: { userId: ids.chief } })).image).toBeNull()
    expect((await fetch(previousImage!)).status).toBe(404)
    expect((await storageObjects()).filter(object => object.key.startsWith(`avatars/${ids.chief}/`))).toHaveLength(0)
    // Restore only this local fixture's original photo through the real authorised
    // admin endpoint after exercising intentional self-service photo changes.
    const restored = await page.evaluate(async ({ id, image }) => {
      const response = await fetch(`/api/team/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image }) })
      return { status: response.status, member: await response.json() }
    }, { id: original.id, image: original.image })
    expect(restored.status).toBe(200)
    expect(restored.member).toMatchObject({ id: original.id, userId: original.userId, role: original.role, order: original.order, publicTier: original.publicTier, image: original.image })
    await page.goto('/team')
    const card = page.locator(`[data-team-member-id="${original.id}"]:visible`)
    await expect(card).toHaveCount(1)
    await expect(card).toHaveAttribute('data-team-card-variant', 'lead')
    await expect(page.locator('section[aria-labelledby="team-masthead"] [data-team-member-id]').first()).toHaveAttribute('data-team-member-id', original.id)
    await page.getByRole('dialog', { name: 'Cookie consent' }).getByRole('button', { name: 'Decline' }).click()
    await expect(page.getByRole('dialog', { name: 'Cookie consent' })).toHaveCount(0)
    await expect.poll(() => card.evaluate(el => Number(getComputedStyle(el.parentElement!).opacity))).toBe(1)
    await page.screenshot({ path: test.info().outputPath('admin-owned-leading-chief.png'), fullPage: false })
    await card.screenshot({ path: test.info().outputPath('admin-owned-chief-card.png') })
    expect(errors).toEqual([])
    await context.close()
  })

  test('sections are right, every person appears exactly once, and every photo renders', async ({ browser }) => {
    const anon = await browser.newContext({ baseURL: process.env.E2E_BASE_URL })
    const page = await anon.newPage()
    const errors = watch(page)
    await page.goto('/team')
    await page.waitForLoadState('networkidle') // streaming leaves a hidden copy of the HTML until hydration

    // Assert the owned fixture cohort while preserving unrelated members and test runs.
    const fixtures = await db().teamMember.findMany({ where: { OR: [{ id: { startsWith: 'tp-fixture-' } }, { user: { email: { endsWith: '@tp.consilium.test' } } }] }, include: { user: true } })
    const fixtureNames = new Set(fixtures.map(card => card.user?.name ?? card.name))
    const names = async (section: string) =>
      (await page.locator(`section[aria-labelledby="team-${section}"] h3:visible`).allTextContents()).filter(name => fixtureNames.has(name))

    // Public appointments determine placement for linked and legacy cards with no account (their title is all there is to
    // place them by). An untitled member sorts after a titled one — existing behaviour.
    expect(await names('masthead')).toEqual(['Alexander Escala', 'Julia Stepniak', 'Mira Mismatch', 'Lucas Dwyer'])
    // The ADMIN-owned chief leads the masthead; every ordinary Editor shares one row.
    const editorialNames = await names('editorial')
    expect(editorialNames[0]).toBe('Satvik Singla')
    expect([...editorialNames].sort()).toEqual(['Annika Sarawgi', 'Edgar Editor', 'Lena Legacy', 'Linda Linked', 'Sam Hunt', 'Satvik Singla'])
    await expect(page.locator('section[aria-labelledby="team-masthead"] h3:visible', { hasText: 'Alexander Escala' })).toHaveCount(1)
    // Alan is shown under his ACCOUNT name, not the legacy card's old spelling.
    // Additional chiefs follow the leading chief in leadership order.
    expect((await names('writers')).sort()).toEqual(['Alan Adopt', 'Catherine Toh', 'Gurmehar Kaur', 'Wendy Writer', 'Yaoqing Wang', 'Zara Spendiff'])
    await expect(page.locator('[data-team-member-id]', { has: page.getByRole('heading', { name: 'Mira Mismatch', exact: true }) }).getByText('Editor-in-Chief', { exact: true })).toBeVisible()
    expect(await names('growth')).toEqual(['Grace Growth'])
    await expect(page.getByRole('heading', { level: 2, name: 'Growth & Comms' })).toBeVisible()

    // Editor ordering follows the saved display order, with equal styling.
    expect(editorialNames.indexOf('Annika Sarawgi')).toBeLessThan(editorialNames.indexOf('Sam Hunt'))

    await expect(page.locator('main')).not.toContainText(/Senior Editor|Junior Editor/)
    const editorCards = page.locator('section[aria-labelledby="team-editorial"] [data-team-member-id]')
    const classes = await editorCards.evaluateAll(els => els.map(el => el.className))
    expect(new Set(classes).size).toBe(1)
    const sectionIds = await page.locator('section[aria-labelledby^="team-"]').evaluateAll(els => els.map(el => el.getAttribute('aria-labelledby')))
    expect(sectionIds.indexOf('team-growth')).toBeGreaterThan(sectionIds.indexOf('team-writers'))

    const all = await page.locator('section[aria-labelledby^="team-"] h3:visible').allTextContents()
    // Names are not unique identities (independent fixtures may share a name).
    // Every rendered card ID, including unrelated retained records, must be unique.
    const renderedIds = await page.locator('[data-team-member-id]:visible').evaluateAll(els => els.map(el => el.getAttribute('data-team-member-id')))
    expect(renderedIds).toHaveLength(new Set(renderedIds).size)
    expect(renderedIds).toHaveLength(all.length)
    expect(all.filter(name => fixtureNames.has(name))).toHaveLength(17)
    for (const card of fixtures) await expect(page.locator(`[data-team-member-id="${card.id}"]:visible`)).toHaveCount(1)

    // every card photo (legacy /team/*.png and uploaded) really renders
    const imgs = page.locator('section div.group img:visible')
    const count = await imgs.count()
    expect(count).toBeGreaterThanOrEqual(13)
    for (let i = 0; i < count; i++) await imgs.nth(i).scrollIntoViewIfNeeded()
    await expect
      .poll(() => imgs.evaluateAll((els) => (els as HTMLImageElement[]).filter((e) => !(e.complete && e.naturalWidth > 0)).map((e) => e.alt)))
      .toEqual([])
    expect(errors).toEqual([])
    await anon.close()
  })

  test('a permission change preserves placement; suspension hides the card', async ({ browser }) => {
    const anon = await browser.newContext({ baseURL: process.env.E2E_BASE_URL })
    const page = await anon.newPage()
    await page.goto('/team')
    const growthCards = page.locator('section[aria-labelledby="team-growth"] [data-team-member-id]')
    const before = await growthCards.evaluateAll(els => els.map(el => el.getAttribute('data-team-member-id')))
    const own = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.growth } })
    await db().user.update({ where: { id: ids.growth }, data: { isBanned: true } })
    try {
    await page.goto('/team')
    await expect(page.getByRole('heading', { level: 3, name: 'Grace Growth' })).toHaveCount(0)
    expect(await growthCards.evaluateAll(els => els.map(el => el.getAttribute('data-team-member-id')))).toEqual(before.filter(id => id !== own.id))
    await expect(page.locator('section[aria-labelledby="team-growth"]')).toHaveCount(1)
    } finally { await db().user.update({ where: { id: ids.growth }, data: { isBanned: false } }) }
    await page.goto('/team')
    await expect(page.getByRole('heading', { level: 3, name: 'Grace Growth' })).toHaveCount(1)
    await anon.close()
  })

  test('the public team API does not leak account links', async ({ request }) => {
    const rows = (await (await request.get('/api/team')).json()) as Record<string, unknown>[]
    expect(rows.length).toBeGreaterThan(10)
    for (const row of rows) expect(row).not.toHaveProperty('userId')
  })

  test('public author labels use assigned appointments, never website permissions', async ({ browser }) => {
    const anon = await browser.newContext({ baseURL: process.env.E2E_BASE_URL })
    const page = await anon.newPage()
    const original = await db().user.findUniqueOrThrow({ where: { id: ids.mismatch } })
    const card = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.mismatch } })
    const unappointed = await db().user.create({ data: { email: email('unappointed-admin'), name: 'Unappointed Administrator', role: 'ADMIN', emailVerified: new Date() } })
    const label = page.locator('main header.page-head p').first()
    try {
      for (const role of ['ADMIN', 'WRITER', 'EDITOR', 'GROWTH'] as const) {
        await db().user.update({ where: { id: original.id }, data: { role } })
        await page.goto(`/author/${original.id}`, { waitUntil: 'networkidle' })
        await expect(label).toHaveText('Editor-in-Chief')
      }
      await page.goto(`/author/${unappointed.id}`, { waitUntil: 'networkidle' })
      await expect(label).toHaveText('Contributor')
      await db().teamMember.update({ where: { id: card.id }, data: { role: 'Chief Designer' } })
      await page.goto(`/author/${original.id}`, { waitUntil: 'networkidle' })
      await expect(label).toHaveText('Chief Designer')
      await db().teamMember.update({ where: { id: card.id }, data: { isActive: false } })
      await page.goto(`/author/${original.id}`, { waitUntil: 'networkidle' })
      await expect(label).toHaveText('Contributor')
    } finally {
      await db().user.update({ where: { id: original.id }, data: { role: original.role } })
      await db().teamMember.update({ where: { id: card.id }, data: { role: card.role, isActive: card.isActive } })
      await db().user.delete({ where: { id: unappointed.id } })
      await anon.close()
    }
  })
})

// ── layout ────────────────────────────────────────────────────────────────────

test('a hosting body-size rejection explains recovery and preserves the owned card', async ({ browser }, testInfo) => {
  const original = await db().teamMember.findUniqueOrThrow({ where: { userId: ids.linked } })
  const { context, page, errors } = await loginAs(browser, 'linked')
  try {
    await openProfile(page)
    await page.getByLabel('Description').fill('Profile changes retained after a gateway rejection.')
    await page.route('**/api/team-profile', route => route.request().method() === 'PUT'
      ? route.fulfill({ status: 413, contentType: 'text/plain', body: 'Request Entity Too Large' })
      : route.continue())
    const rejected = page.waitForResponse(response => response.url().endsWith('/api/team-profile') && response.request().method() === 'PUT')
    await page.getByRole('button', { name: 'Save changes' }).click()
    expect((await rejected).status()).toBe(413)
    await expect(page.getByRole('status')).toContainText('That upload is too large for the server. Use a smaller file.')
    await expect(page.getByLabel('Description')).toHaveValue('Profile changes retained after a gateway rejection.')
    expect(await db().teamMember.findUniqueOrThrow({ where: { userId: ids.linked } })).toEqual(original)
    await testInfo.attach('hosting-size-error', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })
    await page.unroute('**/api/team-profile')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    await page.reload({ waitUntil: 'networkidle' })
    await expect(page.getByLabel('Description')).toHaveValue('Profile changes retained after a gateway rejection.')
    expect(await db().teamMember.count({ where: { userId: ids.linked } })).toBe(1)
    expect(await db().teamMember.findUniqueOrThrow({ where: { userId: ids.linked } })).toMatchObject({
      id: original.id, userId: original.userId, role: original.role,
      publicTier: original.publicTier, order: original.order, image: original.image,
    })
    expect(errors).toHaveLength(1)
    expect(errors[0]).toMatch(/^Failed to load resource: the server responded with a status of 413 /)
    expect(errors[0]).toContain('/api/team-profile')
  } finally { await context.close() }
})

test.describe('layout', () => {
  test('desktop: the sidebar stays put and the form sits beside it, not under it', async ({ browser }) => {
    const { context, page } = await loginAs(browser, 'linked', { viewport: { width: 1280, height: 800 } })
    await openProfile(page)
    const nav = await page.getByRole('navigation', { name: 'Editorial navigation' }).boundingBox()
    const form = await page.locator('form').boundingBox()
    expect(nav).not.toBeNull()
    expect(form!.x).toBeGreaterThanOrEqual(nav!.x + nav!.width - 1)
    await expect(sidebarLink(page)).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await new ArticleEditorPage(page).dismissCookieBanner()
    await page.waitForTimeout(800) // let the portal's fade-in finish before the screenshot
    await page.screenshot({ path: 'test-results/team-profile-desktop.png', fullPage: true })
    await context.close()
  })

  test('mobile: reachable from the menu, usable, and nothing overflows the screen', async ({ browser }) => {
    const { context, page, errors } = await loginAs(browser, 'linked', { viewport: { width: 375, height: 740 } })
    // Signing in already lands on /editorial, as a new document: no second load of the same page.
    await expect(page).toHaveURL(/\/editorial$/)
    // First-visit cookie banner is fixed to the bottom and covers Save on a phone until dismissed.
    const decline = page.getByRole('button', { name: 'Decline' })
    await hydrated(decline, 'onClick')
    await decline.click()
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    await sidebarLink(page).click()
    await expect(page).toHaveURL(/\/editorial\/team-profile$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Edit your team profile')

    for (const control of [page.getByLabel('Description'), page.getByRole('button', { name: 'Save changes' }), page.getByText('Change photo')]) {
      await control.scrollIntoViewIfNeeded()
      const box = (await control.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(376)
      expect(box.height).toBeGreaterThanOrEqual(30)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)

    await page.getByLabel('Description').fill('Edited on a phone.')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('status')).toContainText('has been saved')
    // success reads as success: settles on green (not the error red)
    await expect
      .poll(() =>
        page.getByRole('status').evaluate((el) => {
          const ctx = document.createElement('canvas').getContext('2d')!
          ctx.fillStyle = getComputedStyle(el).color
          ctx.fillRect(0, 0, 1, 1)
          const [r, g] = ctx.getImageData(0, 0, 1, 1).data
          return g - r
        }),
      )
      .toBeGreaterThan(40)
    await page.screenshot({ path: 'test-results/team-profile-mobile.png', fullPage: true })
    expect(errors).toEqual([])
    await context.close()
  })

  test('mobile: the public Our Team page fits the screen', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: process.env.E2E_BASE_URL, viewport: { width: 375, height: 740 } })
    const page = await context.newPage()
    await page.goto('/team')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.getByRole('heading', { level: 2, name: 'Growth & Comms' }).scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'test-results/team-public-mobile.png', fullPage: true })
    await context.close()
  })

  test('desktop: public page screenshot for the record', async ({ browser }) => {
    const context = await browser.newContext({ baseURL: process.env.E2E_BASE_URL, viewport: { width: 1280, height: 900 } })
    const page = await context.newPage()
    await page.goto('/team')
    await page.getByRole('heading', { level: 2, name: 'Growth & Comms' }).scrollIntoViewIfNeeded()
    await page.waitForLoadState('networkidle')
    await page.screenshot({ path: 'test-results/team-public-desktop.png', fullPage: true })
    await context.close()
  })
})
