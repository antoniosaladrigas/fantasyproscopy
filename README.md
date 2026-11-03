# FantasyPros Copy

Reconstruction of FantasyPros, excluding DFS and betting. **In progress; not a complete or production-ready copy.**

## Run

Requires Node.js 22 or newer; no package installation is needed.

```sh
node server.mjs
```

Open http://127.0.0.1:4173. The current source implements an initial public hero, My Playbook dashboard, Start/Sit layout, and Waiver Central layout. Other linked routes are still pending. The server serves the application shell for PHP-style paths.

## Evidence and limits

Discovery uses the requested [REA skill](https://github.com/morluto/rea/blob/main/.agents/skills/reverse-engineer-anything/SKILL.md). REA 6.8.0 captured the public homepage; authenticated browser observations established the premium navigation and initial layouts. See [reconstruction plan](docs/reconstruction-plan.md).

The MVP trial is now active. The receipt shows $0 paid and renewal November 6, 2026. A previously connected league supplies populated source views. Waiver Plan remains HOF-gated. Coach opens with 10 free messages; responses have not been observed.

Current application data is a fixed development fixture. Personal team names and account identifiers are omitted. Values are not live projections or advice. There is no league sync, authentication, payment, AI integration, lineup submission, or trade submission backend. Chart paths and component geometry are preliminary approximations, not verified pixel matches. The homepage feed, full player/news/research/rankings/draft routes, remaining premium tools, real expert selection, lineup editing, HOF interiors, and responsive fidelity remain incomplete. Do not treat navigation presence as implementation coverage.

No source-account cookies, credentials, payment details, or raw authenticated captures belong in this repository.
