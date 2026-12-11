# TalentTrack design

TalentTrack is the web app in `services/web`. It is an applicant tracking tool for recruiting teams: one pipeline, jobs, candidates, interviews and notes in one place. The look is **bold and friendly**: big clear type, confident colour blocks, rounded shapes, and calm neutral surfaces around them.

This file describes the design as it is built. The single source of truth for every value is `services/web/app/globals.css`. If this file and the stylesheet disagree, the stylesheet wins, and this file should be fixed.

## 1. Principles

1. **Work stays in place.** A job, candidate or application opens beside the list (split view) or in a drawer over the board, so the recruiter never loses their place.
2. **The keyboard is a first-class input.** Everything reachable by mouse is reachable by keyboard: a command palette, go-to and new shortcuts, and a stage shortcut on an open application.
3. **Colour carries identity, not meaning alone.** Stages and statuses always show a word next to the colour. Colour blocks are decoration and grouping.
4. **Dark text on colour.** Text on one of the seven colour blocks is always near-black (`--block-ink`). Text never sits on any other coloured background.
5. **Every state is designed.** Loading, empty, error, disabled and busy states exist for every list and form.
6. **Both themes are first class.** Light and dark are designed together, and both meet WCAG AA contrast for text.

## 2. Theming

- Two themes: light (default tokens on `:root`) and dark (`:root[data-theme="dark"]`).
- The theme is chosen by, in order: the saved choice in `localStorage` (`tt-theme`), then the system setting `prefers-color-scheme`.
- A small inline script in `app/layout.tsx` sets `data-theme` before first paint, so the page never flashes the wrong theme.
- `lib/theme.ts` holds `currentTheme()` and `toggleTheme()`. The toggle (`components/ThemeToggle.tsx`) saves the choice and tells any other toggle on the page through a `tt-theme` event. If storage is blocked, the choice lasts for the current page only.
- `color-scheme` is set per theme, so native controls, scrollbars and form fields match.

## 3. Colour

Components use tokens only. No page or component writes a raw colour.

### Neutrals (light / dark)

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#fbfbfa` | `#161616` | Page background |
| `--surface` | `#ffffff` | `#202020` | Cards, panels, inputs |
| `--sidebar` | `#f4f3ef` | `#1b1b1b` | Sidebar |
| `--sunken` | `#efeee9` | `#262626` | Wells, inset areas, board columns |
| `--ink` | `#191919` | `#efefed` | Primary text |
| `--ink-2` | `#55554f` | `#bdbdb7` | Secondary text |
| `--ink-3` | `#6b6b64` | `#9a9a93` | Tertiary text, hints |
| `--line` | `#e7e5df` | `#303030` | Dividers, card borders |
| `--line-strong` | `#d3d0c7` | `#444440` | Stronger borders |
| `--control-border` | `#8e8c84` | `#7b7b74` | Borders of inputs and controls |

### Brand and feedback

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--brand` | `#1558f0` | `#7ba5ff` | Primary buttons, links, focus accent |
| `--brand-hover` | `#0f47c7` | `#9bbcff` | Hover on brand |
| `--brand-on` | `#ffffff` | `#08142e` | Text on a brand fill |
| `--brand-soft` | `#e6eeff` | `#1d2c52` | Soft brand backgrounds |
| `--danger` / `--danger-soft` | `#c0261d` / `#fdeceb` | `#ff9d95` / `#3a1d1b` | Errors, destructive actions |
| `--ok` / `--ok-soft` | `#0b7a4b` / `#e3f6ec` | `#6fd8a4` / `#143124` | Success, open jobs |
| `--warn` / `--warn-soft` | `#8f5600` / `#fff2d6` | `#eab85a` / `#33280f` | Warnings |

### Colour blocks

Seven fills, the same in both themes, always paired with `--block-ink` (`#191919`) text.

`--b-sky #bfdcff` · `--b-yellow #ffd84d` · `--b-lilac #d6c8ff` · `--b-peach #ffc59a` · `--b-mint #9ee9c8` · `--b-pink #ffb8c2` · `--b-cream #fff1c9`

Text selection uses yellow with near-black text.

### Stage colours

Each pipeline stage has a block fill (`--st-<stage>`) and a stronger dot colour (`--st-<stage>-dot`).

| Stage | Fill | Dot | Meaning |
| --- | --- | --- | --- |
| Applied | sky | `#3b8ef0` | New applications waiting for a first look |
| Screening | yellow | `#e0a800` | Being reviewed by a recruiter |
| Interview | lilac | `#8b6cf0` | Interviews booked or under way |
| Offer | peach | `#ec8420` | An offer is out |
| Hired | mint | `#1fb57a` | Accepted and on the team |
| Rejected | pink | `#ee5870` | Closed out |

The stage names, labels and descriptions live in `lib/stages.ts`. A stage is always written out next to its colour.

