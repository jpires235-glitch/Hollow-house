import Phaser from 'phaser';
import { session } from '../core/Session';
import { HUD } from '../ui/HUD';

/** Owns the HTML interface and keyboard input. */
export class UIScene extends Phaser.Scene {
  private hud!: HUD;
  constructor() { super('UI'); }
  create(): void {
    this.hud = new HUD(document.getElementById('ui')!);
    this.events.once('shutdown', () => this.hud.destroy());
    if (session.fresh) this.hud.showOpening();
  }
  override update(): void {
    this.hud.update();
  }
}
