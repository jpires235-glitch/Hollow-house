import type { Vector2 } from '../core/types';
import { el } from './dom';

export interface TouchActions {
  move(input: Vector2): void;
  attack(): void;
  interact(): void;
  light(): void;
}
const RADIUS = 46;
const DEAD_ZONE = 0.25;

/** Thumb stick plus Swing and Use buttons. Each finger is tracked separately. */
export class TouchControls {
  readonly root: HTMLElement;
  private knob = el('i');
  private stick = el('div', { class: 'stick' }, this.knob);
  private pointer: number | null = null;
  private lamp = el('button', { class: 'lamp', text: 'Light' });

  constructor(private actions: TouchActions) {
    const swing = el('button', { class: 'swing', text: 'Swing' });
    const use = el('button', { class: 'use', text: 'Use' });
    this.root = el('div', { class: 'touch' }, this.stick, el('div', { class: 'actions' }, this.lamp, use, swing));
    // Stops scrolling, long-press menus and the delayed "ghost click" that would hit a freshly opened menu.
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.lamp.addEventListener('pointerdown', () => actions.light());
    swing.addEventListener('pointerdown', () => actions.attack());
    use.addEventListener('pointerup', () => actions.interact());
    this.stick.addEventListener('pointerdown', (e) => {
      this.pointer = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      this.drag(e);
    });
    this.stick.addEventListener('pointermove', (e) => { if (e.pointerId === this.pointer) this.drag(e); });
    for (const type of ['pointerup', 'pointercancel'] as const)
      this.stick.addEventListener(type, (e) => { if (e.pointerId === this.pointer) this.reset(); });
  }
  setTorch(count: number, seconds: number): void {
    const text = seconds > 0 ? `${Math.ceil(seconds)}s` : `Light ${count}`;
    if (this.lamp.textContent !== text) this.lamp.textContent = text;
  }
  private drag(e: PointerEvent): void {
    const box = this.stick.getBoundingClientRect();
    let x = (e.clientX - box.left - box.width / 2) / RADIUS;
    let y = (e.clientY - box.top - box.height / 2) / RADIUS;
    const length = Math.hypot(x, y);
    if (length > 1) { x /= length; y /= length; }
    this.knob.style.transform = `translate(${x * RADIUS}px, ${y * RADIUS}px)`;
    this.actions.move(length < DEAD_ZONE ? { x: 0, y: 0 } : { x, y });
  }
  reset(): void {
    this.pointer = null;
    this.knob.style.transform = '';
    this.actions.move({ x: 0, y: 0 });
  }
}
