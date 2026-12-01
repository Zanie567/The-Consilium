# Infrastructure audit, December 2026

Read-only audit of The Consilium (theconsilium.co.uk), carried out on the night of 1 December 2026 against
`main` at `b96da064`. Nothing in production was changed: no deploys, no database or storage writes, no workflow
runs, no settings changes. The only things read from live systems were plain GET page loads of the public site,
DNS lookups, the GitHub API (read-only), and the *names and scopes* of Vercel environment variables (never values).

## Summary

The site itself is in better shape than most student projects: public pages are cached at the CDN and load in
about 2.5 to 4.5 seconds on an emulated slow phone; preview deployments are already cut off from the production
database; the scheduled-publishing path has a watchdog; cron endpoints use constant-time secret checks; and
many runbooks exist.

The risks are all in **operations rather than code**, and three of them would hurt badly on a bad night:

1. **There is no automatic backup.** Supabase Free takes none, and the newest backup the repository can evidence
   is 16 October (database) and 15 October (images): 46 days old today.
2. **Nothing would tell you the site is down.** There is no uptime monitor and no error tracker; Vercel Hobby keeps
   runtime logs for one hour; and the only watchdog runs on GitHub's scheduler, which in the last 7 days fired
   18 times instead of 168.
3. **One command or one push can change production with no safety net.** `main` has no branch protection (Vercel
   deploys every push straight to production), secret scanning is off on this public repository, and
   `npm run db:push` reads `.env.local`, which has historically held the production database URL.

The handover risk is the fourth theme: every service (Vercel Hobby, Supabase, Resend, the domain registrar, GitHub)
sits in one personal account, and the knowledge is spread across 69 Markdown files with no single entry point.
A `HANDOVER.md` outline is included with this report.

## Do this week (5 items)

