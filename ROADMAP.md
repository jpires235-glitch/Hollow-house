# Hollow House Development Roadmap

This ranking balances expected player value, cost, fit with current systems, and task conflicts. It uses the Stardew Valley review as design evidence, not as proof of Hollow House player demand. Before choosing, the code and task board were checked: survivor memories have shipped; personal questions, memory history, ruin discoveries, ruin-supply visibility, and survivor scavenging are separately tracked. Those overlapping areas are excluded, making finished-furnishing movement the highest-ranked independent improvement.

## Ranked opportunities

| Rank | Improvement | Current Hollow House system and gap | Player value | Complexity | Dependencies | Timing |
|---|---|---|---|---|---|---|
| 1 | **Move finished furnishings within their assigned room — delivered** | Furniture and garden plots already have room rules, previews, collision checks, construction costs/work, and saved tile positions. Finished items previously could not move. | Medium-high: lets players adjust a home layout without losing the cost of a completed project. This is a hypothesis informed by selected player comments about customization and rebuilding, not a measured Hollow House preference. | Low | Existing placement preview, room validation, collision grid, object serialization. No save schema change. | Now; implemented and validated in this task. |
| 2 | **Pin an optional household project for the player** | Survivor tasks and homestead project summaries exist, but there is no player-owned reminder that can point to an existing build, research, or restoration goal. | Medium: provides direction without turning a self-directed day into a mandatory quest list. Stardew's developer described its quest log as optional and ignorable. | Medium | Overview UI; references to existing research/building state; persist only the selected goal if playtesting supports it. | Later, after testing whether the current project summary is enough. |
| 3 | **Rotate finished furnishings in place** | Objects use saved tile positions and collision footprints, but artwork and footprint orientation are authored per object. Moving works without rotation. | Medium: gives more control over room layouts while keeping furniture usefulness and costs unchanged. | Medium | Add rotation-aware footprints, placement validation, rendering support, and save compatibility. | Later; validate need after players use movement. |
| 4 | **Add one optional home-restoration project with a visible practical benefit** | Homestead has derived wellbeing, furniture and garden plans, and two outdoor building plans; it lacks another indoor repair project that visibly changes how a room works. | Medium-high: makes a project change the home and adds a player-chosen long-term target. Stardew's developer described bundle rewards that restore services and change the world. | High | New project data, UI affordance, visual state, material/work requirements, and save/load tests. | Later; prototype one project, not a broad construction catalog. |
| 5 | **Show a simple day/night ambience change inside the home** | The game already tracks day/night and uses glow effects, but room ambience is mostly static. | Low-medium: makes the familiar home feel different without changing its safe daytime function. This is a design hypothesis; the reviewed player comments do not directly request it. | Medium | Existing lighting/render path and visual review; no new simulation rules. | Later, if visual playtesting supports it. |

## Most recent delivery

**Build furnishings through the Workbench** is complete. Furniture and garden plans now use the homestead construction flow: materials are spent when the plan starts, an unfinished worksite appears in its assigned room, and a survivor must complete a Construct task before the item becomes usable. The worksite supports the same assignment paths as the sawmill, and progress persists across save/load. Moving completed furnishings remains available from the Overview.

## Evidence and exclusions

- The Stardew developer described optional goals without deadlines and rewards that change the game world.[STARDEW_RESEARCH.md](STARDEW_RESEARCH.md)
- Selected player comments mention home restoration, customization, connection, and self-directed play; selected complaints mention schedule pressure and social upkeep. These are not representative survey results.[PLAYER_RESEARCH.md](PLAYER_RESEARCH.md)
- Survivor memories are implemented, with separate memory-history and ruin-discovery tasks on the project board. Ruin supply visibility and survivor scavenging are also separately tracked; none are repeated in this ranking.
- Validate any future priority with Hollow House playtesting. No player study has been conducted for this game.