## 4. Typography

| Role | Font | Weights | Notes |
| --- | --- | --- | --- |
| Display (headings, numbers, brand) | Bricolage Grotesque | 600, 700, 800 | Tight tracking (`-0.02em`), line height 1.15 |
| Body and UI | DM Sans | 400, 500, 600, 700 | 15px base, line height 1.55 |

- Both come from `next/font/google` in `app/layout.tsx`, exposed as `--font-bricolage` and `--font-dmsans`, with `display: swap` and system fallbacks.
- **Page title:** 40px display, 32px on small screens. Section headings are in the 17–26px range. Body is 15px, and secondary and meta text is 12.5–14.5px.
- Tabular numerals (`.tnum`) for counts and dates, so columns line up.
- Long text blocks (notes, descriptions, resumes) keep a readable line length.
- Keyboard keys use the `.kbd` style: a small keycap with a thicker bottom border.

## 5. Shape, depth and motion

**Radii:** `--r-sm 10px`, `--r 14px`, `--r-lg 20px`, `--r-xl 28px`. Buttons and pills are fully rounded (999px).

**Shadows:** three steps (`--shadow-sm`, `--shadow`, `--shadow-lg`), softer in light and deeper in dark. Cards use the small shadow, menus and popovers the middle one, and dialogs and the drawer the large one.

**Motion:** one easing curve, `--ease: cubic-bezier(0.2, 0.8, 0.2, 1)`. Motion is used for hover, focus, opening panels and the spinner only.
With `prefers-reduced-motion: reduce`, durations drop to near zero, animations run once, and the spinner stops and shows a static arc, so nothing depends on movement.

## 6. Layout

- **App shell:** a fixed sidebar (`--sidebar-w: 236px`) and a top bar (`--topbar-h: 64px`). The sidebar holds the logo, the Workspace links (Pipeline, Jobs, Candidates), the Public links (Careers page), the shortcuts button and the signed-in user with sign out. The top bar holds the search and command-palette trigger (with `Ctrl K`) and the **New** menu.
- **Split view** (Jobs, Candidates): the list on the left (320–440px) and the selected item's panel on the right. With nothing selected, the right side shows an empty state that says what to do.
- **Drawer** (Pipeline): an application opens in a drawer over the board, up to 580px wide.
- **Board:** one column per stage, scrolling sideways, each column at least 244px wide.
- **Breakpoints:**
  - 1180px and below: the split view becomes one column, and the selected item's panel opens as a sheet over the list (inset 12px, large radius, slides in).
  - 900px and below: the sidebar is hidden and a bottom tab bar (labelled "Primary") replaces it. The logo moves into the top bar, and the "New" label hides.
  - 560px and below: the home onboarding steps stack.
- Touch devices (`hover: none`) always show the move-stage control on application cards, since it can't rely on hover.

## 7. Components

All of these are styled in `globals.css`, with their React in `components/`.

| Component | Where | Notes |
| --- | --- | --- |
| Button (`.btn`) | `ui.tsx` | 42px high, 18px side padding, fully rounded, bold. Variants in code: primary (brand), `secondary`, `ghost`, `danger`. Sizes: `md` and `sm`. An optional leading icon. The stylesheet also has `.soft` and `.icon` (icon-only) styles. An icon-only button needs an `aria-label`. |
| Busy button | `ui.tsx` | `loading` sets `aria-busy="true"` and shows a spinner before the label. The stylesheet gives it a progress cursor and turns off pointer clicks, and it does not use the disabled look. A disabled button uses the sunken background and muted text. |
| Fields | `ui.tsx` | Visible label above, border from `--control-border`, and an error message in words under the field. |
| Pills | `ui.tsx` | Status (open, closed, neutral), tag, and stage pills with a coloured dot and the stage name. |
| Avatars | `ui.tsx` | Round initials on a colour block, picked by name so the same person always gets the same colour. |
| Cards and panels | `ui.tsx` | `--surface`, `--line` border, `--r-lg` radius, small shadow. |
| Board | `Board.tsx` | Six columns with a count each and a card per application. Each card has a stage control. |
| Job panel | `JobPanel.tsx` | Description, its pipeline and the interview slots. |
| Candidate panel | `CandidatePanel.tsx` | Contact details, resume, applications and notes. |
| Application panel | `ApplicationPanel.tsx` | Candidate, job, stage control, interviews and notes with an add-note form. |
| Command palette | `CommandPalette.tsx` | Search across jobs and candidates plus commands. Arrow keys move, Enter runs, Esc closes. A footer lists the keys. |
| Modals | `Modals.tsx` | Post a job, add a candidate, book an interview, add a slot, shortcuts help. Focus is moved in and returned on close. |
| Toasts | `Toast.tsx` | Bottom of the screen. Success toasts close after 4 seconds. Error toasts stay until dismissed. |
| Theme toggle | `ThemeToggle.tsx` | Sun and moon, with the current theme in its label. |
| Icons | `Icon.tsx` | Inline SVG using `currentColor`, with a visible text label next to them. |

