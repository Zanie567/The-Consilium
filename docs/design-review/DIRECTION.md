# Design direction: The Consilium as an edited publication

Status: implemented on `design/editorial-redesign`. Written 2026-12-01; second pass 2026-12-02
added §0 (the five named references) and §7 (the editorial portal), and changed the kicker and
headline-weight rules in §3 and §6 as a result. Evidence for every problem is in
[REPORT.md](REPORT.md). Sources are listed at the end with the date they were read.

## 0. The references, observed (2026-12-02)

How these were read: each page was loaded in a browser and measured with `getComputedStyle`
(font family, size, line height, weight, case, letter-spacing). Text was read for structure only.
The plain fetch tool was refused by ft.com, economist.com and theguardian.com, so those were read in
the browser too. The FT article behind the link was paywalled, so FT notes come from its front page.
Measurements are at a 1366px-wide viewport.

### Works in Progress (primary model)

Pages: front page `https://worksinprogress.co/`, article
`https://worksinprogress.co/issue/chinas-growth-machine/`, issue `https://worksinprogress.co/issue-26/`,
`https://www.worksinprogress.co/about`.

1. **Two registers and nothing else.** A serif (`Editor`) for every headline and all reading text; a
   monospace (`GT America Mono`) for all chrome: nav, bylines, topic tags, buttons. Computed
   `text-transform: none` and `letter-spacing: normal` on the nav, the tags and the title (front page).
2. **Headlines in sentence case at two sizes.** Teaser headlines 28/32px; the article headline
   48px with a 1.3 line height. Many are questions ("Why is pop culture dying?") (front page, article).
3. **A teaser is four things:** headline, "Words by" and the author, a one-sentence dek, a topic tag.
   No date and no reading time on teasers (front page, issue).
4. **Flat cells, not cards.** Teasers sit in a grid ruled with 1px black lines; no radius, no shadow.
   Featured pieces get a flat colour field instead of a box style (front page).
5. **Paper, not white.** Ground `rgb(255,247,244)`, ink black (front page).
6. **The article page is a reading column.** A wide illustration, the headline, one hairline, a large
   serif standfirst, then body text at 18/27px (1.5) in a 654px column, about 70 characters a line
   (article).
7. **Notes in the margin.** Footnotes sit beside the paragraph in a right-hand column; source links
   inside sentences are plain underlined text (article).
8. **An issue is its contents.** A cover, a "Spotlight" label and 15 teasers in editorial order. No
   dates, no grouping, no intro paragraph (issue).
9. **Small navigation.** Topics, Issues, Newsletter, Stockists, Subscribe; a menu button for the rest
   (front page).
10. **Not everything is restrained:** teasers end in "Read more →", and a gift pop-up covers the
    article on load (front page, article).

