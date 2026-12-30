import { SAVE_KEY } from '../config/Constants';
import { isTouch } from '../config/device';
import type { GameState, Menu } from '../core/GameState';
import { loadGame, newGame, saveGame } from '../core/SaveManager';
import { session } from '../core/Session';
import { ITEMS } from '../data/items';
import { OPENING_DIALOGUE } from '../data/survivors';
import { AudioManager } from '../audio/AudioManager';
import { dialoguePanel } from './DialoguePanel';
import { el, meter } from './dom';
import { InteractionPrompt } from './InteractionPrompt';
import { inventoryPanel } from './InventoryPanel';
import { researchPanel } from './ResearchPanel';
import { survivorPanel } from './SurvivorManagementPanel';
import { TouchControls } from './TouchControls';

type Overlay = 'menu' | 'survivors' | 'inventory' | 'research' | 'pause' | null;
const MOVE: Record<string, [number, number]> = {
  KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const HOTBAR = ['bat', 'food', 'bandage', 'stew', 'handtorch'];
const volumeControl = (name: string, value: number, set: (value: number) => void): HTMLElement => {
  const amount = el('span', { class: 'volume-value', text: `${Math.round(value * 100)}%` });
  return el('label', { class: 'audio-control' },
    el('span', { text: name }),
    el('input', {
      type: 'range', min: 0, max: 1, step: 0.01, value, ariaLabel: `${name} volume`,
      onInput: (event) => {
        const next = Number((event.target as HTMLInputElement).value);
        set(next);
        amount.textContent = `${Math.round(next * 100)}%`;
      },
    }),
    amount,
  );
};

export class HUD {
  private overlay: Overlay = null;
  private menu: Menu | null = null;
  private notice = '';
  private held = new Set<string>();
  private stats = el('div', { class: 'stats' });
  private supplies = el('div', { class: 'supplies' });
  private hotbar = el('div', { class: 'hotbar' });
  private toasts = el('div', { class: 'toasts' });
  private layer = el('div', { class: 'layer' });
  private placementControls = el('div', { class: 'placement-controls' },
    el('span', { text: 'Click a valid tile to place or move' }),
    el('button', { text: 'Cancel placement', onClick: () => this.cancelFurniturePlacement() }));
  private prompt = new InteractionPrompt();
  private audio = new AudioManager();
  private game!: GameState;
  private unsubscribe: (() => void)[] = [];
  private touch = isTouch ? new TouchControls({
    move: (input) => { if (!this.overlay) this.game.player.input = input; },
    attack: () => { if (!this.overlay) this.game.playerAttack(); },
    interact: () => this.interact(),
    light: () => { if (!this.overlay) this.lightTorch(); },
  }) : null;
  private signature = '';

  constructor(root: HTMLElement) {
    const button = (name: string, key: string, short: string, overlay: Exclude<Overlay, null | 'menu'>) =>
      el('button', { text: isTouch ? short : `${name} (${key})`, onClick: () => this.toggle(overlay) });
    const nav = el('nav', {},
      button('Overview', 'Tab', 'Overview', 'survivors'),
      button('Pack', 'I', 'Pack', 'inventory'),
      button('Research', 'R', 'Books', 'research'),
      button('Pause', 'Esc', 'Pause', 'pause'),
    );
    root.classList.toggle('is-touch', isTouch);
    root.replaceChildren(this.stats, this.supplies, nav, this.toasts, this.prompt.root, this.hotbar, ...(this.touch ? [this.touch.root] : []), this.placementControls, this.layer);
    // Clicking a button must not leave it focused, or Space and Tab would act on it.
    root.addEventListener('mousedown', (e) => e.preventDefault());
    // Inside an embedded preview, a click has to hand the keyboard to the game.
    window.addEventListener('pointerdown', () => window.focus(), true);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('pointerdown', this.onPointerDown, true);
    window.addEventListener('click', this.onClickCapture, true);
    window.addEventListener('blur', this.releaseKeys);
    this.bind(session.game);
  }
  destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointerdown', this.onPointerDown, true);
    window.removeEventListener('click', this.onClickCapture, true);
    window.removeEventListener('blur', this.releaseKeys);
    this.unsubscribe.forEach((u) => u());
    this.audio.destroy();
  }
  private bind(game: GameState): void {
    this.unsubscribe.forEach((u) => u());
    this.game = game;
    this.unsubscribe = [
      game.bus.on('MessageEvent', ({ text, tone }) => {
        this.toast(text, tone);
        if (tone === 'good') this.audio.play('success');
        else if (tone === 'alert') this.audio.play('warning');
      }),
      game.bus.on('EntertainmentCompleted', ({ objectId }) => {
        if (objectId === 'playing_cards') this.audio.play('cards');
      }),
      game.bus.on('DayStartedEvent', ({ day }) => {
        // Deferred so the save includes everything the new morning changes.
        queueMicrotask(() => this.toast(saveGame(game, localStorage) ? `Day ${day}. Game saved.` : `Day ${day}. Could not save.`, 'info'));
      }),
    ];
  }
  private toast(text: string, tone: string): void {
    const t = el('div', { class: `toast ${tone}`, text });
    this.toasts.append(t);
    while (this.toasts.children.length > 4) this.toasts.firstChild!.remove();
    setTimeout(() => t.remove(), tone === 'alert' ? 6000 : 3500);
    if (this.overlay) this.notice = text;
  }

  showOpening(line = 0): void {
    const { speaker, text } = OPENING_DIALOGUE[line];
    const last = line === OPENING_DIALOGUE.length - 1;
    let hasSave = false;
    try { hasSave = !!localStorage.getItem(SAVE_KEY); } catch { /* storage disabled */ }
    this.openMenu({
      title: speaker, speaker: speaker.toLowerCase(), text,
      options: [
        { label: last ? 'Start exploring' : 'Continue', run: () => { if (!last) this.showOpening(line + 1); return last ? null : this.menu; } },
        ...(hasSave && line === 0 ? [{ label: 'Load saved game', run: () => { this.load(); return null; } }] : []),
      ],
    });
  }
  private openMenu(menu: Menu): void {
    this.menu = menu;
    this.overlay = 'menu';
    this.render();
  }
  private choose(i: number): void {
    const option = this.menu?.options[i];
    if (!option || option.disabled) return;
    const before = this.menu;
    const next = option.run();
    if (this.game !== session.game) return;
    if (next) this.openMenu(next);
    else if (this.menu === before) this.close();
  }
  private close(): void {
    this.overlay = null;
    this.menu = null;
    this.notice = '';
    this.render();
  }
  private toggle(overlay: Exclude<Overlay, null | 'menu'>): void {
    if (this.overlay === overlay) return this.close();
    this.overlay = overlay;
    this.menu = null;
    this.notice = '';
    this.render();
  }
  private load(): void {
    const game = loadGame(localStorage);
    if (!game) return this.toast('No usable save found.', 'alert');
    this.swap(game);
    this.toast('Game loaded.', 'good');
  }
  private swap(game: GameState): void {
    session.game = game;
    session.fresh = false;
    this.bind(game);
    this.toasts.replaceChildren();
    this.close();
  }

  private startFurnitureMove(objectId: string): void {
    if (!this.game.beginFurnitureMove(objectId)) {
      this.toast('That furnishing is not ready to move.', 'alert');
      return;
    }
    this.close();
    this.toast('Choose an open tile in the same room to move it. Press Esc to cancel.', 'info');
  }
  private cancelFurniturePlacement(): void {
    if (!this.game.furniturePlacement) return;
    this.game.cancelFurniturePlacement();
    this.toast('Furniture placement cancelled.', 'info');
  }

  private render(): void {
    this.game.clock.isPaused = this.overlay !== null;
    this.releaseKeys();
    const refresh = () => this.render();
    const g = this.game;
    let panel: HTMLElement | null = null;
    if (this.overlay === 'menu') panel = dialoguePanel(this.menu!, (i) => this.choose(i), () => this.close());
    else if (this.overlay === 'survivors') panel = survivorPanel(g, refresh, this.notice, (id) => this.startFurnitureMove(id));
    else if (this.overlay === 'inventory') panel = inventoryPanel(g, refresh);
    else if (this.overlay === 'research') panel = researchPanel(g, refresh, this.notice);
    else if (this.overlay === 'pause')
      panel = el('section', { class: 'panel pause' },
        el('h2', { text: 'Paused' }),
        el('p', { text: isTouch ? 'Drag the stick to move. Use talks and interacts. Swing hits. Light keeps ghosts back. Eat from your Pack.' : 'Move WASD / arrows · Interact E · Swing Space · Hand torch F · Items 2–4' }),
        el('section', { class: 'audio-settings' },
          el('h3', { text: 'Sound' }),
          volumeControl('Music', this.audio.musicVolume, (value) => this.audio.setMusicVolume(value)),
          volumeControl('Sound effects', this.audio.effectsVolume, (value) => this.audio.setEffectsVolume(value)),
          el('p', { class: 'small', text: 'Original synthesized audio. Settings save in this browser.' }),
        ),
        el('div', { class: 'options' },
          el('button', { text: 'Resume', onClick: () => this.close() }),
          el('button', { text: 'Save game', onClick: () => { this.toast(saveGame(g, localStorage) ? 'Game saved.' : 'Could not save.', 'info'); this.close(); } }),
          el('button', { text: 'Load game', onClick: () => this.load() }),
          el('button', { text: 'New game', onClick: () => { this.swap(newGame()); this.showOpening(); } }),
        ));
    // Phones have no Esc key, so every panel carries its own way out.
    if (panel && this.overlay !== 'menu' && this.overlay !== 'pause')
      panel.prepend(el('button', { class: 'close', text: 'Close ✕', onClick: () => this.close() }));
    this.layer.replaceChildren(...(panel ? [panel] : []));
    this.layer.classList.toggle('open', !!panel);
  }

  private releaseKeys = (): void => {
    this.held.clear();
    this.touch?.reset();
    this.game.player.input = { x: 0, y: 0 };
  };
  private onKeyUp = (e: KeyboardEvent): void => {
    this.held.delete(e.code);
    this.steer();
  };
  private steer(): void {
    const input = { x: 0, y: 0 };
    for (const code of this.held) {
      input.x += MOVE[code][0];
      input.y += MOVE[code][1];
    }
    this.game.player.input = input;
  }
  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    this.audio.unlock();
    if (MOVE[e.code] || e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (MOVE[e.code]) {
      if (!this.overlay) { this.held.add(e.code); this.steer(); }
      return;
    }
    if (e.repeat) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
    if (e.code === 'Escape') {
      if (this.game.furniturePlacement) this.cancelFurniturePlacement();
      else this.overlay ? this.close() : this.toggle('pause');
    }
    else if (this.overlay === 'menu') {
      if (digit) this.choose(Number(digit) - 1);
      else if (e.code === 'Enter' || e.code === 'KeyE' || e.code === 'Space') this.menu!.options.length ? this.choose(0) : this.close();
    } else if (e.code === 'Tab') this.toggle('survivors');
    else if (e.code === 'KeyI') this.toggle('inventory');
    else if (e.code === 'KeyR') this.toggle('research');
    else if (this.overlay) return;
    else if (e.code === 'Space') { this.audio.play('attack'); this.game.playerAttack(); }
    else if (e.code === 'KeyE') this.interact();
    else if (e.code === 'KeyF') this.lightTorch();
    else if (digit) this.game.useItem(HOTBAR[Number(digit) - 1] ?? '');
  };

  private onPointerDown = (): void => { this.audio.unlock(); };
  private onClickCapture = (event: MouseEvent): void => {
    if (event.target instanceof Element && event.target.closest('button')) this.audio.play('select');
  };

  private lightTorch(): void {
    if (this.game.player.torchTime > 0) return;
    if (!this.game.useItem('handtorch')) this.toast('No hand torches. Make one at the workbench (1 wood, 1 cloth).', 'alert');
  }

  private interact(): void {
    if (this.overlay) return;
    const near = this.game.nearbyInteraction();
    if (near) {
      this.game.player.showInteraction();
      this.openMenu(near.open());
    }
  }

  update(): void {
    if (this.game !== session.game) this.bind(session.game);
    const g = this.game;
    const p = g.player;
    const inv = g.resources.player;
    this.placementControls.classList.toggle('active', !!g.furniturePlacement);
    this.prompt.show(this.overlay ? null : g.nearbyInteraction()?.label ?? null);
    this.touch?.setTorch(inv.count('handtorch'), p.torchTime);
    const risk = Object.entries(g.haul).map(([id, n]) => `${n} ${id}`).join(', ');
    const signature = [Math.ceil(p.torchTime), risk, g.exposed, g.ghostsNear, g.currentRegion.id, g.clock.currentDay, g.clock.format(), Math.round(p.health), Math.round(p.stamina), JSON.stringify(inv.items), g.threatActive()].join('|');
    if (signature === this.signature) return;
    this.signature = signature;
    this.stats.replaceChildren(
      el('strong', { text: g.currentRegion.name }),
      el('strong', { text: `Day ${g.clock.currentDay} · ${g.clock.format()} ${g.clock.isNight ? '☾' : '☀'}` }),
      meter('Health', p.health, '#c8554a'), meter('Stamina', p.stamina, '#8aa85a'),
      ...(p.torchTime > 0 ? [meter('Flame', p.torchTime, '#f7a13a', 30)] : []),
      ...(g.exposed ? [el('strong', { class: g.ghostsNear ? 'danger' : 'warning', text: g.ghostsNear ? 'Ghosts close!' : 'In the dark' })] : []),
      ...(risk ? [el('span', { class: 'warning', text: `At risk: ${risk}` })] : []),
      ...(g.threatActive() ? [el('strong', { class: 'danger', text: 'Ghost at the house!' })] : []),
    );
    this.supplies.replaceChildren(...['food', 'wood', 'stone', ...(inv.count('crystal') ? ['crystal'] : [])].map((id) => el('span', { text: `${ITEMS[id].name} ${inv.count(id)}` })));
    this.hotbar.replaceChildren(...HOTBAR.map((id, i) => {
      const dot = el('i', { class: 'dot' });
      dot.style.background = ITEMS[id].color;
      return el('button', { class: inv.count(id) ? (id === p.equippedWeapon ? 'equipped' : '') : 'empty', onClick: () => g.useItem(id) },
        el('kbd', { text: String(i + 1) }), dot, el('span', { text: `${ITEMS[id].name} ${inv.count(id)}` }));
    }));
  }
}
