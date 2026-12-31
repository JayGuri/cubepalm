# Project audit

Audit of `main` at `88df727`, carried out on 1 January 2027 by reading the source, running every check, and driving the app in a browser. Findings marked **reproduced** were seen happening in the running app, not inferred from the code.

## Summary

CubePalm is a static web app: a Rubik's Cube and a Mirror Cube turned by webcam hand signs, mouse, keyboard or buttons, with its own solver and an eight-lesson Academy. It is in good shape. The architecture is sound, the solver and hand-reading code are tested and measured, and the interface has an identity of its own. It does not need rebuilding. It needs its defects fixed, a few gaps in the product closed, its dependencies brought up to date, and its delivery hardened.

## Baseline

| Check | Result |
|---|---|
| Type check, lint | Clean |
| Unit tests | 312 of 312 pass |
| Browser tests | 71 of 71 pass (8.4 minutes, one worker) |
| Production build | Succeeds; 1.9 MB precached, home page needs none of the 3D code |
| `npm audit` | **15 advisories: 2 critical, 3 high, 9 moderate, 1 low** |

The first browser run failed every test in under 15 ms. The cause was the machine, not the code: the Chromium build that the pinned Playwright needs was not installed.

## Not applicable

Several things a general audit looks for do not exist here, on purpose. There is no backend, API, database, account, authentication, session, file upload or secret. The only machine learning is Google's pretrained hand-landmark model, which runs on the device; there is no language model, prompt or inference cost. Adding any of these would contradict the product's central promise, that nothing leaves the device, so none is proposed.

## Findings

### High

| # | Finding | Evidence |
|---|---|---|
| H1 | Known vulnerabilities in the toolchain, including remote code execution against an exposed Vite development server. They affect developers, not visitors: the deployed site is static files. | `npm audit` |
| H2 | Refreshing the page loses the solve in progress. A new deployment also reloads open tabs by itself, so a release can wipe out somebody's half-finished cube. | **Reproduced** |
| H3 | One camera frame that cannot be copied stops hand tracking for good, until the player switches modes. | `useHandGestures.ts`: any rejected `detect` drops the tracker |

### Medium

| # | Finding | Evidence |
|---|---|---|
| M1 | Holding a letter key turns the layer over and over: one press and five auto-repeats made six moves. | **Reproduced** |
| M2 | The M, E and S slices cannot be turned from the keyboard, though the README says every layer turn is available. | **Reproduced** |
| M3 | Ctrl+Z does nothing. There is no keyboard undo at all. | **Reproduced** |
| M4 | `/play/constructor` crashes with "createInitialState is not a function" instead of showing the not-found page. The puzzle lookup accepts names inherited from `Object.prototype`. | **Reproduced** |
| M5 | Unplugging the camera, or another app taking it, freezes the picture with no message. | No listener for the track's `ended` event |
| M6 | The site is served without security headers: no Content-Security-Policy, no framing protection, no Permissions-Policy, on a site that asks for the camera. | `vercel.json` |
| M7 | Solves are logged but barely shown. A player sees one best time, and no history, averages or progress. | `Stats.tsx` |
| M8 | The 3D cube has no accessible name; a screen reader finds an unlabelled canvas. | `PuzzleCanvas.tsx` |

### Low

| # | Finding |
|---|---|
| L1 | On Settings, Stats and Learn the header is wider than the page's column and sticks out on the right (by 117 px on Settings at 1366 px). |
| L2 | On the 3D cube, red reads as maroon and orange as brown on the shaded side. |
| L3 | The Mirror Cube page describes itself to search engines as silver. It has been blue since October. |
| L4 | A scramble can be copied as text but not sent as a link. |
| L5 | `FreePlay.tsx` is 953 lines holding six concerns: input, playback, the guide, lessons, the usage log and layout. |
| L6 | The production bundle is never tested; every browser test drives the development server. |
| L7 | CI runs on Node 20, which is past its end of life. |

### Found later, while fixing the above

| # | Finding |
|---|---|
| N1 | The fonts were not in the offline cache; without a network the site fell back to a system font. |
| N2 | Undo pressed while a turn was still queued took back the turn before it. |
| N3 | A request for a script that no longer exists was answered with the home page, marked to be cached for a year. |
| N4 | On Windows, building while the dev server ran deleted a hand-tracking file from under it. |
| N5 | The stats page named a winner between two input methods that measured the same. |

All of the findings above are fixed. [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md) lists the work and [CHANGELOG.md](CHANGELOG.md) the result; the tables here describe the project as it was found.

## Decisions by area

| Decision | What |
|---|---|
| **Keep** | The two-phase solver and its proofs, sign recognition and its study, the puzzle interface, the move queue, workers with main-thread fallbacks, draw-on-demand rendering, the visual identity |
| **Refactor** | `FreePlay.tsx`, by moving separable concerns into hooks beside the existing ones |
| **Rewrite** | Nothing |
| **Remove** | Nothing. No dead dependency or abandoned module was found |
| **Add** | Resumable attempts, a solve history with averages, scramble links, security headers, a test of the production build |

## Still unknown

Hand reading has never been measured on real people, only on a model hand. This audit could not change that: it needs a person and a webcam. [STUDY.md](STUDY.md) describes the experiment.
