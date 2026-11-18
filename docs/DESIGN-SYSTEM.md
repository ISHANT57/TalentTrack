# Design system

This file is the single source of truth for how the hiring app looks. Every page and component uses the tokens defined here. Nobody writes a raw colour, font size, spacing, radius or shadow value in a page or component. Raw values live only in the global stylesheet (see "CSS tokens" at the end), which mirrors this file one to one.

**Naming convention.** Every token in this file is written as its CSS custom property. The name maps one to one: the token `color-brand` is `--color-brand`, `space-4` is `--space-4`, `radius-md` is `--radius-md`. Names are lowercase, hyphen-separated, and use the pattern `--<group>-<name>[-<variant>]`. Groups: `color`, `stage`, `font`, `text`, `weight`, `space`, `radius`, `border`, `shadow`, plus layout and motion names. Section 10 lists every token once with its exact value.

The app is a recruiter's daily tool: dense, calm and readable. It uses one brand colour, a neutral grey scale and a fixed set of status colours.

## 1. Principles

1. **Calm and scannable.** Neutral surfaces, one accent colour. Colour carries meaning (stage, error, success), not decoration.
2. **Consistent.** The same job is done the same way on every page: one button style per intent, one card, one badge, one set of states.
3. **Accessible.** Text meets WCAG AA contrast (4.5:1 for body text, 3:1 for large text and UI borders). Every interactive element has a visible keyboard focus. Colour is never the only signal, so stage badges always show the stage name.
4. **Every screen has four states.** Loading, empty, error and content (see section 7). Disabled and focus apply to every control.
5. **One light theme.** Dark mode is out of scope for this release. The app has a single light theme and declares `color-scheme: light`. Do not add dark values or a theme switch.

## 2. Colours

### 2.1 Brand

| Token | Value | Use |
| --- | --- | --- |
| `--color-brand` | `#4F46E5` | Primary buttons, links, active nav item, focus ring |
| `--color-brand-hover` | `#4338CA` | Hover on brand elements |
| `--color-brand-active` | `#3730A3` | Pressed state |
| `--color-brand-subtle` | `#EEF2FF` | Selected rows, active nav background, soft highlights |
| `--color-on-brand` | `#FFFFFF` | Text and icons on a brand background |

`#4F46E5` on white has a contrast ratio of about 6.3:1, and white on `#4F46E5` the same.

### 2.2 Neutrals

| Token | Value | Use |
| --- | --- | --- |
| `--color-bg` | `#F9FAFB` | Page background |
| `--color-surface` | `#FFFFFF` | Cards, header, inputs, table rows |
| `--color-surface-muted` | `#F3F4F6` | Skeleton blocks, disabled fields, board column background |
| `--color-border` | `#E5E7EB` | Default borders and dividers |
| `--color-border-strong` | `#D1D5DB` | Hovered card borders, decorative dividers |
| `--color-border-control` | `#838B98` | Borders of inputs, selects and other form controls (3.4:1 on white, meets the 3:1 UI minimum) |
| `--color-text` | `#111827` | Headings and body text |
| `--color-text-muted` | `#4B5563` | Secondary text, labels, metadata |
| `--color-text-subtle` | `#6B7280` | Placeholders, hints, timestamps. Only on `--color-surface` or `--color-bg`. On `--color-surface-muted` (4.4:1, fails AA) use `--color-text-muted` instead |
| `--color-text-disabled` | `#9CA3AF` | Disabled text only (exempt from contrast rules) |

#### Neutral scale

The role tokens above are drawn from one grey scale. Use the role tokens in components. Use the scale only when a role token does not fit, and say why in the PR.

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| `--color-neutral-50` | `#F9FAFB` | `--color-neutral-500` | `#6B7280` |
| `--color-neutral-100` | `#F3F4F6` | `--color-neutral-600` | `#4B5563` |
| `--color-neutral-200` | `#E5E7EB` | `--color-neutral-700` | `#374151` |
| `--color-neutral-300` | `#D1D5DB` | `--color-neutral-800` | `#1F2937` |
| `--color-neutral-400` | `#9CA3AF` | `--color-neutral-900` | `#111827` |

### 2.3 Semantic

Each semantic colour has a strong value (text, icon, border) and a subtle value (background).

