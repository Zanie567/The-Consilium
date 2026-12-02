# Code health and security audit, December 2026

Audited commit: `b96da064` (`origin/main` on 2026-12-01 21:57 UTC). `main` moved to `531389bc` during the audit
("remove the Trading Challenge from the public website": deletions only, no file reviewed below changed except one
line in `tests/unit/proxy-security-contract.test.ts`). Branch: `audit/code-health-security`. Date: 2026-12-01/02.

## Summary

The application's security engineering is, on the whole, strong. Every one of the 146 API route handlers either
authenticates against the database (`requireVerifiedSessionUser` / `getVerifiedSessionUser`, which re-read role, ban
and active state on every call) or is deliberately public with its own guard (cron secret, Svix signature, hashed
email-link token, rate limit). Ownership and editor category scope are checked on every per-article route I read.
Article HTML is rendered from TipTap JSON, escaped, then sanitised with an allowlist, with equations inserted
afterwards through nonce placeholders. No committed secret was found in the 1,261 commits of history.

What needs attention, in order:

1. **High: the last administrator can delete their own account, and that re-opens public admin sign-up.**
   `DELETE /api/profile/account` has no last-admin check, unlike every other way an admin can be removed. With no
   ADMIN row, the public, CSRF-exempt `POST /api/editorial/setup` creates an ADMIN for anyone who calls it.
   **Fix opened as a draft PR** (see the end of this report).
2. **High (needs one read-only check by the owner): a public, hard-coded ADMIN password was in the seed script
   from April to October 2026**, for `admin@theconsilium.com`. That domain belongs to a domain reseller, not to The
   Consilium. The old seed reset that account's password on every run. If the seed was ever run against production
   (`.env.local` has pointed at production), there is an ADMIN account whose password anyone can read on GitHub
   and whose reset emails go to a stranger's domain. One SQL `SELECT` answers it (below). If the row exists, this
   is **Critical**.
3. **Medium**: sign-in has no per-IP throttling, so anyone can lock any staff account for 15 minutes at a time,
   indefinitely, and fill the admin's inbox with lockout emails; password-reset tokens are stored in plain text
   (email-verification tokens are hashed); the CSP allows inline scripts; editors' article editor downloads every
   account's email address; the EconSoc `/api/latest-article` feed has returned 401 in production.
4. **Low**: a handful of hardening and tidy-up items (headers, workflow permissions, input bounds, a stale
   `vercel.json.backup`, a misnamed postinstall script).

Both postinstall scripts are safe. The image-abort one no longer patches anything (the fix is upstream since Next
16.4.2) and is now only a version guard. The tag-expiry clock patch is **still needed**: the bug is present in
16.4.6 and in `16.5.0-rc.4`, published today.

