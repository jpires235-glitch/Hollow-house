import Phaser from 'phaser';
import { ALL_ACTOR_SPRITES, FRAME_HEIGHT, FRAME_WIDTH, SPRITE_SHEET_COLUMNS, SPRITE_SHEET_ROWS, canvas, createCharacterSheet, spriteSheetKey } from '../render/SpriteFactory';
import { drawHouse } from '../render/ObjectArt';

export class PreloadScene extends Phaser.Scene {
  constructor() { super('Preload'); }
  create(): void {
    for (const sprite of ALL_ACTOR_SPRITES) {
      const texture = this.textures.addCanvas(spriteSheetKey(sprite), createCharacterSheet(sprite));
      if (!texture) throw new Error(`Could not create the ${sprite} sprite atlas.`);
      for (let row = 0; row < SPRITE_SHEET_ROWS; row++)
        for (let column = 0; column < SPRITE_SHEET_COLUMNS; column++) {
          const index = row * SPRITE_SHEET_COLUMNS + column;
          texture.add(index, 0, column * FRAME_WIDTH, row * FRAME_HEIGHT, FRAME_WIDTH, FRAME_HEIGHT);
        }
    }
    this.textures.addCanvas('house', drawHouse());
    const [glow, ctx] = canvas(256, 256);
    const g = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,190,90,.55)');
    g.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    this.textures.addCanvas('glow', glow);
    this.scene.start('House');
    this.scene.launch('UI');
  }
}
