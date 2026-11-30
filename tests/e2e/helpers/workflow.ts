/**
 * Shared helpers for the browser workflow specs. Everything here drives the UI the way
 * a person does (click, type, upload); the database and storage helpers only READ state
 * back for assertions, or remove the fixtures a spec created.
 */
import { test, expect, type Browser, type BrowserContext, type Locator, type Page, type Response } from '@playwright/test'
import fs from 'node:fs'
import { readSession } from './session'
import bcrypt from 'bcryptjs'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { assertRunDatabase } from '../../../scripts/lib/assertRunDatabase'
import { assertSafeTestDatabaseHost } from '../../../scripts/lib/assertSafeTestDatabaseHost'
import {
  ADMIN_STORAGE,
  EDITOR_GLOBAL_STORAGE,
  GROWTH_STORAGE,
  READER_STORAGE,
  WRITER_STORAGE,
} from './authStorage'

const SESSIONS = {
  writer: WRITER_STORAGE,
  editor: EDITOR_GLOBAL_STORAGE,
  admin: ADMIN_STORAGE,
  growth: GROWTH_STORAGE,
  reader: READER_STORAGE,
} as const
export type SessionName = keyof typeof SESSIONS
const initiatingCredentials = new WeakMap<BrowserContext, { email: string; password: string }>()
/** Reauthenticate the actual initiator, preserving the server-controlled persona capability. */
export function writerLoginCredentials(context: BrowserContext) {
  return initiatingCredentials.get(context) ?? { email: 'writer@theconsilium.com', password: 'writer2024' }
}

/**
 * Answers the cookie banner before any page loads, as a returning visitor has. Unanswered, it slides in over the bottom of
 * the viewport while Playwright scrolls a low button into view, and with the site's smooth scrolling WebKit can press the
 * button and release over something else, so no click happens (CI runs 38587261527 and 38642801819; issues #131, #135).
 * Consent itself is tested in wf-public-controls.
 */
export async function withCookieConsentAnswered(context: BrowserContext): Promise<BrowserContext> {
  await context.addInitScript(() => { try { localStorage.setItem('consilium_cookie_consent', 'declined') } catch {} })
  return context
}

/** A fresh browser context signed in as `who`: one per person, so sessions never mix. */
export async function signedIn(browser: Browser, who: SessionName | null): Promise<BrowserContext> {
  if (!test.info().project.name.startsWith('simulator-') || !who || who === 'admin' || who === 'reader') {
    const context = await browser.newContext(who ? { storageState: SESSIONS[who] } : {})
    if (who) {
      // APIRequestContext bypasses the browser fetch interceptor. Pin the current
      // server identity just as a newly loaded ordinary page does, including a
      // revision advanced by an earlier sign-out; stale contexts keep their old pin.
      const session = await readSession(context.request)
      if (session.requestIdentity) await context.setExtraHTTPHeaders({ 'x-consilium-identity': session.requestIdentity })
    }
    return context
  }
  // One real test administrator per context; concurrent sessions never revoke another run.
  const key = `test-session-${Date.now()}-${Math.random().toString(36).slice(2)}`
  const administrator = await db().user.create({ data: { email: `${key}@consilium.test`, name: 'Testing Administrator', role: 'ADMIN', emailVerified: new Date(), password: await bcrypt.hash('testing-local-1234', 10) } })
  testAdministrators.push(administrator.id)
  const context = await browser.newContext()
  initiatingCredentials.set(context, { email: administrator.email, password: 'testing-local-1234' })
  const page = await context.newPage()
  await page.goto('/editorial/login')
  await page.locator('input[type="email"]').fill(administrator.email)
  await page.locator('input[type="password"]').fill('testing-local-1234')
  await page.locator('button[type="submit"]').click()
  await page.waitForURL(u => !u.pathname.includes('/login'))
  await page.goto('/admin/testing')
  const label = who === 'editor' ? 'Global Editor' : who.charAt(0).toUpperCase() + who.slice(1)
  await page.getByRole('button', { name: `Test as ${label}`, exact: true }).last().click()
  await expect(page.getByRole('region', { name: 'Testing environment' }).locator('strong')).toContainText(label)
  const session = await readSession(context.request)
  expect(session.requestIdentity, 'the session carries the identity to pin').toBeTruthy()
  await context.setExtraHTTPHeaders({ 'x-consilium-identity': session.requestIdentity as string })
  await page.close()
  return context
}

