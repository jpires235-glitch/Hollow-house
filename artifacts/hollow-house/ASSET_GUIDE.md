# Hollow House Pixel-Art Guide

## Visual direction

Hollow House uses original, grid-aligned pixel art for a quiet woodland home under supernatural threat. Warm ochres and timber keep the house welcoming; moss greens and cool charcoal shadows make the surrounding forest feel dense and unsafe. Ghosts use restrained pale teal, violet, and blue accents so they read clearly without breaking the muted world palette.

### Pixel density and scale

- World tiles are 32×32 pixels. Human and ghost frames are 32×40 pixels; pets share the actor frame so their feet align to the same ground row.
- Render source pixels without smoothing. Keep hard edges on integer pixel coordinates and avoid fractional marks, gradients inside sprites, or detail that disappears at 1×.
- A human has a head and hair mass about 14–16 pixels tall, a compact 12–14 pixel torso, short separated legs, and a stable foot row near the bottom of the frame. Pets sit lower in the same frame; ghosts float above a small ground shadow.
- Read the silhouette and the action at 1× before adding small highlights. The game camera may scale the world, but art is authored at native resolution.

### Proportions, outlines, and light

- Use one-pixel dark plum-brown outlines on characters and objects, widening to two pixels only at major silhouette turns or deep overlaps. Avoid a separate pure-black outline.
- Build forms from deliberate pixel clusters. Keep faces, hands, tools, furniture edges, and resource shapes recognizable at native scale; use only a few isolated pixels for sparks, eyes, or tiny glints.
- Light comes from the upper left. Place the lightest color on upper-left planes, midtones across the body, and hue-shifted darker colors on lower-right planes and undersides.
- Put compact charcoal shadows directly under actors, trees, furniture, and loose objects. Scene lighting and the world shroud handle time-of-day darkness; sprites do not bake in a second lighting gradient.
- Use restrained material texture: short wood grain, a few grass and leaf clusters, stone facets, and floor seams. Keep texture away from important silhouettes and vary clusters by tile so repeated ground does not form obvious stripes.

### Palette

`src/render/palette.ts` is the shared material palette. Use its semantic ramps instead of inventing a new color for each object:

| Material or role | Ramp |
| --- | --- |
| Outline and depth | `ink`, `inkSoft`, `shadow` |
| Skin and paper highlights | Actor-specific skin ramps, `cream`, `paper` |
| Timber and bark | `woodDark`, `bark`, `wood`, `woodLight`, `woodHighlight` |
| Grass and foliage | `grassShadow`, `grass`, `grassMid`, `grassLight`, `leafShadow`, `leafDark`, `leaf`, `leafLight`, `leafSun` |
| Soil | `dirtShadow`, `dirt`, `dirtLight` |
| Stone and metal | `stoneShadow`, `stone`, `stoneLight` |
| Small warm/cool accents | `gold`, `red`, `blue`, `green`; ghost variants use a related cool ramp |

Character clothing can introduce a small identity accent, but it should keep a dark outline, a clear base color, and one lighter plane. Avoid adding broad high-saturation areas.

## Actor atlas contract

- Keep texture keys, 32×40 frame bounds, four facings, four frames per facing, and twelve animation rows stable. Preload and in-game rendering share `SpriteFactory.ts`; portraits use the same native character drawing path.
- Use stable feet for standing and walking. Walking and running shift opposite legs and arms in readable steps; action rows use their own pose and held prop rather than reusing an idle frame.
- Human work and repair poses show a raised, readable tool; reading and research show an open book; attack and combat show a directional strike or guard; interact reaches toward the facing; hurt and sleep remain distinct silhouettes.
- Pets use species-specific silhouettes and care/reaction poses. Ghosts retain their species colorway and silhouette while turning their visible face and changing their floating, attack, guard, sleep, and hurt poses by direction and action.
- Keep portrait crops and the shared foot baseline compatible with dialogue and world placement.

## Environment and object contract

- Preserve each current object type, draw dimensions, anchor, state string, interaction footprint, collision footprint, and depth order. Visual changes belong only in drawing and texture preparation.
- Share the same outline, upper-left highlight, material ramps, and compact ground shadow across floors, walls, roofs, furniture, trees, plants, rocks, resources, doors, and construction stages.
- Keep state-driven details explicit: growth and watering, tree damage and stump removal, door condition, searched containers, lit fires and torches, resource depletion, and construction progress must stay visibly distinct.
- Separate foreground silhouettes from ground tiles. Tree crowns, furniture tops, and actors should remain legible where depth sorting overlaps them.
- Build wilderness density from irregular tree clusters, stones, volunteer crop patches, torn paper/book remnants, layered walkable understory, and clearly preserved trails; every harvestable tree must use the existing persistent tree object and drop states.
- Keep ruin furnishings as original, nonblocking pixel-art dressing on walkable floor tiles, with a distinct arrangement for each building and clear space around doors, loot, and actors.

## Reference research and licensing

Reviewed 2026-12-28. These resources informed general technique only; no downloaded sprite, palette, tile, texture, or code from them is included in Hollow House.

| Resource | Research use | License decision |
| --- | --- | --- |
| [Lospec tutorials](https://lospec.com/pixel-art-tutorials) | Reviewed tutorial categories and walk-cycle guidance; use native-size checks and deliberate clusters instead of relying on detail at zoom. | Tutorial and gallery pages do not provide one blanket license for their artists' work. No Lospec art or palette was copied or downloaded. |
| [itch.io game assets](https://itch.io/game-assets) | Reviewed the broad range of asset styles and pack formats; consistency requires choosing one coherent visual language rather than mixing unrelated packs. | itch.io hosts creator listings with differing terms. Platform terms alone do not grant a blanket reuse license. No listing asset was incorporated. |
| [Pixel Joint pixel-art tutorial](https://pixeljoint.com/forum/forum_posts.asp?TID=11299) | Reviewed guidance on palette control, hue-shifted ramps, clusters, anti-aliasing, and avoiding noisy dithering and banding. | No blanket reuse license for forum artwork was identified. No Pixel Joint art was incorporated. |
| [Kenney assets](https://kenney.nl/assets) and [support/licensing](https://kenney.nl/support) | Reviewed the library as a reference for consistent scale and reusable environmental sets. | Kenney states its asset packs are CC0. No Kenney assets were downloaded or incorporated, so no attribution file is needed for this build. |
| [Pixel Atlas](https://pixelatlas.org/en/explore) | Reviewed small-sprite scale, sprite grouping, and contrasting environments; the game keeps a stricter shared palette and native 32-pixel world grid. | The atlas contains indexed material from multiple sources and its page lists separate terms for sprites, layout, and code. No Pixel Atlas item or code was incorporated. |
| User-provided Hollow House character/ghost board | Used only as a project reference for the actor lineup, clothing identities, and ghost colorway variety. | It was provided with the project. The reference image itself is not loaded by the game. |

All current Hollow House pixel art is original and authored in the project. If a later change adds third-party material, record that specific asset's creator, source URL, license, and required attribution here before shipping it.
