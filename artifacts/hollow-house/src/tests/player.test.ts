import { describe, expect, it } from 'vitest';
import { GameState } from '../core/GameState';

describe('player sprite actions', () => {
  it('shows a short interaction pose and returns to idle', () => {
    const game = new GameState();
    game.player.showInteraction();
    game.player.update(0.2);
    expect(game.player.animation).toBe('interact');
    game.player.update(0.5);
    expect(game.player.animation).toBe('idle');
  });
});