Adopted: 1 as a principle: a serif for editorial text and a sans for chrome, neither in capitals.
The monospace is not adopted, because it is WIP's signature and would read as imitation. 2 (sentence
case everywhere). 3, but with the date kept as quiet metadata, because we publish news-pegged pieces
and WIP publishes quarterly essays. 5 (already ours). 6 (our body is 17→19px/1.5 at 66ch). 8 shapes the
front page: editorial order, no "Featured" labels. 9 (we keep six sections). Not adopted: 4 (WIP's
ruled grid is its most recognisable layout; we use rules between items instead); 7 (margin notes are
a real improvement but need a wider article grid; listed as a decision in REPORT §8); 10 (arrows and
interruptions are what we're removing).

### Stripe Press

Page: `https://stripe.press/` (the book link redirected to a page with the same text).

1. **Warm grey paper** `rgb(232,231,224)` and near-black ink `rgb(25,23,21)`.
2. **Display type is confident through size, not weight:** `Cardinal Fruit` at 52px, weight 400, with
   slightly tightened spacing (−1.55px).
3. **Chrome in an 11px uppercase monospace** (`Suisse Mono`): the catalogue labels and book titles in
   lists. A deliberate second register, but 11px.
4. **Almost no effects:** two elements on the whole page have a `box-shadow`.
5. **Controls are words:** "+ Submit +", "Open book [+]", "View details [+]"; footer links are separated
   by pipes; no arrows anywhere.
6. **Lists are lists:** each book is a title and an author, nothing else.
7. **Copy is short and declarative.** No exclamation marks, no marketing superlatives.

Adopted: 2 (large headlines drop to weight 500; see §3), 4, 5 (controls say what they do), 6 and 7 (our
rewritten Pot Noodle copy follows this). Not adopted: 3 (11px capitals are below a readable size for an
audience reading on phones, and the brief bans caps as a default label style); the bracket device (too
Stripe).

### The Economist

Pages: `https://www.economist.com/` and
`https://www.economist.com/finance-and-economics/2026/12/01/youngsters-are-ai-proofing-their-future-careers`.

1. **The header is one line of furniture, then type.** Section ("Finance & economics") in red sans 17px
   **sentence case**, then "| " and a fly title in ink on the same line (article).
2. **Headline at regular weight.** 46/52px, weight 400. Size does the work (article).
3. **Rubric (standfirst) as large as the body text**, 20/28px serif, in ink, not grey (article).
4. **Date in grey sans 15px**, "Dec 1st 2026". No byline: house anonymity (article).
5. **Body 20/28px in a 635px column** (article).
6. **The first words of the piece are set in capitals** as a lead-in (article).
7. **Teasers repeat the article's order at a smaller size:** fly title in red sans 15px sentence case,
   headline 34/40 serif 400, rubric 17/24 (front page).
8. **Pictures carry a plain credit line**, "Photograph: …" (article).

Adopted: 1 (our kicker becomes sentence case; see §6), 2 (weight 500 for the largest headlines), 3
(standfirst in a darker tone than metadata), 7 (one story unit at several sizes, which we already had).
Not adopted: 4's anonymity (we credit student writers by name; that is the point of the publication),
6 (would need true small caps; the drop cap already marks the opening).

### Financial Times

Page: `https://www.ft.com/` (the article link hit a paywall barrier; `github.com/Financial-Times/origami`
still returns 404, as in the first pass).

1. **Topic tag above the headline in colour, sentence case** ("Warren Buffett").
2. **Lead headline in a large serif**, standfirst under it in grey sans, then a small status word.
3. **Related links under a lead are a ruled list** with a bold lead-in word ("Lex."), not a label.
4. **Columns are separated by vertical hairlines**; there are no boxes around stories.
5. **The FT does use capitals:** the nav (12px, weight 600, `uppercase`), timestamps (12px uppercase)
   and section titles ("TOP STORIES", 24px, 2px letter-spacing, between dotted double rules).
6. **Square images**, no rounding, no overlays on pictures.
7. **Small filled tags for status** ("PREMIUM", "EXCLUSIVE").

Adopted: 1, 3 (the "Continue reading" list and series links), 4 (already on our front page), 6.
Not adopted: 5 and 7. The FT's capitals belong to a dense daily paper scanned at speed; at our volume,
and given that the brief names tracked capitals as the main tell, the front page uses sentence case
headings (the Guardian's way, below).

### The Guardian

Pages: `https://www.theguardian.com/uk` and one opinion article under `/commentisfree/2026/dec/02/`.

1. **Two skip links** at the top: "Skip to main content" and "Skip to navigation".
2. **Pillar navigation in sentence case**, sans 15px bold: News, Opinion, Sport, Culture, Lifestyle.
3. **Front sections are headed by a plain word** in the headline face, 28px bold, sentence case, at
   the left of the container: "News", "Opinion", "Features", "Editorials", "Letters".
4. **Card headlines 17px weight 500 with the kicker inline**, in the pillar colour, before the
   headline ("Music The 20 best songs…").
5. **Dateline with weekday and time**: "Wed 2 Dec 2026 07.00 GMT".
6. **Comments are headed "Comments (n)".**
7. **Source, its design system,** describes itself as "accessible React components"; the component
   documentation lives in a Storybook the fetch tool could not render
   (`github.com/guardian/csnx/tree/main/libs/@guardian/source`).

Adopted: 1 (check: our layout has a skip link; a second one to navigation is not needed with a six-item
nav), 2, 3 (section headings on our front page are plain words), 6 (comments heading). Not adopted: 4
(inline kickers suit a dense front; ours sit above the headline), 5 (we publish a few pieces a week;
the date alone is enough).

### What the five agree on

- Sentence case is the norm for labels, navigation and section names (WIP, Economist, Guardian; the FT
  is the exception, for density).
- Colour marks *which section*, once, near the headline (Economist red, FT claret, Guardian pillars).
- Large headlines get their authority from size, not weight (Economist 400, Stripe Press 400).
- Stories are separated by space and hairlines, never by shadows or rounded boxes.
- Controls and links are words. None of the five puts an arrow icon beside a link as decoration.

## 1. The problems, in one paragraph each

**Everything is shouting at the same volume.** On public pages there are 251 `uppercase` uses,
162 `tracking-widest`, 75 arbitrary letterspacings (some at 0.3–0.4em) and 123 micro labels at
10–11px. When every label is a tracked capital, none of them is a signal. The site has no quiet
register, so it has no loud one either.

**Gold is used as a texture, not an accent.** `text-gold` 300×, `border-gold` 111×, `bg-gold` 78×
in public code; borders are gold-tinted everywhere (`--border: rgba(201,162,39,0.18)`). Worse, gold
on the cream page is **2.28:1**, so every gold link, label and hover on a light background fails
WCAG 1.4.3 (needs 4.5:1). Article body links are gold (`globals.css` `.prose-consilium a`).

**The components are a starter kit's.** Bordered cards with drop shadows and hover-lift, a
centred navy hero with eyebrow + gold title + gradient hairline + italic motto, a rotating
carousel with dots and chevrons, "TC" monogram placeholders, numbered step circles, a dot-grid
texture, icons beside metadata (a clock beside every read time), entrance animations on 70
elements, and "→" in link labels. None of this says "economics", "Edinburgh" or "students who
edit things"; it says "template".

**The fonts are the most common pairing on the web.** Playfair Display + Inter is the default
"elegant" pairing of AI site generators and theme marketplaces. The article body asks for EB
Garamond, but that font is only loaded inside the editor (`src/lib/editorFont.ts`), so published
articles render in the reader's fallback (usually Georgia) — the face readers spend most time with
is the one nobody chose.

**No typographic hierarchy, no rhythm.** Headings are bold serif at arbitrary sizes, spacing is
`mb-14`/`py-12` everywhere, and the "faint" text colour (dates, counts) is **3.0:1**, below AA.

## 2. Principles (each tied to a source)

1. **One accent, used for meaning.** The Guardian palette is organised "by type e.g. error, or
   pillar e.g. opinion" — colour carries a role, never decoration [G1]. FT's `o-colors` exposes
   colours through *use cases* (page, body, muted, link, focus…) and warns that its brand colours
   "have a limited number of valid use-cases for digital UI" [F3]. → Gold is the masthead, the focus
   ring, the current-section marker, and a link underline. Nothing else.
2. **Contrast is checked, not eyeballed.** FT's colour helper checks text colour against WCAG 2.1 AA
   by default [F3]. → Every text colour pair in the token file meets 4.5:1 (see §4).
3. **Hierarchy by size, weight and space — not caps, boxes or colour.** Butterick: no more than
   three heading levels, emphasise with space and weight, don't use all caps for headings [B9];
   Refactoring UI: "De-emphasize to emphasize", "Size isn't everything", "Use fewer borders" [R1].
4. **No capitals as a label style.** Butterick allows caps for short labels if letterspaced 5–12%
   [B4, B5], but four of the five references set their labels in sentence case (§0). → no caps style
   in the system. `tracking-[0.3em]` and `0.4em` were 3× Butterick's maximum.
5. **Rules and space instead of cards and shadows.** Butterick: try space first, rules 0.5–1pt,
   sparingly [B8]; Refactoring UI "Use fewer borders" [R1]; FT and Guardian teasers are typographic
   units — tag, heading, standfirst, timestamp — with no box [F5, F6]. → Story lists are separated by
   hairline rules; cards, shadows and hover-lift go.
6. **Readable measure and leading.** 45–90 characters per line [B1]; web body 15–25px [B2];
   leading 120–145% [B3]. Guardian article body is 17px/1.4 [G2]. → body 17→19px fluid, 1.45, max
   66ch.
7. **A small, named scale for type and space.** Utopia: one scale at a small viewport, one at a
   large viewport, interpolated with `clamp()` [U1]. FT `o-spacing` (4px baseline: 4, 8, 12, 16,
   24, 32, 48, 64, 96) [F4] and Guardian `space` (2…96) [G3] agree almost exactly. → Seven type
   steps, one 4px-based space scale.
8. **Editorial furniture, named the way newsrooms name it.** Topper = topic tag + headline +
   standfirst + byline [F5]; teaser = tag + heading + standfirst + timestamp [F6]; byline = author +
   place + timestamp [F2]. → those are the only parts of a story unit.
9. **Motion only when something changes state.** No entrance animation (the content was already
   there); colour transitions on hover/focus at 120ms; `prefers-reduced-motion` removes those too.
10. **Icons only where the icon is the control.** Search, menu, close, theme, and the share
    networks' own marks. No icon beside text that already says the thing.

## 3. Type system

Fonts must be OFL or equivalently licensed, served through `next/font/google` (self-hosted at build).

| Option | Display / text serif | UI sans | Why | Against |
|---|---|---|---|---|
| **A (recommended)** | **Source Serif 4** (opsz 8–60, 200–900, italics) | **Source Sans 3** | One foundry, designed as companions; optical sizes give a sturdy text cut at 18px and a finer display cut at 48px from one family; actively maintained (adobe-fonts/source-serif, pushed 2026-10-06, OFL-1.1, 2.4k★). Reads "serious newspaper" without imitating FT Financier or Guardian Egyptian. | Widely used; less personality than B. |
| B | Newsreader (opsz 6–72) | IBM Plex Sans | Newsreader was drawn "for continuous on-screen reading in content-rich environments"; more literary. Plex is engineered and slightly technical, which suits an economics title. | Newsreader repo last pushed 2021 (stable but not maintained). Two foundries to tune together. |
| C | EB Garamond (body) + Source Serif 4 (headlines) | Source Sans 3 | Keeps the editor's document face for body, so the editor stays WYSIWYG. | Garamond's small x-height is weak at screen body sizes and in dark mode; three families. |

**Scale** (Utopia, 360→1240px, base 17→19px, ratio 1.2→1.25):

| Token | Size | Use |
|---|---|---|
| `--step--2` | 11.8→12.2px | legal/footnote only |
| `--step--1` | 14.2→15.2px | meta: byline, date, kicker, captions, nav |
| `--step-0` | 17→19px | body, standfirst on lists |
| `--step-1` | 20.4→23.8px | list headlines, article standfirst |
| `--step-2` | 24.5→29.7px | section headings, secondary lead headlines |
| `--step-3` | 29.4→37.1px | page titles |
| `--step-4` | 35.3→46.4px | article headline |
| `--step-5` | 42.3→58px | homepage lead headline / nameplate |

Headlines: serif 600 up to `--step-2`; **500 at `--step-3` and above** (page titles, article
headline, front-page lead), because the Economist (400) and Stripe Press (400) show that large type
needs no extra weight (§0). Line-height 1.1–1.15 [G2], no negative tracking hacks, `text-wrap: balance`.
Body: serif 400, 1.45. Meta and UI: sans, `--step--1`, 400/600, sentence case.

## 4. Colour usage

| Token | Light | Dark | Contrast (on page bg) | Use |
|---|---|---|---|---|
| `--bg` | `#faf8f3` paper | `#0d1526` | — | page |
| `--fg` | `#1a2744` navy ink | `rgba(255,255,255,.87)` | 14.0 / 13.9 | headlines, body |
| `--fg-muted` | navy @ 75% | white @ 68% | 6.4 / 8.8 | standfirsts, secondary text |
| `--fg-faint` | navy @ 65% | white @ 55% | 4.7 / 6.1 | meta (was 3.0 / 3.2 — failed AA) |
| `--rule` | navy @ 14% | white @ 14% | non-text | hairlines between items |
| `--rule-strong` | navy @ 85% | white @ 70% | non-text | section-opening rule (2px) |
| `--accent` | `#c9a227` gold | `#c9a227` | non-text on paper; 6.1 on navy | masthead, focus ring, current-section bar, link underline |
| `--accent-ink` | `#7d6110` | `#d4b04a` | 5.5 / 8.8 | the only "gold" allowed as **text** on a light page (kicker on the article page) |

Rules:
- Gold text only on navy (6.1:1) or dark mode. On paper, gold appears only as a line or ring.
- Links in prose: ink text, gold underline (2px, offset 0.18em); hover thickens the underline.
  The link is identified by the underline, not colour alone (WCAG 1.4.1).
- Navy is the brand surface for exactly two bands: the site header and the footer. Pages do not
  open with a navy hero band any more; the page title is typography on paper.
- No gradients, no blur, no shadows except the overlay menu (which needs depth to read as a layer).

## 5. Space scale

4px baseline, Tailwind units: `1 2 3 4 6 8 12 16 24` (4, 8, 12, 16, 24, 32, 48, 64, 96px) —
the intersection of FT `o-spacing` and Guardian `space`. Rhythm: 8/16 inside a story unit,
24/32 between units, 48/64 between sections, 96 only above the footer.

## 6. Component rules

- **Uppercase**: none. The first pass kept capitals for the section kicker; the second pass dropped
  them too, because the Economist, the FT and the Guardian all set their section label in sentence
  case in colour (§0). The kicker is sans 600, `--step--1`, gold ink, sentence case. The only capitals
  left on the site are real abbreviations (GDP, CPI) and the tabular-figure lining of numbers.
- **Icons**: allowed for search, menu, close, theme toggle, social network marks, and inside the
  editor/portal. Not beside headings, read times, dates, CTA text, or as list bullets.
- **Arrows**: none in labels. Links say where they go ("All articles in News", "Next in series:
  <title>").
- **Story unit** (replaces every card): kicker (optional) → headline (serif) → standfirst
  (optional, muted) → byline · date · read time (sans, faint). Image optional, above on lead
  stories, to the right on list items, never with overlays on it.
- **Lists of stories**: separated by 1px `--rule`; no boxes. A section opens with a 2px
  `--rule-strong` and a plain serif heading.
- **Buttons**: one style — 1px ink outline, sans 600 sentence case; primary = navy fill with cream
  text. No hover lift, no press-scale.
- **Rounded corners**: none on content; `rounded-full` only for avatars.
- **Motion**: no entrance or scroll animation; colour transitions ≤150ms on interactive elements;
  `prefers-reduced-motion: reduce` disables them.
- **Placeholders**: no fake image ("TC" monogram). A story without an image is a text story.

## 7. The editorial portal

The portal is a working tool used for hours at a time by student editors. It should read as the same
publication's back office: a good newsroom CMS, not a SaaS analytics template.

- **Shell.** A plain left column on paper (not navy): the wordmark, then navigation as text links
  in groups with small sentence-case group names. The current page is ink with a 2px gold bar at its
  left edge. No icons beside items. The navy masthead stays the public site's.
- **Page head.** Every portal page opens with the same three things: the page title (serif 500,
  `--step-3`), one line saying what the page is for or how many items it holds (sans, muted), and
  the page's one primary action at the right. Nothing above the title.
- **Numbers.** Counts are set in the sans at `--step-1` with tabular figures, labelled in sentence
  case beside or under them. No display numerals at 48–64px.
- **Lists and tables.** Rows separated by hairlines, a header row in sans 600 at 13px, sentence
  case. No zebra stripes, no cards per row.
- **Groups of fields or figures** sit under a sentence-case heading with a 1px rule above, not inside
  a bordered, rounded, shadowed card. A border is kept only where it marks something you can type into
  or a panel that floats over the page (menus, dialogs).
- **Status** is a word in colour (Draft, In review, Scheduled, Published), not a pill.
- **Links** say where they go ("All articles"), underlined on hover; no arrows.
- **Icons** only for search, menu, close, theme, and the editor's formatting toolbar, where the icon is
  the control.
- **Type sizes.** Body and controls 14–15px (`text-sm`/`text-ui`), metadata 13px (`text-meta`). Nothing
  below 12px.
- **Motion.** None on page load or navigation.

## 8. One direction, not two

There is no genuine fork in the *principles*; the only real choice is the type pairing (A vs B
above). Both use the same tokens, so switching is a two-line change in `src/app/layout.tsx`.
Recommendation: **A**, because it is maintained, has optical sizes in one family, and its sans
was designed alongside it.

## Sources

Read 2026-12-01. Repo metadata from the GitHub API (`gh api repos/<owner>/<repo>`).

- [F1] FT `o-typography` README — https://unpkg.com/@financial-times/o-typography/README.md (MIT)
- [F2] FT `o-editorial-typography` README — https://unpkg.com/@financial-times/o-editorial-typography/README.md (MIT)
- [F3] FT `o-colors` README — https://unpkg.com/@financial-times/o-colors/README.md (MIT)
- [F4] FT `o-spacing` README — https://unpkg.com/@financial-times/o-spacing/README.md (MIT)
- [F5] FT `o-topper` README — https://unpkg.com/@financial-times/o-topper/README.md (MIT)
- [F6] FT `o-teaser` README — https://unpkg.com/@financial-times/o-teaser/README.md (MIT)
- [G1] Guardian Source palette docs — https://github.com/guardian/csnx/blob/main/libs/@guardian/source/src/foundations/palette/palette.mdx
- [G2] Guardian Source typography tokens — https://github.com/guardian/csnx/blob/main/libs/@guardian/source/src/foundations/__generated__/typography.ts
- [G3] Guardian Source space tokens — https://github.com/guardian/csnx/blob/main/libs/@guardian/source/src/foundations/__generated__/space.ts
- [B1–B9] Butterick, *Practical Typography*: line-length, point-size, line-spacing, all-caps,
  letterspacing, small-caps, underlining, rules-and-borders, headings — https://practicaltypography.com/
- [R1] Wathan & Schoger, *Refactoring UI* (table of contents and public tactics) — https://www.refactoringui.com/
- [U1] Utopia — https://utopia.fyi/ and https://utopia.fyi/blog/designing-with-fluid-type-scales
- [W1] Works in Progress — https://worksinprogress.co/, https://worksinprogress.co/issue-26/,
  https://worksinprogress.co/issue/chinas-growth-machine/, https://www.worksinprogress.co/about (read 2026-12-02)
- [S1] Stripe Press — https://stripe.press/ (read 2026-12-02)
- [E1] The Economist — https://www.economist.com/ and
  https://www.economist.com/finance-and-economics/2026/12/01/youngsters-are-ai-proofing-their-future-careers (read 2026-12-02)
- [F7] Financial Times front page — https://www.ft.com/ (read 2026-12-02; article paywalled)
- [G4] The Guardian — https://www.theguardian.com/uk and an opinion article under
  https://www.theguardian.com/commentisfree/2026/dec/02/ (read 2026-12-02); Source package README,
  https://github.com/guardian/csnx/tree/main/libs/@guardian/source