/** Titles this worker generated; only these are removed afterwards, never another worker's. */
const created: string[] = []
export function uniqueTitle(label: string) {
  const title = `WF ${label} ${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  created.push(title)
  return title
}

// ── Database (test DB only; read-back + fixture cleanup) ────────────────────────────
const testAdministrators: string[] = []
let prisma: PrismaClient | null = null
export function db(): PrismaClient {
  if (!prisma) {
    assertRunDatabase()
    const url = process.env.DATABASE_URL ?? ''
    assertSafeTestDatabaseHost(url, 'DATABASE_URL')
    prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) })
  }
  return prisma
}
export async function closeDb() {
  if (prisma && testAdministrators.length) {
    await prisma.testingSession.deleteMany({ where: { administratorId: { in: testAdministrators } } })
    await prisma.auditLog.deleteMany({ where: { performedBy: { in: testAdministrators } } })
    await prisma.user.deleteMany({ where: { id: { in: testAdministrators }, email: { startsWith: 'test-session-' } } })
    testAdministrators.length = 0
  }
  await prisma?.$disconnect().catch(() => {})
  prisma = null
}

export function articleByTitle(title: string) {
  return db().article.findFirst({ where: { title }, include: { author: true, tags: { include: { tag: true } } } })
}

/**
 * Removes the articles THIS worker created through uniqueTitle() (and anything whose title
 * extends one of them, e.g. an edited headline), whatever state they ended in. Scoped to
 * the worker on purpose: specs run in parallel, and a prefix-wide delete from one worker
 * removed articles another was still using.
 */
export async function removeMyArticles() {
  for (const title of created) await removeArticlesTitled(title)
}

/** Removes every article whose title starts with `prefix`, whatever state it ended in. */
async function removeArticlesTitled(prefix: string) {
  const rows = await db().article.findMany({ where: { title: { startsWith: prefix } }, select: { id: true } })
  const ids = rows.map((r) => r.id)
  if (!ids.length) return
  await db().debate.deleteMany({ where: { OR: [{forArticleId:{in:ids}},{againstArticleId:{in:ids}}] } })
  await db().notification.deleteMany({ where: { articleId: { in: ids } } })
  await db().articleComment.deleteMany({ where: { articleId: { in: ids } } })
  await db().articleTag.deleteMany({ where: { articleId: { in: ids } } })
  await db().article.deleteMany({ where: { id: { in: ids } } })
}

// ── Captured email ────────────────────────────────────────────────────────────────────
export interface CapturedEmail { to: string; subject: string; html: string; replyTo?: string; at: string }
export function capturedEmails(): CapturedEmail[] {
  const file = process.env.EMAIL_CAPTURE_FILE
  if (!file || !fs.existsSync(file)) return []
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as CapturedEmail)
}

// ── Storage (the local fake) ──────────────────────────────────────────────────────────
export async function storedObjects(): Promise<{ key: string; type: string; size: number }[]> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/__objects`)
  return res.json()
}

// ── The article editor page ───────────────────────────────────────────────────────────
/** The confirmation shown before anything that changes what the public sees. */
export const confirmDialog = (page: Page) => page.getByRole('alertdialog')
export async function confirmPublicChange(page: Page, button: string | RegExp) {
  const dialog = confirmDialog(page)
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: button }).click()
}

export class ArticleEditorPage {
  constructor(readonly page: Page) {}

  title = () => this.page.getByPlaceholder('Your headline here...')
  excerpt = () => this.page.getByPlaceholder('Write a brief summary that draws readers in...')
  body = () => this.page.locator('.tiptap-editor .ProseMirror')
  tool = (title: string | RegExp) => this.page.getByTitle(title)
  saveDraftButton = () => this.page.getByRole('button', { name: 'Save draft' })

  /** A person's first act on a fresh browser: answer the cookie banner, which sits over the editor's lower edge. */
  async dismissCookieBanner() {
    const decline = this.page.getByRole('dialog', { name: 'Cookie consent' }).getByRole('button', { name: 'Decline' })
    if (await decline.isVisible()) {
      await decline.click()
      await expect(this.page.getByRole('dialog', { name: 'Cookie consent' })).toBeHidden()
    }
  }

