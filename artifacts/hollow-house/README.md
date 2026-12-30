# Hollow House

A cozy top-down pixel-art survival and community game (TypeScript, Phaser 3, Vite).

## Run
From `artifacts/hollow-house`: `npm run dev`, `npm run build`, `npm run test`, `npm run typecheck`
(install with `pnpm install` at the project root). On Replit, use the preview pane.
For native-scale actor inspection in development, open `/?sprite-preview=1&actor=player` and use the actor selector to review every action, facing, and frame.

## Controls
WASD/arrows move · E interact · Space swing · Tab overview (character status and tasks) · I pack · R research · Esc pause · 2–4 use items.
Menus: number keys or click.
F lights a hand torch (touch: Light).
Touch: drag the stick, tap Use or Swing; top buttons open the panels.

## The dark
Everything outdoors is unlit and haunted until a torch is restored. More ghosts, faster and harder hitting,
come out at night. A hand torch holds them back for 30 seconds. Loot gathered in the dark is lost if you are
knocked out before reaching the house or torchlight. Tuning lives in `src/data/danger.ts`.

## Development checklist
- [x] 1 Foundation: scenes, entities, game state, 60 Hz fixed-step loop
- [x] 2 House: 30x20 map, rooms, furniture, collision, movement, camera
- [x] 3 Characters: survivor data, A*, state machine, schedules
- [x] 4 Intelligence: utility-scoring NPCBrain, personality and needs
- [x] 5 Community: tasks, refusals, respect/affection, household panel
- [x] 6 Activities: interactive objects, books, research, crafting
- [x] 7 Survival: ghost, directional combat, door, bracing, events, emergencies
- [x] 8 Progression: inventory, day/night, needs, save/load
- [x] Survivor recreation: individual boredom, hobbies, furnishings, autonomous and social activities
- [x] Workbench furnishing plans: room-aware worksite placement, shared material costs, survivor construction tasks, and save/load
- [x] Household overview: derived homestead level, wellbeing factors, room facilities, beds, and current issues
- [x] Starter farming: plant seeds in the built window garden, water across days, then harvest food
- [x] Original synthesized music and gameplay/UI sound effects with saved separate volume controls
- [x] Homestead progression: persistent trees, timber and branch drops, discovered carpentry research, survivor forestry and building work, sawmill-to-plank processing, woodshed storage, stockpile goals, and save/load
- [x] Survivor memories: shared card games, survivor-involved ghost emergencies, and completed construction projects create personal memories; the Overview shows the three latest and saves retain up to eight per survivor
- [x] Furnishing construction: resource costs and work time vary by item; select a plan at the Workbench, then assign a survivor to the visible worksite with a Construct task
- [x] Rearrange completed furnishings and garden plots within their assigned room without paying construction materials again
- [ ] 9 Expansion
  - [x] Exploration: forest, hardware store, old chapel, roaming ghosts
  - [x] Porch torch restoration
  - [x] Field plots, survivor farm tasks, and basic dog/cat feeding and rest care
  - [ ] More regions and torches; richer pet-specific care interactions

