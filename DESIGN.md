# Lynx design language: Paper & Ink

Lynx is a place to read, so the interface borrows from print rather than from
dashboards. It should feel like a well-set magazine page: quiet chrome, strong
type, and colour only where it carries meaning.

Tokens live in `frontend/src/theme.ts`. Base styles live in
`frontend/src/styles/global.css`. Component styling the theme applies to every
Mantine component lives in `frontend/src/theme.module.css`, wired up through
theme `classNames`.

## Principles

1. **Type does the work.** Hierarchy comes from typeface, size and weight, not
   from boxes, fills or colour.
2. **One accent, used sparingly.** Ember marks things that are *yours to act
   on*: unread items, the active route, primary buttons, links in prose, the
   source of an article. If everything is ember, nothing is.
3. **Warm neutrals, never pure white or black.** Surfaces are paper; text is
   ink. Dark mode is warm charcoal, not blue-grey.
4. **Hairlines over shadows.** Separate things with 1px rules. Shadows are
   reserved for things that float (menus, popovers, the highlight button).
5. **Real content only.** No decorative placeholders: a card without a header
   image shows no image, not a generated gradient.

## Typography

| Role | Family | Use |
| --- | --- | --- |
| Serif | Newsreader (variable, optical sizes) | Headings, card titles, article body, highlights, summaries |
| Sans | Inter (variable) | UI controls, labels, form text, excerpts |
| Mono | JetBrains Mono (variable) | Datelines, sources, read time, tags, kbd, code |

All three are bundled via `@fontsource-variable/*`, so a self-hosted instance
makes no third-party font requests.

- Headings use the serif at weight ~560 with slightly negative tracking.
- **Datelines** (source · date) are mono, 11px, uppercase, `0.04em` tracking.
  The source is ember and bold; the rest is muted.
- The article body is the serif at 20px / 1.7 on a 720px measure.
- Dateline dates are short (`Nov 3`); the year appears only when it isn't the
  current one (`formatShortDate` in `src/utils/formatDate.ts`).
- Code, `pre` and `kbd` turn ligatures off so `!=` and `->` read literally.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--mantine-color-body` | `#f6f3ec` | `#1a1816` | Page background (paper) |
| `--lynx-surface` | `#fffdf9` | `#211f1c` | Cards, inputs, raised surfaces |
| `--lynx-chrome` | translucent body | translucent body | Header and nav |
| `--lynx-ink` | `#1f1c18` | `#e9e4da` | Primary text |
| `--lynx-muted` | `#6f675a` | `#918a7e` | Secondary text, metadata (also `--mantine-color-dimmed`) |
| `--lynx-rule` | `#e2ddd1` | `#34302b` | Hairline borders and dividers |
| `--lynx-rule-strong` | `#cfc8b9` | `#4b4640` | Hover borders, empty states |
| `--lynx-accent` | `ember.7` | `ember.4` | The accent as text, dots and rules (see principle 2) |
| `--lynx-highlight` | `#fbe9a6` | yellow @ 32% | Saved highlights |
| `--lynx-code-bg` | `#efebe2` | `#26231f` | Code, thumbnails' empty state |

Palettes registered with Mantine:

- `ember` (primary) — the lynx's coat. Filled components use shade 7 in both
  schemes: Mantine picks filled text colour from the light shade only, so
  they always get white text, and ember.7 + white is ~5.4:1 (ember.5 would
  be ~3.2:1). The dark-mode `--lynx-accent` is deliberately lighter
  (`ember.4`), because it is used as text and thin marks on a dark ground,
  where ember.7 would be too dim. So in dark mode a primary button is a
  deeper ember than the accent text beside it; that is expected.
- `gray` → **paper**, `dark` → **ink**: warm replacements for Mantine's
  defaults, so every built-in component inherits the palette.
- `yellow` → **marker**, `green` → **moss**: highlight and success colours
  tuned to sit next to ember. `red` is unchanged for destructive actions.

Prefer the semantic `--lynx-*` variables in CSS modules over raw palette steps,
so light and dark stay in step.

## Shape and depth

- Radius: `sm` (4px) for controls and tags, `md` (6px) for cards and menus.
- Borders are 1px `--lynx-rule`; cards darken to `--lynx-rule-strong` on hover.
  Selected cards (bulk select) take an ember border.
- Shadows are warm-tinted and only used for floating layers.

## Components

**Link card.** Dateline → serif title (up to 3 lines) → muted excerpt (2
lines) with an optional 76px square thumbnail on the right → tags → a hairline
footer with read status on the left and icon actions on the right. Reading
progress is a 2px ember rule along the bottom edge, shown only while reading
is unfinished (not once an item is read and ≥98% through). Unread is an ember
dot plus bold "Unread"; read is a hollow dot. Partly read items show "62%
read". On touch screens (`pointer: coarse`) the footer controls get 40px hit
areas without changing the card's size. The shared anatomy (card, dateline,
title, excerpt, footer) lives in `components/SharedCSS/ArticleCard.module.css`
and is reused by feed items.

**Feed item.** Same anatomy as a link card: host · date dateline, serif title
(links to the original), 3-line muted excerpt, hairline footer holding a small
default "Save to library" button, or a muted "View in library" link once
saved. Grids use `auto-fill`, so a lone card keeps its column width.

**Tags.** Neutral, mono, lowercase, prefixed with `#`. Suggested tags are
dashed and prefixed with `+` so they read as proposals, not facts. The
"Edit tags" control is quieter than the tags: a compact, muted sans button with
a 12px pencil.

**Navigation.** Muted labels; the active route gets ink text, a soft fill and a
3px ember bar flush with the nav edge. Active matching includes query params
(most specific wins), so the starred view lights up Favorites, not Home.

**Reading view.** No coloured banner. Ember mono kicker (hostname, links out) →
large serif headline → italic serif dek (the excerpt) → mono byline (author ·
date · read time; a separator never starts a wrapped line) → tags and the
Summary action → header image as a full-width figure, or a hairline if there is none. Prose
links are underlined in ember; blockquotes get an ember rule; code sits on
`--lynx-code-bg` with a hairline border.

**Highlights.** Highlighted text is shown as it was marked — serif on a marker
background — beside an ember rule.

**Icons.** Tabler at 16–20px with stroke 1.5. Icon buttons default to the
`subtle` variant in `gray`, so actions recede until hovered. Toggle-style icon
buttons (active filters) and filled submit icons pass `color="ember"`
explicitly; active filters use the `light` variant. Filter chips are ember;
"Clear filters" is neutral gray.

## Adding UI

- Reach for Mantine components first; the theme already styles them.
- Theme-wide component styling goes in `theme.module.css` via `classNames`,
  never theme `styles`: Mantine renders theme `styles` as inline styles, which
  no CSS module can override.
- Use `Title` for headings (serif comes for free).
- Metadata that is a fact about a thing (source, date, duration, count) goes
  in mono and muted.
- Don't introduce new colours. If something needs emphasis, try weight or
  size before ember.