| Token | Value | Use |
| --- | --- | --- |
| `--color-success` | `#047857` | Success text and icons |
| `--color-success-subtle` | `#ECFDF5` | Success alert background |
| `--color-warning` | `#B45309` | Warning text and icons |
| `--color-warning-subtle` | `#FFFBEB` | Warning alert background |
| `--color-danger` | `#B91C1C` | Error text, destructive buttons, invalid field border |
| `--color-danger-subtle` | `#FEF2F2` | Error alert background |
| `--color-info` | `#1D4ED8` | Info text and icons |
| `--color-info-subtle` | `#EFF6FF` | Info alert background |

### 2.4 Application stages

An application has exactly one of six stages. Each stage has a fixed colour set. The badge uses `bg` and `fg`. The board column uses `accent` for its top border. The pairs below meet AA contrast.

| Stage | Token prefix | `bg` | `fg` | `accent` |
| --- | --- | --- | --- | --- |
| applied | `--stage-applied` | `#E5E7EB` | `#374151` | `#6B7280` |
| screening | `--stage-screening` | `#CFFAFE` | `#155E75` | `#0891B2` |
| interview | `--stage-interview` | `#EDE9FE` | `#5B21B6` | `#8B5CF6` |
| offer | `--stage-offer` | `#FEF3C7` | `#92400E` | `#F59E0B` |
| hired | `--stage-hired` | `#D1FAE5` | `#065F46` | `#10B981` |
| rejected | `--stage-rejected` | `#FEE2E2` | `#991B1B` | `#EF4444` |

Token names are `--stage-<stage>-bg`, `--stage-<stage>-fg` and `--stage-<stage>-accent`. The stage names are exactly the API values: `applied`, `screening`, `interview`, `offer`, `hired`, `rejected`. Stages always appear in this order everywhere in the app.

Screening is cyan, not blue, so it stays distinct from the brand indigo, from `--color-info` blue and from the violet of interview, including for colour-blind users.

#### Stage glyphs

Every stage has a glyph. A stage badge and a board column header show the glyph, then the stage name. The glyph is an inline SVG on a `0 0 16 16` viewBox, `fill="none"`, `stroke="currentColor"`, `stroke-width="2"`, `stroke-linecap="round"`, `stroke-linejoin="round"`, rendered at `--stage-glyph-size` and marked `aria-hidden="true"` because the name is always next to it. The glyph takes the stage's `fg` colour in a badge and `--color-text` in a column header.

| Stage | Glyph | SVG content |
| --- | --- | --- |
| applied | open circle | `<circle cx="8" cy="8" r="5"/>` |
| screening | magnifier | `<circle cx="7" cy="7" r="4"/><path d="M10 10l4 4"/>` |
| interview | speech bubble | `<path d="M3 3h10v7H8l-3 3v-3H3z"/>` |
| offer | envelope | `<rect x="2" y="3.5" width="12" height="9" rx="1.5"/><path d="M2.5 4.5L8 9l5.5-4.5"/>` |
| hired | check mark | `<path d="M3 8.5l3.5 3.5L13 4.5"/>` |
| rejected | cross | `<path d="M4 4l8 8M12 4l-8 8"/>` |

The stage name stays visible everywhere. Colour and glyph are both extra cues, never the only one.

### 2.5 Job status

| Status | Treatment |
| --- | --- |
| `open` | Badge with `--color-success-subtle` background and `--color-success` text |
| `closed` | Badge with `--color-surface-muted` background and `--color-text-muted` text |

### 2.6 Contrast ratios

Computed with the WCAG 2.x relative luminance formula. AA needs 4.5:1 for text below 18px (or 14px bold), 3:1 for large text and for UI components and focus indicators.

