# Lynx design language: Paper & Ink

Lynx is a place to read, so the interface borrows from print rather than from
dashboards. It should feel like a well-set magazine page: quiet chrome, strong
type, and colour only where it carries meaning.

Tokens live in `frontend/src/theme.ts`. Base styles live in
`frontend/src/styles/global.css`.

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

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--mantine-color-body` | `#f6f3ec` | `#1a1816` | Page background (paper) |
| `--lynx-surface` | `#fffdf9` | `#211f1c` | Cards, inputs, raised surfaces |
| `--lynx-chrome` | translucent body | translucent body | Header and nav |
| `--lynx-ink` | `#1f1c18` | `#e9e4da` | Primary text |
| `--lynx-muted` | `#7a7264` | `#918a7e` | Secondary text, metadata |
| `--lynx-rule` | `#e2ddd1` | `#34302b` | Hairline borders and dividers |
| `--lynx-rule-strong` | `#cfc8b9` | `#4b4640` | Hover borders, empty states |
| `--lynx-accent` | `ember.7` | `ember.4` | The accent (see principle 2) |
| `--lynx-highlight` | `#fbe9a6` | yellow @ 32% | Saved highlights |
| `--lynx-code-bg` | `#efebe2` | `#26231f` | Code, thumbnails' empty state |

Palettes registered with Mantine:

- `ember` (primary) — the lynx's coat. Shade 7 in light, 5 in dark.
- `gray` → **paper**, `dark` → **ink**: warm replacements for Mantine's
  defaults, so every built-in component inherits the palette.
- `yellow` → **marker**, `green` → **moss**: highlight and success colours
  tuned to sit next to ember. `red` is unchanged for destructive actions.

Prefer the semantic `--lynx-*` variables in CSS modules over raw palette steps,
so light and dark stay in step.

## Shape and depth

- Radius: `sm` (4px) for controls and tags, `md` (6px) for cards and menus.
- Borders are 1px `--lynx-rule`; cards darken to `--lynx-rule-strong` on hover.
- Shadows are warm-tinted and only used for floating layers.

## Components

**Link card.** Dateline → serif title (up to 3 lines) → muted excerpt (2
lines) with an optional 76px square thumbnail on the right → tags → a hairline
footer with read status on the left and icon actions on the right. Reading
progress is a 2px ember rule along the bottom edge. Unread is an ember dot plus
bold "Unread"; read is a hollow dot. Partly read items show "62% read".

**Tags.** Neutral, mono, lowercase, prefixed with `#`. Suggested tags are
dashed and prefixed with `+` so they read as proposals, not facts.

**Navigation.** Muted labels; the active route gets ink text, a soft fill and a
3px ember bar flush with the nav edge.

**Reading view.** No coloured banner. Ember mono kicker (hostname, links out) →
large serif headline → italic serif dek (the excerpt) → mono byline → tags →
header image as a full-width figure, or a hairline if there is none. Prose
links are underlined in ember; blockquotes get an ember rule; code sits on
`--lynx-code-bg` with a hairline border.

**Highlights.** Highlighted text is shown as it was marked — serif on a marker
background — beside an ember rule.

**Icons.** Tabler at 16–20px with stroke 1.5. Icon buttons default to the
`subtle` variant in `gray`, so actions recede until hovered.

## Adding UI

- Reach for Mantine components first; the theme already styles them.
- Use `Title` for headings (serif comes for free).
- Metadata that is a fact about a thing (source, date, duration, count) goes
  in mono and muted.
- Don't introduce new colours. If something needs emphasis, try weight or
  size before ember.