| # | Action | Who | Time | Finding |
|---|---|---|---|---|
| 1 | Take a fresh database + Storage backup with `scripts/backup/take-supabase-backup.sh`, verify it, and put a second encrypted copy somewhere other than your Mac. Set a monthly calendar reminder. | Owner | ~40 min | F1 |
| 2 | Create a free external uptime monitor (for example UptimeRobot or Better Stack free tier, both external services with no code change) on `https://theconsilium.co.uk/` and one article URL, alerting your phone. Then check GitHub *Settings > Notifications > Actions* sends you failure emails. | Owner | 15 min | F2 |
| 3 | Protect `main`: require a pull request and the "Typecheck, test, build" CI check; block force-push and deletion. Turn on secret scanning and push protection (free on public repositories). | Owner | 10 min | F3 |
| 4 | Make `npm run db:push` refuse any non-local database (call the existing `assertSafeTestDatabaseHost` unconditionally in `prisma.config.ts`, or point the script at a guarded wrapper). Until then, keep no production values in any `.env.local`. | Code PR | 30 min | F4 |
| 5 | In Vercel, re-create the Production `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and `NEXTAUTH_SECRET` as **Sensitive** variables, and remove `DIRECT_URL` from Production (the deployed site never reads it). | Owner | 15 min | F6 |

## Findings, ranked by risk

Risk = likelihood × damage, for a site run on free tiers by one student. Each finding has evidence and a fix.

### F1. No automatic backups; newest evidenced backup is 46 days old — **High**

**Evidence**
- Supabase Free includes no automatic backups and no point-in-time recovery; Supabase recommends regular
  `supabase db dump` exports kept off-site ([pricing](https://supabase.com/pricing),
  [backups docs](https://supabase.com/docs/guides/platform/backups),
  [Free plan backups FAQ](https://supabase.com/kb/faqs/platform/free-plan-backups)).
- `docs/remediation/backup-and-verify.md:3` states "Supabase's Free plan takes no automatic backups, so this is the
  only way back". Its status section (lines 8 to 30) records the most recent verified backup as
  `consilium-prod-20261016T135715Z`, the Storage copy as `storage-20261015T145909Z` (41 objects), and that production
  had 59 Storage objects by 22 October. It also notes "Independent passphrase access and an off-device second copy
  were not verified."
- No workflow, cron or script takes backups automatically (`.github/workflows/` and `vercel.json` contain none).
- The encrypted backup volume was not mounted tonight (`ls /Volumes` shows only `Macintosh HD` and `Recovery`), so
  I could not check for anything newer. If you have taken one since, this finding drops to Medium.

**What goes wrong:** a bad migration, a bug in a delete path (this happened once: see `scheduler-purge-defects` in
the project history) or an account problem loses everything since 16 October, and all images uploaded since
15 October.

**Fix:** (1) This week, run the existing backup and verify scripts and make a second copy off the Mac.
(2) Next, automate a weekly logical dump: a scheduled GitHub Actions job in the **private** Testing mirror (never the
public repo, whose logs are world-readable) running `pg_dump` with a read-only role and uploading an encrypted
artifact, or simply a monthly reminder if you prefer manual. (3) When the site matters enough to pay for, Supabase
Pro ($25/month) gives daily backups kept 7 days and never pauses.

### F2. No alerting: a 3am outage would go unnoticed until someone visits — **High**

**Evidence**
- No error tracking or monitoring code: no `instrumentation.ts`, and no Sentry, Logtail, Axiom, Better Stack or
  Vercel Analytics package in `package.json`. Errors are only `console.error`ed, for example
  `src/app/global-error.tsx:29-30` ("Surface for an error-reporting service" with nothing behind it).
- Vercel Hobby keeps runtime logs for **1 hour** ([Vercel limits](https://vercel.com/docs/limits)). By morning the
  evidence of a 3am failure is gone.
- The only watchdog is `.github/workflows/scheduler-health.yml`, scheduled hourly (`cron: '23 * * * *'`, line 38).
  It covers scheduled publishing only, and it fails (so GitHub emails someone) on a non-200 answer. GitHub run
  history (`gh run list --workflow scheduler-health.yml`) shows **18 scheduled runs in the last 7 days instead of
  168**: median gap 5.9 hours, longest 15.2 hours. `award-trophies.yml` shows the same pattern (18 runs, median gap
  5.8 h). GitHub documents that scheduled runs can be delayed or dropped under load
  ([events that trigger workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)).
- The failure email is GitHub's, sent according to the account's notification settings, which cannot be checked from
  code (the workflow's own header says so, lines 19 to 22).
- GitHub disables scheduled workflows in a public repository after 60 days with no repository activity (same GitHub
  page). After a quiet summer, every scheduled job, including the watchdog, would silently stop.

**What would tell you the site broke at 3am today:** nothing, until a reader complains or the watchdog's next
irregular run (possibly hours later) emails whoever GitHub chooses.

**Fix:** (1) An external uptime monitor on the homepage and one article (free tiers check every 1 to 5 minutes and
can text or push to a phone). (2) A cheap `GET /api/health` that runs `SELECT 1` and returns 200/503, monitored the
same way, so a database outage is caught even though pages are served from the CDN cache (a cached homepage stays up
while the database is down). (3) Later, a free error tracker (Sentry's free plan) through Next's
`instrumentation.ts`; that is a new dependency, so list it properly when you add it. (4) Put a monthly reminder to
look at the Actions tab, or keep one tiny monthly commit, so the 60-day auto-disable never bites.

### F3. `main` is unprotected and deploys straight to production; secret scanning is off — **High**

**Evidence**
- `gh api repos/Zanie567/The-Consilium/branches/main/protection` returns "Branch not protected". The only ruleset,
  "Safety" (rules `deletion`, `non_fast_forward`), has `enforcement: disabled` and no target refs.
- Two accounts can push: `Zanie567` (admin) and one collaborator with `write`.
- `README.md:116` says "Pushes to `main` trigger a production deployment automatically", and
  `scripts/vercel-ignore-build.mjs:3-5` confirms production builds are never skipped. Vercel deploys whether or not
  CI passed, so CI (`.github/workflows/ci.yml`) only protects you if you wait for it.
- Repository security settings (`gh api repos/Zanie567/The-Consilium --jq .security_and_analysis`): secret scanning
  `disabled`, push protection `disabled`, Dependabot security updates `disabled`. The repository is **public**
  (`gh repo view --json visibility` → `PUBLIC`).

**What goes wrong:** a mistaken push (or a compromised collaborator account) is live within minutes, and a committed
key in a public repository is found by scrapers in minutes too.

**Fix:** a branch rule on `main` requiring a pull request and the "Typecheck, test, build" check (the fast job; the
hour-long browser job can stay advisory), blocking force-push and deletion. Enable secret scanning, push protection
and Dependabot alerts (all free on public repositories). Optionally turn on Vercel's "deploy only when checks pass"
behaviour once branch protection exists.

### F4. `npm run db:push` can rewrite the production schema from a laptop — **High**

**Evidence**
- `package.json:13`: `"db:push": "prisma db push"`.
- `prisma.config.ts:6` loads `.env.local`, and the only host guard (lines 14 to 16) runs **only** when
  `TEST_HARNESS=1`. Any other run uses whatever `DIRECT_URL` is in `.env.local`.
- `.env.local` has held the production database URL before (`docs/schema-drift-and-article-comments-plan.md:4-5`:
  "the one `.env.local`'s `DATABASE_URL`/`DIRECT_URL` point at").
- Production contains objects Prisma does not know about: functional unique indexes
  (`tags_canonical_identity_key`, `subscribers_normalized_email_key` in `supabase/migrations/`), RLS policies,
  triggers and the `scheduler_invocations` table. `scripts/setup-test-db.sh:80` notes "Functional indexes/checks/RLS
  are not represented by Prisma db push". A `db push` against production would try to reconcile the database to the
  Prisma schema, which can drop what it does not recognise (Prisma asks before data loss, but one "y" is enough).
- `README.md:102` warns never to do this, but nothing enforces it.

**Fix:** guard `db:push`, `db:seed` and `db:studio` with the existing `scripts/lib/assertSafeTestDatabaseHost.ts`
regardless of `TEST_HARNESS`, so they refuse any non-local host. Keep production credentials out of `.env.local`
entirely; use a separate, explicitly named file for the rare read-only production session.

### F5. Scheduled jobs: timing is unreliable; two report "success" when they failed; three print raw errors to public logs — **Medium**

Per-workflow detail (all schedules are UTC; "observed" is from `gh run list`, last 200 runs):

| Workflow | Calls | Auth | Schedule → observed | Runs twice? | Failure alerts |
|---|---|---|---|---|---|
| `publish-scheduled.yml` | `POST /api/publish-scheduled` | `Bearer CRON_SECRET` (env) | manual only; **Supabase Cron** publishes every 5 min (latest health check: `supabase.state: active`, last call 1 min ago) | Safe: publish claims each article; 2 publishers is supported | Run fails on non-200 or non-JSON; watchdog alerts on overdue articles |
| `scheduler-health.yml` | `POST /api/cron/scheduler-health` | `Bearer` (env) | hourly → 18 runs/7 days | Safe (read + de-duplicated alert row) | Fails on `alert: true` or non-200 |
| `award-trophies.yml` | `POST /api/award-trophies` | `x-cron-secret` (inline) | hourly at :00 → 18 runs/7 days | Safe: checks existing rows, `createMany(skipDuplicates)` (`route.ts:51-69`) plus `@@unique([articleId, trophy])` | Fails on non-200 |
| `recalculate-streaks.yml` | `POST /api/cron/recalculate-streaks` | `Bearer` (inline) | 02:00 → latest run 18:13 (16 h late) | Safe: recomputes from scratch | **Returns 200 even if every author failed** (`route.ts:56`) |
| `update-engagement-scores.yml` | `POST /api/cron/update-engagement-scores` | `Bearer` (inline) | 03:00 → latest run 20:02 (17 h late) | Safe: overwrites a derived column | **Returns 200 even if every article failed** (`route.ts:57`) |
| `purge-trash.yml` | `POST /api/cron/purge-trash` | `Bearer` (env) | 03:17 → latest run 21:10 | Safe: deletes only past retention, audited; manual runs default to dry run | Fails on any per-article error (HTTP 500) |
| `newsletter-tick.yml` | `POST /api/cron/newsletter` | `NEWSLETTER_CRON_SECRET` or `CRON_SECRET` | manual only; never run | Documented idempotent | Fails on non-200 |
| Vercel cron (`vercel.json:4-5`) | `GET /api/cron/cleanup-article-images` 03:00, `GET /api/cron/cleanup-reading-analytics` 04:00 | Vercel sends `Bearer CRON_SECRET` | once a day, "anywhere within the hour" on Hobby ([limits](https://vercel.com/docs/limits)) | Safe: removes unused objects / rows older than 90 days | **None**: Vercel cron failures alert nobody, and logs last 1 h |

Also:
- `/api/cron/predictions` (FRED auto-scoring) exists but nothing calls it: no workflow, no `vercel.json` entry, no
  Supabase job (`grep -rn "cron/predictions"` finds only the route). Prediction events never resolve automatically.
- The public repository's Actions logs are world-readable. `award-trophies.yml:52`, `recalculate-streaks.yml:53` and
  `update-engagement-scores.yml:53` `cat` the whole response body, and on failure those routes return the raw error
  message (`award-trophies/route.ts:85-87`, `recalculate-streaks/route.ts:58-60`,
  `update-engagement-scores/route.ts:59-61`), which for a database error can include host or schema detail.
  `purge-trash` and `publish-scheduled` were already fixed to avoid this.
- Three workflows put `${{ secrets.CRON_SECRET }}` directly in the script text (`award-trophies.yml:40`,
  `recalculate-streaks.yml:40`, `update-engagement-scores.yml:40`) instead of through `env:` like the others.
  GitHub masks it in logs, so this is hygiene, not a leak.
- **Minutes:** the scheduled jobs use well under 1 runner-minute each, about 40 runs a week: negligible, and free on a
  public repository. The private Testing mirror also triggers them on schedule, but its jobs are skipped by the
  `if: github.repository == ...` guard (mirror runs show `conclusion: skipped`), so they cost nothing.

**Fix:** (1) Make streaks and engagement return 500 when `errors > 0` (or when `errors === processed + errors`) so
the run goes red. (2) Return a reference id instead of the raw message, as `purge-trash` does, and stop `cat`ing
bodies. (3) Move the inline secrets to `env:`. (4) Decide on `/api/cron/predictions`: schedule it (daily is enough)
or delete it. (5) Move `award-trophies` off minute `:00`, which GitHub says is the busiest. (6) Accept that GitHub
schedules are best-effort; anything time-critical belongs in Supabase Cron, as publishing already does.

### F6. Production secrets are stored as "Non-sensitive" in Vercel; one is not needed — **Medium**

**Evidence** (`vercel env ls --project the-consilium`, names and types only): `DATABASE_URL`, `DIRECT_URL`,
`SUPABASE_SERVICE_ROLE_KEY` and `NEXTAUTH_SECRET` in Production have type **Non-sensitive**; newer entries
(`CRON_SECRET`, `RESEND_API_KEY`, `PUBLISH_CRON_SECRET`) are Sensitive. Non-sensitive values can be read back by
anyone with access to the project (dashboard or `vercel env pull`); Sensitive values cannot. `DIRECT_URL` is never
read by the deployed app (`grep -rn DIRECT_URL src` finds only testing-mode guards; `.env.example:10-13` says "The
deployed site does NOT use this; only local DB tooling does").

**Fix:** re-create the four as Sensitive (same values are fine; rotating is better if anyone else has ever had
project access), delete Production `DIRECT_URL`, then redeploy.

### F7. Database migrations are hand-applied with no drift check; article indexes were reported missing — **Medium**

**Evidence**
- The base schema comes from `prisma db push` and later changes are hand-applied SQL from `supabase/migrations/`
  (33 files) through the SQL editor or API (`docs/remediation/migration-registry.md:17-20`). `prisma/migrations/` holds
  one folder from 2024. The README describes the same process (`README.md:104-108`).
- Nothing compares production with `prisma/schema.prisma`. The last recorded comparison
  (`docs/schema-drift-and-article-comments-plan.md:9-21`, 14 October) found **every non-unique index on `articles`
  missing** in production: `authorId`, `categoryId`, `(status, deletedAt)`, `publishedAt`, `scheduledAt`
  (`prisma/schema.prisma:244-248`). No later migration adds them (`grep -i "create index" supabase/migrations/*`).
  I could not query production tonight, so this may have been fixed by hand since.
- Foreign keys with no leading index (parsed from `prisma/schema.prisma`), the ones that matter for real queries:
  `debates.forArticleId` and `debates.againstArticleId` (every public article list runs a `NOT EXISTS` against them
  through `HIDDEN_DEBATE_EXCLUSION`, `src/lib/articleQueries.ts:76-79`); `comments.parentId` (reply threads);
  `bookmarks.articleId`, `notifications.articleId`, `reading_progress.articleId` (scanned when an article is purged).
- At about 25 articles none of this is slow yet; the risk is silent degradation as tables grow.

**Prisma `db push` vs migrations, the risk in one line:** there is no ledger of what production contains, so a
rebuild from the repository (disaster recovery, a staging project, a new maintainer) cannot be trusted to produce
the same database.

**Fix:** (1) Add a read-only CI or manual check that runs `prisma migrate diff --from-url <prod read-only> --to-schema
prisma/schema.prisma` (or a `pg_indexes` query) and reports drift. (2) Add the missing `articles` indexes plus
`(status, deletedAt, publishedAt DESC)` and `debates(forArticleId)`, `debates(againstArticleId)`,
`comments(parentId)` in one reviewed migration. (3) Longer term, generate a baseline with `prisma migrate diff
--from-empty` so the repository can rebuild the database from nothing.

### F8. Preview deployments are safe from production, but useless for testing; there is no staging — **Medium**

Answer to the brief's question: **no, previews do not use production env vars or the production database.**

**Evidence** (`vercel env ls`): the general Preview scope has only its own `NEXTAUTH_SECRET` plus `FRED_API_KEY` and
`ALPHA_VANTAGE_API_KEY` (shared by all environments). It has no `DATABASE_URL`, Supabase keys, `CRON_SECRET` or
`RESEND_API_KEY`. One branch-scoped set (`feat/public-appointments-testing-mode`) points at the separate
consilium-testing Supabase project with `TESTING_MODE_ENABLED=1`, `EMAIL_TRANSPORT=capture-db` and
`OUTBOUND_INTEGRATIONS_DISABLED=1`.

**What a preview visit could write:** to production, nothing. The view counter (`src/components/ui/ViewCounter.tsx:36-47`)
and page counter (`SitePageViewCounter.tsx:42`) POST to the preview's own `/api/analytics/track`, which has no
database there and fails. Vercel cron only runs on production deployments. The only shared credentials are the two
market-data API keys, so heavy preview traffic could use up their quotas.

**The catch:** without a database every database-backed page returns 500 on a preview, so previews can only test
static pages and routing. Supabase Free allows 2 active projects and both are used (production and consilium-testing),
so a third "staging" project is not possible for free.

**Safe setup, in order of cost:**
1. Keep it as it is, and treat the local isolated stack (`npm run test:e2e`) as staging. $0.
2. Point Preview at consilium-testing when it is not in use for testing mode, with the same capture-only email and
   disabled-integrations settings as the branch-scoped entries. $0, but one project serves two purposes.
3. Supabase Pro ($25/month) for a proper staging project with branching.

### F9. Raw view tables grow forever against a 500 MB database limit — **Medium-Low**

**Evidence:** every page view writes a row (`/api/analytics/track`); the only bot filter is a user-agent regex
(`src/app/api/analytics/track/route.ts:6`: `/bot|crawler|spider|headless|preview/i`). The retention job prunes
only `article_engagement_sessions` after 90 days (`src/lib/analyticsEngagement.ts:74-86`); nothing ever deletes from
`article_views` or `site_views` (`grep -rn "articleView.deleteMany\|siteView.deleteMany" src` finds nothing).
Supabase Free allows a 500 MB database ([pricing](https://supabase.com/pricing)); the database was about 15 MB in
October (`docs/remediation/backup-and-verify.md:4`). A crawler that does not say "bot" can add rows quickly.

**Fix:** roll old raw views into daily per-article counts and delete raw rows older than, say, 13 months, in the
existing daily analytics cleanup. Check database size monthly in the Supabase dashboard.

### F10. Email authentication is half-done — **Medium-Low**

**Evidence** (DNS lookups with `host`, 1 December):
- Resend's DKIM key exists at `resend._domainkey.theconsilium.co.uk`, and the bounce subdomain has
  `send.theconsilium.co.uk TXT "v=spf1 include:amazonses.com ~all"` and an MX to Amazon SES feedback. Mail from
  `noreply@theconsilium.co.uk` (`src/lib/email.ts:5`) therefore passes DMARC through aligned DKIM.
- `_dmarc.theconsilium.co.uk` is `v=DMARC1; p=none;` with **no `rua`**: no enforcement and no reports, so you would
  never learn that someone is spoofing the domain.
- The root domain has **no SPF record and no MX**. Replies to `noreply@` bounce (probably intended); spoofed mail
  claiming to be from `@theconsilium.co.uk` is not rejected anywhere.
- Unsubscribe: all mail sent today is transactional (password reset, verification, editorial notifications, moderation;
  the 20 call sites of `sendEmail`), which under UK PECR needs no unsubscribe link. The newsletter, which is
  marketing, is built to use Resend's per-recipient unsubscribe placeholder, which Resend also turns into a
  `List-Unsubscribe` header (`src/lib/newsletter/render.ts:4`), and has its own `/api/newsletter/unsubscribe` route.
  It is not live: Production has no `NEWSLETTER_DELIVERY` or `RESEND_WEBHOOK_SECRET` (`vercel env ls`).
- Bounces: newsletter bounces and complaints would arrive through the signed webhook (`src/app/api/webhooks/resend/route.ts`),
  which refuses every call until `RESEND_WEBHOOK_SECRET` is set. Transactional sends only log a rejection
  (`src/lib/email.ts:56-63`); Resend's own account-level suppression stops repeat sends to hard-bounced addresses.
- Resend Free allows 3,000 emails a month and **100 a day** ([pricing](https://resend.com/pricing)). Once the
  newsletter has more than about 100 subscribers, one edition exceeds the daily cap.

**Fix:** add `rua=mailto:<an inbox you read>` to DMARC now; after two clean weeks of reports move to `p=quarantine`.
Add `v=spf1 -all` on the root domain (nothing sends with a root-domain envelope; Resend uses `send.`). Before the
newsletter goes live, set the webhook secret and plan for the 100-a-day cap (send in batches, or Resend Pro at $20/month).

### F11. GitHub Actions costs nothing only because the repository is public — **Low now, High if made private**

**Evidence:** recent successful CI runs take about 80 runner-minutes each (jobs: 2 to 3 + 2 to 4 + 8 to 12 + 56 to 62
+ 4 minutes; `gh api .../actions/runs/<id>/jobs` for runs 46474625073, 46441314968, 46429899189, 46427129261,
46414519683). There were 100 CI runs between 26 October and 1 December (48 cancelled part-way). Standard runners are
free for public repositories; a private repository on GitHub Free gets 2,000 minutes a month, which this would use up
in about 25 full runs.

**Fix:** if the repository is ever made private (or moved to a society organisation on a free plan), make the hour-long
"Critical roles" job manual or nightly instead of per-push.

### F12. Performance is acceptable; fonts and client JavaScript are the next wins — **Low**

**Method:** PageSpeed Insights' API returned HTTP 429 without a key, so I measured in headless Chromium through
Playwright with a phone viewport, 150 ms latency, 1.6 Mbit/s download and 4× CPU slowdown, one cold load per page,
with every non-GET request blocked and `sendBeacon` and POST `fetch` stubbed out so no visit was recorded. These are
lab numbers, not Lighthouse scores.

| Page | TTFB | FCP | LCP | CLS | Transfer | Requests | JS | Fonts |
|---|---|---|---|---|---|---|---|---|
| `/` | 292 ms | 2.87 s | 3.15 s | 0 | 754 KB | 41 | 217 KB | 176 KB |
| `/articles/argentinas-money-printer-is-out-of-business` | 225 ms | 2.52 s | 2.64 s | 0.006 | 564 KB | 40 | 229 KB | 176 KB |
| `/category/analysis` | 262 ms | 1.89 s | 4.46 s | 0 | 770 KB | 42 | 229 KB | 176 KB |

Google's "good" LCP threshold is 2.5 s, so all three are in "needs improvement" on a slow phone.

- **Caching is good.** All three pages answered `x-vercel-cache: HIT` (curl, 1 December), from 1-hour ISR
  (`export const revalidate = 3600` in `src/app/(home)/home-section/[category]/page.tsx:12`,
  `src/app/articles/[slug]/page.tsx:55`, `src/app/category/[slug]/page.tsx:25`), and the proxy skips anonymous page
  requests (`src/proxy.ts:201-220`). `sitemap.xml` and `feed.xml` are deliberately dynamic but read from a tagged data
  cache (`src/lib/publicFeeds.ts:101-105`).
- **Fonts:** four font files, 176 KB, on every page. Playfair Display is requested in six weights
  (`src/app/layout.tsx:26`). It is a variable font, so dropping the `weight` array (or keeping only the weights the
  CSS uses) should cut this roughly in half.
- **Category LCP** is a card image (`IMG.object-cover`) that becomes the largest element 2.6 s after first paint;
  giving the first card's image `priority` (no lazy loading) should bring it close to FCP.
- **Client components:** 143 of 248 `.tsx` files start with `'use client'`. Public-page candidates worth checking for
  a server version: `src/components/ui/AnimateIn.tsx` and `ReadingProgress.tsx` (framer-motion on public pages).
- **Images:** cards and covers use `next/image` (18 files) restricted to three hosts (`next.config.ts:82-89`). Figures
  inside article bodies are server-rendered as raw `<img>` with width and height but no `loading="lazy"` and no
  resizing (`src/lib/figureRender.ts:19`), so a large uploaded figure is sent to phones at full size. Adding
  `loading="lazy" decoding="async"` there is a one-line win.

### F13. SEO and sharing: solid basics, a few standards gaps — **Low**

Checked on the live site (GET only): `robots.txt`, `sitemap.xml` (66 URLs), `feed.xml`, and the `<head>` of the three
pages above.

- Good: canonical tags on all three pages; apex is the single host (`www` and `http` answer 308 to
  `https://theconsilium.co.uk/`); HSTS `max-age=63072000`; `robots.txt` blocks `/editorial/`, `/admin/`, `/api/`,
  `/profile` and links the sitemap; Open Graph and `summary_large_image` Twitter cards everywhere; article JSON-LD
  with headline, dates, author, publisher logo and `mainEntityOfPage`.
- Structured data uses `"@type": "Article"` (`src/app/articles/[slug]/page.tsx:251`), not `NewsArticle`. For a
  news publication `NewsArticle` is the more specific type Google documents for news content; the author `Person`
  also has no `url` (the author pages exist).
- RSS (`src/lib/publicFeeds.ts:120-126`): valid RSS 2.0 with 20 items, parseable dates and GUIDs, but no
  `<atom:link rel="self">` (the W3C feed validator recommends one), and `<author>` holds a name where RSS 2.0 expects an
  email address; use `<dc:creator>` for names.
- Article `og:image` is the original `.webp` on the Supabase Storage host, with no `og:image:width/height`. Some
  link-preview crawlers handle WebP poorly; a generated JPEG/PNG share image per article would be safer.
- Category pages use `og:title` "The Consilium" and have no `og:url`, so shared category links all look the same.
- The sitemap still lists `/trading-challenge`; another branch is removing that page, so remove it from the sitemap there.

### F14. Bus factor: one person, one personal account per service — **Medium (grows over time)**

**Evidence**
- Vercel project is on a personal Hobby scope (`zanie567s-projects`). Vercel's terms limit Hobby to "personal or
  non-commercial use" ([terms](https://vercel.com/legal/terms)), and Hobby has no team seats, so a successor needs
  a project transfer or a Pro team.
- GitHub repository is under a personal account (`Zanie567`), with one write collaborator.
- DNS is at the registrar's DNS (`NS dns1/dns2.registrar-servers.com`), in whatever account bought the domain.
- Supabase, Resend, Google Cloud (OAuth and Search Console service account, see `GSC_*` in `vercel env ls`) and
  the FRED / Alpha Vantage API keys are separate accounts.
- Supabase Free pauses a project after a week of low activity and can be restored for a limited time
  ([pausing FAQ](https://supabase.com/kb/faqs/platform/free-project-pausing)); a summer with no traffic and no owner
  is a real risk.
- Documentation exists but is scattered: 69 Markdown files under `docs/`, plus `README.md`, with strong runbooks
  (`docs/scheduler-supabase-cron.md`, `docs/remediation/backup-and-verify.md`, `docs/remediation/migration-registry.md`,
  `docs/operations/*`) but no single starting point listing accounts, secrets, renewal dates and monthly chores.
  `README.md:118-121` still describes a two-person review process.

**Fix:** move accounts to society-owned identities (a shared society email as owner, you as member), record the
domain renewal date, and keep `HANDOVER.md` (outline in this PR) current. See the outline for what a successor needs.

## The rest: smaller items

- No CAA record on the domain (`host -t CAA` → none). Optional: `0 issue "letsencrypt.org"` limits who can issue
  certificates for it.
- `next.config.ts:10` keeps `'unsafe-inline'` in `script-src`; a nonce-based CSP is the documented follow-up.
- Six trashed articles are kept forever because seed debates (`seed-debate-*`) reference them (purge-trash public log,
  1 December). Seed data in production: delete the seed debates or unlink them.
- Local Node is 20; `.nvmrc` asks for 22 (CI uses 22). Tooling ran fine tonight but warned `EBADENGINE`.
- `docs/` also holds `AUDIT_MASTER_PROMPT.md`, `AI_STATE.md` and dated evidence logs; an `archive/` sub-folder would make
  the live runbooks easier to find.

## Free-tier limits and cost risks

| Service | Plan (as far as can be seen) | Limit that matters | Current position | Risk |
|---|---|---|---|---|
| Vercel | Hobby | Functions storage 10 GB (AGENTS.md); runtime logs 1 h; cron once a day; non-commercial use only | Preview skipping and CPU work done (`docs/operations/*`) | Medium: logs and terms |
| Supabase | Free | 500 MB database, 2 active projects (both used), no backups or PITR, pauses when idle | ~15 MB in October; raw views unbounded | High: backups; Medium: pause |
| Resend | Free (assumed; dashboard not checked) | 3,000 a month, **100 a day** | Transactional only | Medium once newsletter starts |
| GitHub | Free, public repository | Unlimited standard minutes while public; 60-day schedule auto-disable | ~80 min per CI run | Low; High if made private |
| Domain | Registrar account | Renewal | Renewal date not visible to me | Unknown: record it |

## Assumptions

- The repository is at `~/The-Consilium/code`, not `~/Projects/The-Consilium/code` as the global notes say; that path
  does not exist on this Mac. The audit worktree is at `~/The-Consilium/worktrees/audit-infrastructure`, next to the
  existing worktrees.
- The branch is cut from `origin/main` at `b96da064`. The main checkout's uncommitted changes (on
  `feat/math-equations`) were not touched.
- Supabase plan = Free and project facts come from repository documents and earlier session notes; I had no Supabase
  access tonight and did not query production.
- PageSpeed Insights was rate-limited (HTTP 429), so performance figures are my own throttled lab measurements, not
  Lighthouse scores. Under the same conditions they are comparable over time, not with PSI.
- Vercel environment variables were read with `vercel env ls` (names, types, scopes). No values were pulled or printed.
- Resend plan, Vercel deployment-protection settings, GitHub notification settings and the domain renewal date could
  not be checked from here.
- The draft PR is commit-message-tagged to skip a Vercel preview (docs only), following `AGENTS.md`.

## Not done, and why

- **PageSpeed Insights / Lighthouse scores:** API rate-limited without a key; installing Lighthouse would have meant
  downloading a new tool. Replaced by the Playwright measurement above.
- **Live database checks** (current indexes, database size, newest backup): would need production database access.
  Read-only queries to run when you next have a supervised session:
  `select indexname from pg_indexes where tablename = 'articles';` and
  `select pg_size_pretty(pg_database_size(current_database()));`.
- **GitHub Actions billing figures:** the API needs the `user` scope, which this token lacks; minutes were derived from
  job timings instead.
- **Any fix:** this is a read-only audit; every fix above is left for you to approve.