| Foreground | Background | Ratio | Result |
| --- | --- | --- | --- |
| `--color-text` `#111827` | `--color-bg` `#F9FAFB` | 16.98:1 | AA pass |
| `--color-text` | `--color-surface` `#FFFFFF` | 17.74:1 | AA pass |
| `--color-text` | `--color-surface-muted` `#F3F4F6` | 16.12:1 | AA pass |
| `--color-text-muted` `#4B5563` | `--color-surface` | 7.56:1 | AA pass |
| `--color-text-muted` | `--color-bg` | 7.23:1 | AA pass |
| `--color-text-muted` | `--color-surface-muted` | 6.87:1 | AA pass |
| `--color-text-subtle` `#6B7280` | `--color-surface` | 4.83:1 | AA pass |
| `--color-text-subtle` | `--color-bg` | 4.63:1 | AA pass |
| `--color-text-subtle` | `--color-surface-muted` | 4.39:1 | **Fails** body AA. Do not use |
| `--color-on-brand` `#FFFFFF` | `--color-brand` `#4F46E5` | 6.29:1 | AA pass |
| `--color-on-brand` | `--color-brand-hover` `#4338CA` | 7.90:1 | AA pass |
| `--color-on-brand` | `--color-brand-active` `#3730A3` | 9.93:1 | AA pass |
| `--color-on-brand` | `--color-danger` `#B91C1C` | 6.47:1 | AA pass |
| `--color-brand` | `--color-surface` | 6.29:1 | AA pass |
| `--color-brand` | `--color-brand-subtle` `#EEF2FF` | 5.62:1 | AA pass |
| `--color-success` `#047857` | `--color-success-subtle` `#ECFDF5` | 5.21:1 | AA pass |
| `--color-warning` `#B45309` | `--color-warning-subtle` `#FFFBEB` | 4.84:1 | AA pass |
| `--color-danger` `#B91C1C` | `--color-danger-subtle` `#FEF2F2` | 5.91:1 | AA pass |
| `--color-info` `#1D4ED8` | `--color-info-subtle` `#EFF6FF` | 6.16:1 | AA pass |
| `--color-danger` | `--color-surface` | 6.47:1 | AA pass |
| `--color-text` `#111827` (alert message) | `--color-success-subtle` `#ECFDF5` | 16.84:1 | AA pass |
| `--color-text` `#111827` (alert message) | `--color-warning-subtle` `#FFFBEB` | 17.11:1 | AA pass |
| `--color-text` `#111827` (alert message) | `--color-danger-subtle` `#FEF2F2` | 16.22:1 | AA pass |
| `--color-text` `#111827` (alert message) | `--color-info-subtle` `#EFF6FF` | 16.30:1 | AA pass |
| `--stage-applied-fg` on `-bg` | `#374151` / `#E5E7EB` | 8.33:1 | AA pass |
| `--stage-screening-fg` on `-bg` | `#155E75` / `#CFFAFE` | 6.49:1 | AA pass |
| `--stage-interview-fg` on `-bg` | `#5B21B6` / `#EDE9FE` | 7.57:1 | AA pass |
| `--stage-offer-fg` on `-bg` | `#92400E` / `#FEF3C7` | 6.37:1 | AA pass |
| `--stage-hired-fg` on `-bg` | `#065F46` / `#D1FAE5` | 6.78:1 | AA pass |
| `--stage-rejected-fg` on `-bg` | `#991B1B` / `#FEE2E2` | 6.80:1 | AA pass |
| `--color-border-control` `#838B98` | `--color-surface` | 3.44:1 | Meets 3:1 UI minimum |
| `--color-brand` (focus ring) | `--color-bg` / `--color-surface-muted` | 6.02:1 / 5.71:1 | Meets 3:1 UI minimum |
| `--color-text-disabled` `#9CA3AF` | `--color-surface-muted` | 2.31:1 | Exempt (disabled) |

`--stage-<stage>-accent` colours are decorative (the 3px column top border; for example the cyan screening accent is 3.68:1 on white). The stage name is always shown as text, so they carry no information alone and are exempt from contrast rules.

## 3. Typography

### 3.1 Font families

