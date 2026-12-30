import type { Menu } from '../core/GameState';
import { drawCharacter } from '../render/SpriteFactory';
import { isTouch } from '../config/device';
import { el } from './dom';

export const portrait = (id: string): HTMLCanvasElement => {
  const c = drawCharacter(id, 'idle', 'down', 0);
  c.className = 'portrait';
  return c;
};

export function dialoguePanel(menu: Menu, choose: (index: number) => void, close: () => void): HTMLElement {
  return el('section', { class: 'panel dialogue' },
    ...(menu.speaker ? [portrait(menu.speaker)] : []),
    el('div', { class: 'body' },
      el('h2', { text: menu.title }),
      el('p', { text: menu.text }),
      el('div', { class: 'options' },
        ...menu.options.map((o, i) => el('button', { disabled: o.disabled, onClick: () => choose(i) }, el('kbd', { text: String(i + 1) }), o.label)),
        el('button', { class: 'ghost', text: isTouch ? 'Close' : 'Close (Esc)', onClick: close }),
      ),
    ),
  );
}
