import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  create(): void {
    // Wait briefly for the display font so canvas labels match the interface.
    void Promise.race([document.fonts.load('600 12px Fraunces'), new Promise((r) => setTimeout(r, 1200))])
      .finally(() => this.scene.start('Preload'));
  }
}
