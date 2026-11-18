# TalentTrack design system

TalentTrack is styled after [recroot.io](https://recroot.io): a clean white interface, navy headings, one bright blue accent, soft tinted tiles with small icons, and plain wording. There is no decorative gradient, no serif type and no tagline copy. The goal is a product that looks like a real business tool.

All values live in `services/web/app/globals.css` as CSS custom properties on `:root` (light) and `:root[data-theme="dark"]` (dark). Pages and components use the tokens and the shared classes. They do not write raw colours.

## Principles

1. **Plain and scannable.** White surfaces, navy text, one accent colour. Colour carries meaning (stage, error, success), not decoration.
2. **One way to do each thing.** One button style per intent, one card, one pill, one set of states.
3. **Accessible by default.** Text meets WCAG AA (4.5:1) in both themes. All 58 text and background pairs below were computed, not guessed. Every control has a visible focus ring. A stage is never shown by colour alone: the pill always has the stage name.
4. **Every screen has four states.** Loading (skeletons), empty (a message and a next step), error (what went wrong and a retry) and content.
5. **Works on a phone.** The sidebar becomes a drawer below 860px, the board scrolls sideways on its own, and no page scrolls horizontally.
6. **Honest copy.** Short, literal labels ("Dashboard", "Open positions", "Sign in"). No slogans.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#F5F7FB` | `#0B1120` | page background |
| `--bg-sunken` | `#EDF1F7` | `#0E1526` | board columns, segmented controls, hover |
| `--surface` | `#FFFFFF` | `#121A2D` | sidebar, cards, inputs, modals |
| `--ink` | `#111C3A` | `#EEF2FA` | headings and body text (navy) |
| `--ink-2` | `#475467` | `#B5C0D4` | secondary text |
| `--ink-3` | `#5B667A` | `#8F9BB2` | hints, timestamps, placeholders |
| `--line` / `--line-strong` | `#E3E8F0` / `#CBD3E0` | `#222C44` / `#33405E` | borders and dividers |
| `--control-border` | `#8590A3` | `#6B7792` | borders of inputs and secondary buttons (3:1 or better) |
| `--brand` | `#2563EB` | `#6EA0FF` | primary buttons, links, active navigation, focus ring |
| `--brand-hover` | `#1D4ED8` | `#8DB4FF` | hover on brand elements |
| `--brand-soft` | `#E8F0FE` | `#162649` | active nav item, tags, soft buttons, empty-state icons |
| `--danger` / `--ok` / `--warn` / `--info` | `#B42318` / `#067647` / `#9A5B00` / `#1D4ED8` | lighter tints | alerts and validation; each has a `-soft` background |

Text on a brand button is `--brand-on` (white in light, near-black in dark).

### Tinted tiles

Dashboard tiles and the sign-in feature list use four soft tints, as recroot.io's cards do: `tint-blue`, `tint-green`, `tint-peach` and `tint-lav`. Each has a `--tint-*-bg` and a `--tint-*-fg` token. A `tile-icon` (a white rounded square with an icon in the tint's colour) sits at the top of the tile.

### Stage colours

Six stages, always in this order: applied, screening, interview, offer, hired, rejected. Each has `--st-<stage>-bg`, `--st-<stage>-fg` (pill text) and `--st-<stage>-dot` (the dot, the board column's top border and the dashboard bar). The dark theme has its own pairs in `globals.css`.

| Stage | Pill background | Pill text | Dot |
| --- | --- | --- | --- |
| applied | `#E8ECF3` | `#3F4A5C` | `#7A869A` |
| screening | `#DCEBFA` | `#1B5694` | `#3B82CF` |
| interview | `#EBE5FB` | `#5B3FB0` | `#7C5CD6` |
| offer | `#FDF0D3` | `#7F5504` | `#F59E0B` |
| hired | `#D9F0E3` | `#12663D` | `#1F9A5D` |
| rejected | `#FBE3E0` | `#A02A22` | `#D4524A` |

## Typography

One family, **IBM Plex Sans** (weights 400, 500, 600, 700), loaded with `next/font/google`, which downloads it at build time and serves it from the app's own origin. It is the same humanist sans the recroot.io site uses.

| Use | Size and weight |
| --- | --- |
| Page title | 28px, 700, navy, slight negative letter spacing |
| Card title | 16px, 700 |
| Body | 15px, 400, line height 1.55 |
| Labels and small text | 13 to 14px, 500 to 600 |
| Section label (`.eyebrow`) | 13.5px, 600, in the brand blue, normal case (like "Who We Are" on recroot.io) |
| Logo wordmark | 18px, 700, uppercase, letter spaced |

Counts, dates and pagination use tabular numerals (`.tnum`).

## Shape, spacing and depth

- **Radius.** 8px for controls, 12px for cards and columns, 16px for modals, full for pills and avatars. Tinted tiles use 12px and their icon square 10px.
- **Spacing.** A 4px base. Cards pad 20px, stacks gap 16px (8px when tight), sections sit 20 to 24px apart.
- **Shadow.** Soft and low: `--shadow-sm` on cards at rest, `--shadow` on hover and for dragged items, `--shadow-lg` for modals and toasts. Tinted tiles have no shadow until hover.
- **Pattern.** The sign-in panel and the careers header use a pale dotted background (`--dots`), a nod to recroot.io's dotted map.
- **Motion.** 150ms ease on hover and focus, a 1.5s pulse on skeletons and a spinner for busy buttons. `prefers-reduced-motion` switches animation off.

## Layout

- **Shell.** A white 248px sidebar (logo, Workspace nav, Public nav, user card, theme toggle and sign out) and a main column on the light page background. Pages are centred up to 1180px. The board page uses the full width.
- **Board.** Six columns, each 232 to 320px wide, in stage order, with a 3px top border in the stage colour and a count. The board container scrolls horizontally by itself.
- **Public pages** have a white header with the logo and a soft blue "Recruiter sign in" pill, a dotted hero with the title and search, and a 1040px body.

## Components

| Component | Notes |
| --- | --- |
| `Button` | primary (blue), secondary (white, bordered), soft (light blue pill), ghost, danger; sizes md (40px) and sm (32px); `loading` shows a spinner, sets `aria-busy` and ignores clicks; disabled has its own look, no opacity |
| Fields | label above the field, `aria-invalid` plus an inline message for errors, never colour alone; focus adds a blue border and a soft ring |
| `.card` | surface, 1px border, 12px radius, `--shadow-sm`; clickable cards lift 2px on hover |
| `StageBadge`, `JobStatus` | a pill with a dot and the name |
| `Avatar` | initials on one of six stable tones chosen from the name |
| `Modal` | focus is trapped and returned, Escape and a click outside close it |
| Toasts | bottom right; success clears after 4 seconds, errors stay until dismissed |
| `Skeleton`, `Spinner` | loading states |
| `EmptyState`, `ErrorState`, `Alert` | icon, a word label ("Error", "Success"), and a message |

## Rules for using it

1. Use tokens and the shared components. A new colour needs a token in `globals.css` and a row in this file.
2. Check text contrast in both themes before adding a colour pair.
3. Every list and page handles loading, empty and error.
4. Anything draggable also has a keyboard and touch way to do the same thing (the board's "Move to" menu).
5. Keep wording literal. If a heading needs a clever phrase, use a plain one instead.
