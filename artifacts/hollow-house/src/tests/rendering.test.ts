import { describe, expect, it } from 'vitest';
import { TILE } from '../config/Constants';
import { GHOST_SPRITES, ghostSpriteForId } from '../data/ghosts';
import {
  ALL_ACTOR_SPRITES,
  ANIMATIONS,
  CHARACTER_SPRITES,
  FACINGS,
  FRAME_HEIGHT,
  FRAME_WIDTH,
  FRAMES,
  SPRITE_SHEET_COLUMNS,
  SPRITE_SHEET_ROWS,
  spriteFrameIndex,
} from '../render/SpriteFactory';
import { RUIN_DRESSING } from '../world/RuinDressing';

describe('Hollow House character atlas', () => {
  it('keeps each character frame on the world tile pixel grid', () => {
    expect([FRAME_WIDTH, FRAME_HEIGHT]).toEqual([TILE, 40]);
    expect(SPRITE_SHEET_COLUMNS).toBe(FACINGS.length * FRAMES);
    expect(SPRITE_SHEET_ROWS).toBe(ANIMATIONS.length);
  });

  it('includes the full character action set from the reference board', () => {
    expect(ANIMATIONS).toEqual([
      'idle', 'walk', 'run', 'work', 'repair', 'read', 'research',
      'attack', 'interact', 'combat', 'sleep', 'hurt',
    ]);
  });

  it('assigns a unique, contiguous atlas frame to every animation direction', () => {
    const indices = ANIMATIONS.flatMap((animation) =>
      FACINGS.flatMap((facing) =>
        Array.from({ length: FRAMES }, (_, frame) => spriteFrameIndex(animation, facing, frame))));
    expect(indices).toHaveLength(SPRITE_SHEET_COLUMNS * SPRITE_SHEET_ROWS);
    expect(new Set(indices).size).toBe(indices.length);
    expect([...indices].sort((a, b) => a - b)).toEqual(indices.map((_, index) => index));
  });

  it('includes every character and ghost atlas in the previewable actor list', () => {
    expect(ALL_ACTOR_SPRITES).toEqual([...CHARACTER_SPRITES, ...GHOST_SPRITES]);
    expect(new Set(ALL_ACTOR_SPRITES).size).toBe(ALL_ACTOR_SPRITES.length);
    expect(ALL_ACTOR_SPRITES).toContain('player');
    expect(ALL_ACTOR_SPRITES).toContain('dog');
    expect(ALL_ACTOR_SPRITES).toContain('cat');
    expect(ALL_ACTOR_SPRITES).toContain('specter');
  });

  it('gives roaming ghosts stable visual variants from the reference lineup', () => {
    expect(GHOST_SPRITES).toHaveLength(6);
    expect(new Set(GHOST_SPRITES.map((_, index) => ghostSpriteForId(`wisp_${index}`))).size).toBe(6);
    expect(ghostSpriteForId('wisp_0')).toBe('ghost');
    expect(ghostSpriteForId('wisp_5')).toBe('specter');
  });

  it('uses different non-interactive scenery for each abandoned site', () => {
    const stylesFor = (site: string) => new Set(
      RUIN_DRESSING.filter((prop) => prop.site === site).map((prop) => prop.style),
    );
    expect(stylesFor('abandoned_library')).toEqual(
      new Set([
        'libraryShelf', 'readingTable', 'readerChair', 'wallLamp', 'bookCrate',
        'fallenBooks', 'readingBench', 'brokenShelf', 'wallWear', 'stool',
      ]),
    );
    expect(stylesFor('hardware_store')).toEqual(
      new Set([
        'stockRack', 'pegboard', 'workbench', 'sawhorse', 'lumberRack', 'toolCabinet',
        'wallWear', 'toolBoard', 'workCrate', 'brokenShelf', 'stool',
      ]),
    );
    expect(stylesFor('old_chapel')).toEqual(
      new Set([
        'chapelShelf', 'candleStand', 'pew', 'stainedGlass', 'kneeler', 'caretakerDesk', 'bellRope',
        'fallenBooks', 'brokenPew', 'workCrate', 'wallWear',
      ]),
    );
    expect(RUIN_DRESSING.every((prop) => prop.w > 0 && prop.h > 0)).toBe(true);
  });
});
