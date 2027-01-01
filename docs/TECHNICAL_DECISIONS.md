# Technical decisions

Why the project is the way it is, where the reason is not obvious from the code. How it works is in [ARCHITECTURE.md](ARCHITECTURE.md); the maths is in [MATH.md](MATH.md).

## No server

Hand tracking, solving and drawing all run in the browser, and everything remembered is in `localStorage`. A camera app that sends nothing anywhere is easy to trust, costs nothing to run, and works offline. The price: nothing follows you to another device, and clearing site data clears your history.

## An attempt is stored as its turns

A refresh used to lose the cube. What is saved now is the list of turns and how many of them are the scramble, not the state of the cube ([attempt.ts](../src/state/attempt.ts)). Undo, Reset and the solver all need that list anyway, both puzzles can replay it, and it is easy to check: a saved attempt with anything odd in it is dropped whole, because half a cube is worse than a fresh one.

The clock does not run while the page is closed. A release reloads open tabs by itself, and nobody should lose a time to that. It also means a timed solve can be paused by closing the page; with no leaderboard, the only person to fool is yourself.

## A scramble link holds the scramble

`/play/cube3?scramble=R_U-_F2` is the scramble itself, with `_` for a space and `-` for a prime, so it survives being pasted into a chat. Nothing is looked up, so the link never expires. It is used once and then removed from the address; otherwise every refresh would start the attempt again. A scramble from a link cannot set a best time, the same as one you type.

## Averages follow the cubing convention

An average of 5 or 12 drops the best and worst and takes the mean of the rest. Only solves of a random scramble made without help are counted. ([solveStats.ts](../src/state/solveStats.ts))

## One key press is one turn

Keyboards repeat a held key about thirty times a second. Repeats are ignored: turning a layer six times by leaning on a key is never what anyone meant.

## The light follows the viewer

The 3×3 is read by its colours, and a fixed lamp left red looking maroon and orange brown on the far side. A lamp now travels with the camera, a little above it. Exactly at the camera, a face seen square on reflects the lamp and washes out. The Mirror Cube keeps its fixed studio lights, because its reflections are what make it readable.

## The headers are strict, with three exceptions

`vercel.json` sends a Content-Security-Policy that allows only this site's own files. The exceptions:

- `blob:` in `connect-src`: the hand-tracking runtime is downloaded once, with its progress shown, then handed to MediaPipe as a local `blob:` address. A `blob:` address never leaves the browser.
- `'wasm-unsafe-eval'` in `script-src`: MediaPipe is WebAssembly and cannot start without it. It does not allow JavaScript `eval`.
- `'unsafe-inline'` in `style-src`: React writes style attributes for the cubes and charts.

`vite preview` sends the same headers, read from the same file, and [production.spec.ts](../tests/e2e/production.spec.ts) runs the built site under them.

## Dependencies that are held or forced

- **MediaPipe stays at 1.0.1.** A new version may read hands differently, and no automated test here can tell. Upgrade it with a webcam in front of you.
- **`glob` is overridden** inside `workbox-build`, whose own range still allows a version with a known vulnerability. Remove the override when Workbox moves on.
- **React Compiler lint rules are off.** The compiler is not used, and the rules object to the "latest value in a ref" pattern that keeps the 3D canvas from re-rendering with the clock.

## One HTML file per address

The app draws every page from one script, but LinkedIn, WhatsApp and the like read only the HTML. The build writes that HTML once per address with its own title and picture ([pages.ts](../scripts/pages.ts)). It also means the host can tell a real address from a wrong one and answer 404. A server that renders pages would do the same and more; this needs no server.

## What a link says is never repeated

An address is written by whoever shares it. The not-found page used to print it, and a broken scramble link used to quote it, so a link could make the site appear to say anything. Neither does now.

## Browser tests use one worker

The cube is drawn in software in a headless browser. Several at once starve each other and timing checks fail at random. One at a time is slower and gives the same answer every time.

## Considered and left out

- **Accounts, sync, leaderboards.** They need a server, which breaks the promise the project is built on.
- **Setting up a real cube's position.** The solver works from turns, not positions. It would be a good feature, and a large one.
- **Raising the default to Precise sign reading.** It does better on the model hand. It has not been tried on enough real ones.
