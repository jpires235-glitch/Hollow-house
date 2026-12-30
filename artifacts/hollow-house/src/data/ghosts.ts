export const GHOST_SPRITES = ['ghost', 'haunter', 'shade', 'phantom', 'revenant', 'specter'] as const;
export type GhostSprite = typeof GHOST_SPRITES[number];

/** Give every roaming ghost a stable visual identity without changing its behavior. */
export function ghostSpriteForId(id: string): GhostSprite {
  const suffix = id.match(/(\d+)$/)?.[1];
  const index = suffix === undefined ? 0 : Number(suffix);
  return GHOST_SPRITES[index % GHOST_SPRITES.length];
}
