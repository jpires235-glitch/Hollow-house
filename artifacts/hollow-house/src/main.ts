import Phaser from 'phaser';
import { createGameConfig } from './config/GameConfig';
import { TILE } from './config/Constants';
import { session } from './core/Session';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { HouseScene } from './scenes/HouseScene';
import { UIScene } from './scenes/UIScene';
import './ui/styles.css';

if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('sprite-preview')) {
  const { mountSpritePreview } = await import('./ui/SpritePreview');
  mountSpritePreview();
} else {
  if (import.meta.env.DEV) {
    const samples: Record<string, { x: number; y: number }> = {
      interior: { x: 24, y: 12 },
      forest: { x: 28, y: 31 },
      store: { x: 38, y: 34 },
      library: { x: 61, y: 48 },
      chapel: { x: 28, y: 63 },
    };
    const visualParams = new URLSearchParams(window.location.search);
    const sample = samples[visualParams.get('art-scene') ?? ''];
    if (sample) {
      session.game.player.position = { x: (sample.x + 0.5) * TILE, y: (sample.y + 0.5) * TILE };
      const parsedHour = Number(visualParams.get('art-hour') ?? 13);
      const visualHour = Number.isFinite(parsedHour) ? parsedHour : 13;
      session.game.clock.currentMinute = Math.max(0, Math.min(23, visualHour)) * 60;
      session.game.player.torchTime = 30;
      session.fresh = false;
    }
  }
  new Phaser.Game(createGameConfig([BootScene, PreloadScene, HouseScene, UIScene]));
}
