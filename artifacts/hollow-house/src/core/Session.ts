import { newGame } from './SaveManager';
import type { GameState } from './GameState';

/** The game currently on screen. Loading or restarting swaps it out. */
export const session: { game: GameState; fresh: boolean } = { game: newGame(), fresh: true };
