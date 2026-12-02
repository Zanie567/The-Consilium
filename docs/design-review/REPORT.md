# Design review: The Consilium, December 2026 (pass two)

Branch `design/editorial-redesign`, draft PR [#215](https://github.com/Zanie567/The-Consilium/pull/215)
(base `chore/remove-trading-challenge`). Direction and the per-reference observations:
[DIRECTION.md](DIRECTION.md). Pass one's catalogue of tells, its page notes and its research are kept
in the appendix below.

Screenshots are no longer in git. To compare locally: capture with `tests/e2e/design-review.spec.ts`
into `design-review-output/` (git-ignored, see `.gitignore`) and run
`python3 -I docs/design-review/evidence/make-compare.py`, which writes `design-review-output/compare.html`.

## 1. Summary

1. Pass one redesigned the front page, articles, sections, author, About, search, 404, Pot Noodle
   Index and the archive. Pass two finishes the job: every remaining public page, the whole editorial
   portal, the Pot Noodle copy, and a real bug in user deletion.
2. Motion is gone, not disabled: `framer-motion` is uninstalled, `AnimateIn`, `Stagger*`,
   `PortalAnimated`, `PortalTransition`, `.card-hover`, `.btn-lift` and their call sites are deleted
   (counts in §2).
3. Navy is now the masthead, the footer and floating notices (cookie banner, install prompt, reading
   tracker, sign-up prompt). No page opens with a navy band any more.
4. One vocabulary for both halves of the site: `.page-head`, `.kicker`, `.button`, `.button--primary`,
   `.field`, `.form-label`, `.form-error` in public; `.portal-*` classes and four status colours in the
   portal (`src/app/globals.css`).
5. Status is a word in a colour, never a tinted pill. The four status colours measure 6.0 to 7.8:1 on
   paper (§3).
6. Decorative icons are gone; Lucide survives only for search, menus, close, theme and sort chevrons
   (8 public imports, 29 portal, all functional; §2).
7. Pot Noodle copy rewritten in short, plain sentences with one dry joke; no fact, figure or method
   claim changed (§6).
8. Deleting a user whose article is in a debate no longer fails with a 500; fixed inside the same
   transaction, with seven database tests (§7).
9. Phase 5 (a working preview on consilium-testing) is **not done**: Vercel will not return the
   Sensitive values it needs, and the Supabase CLI is not signed in. Exact steps are in §8.
10. What still looks generic is listed bluntly in §11; the biggest items are boxed form panels in the
    portal and the share card and logo, still set in Playfair.

## 2. Tells, before and after

Counted by [evidence/count-tells.py](evidence/count-tells.py) over `src/` (public vs portal split as
in the appendix). Before = the Phase 0 tree ([evidence/tells-before.txt](evidence/tells-before.txt));
pass one = this report's previous version; now = [evidence/tells-after.txt](evidence/tells-after.txt).

| Tell | Public before | Public pass one | Public now | Portal before | Portal now |
|---|---|---|---|---|---|
| `uppercase` | 251 | 169 | 1 | 397 | 0 |
| `tracking-widest` | 162 | 111 | 0 | 304 | 0 |
| arbitrary letterspacing | 75 | 44 | 0 | 75 | 0 |
| `lucide-react` imports | 28 | 19 | 8 | 54 | 29 |
| arrow glyphs `→ ← ↗` | 50 | n/a | 22 | 26 | 4 |
| `Arrow*`/`Chevron*` icons | 10 | n/a | 3 | 34 | 19 |
| gradients | 29 | 14 | 4 | 2 | 2 |
| `backdrop-blur` | 7 | n/a | 0 | 4 | 0 |
| large or card shadows | 28 | n/a | 1 | 68 | 0 |
| `rounded-full` | 31 | n/a | 15 | 43 | 29 |
| `AnimateIn`/`Stagger*` | 70 | 19 (inert) | 0 | 0 | 0 |
| `framer-motion` imports | 2 | n/a | 0 | 11 | 0 |
| hover lift / zoom | 46 | 15 (inert) | 0 | 4 | 0 |
| `text-gold` | 300 | 179 | 9 | 235 | 19 |
| micro labels 10–11px | 123 | 84 | 0 | 277 | 0 |
| "TC" placeholders | 9 | 2 | 0 | 1 | 0 |
| inline serif `style` | 88 | 47 | 2 | 84 | 1 |
| `min-h-screen` | 26 | n/a | 0 | 7 | 7 |

What the remaining numbers are, so none of them is a surprise:

- **`uppercase` (1)**: the Pot Noodle receipt's footer line (`pot-noodle.css:140`), which imitates a
  till receipt. The newsletter email templates (`src/lib/newsletter/render.ts`, `emails.ts`) and the
  archive's filter button (`archive.css`) lost their tracked capitals in this pass.
- **Shadow (1)**: the same receipt (`pot-noodle.css:105`): a paper slip lying on the page is part of
  the drawing.
- **Arrows (22 public, 4 portal)**: all in code comments (`grep -rnE "→|←|↗" src`), except one
  menu path in a Search Console error message, "Settings → Users and permissions"
  (`src/lib/searchConsoleAnalytics.ts:55`), which is how Google names the menu.
- **Lucide (8 public, 29 portal)**: `Search`, `Menu`, `X`, `Sun`, `Moon`, `Monitor`,
  `ChevronDown`/`ChevronUp` (sort order and disclosure), and the editor toolbar
  (`src/components/editor/TiptapEditor.tsx`, untouched). The codemod's keep-list is exactly that set.
- **Gradients (4 public)**: the Pot Noodle illustration (`pot-noodle.css:30,74,118,119`: the pot's
  shading, the barcode, the receipt's torn edges). They draw objects; they are not texture.
  Portal: the calendar's hatching for unavailable days (`CalendarView.tsx:284,362`), functional.
- **`rounded-full`**: avatars and the notification count only (the codemod keeps it only on
  elements with equal width and height and no padding).
- **`min-h-screen` (portal 7)**: the editor and review workspaces and the three sign-in screens,
  which have no footer to push down; it fills the viewport, nothing more.
- **`text-gold`/`bg-gold`**: on navy (masthead, footer, tooltips, cookie banner) where it is
  7.1:1, and the "Against" debate bars.

## 3. Colour and contrast decisions

| Role | Light | Dark | On paper (`#faf8f3`) | Where |
|---|---|---|---|---|
| ok | `#1d6b3a` | `#7fd29c` | 6.15:1 | published, open, saved |
| warn | `#8a5300` | `#f0b45a` | 5.96:1 | pending review, awaiting result |
| info | `#1f4f8a` | `#9cc2f5` | 7.78:1 | scheduled, new |
| error | `#9b1c1c` | `#f19999` | 7.68:1 | rejected, failures |
| gold ink | `#7d6110` | `#d4b04a` | 5.51:1 | kickers, single-series charts |
| gold ink on navy (`.on-navy`) | `#d4b04a` | | 7.13:1 on `#1a2744` | floating notices |

Ratios computed with the WCAG 2.1 formula (same method as
[evidence/contrast.py](evidence/contrast.py)); tokens at `src/app/globals.css:43-46,62-67,85-90,145`.
Raw gold `#c9a227` on paper is 2.28:1, so it is never text on paper. It survives as the "Against"
bar in debate charts, where the percentage is also printed as text beside it, so the bar is not the
only carrier of the number.

## 4. Public pages (Phase 2), page by page

| Page | Before | Now | Files |
|---|---|---|---|
| Team | Navy band; centred boxed cards that lift on hover; tier names between gold rules | Paper head; a masthead of ruled entries, portrait then name, title in gold ink, two-line bio; tiers as section headings; rows left-aligned | `src/app/team/page.tsx`, `src/components/team/TeamMemberCard.tsx`, `TeamMemberDialog.tsx` |
| Contact | Navy band; icon-led contact list; square social icons that fill navy on hover | Paper head; a ruled `<dl>` (Email, Location, Elsewhere) with text links; the form unboxed with `.field` inputs and one primary button | `src/app/contact/page.tsx`, `src/components/ui/ContactForm.tsx` |
| Opinion debate | Navy band with dot grid; pulsing green "Live Now" dot | Paper head; "Open for votes" as a ruled section heading; no animation | `src/app/opinion-debate/page.tsx` |
| Predictions (list, event, leaderboard) | Navy bands; state as tinted pills | Paper heads; state as a coloured word (`STATE_BADGE_CLASSES`) | `src/app/predictions/**`, `shared.ts:30-35` |
| Profile | Navy header band, stat pills, icon tabs (labels hidden on phones) | Paper head with kicker, one meta line (email · member since · role · favourite section), ruled figures, text tabs on every width, empty states without boxes | `src/components/profile/ProfileTabs.tsx` |
| Sign in, sign up, forgot and reset password | Full-screen navy with a second wordmark; translucent inputs | One shared frame (`AuthPage`): kicker, title, form under a rule, footer link under a hairline; `.field` inputs; labels now tied to inputs (`htmlFor`/`id`) | `src/components/ui/AuthPage.tsx`, `src/app/{login,signup,forgot-password,reset-password}/page.tsx`, the four form components |
| Verify email | Centred card | The same frame as sign-in | `src/app/verify-email/page.tsx` |
| Comments | Boxed sign-in prompt, gold outline buttons, `(n)` count | Section heading with a plain count, ruled sign-in line, `.field` textarea, `.button` actions | `src/components/ui/CommentSection.tsx` |
| Newsletter (confirm, preferences, manage, unsubscribe) | A decorative bar, a boxed body, gold links | Kicker, title, body under a rule, plain footer links | `src/components/newsletter/NewsletterShell.tsx` and panels |
| Privacy, terms, corrections | One-off heading sizes | `.kicker`, `.page-title`, `.standfirst`, `.meta` in the text column | `src/app/{privacy,terms,corrections}/page.tsx` |
| Error pages, banned | Gold divider, radial gradient (global error) | Plain page title and links; flat navy for the global error screen, which renders without the app's CSS | `src/app/error.tsx`, `global-error.tsx`, `banned/page.tsx` |
| Floating notices | Navy with gold text that the codemod would have darkened | Kept navy (like the cookie banner), marked `.on-navy` so gold ink becomes the light gold; faint cream text raised to ≥70% | `InstallBanner`, `ReadingTracker`, `SignupPrompt` |

**Reference behind "no navy bands"**: Works in Progress, Stripe Press and the FT open pages on the page
colour; the Guardian uses colour for the section, not every page (DIRECTION.md, per-reference
observations). Navy stays where it is the publication's identity: masthead and footer.

**Bugs found and fixed while doing this** (each would have shipped):
- `ConfirmDialog` and two other modals had lost their panel background to the colour codemod, so the
  dialog text sat on the dark scrim (`src/components/ui/ConfirmDialog.tsx:45`, `TrashList.tsx:81`,
  `ArticleEditorTutorial.tsx:39`). Found by scanning every `aria-modal`/dialog/overlay panel for a fill.
- Profile tabs were icon-plus-`hidden sm:inline` label; with the icons gone, phones saw blank tabs.
- Sign-in inputs were named by their placeholders because labels were not associated.

## 5. Portal (Phase 3)

Presentation only: no route, permission, API call or query changed. The diff under `src/app/editorial`
and `src/components/{admin,editorial}` is classes, markup and the wording of labels; where a component
was rewritten (`TrophySection`, `StreakCard`, `AdminOverview`) it calls the same endpoints with the
same data as before.

- **Vocabulary** (`globals.css`, `.portal-*`): page head with title, lede and actions; ruled sections
  with a count; `<dl>` figures with a rule above; ruled lists and tables; status words; a gold-ruled
  note; a red-ruled alert.
- **Dashboard** (`src/app/editorial/(portal)/page.tsx`): "Welcome back." head, one row of figures
  (`Figure` component), Needs attention, Pending review, drafts and a Recent articles table.
  `StreakCard` is a figure, `TrophySection` a ruled list without animation, `FirstPublishBanner` and
  `TeamProfileNudge` are notes.
- **Every list and table** (articles, review, comments, debates, predictions, tags, glossary,
  series, members, readers, subscribers, newsletter): sentence-case headings, 13px meta, status words
  from `articleStatusLabel` and `roleLabel` (`src/lib/articleStatusLabel.ts`, `src/lib/roleLabel.ts`),
  no tinted chips.
- **Users panel** (`AdminUsersPage.tsx`, `UserDetailPanel.tsx`): paper header instead of navy;
  stat cards became ruled figures; icon-only controls got words (Actions, Previous, Next).
- **Buttons**: navy buttons keep their compact sizes but take `.button--primary` colours, which
  invert in dark mode (several did not before). Selected segments are ink on paper.
- **Entrance screens**: editorial sign-in, first-time setup, password reset and access denied moved
  from navy to paper. Their titles no longer repeat "| The Consilium" (the layout template adds it).
- **Charts**: the colour codemod had washed out or removed the fills of seven chart bars (two "For"
  bars were invisible). Restored with a palette that holds in both themes: For navy (cream in dark),
  Against gold, single series gold ink (`EngagementTab.tsx`, `growth/engagement/page.tsx`,
  `debates/[debateId]/page.tsx`, `AudienceTab.tsx`, `ContentTab.tsx`, `DistributionTab.tsx`,
  `SearchConsolePanel.tsx`, `UserDetailPanel.tsx`).
- **Left as they were**: the editor toolbar and its icons (`TiptapEditor.tsx`, functional), the
  calendar's hatching, bordered panels that group form fields (§11).

## 6. Pot Noodle Index copy (Phase 4)

Every visible string in `src/app/pot-noodle-index/page.tsx` and `src/components/pot-noodle/*`. "Kept" means
unchanged on purpose; the reason is given. No fact, figure, method claim, date or link changed.

| # | Where | Before | After | Note |
|---|---|---|---|---|
| 1 | Meta description (`page.tsx` `DESCRIPTION`) | How far does a student budget actually stretch? The Pot Noodle Index compares everyday student costs across cities and universities, from the weekly shop to a pint at the student bar. Add your prices and share the form. | How far does a student budget go? The Pot Noodle Index compares what students pay for everyday things in different cities and universities, from the weekly shop to a pint at the student bar. Add your prices and pass the form on. | "Actually stretch" was filler. The bar phrase is pinned by `tests/unit/pot-noodle-index-page.test.tsx:27`. |
| 2 | Page title, `h1` | The Pot Noodle Index | Kept | Pinned (`tests/e2e/wf-pot-noodle-index.spec.ts:26`). |
| 3 | Status line | Collecting prices now / Results published | Kept | Pinned (unit test line 25; e2e line 49). Already plain. |
| 4 | Hero standfirst | How far does a student budget actually stretch? We’re comparing everyday student costs across cities and universities, from the weekly shop to a pint at the student bar, using prices you send us. | How far does a student budget go? We are comparing what students pay for everyday things in different cities and universities, from the weekly shop to a pint at the student bar. The prices come from you. | Two sentences instead of one long one. |
| 5 | Hero buttons | Add your prices / What we’re measuring | Kept | "Add your prices" is pinned (e2e line 69). |
| 6 | About, `h2` | A cost-of-living index for students | Kept | Pinned (e2e line 87). |
| 7 | About, body | Economists have long used everyday purchases to compare prices across places and over time. *The Economist*’s Big Mac Index, started in 1986, is the best known. The Pot Noodle Index, named for the most basic of student staples, applies the idea to what students actually spend. | Economists have long compared prices between places, and over time, by pricing the same everyday things. The best known example is *The Economist*’s Big Mac Index, started in 1986. The Pot Noodle Index applies the idea to what students actually spend. It is named after a student staple that needs nothing more than a kettle. | Facts kept: Big Mac Index, 1986, "best known". The kettle line is the page's one joke, and it is true of the product. |
| 8 | Question 1 | Where does a student budget stretch furthest? / How everyday costs compare between cities, universities and countries. | Where does a student budget go furthest? / (answer kept) | |
| 9 | Question 2 | Which costs differ most? / From the weekly shop to a pint at the student bar: which everyday costs vary most from place to place. | Which costs differ most? / Which everyday costs vary most from one place to another, and which hardly move at all. | The bar phrase already appears twice above it. |
| 10 | Question 3 | How is it changing? / How those costs move over time, as responses keep coming in. | How is it changing? / How those costs move over time, as more responses come in. | |
| 11 | Note under the questions | These are the questions the index is designed to answer. How many of them it can answer depends on how many responses we receive, and from where. | These are the questions the index is meant to answer. How many it can answer depends on how many responses we get, and from where. | |
| 12 | Take part, `h2` | Add your prices | Kept | Pinned (e2e lines 71, 87). |
| 13 | Take part, intro | The Pot Noodle Index is collecting data now and will be updated once we have enough responses. Please fill in the form and share it with others. | Kept, word for word | **Flag:** the unit test calls this "the requested wording" (`pot-noodle-index-page.test.tsx:23,26`), so the editors asked for it. Left alone; see Decisions. |
| 14 | Step 1 | Think about what you spend / Your weekly shop, a pint at the student bar, the everyday costs of student life. Rough averages are fine. | Work out what you spend / Your weekly shop, a pint at the student bar, the everyday costs of student life. A rough average is fine. You do not need to find the receipts. | Same instruction (averages are fine), said drily. |
| 15 | Step 2 | Fill in the form / It takes about five minutes. Give prices in your local currency and tell us which one. | Fill in the form / It takes about five minutes. Give prices in your local currency, and tell us which currency that is. | "Five minutes" kept. |
| 16 | Step 3 | Pass it on / Share the form with friends and coursemates, wherever they study. Every response makes the index more reliable. | Pass it on / Send the form to friends and coursemates, wherever they study. Each response makes the index a little more reliable. | "A little" is truer of one response. |
| 17 | Form not yet configured | The form opens here soon / We’re finishing the submission form. Check back shortly, or follow The Consilium on Instagram for the launch. | The form opens here soon / We are finishing the form. Check back shortly, or follow The Consilium on Instagram to hear when it opens. | Heading pinned (unit test line 28). Not shown in production: the form is configured. |
| 18 | Form embed title and label | The Pot Noodle Index submission form (Google Forms) / The Pot Noodle Index · Google Forms | Kept | The iframe title is pinned (e2e line 60). |
| 19 | Share, `h3` | Share the form | Kept | |
| 20 | Share, body | The more cities and universities responses come from, the more the index can compare. | The more places the responses come from, the more places the index can compare. | |
| 21 | Share text sent to apps | How far does a student budget stretch? Add your prices to The Consilium’s Pot Noodle Index. | How far does a student budget go? Add your prices to The Consilium’s Pot Noodle Index. | Matches the new standfirst. |
| 22 | Share buttons | ␠Share the Index / Copy link / Link copied / Could not copy: the address is shown below / Or send this address: | Share the Index / (rest kept) | Removed the stray leading space left by the deleted icon. |
| 23 | Privacy note | Responses are collected by Google Forms, which confirms each submission inside the form. The form asks for your name and email address; please don’t include anything else personal it doesn’t ask for. | Google Forms collects the responses and confirms each one inside the form. The form asks for your name and email address. Please leave out anything personal it does not ask for. | Same facts. "The form asks for your name and email address" is pinned (unit test line 49). |
| 24 | Privacy link line | How we handle data: Privacy Policy. | How we handle your data is set out in our Privacy Policy. | |
| 25 | Results, `h2` | The index | Kept | Pinned (e2e line 87). |
| 26 | Results, before publication | No figures yet. The index will be published here, and in The Consilium’s newsletter, once there are enough responses for the numbers to mean something. | No figures yet. The index will appear here, and in The Consilium’s newsletter, once there are enough responses for the numbers to mean something. | Already dry; one verb changed. |
| 27 | Results, after publication | The latest verified figures, with the dates they cover and the method behind them. | Kept | "Verified" is a method claim; not touched. |
| 28 | Receipt (awaiting results) | The Pot Noodle Index / No figures yet / rows: Latest index value: Awaiting data; Change since the last update: Awaiting data; Cities and universities compared: Where the data allow; Responses used: Published with the results; Data collected: Collection in progress / First results will be printed here | The Pot Noodle Index / Nothing rung up yet / rows kept / The first results will print here | The receipt is a till receipt, so it speaks like one. "Awaiting data" is pinned (unit test line 33). |
| 29 | Published results | Latest index value; Unchanged / Up n% / Down n% since the previous update; {n} responses collected {date} to {date}. Updated {date}.; By place (at least n responses each); Place; Index (unit); Responses | Kept | Only shown once results exist; every word is a figure or a method term. |
| 30 | Shelf label | Pot Noodle Index / Student cost of living / Awaiting enough responses / Updated {date} | Kept | Already a price label's voice. Its code comment no longer claims it "swings in". |
| 31 | Method and updates, `h2` | Method and updates | Kept | Pinned (e2e line 87). |
| 32 | Method, before results | The method / The full method will be published with the first results. It will set out: how responses are checked before they count; how prices given in different currencies are made comparable; how many responses a city or university needs before it is shown; how the index value is calculated | Kept | Method claims: not to be reworded. |
| 33 | Updates | Updates / Each update will say when the data were collected and when this page last changed. Until then, this page shows no numbers. / Questions or a correction? Contact us. | Kept | Already plain. |

Nothing in the copy needed an em dash, and none was added (`grep -c "—"` returns 0 for all four files).

#### Flagged, not changed
- **Row 13** is the editors' requested wording. It repeats "fill in the form and share it", which steps 2 and 3 say just
  below. Recommendation: let the editors cut it to "Collecting now. Results once we have enough responses."; until
  they agree, it stays word for word.
- **"Compares"** (row 1): the index compares nothing yet, since no results are published. The meta description said
  "compares" before, so it is kept; "will compare" would be more exact. Editors' call.

## 7. Deleting a user whose article is in a debate (Phase 6)

**The failure.** A debate points at its two articles with `ON DELETE RESTRICT` foreign keys
(`debates_forArticleId_fkey`, `debates_againstArticleId_fkey`). All three admin delete paths delete
the user's articles inside a transaction, so for any user whose article argues one side of a debate
(published, unpublished or soft-deleted) Postgres refused, the transaction rolled back and the admin
saw a 500.

**The fix** (`src/lib/userDebateRemoval.ts`), called inside the existing transaction before the
article delete in `src/app/api/admin/delete-user/route.ts:79`,
`src/app/api/admin/users/[userId]/route.ts:124` and `src/app/api/editorial/users/[id]/route.ts:253`:
- finds every debate that uses one of the user's articles and locks all involved articles in id order
  (`FOR NO KEY UPDATE`, the same lock order as `src/lib/debateLifecycle.ts`);
- deletes each debate (its votes cascade) and writes one `DEBATE_PERMANENTLY_DELETED` audit row with
  `reason: 'author-account-deleted'`, the deleted user's id and the number of votes removed;
- moves the **other** writer's article to the Trash (`deletedAt = now`) instead of deleting it, so an
  editor can restore it; one already in the Trash keeps its date;
- after commit, each route revalidates debate pages if anything was removed.

These are the same rules as an administrator's permanent delete of a debate, so nothing new is
invented. A debate created between the read and the delete still fails on the foreign key and rolls
everything back, which is the safe outcome.

**Tests** (`tests/integration/user-deletion-debates-db.test.ts`, real Postgres, listed in
`DB_BACKED_SUITES` in `vitest.config.ts`): seven tests. One proves the constraint really refuses; three
drive the real route handlers (FOR side, AGAINST side, soft-deleted debate); one covers a debate where
the user wrote both sides; one an account with no debates; one proves a later failure rolls the
debate removal back. Run against the old routes, the three route tests fail with 500.

**Decision for you**: removing the debate is the only way to delete the account without deleting
another writer's work or leaving a one-sided debate. If you would rather keep the debate and its
votes, the alternative is to reassign the user's article to a placeholder author; that changes
bylines, so I did not choose it.

## 8. Phase 5: a working preview on consilium-testing (not done; exact steps)

**Why it is not done.** `vercel env ls preview --project the-consilium --scope zanie567s-projects`
(2026-12-02) shows consilium-testing's `DATABASE_URL`, `DIRECT_URL` and `SUPABASE_SERVICE_ROLE_KEY`
only for branch `feat/public-appointments-testing-mode`, and marked **Sensitive**, so Vercel will not
return them. The Supabase CLI on this Mac is not signed in. I asked for the three values in
`~/The-Consilium/tools/preview-env/README.md`; the file has not appeared.

**Safety today.** No Preview variable for this branch, or for all branches, points at a database: the
only branch-wide Preview values are a Preview-only `NEXTAUTH_SECRET` and two market-data keys. A
preview of this branch therefore cannot reach production; its database pages will error until the
steps below are done.

**Steps** (all Preview scope, git branch `design/editorial-redesign`; never Production):

1. Supabase dashboard → project **consilium-testing** (`zrieajoqosgzyesfatta`) → Connect: copy the
   Transaction pooler URI (port 6543) and the Session pooler URI (port 5432), password filled in.
   Project Settings → API keys: copy the `service_role` secret.
2. Add them, one at a time, each prompting for the value (nothing is echoed):
   ```bash
   vercel env add DATABASE_URL preview design/editorial-redesign --sensitive --project the-consilium --scope zanie567s-projects
   ```
   ```bash
   vercel env add DIRECT_URL preview design/editorial-redesign --sensitive --project the-consilium --scope zanie567s-projects
   ```
   ```bash
   vercel env add SUPABASE_SERVICE_ROLE_KEY preview design/editorial-redesign --sensitive --project the-consilium --scope zanie567s-projects
   ```
3. Non-secret values, same command shape without `--sensitive`:
   `NEXT_PUBLIC_SUPABASE_URL=https://zrieajoqosgzyesfatta.supabase.co`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (the publishable key, already stored for the testing branch), `OUTBOUND_INTEGRATIONS_DISABLED=1`,
   and `NEXTAUTH_URL`, `NEXT_PUBLIC_SITE_URL`, `SITE_URL` all set to the branch's stable alias,
   `https://the-consilium-git-design-editorial-redesign-zanie567s-projects.vercel.app` (check the exact
   alias on the PR's Vercel comment). NextAuth v4 falls back to `VERCEL_URL` without `NEXTAUTH_URL`,
   but the email links in `src/lib/email.ts` read `NEXTAUTH_URL` directly. `NEXTAUTH_SECRET` needs
   nothing: the Preview-only one already applies to every branch. Leave `RESEND_API_KEY` unset so no
   email can be sent (`src/lib/email.ts:50-53` logs and returns instead).
4. Schema: consilium-testing is the testing-mode workspace and already has migrations applied. Check
   it against this branch with `npx prisma migrate status` using the Session pooler URL as
   `DATABASE_URL` in that one shell (never `.env.local`, which points at production). Apply only what
   is missing, to consilium-testing only.
5. One ADMIN account: generate a password locally, hash it with bcryptjs (already a dependency), and
   insert or update a `users` row with `role = 'ADMIN'`, `isActive = true`, `emailVerified = now()` in
   consilium-testing's SQL editor. Keep the password out of git and the PR.
6. Redeploy the branch's latest preview, then check `/`, an article, `/pot-noodle-index` and
   `/editorial` signed in as that admin.

If you create `~/The-Consilium/tools/preview-env/consilium-testing.env` with the three secret lines
from step 1, I can do steps 2 to 6 in a later session.

## 9. Decisions for you (with my recommendation)

1. **Keep the floating notices navy?** Cookie banner, install prompt, reading tracker and sign-up
   prompt float over the page; navy separates them from content. *Recommend keeping, as now.*
2. **Portal form panels.** About 50 bordered panels still group form fields in the portal (§11). A
   CMS benefits from visible groups. *Recommend leaving them until editors say they get in the way.*
3. **Sidebar labels stay in title case** ("Review Queue", "Team Members"): e2e tests address them by
   name. *Recommend sentence case in a follow-up that updates those tests in the same commit.*
4. **Pot Noodle "requested wording"** (§6, row 13): kept word for word. *Recommend the shorter line
   in the table if the editors agree.*
5. **Debates when a writer's account is deleted** (§7): removed, other side trashed.
   *Recommend keeping.*
6. **Team masthead rows centred, not left aligned.** I left-aligned them, then put centring back:
   `tests/e2e/upgrade-final-integration.spec.ts:252` pins a lone deputy to the centre of the page, a
   rule from the masthead work in PR #117. *Recommend centred, as now; left alignment only if you
   decide the masthead should read like a list rather than an org chart.*
7. **Still open from pass one**: type pairing (A, implemented), static lead stories, editor font to
   Source Serif 4, share card and logo in the new type, the generic tagline and values list.
   *Same recommendations as before: keep A and static leads; change the editor font; regenerate the
   card with a fresh look; rewrite the tagline in your own words.*

## 10. Assumptions

- **Repository location**: `~/The-Consilium` (your CLAUDE.md says `~/Projects/The-Consilium`, which
  does not exist on this machine).
- **Visual checks** used the app's built-in browser against the isolated local stack (port 3240,
  local Postgres on 5433, fake storage); nothing touched production or the live site.
- **Functional icons kept**: search, menu, close, theme toggle, sort and disclosure chevrons, the
  editor toolbar, the portal notification bell and carousel shortcut, and the masthead's staff
  shortcuts (Dashboard, New Article, Edit profile) below 1720px. "Decorative" meant an icon beside
  words that already say the same thing; an icon that *was* the control's only content stays (§12).
- **"No uppercase unless justified"**: the Pot Noodle receipt is the one justified use. Status words,
  roles and labels are sentence case.
- **Title case kept where tests pin it** (portal sidebar, some page h1s such as "Our Team" and
  "Opinion Debate"); changing those is a copy decision, not presentation.
- **Navy overlays** count as floating surfaces, not header bands (decision 1).
- **Screenshots**: the "after" set in `design-review-output/` is from pass one. Re-capture with the
  spec in `tests/e2e/design-review.spec.ts` once the machine is quiet.
- **Machine load**: a Remotion render (Ortelius kit) held the load average at 30–60 during this pass;
  I left it running and scheduled the e2e suite around it (§13).

## 11. What still looks generic (blunt)

- **Portal form panels**: bordered boxes around groups of fields in user profile, team members, glossary,
  cover attribution, data management and growth settings (about 50, by
  `grep -rnoE 'border border-rule p-[0-9]' src/app/editorial src/components/{editorial,admin}`).
  They read as "admin template", only less loudly now.
- **The article editor's chrome** (`ArticleEditor`, `ArticleEditorTopBar`, metadata panel): calmer
  colours, but still a dense toolbar-and-sidebar layout of its own; it needs a designer's pass with an
  editor watching.
- **Share card and logo** are still Playfair Display (pass one, decision 6).
- **The tagline and values list** ("Rigorous analysis. Independent voice.") are now the loudest
  template signal on the public site, because the design no longer drowns them out.
- **Team portraits** depend on photo quality: the masthead is plain enough that a mismatched or
  missing photo shows.
- **Charts** are honest bars, not designed graphics: no axes, no annotations. Good enough for a CMS;
  not good enough for publishing.

## 12. Tests changed in pass two, and why

| Test | Change | Why |
|---|---|---|
| `tests/integration/user-deletion-debates-db.test.ts` | **Added**, 7 tests; listed in `DB_BACKED_SUITES` (`vitest.config.ts`) | Phase 6 fix (§7). |
| `tests/unit/article-status-label.test.ts` | Expects sentence case ("Pending review"), plus a test for an unknown status | Status words are sentence case (`src/lib/articleStatusLabel.ts`). |
| `tests/unit/articles-list-view.test.tsx` | Tab names "Published", "Draft0" | Counts are no longer in a chip, so the tab's name is label and count. |
| `tests/unit/team-member-dialog-author-link.test.tsx` | "Read their articles"; asserts the shared `.button` class instead of the old gold-outline classes | Arrow and capitals removed; one button style. |
| `tests/unit/animation-hydration.test.tsx` | Removed the `framer-motion` mock | Dependency uninstalled. |
| `tests/unit/author-profile.test.tsx`, `calendar-drag-boundaries.test.tsx`, `portal-layout-ban.test.tsx` | Removed mocks of `AnimateIn`, `PortalTransition`, `PortalAnimated` | Components deleted. |
| `tests/e2e/wf-accounts.spec.ts` | "Back to sign in" | Arrow removed from the link text. |
| `tests/e2e/wf-discovery.spec.ts` | "Clear filters" | Same. |
| `tests/e2e/wf-public-controls.spec.ts` | "Back to the homepage" | Same. |
| `tests/e2e/wf-article-lists.spec.ts`, `wf-articles.spec.ts` | `/^Published\d+$/`, `/^Draft\d+$/` | Tab names as above. |
| `tests/e2e/design-review.spec.ts` | Usage comment points at `design-review-output/` | Screenshots leave git (Phase 7). |

| `tests/e2e/footnotes.spec.ts` | Masthead rule is `1px` (was `2px`) | The masthead now has one hairline gold rule; the test still pins it to a single width at every scroll position. |
| `tests/e2e/public.spec.ts` (hero contrast) | Finds `main h1` and compares it with the colour actually painted behind it | Page heads are `<header class="page-head">`, not `<section>`; the same 150-point channel distance is required. |
| `tests/e2e/public.spec.ts` (category header) | Reads the count from `main header.page-head p` | Same markup change. |
| `tests/e2e/wf-article-lists.spec.ts` | Status checked as its own element, exactly `Published` | Sentence case; a plain `toContainText('Published')` would also match the date line, so the check is stricter than before. |
| `tests/e2e/wf-public-controls.spec.ts` (phone portal) | Opens the menu, then expects the navigation | On a phone the drawer is now `display: none` until opened. The old check passed only because a translated-off-screen drawer counted as visible. |
| `tests/e2e/wf-public-controls.spec.ts` (tag page) | Counts `main article` (one per story) | The tag page uses the shared story unit; its old overlay link with an `aria-label` is gone. |
| `tests/e2e/wf-public-controls.spec.ts` (continue reading) | Row found by title plus "N% read"; guest prompt matched from its first words | The row uses spans, not `<p>`; the prompt is now one sentence with the sign-up link. |
| `tests/e2e/wf-public-controls.spec.ts` (root error) | Fault injected into the install prompt's display-mode check instead of a passive scroll listener | The root chrome no longer registers a scroll listener (the scroll indicator is gone); the test still drives a real exception into the global boundary. |
| `tests/e2e/wf-public-controls.spec.ts`, `wf-team-author-links.spec.ts` | "Read their articles" | Arrow removed. |
| `tests/e2e/wf-recovery.spec.ts` | "Error 404" | The not-found page's label. |
| `tests/e2e/upgrade-rich-content.spec.ts` | Editor pane measured from `[data-portal-content]` | The `.portal-page-enter` animation class is gone; the pane now carries a data attribute that names what it is. |
| `tests/e2e/helpers/db.ts` | Footnote fixture goes in Opinion by name, not an unordered `findFirst()` | A pre-existing race that failed three category tests whenever it picked News; reproduced on main. See "A failure that was already on main" below. |
| `tests/e2e/wf-ticker.spec.ts` | Overflow check lists what widens the page; scroller found by `[data-ticker-scroller]` | Same assertion (nothing wider than the page), with a failure message that names the cause. The scroller hook replaces `:scope > div`. |
| `tests/e2e/team-profile.spec.ts` | Author role label read from `main header.page-head p` | The author page's navy band (`.bg-navy`) is now a paper page head. |
| `tests/e2e/wf-team-author-links.spec.ts` | "Read their articles" expects `text-transform: none` (was `uppercase`) | The test now guards the new rule: labels are not set in capitals. |

### What the full e2e run caught in the application (fixed)

The first full run (§13) failed 56 tests across four phases. Most failures were the redesign's own
mistakes, not stale tests:

- **Controls left with nothing in them.** Removing icons emptied controls whose icon was their only
  content: the comment report button (zero size, unclickable), the upvote button at zero votes,
  the portal notification bell, the carousel shortcut in the article list, the newsletter
  "Mobile" preview button on phones, the bookmark button on phones (signed in and out), the
  masthead's staff shortcuts between the inline-nav breakpoint and 1720px, and the article editor's
  Saving / Saved / Save failed status on phones. Words now show where they fit; the bell, carousel
  shortcut and staff shortcuts got their icons back. A TypeScript-AST sweep of every changed file
  (button, link and `Link` elements whose children can render nothing, counting breakpoint-hidden
  children as hidden) now finds none.
- **Section labels on story cards stopped linking** to their section (pass one); they link again
  when the label is the article's own section.
- **Duplicate "Save article" buttons**: with story cards on the article page, four buttons had the
  same name. Card buttons now say which article they save ("Save article: <title>").
- **Portal sidebar**: the navigation lost its own scroll, so Sign Out fell below a 900px screen.
- **Portal sign-in, setup, reset and 403 screens**: the cookie banner covered the last button on a
  1280x720 screen with no way to scroll past it; they now leave room at the bottom.
- **The front page scrolled sideways on an iPhone.** The ticker's screen-reader words ("up",
  "down") are absolutely positioned, and with no positioned ancestor they escaped the ticker's
  scroller; mobile WebKit counted them in the page's width (696px at 375px). The scroller is now
  `relative`, so it contains them (`src/components/ui/EconomicTicker.tsx`). Found by hiding each
  ticker element in turn inside the failing test until the page fitted.
- **Team masthead alignment** (decision 6).

### A failure that was already on main (fixed in its own commit)

Three `public.spec.ts` category tests failed in both browsers in the full run with
"/category/news should show 2 articles but showed 1". This is not the redesign:

- `upsertFootnoteTestArticle()` (`tests/e2e/helpers/db.ts`) put the footnote fixture in
  `category.findFirst()` with no order: whichever category row Postgres stored first.
  `prisma/seed.ts:272` creates the four categories with concurrent upserts, so that order is a
  race.
- When the race put News first, `launch-public.spec.ts` had already cached `/category/news`
  without the fixture. The fixture is written straight to the database, so nothing revalidates
  that page.
- The same specs, in the same order, on main (`531389bc`) passed 61/61 when the fixture landed
  in Opinion. With the fixture pinned to News they failed with the same six tests and messages
  (temporary, uncommitted change; the main worktree was restored and is clean).
- CI never shows it, because CI runs `public` without the launch projects
  (`.github/workflows/ci.yml:172`).

The fix pins the fixture to Opinion by name: what the race usually produced, so nothing else
changes. With it, the order that failed passes 61/61 on this branch. It is the first commit,
so it can go to main on its own.

No test was skipped or loosened to make it pass.

## 13. Verification

| Check | Result | Evidence |
|---|---|---|
| `npm run typecheck` | Pass | exit 0, 2026-12-02, on the final tree |
| `npm run lint` | Pass: 0 errors, 1 warning | The warning is an unused `eslint-disable` at `src/app/global-error.tsx:165`; main has the same directive (`src/app/global-error.tsx:168` at `531389bc`) |
| `npm run test:unit` | Pass: 190 files, 2,420 tests | exit 0, 2026-12-02 |
| e2e (`npm run test:e2e`) | Pass, after one re-run on a quiet machine | Full run, 2026-12-02 19:23–20:12 GMT: main phase 91/91; workflow 697 passed, 4 failed, 10 skipped; team-profile 51/51; upgrade 36/36. The 4 failures were all `wf-portal.spec.ts` in WebKit, timing out (`page.goto: Timeout 15000ms`, test timeout 30s) while other jobs on the machine pushed the load average to 245–394. Re-run with `setup`, `wf-chromium` and `wf-webkit` at load 8: 22/22. The 10 skips are engine-matching skips that were already on the base (`wf-ticker-motion.spec.ts:78`, `wf-share-preview.spec.ts:14`). Earlier runs: run 1 failed 56 tests (fixed; see §12), and run 2 was stopped because the machine was swapping (20 GB of swap in use, load average up to 316), which made its timeouts meaningless |
| Visual check | Team, Contact, Opinion, Sign in, Profile, portal Articles and Analytics, editorial reset, at 1366px | built-in browser against the isolated stack |
| Screenshots in history | None | `git log --name-only 1ad14373..design/editorial-redesign` lists no `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` or `.avif` file in any commit |

## Appendix: pass one

The rest of this file is pass one's report as it stood, kept for its catalogue of tells, its notes on
each page before the redesign and its research. Section numbers are prefixed with A. Its statements
about pages "outside the brief" and about the portal not being changed are superseded by §4 and §5.

## A2. The tells catalogue

Counted on the Phase 0 tree (`design/editorial-redesign` before any design change) with a small
script that reads every `.ts`, `.tsx` and `.css` file under `src/` and splits **public** files from
the **portal** (`src/app/{editorial,admin,api}`, `src/components/{admin,editorial,editor}`, portal
layout). The script and its full output are in [evidence/tells-before.txt](evidence/tells-before.txt)
and [evidence/tells-after.txt](evidence/tells-after.txt). Whole-`src` figures from a plain grep are
in brackets where the brief quoted one.

### Known tells, measured

| Tell | Public files / uses | Portal files / uses | Note |
|---|---|---|---|
| `uppercase` | 74 / 251 | 76 / 397 | [whole src 648; brief said ~667 before the Trading Challenge went] |
| `tracking-widest` | 54 / 162 | 66 / 304 | [whole src 466] |
| arbitrary `tracking-[…em]` / `tracking-wider` | 38 / 75 | 23 / 75 | includes 0.3em and 0.4em, 3–4× Butterick's 12% ceiling |
| `lucide-react` imports | 28 | 54 | [whole src 82; brief said ~86] |
| `→ ← ↗` glyphs | 23 / 50 | 16 / 26 | 16 of the public 50 are in email/content-filter code, not pages |
| `<Arrow…>` / `<Chevron…>` icons | 7 / 10 | 20 / 34 | |
| gradients | 19 / 29 | 1 / 2 | |
| `backdrop-blur` | 4 / 7 | 3 / 4 | navbar on scroll, search overlay, drawer backdrop, card badges |
| `shadow-xl/2xl` and card shadows | 20 / 28 | 44 / 68 | |
| `rounded-full` | 22 / 31 | 22 / 43 | avatars are legitimate; dots, icon circles and pills are not |
| `<AnimateIn>` / `<Stagger…>` | 15 / 70 | 0 | entrance animation on headings, cards and whole sections |
| `framer-motion` | 2 | 11 | search page and portal |
| hover lift / zoom (`card-hover`, `btn-lift`, `img-zoom`, hover translate/scale) | 18 / 46 | 3 / 4 | |
| `text-gold` | 68 / 300 | 70 / 235 | gold on paper is **2.28:1** (WCAG AA needs 4.5:1) |
| `bg-gold` / `border-gold` | 41 / 78 and 51 / 111 | 36 / 73 and 55 / 142 | |
| micro labels `text-[0.5–0.7rem]` / `text-[10–11px]` | 40 / 123 | 51 / 277 | 10–11px is below Butterick's 15px web floor for text |
| inline `fontFamily: 'var(--font-serif)'` | 47 / 88 | 56 / 84 | the type system lives in style attributes |
| Playfair Display + Inter | `src/app/layout.tsx:5,22–33` | | the most common "elegant" pairing on the web |

### Tells the brief did not list

| Tell | Where (evidence) | Why it reads as generated |
|---|---|---|
| **Rotating hero carousel** with dots and chevrons in a blurred chip | `src/components/ui/FeaturedArticleHero.tsx` (257 lines) | The archetypal landing-page hero. Two of the three lead stories are invisible at any moment. |
| **The same navy header band on every page**: eyebrow + big serif title + count | 13 public files, e.g. `src/app/category/[slug]/page.tsx`, `author/[slug]`, `tag/[slug]`, `about`, `search`, `contact`, `team`, `opinion-debate`, `predictions/*` | Every page opens identically, so no page has a voice; the navy that should belong to the masthead is spent on every title. |
| **Eyebrow labels** above headings ("Featured", "Section", "Topic", "The Consilium", "404", "The Weekly Edition") in `text-gold/60` at 10.4px | 13 public files (`not-found.tsx`, `category`, `author`, `search`, `about`, `tag`, `NewsletterSignup`, `FeaturedArticleHero`, `DebatePanel`, `HomeView`, `ContinueReading`, `error.tsx`, `opinion-debate`) | A label that repeats what the heading says; gold/60 on navy is 3.1:1. |
| **"TC" monogram placeholder** when a story has no image | 5 public files (`ArticleCard`, `articles/[slug]` related, `author/[slug]`, `tag/[slug]`, `ContinueReading`) | A fake image where there is no image. |
| **Dot-grid texture** (`radial-gradient(circle at 1px 1px, #c9a227 …)`) | `HomeView.tsx`, `about/page.tsx`, `NewsletterSignup.tsx`, `opinion-debate/page.tsx` | Decoration with no meaning, straight from template kits. |
| **Gradient hairlines** (`from-transparent via-gold to-transparent`) | `HomeView`, `Footer`, `SignupPrompt`, `TeamMemberDialog`, `NewsletterShell`, `opinion-debate` | |
| **Scrolling marquee ticker** labelled "MARKETS" | `src/components/ui/EconomicTicker.tsx` | Signals "live" without being more current; mouse-only pause, so keyboard and touch users cannot stop it (WCAG 2.2.2). The % change was `aria-hidden`. |
| **A fake scrollbar** (gold thumb overlay) plus a gold `::-webkit-scrollbar` | `src/components/ui/ScrollIndicator.tsx`, `globals.css` | Reimplements a browser control as decoration. |
| **Icons inside circles** for empty states | `ArticleEmptyState.tsx`, `search/page.tsx` | |
| **Clock icon beside every read time** | `ArticleCard`, `FeaturedArticleHero`, `articles/[slug]` | The text already says "5 min read". |
| **Numbered step circles**, **pulsing "live" dot**, **swinging label entrance** | `pot-noodle.css` (`.pni-step-number`, `.pni-status-dot::after`, `pni-swing`) | |
| **Everything moves**: a 0.25s colour transition on *every element*, and every link and button shrinks when pressed | `globals.css` `html, html *` and `:where(a):active { transform: scale(.985) }` | Motion as texture; also costs paint time on theme switch. |
| **Three hand-copied card implementations** | `ArticleCard.tsx`, the related list in `articles/[slug]`, `author/[slug]`, `tag/[slug]` | They drift (different dates, different link behaviour), which reads as assembled rather than designed. |
| **The article body font is never loaded** | `globals.css:131` asks for EB Garamond; `src/lib/editorFont.ts` loads it only in the editor; `layout.tsx:35` says so | Readers get Georgia (or whatever their system has). |
| **Contrast failures** | gold text on paper 2.28:1; `--fg-faint` 3.02:1 light / 3.21:1 dark; footer `cream/15`–`/35` 1.6–3.0:1; gold focus ring on paper 2.28:1 (needs 3:1) | computed with the WCAG 2.1 formula (`evidence/contrast.txt`) |
| **Generic microcopy** | `Footer.tsx`/`constants.ts` "Rigorous analysis. Independent voice."; About "Our Values: Intellectual Rigour, Editorial Independence, Diverse Perspectives, Accessibility"; "Have feedback or a suggestion? Fill out this form to let us know." | Value lists any organisation could claim. (I left the words alone; see §6.) |
| **Title Case calls to action** | "View All Articles", "Back to Homepage", "Read Article →", "Share Your Feedback", "Browse the Archive" | Buttons that shout. |

## A3. Page by page: what looks designed, what looks generated (before)

Each paragraph is about the *before* state (screenshots: see the top of this file).

**Header and footer.** The navy bar with a gold wordmark is the strongest asset the site has and
it reads as a publication. What undoes it: the wordmark set in tracked Playfair capitals, nav
links in 12px tracked capitals, a bar that turns translucent and blurred with a drop shadow as
you scroll, and every link shrinking when pressed. The footer repeats the gold capitals for its
headings, fades its small print to 15–35% cream (1.6–3.0:1), and ends with a gradient hairline
and an outlined "SHARE YOUR FEEDBACK" button. Designed: the navy/gold identity. Generated: the
treatment of everything inside it.

**Homepage.** Opens with a second masthead (eyebrow, huge gold "THE CONSILIUM", a gradient
hairline, an italic motto) directly under the first, on a dot-grid texture, then a scrolling
"MARKETS" marquee, then a rotating three-story carousel with dots and chevrons in a blurred chip,
then a three-column grid of shadowed cards with overlay badges and clock icons. Nothing on the
page tells a reader what matters most today; it tells them the site has a hero. The most
editorial part is "Most read", and even that uses 48px thin gold numerals as decoration.

**Article.** The best-designed page: one column at a sensible width, a real byline, footnotes,
corrections, a series block. Undone by details: a navy chip for the section, an italic standfirst
behind a gold bar, gold links in the body (2.28:1), a clock icon under the cover, tracked-capital
labels ("ABOUT THE AUTHOR", "TOPICS", "← PREVIOUS"), a gold-bordered author box, and three
shadowed cards at the end. The body type is not the face the CSS asks for (EB Garamond is never
loaded on public pages), so readers get Georgia.

**Section (category) and topic pages.** A navy band with a gold eyebrow ("SECTION", "TOPIC"), a
gold title and a count, then the same card grid. These pages are where a reader browses, and
they give no sense of order, recency or importance beyond card position. Pure template.

**Author page.** Navy band, avatar with a gold ring, tracked-capital title, count in gold
capitals, pill filters, then a third copy of the card grid with "TC" placeholders. It looks like
a SaaS profile, not a writer's page.

**About.** Centred navy hero with dot texture and eyebrow, then a narrow column of gold bars, a
two-by-two grid of bordered cards ("What we publish"), a values list with gold strips, and two
uppercase buttons. The copy is fine; the presentation makes it read like a marketing page.

**Pot Noodle Index.** The most *designed* page: it has an idea (the shelf-edge price label) and
commits to it. What reads as generated is the furniture around the idea: a woven texture behind
the hero, a pulsing "live" dot, a label that swings in on load, square step-number badges and an
arrow-icon CTA.

**Search.** Navy band with eyebrow and a gold-bordered input with an icon, framer-motion fades
on every element, results with "TC" placeholders, and an icon-in-a-circle empty state. Functional,
but every piece is a stock pattern.

**404.** Centred eyebrow "404", big title, a short gold divider, a navy button with an arrow, and
a row of tracked-capital links. Indistinguishable from any template's 404.

## A4. Research

Everything here was read on 2026-12-01. Repo metadata comes from the GitHub REST API
(`gh api repos/<owner>/<repo>`); page content from the URLs given. Quotes are kept under
15 words, one per source at most.

### Sources I relied on, and why I trust them

| Source | Owner / licence | Activity | Why trusted |
|---|---|---|---|
| FT Origami component READMEs on npm (`o-typography`, `o-editorial-typography`, `o-colors`, `o-spacing`, `o-topper`, `o-teaser`), read via unpkg | Financial Times, MIT | Packages superseded by `o3-foundation` / `o3-editorial-typography` (README notices) | The FT's own design-system team. `github.com/Financial-Times/origami` returned 404 to both the fetcher and `gh api` (the repository is no longer public under that name), and `origami.ft.com` refused the fetch tool, so the npm READMEs are the primary source. |
| Guardian Source, `libs/@guardian/source` in `guardian/csnx` | Guardian, Apache-2.0, 47★ | pushed 2026-11-30; `libs/@guardian/source` last commit 2026-11-11; 30 contributors | The Guardian's production design system, published as `@guardian/source`. The zeroheight docs site (`theguardian.design`) is JavaScript-only and returned no text, so I read the generated token files in the repo. The older `guardian/source` repo is archived (2022). |
| Matthew Butterick, *Practical Typography* | practicaltypography.com (free online book) | live | A recognised practitioner (typographer, lawyer, font designer); widely cited. |
| Adam Wathan & Steve Schoger, *Refactoring UI* | refactoringui.com | live | Named practitioners (Tailwind's authors). Only the public table of contents and homepage text were readable; I cite chapter titles, not their bodies. |
| Utopia | utopia.fyi | live | A documented, widely used method for fluid type and space, explained in its own blog and calculator (not a template). |
| Fonts | see DIRECTION.md: `adobe-fonts/source-serif` OFL-1.1 2408★ pushed 2026-10-06; `adobe-fonts/source-sans` OFL-1.1 3782★ pushed 2025-10-28; `productiontype/Newsreader` OFL-1.1 272★ pushed 2021-03-01; `IBM/plex` OFL-1.1 11817★ pushed 2026-11-24; `rsms/inter` OFL-1.1 20139★; `georgd/EB-Garamond` OFL-1.1 1085★ | | Foundry or designer-owned repositories with clear licences. All are in Next's Google Fonts manifest (`node_modules/next/dist/compiled/@next/font/dist/google/font-data.json`), so `next/font` self-hosts them: no new npm dependency. |

**Rejected / not used:** third-party "design.md" summaries of FT and Guardian styles that a web
search surfaced (shadcn.io, webdesignhot.com): unofficial, unverifiable, and the kind of
AI-generated summary the brief asked me to avoid. No Next.js themes, UI kits or templates.

**Your reference list** in the brief was still the placeholder `[ADD 3-5 URLS]`, so there are no
personal references in this research. See §8, Assumptions.

### What the sources say (the principles, not the look)

**Colour has a job, or it isn't used.**
- Guardian Source organises its palette "by type e.g. error, or pillar e.g. opinion" (`palette.mdx`): colour encodes *which section* or *what state*, never decoration. Its brand blue is one token (`brand[400]`) among neutrals.
- FT `o-colors` exposes colours through *use cases*: page, box, body, muted, link, link-hover, title, focus, tag-link: and has a helper that checks text colour against WCAG 2.1 AA by default. Of its two brand colours it says they "have a limited number of valid use-cases for digital UI", suggesting paper, slate or black-80 instead.
- Applied: gold becomes four use cases (masthead, focus ring on navy, current-section marker, link underline); everything else is ink and paper. Every text pairing is checked (evidence/contrast.txt).

**Type: few roles, a fixed scale, generous body text.**
- FT `o-typography` defines three roles: sans, serif (editorial body), display (editorial headings): on a numbered scale from −2 (12/16px) to 10 (84/84px).
- Guardian headline sizes are 14, 15, 17, 20, 24, 28, 34, 42, 50, 64px, all at line-height 1.15; article body is 17px/1.4 (`__generated__/typography.ts`).
- Butterick: web body text 15–25px; line length 45–90 characters; leading 120–145%; no more than three heading levels; don't set headings in caps, underline or centre them; emphasise with space and weight. He rejects modular scales for headings; Utopia's whole method is a modular scale. I side with Utopia for the *steps* (consistency across 9 page types matters more here than per-heading tuning) and with Butterick for *how many* steps a page uses (two or three).
- Utopia: define a small-screen and a large-screen scale and interpolate with `clamp()`; the output is `--step-N` custom properties. Its own blog says the method is "not a substitute for good design".

**Caps, spacing and labels.**
- Butterick: caps for short labels only, letterspaced 5–12%; never letterspace lower case; only real small caps. The site uses 0.3–0.4em (30–40%).
- FT editorial typography names the furniture: topic tag, headline, standfirst, author, timestamp, byline ("in London"), caption. It sets no font size on the topic tag or timestamp, leaving them to inherit. Teasers are tag + heading + standfirst + timestamp, in small/large/hero variants, distinguished by size, not by boxes.

**Rules and space, not boxes.**
- Butterick: use rules sparingly, try space first, 0.5–1pt solid, and put the rule above a heading, not below.
- Refactoring UI: "Use fewer borders" (add space or a background change instead), "De-emphasize to emphasize", "Size isn't everything", "Establish a spacing and sizing system".
- FT `o-spacing` (4px baseline: 4, 8, 12, 16, 24, 32, 48, 64, 72, 96) and Guardian `space` (2, 4, 8, 12, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72, 96) are nearly identical. Tailwind's default spacing is already 4px-based, so the rule is about *which steps*, not new tokens.

**Links and wayfinding.**
- Butterick argues underlines are for links, never emphasis (and predicts web link underlines will fade; I did not follow that, because WCAG 1.4.1 requires links in text to be identifiable without colour, and the site's link colour was failing contrast anyway).
- Neither design system decorates links with arrows; FT themes links purely by colour pair (base and hover). Applied: words say where a link goes ("Next in this series", "Back to the front page"), and an underline says it is a link.

**Type pairing options** are argued in DIRECTION.md §3: A Source Serif 4 + Source Sans 3 (recommended), B Newsreader + IBM Plex Sans, C EB Garamond body + Source Serif 4 headlines.
