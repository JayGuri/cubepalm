# Changelog

Written for people who use or work on CubePalm. The commit history has the detail.

## January 2027, second round

**New**

- On a phone held sideways the cube takes the full height, with the controls beside it. It used to get a strip 100 to 200 pixels tall.
- Hands shows how much of its download has arrived, with a small cube that is solved when it is done.
- A privacy page, and a way to report security problems privately.
- Each page has its own title and picture when its link is shared.

**Fixed**

- On a slow connection, Hands gave up after 45 seconds and started its download again. It now waits for as long as the files keep arriving.
- In browsers that cannot draw in the background, Hands downloaded its 11 MB twice. It now downloads once.
- The guide and the solution player no longer cover the cube on a small screen.
- Tips on a tablet no longer cover the cube, or explain keys it does not have.
- A solve is no longer missing from Stats if you leave the page the moment you finish it, or play in two tabs.
- A page that fails to download in Safari now offers to load it again.
- A lesson's header no longer runs into the controls on a phone held sideways.
- A link can no longer put its own words on the page, and damaged saved data can no longer break the stats page for good.
- A wrong address answers 404. It used to answer as if it were a page.

**Under the hood**

- The game is now tested in Safari's engine and Firefox as well as Chromium, and attacked with hostile links, damaged storage and random mashing.
- Build steps are pinned to exact commits. Dependabot, CodeQL, a search for committed secrets and size limits run on their own.

## January 2027

**New**

- Your solve survives a refresh, a crash or a new release. The clock waits while the page is closed.
- Your solves: best, averages of 5 and 12, a chart and the latest ten, on the stats page.
- Send a scramble as a link, from the scramble dialog.
- Keyboard: M, E and S turn the middle layers; Backspace or Ctrl+Z (Cmd+Z) undoes a turn.
- The cube is described face by face, in words, for screen readers.

**Fixed**

- Holding a key no longer turns a layer over and over.
- Undo pressed while a turn is still waiting takes back that turn, not the one before it.
- A few bad camera frames no longer stop hand tracking. If the camera is unplugged or taken by another app, the page says so and offers Try again.
- An address like `/play/constructor` shows the not-found page instead of crashing.
- Offline, the site keeps its own fonts.
- On the stats page, two input methods that measure the same are no longer called a win for one of them.
- Red looks red and orange looks orange on every side of the 3×3.
- The header sits in the same place on every page.
- The Mirror Cube page no longer describes itself as silver.

**Under the hood**

- All 15 known vulnerabilities in the dependencies are cleared, and CI fails on a new serious one.
- Strict security headers, and browser tests of the production build under them, offline included.
- A missing script or style answers 404. It used to answer with the home page, cached for a year.
- Building while the dev server runs no longer breaks hand tracking on Windows.
- `FreePlay.tsx` is split further: hand signs, solution playback, the teaching guide and usage logging are hooks of their own.
- CI runs on Node 22.

## October 2026

The first public version: the 3×3 and the Mirror Cube, hand signs, the solver, the guided solve, the eight-lesson Academy, the How it works page, the research and its report, and the MIT licence.
