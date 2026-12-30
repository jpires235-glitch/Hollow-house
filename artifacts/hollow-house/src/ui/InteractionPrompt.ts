import { isTouch } from '../config/device';
import { el } from './dom';

export class InteractionPrompt {
  readonly root = el('div', { class: 'prompt' });
  private current = '';
  show(label: string | null): void {
    if (label === this.current) return;
    this.current = label ?? '';
    this.root.replaceChildren();
    if (label) this.root.append(el('kbd', { text: isTouch ? 'Use' : 'E' }), el('span', { text: label }));
  }
}
