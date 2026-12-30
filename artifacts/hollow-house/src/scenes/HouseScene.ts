import Phaser from 'phaser';
import { TILE } from '../config/Constants';
import { session } from '../core/Session';
import type { Animation, Facing, RenderSurface, Vector2 } from '../core/types';
import { drawObject, objectState } from '../render/ObjectArt';
import { spriteFrameIndex, spriteSheetKey } from '../render/SpriteFactory';
import { WorldScene } from './WorldScene';

const FPS: Record<Animation, number> = {
  idle: 2, walk: 8, run: 12, work: 5, repair: 6, read: 2, research: 2,
  attack: 14, interact: 5, combat: 4, sleep: 1.5, hurt: 10,
};

export class HouseScene extends WorldScene implements RenderSurface {
  private actors = new Map<string, Phaser.GameObjects.Image>();
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private objectImages = new Map<string, { image: Phaser.GameObjects.Image; state: string; x: number; y: number }>();
  private glows!: { fire: Phaser.GameObjects.Image; player: Phaser.GameObjects.Image; torch: Phaser.GameObjects.Image };
  private bars!: Phaser.GameObjects.Graphics;
  private placementGraphics!: Phaser.GameObjects.Graphics;
  private drawn = new Set<string>();

  constructor() { super('House'); }

  create(): void {
    this.actors.clear();
    this.labels.clear();
    this.objectImages.clear();
    this.createWorld();
    this.add.image(0, 0, 'house').setOrigin(0).setDepth(0);
    const glow = (x: number, y: number, scale: number) =>
      this.add.image(x, y, 'glow').setScale(scale).setBlendMode(Phaser.BlendModes.ADD).setDepth(5001);
    this.glows = { fire: glow(12.5 * TILE, 9 * TILE, 1.5), player: glow(0, 0, 0.8).setAlpha(0.3), torch: glow(0, 0, 1) };
    this.bars = this.add.graphics().setDepth(6000);
    this.placementGraphics = this.add.graphics().setDepth(7000);
    this.input.on('pointermove', this.movePlacementPointer);
    this.input.on('pointerdown', this.placeAtPointer);
    this.events.once('shutdown', () => {
      this.input.off('pointermove', this.movePlacementPointer);
      this.input.off('pointerdown', this.placeAtPointer);
    });
  }

  override update(_time: number, delta: number): void {
    if (this.game_ !== session.game) { this.scene.restart(); return; }
    this.simulate(delta);
    this.drawObjects();
    this.drawn.clear();
    this.game_.entities.render(this, this.time.now / 1000);
    for (const [id, image] of this.actors)
      if (!this.drawn.has(id)) { image.destroy(); this.actors.delete(id); this.labels.get(id)?.destroy(); this.labels.delete(id); }
    this.drawOverlays();
    this.atmosphere(this.time.now);
    this.drawPlacementPreview();
    this.follow(this.game_.player.position.x, this.game_.player.position.y);
    this.light();
  }

  private pointerTile(pointer: Phaser.Input.Pointer): Vector2 {
    const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    return { x: Math.floor(world.x / TILE), y: Math.floor(world.y / TILE) };
  }

  private movePlacementPointer = (pointer: Phaser.Input.Pointer): void => {
    if (this.game_?.furniturePlacement) this.game_.updateFurniturePlacement(this.pointerTile(pointer));
  };

  private placeAtPointer = (pointer: Phaser.Input.Pointer): void => {
    if (!this.game_?.furniturePlacement || pointer.button !== 0) return;
    const result = this.game_.placeFurniture(this.pointerTile(pointer));
    if (result) this.game_.say(result, 'alert');
    else this.game_.say('Furnishing moved.', 'good');
  };

  private drawPlacementPreview(): void {
    this.placementGraphics.clear();
    const preview = this.game_.furniturePlacement;
    const object = preview && this.game_.registry.get(preview.objectId);
    if (!preview || !object) return;
    const x = preview.tile.x * TILE;
    const y = preview.tile.y * TILE;
    const color = preview.valid ? 0x70c66e : 0xe05f68;
    this.placementGraphics.fillStyle(color, 0.32).fillRect(x, y, object.w * TILE, object.h * TILE);
    this.placementGraphics.lineStyle(2, color, 0.95).strokeRect(x + 1, y + 1, object.w * TILE - 2, object.h * TILE - 2);
  }

  drawActor(id: string, sprite: string, pos: Vector2, animation: Animation, facing: Facing, time: number): void {
    const key = spriteSheetKey(sprite);
    const frame = spriteFrameIndex(animation, facing, Math.floor(time * FPS[animation]));
    let image = this.actors.get(id);
    if (!image) {
      image = this.add.image(0, 0, key, frame).setOrigin(0.5, 0.75);
      this.actors.set(id, image);
    }
    image.setTexture(key, frame).setPosition(pos.x, pos.y).setDepth(100 + pos.y);
    this.drawn.add(id);
  }