## Choices and limits
- Collision is done in the simulation (tile-based), not Arcade Physics, so it is deterministic and testable.
- The clock runs 2 game minutes per second; the first ghost arrives after 2 real minutes of unpaused play.
- "Hunger" is stored as fullness (100 = well fed).
- A survivor accepts work they are very skilled at (4+/5) regardless of respect.
- Skilled survivors accept related work regardless of respect; other work uses the current respect threshold.
- Relighting the torch needs the torch guide, 6 wood, 4 stone, 3 crystals and 2 ghost essence. Roaming ghosts return each day.
- Phones and tablets get a thumb stick, Use and Swing buttons, and a full-screen layout. No sound.
- The game auto-saves at each new day; save manually from the pause menu.
- The wilderness is a larger 72×72 map. A tree wall and debris-ringed yard isolate the house; the hardware store, abandoned library, and chapel sit in separate clearings along a winding trail, with ghost haunts spread across the route. Older saves keep their progress; relocated landmarks and loot use the new map positions, and actors are moved only if an old position is blocked.
- **Art direction:** the shared style, palette, native scales, outline/light/shadow rules, atlas contract, environment rules, research references, and licensing decisions are documented in [`ASSET_GUIDE.md`](./ASSET_GUIDE.md). Character frames are 32×40 pixels beside 32×32 world tiles; each actor atlas has four directions, four frames, and twelve actions (idle, walk, run, work, repair, read, research, attack, interact, combat, sleep, hurt). The supplied character-and-ghost board informed clothing identities and ghost colorway variety; its labels and textured backdrop are not used in-game. Rendering changes do not alter the simulation collision grid.
- All art in the current build is original to Hollow House. No third-party sprites, tiles, textures, or palettes were downloaded or incorporated; the reviewed sites are visual and licensing references only.
- Boredom is personal, slow and paused for sleep, emergencies and critical needs. Favorite hobbies and preferred company affect activity selection and satisfaction; entertainment rates are in `src/simulation/BoredomManager.ts`.
- The Overview panel shows restlessness, hobbies, recent comments, and up to three personal memories per survivor. Shared card games, survivor-involved ghost emergencies, and completed construction projects create memories; the latest memory also becomes a context-specific character comment. Start furniture and garden projects from the Workbench. Each project places a visible worksite in its assigned room; interact with the site or assign a survivor a Construct task from the Overview. The item stays unusable until construction finishes. Move a finished furnishing or garden plot with its Move button; movement keeps it in the assigned room and does not charge again. Mike's construction skill lets him accept build work without the usual trust threshold. Worksites, task progress, and saved locations persist across save/load.
- Homestead level and wellbeing are derived from functional rooms, repairs, research, furnishings, food, survivor needs, relationships, safety, and recreation; the Overview explains each current factor.
- The built window garden supports carrots and beans with seed use, once-a-day watering, multi-day growth, harvests, saved crop state, outdoor plots, and survivor farm tasks.
- Adopt a dog or cat from the Overview for 3 shared food. Companions follow a favorite survivor, have hunger and energy, eat shared food when hungry, and persist in saves. The Overview supports feeding and helping them rest; richer pet-specific care is still planned.
- An original, looping synthesized theme and UI, task, warning, card-shuffle, and attack sounds play after the first user gesture. The Pause panel has separate Music and Sound effects sliders; these preferences save in browser storage.
- A deck of playing cards sits by the kitchen table. Invite a survivor from the cards or Household panel; a completed game lowers both players’ boredom and boosts morale.
- Trees can be chopped with a shared axe; the logs and branches become collectable drops and cleared ground stays open after saving. Discover The Practical Carpenter in the hardware store, research it at the reading desk, then use the workbench to start a sawmill or woodshed. Furniture and garden plans are also available there. Survivors can chop, gather toward storage goals, process logs, and construct all these projects; the woodshed increases shared storage.
- The workbench offers sawmill and woodshed plans plus the guitar, chess table, drawing desk, window garden, and outdoor plots. The sawmill costs 6 logs and 4 stone (420 work); the woodshed costs 6 planks, 4 stone and 2 logs (600 work). Furniture costs and work vary by item; for example, the guitar costs 5 wood and 1 cloth and takes 360 work. Work progress is skill-based, so faster builders finish sooner. Finished furnishings and garden plots can be moved within their assigned room; rotation and removal are not available. Reading needs books on a shelf; survivor expeditions and richer pet care remain unavailable.

## Layout
`src/core` state, clock, events, saving · `ai` pathfinding, state machine, brain ·
`simulation` managers including boredom · `world` map, doors, rooms · `entities` · `data` · `render` pixel art ·
`scenes` Phaser · `ui` HTML panels · `tests`.