  async openNew() {
    await this.page.goto('/editorial/articles/new', { waitUntil: 'networkidle' })
    await this.dismissCookieBanner()
    await expect(this.title()).toBeVisible()
    await expect(this.body()).toBeVisible()
    await expect(this.tool('Bold (Ctrl+B)')).toBeVisible()
  }

  async openExisting(id: string) {
    await this.page.goto(`/editorial/articles/${id}/edit`, { waitUntil: 'networkidle' })
    await this.dismissCookieBanner()
    await expect(this.title()).toBeVisible()
    await expect(this.body()).toBeVisible()
  }

  /** Runs `action` and returns the next article save response (POST or PUT/PATCH). */
  async saving(action: () => Promise<void>, opts: { method?: string[]; timeout?: number } = {}): Promise<Response> {
    const methods = opts.method ?? ['POST', 'PUT', 'PATCH']
    const wait = this.page.waitForResponse(
      (r) => /\/api\/articles(\/[^/?]+)?(\?|$)/.test(r.url()) && methods.includes(r.request().method()),
      { timeout: opts.timeout ?? 20_000 },
    )
    await action()
    return wait
  }

  /** Clicks "Save draft" and requires a successful response. */
  async saveNow(): Promise<{ id: string; status: number }> {
    const res = await this.saving(() => this.saveDraftButton().click())
    const expected = res.request().method() === 'POST' ? 201 : 200
    expect(res.status(), `save returned ${res.status()}: ${await res.text().catch(() => '')}`).toBe(expected)
    const json = (await res.json()) as { id: string }
    // Receiving HTTP headers is earlier than the controller acknowledging its
    // latest queued snapshot. Reloading then can interrupt the manual save and
    // correctly leave recovery work. The visible "Saved" label is deliberately
    // transient and can disappear before a slow assertion runs; the enabled
    // control plus removal of this tab's recovery snapshot are the durable
    // evidence that the controller acknowledged this exact save.
    await expect(this.saveDraftButton()).toBeEnabled()
    await expect.poll(() => this.page.evaluate((id) => {
      const tab = sessionStorage.getItem('consilium:editor-tab')
      return Object.keys(localStorage).filter(key => key.startsWith('consilium:draft:')).some(key => {
        const draft = JSON.parse(localStorage.getItem(key)!)
        return draft.articleId === id && draft.tabId === tab
      })
    }, json.id), { message: 'the acknowledged save clears only this tab’s recovery snapshot' }).toBe(false)
    return { id: json.id, status: res.status() }
  }

  /** Select all body text, put the caret at the end of it, then type on a new line. */
  async typeBody(text: string) {
    await this.body().click()
    await this.page.keyboard.type(text)
  }

  /** Selects the first occurrence of `text` inside the body using real mouse/keyboard events. */
  async select(text: string) {
    await this.setSelection(text, false)
  }

  /**
   * Puts a collapsed caret just before the first occurrence of `text`, in ONE step. Do not select
   * and then collapse: 20 ms after the editor gains focus ProseMirror restores its own selection over
   * a DOM selection it has not been told about yet. If that timer fires between the collapse and its
   * `selectionchange` (a busy main thread, mostly in WebKit), the caret is lost for good and nothing retries.
   */
  async caretBefore(text: string) {
    await this.setSelection(text, true)
  }

  private async setSelection(text: string, collapse: boolean) {
    await this.page.evaluate(([needle, collapsed]) => {
      const root = document.querySelector('.tiptap-editor .ProseMirror') as HTMLElement
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      let node: Node | null
      while ((node = walker.nextNode())) {
        const at = (node.nodeValue ?? '').indexOf(needle)
        if (at >= 0) {
          root.focus()
          const range = document.createRange()
          range.setStart(node, at)
          range.setEnd(node, collapsed ? at : at + needle.length)
          const sel = window.getSelection()!
          sel.removeAllRanges()
          sel.addRange(range)
          document.dispatchEvent(new Event('selectionchange'))
          return
        }
      }
      throw new Error(`text not found in editor: ${needle}`)
    }, [text, collapse] as const)
  }