| Token | Value |
| --- | --- |
| `--font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` |
| `--font-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |

The app uses the system font stack. It loads no web fonts, which keeps pages fast and avoids layout shift. `--font-mono` is for ids and code only.

**Decision on Inter.** Inter (weights 400 to 600, self-hosted) was evaluated because it looks the same on every operating system. The repository contains no Inter font file (no `.woff`, `.woff2`, `.ttf` or `.otf`), and the app must not depend on an external font service such as Google Fonts. So the system stack stays. The cost is that the app looks slightly different on Windows (Segoe UI), macOS (San Francisco) and Linux. To adopt Inter later, a PR must add the font file to the repo, add an `@font-face` rule with `font-display: swap` for weights 400 to 600, put `Inter` first in `--font-sans`, and update this section.

### 3.2 Scale

| Token | Size | Line height |
| --- | --- | --- |
| `--text-xs` | `0.75rem` (12px) | `1rem` (16px) |
| `--text-sm` | `0.875rem` (14px) | `1.25rem` (20px) |
| `--text-base` | `1rem` (16px) | `1.5rem` (24px) |
| `--text-lg` | `1.125rem` (18px) | `1.75rem` (28px) |
| `--text-xl` | `1.25rem` (20px) | `1.75rem` (28px) |
| `--text-2xl` | `1.5rem` (24px) | `2rem` (32px) |
| `--text-3xl` | `1.875rem` (30px) | `2.25rem` (36px) |

Weights: `--weight-regular` 400, `--weight-medium` 500, `--weight-semibold` 600.

### 3.3 Roles

Use these roles. Do not pick sizes ad hoc.

| Role | Size | Weight | Colour | Example |
| --- | --- | --- | --- | --- |
| Page title | `--text-2xl` | semibold | `--color-text` | "Open jobs" |
| Section heading | `--text-lg` | semibold | `--color-text` | "Notes" |
| Card title | `--text-base` | semibold | `--color-text` | A job title or candidate name |
| Body | `--text-base` | regular | `--color-text` | Descriptions, note text |
| Secondary | `--text-sm` | regular | `--color-text-muted` | Email, metadata |
| Table cell | `--text-sm` (14px, line height 20px) | regular | `--color-text` (`--color-text-muted` for secondary cells) | Cells in lists and tables |
| Label | `--text-sm` | medium | `--color-text` | Form labels, column headers |
| Caption | `--text-xs` | regular | `--color-text-subtle` (`--color-text-muted` on `--color-surface-muted`) | Timestamps, counts, hints |
| Badge | `--text-xs` | medium | per badge | Stage and status badges |

Sign-in page title may use `--text-3xl`. Long text blocks (descriptions, resume text, notes) are limited to about 70 characters per line and use `--text-base`.

### 3.4 Numerals

Counts, dates, timestamps and pagination text (for example "1 to 50 of 120") use tabular numerals so digits line up: `font-variant-numeric: var(--font-numeric)`, where `--font-numeric` is `tabular-nums`. Apply it to table cells that hold numbers, board column counts and pagination.

## 4. Shape, spacing, shadow and border

### 4.1 Spacing

A 4px base unit. Use only these steps for padding, margin and gap.

| Token | Value |
| --- | --- |
| `--space-0` | `0` |
| `--space-1` | `0.25rem` (4px) |
| `--space-2` | `0.5rem` (8px) |
| `--space-3` | `0.75rem` (12px) |
| `--space-4` | `1rem` (16px) |
| `--space-5` | `1.25rem` (20px) |
| `--space-6` | `1.5rem` (24px) |
| `--space-8` | `2rem` (32px) |
| `--space-10` | `2.5rem` (40px) |
| `--space-12` | `3rem` (48px) |
| `--space-16` | `4rem` (64px) |

Defaults: gap between related items `--space-2`, between form fields `--space-4`, card padding `--space-4` (`--space-6` for larger cards), gap between cards `--space-4` (cards inside a board column use `--space-2`), gap between page sections `--space-8`.

### 4.2 Radius

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | `4px` | Badges, small controls |
| `--radius-md` | `8px` | Buttons, inputs, alerts |
| `--radius-lg` | `12px` | Cards, board columns, dialogs |
| `--radius-full` | `9999px` | Pills, avatars, spinners |

### 4.3 Borders

| Token | Value |
| --- | --- |
| `--border-width` | `1px` |
| `--border-default` | `1px solid var(--color-border)` |
| `--border-input` | `1px solid var(--color-border-control)` |
| `--focus-ring-width` | `2px` |
| `--border-focus` | `var(--focus-ring-width) solid var(--color-brand)` |
| `--focus-ring-offset` | `2px` |
| `--focus-ring-offset-input` | `0px` |

Cards and inputs use borders. Shadows are used only to lift content above the page (see below), never together with a heavy border.

### 4.4 Shadows

| Token | Value | Use |
| --- | --- | --- |
| `--shadow-sm` | `0 1px 2px 0 rgb(17 24 39 / 0.06)` | Cards at rest, header |
| `--shadow-md` | `0 4px 8px -2px rgb(17 24 39 / 0.10), 0 2px 4px -2px rgb(17 24 39 / 0.06)` | Hovered cards, dragged cards, dropdowns |
| `--shadow-lg` | `0 12px 24px -6px rgb(17 24 39 / 0.16), 0 4px 8px -4px rgb(17 24 39 / 0.08)` | Dialogs and toasts |

### 4.5 Layout

| Token | Value | Use |
| --- | --- | --- |
| `--header-height` | `3.5rem` (56px) | Top bar |
| `--content-max-width` | `75rem` (1200px) | Content of every page except the board, centred |
| `--page-padding` | `--space-4` below 640px, `--space-6` from 640px, `--space-8` from 1024px | Horizontal page padding |
| `--board-column-min-width` | `13.5rem` (216px) | Minimum width of one stage column |
| `--board-gap` | `var(--space-3)` (12px) | Gap between board columns |

Breakpoints: small below 640px, medium from 640px, large from 1024px. All pages work at phone width.

**Board width.** The board is the one page that ignores `--content-max-width`. Its container spans the full viewport width minus `--page-padding` on each side, with no maximum width, while the page title row above it stays on the normal content width. Inside the container:

- There are always six columns, in stage order. Each column uses `flex: 1 1 var(--board-column-min-width)` and `min-width: var(--board-column-min-width)`, so columns share spare width equally and never shrink below 216px.
- The minimum board width is 6 x 216px + 5 x 12px = 1356px. The board fits without scrolling when the container is at least 1356px wide. At the large breakpoint (32px page padding) that is a viewport of 1420px or more.
- Below that, the container has `overflow-x: auto` and scrolls horizontally on its own. The page itself never scrolls horizontally.
- Columns are top-aligned (`align-items: flex-start`) and as tall as their cards. The page scrolls vertically.

Lists, forms and detail pages keep the 1200px limit.

### 4.6 Motion

| Token | Value |
| --- | --- |
| `--duration-fast` | `150ms` |
| `--ease-standard` | `cubic-bezier(0.2, 0, 0, 1)` |
| `--duration-spin` | `800ms` |
| `--duration-pulse` | `1500ms` |
| `--opacity-skeleton-low` | `0.5` |

Use motion only for hover, focus, feedback and the two loading animations in section 7. Respect `prefers-reduced-motion`: transitions get a 0ms duration, and the spinner and skeleton animations are switched off (`animation: none`), as the CSS in section 10 does. Loading is then shown by a static spinner arc or a static skeleton plus the "Loading" text, so nothing depends on movement.

## 5. Components

Components use only the tokens above. The shared component set is built from this section.

### 5.1 Button

| Variant | Background | Text | Border |
| --- | --- | --- | --- |
| Primary | `--color-brand` | `--color-on-brand` | none |
| Secondary | `--color-surface` | `--color-text` | `--border-input` |
| Danger | `--color-danger` | `--color-on-brand` | none |
| Ghost | transparent | `--color-brand` | none |

- Height 40px (`--space-10`), horizontal padding `--space-4`, radius `--radius-md`, `--text-sm`, weight medium.
- Hover uses `--color-brand-hover` (primary) or `--color-surface-muted` (secondary and ghost). Pressed uses `--color-brand-active`.
- **Disabled** (every variant): background `--color-surface-muted` (transparent for ghost), text `--color-text-disabled`, border `--border-default`, `cursor: not-allowed`, no hover or pressed styles, set with the `disabled` attribute. No opacity is used.
- **Loading:** the button keeps its normal variant colours, not the disabled look. A spinner (`--spinner-size`, in the button's text colour) precedes the label, the label stays visible so the width does not jump, and the button has `aria-busy="true"`, `pointer-events: none` and `cursor: progress`, so repeat clicks are ignored.
- One primary button per view area.

### 5.2 Form fields

- Label above the field (`Label` role), 4px gap (`--space-1`).
- Input: height 40px, `--color-surface` background, `--border-input`, radius `--radius-md`, padding `--space-3`, `--text-base`. Placeholder uses `--color-text-subtle`.
- Focus: the 1px border stays and its colour becomes `--color-brand`, and an outline `--border-focus` is added with `outline-offset: var(--focus-ring-offset-input)`. An outline takes no space, so nothing moves.
- Invalid: border `--color-danger`, and an error message below in `--text-sm` and `--color-danger`. Never show an error with colour alone.
- Disabled: `--color-surface-muted` background, `--color-text-disabled` text and `--border-default` border.
- Textarea uses the same rules, with a minimum height of 96px.

### 5.3 Card

- Background `--color-surface`, `--border-default`, radius `--radius-lg`, shadow `--shadow-sm`, padding `--space-4`.
- A clickable card gains `--shadow-md` and `--color-border-strong` on hover, and a visible focus outline.

### 5.4 Badge

- Height 24px, horizontal padding `--space-2`, radius `--radius-sm` for status, `--radius-full` for stage, `Badge` role text.
- A **stage badge** uses `--stage-<stage>-bg` and `--stage-<stage>-fg`. It shows the stage glyph at `--stage-glyph-size` (12px), a `--space-1` gap, then the stage name, capitalised.
- A **job status badge** follows section 2.5.

### 5.5 Navigation and layout

- Header: height `--header-height`, `--color-surface` background, bottom `--border-default`, `--shadow-sm`. Left: app name, then two links, **Jobs** and **Candidates**. Right: sign-out. There is no top-level Board link.
- Active link: `--color-brand` text on `--color-brand-subtle`, with `aria-current="page"`. Jobs stays active on a job and on that job's board.
- Page content is centred, up to `--content-max-width`, with `--page-padding` on the sides. A page starts with its title (Page title role) and an optional one-line description in Secondary.

### 5.6 Lists and tables

- Rows on `--color-surface`, divided by `--border-default`, row padding `--space-3` by `--space-4`.
- Cell text uses the Table cell role. Column headers use the Label role in `--color-text-muted`.
- A selected or hovered row uses `--color-brand-subtle` or `--color-surface-muted`.
- Pagination controls sit below the list, aligned right, using Secondary buttons.

### 5.7 Board

- The board is the applications view of one job. It is opened from that job (a link on the job's row or detail page), and its page title is the job's title, with a link back to Jobs.
- Six columns in stage order. Width, gap and scrolling follow "Board width" in section 4.5. Each column has `--color-surface-muted` background, radius `--radius-lg` and a 3px top border in `--stage-<stage>-accent`. Cards in a column are separated by `--space-2`.
- Column header: stage glyph and stage name (Label role), count (Caption, `--color-text-muted`, tabular numerals), padding `--space-3`.
- Application card follows the Card rules at `--space-3` padding: candidate name (Card title), candidate email (Secondary), stage badge, and the stage select below.
- A column that is empty shows a short message in Caption.

**Stage select.** Every application card, and the application detail page, has a native `<select>` for moving the application. This is the primary way to change a stage, so it works with keyboard and touch. Drag and drop may be added as an extra, but it must never be the only way.

- Label: visible text "Move to" above the select (Caption role), or at minimum `aria-label="Move <candidate name> to stage"`.
- Style: the input rules in 5.2 at `--text-sm`, height 40px, full width of the card.
- Options: the six stages in order, capitalised, with the current stage selected.
- Behaviour: choosing an option sends the change immediately. While the request runs the select is disabled and a `--spinner-size` spinner shows beside it. On success the card moves to the new column. On failure the select returns to the previous stage and an error toast appears.

### 5.8 Alerts and toasts

- Alert: radius `--radius-md`, padding `--space-3`, background `--color-<semantic>-subtle`, border `--border-width` solid `--color-<semantic>` (the strong colour). `<semantic>` is success, warning, danger or info.
- Every alert shows both an **icon** and a **text label**. Layout, left to right: the icon at `--icon-size-md` in the strong colour, the label word ("Success", "Warning", "Error", "Info") in the Label role in the strong colour, then the message in `--text-sm` and `--color-text`. An alert with only an icon or only colour is invalid.
- Alert icons are inline SVG with `stroke="currentColor"` and differ by shape: success is a circle with a check mark, warning is a triangle with an exclamation mark, danger (error) is a circle with a cross, info is a circle with the letter i.
- Toast: an alert with `--shadow-lg`, bottom right, auto-dismiss after 5 seconds, error toasts stay until dismissed. It has the same icon and label.

## 6. Iconography

Stage glyphs (section 2.4) and alert icons (section 5.8) are required. Other icons are optional. All icons are inline SVG in `currentColor`, at `--icon-size-sm` (16px) or `--icon-size-md` (20px), except stage glyphs, which use `--stage-glyph-size` (12px). The text label always stays visible next to the icon. An icon-only button needs an `aria-label`.

## 7. States

Every page that loads data from the API handles loading, empty, error and content, using the shared components, never ad hoc markup. Disabled and focus apply to every control.

| State | What the user sees |
| --- | --- |
| **Loading** | Skeletons for lists, cards and the board, a spinner for small areas and buttons. Never a blank page. **Skeleton:** blocks in `--color-surface-muted` with `--radius-md`, in the shape of the content. The animation is a pulse: opacity goes from 1 to `--opacity-skeleton-low` and back, `--duration-pulse` per cycle, `ease-in-out`, infinite. **Spinner:** a circle `--spinner-size` (16px) wide, or `--spinner-size-lg` (24px) when it fills a whole region, with a `--spinner-stroke` (2px) ring in `--color-border` and a quarter arc in `--color-brand`, rotating once per `--duration-spin`, `linear`, infinite. Use it with the text "Loading" (visible, or visually hidden with `role="status"`). With reduced motion both animations are off (section 4.6). |
| **Empty** | A centred message in Secondary with a short title (Section heading role), one sentence saying what is missing and, where it makes sense, what to do next. Example: "No open jobs. Jobs your company opens will appear here." |
| **Error** | A danger alert (icon, "Error" label and message, section 5.8) with the API's `error.message` or a plain fallback, and a **Retry** button. A 401 sends the user to sign in instead. Never show a raw stack trace or an empty page. |
| **Disabled** | The control stays visible but inert: `--color-surface-muted` background (transparent for ghost buttons), `--color-text-disabled` text, `--border-default` border, `cursor: not-allowed`, no hover or pressed styles, and the `disabled` attribute so clicks and keyboard skip it. No opacity is used. A button that is busy is not "disabled": it uses the loading style in 5.1. Explain why a control is disabled in nearby text when it is not obvious. |
| **Focus** | Every interactive element shows `outline: var(--border-focus)` (2px solid `--color-brand`) with `outline-offset: var(--focus-ring-offset)` (2px) on `:focus-visible`, never removed and never clipped by `overflow`. Inputs, selects and textareas keep their 1px border (its colour becomes `--color-brand`) and use `outline-offset: var(--focus-ring-offset-input)` (0px), so nothing moves. The ring is 6.0:1 against the page background and 5.7:1 against `--color-surface-muted`. On a brand-coloured button the 2px offset leaves a gap so the ring stays visible. |
| **Content** | The data, following the sections above. |

Other feedback:
- A button that triggers a request shows its loading state and ignores repeat clicks.
- A successful change (a note added, a stage moved) is visible immediately in the list, with a toast or inline confirmation if the change is otherwise not obvious.
- A failed change restores the previous state and shows an error.

## 8. Accessibility checklist

- Text and interactive elements meet AA contrast using the tokens above.
- Every interactive element is reachable by keyboard and shows the focus outline from section 7 on `:focus-visible`. Never remove an outline without replacing it.
- Form controls have labels. Error messages are tied to their fields.
- Stage is shown as glyph plus text, and job status and alerts as text (alerts also with an icon), never by colour alone.
- Click targets are at least 40px high on touch screens.
- Pages have a single H1 (the page title) and a logical heading order.

## 9. Rules for using the system

1. Use tokens only. No hex values, pixel sizes or shadows in pages or components. If a value you need is missing, open a PR that adds it here and to the global stylesheet first.
2. Use the shared components (button, input, stage select, card, badge, alerts, empty, error and loading states) instead of re-implementing them in a page.
3. Do not add a new colour for a one-off purpose. Pick a semantic or neutral token.
4. Keep spacing on the 4px scale and radii from section 4.2.
5. The global stylesheet and this file change together, in the same PR, owned by the Team Lead 2.

## 10. CSS tokens

The global stylesheet defines these custom properties on `:root`. This is the exact mapping of the tables above and is the starting point for the frontend foundation. The shared loading components are named `.spinner` and `.skeleton`.

```css
:root {
  color-scheme: light;

  /* Brand */
  --color-brand: #4f46e5;
  --color-brand-hover: #4338ca;
  --color-brand-active: #3730a3;
  --color-brand-subtle: #eef2ff;
  --color-on-brand: #ffffff;

  /* Neutrals */
  --color-bg: #f9fafb;
  --color-surface: #ffffff;
  --color-surface-muted: #f3f4f6;
  --color-border: #e5e7eb;
  --color-border-strong: #d1d5db;
  --color-border-control: #838b98;
  --color-text: #111827;
  --color-text-muted: #4b5563;
  --color-text-subtle: #6b7280;
  --color-text-disabled: #9ca3af;

  /* Neutral scale */
  --color-neutral-50: #f9fafb;
  --color-neutral-100: #f3f4f6;
  --color-neutral-200: #e5e7eb;
  --color-neutral-300: #d1d5db;
  --color-neutral-400: #9ca3af;
  --color-neutral-500: #6b7280;
  --color-neutral-600: #4b5563;
  --color-neutral-700: #374151;
  --color-neutral-800: #1f2937;
  --color-neutral-900: #111827;

  /* Semantic */
  --color-success: #047857;
  --color-success-subtle: #ecfdf5;
  --color-warning: #b45309;
  --color-warning-subtle: #fffbeb;
  --color-danger: #b91c1c;
  --color-danger-subtle: #fef2f2;
  --color-info: #1d4ed8;
  --color-info-subtle: #eff6ff;

  /* Application stages */
  --stage-applied-bg: #e5e7eb;
  --stage-applied-fg: #374151;
  --stage-applied-accent: #6b7280;
  --stage-screening-bg: #cffafe;
  --stage-screening-fg: #155e75;
  --stage-screening-accent: #0891b2;
  --stage-interview-bg: #ede9fe;
  --stage-interview-fg: #5b21b6;
  --stage-interview-accent: #8b5cf6;
  --stage-offer-bg: #fef3c7;
  --stage-offer-fg: #92400e;
  --stage-offer-accent: #f59e0b;
  --stage-hired-bg: #d1fae5;
  --stage-hired-fg: #065f46;
  --stage-hired-accent: #10b981;
  --stage-rejected-bg: #fee2e2;
  --stage-rejected-fg: #991b1b;
  --stage-rejected-accent: #ef4444;

  /* Typography */
  --font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --text-xs: 0.75rem;
  --text-xs-lh: 1rem;
  --text-sm: 0.875rem;
  --text-sm-lh: 1.25rem;
  --text-base: 1rem;
  --text-base-lh: 1.5rem;
  --text-lg: 1.125rem;
  --text-lg-lh: 1.75rem;
  --text-xl: 1.25rem;
  --text-xl-lh: 1.75rem;
  --text-2xl: 1.5rem;
  --text-2xl-lh: 2rem;
  --text-3xl: 1.875rem;
  --text-3xl-lh: 2.25rem;
  --font-numeric: tabular-nums;
  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;

  /* Spacing */
  --space-0: 0;
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-5: 1.25rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-10: 2.5rem;
  --space-12: 3rem;
  --space-16: 4rem;

  /* Radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-full: 9999px;

  /* Border */
  --border-width: 1px;
  --border-default: 1px solid var(--color-border);
  --border-input: 1px solid var(--color-border-control);
  --focus-ring-width: 2px;
  --border-focus: var(--focus-ring-width) solid var(--color-brand);
  --focus-ring-offset: 2px;
  --focus-ring-offset-input: 0px;

  /* Shadow */
  --shadow-sm: 0 1px 2px 0 rgb(17 24 39 / 0.06);
  --shadow-md: 0 4px 8px -2px rgb(17 24 39 / 0.1), 0 2px 4px -2px rgb(17 24 39 / 0.06);
  --shadow-lg: 0 12px 24px -6px rgb(17 24 39 / 0.16), 0 4px 8px -4px rgb(17 24 39 / 0.08);

  /* Layout */
  --header-height: 3.5rem;
  --content-max-width: 75rem;
  --page-padding: var(--space-4);
  --board-column-min-width: 13.5rem;
  --board-gap: var(--space-3);

  /* Icons and loading indicators */
  --icon-size-sm: 1rem;
  --icon-size-md: 1.25rem;
  --stage-glyph-size: 0.75rem;
  --spinner-size: 1rem;
  --spinner-size-lg: 1.5rem;
  --spinner-stroke: 2px;

  /* Motion */
  --duration-fast: 150ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --duration-spin: 800ms;
  --duration-pulse: 1500ms;
  --opacity-skeleton-low: 0.5;
}

@media (min-width: 640px) {
  :root {
    --page-padding: var(--space-6);
  }
}

@media (min-width: 1024px) {
  :root {
    --page-padding: var(--space-8);
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --duration-fast: 0ms;
    --duration-spin: 0ms;
    --duration-pulse: 0ms;
  }

  .spinner,
  .skeleton {
    animation: none;
  }
}
```
