import Phaser from 'phaser';
import { isTouch } from './device';
import { VIEW_HEIGHT, VIEW_WIDTH } from './Constants';

export function createGameConfig(scenes: Phaser.Types.Scenes.SceneType[]): Phaser.Types.Core.GameConfig {
  return {
    // Phaser.AUTO prefers WebGL and falls back to Canvas when unavailable.
    type: Phaser.AUTO,
    parent: 'game',
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    antialias: true,
    pixelArt: false,
    roundPixels: false,
    backgroundColor: '#1b1630',
    // Tile collision lives in the simulation so it stays deterministic and testable.
    // Phones fill the whole screen; desktops keep the 960x640 frame.
    scale: isTouch ? { mode: Phaser.Scale.RESIZE } : { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: scenes,
  };
}