## 8. Interaction

### Keyboard shortcuts
Letter shortcuts are off while typing in a field. On a Mac, `⌘` replaces `Ctrl`.

| Action | Keys |
| --- | --- |
| Search or jump anywhere | `Ctrl K` or `/` |
| Go to Pipeline, Jobs, Candidates | `G H`, `G J`, `G C` |
| Post a job, add a candidate | `N J`, `N C` |
| Move the open application to the previous or next stage | `[` and `]` |
| Close a panel or dialog | `Esc` |
| Show the shortcut list | `?` |

A handled shortcut key is cancelled, so the letter is never typed into a field on the next screen.

### Moving an application
The primary way is a native stage control on the card and in the panel, plus `[` and `]`, so it works with keyboard and touch. While the request runs the control is busy. On failure it returns to the previous stage and an error toast appears. Dragging, if added, is an extra and never the only way.

### URL as state
The selected job, candidate or application is kept in the address (`lib/useUrlState.ts`). A link opens the same panel, and Back closes it.

### First run
A company that is just starting sees a short guided checklist on the home page: post a job, add a candidate, add an interview slot, and book an interview. It can be dismissed (remembered in `localStorage` as `tt-onboarding-dismissed`), and it goes away by itself when every step is done or the company has 10 or more applications.

## 9. States

| State | What the user sees |
| --- | --- |
| Loading | Skeleton blocks in the shape of the content, or a spinner with the word "Loading" for small areas. Never a blank page. |
| Empty | A centred friendly message with a short title, one sentence on what is missing, and the next action as a button. |
| Error | An error message with the API's own message or a plain fallback, and a Retry button. A 401 sends the user to sign in. No raw stack trace is shown. |
| Disabled | Visible but inert, with a reason nearby when it isn't obvious. |
| Busy | The button's loading style, with repeat clicks ignored. |
| Not found | Its own page for an unknown route (`app/not-found.tsx`), and a not-found state in panels for an unknown id. |

## 10. Accessibility

- Text and interactive elements meet WCAG AA (4.5:1) in both themes. The pairs in section 3 were checked.
- **Focus:** every interactive element shows a 3px ring in the brand colour (55% mix) with a 2px offset on `:focus-visible`. It is never removed.
- Form controls have labels, and errors are tied to their fields.
- Stage and status are always shown as text as well as colour.
- Icon-only buttons have an `aria-label`. Icons next to text are hidden from screen readers.
- One `h1` per page and a logical heading order. Dialogs have `role="dialog"` and `aria-modal`, keep focus inside while open, and return it to the previous element on close.
- Touch controls are generous: command-palette rows are 46px high, and other key controls are 44px (see `globals.css`).
- `.sr-only` hides text visually but keeps it for screen readers.
- Respects `prefers-reduced-motion` and `prefers-color-scheme`.

**Known gap:** `globals.css` has a `.skip-link` style, but no page renders a skip-to-content link yet. Adding one to the app shell and the public pages would complete the keyboard path.

## 11. Public pages

The public careers pages (`app/careers`) and the sign-in page use the same tokens, fonts and components, without the app shell. Sign-in is a centred card on the page background.

## 12. Files

| File | What it holds |
| --- | --- |
| `services/web/app/globals.css` | All tokens and component styles. It is organised in sections: Base, Buttons, Forms, Surfaces, Pills and avatars, App shell, Home, Board, Split view and drawer, Panel content, Command palette, Feedback, Sign in, Public careers, Responsive. |
| `services/web/app/layout.tsx` | Fonts, metadata, theme colour and the no-flash theme script |
| `services/web/components/` | The React components in section 7 |
| `services/web/lib/stages.ts` | Stage names, labels, descriptions and dot colours |
| `services/web/lib/theme.ts` | Theme reading and toggling |
| `services/web/lib/useUrlState.ts`, `useEscape.ts`, `hooks.ts` | URL state, Escape handling and shared hooks |

## 13. Rules for changing the design

1. **Use tokens only.** No raw colours, shadows or one-off radii in a component. If a value is missing, add a token to both themes in `globals.css` first.
2. **Never put text on a colour except `--block-ink` on the seven blocks.** Check any new text and background pair for 4.5:1 in light and dark.
3. **Add a dark value for every new colour token**, and test the change in both themes.
4. **Reuse the shared components** (button, fields, pills, avatar, empty, error and loading states) instead of writing new ones in a page.
5. **Keep the keyboard path.** A new action needs a way to reach it without a mouse, and goes in the command palette. Update the shortcut list in `Workspace.tsx` and in section 8 if it has a key.
6. **Design every state** (loading, empty, error, busy) before the page is done.
7. **Update this file and `globals.css` in the same change.**