`typecheck`, `lint` (1 warning) and `test:unit` (194 files, 2,488 tests) pass. The first `test:unit` run had 33
timeouts while other sessions held the machine at load 150 to 300; a re-run at low load passed in full. `npm audit`
reports 3 critical advisories, but none reaches code this site runs (details in [Checks](#checks-run-and-results)).
knip finds 2 unused source files and 48 unused exports; jscpd finds 0.62% duplication.

## Assumptions

- **Repository location.** `~/.claude/CLAUDE.md` says projects live in `~/Projects/<project>/`, but The Consilium
  is still at `~/The-Consilium/` (`~/Projects/The-Consilium` does not exist). I worked in a new worktree,
  `~/The-Consilium/worktrees/audit-code-health-security`, so the main checkout (on `feat/math-equations` with
  uncommitted changes) was not touched. Its `git worktree list` shows 10 worktrees registered under
  `~/Projects/The-Consilium/worktrees/...` marked *prunable* while the folders actually sit in
  `~/The-Consilium/worktrees/`. I did not repair or prune anything; see "For the owner".
- **No production access of any kind.** No `.env.local` exists in the audit worktree, so nothing here could reach
  production. Against the live site I made 9 plain GET requests, one per second (headers, and status codes of
  testing-only and admin addresses). I did not query Supabase, Vercel or GitHub settings.
- **Integration tests.** The suites that need a database run only under `scripts/run-e2e.sh`
  (`vitest.config.ts` lists them as `DB_BACKED_SUITES`). Another session had claimed that launcher and port 3200
  for the night, so I did not run it. `npm run test:integration` was run and covers the in-process suites.
- **Severity.** Ranked by impact times likelihood for this site (a student publication with a handful of staff
  accounts, public repository, Vercel Hobby). "High" means fix soon; "Critical" means stop and fix now.
- **Machine load.** Other sessions were running builds and test suites at the same time (load average 150 to 240),
  so check durations below are not representative.

---

## Findings

### Critical

None confirmed. Finding H2 becomes Critical if the production check returns a row.

### High

#### H1. The last administrator can delete their own account, which re-opens public admin sign-up

**Evidence**

- `src/app/api/profile/account/route.ts:150-186` (`DELETE`): any role may delete their own account after typing
  their email. There is no role check.
- The `/profile` page offers this to every role, ADMIN included (`src/components/profile/ProfileTabs.tsx:565`,
  `:692`).
- `src/app/api/editorial/setup/route.ts:7-10`: setup is refused only while some `role = 'ADMIN'` row exists, and
  then creates an ADMIN with the posted name, email and password (`:27-35`).
- `src/proxy.ts:26`: `/api/editorial/setup` is a public API prefix (no session needed). The proxy's same-origin
  check only applies when an `Origin` header is sent (`src/proxy.ts:121-136`), so a script without one passes.
- Every other removal path already refuses the last admin or any admin:
  `src/lib/membership.ts:384-389` (`assertNotLastAdmin`, used for demotion `:419` and revocation `:518`),
  `src/app/api/admin/delete-user/route.ts:52`, `src/app/api/admin/users/[userId]/route.ts:109`,
  `src/app/api/editorial/users/[id]/route.ts:240`.

**Impact.** If the only administrator deletes their account (for example, intending to re-register, or tidying up
before a handover), there are zero ADMIN rows. From that moment, anyone who knows the endpoint (it is in a public
repository) can make themselves administrator with one request and control the whole site: publish, delete, read
every account's details, send newsletters.

**Fix.** Run the same `assertNotLastAdmin` rule inside the self-delete, in a transaction with an advisory lock so
two last admins deleting at once cannot both pass. Draft PR: `fix/last-admin-self-delete` (tests included).
Further hardening worth considering separately: require a one-time `SETUP_TOKEN` environment variable for
`/api/editorial/setup`, or refuse it once any user exists.

#### H2. A hard-coded ADMIN password for a domain The Consilium does not own was public from April to October 2026

**Evidence**

- `prisma/seed.ts` from `e109aec7` (2026-04-04) until `28218e9d` (#146, 2026-10-17) contained a literal password,
  hashed at run time, for `admin@theconsilium.com` with `role: 'ADMIN'`, and a second for
  `writer@theconsilium.com` (WRITER). See `git show 66e5fb34^:prisma/seed.ts` lines 293-314. The value is redacted
  here; it is in public history permanently.
- The old seed ran `upsert` with `update: { password: adminPassword }` (`:296`), so every re-run **reset** that
  account's password to the public value.
- `theconsilium.com` is not The Consilium's domain: `whois theconsilium.com` shows registrar GoDaddy, name servers
  `NS1.DOMAIN-IS-4-SALE-AT-DOMAINMARKET.COM`, `NS2.DOMAINMARKET.COM`.
- #146 fixed the code: seeds now refuse non-loopback databases without a 16+ character password from the
  environment, and no longer reset an existing account (`scripts/lib/seedCredentials.ts`).
- I found no record in `docs/` that anyone checked production for these rows.

**Impact.** If the seed ever ran against production, there is an ADMIN account anyone can sign in to with a
password on GitHub. Even after a password change, the owner of `theconsilium.com` could take it back through
"Forgot password". If no such row exists, there is no exposure.

**Fix (owner, read-only first).** Run in the Supabase SQL editor:

```sql
select id, email, role, "isActive", "isBanned", "createdAt", "lastLoginAt"
from users
where lower(email) in ('admin@theconsilium.com', 'writer@theconsilium.com');
```

If a row comes back: deactivate or delete it (after making sure another admin exists), check `login_attempts` and
`audit_logs` for its activity since April, and treat this as an incident. If no row comes back, close this finding.
No code change is needed. I did not open a PR because the safe action depends on the answer.

### Medium

#### M1. Sign-in has no per-IP limit, and the per-account lockout lets anyone lock out any staff member

**Evidence.** `src/lib/auth.ts:29-30` (`MAX_FAILED_ATTEMPTS = 5`, 15 minutes) and `:189-207`: five wrong passwords
for an address lock that account and email the first admin (`:40-61`). `authorize()` calls no `checkRateLimit`;
the limiter is used by signup, reset, verify, contact, comments, votes, search and newsletter routes
(`grep -rln checkRateLimit src/app`), not by sign-in. The NextAuth credentials callback is under `/api/auth`, which
the proxy passes straight through (`src/proxy.ts:116-118`).

**Impact.** Two problems. Password guessing across many accounts is unthrottled (each account gets 5 tries per 15
minutes, but there is no limit on how many accounts one client tries). And anyone who knows a staff email can keep
that person locked out by sending 5 bad passwords every 15 minutes, while the admin receives a lockout email each
time.

**Fix.** Add `checkRateLimit(\`login:${ip}\`, …)` at the top of `authorize()`, returning `null` when exceeded (low
risk, same limiter as everywhere else). Consider throttling the lockout email (one per account per hour). The
limiter is in-memory per instance (`src/lib/rate-limit.ts:1-2`), which is weak on Vercel, where many instances
may run; a shared store (Upstash or a Postgres table) would make every limit real. That needs a new dependency or
a migration, so it is a decision for later.

#### M2. Password-reset tokens are stored in plain text

**Evidence.** `src/app/api/auth/forgot-password/route.ts:62` and `src/app/api/editorial/password-reset/route.ts:51`
store the raw token; `:126` and `:95` look it up by the raw value. Email-verification tokens are stored as SHA-256
(`src/lib/emailVerification.ts:9-10,17,23`), as are testing-session tokens (`tokenHash`) and newsletter link
tokens.

**Impact.** Anyone who can read the `password_reset_tokens` table (a leaked backup, a dashboard session, a future
grant mistake) gets working reset links for every account with a pending reset, for up to an hour. The Data API
does not expose this table today (`docs/security/DATA-API-PERMISSIONS.md`).

**Fix.** Store `sha256(token)` and look up by the hash, as `emailVerification.ts` does. No schema change is needed
(same column). Outstanding links stop working at deploy, which is harmless with a one-hour expiry. Do it together
with M6 (merging the two routes).

#### M3. The Content Security Policy allows inline scripts

**Evidence.** Live response header from `https://theconsilium.co.uk/` (2026-12-01):
`script-src 'self' 'unsafe-inline'`. Source: `next.config.ts:8-11`, whose own comment calls nonces "the recommended
follow-up".

**Impact.** The CSP would not stop an injected `<script>` if a sanitiser gap ever appeared. Today the sanitisers
are good (see "What is good"), so this is defence in depth, not an open hole.

**Fix.** Nonce-based CSP in the proxy is Next's supported route, but it forces dynamic rendering of every page and
would undo the CDN caching that the November CPU work depends on (`docs/operations/vercel-cpu-optimisation-2026-11.md`).
Recommendation: leave it, and revisit only if Vercel offers hash-based CSP for prerendered pages. Keep the
sanitiser tests strong in the meantime. Recorded so it is a known, accepted trade-off.

#### M4. Editors' article editor downloads every account's email address

**Evidence.** `src/app/api/editorial/users/route.ts:9-25` returns `id, name, email, role, isActive, createdAt` for
**all** users, readers included, to ADMIN **and EDITOR**. It is called on every article-editor load for non-writers
(`src/components/admin/article-editor/useArticleEditorController.ts:311-317`), to fill the author picker. The PUT
handler then accepts any `authorId` from an editor without checking it is a writer
(`src/app/api/articles/[id]/route.ts:393`).

**Impact.** Every editor (a student volunteer) receives every reader's email address, which is more personal data
than the task needs (UK GDPR data minimisation). An editor can also attribute an unpublished article to a reader
account.

**Fix.** For editors, return only accounts in `PUBLIC_AUTHOR_PROFILE_ROLES` and drop `email` and `createdAt` from
the response; validate `authorId` against the same roles in PUT.

#### M5. The EconSoc "latest article" feed returns 401 in production

**Evidence.** `src/app/api/latest-article/route.ts:6-13` documents a public, unauthenticated endpoint for the
EconSoc website. It is not in `PUBLIC_API_PREFIXES` (`src/proxy.ts:15-38`), so the proxy answers 401:
`curl https://theconsilium.co.uk/api/latest-article` → `401 {"error":"Unauthorized"}` (2026-12-01).
EconSoc calls it (`~/Projects/EconSoc/code/app/consilium/page.tsx:21`) and quietly renders nothing on a non-200
(`:24`). The route's only test (`tests/integration/hidden-debate-guard-db.test.ts`) calls the handler directly,
which bypasses the proxy, so nothing caught it.

**Impact.** Not a security problem: the EconSoc site's Consilium section has no latest article.

**Fix.** Add `'/api/latest-article'` to `PUBLIC_API_PREFIXES` and pin it in `tests/unit/proxy-security-contract.test.ts`.
(Not opened as a PR: it is not Critical/High.)

#### M6. Two diverging copies of the password-reset flow

**Evidence.** `src/app/api/auth/forgot-password/route.ts` (156 lines) and
`src/app/api/editorial/password-reset/route.ts` (122 lines) implement the same request/consume flow against the
same table. The editorial copy lacks the public copy's input hardening: `email.toLowerCase()` on a non-string body
throws (`:29`); the lookup is not wrapped (`:95`), so a NUL in the token is a 500. Its `timingSafeEqual` (`:96-100`)
runs after a database lookup by equality, so it adds no timing protection.

**Impact.** Fixes land in one copy and not the other (this already happened with the NUL handling). The
differences are small today.

**Fix.** One shared module (`src/lib/passwordReset.ts`) used by both routes, with M2's hashing.

### Low

| # | Finding | Evidence | Fix |
|---|---|---|---|
| L1 | `X-Powered-By: Next.js` is sent | live header; no `poweredByHeader` in `next.config.ts` | `poweredByHeader: false` |
| L2 | HSTS without `includeSubDomains`/`preload` | live `strict-transport-security: max-age=63072000` | Add both once every subdomain is HTTPS-only, then submit to hstspreload.org |
| L3 | Six cron workflows have no `permissions:` block, so `GITHUB_TOKEN` gets the repository default | `grep -L '^permissions:' .github/workflows/*.yml` → award-trophies, publish-scheduled, newsletter-tick, update-engagement-scores, purge-trash, recalculate-streaks | `permissions: {}` (they only `curl`) |
| L4 | Actions pinned by tag, not SHA | `actions/checkout@v4`, `actions/setup-node@v4`, `supabase/setup-cli@v1` | Pin to commit SHAs (Dependabot can keep them current) |
| L5 | Analytics query bounds | `src/app/api/analytics/top-articles/route.ts:11-12`: negative `limit` reaches `LIMIT -n` (Postgres error, 500); `period` unbounded (`Invalid Date`) | Clamp both to positive ranges. Admin/growth only. The `$queryRawUnsafe` calls there and in `timeseries/route.ts:23` are fully parameterised (no injection) but could use tagged `$queryRaw` |
| L6 | A deleted user's email is written to logs | `src/app/api/admin/users/[userId]/route.ts:141` | Log the user id only; the audit row already records the deletion |
| L7 | Account enumeration at sign-up | `src/app/api/auth/signup/route.ts:41-43` ("An account with that email already exists") | Accepted trade-off for UX; rate-limited (5/hour/IP) |
| L8 | `/testing-dynamic/*` renders per request before the layout's `notFound()` | `src/app/testing-dynamic/layout.tsx:16-18`; live `/testing-dynamic/articles/x` → 404 | Fine as is; optionally 404 these paths in `next.config.ts` when testing mode is off, to skip the render cost |
| L9 | Stale `vercel.json.backup` in the repository root | `diff vercel.json vercel.json.backup` (old `buildCommand`) | Delete it (git history keeps it) |
| L10 | `scripts/backport-next-image-abort.mjs` no longer back-ports anything | its header `:1-11` | Rename to e.g. `scripts/check-next-internals.mjs` (see the postinstall section) |
| L11 | Production `NEXTAUTH_URL` should be checked after the apex move | `src/app/api/editorial/password-reset/route.ts` builds links from `NEXTAUTH_URL`; `www` now 308s to the apex | Owner: confirm production `NEXTAUTH_URL` is `https://theconsilium.co.uk` so reset links do not take an extra redirect |
| L12 | Six `test:integration` files need a prepared local database but are not in `DB_BACKED_SUITES`, so a plain `npm run test:integration` fails on any machine without one | `tests/integration/{analytics-display-period,auth-testing-identity,hosted-verification-lease,public-appointment-migration,testing-sessions,upgrade-migrations}.test.ts`, all `Database "consilium" does not exist` against `localhost:5433` (`scripts/lib/testDatabase.ts:13`), a port other sessions' throwaway Postgres also use | Move them into `DB_BACKED_SUITES` (or skip them with a clear message when the DB is absent) |
| L13 | Dependency advisories, none reachable (see Checks) | `npm audit`: 3 critical, 15 high | Upgrade the in-range ones together (`npm update`), as a separate PR with a full test run |

---

## Area-by-area review (task item 3)

| Area | Result | Evidence |
|---|---|---|
| Authentication | Good. JWT sessions, 60-day rolling; role, ban and active state re-read from the DB on every session read; a password change revokes every session through an HMAC credential stamp | `src/lib/auth.ts:69-108,326-417` |
| Authorisation (who edits/publishes whose articles) | Good. Writers: own DRAFT/REJECTED only, cannot publish, cannot trash submitted work. Editors: category scope on current and destination category. Publication changes need an explicit confirmation flag. Writes are guarded on the row as read | `src/app/api/articles/[id]/route.ts:156-171,226-257,381-384,563-589` |
| Admin routes | Good. Every handler in the 22 `/api/admin/*` route files calls `getVerifiedSessionUser(ADMIN_ONLY)` / `requireVerifiedSessionUser(ADMIN_ONLY)` | `grep -rnE "(get|require)VerifiedSessionUser\(" src/app/api/admin` |
| IDOR | None found. Per-object routes check owner or category scope: trash, cover framing/metadata, notes, comments, notifications, read-through, reading progress, profile | `src/app/api/editorial/trash/[id]/route.ts:34-39`, `src/app/api/editorial/articles/[id]/cover-framing/route.ts:28-37`, `src/app/api/editorial/articles/[id]/cover-metadata/route.ts:24-34`, `src/app/api/articles/[id]/notes/route.ts:15,33-35`, `src/app/api/comments/[commentId]/route.ts:25-29`, `src/app/api/editorial/notifications/[id]/route.ts:18`, `src/app/api/editorial/read-through/[articleId]/route.ts:44`, `src/lib/articleCommentAccess.ts:59-68` |
| Input validation | Generally good (type checks, length limits, allowlists). Gaps are L5 and M6 | |
| Rate limiting | Present on signup, reset (both), verify, contact, comments, votes, search, subscribe and newsletter routes; missing on sign-in (M1); in-memory per instance | `src/lib/rate-limit.ts` |
| Password reset / email verification | Single-use, one-hour expiry, enumeration-safe, work done in `after()` so timing does not reveal accounts, links built from `NEXTAUTH_URL` (no Host-header poisoning). Weakness: plain-text storage (M2) | `src/app/api/auth/forgot-password/route.ts:45-91,124-147`; `src/lib/emailVerification.ts` |
| Session and cookie flags | NextAuth defaults: `__Secure-` prefix, `HttpOnly`, `SameSite=Lax`, `Secure` on https. Testing cookie is `HttpOnly; SameSite=Strict` | `src/lib/auth.ts:116-119`; `src/app/api/testing-session/route.ts:26` |
| CSRF | State-changing `/api/*` requests with a foreign `Origin` are refused; `SameSite=Lax` blocks cross-site cookies on POST; NextAuth has its own CSRF token | `src/proxy.ts:121-136` |
| Open redirects | None. Post-login targets go through `safeCallbackPath`; NextAuth `redirect` compares parsed origins | `src/lib/safeRedirect.ts`; `src/lib/auth.ts:447-466` |
| XSS / `dangerouslySetInnerHTML` | 7 uses, all safe: article body (escaped render, then sanitize-html allowlist, then KaTeX with `trust` off), JSON-LD via `safeJsonLd`, search highlight escapes first, correction preview uses the same renderer | `src/lib/articleRender.ts:169-189`; `src/lib/articleSanitize.ts`; `src/lib/jsonLd.ts`; `src/app/search/page.tsx:25-35`; `src/lib/math/latex.ts:35-44` |
| Uploads | Magic-byte sniffing, no SVG, per-bucket role and size limits, server-chosen paths, service key server-side only | `src/app/api/upload/route.ts` |
| PDF parsing | Editorial roles only, 20 MB, 100 pages, `isEvalSupported: false` | `src/app/api/parse-pdf/route.ts:109,124,150,188` |
| Prisma raw queries | No string-built SQL. Two `$queryRawUnsafe` calls are parameterised (L5) | `grep -rnE '\$(queryRawUnsafe|executeRawUnsafe)' src` |
| `NEXT_PUBLIC_*` | Only `SITE_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`. The anon key is public by design; the Data API grants are audited | `grep -rhoE "NEXT_PUBLIC_[A-Z0-9_]+" src next.config.ts` |
| Supabase service role and RLS | Service key used only for Storage, server-side (4 files). All 43 tables have RLS; anon reads limited to public article columns; every new table since October enables RLS and revokes Data API grants; CI runs a Data API permissions harness | `docs/security/DATA-API-PERMISSIONS.md`; `supabase/migrations/2026102{4,6}*.sql`, `20261115120000_tag_taxonomy.sql`; `tests/data-api/` |
| Cron endpoints | All 10 verify a secret in constant time (SHA-256 then `timingSafeEqual`), Bearer or `x-cron-secret`. Publish and newsletter accept dedicated narrower secrets. GET handlers verify too | `src/lib/cronAuth.ts`; the 8 `src/app/api/cron/*/route.ts`, `src/app/api/award-trophies/route.ts`, `src/app/api/publish-scheduled/route.ts` |
| Resend webhook | Svix HMAC, constant-time, 5-minute timestamp tolerance, idempotent by `svix-id` | `src/lib/newsletter/webhooks.ts:49-64` |
| Security headers | CSP (M3), HSTS (L2), `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` | live headers, `next.config.ts:31-54` |
| Error messages | Server errors go through `apiServerErrorResponse` (generic text plus request id). Typed domain errors return their message deliberately. `publish-scheduled` returns `err.message`, but only after cron auth | `src/lib/apiResponse.ts:86-124`; `src/app/api/publish-scheduled/route.ts:82-86` |
| `src/proxy.ts` | Correct segment-wise prefix matching; strips a client-sent `x-consilium-verified-identity`; matcher pinned by a test | `src/proxy.ts:46-56,67`; `tests/unit/proxy-security-contract.test.ts` |
| Testing routes in production | Unreachable. `/api/testing-session` and `/api/testing-scenarios` need an attested testing database (`requireTestingWorkspace`); `/api/test-attestation` needs `E2E_ISOLATED=1`; `/testing-dynamic/*` 404s without `TESTING_MODE_ENABLED=1`. Live: 401, 401, 404 | `src/lib/testingMode.ts:15-37`; `src/app/api/test-attestation/route.ts:4`; `src/app/testing-dynamic/layout.tsx:16-18` |
| GitHub Actions | `pull_request` (not `pull_request_target`), CI `contents: read`, no `${{ github.event.* }}` in `run:` steps. L3, L4 | `.github/workflows/` |

## Postinstall patch scripts (task item 4)

`package.json` `postinstall`: `node scripts/backport-next-image-abort.mjs && node scripts/patch-next-tag-expiry-clock.mjs && prisma generate`.

**`scripts/backport-next-image-abort.mjs`: no longer patches; keep it as a guard, rename it.**
- Upstream fix vercel/next.js#98168 is in the installed 16.4.6. The script now only reads
  `next/dist/server/image-optimizer.js` (CJS and ESM) and throws if the fix's shape is missing, then checks that
  `executeRevalidates` and `workAsyncStorage`, used by `src/lib/cacheInvalidation.ts`, still exist.
- Confirmed upstream in `next@16.5.0-rc.4`: `socket: _req.socket` is present in `dist/server/image-optimizer.js`
  (fetched from unpkg.com, 1 match).
- Safe: read-only, no network, no writes. Its only cost is intended friction: any Next upgrade fails `npm ci` until
  someone re-checks and bumps `REVIEWED`.

**`scripts/patch-next-tag-expiry-clock.mjs`: still needed on 16.4.6; safe.**
- It rewrites one line in `next/dist{,/esm}/server/lib/incremental-cache/tags-manifest.external.js` so
  `areTagsExpired` uses `Math.max(Date.now(), performance.timeOrigin + performance.now())`. After `npm ci` here, the
  installed file contains the patched line (`tags-manifest.external.js:33`), which proves 16.4.6 still ships the
  original. The script throws if the original line is not found exactly once.
- Upstream `next@16.5.0-rc.4` (2026-12-01) still has
  `const now = performance.timeOrigin + performance.now();` at line 33 of the same file (fetched from unpkg.com).
  Not fixed upstream yet.
- Safety: pinned to `REVIEWED = '16.4.6'`; exact-string match, appearing exactly once inside `areTagsExpired`;
  both files validated before either is written; idempotent; writes only inside `node_modules`; no network. Risk
  is limited to Next internals, and the change can only make an invalidation take effect sooner, never later.
- One caveat for the owner: the comment says the bug affects the **self-hosted** file-system cache. On Vercel,
  Next uses Vercel's cache handler, so in production the patch may do nothing; it clearly matters for
  `next start` in the E2E suite, where the bug was found. Keep it either way: it is cheap and safe.

## Code health (task item 5)

**Size.** 75,896 lines in `src`. The largest files are UI controllers and editors, which is normal for this app,
but five deserve splitting when next touched:

| Lines | File |
|---|---|
| 1,601 | `src/components/editor/TiptapEditor.tsx` |
| 1,141 | `src/components/profile/ProfileTabs.tsx` |
| 913 | `src/components/admin/article-editor/useArticleEditorController.ts` |
| 903 | `src/lib/membership.ts` |
| 819 | `src/app/api/editorial/analytics/route.ts` (a route handler this size should be a lib module plus a thin route) |

**Dead code** (`npm run audit:dead`, knip 6.15.0, exit 1). 22 unused files, but 19 are scripts under `scripts/`
(diagnostics, perf, brand-asset generators) run by hand, plus `prisma/seed-read-through.ts` and
`vitest.data-api.config.ts`, which knip cannot see being used. In `src`, two are really dead:
`src/components/ui/ArticleCardSkeleton.tsx` and `src/lib/articleStyles.ts` (`grep -rn` for either name outside
the file itself: 0 hits). Also 48 unused exports, 33 unused exported types and 4 duplicate exports: mostly
leftovers after refactors, safe to trim gradually. Not urgent.

**Duplication** (`npm run audit:dup`, jscpd): 35 clones, 576 duplicated lines (0.62%). Low for an app this size.
The largest is a 44-line block shared by `src/app/api/editorial/articles/[id]/feature/route.ts` and `.../pin/route.ts`;
next are the admin ban and unban routes. Found by reading: M6 (the two reset routes);
`/api/editorial/articles/[id]/view` forwards to `/api/analytics/track` with a deprecation header (fine, remove when
old clients are gone).

**Type coverage** (`npm run audit:types`): 98.58% (295,447 of 299,694 identifiers typed).

**Tests on critical paths.** Broad. Test files mentioning each critical area (`grep -rl <term> tests | wc -l`):
password reset 7, signup 18, login lockout/authorize 13, cron auth 3, proxy 14, scheduled publishing 20, trash
purge 7, sanitiser/renderer 9, upload 36, first-admin setup 4, session revocation 2. Gaps: no test drives a
request through the proxy to a route the proxy should leave public (why M5 slipped), and nothing covered the
last-admin self-delete (H1, now covered by the fix PR).

**Error handling and logging.** 147 `console.*` calls; API failures go through `apiServerErrorResponse` with a
request id, and secrets/tokens are deliberately not logged (comments at `forgot-password/route.ts:81`,
`cronAuth.ts:74`). Notification and cache-refresh failures after a committed save are logged, not turned into a
false "save failed". L6 is the one place personal data is logged. No structured logger; with Vercel's log search,
the existing `[area:operation]` prefixes are adequate.

## Secret scan of git history (task item 1)

- History is complete (not shallow): 1,155 commits reachable from `origin` (the public repository), 1,261 across
  all local and remote refs, including the private `mirror` remote and local-only branches.
- **gitleaks 8.30.1** (installed with Homebrew, MIT licence, https://gitleaks.io/; a developer tool on this Mac, not a
  project dependency):
  `gitleaks git --log-opts="--remotes=origin" --redact=100` → 10 findings; `--all` → 11. All are test fixtures or
  false positives:

  | Rule | Where | What it is |
  |---|---|---|
  | generic-api-key | `scripts/lib/testServices.ts:16` (2 commits) | `E2E_WEBHOOK_SECRET`, a local Svix test secret whose base64 decodes to a plain fixture phrase |
  | generic-api-key | `tests/unit/newsletter-core.test.ts:83` (2) | `re_marketing_key_123`-style fixture |
  | generic-api-key | `tests/unit/scheduled-workflow-guard.test.ts:134` (2) | `test-cron-secret-…` fixture |
  | generic-api-key | `tests/integration/hidden-debate-guard-db.test.ts:212` (3) | `cron-test-secret-…` fixture |
  | linkedin-client-secret | `tests/e2e/wf-public-controls.spec.ts:20` | false positive (`linkedinUrl` variable) |
  | generic-api-key | `src/components/ui/EconomicTicker.tsx:76` | false positive (a localStorage key name) |

- **Custom scan** for the credential types in the past incident, which gitleaks' default rules can miss (Resend
  `re_…_…`, Google `GOCSPX-`, Supabase `sb_secret_`/`sbp_`, JWTs, GitHub/Vercel tokens, private keys, Postgres URLs
  with passwords, and `NEXTAUTH_SECRET=`/`SUPABASE_SERVICE_ROLE_KEY=`/`RESEND_API_KEY=`/`GOOGLE_CLIENT_SECRET=`/
  `CRON_SECRET=`/`DATABASE_URL=` assignments) over every added line of every commit: **no real credential**. All 26
  hits are placeholders (`[password]`, `your-…`, `eyJ...`) in `.env.example`, local-only Docker/CI passwords, or
  test fixtures (`hunter2`-style).
- **Files ever committed:** the only `.env*` file in history is `.env.example`; no `.pem`, `.key`, `.p12`, dumps or
  credential files.
- **Not a secret, but public:** the historic seed passwords (H2) and the team's contact address
  `theconsilium.editor@gmail.com` (82 occurrences, published on the site anyway).
- The past incident's rotated Supabase, Google OAuth, Resend and NextAuth secrets were never committed.

## Checks run and results

Run on `audit/code-health-security` (= `main` `b96da064` + this report), with other sessions loading the machine
(load average 150 to 300).

| Command | Result |
|---|---|
| `npm run typecheck` | **Pass** (exit 0, 589 s) |
| `npm run lint` | **Pass**: 0 errors, 1 warning (unused `eslint-disable` at `src/app/global-error.tsx:168`) |
| `npm run test:unit` | **Pass**: 194 of 194 files, 2,488 of 2,488 tests, exit 0, 58 s (run at 09:56 on 2026-12-02, load average about 20). The first run, at load 150 to 300, failed 33 tests in 8 files, all `Test timed out in 5000ms` (for example `tests/unit/backup-scripts.test.ts`, which spawns shell scripts). Re-running those 10 files alone at low load: 198 of 198 pass. So the failures were the machine, not the code. This branch is `main` plus this report, so `main` behaves the same. The `Turbopack build failed with 56 errors` lines in the log are expected output: `tests/unit/next-build-font-retry.test.ts` feeds fake failing builds to the font-retry wrapper (its comment at line 8). |
| `npm run test:integration` | **6 of 30 files fail, all for lack of a local database** (`Database "consilium" does not exist`); 18 pass, 6 skip; 218 tests pass. See L12. The real DB suites (`DB_BACKED_SUITES`) run only under `npm run test:e2e`, which another session had reserved (see Assumptions). |
| `npm run audit:types` | 98.58% typed |
| `npm run audit:dead` (knip) | exit 1: 22 unused files (2 in `src`), 48 unused exports, 33 unused types; see Code health |
| `npm run audit:dup` (jscpd) | 35 clones, 576 lines, 0.62% |
| `npm audit` | 35 advisories: 3 critical, 15 high, 15 moderate, 2 low. Analysis below |
| `npm outdated` | 50 packages behind; 10 are major versions behind. Summary below |

### `npm audit`: what is actually reachable

- **`@auth/core` (critical, GHSA-7rqj-j65f-68wh email normaliser; high, GHSA-xmf8-cvqr-rfgj `getToken` throws on a
  malformed Bearer header; moderate, GHSA-x445-f3h2-j279).** Not reachable. The flagged copy is
  `node_modules/@auth/core` 0.34.3, installed only because `next-auth` 4.24.15 lists it as an *optional peer*
  (`node_modules/next-auth/package.json:101-112`; `package-lock.json` marks it `"optional": true, "peer": true`).
  next-auth v4's runtime JavaScript never imports it (only its `.d.ts` files mention it), and only the Google and
  Credentials providers are configured (`src/lib/auth.ts:126,151`), so no email provider exists to be bypassed. The site's `getToken` is next-auth v4's own (`src/proxy.ts:4`), which already returns
  `null` on a bad Bearer value (`node_modules/next-auth/jwt/index.js:84-90`) and is wrapped in `.catch(() => null)`
  (`src/proxy.ts:86`). `@auth/prisma-adapter` carries its own, fixed `@auth/core` 0.41.3. **Do not apply npm's
  suggested fix** (`next-auth@4.24.7`, a downgrade).
- **`cross-spawn` (critical, GHSA-ghv9-86vm-4v8m)**: command injection on **Windows** batch files only. Dev tooling;
  the site runs on Linux.
- **High, all transitive and server-side tooling**: `undici`, `ws`, `zod`, `fast-uri`, `hono`, `mysql2`, `effect`,
  `deepmerge-ts` (pulled in by Prisma's CLI/config and dev server, ESLint, Vite/Vitest); `brace-expansion`,
  `browserslist`, `js-yaml`, `smol-toml`, `vite`. None of these handles visitor input in the deployed site as far
  as I can trace. `undici` is the one worth upgrading soon, because Node's `fetch` paths may use it.
- Fix: `npm update` within the current ranges, then a full test run, as its own PR (L13). Not done here: it changes
  the lockfile widely, which is not a "small, low-risk" fix.

### `npm outdated`

50 packages behind. In-range (minor/patch) updates waiting include Prisma 7.6 → 7.10.1, TipTap 3.31 → 3.35,
`@supabase/supabase-js`, `resend` 6.12 → 6.41, `pg`, Tailwind 4.3, Vitest 4.1.12, knip 6.50. Major versions behind:
TypeScript 5.9 → 7.0, ESLint 9 → 10, `framer-motion` 12 → 14, `react-chartjs-2` 5 → 6, `dotenv` 16 → 18,
`htmlparser2` 10 → 12, `jscpd` 4 → 5, `@vitest/coverage-v8` 4 → 5, `@types/node` 20 → 26. Note `eslint-config-next` is
16.2.2 while `next` is 16.4.6; keep them aligned. Majors need their own planned upgrade; none is a security issue.


## What is actually good (do not touch)

- **Session model** (`src/lib/auth.ts`): DB-backed role/ban/active on every read, credential-stamp revocation,
  fail-closed when the DB is unreachable, origin-comparing `redirect` callback, Google sign-in refuses unverified
  emails and will not merge into an unverified password account.
- **`requireVerifiedSessionUser`** and the role lists in `src/lib/rbac.ts`: one place per permission, used
  consistently by every route.
- **Article write path** (`src/app/api/articles/[id]/route.ts`): optimistic concurrency, guarded writes, explicit
  publication confirmation, copy-edit vs correction separation with audit rows, slug locking.
- **Render pipeline** (`src/lib/articleRender.ts`, `articleSanitize.ts`, `math/`): escape, allowlist, then nonce
  placeholders for KaTeX with `trust` off and size caps.
- **Cron and webhook authentication** (`src/lib/cronAuth.ts`, `src/lib/newsletter/webhooks.ts`): constant-time,
  narrowly scoped secrets.
- **Supabase permissions discipline**: RLS and revokes in every new migration, plus the CI Data API harness.
- **Test-harness safety**: `vitest.config.ts` refuses non-local databases; DB suites only run in the isolated
  launcher; seeds refuse non-loopback databases without explicit passwords (#146).
- **Proxy** (`src/proxy.ts`): segment-wise public prefixes, server-owned identity header, matcher pinned by a test.
- **Postinstall scripts**: version-pinned, exact-match, fail-closed.
- **Upload validation**: magic bytes, no SVG, per-bucket roles and sizes.

## Fix pull requests

| PR | Branch | Finding | State |
|---|---|---|---|
| [Zanie567/The-Consilium#214](https://github.com/Zanie567/The-Consilium/pull/214) | `fix/last-admin-self-delete` | H1 | Draft, not merged. On that branch: typecheck pass, lint pass (same 1 warning), `test:unit` 2,459/2,459 pass |

No other Critical/High finding has a code fix that is both clear and low-risk: H2 needs the production check
first. Medium findings were deliberately not turned into PRs, per the brief.

## For the owner (in order)

1. Run the H2 `SELECT` (read-only). If it returns a row, treat it as Critical.
2. Review and merge the H1 PR.
3. Do **not** run `npm audit fix` for the `next-auth` critical: it is unreachable and the suggested fix is a downgrade
   (see Checks). Plan a separate `npm update` PR instead (L13).
4. Decide on M1 (sign-in throttling) and M2/M6 (hash and merge the reset flow); both are small, test-covered
   changes I can make on request.
5. M5: add `/api/latest-article` to the proxy's public list (a one-line fix) if the EconSoc feature is still wanted.
6. Housekeeping: `git worktree list` in `~/The-Consilium/code` shows 10 worktrees registered under
   `~/Projects/The-Consilium/worktrees/…` (marked prunable) while the folders are in `~/The-Consilium/worktrees/`.
   Do **not** run `git worktree prune`; run `git worktree repair <each path>` first (per `~/.claude/CLAUDE.md`).