  private drawObjects(): void {
    const g = this.game_;
    for (const o of g.registry.all()) {
      const current = this.objectImages.get(o.id);
      if (!o.built && o.objectType !== 'ConstructionSite' && o.metadata.constructionStarted !== true) {
        current?.image.destroy();
        this.objectImages.delete(o.id);
        continue;
      }
      const state = objectState(o, g.clock.currentDay, g.daily.fire);
      const key = `obj_${o.id}_${state}`;
      if (!this.textures.exists(key)) this.textures.addCanvas(key, drawObject(o, state));
      if (current) {
        if (current.x !== o.position.x || current.y !== o.position.y) {
          current.image.setPosition(o.position.x, o.position.y)
            .setDepth(o.blocking ? 100 + (o.tile.y + o.h - 0.5) * TILE : 2);
          current.x = o.position.x;
          current.y = o.position.y;
        }
        if (current.state !== state) {
          current.image.setTexture(key);
          current.state = state;
        }
      }
      else {
        const depth = o.blocking ? 100 + (o.tile.y + o.h - 0.5) * TILE : 2;
        this.objectImages.set(o.id, {
          image: this.add.image(o.position.x, o.position.y, key).setDepth(depth),
          state,
          x: o.position.x,
          y: o.position.y,
        });
      }
      const tree = o.objectType === 'Tree' && o.metadata.cleared !== true && o.metadata.stumpRemoved !== true;
      const image = this.objectImages.get(o.id)?.image;
      if (image) {
        const swayPhase = o.tile.x * 1.71 + o.tile.y * 2.37;
        image.setRotation(tree ? Math.sin(this.time.now / 1450 + swayPhase) * 0.018 : 0);
      }
    }
  }

  private drawOverlays(): void {
    const g = this.game_;
    const flicker = Math.sin(this.time.now / 145) * 0.55 + Math.sin(this.time.now / 83) * 0.2;
    this.glows.fire
      .setVisible(g.daily.fire === g.clock.currentDay)
      .setScale(1.5 + flicker * 0.035)
      .setAlpha(0.8 + flicker * 0.045);
    this.glows.player
      .setPosition(g.player.position.x, g.player.position.y)
      .setVisible(g.clock.isNight || g.player.torchTime > 0)
      .setScale(0.8 * (1 + flicker * 0.018))
      .setAlpha((g.player.torchTime > 0 ? 0.55 : 0.3) + flicker * 0.018);
    const zone = g.torchZones()[0];
    this.glows.torch
      .setPosition(zone.position.x, zone.position.y)
      .setScale(((zone.radius * 2) / 256) * (1 + flicker * 0.025))
      .setAlpha(0.78 + flicker * 0.035)
      .setVisible(zone.restored);
    this.bars.clear();
    if (zone.restored) this.bars.lineStyle(2, 0xf7c65a, 0.35).strokeCircle(zone.position.x, zone.position.y, zone.radius);
    const bar = (x: number, y: number, ratio: number, color: number) => {
      this.bars.fillStyle(0x1d1421, 1).fillRect(x - 21, y - 1, 42, 7);
      this.bars.fillStyle(color, 1).fillRect(x - 20, y, 40 * Math.max(0, ratio), 5);
    };
    if (g.threatActive()) {
      const d = g.door;
      bar(d.position.x, d.position.y - 26, d.durability / 100, d.durability >= 70 ? 0x8fbf5a : d.durability >= 40 ? 0xe6b64c : 0xd9574a);
      if (d.bracing > 0) bar(d.position.x, d.position.y - 34, d.bracing / g.maxBracing, 0xc9a06a);
      if (g.ghost) bar(g.ghost.position.x, g.ghost.position.y - 36, g.ghost.health / g.ghost.maxHealth, 0x9fe3e0);
    }
    // Eyes show through the dark even when the rest of a ghost does not.
    for (const { ghost } of g.wisps) {
      const hunting = ghost.behaviorState === 'CHASE' || ghost.behaviorState === 'ATTACK';
      this.bars.fillStyle(hunting ? 0xff6f7d : 0x9fe3e0, hunting ? 1 : 0.7);
      this.bars.fillRect(ghost.position.x - 6, ghost.position.y - 15, 3, 4).fillRect(ghost.position.x + 3, ghost.position.y - 15, 3, 4);
    }
    for (const { ghost } of g.wisps)
      if (ghost.health < ghost.maxHealth) bar(ghost.position.x, ghost.position.y - 36, ghost.health / ghost.maxHealth, 0x9fe3e0);
    for (const s of g.survivors) {
      let label = this.labels.get(s.id);
      if (!label) {
        label = this.add.text(0, 0, '', { fontFamily: 'Nunito, sans-serif', fontSize: '12px', fontStyle: '700', color: '#fff4d6', stroke: '#2a1b2c', strokeThickness: 3, resolution: 3 }).setOrigin(0.5, 1).setDepth(6001);
        this.labels.set(s.id, label);
      }
      const mark = s.state === 'INTERRUPTED' ? ' !' : s.state === 'SLEEPING' ? ' z' : s.state === 'SOCIALIZING' ? ' ♪' : '';
      label.setText(s.data.name + mark).setPosition(s.position.x, s.position.y - 29);
    }
  }
}