  /**
   * Puts a collapsed caret at the very end of the document. Done through the DOM
   * selection because keyboard "go to end" differs per OS (Ctrl+End vs Cmd+Down), and
   * these specs run on macOS and Linux.
   */
  async moveToEnd() {
    await this.page.evaluate(() => {
      const root = document.querySelector('.tiptap-editor .ProseMirror') as HTMLElement
      root.focus()
      const range = document.createRange()
      range.selectNodeContents(root)
      range.collapse(false)
      const sel = window.getSelection()!
      sel.removeAllRanges()
      sel.addRange(range)
      document.dispatchEvent(new Event('selectionchange'))
    })
  }

  /** The saved JSON document as the server stored it. */
  static async savedDoc(title: string): Promise<{ type: string; content: unknown[] }> {
    const row = await articleByTitle(title)
    if (!row) throw new Error(`no article titled ${title}`)
    return JSON.parse(row.content)
  }
}

/** Every node/mark type present in a TipTap document, for coverage assertions. */
export function docTypes(doc: unknown): { nodes: Set<string>; marks: Set<string> } {
  const nodes = new Set<string>()
  const marks = new Set<string>()
  const walk = (n: { type?: string; marks?: { type: string }[]; content?: unknown[] }) => {
    if (n.type) nodes.add(n.type)
    n.marks?.forEach((m) => marks.add(m.type))
    ;(n.content as typeof n[] | undefined)?.forEach(walk)
  }
  walk(doc as never)
  return { nodes, marks }
}

// ── Throwaway accounts ─────────────────────────────────────────────────────────────────
// Tests that change an account (ban, demote, reassign) must never touch the shared seeded users
// the saved sessions belong to. They create their own, with a real password, and sign in through
// the real login form like a person would.
export interface TestAccount { id: string; email: string; name: string; role: string; password: string }
const accounts: string[] = []
const ACCOUNT_PASSWORD = 'wf-account-1234'

export async function createAccount(role: 'ADMIN' | 'EDITOR' | 'WRITER' | 'GROWTH' | 'READER', label: string): Promise<TestAccount> {
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  const email = `wf.${label}.${stamp}@consilium.test`
  const name = `WF ${label} ${stamp}`
  const user = await db().user.create({
    data: { email, name, role, password: await bcrypt.hash(ACCOUNT_PASSWORD, 10), emailVerified: new Date(), slug: `wf-${label}-${stamp}` },
  })
  accounts.push(user.id)
  return { id: user.id, email, name, role, password: ACCOUNT_PASSWORD }
}

/** Removes the accounts this worker created, with what hangs off them. */
export async function removeMyAccounts() {
  for (const id of accounts) {
    await db().article.deleteMany({ where: { authorId: id } })
    await db().notification.deleteMany({ where: { userId: id } })
    await db().adminNote.deleteMany({ where: { userId: id } })
    await db().user.deleteMany({ where: { id } })
  }
}

/**
 * Resolves once React has hydrated the element and attached `handler` to it (React keeps a node's props under
 * `__reactProps$…`). Server-rendered markup is only a picture until then: a click or a drag on it does nothing,
 * and a controlled input filled before hydration is reset to its empty state.
 */
export const hydrated = (locator: Locator, handler: string) =>
  expect.poll(() => locator.evaluate((el, name) => {
    const key = Object.keys(el).find((k) => k.startsWith('__reactProps$'))
    return key !== undefined && typeof (el as unknown as Record<string, Record<string, unknown>>)[key][name] === 'function'
  }, handler), { message: `React has attached ${handler}` }).toBe(true)

/** A new browser context signed in as `account` through the login form. */
export async function signInAs(browser: Browser, account: TestAccount): Promise<BrowserContext> {
  const ctx = await browser.newContext()
  const page = await ctx.newPage()
  const staff = account.role !== 'READER'
  await page.goto(staff ? '/editorial/login' : '/login')
  // Fields filled before hydration are reset by React and the submit then does nothing (no sign-in request).
  await hydrated(page.locator('form'), 'onSubmit')
  await page.locator('input[type="email"]').fill(account.email)
  await page.locator('input[type="password"]').fill(account.password)
  await page.locator('button[type="submit"]').click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 30_000 })
  await page.close()
  return ctx
}
