# Handing over The Consilium (outline)

> **Status: outline, December 2026.** Headings and pointers only. Fill in each `TODO` before a handover and keep it
> current afterwards. Never write a password, key or connection string in this file: the repository is public.
> Say *where* a secret lives and *who* can reach it, never what it is.
> Background: `docs/audits/2026-12-infrastructure.md` (finding F14).

## 1. What this is, in one page

- What the site does, who reads it, who writes for it.
- How it is built: Next.js on Vercel, Postgres on Supabase (through Prisma), email through Resend, scheduled jobs on
  Supabase Cron and GitHub Actions.
- A diagram of the request path and the scheduled jobs. TODO

## 2. Accounts and who owns them

For each: the owning identity (ideally a society email, not a personal one), the plan, who else has access, how to
transfer it, and the renewal or billing date.

| Service | Used for | Owner identity | Plan | Others with access | Renewal / billing | How to transfer |
|---|---|---|---|---|---|---|
| Domain registrar | theconsilium.co.uk, DNS | TODO | | | TODO renewal date | |
| Vercel | Hosting, production deploys | TODO | Hobby | | | Project transfer |
| Supabase | Database, image storage, Supabase Cron | TODO | Free | | | Organisation member |
| Resend | Email sending | TODO | | | | |
| GitHub | Code, CI, scheduled jobs | `Zanie567` | Free, public | | | Repository transfer |
| GitHub (private mirror) | `The-Consilium-Testing` | | | | | |
| Google Cloud | Sign-in with Google, Search Console API | TODO | | | | |
| Google Search Console | Indexing | TODO | | | | |
| FRED, Alpha Vantage | Market ticker data | TODO | Free keys | | | New keys |
| Society email / Gmail | Contact and reply-to address | TODO | | | | |

## 3. Where the secrets live

- Vercel environment variables (Production scope): names and purpose of each; which are Sensitive. Source of truth for
  names: `.env.example`.
- GitHub Actions secrets: `CRON_SECRET`, `SITE_URL`.
- Supabase Vault: `publish_cron_secret`.
- Rotation: how to rotate each one without downtime (pairs that must match: Vercel `CRON_SECRET` = GitHub
  `CRON_SECRET`; Vercel `PUBLISH_CRON_SECRET` = Vault `publish_cron_secret`). Pointer: `docs/scheduler-supabase-cron.md`.
- Where the backup encryption passphrase is kept, and who else can reach it. TODO

## 4. Running it locally

- Prerequisites and setup: `README.md` sections "Running locally".
- The isolated test stack is the only safe way to test with data: `npm run test:setup-db`, `npm run db:seed-test`,
  `npm run test:e2e`. Never point local tooling at production.

## 5. Deploying and rolling back

- Normal path: pull request, CI green, merge to `main`, Vercel deploys production automatically.
- Previews: skipped for docs/test-only changes (`scripts/vercel-ignore-build.mjs`); no database on previews.
- Rollback: promote the previous deployment in the Vercel dashboard. TODO step-by-step.
- What CI checks, and how long each job takes (`.github/workflows/ci.yml`).

## 6. Changing the database

- The process: hand-written SQL in `supabase/migrations/`, applied manually after a verified backup.
  Pointers: `README.md` "Database", `docs/remediation/migration-registry.md`.
- Things never to run against production: `prisma db push`, `prisma migrate dev`, `supabase db push`.

## 7. Scheduled jobs

| Job | Where it runs | Schedule | What it does | If it fails |
|---|---|---|---|---|
| Publish scheduled articles | Supabase Cron | every 5 min | Publishes due articles | Watchdog alerts; manual fallback workflow |
| Scheduler health | GitHub Actions | hourly (best effort) | Watches publishing | GitHub email |
| Purge trash, streaks, engagement, trophies | GitHub Actions | daily / hourly | See audit F5 | GitHub email |
| Image and analytics cleanup | Vercel cron | daily | Removes unused images, old analytics | Nobody is told |
| Newsletter tick | Not active | | | |

Pointer: `docs/scheduler-supabase-cron.md` (activation, rollback, alert delivery).

## 8. Backups and recovery

- How to take and verify a backup: `docs/remediation/backup-and-verify.md`.
- Where backups are stored, how many copies, who can decrypt them. TODO
- How to restore, and the last time a restore was rehearsed. TODO
- What a restore does not bring back (Storage objects, Supabase Cron jobs, Vault secrets).

## 9. Monitoring: how you find out something is wrong

- Uptime monitor: TODO (service, what it checks, who it alerts).
- Error tracking: TODO.
- Where logs are (Vercel keeps runtime logs for one hour on Hobby).
- Who receives GitHub Actions failure emails.

## 10. Routine chores

- Monthly: take a backup; check database size and Vercel usage; look at the Actions tab; make sure scheduled workflows
  are still enabled (GitHub disables them after 60 days without repository activity).
- Termly: review who has access to each account; remove leavers.
- Yearly: renew the domain; review free-tier limits.

## 11. Email

- Sending domain setup (DKIM, SPF on `send.`, DMARC) and where it is managed.
- Newsletter rollout state and rules: `docs/newsletter/ROLLOUT.md`.
- Free-tier sending limits.

## 12. Content and editorial roles

- Roles (`README.md` "Role system"), how to invite a member, how to remove one.
- Who the current admins are. TODO

## 13. Known issues and open work

- Link to the open audit findings and open issues/PRs. TODO

## 14. Handover checklist

- [ ] Every account in section 2 has the successor as owner or admin.
- [ ] The successor has taken and verified a backup themselves.
- [ ] The successor has deployed a small change end to end.
- [ ] The successor receives the monitoring alerts.
- [ ] Secrets the outgoing maintainer knew have been rotated.
- [ ] The outgoing maintainer's access has been removed or reduced.
