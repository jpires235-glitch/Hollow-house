import Phaser from 'phaser';
import { FixedStepper } from '../core/Clock';
import { session } from '../core/Session';
import type { GameState } from '../core/GameState';
import { MAP_HEIGHT, MAP_WIDTH, TILE, WILDS_ROW } from '../config/Constants';
import { isTouch } from '../config/device';

/** Shared world behaviour: fixed-step simulation, camera and day/night lighting. */
export class WorldScene extends Phaser.Scene {
  protected game_!: GameState;
  protected stepper = new FixedStepper();
  private darkness!: Phaser.GameObjects.Graphics;
  private ambient!: Phaser.GameObjects.Graphics;

  protected createWorld(): void {
    this.game_ = session.game;
    this.stepper = new FixedStepper();
    this.cameras.main.setRoundPixels(false);
    this.frameCamera();
    this.scale.on('resize', this.frameCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.frameCamera, this));
    this.darkness = this.add.graphics().setDepth(5000);
    // Keep motes visible above the darkness shroud; they are air-level scenery.
    this.ambient = this.add.graphics().setDepth(5002);
    if (!this.textures.exists('shroud')) this.textures.createCanvas('shroud', (MAP_WIDTH * TILE) / 2, (MAP_HEIGHT * TILE) / 2);
    this.add.image(0, 0, 'shroud').setOrigin(0).setScale(2).setDepth(5000);
  }
  private frameCamera(): void {
    const { width, height } = this.scale;
    const mapWidth = MAP_WIDTH * TILE;
    const mapHeight = MAP_HEIGHT * TILE;
    // On phones show at least 9 tiles across the short side, never more than the map.
    const zoom = isTouch ? Math.max(Math.min(width, height) / (9 * TILE), width / mapWidth, height / mapHeight) : 1.5;
    // Extra scroll room so the thumb controls never hide the edges of the map.
    const pad = isTouch ? 190 / zoom : 0;
    this.cameras.main.setZoom(zoom).setBounds(0, -pad, mapWidth, mapHeight + pad * 2);
  }
  protected simulate(elapsedMs: number): void {
    this.stepper.run(elapsedMs / 1000, (dt) => this.game_.step(dt));
  }
  protected follow(x: number, y: number): void {
    this.cameras.main.centerOn(x, y);
  }
  protected light(): void {
    const night = this.nightLevel();
    this.darkness.clear();
    this.darkness.fillStyle(0x1b1248, night * 0.34).fillRect(0, 0, MAP_WIDTH * TILE, 16 * TILE);
    this.shroud(night);
  }
  /** Draws visual-only motes around the player; they never enter simulation state. */
  protected atmosphere(time: number): void {
    const { x, y } = this.game_.player.position;
    const outdoors = y >= WILDS_ROW * TILE;
    const night = this.nightLevel();
    const seconds = time / 1000;
    this.ambient.clear();

    for (let i = 0; i < 9; i++) {
      const phase = i * 2.399;
      const xDrift = Math.sin(seconds * 0.19 + phase) * (75 + (i % 3) * 17);
      const yDrift = Math.cos(seconds * 0.15 + phase * 1.3) * (48 + (i % 4) * 10);
      const alpha = outdoors ? 0.025 + night * (0.12 + (i % 3) * 0.025) : 0.075 + (i % 3) * 0.018;
      const color = outdoors ? (night > 0.25 ? 0xd4e99a : 0xe6d9a5) : 0xffe5b4;
      this.ambient.fillStyle(color, alpha);
      this.ambient.fillCircle(x + xDrift, y + yDrift, i % 3 === 0 ? 1.7 : 1.1);
    }
  }
  private nightLevel(): number {
    const m = this.game_.clock.currentMinute / 60;
    // 0 at midday, 1 in the dead of night.
    return m >= 20 || m < 5 ? 1 : m >= 17 ? (m - 17) / 3 : m < 7 ? (7 - m) / 2 : 0;
  }
  /** Heavy dark over everything outdoors, with holes where there is light. Half resolution. */
  private shroud(night: number): void {
    const g = this.game_;
    const texture = this.textures.get('shroud') as Phaser.Textures.CanvasTexture;
    const ctx = texture.context;
    const top = (16 * TILE) / 2;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, texture.width, texture.height);
    ctx.fillStyle = `rgba(10, 6, 30, ${0.68 + night * 0.26})`;
    ctx.fillRect(0, top, texture.width, texture.height - top);
    ctx.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number, radius: number) => {
      const fade = ctx.createRadialGradient(x / 2, y / 2, radius / 5, x / 2, y / 2, radius / 2);
      fade.addColorStop(0, 'rgba(0,0,0,1)');
      fade.addColorStop(0.65, 'rgba(0,0,0,.85)');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fade;
      ctx.fillRect((x - radius) / 2, (y - radius) / 2, radius, radius);
    };
    const flame = g.player.torchTime;
    // The flame gutters in its last seconds.
    const flicker = flame > 0 && flame < 6 ? Math.sin(this.time.now / 60) * 14 : 0;
    hole(g.player.position.x, g.player.position.y, flame > 0 ? TILE * 5 + flicker : TILE * (3.6 - night));
    for (const zone of g.torchZones()) if (zone.restored) hole(zone.position.x, zone.position.y, zone.radius * 1.25);
    texture.refresh();
  }
}
