# Roadmap

What the [audit](PROJECT_AUDIT.md) led to, in the order it was worked on. An item is **done** only when a check that would fail without it passes. Reference numbers are the audit's.

| Phase | Work | Fixes | Status |
|---|---|---|---|
| 1 | Baseline: run every check on untouched code | | Done |
| 2 | Dependencies: clear the advisories within current major versions | H1, L7 | Planned |
| 3 | Defects: keyboard, puzzle lookup, camera and tracker failures, page description | H3, M1 to M5, L3 | Planned |
| 4 | Attempts that survive a refresh or a new release | H2 | Planned |
| 5 | Solve history: averages of 5 and 12, and a chart | M7 | Planned |
| 6 | Scramble links | L4 | Planned |
| 7 | Interface: header alignment, cube lighting, accessible cube | L1, L2, M8 | Planned |
| 8 | Security headers, and a browser test of the production build | M6, L6 | Planned |
| 9 | Split `FreePlay.tsx` | L5 | Planned |
| 10 | Documentation, screenshots, full regression run | | Planned |

## Needs a person

- Recording real hands to settle whether Precise sign reading should be the default ([STUDY.md](STUDY.md)).
- Trying hand control on a real webcam after this round of changes. Browser tests inject synthetic hand frames; they cannot stand in for a camera.
