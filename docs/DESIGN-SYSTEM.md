# TalentTrack design system

TalentTrack is a recruiter's daily tool, so it is built to feel calm, warm and quick to scan. It avoids the usual "purple gradient dashboard" look. The palette is warm paper neutrals, one pine-green brand colour, and a saffron accent used sparingly. Headings are set in a soft serif and everything else in a friendly sans.

All values live in `services/web/app/globals.css` as CSS custom properties on `:root` (light) and `:root[data-theme="dark"]` (dark). Pages and components use the tokens and the shared classes. They do not write raw colours.

## Principles

1. **Calm and scannable.** Neutral surfaces, one brand colour. Colour carries meaning (stage, error, success), not decoration.
2. **One way to do each thing.** One button style per intent, one card, one pill, one set of states.
3. **Accessible by default.** Text meets WCAG AA (4.5:1) in both themes; every colour pair below was computed, not guessed. Every control has a visible focus ring. A stage is never shown by colour alone: the pill always has the stage name.
4. **Every screen has four states.** Loading (skeletons), empty (a message and a next step), error (what went wrong and a retry) and content.
5. **Works on a phone.** The sidebar becomes a drawer below 860px, the board scrolls sideways on its own, and no page scrolls horizontally.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#F5F2EC` | `#12110D` | page background (warm paper) |
| `--bg-sunken` | `#ECE7DD` | `#171510` | sidebar, board columns, segmented controls |
| `--surface` | `#FFFFFF` | `#1C1A15` | cards, inputs, modals |
| `--ink` | `#1C1A15` | `#F2EEE5` | headings and body text |
| `--ink-2` | `#4A463D` | `#C5BFB1` | secondary text |
| `--ink-3` | `#6A6457` | `#9A9486` | hints, timestamps, placeholders |
| `--line` / `--line-strong` | `#E6E0D3` / `#CFC7B6` | `#2C2A22` / `#433F33` | borders and dividers |
| `--control-border` | `#8A8374` | `#7A7466` | borders of inputs and secondary buttons (3:1 or better) |
| `--brand` | `#115E52` | `#5CC5AF` | primary buttons, links, active navigation, focus ring |
| `--brand-hover` | `#0C4B41` | `#7AD3C0` | hover on brand elements |
| `--brand-soft` | `#E1EFE9` | `#1B332D` | soft highlights, tags, empty-state art |
| `--accent` | `#E8A21B` | `#F0B43C` | decoration only: the offer stage, the logo dot, text selection |
| `--danger` / `--ok` / `--warn` / `--info` | `#B4372F` / `#1B7347` / `#8F6006` / `#1F5FA6` | lighter tints | alerts and validation; each has a `-soft` background |

Text on a brand button is `--brand-on` (white in light, near-black in dark).

### Stage colours

Six stages, always in this order: applied, screening, interview, offer, hired, rejected. Each has `--st-<stage>-bg`, `--st-<stage>-fg` (for the pill text) and `--st-<stage>-dot` (for the dot, the board column's top border and the dashboard bar).

| Stage | Pill background | Pill text | Dot |
| --- | --- | --- | --- |
| applied | `#E9E6DF` | `#4A463D` | `#8A8374` |
| screening | `#DCEBFA` | `#1B5694` | `#3B82CF` |
| interview | `#E9E2FA` | `#5B3FB0` | `#7C5CD6` |
| offer | `#FBEFD0` | `#7F5504` | `#E8A21B` |
| hired | `#D9F0E3` | `#12663D` | `#1F9A5D` |
| rejected | `#F8DFDC` | `#9C2F28` | `#D4524A` |

The dark theme has its own pairs in `globals.css`. All 50 pill, text and button pairs across both themes pass 4.5:1.

## Typography

| Token | Value | Use |
| --- | --- | --- |
| `--font-display` | Fraunces (variable serif), then Georgia | page titles, card titles, big numbers |
| `--font-body` | Figtree (variable sans), then the system UI font | everything else |

Both are loaded with `next/font/google`, which downloads them at build time and serves them from the app's own origin. Body text is 15px with a 1.55 line height. Titles use a tight negative letter spacing. Counts, dates and pagination use tabular numerals (`.tnum`).

## Shape, spacing and depth

- **Radius.** 8px for controls, 12px for cards and columns, 18px for modals, full for pills and avatars.
- **Spacing.** A 4px base. Cards pad 20px, stacks gap 16px (8px when tight), page sections sit 20 to 28px apart.
- **Shadow.** `--shadow-sm` for cards at rest, `--shadow` on hover and for dragged items, `--shadow-lg` for modals and toasts. Dark mode uses stronger, darker shadows.
- **Motion.** 150ms ease on hover and focus, a 0.5s ease on the pipeline bar, a 1.5s pulse on skeletons and a spinner for busy buttons. `prefers-reduced-motion` switches animation off.

## Layout

- **Shell.** A fixed 256px sidebar (logo, Workspace nav, Public nav, user card, theme toggle and sign out) and a main column. Pages are centred up to 1180px. The board page uses the full width.
- **Board.** Six columns, each 232 to 320px wide, in stage order, with a 3px top border in the stage colour and a count. The board container scrolls horizontally by itself.
- **Public pages** use a light header with the logo, a hero and a 1040px body.

## Components

| Component | Notes |
| --- | --- |
| `Button` | primary, secondary, ghost, danger; sizes md (40px) and sm (32px); `loading` shows a spinner, sets `aria-busy` and ignores clicks; disabled has its own look, no opacity |
| Fields | label above the field, `aria-invalid` plus an inline message for errors, never colour alone; focus adds a brand border and a soft ring |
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
