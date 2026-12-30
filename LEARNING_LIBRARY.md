# Hollow House Learning Library

Reusable design and technical lessons from the Stardew Valley review. Each entry separates the source game's specific implementation from a principle Hollow House can apply.

## Optional structure can guide without directing every day

- **Stardew-specific:** ConcernedApe described an optional quest log as a reminder that players could ignore, and described Community Center bundles without a time limit.[Stardew Dev Update #20](https://www.stardewvalley.net/dev-update-20) · [Dev Update #29](https://www.stardewvalley.net/dev-update-29)
- **Transferable principle:** Offer readable next steps, but do not make completion the only valid playstyle. Keep a quiet day viable and avoid adding deadlines just to make an existing loop look busy.
- **Hollow House application:** Keep the current Overview and construction summaries informative. Do not turn survivor requests, crops, or ruins into mandatory daily checklists.

## Progress feels stronger when actions change the world

- **Stardew-specific:** Community Center bundle rewards can restore rooms and services. The developer described tangible changes such as repairing a bridge and restoring minecart travel.[Dev Update #20](https://www.stardewvalley.net/dev-update-20)
- **Transferable principle:** Prefer progress that changes available choices, access, appearance, or routine over points with no consequence.
- **Hollow House application:** Existing torch restoration, tree clearing, room furnishing, and construction fit this pattern. Future additions should build on those consequences rather than add disconnected score tracks.

## Customization is a reason to revisit familiar spaces

- **Stardew-specific:** Players in selected forum threads mentioned farm layout, different playstyles, and repairing/building up a home; the reports are individual comments, not measured preferences.[Best Things About SDV](https://forums.stardewvalley.net/threads/best-things-about-sdv-potential-spoilers.12604/) · [What's your favorite part?](https://forums.stardewvalley.net/threads/whats-your-favorite-part-of-the-game.4520/)
- **Transferable principle:** Let a player change a useful, visible space after learning more about how they want to use it. Avoid charging repeatedly for correcting a layout choice when the change does not create new resources or power.
- **Hollow House application:** Building already has costs and survivor work. Allowing a finished furnishing to move within its assigned room preserves that investment and makes room ownership more flexible.

## A bounded clock creates choices and workload pressure

- **Stardew-specific:** The day cycle restricts how much can fit into one day; a 2026 Steam poster describes errands and routines feeling rushed, while other players accept or enjoy that tension.[Day Cycle](https://stardewvalleywiki.com/Day_Cycle) · [Stress discussion](https://steamcommunity.com/app/413150/discussions/0/844005195821149789?l=english)
- **Transferable principle:** Treat urgency as a cost, not automatic excitement. Combine deadlines with clear stakes and let optional activities be skipped without erasing progress.
- **Hollow House application:** Nighttime ghost danger is already a time-based tension. Do not add unrelated friendship decay or broad deadline pressure without testing it.

## Social systems need a low-maintenance path

- **Stardew-specific:** Friendship unlocks dialogue and events, but selected Steam posters object to decay competing with other activities; a separate forum poster asks for optional interactions after maximum friendship.[Friendship-decay thread](https://steamcommunity.com/app/413150/discussions/0/3815159923584653482) · [Late-game friendship request](https://forums.stardewvalley.net/threads/friendship.54805/)
- **Transferable principle:** Repeated contact can create attachment, but punishments for absence can turn relationships into chores. Separate “more connection” from “maintenance or decay.”
- **Hollow House application:** Existing survivor routines, hobbies, social sessions, and memories can deepen community without requiring the player to speak to everyone every day.

## Collection systems should support self-chosen goals

- **Stardew-specific:** The Collections tab records discoveries and shipments, and the Perfection tracker aggregates optional completion goals.[Collections](https://stardewvalleywiki.com/Collections) · [Perfection](https://stardewvalleywiki.com/Perfection)
- **Transferable principle:** A record of what the player has already discovered can support curiosity and planning; it should not make every item mandatory.
- **Hollow House application:** If a future discovery ledger is considered, keep it optional and distinguish found knowledge from supplies remaining at a ruin. Do not duplicate the active ruin-supply or survivor-expedition tasks.

## Technical lessons: use documented boundaries and protect saves

- **Stardew-specific:** The developer documented the 1.5.5 move from XNA/.NET Framework 4.5.2 to MonoGame/.NET 5, citing futureproofing and expanded mod memory access. Public guides also document content packs, asset editing, per-character schedule data, map layers, SMAPI APIs, and mod-specific save data. Large content mods state dependencies and warn about save/map changes.[1.5.5 release notes](https://www.stardewvalley.net/stardew-valley-1-5-5-released-on-pc) · [Content Patcher](https://stardewvalleywiki.com/Modding:Content_Patcher) · [Schedule data](https://stardewvalleywiki.com/Modding:Schedule_data) · [SMAPI Data API](https://stardewvalleywiki.com/Modding:Modder_Guide/APIs/Data) · [Map guide](https://stardewvalleywiki.com/Modding:Maps) · [SVE install guide](https://stardewvalleyexpanded.wiki.gg/wiki/Installation_Guide)
- **Transferable principle:** Make extension points explicit, state data requirements, validate restores, and test compatibility when persistent world state changes. A mod framework is not required to get those benefits.
- **Hollow House application:** Keep the current Phaser 3 / TypeScript architecture and typed simulation boundaries. The furniture move uses existing saved object coordinates and does not add a save field or bump the save version.

## Evidence limits

Official developer posts establish intent and development history, not player outcomes. Forum and Steam posts are self-selected individual voices. Wiki and mod documentation describe the public extension surface, not the complete internal game source. None of these sources validate a Hollow House feature; playtesting remains necessary.
