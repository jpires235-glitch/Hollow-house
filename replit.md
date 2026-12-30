# Hollow House

A cozy pixel-art survival and community game. See `artifacts/hollow-house/README.md` for the checklist and controls.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/hollow-house/` — Hollow House game artifact, setup, controls, and feature checklist.
- `artifacts/hollow-house/src/core/` — game state and shared simulation contracts.
- `artifacts/hollow-house/src/simulation/` and `src/ai/` — gameplay managers, survivor decisions, and pathfinding.
- `artifacts/hollow-house/src/scenes/` and `src/render/` — Phaser scenes and visual assets.
- `artifacts/hollow-house/src/data/` — authored game content and tuning values.
- `artifacts/hollow-house/src/tests/` — Vitest coverage for game systems and interactions.
- `ROADMAP.md` and `PLAYER_RESEARCH.md` — current priorities and sourced player-motivation findings.
- `research/` — research reports, source registry, saved evidence, and working notes.

## Architecture decisions

- Hollow House is client-only: simulation is pure TypeScript (no Phaser imports), saves use localStorage.
- Extend the existing managers, events, task system, and save/load path; do not create competing systems or replace working architecture.
- Keep rendering separate from simulation, preserve save compatibility where practical, and add migrations carefully when save data changes.

## Product

Hollow House is a cozy supernatural survival, exploration, and homestead-building game. The player and a small survivor community make a life in an abandoned world, gradually turning an old house into a comfortable, personalized home while managing resources, relationships, autonomous routines, exploration, and ghost danger.

### Game direction

- Favor player freedom, meaningful progression, autonomous survivors, emergent stories, worthwhile exploration, and visible changes to the homestead.
- Balance cozy routines with supernatural danger; avoid mandatory campaigns, artificial chores, excessive clicking, and grind without meaningful rewards.
- Treat Stardew Valley, RimWorld, Project Zomboid, Animal Crossing, and Eastward as design references, not templates. Do not copy their assets or distinctive content.
- Make new mechanics connect to existing gameplay loops. Do not add a feature solely because another game has it.

### Development approach

- When asked to continue game development without a specific feature, inspect the current code and roadmap, then choose the highest-value unfinished improvement that fits the game direction.
- Make routine design and technical decisions within the request. Ask before changes that redefine the game, create major irreversible tradeoffs, require paid services, or risk destructive data changes.
- Deliver one coherent, testable stage at a time. Do not leave half-finished systems or start unrelated systems in parallel.
- Research player or technical sources when useful. Use accessible, verifiable sources; distinguish recurring player feedback from individual opinions and design hypotheses. Never claim research that was not performed or invent findings.
- Do not assume work continues between sessions. Resume from saved project state when invoked; use background work only when a supported mechanism is actually configured.

### Validation and reporting

- For meaningful game changes, run the relevant tests and typecheck, build the game, inspect the running preview, and test interactions between affected systems where practical.
- Update `artifacts/hollow-house/README.md` and any relevant design, roadmap, research, systems, asset, known-issues, or changelog documentation.
- As sustained development establishes the source material, maintain `GAME_DESIGN.md`, `ROADMAP.md`, `PLAYER_RESEARCH.md`, `SYSTEMS.md`, `ASSET_GUIDE.md`, `KNOWN_ISSUES.md`, and `CHANGELOG.md` as the game's authoritative project documents.
- At the end of a development session, report what changed, what was tested, build status, known issues, next priority, and any research that influenced the work. Never report proposed work as completed.

## User preferences

- Build in stages; verify (run, typecheck, test) and update the game README after each. No React, no placeholders, original assets only.

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
