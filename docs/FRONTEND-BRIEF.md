# Frontend brief

You build the frontend for the hiring app. By the end, a recruiter can do their daily work in a browser, with no curl or Postman.

Read `docs/PROJECT-BRIEF.md` again before you start. Its working rules apply here too.

## Part 1: What you build

No machine grades this. A person marks it by hand. It is worth 12.5% of the course, is marked out of 25, and is not part of any milestone's mark.

Start the frontend as soon as your team finishes Milestone 2. You do not have to wait for Milestone 2 to close on 5 Nov. The frontend is due **Thu 20 Nov, 23:59 IST**. By then, the `## Demo` section from Task 4, with the app link and every Loom video link, must be merged into `main`.

The repo has no frontend: no page, no component and no route for one. Build it against the API listed under "HTTP surface" in `docs/ARCHITECTURE.md`. You choose the structure, for example server-rendered pages or a single-page app, and one route or twelve. We grade the app, not your file layout.

A recruiter can:

1. Sign in.
2. See the jobs their company has open.
3. See and search their company's candidates.
4. See the applications for a job grouped by stage: applied, screening, interview, offer, hired and rejected.
5. Move an application to a different stage.
6. Open one application, read its notes and add a new note.

That is the minimum. Two teams can build all six flows and still differ a lot in how good the app is to use, which is why a person grades it.

The public apply flow is optional. `POST /public/apply` already exists, and a page for it gives you a second kind of user to demonstrate. It earns nothing on its own if the six flows above are weak.

### Task 1: design system

Write `docs/DESIGN-SYSTEM.md` before you build any page. It covers at least:

- colours
- typography
- shape, spacing, shadow and border

You can add more. Every page uses what the file defines.

### Task 2: flows 1 to 3

Build sign in, the open jobs, and the candidate search.

### Task 3: flows 4 to 6

Build the applications grouped by stage, moving an application to another stage, and the notes.

### Task 4: demo

Deploy the app. Then add a `## Demo` section to `README.md`, directly under `## Team`:

```
## Demo
- App: https://<production url>
- Team pitch (3 min max): <Loom link>
- <member_1_name> (90 s max): <Loom link>
- <member_2_name> (90 s max): <Loom link>
- <member_3_name> (90 s max): <Loom link>
- <member_4_name> (90 s max): <Loom link>   (if team of 4)
```

Every member records their own video and adds their own line.

The team pitch sells the app to a recruiting client. Walk through a recruiter's day using the six flows. The app must stay live at the production URL until at least 30 Nov.

### What we're not asking for yet

This brief grades no API work and no automated tests. If a flow needs an endpoint the API lacks, add it in its own pull request like any other change.

## Part 2: How it's marked

| Marks | Part | What earns it |
| --- | --- | --- |
| 10 | Team pitch (3 min max) and the app | It pitches the app to a recruiting client through a recruiter's day. All six flows work on the production URL when the instructor tries them, with live data, empty, loading and error states, and a consistent layout. |
| 5 | Design system | `docs/DESIGN-SYSTEM.md` covers at least colours, typography, and shape/spacing/shadow/border, and the app visibly follows it |
| 10 | Your own video (90 s max) | You show code you wrote and explain one choice you made and what you traded away |

Nobody watches anything past a video's time limit. The 25 marks scale to 12.5% of the course.
