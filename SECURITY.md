# Security

## Reporting a problem

Please report it privately through [GitHub's security advisories](https://github.com/JayGuri/cubepalm/security/advisories/new), not in a public issue. Say what you did, what happened, and which browser you used. I work on this alone in my spare time; I will answer as soon as I can, and credit you in the fix if you would like that.

Only the version live at https://cubepalm.vercel.app, which is the `main` branch, is supported.

## What there is to attack

CubePalm is a static site. It has no server code, database, accounts, passwords or keys, so there is nothing of that kind to steal. What matters here is:

- **The camera.** Frames are read on the device and dropped. A way to make the page record or send them is the most serious bug this project could have.
- **Links.** A scramble link carries text written by someone else. It should never run as code, or show that person's words as if the site said them.
- **Saved data.** It is read back from the browser's storage and is not trusted. Nonsense in it should be ignored, never crash a page.
- **The supply chain.** Dependencies and build steps.

## What protects it

- A Content-Security-Policy that allows only the site's own files and connections. The reasons for its three exceptions are in [TECHNICAL_DECISIONS.md](docs/TECHNICAL_DECISIONS.md).
- No framing by other sites, and the browser features the site does not use are switched off.
- Browser tests that try hostile links, tampered storage and random mashing (`tests/e2e/abuse.spec.ts`).
- On every push: an audit for known vulnerabilities, a search for committed secrets, and CodeQL. Build steps are pinned to exact commits, and Dependabot is set to propose security fixes only.

Best times live in the player's own browser and can be edited there. With no leaderboard to cheat, that is not treated as a security problem.
