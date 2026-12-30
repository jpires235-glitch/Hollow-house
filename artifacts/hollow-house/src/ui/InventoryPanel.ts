import type { GameState } from '../core/GameState';
import { ITEMS } from '../data/items';
import { el } from './dom';

export function inventoryPanel(game: GameState, refresh: () => void): HTMLElement {
  const inv = game.resources.player;
  const rows = Object.entries(inv.items).map(([id, count]) => {
    const item = ITEMS[id];
    const dot = el('i', { class: 'dot' });
    dot.style.background = item.color;
    const usable = id === 'food' || id === 'bandage' || id === 'stew' || id === 'porridge';
    return el('li', {}, dot, el('strong', { text: `${item.name} × ${count}` }), el('span', { text: item.description }),
      ...(usable ? [el('button', { text: 'Use', onClick: () => { game.useItem(id); refresh(); } })] : []));
  });
  const stored = Object.entries(game.resources.storage.items).map(([id, n]) => `${ITEMS[id].name} ${n}`).join(', ');
  const stockpiles = Object.entries(game.homestead.stockpileTargets).map(([id, target]) => el('div', { class: 'stockpile-row' },
    el('span', { text: `${ITEMS[id].name}: ${game.resources.storage.count(id)} / ${target}` }),
    el('button', { text: '−5', disabled: target === 0, onClick: () => { game.homestead.setStockpileTarget(id, target - 5); refresh(); } }),
    el('button', { text: '+5', disabled: target >= 200, onClick: () => { game.homestead.setStockpileTarget(id, target + 5); refresh(); } }),
  ));
  return el('section', { class: 'panel' },
    el('h2', { text: 'Backpack (I)' }),
    el('p', { text: `Carrying ${inv.total}/${inv.capacity}. Equipped: ${ITEMS[game.player.equippedWeapon].name}.` }),
    el('ul', { class: 'items' }, ...rows),
    el('p', { class: 'small', text: `Storage chest: ${stored || 'empty'}` }),
    el('h3', { text: 'Stockpile goals' }),
    el('p', { class: 'small', text: 'Survivors can gather these materials into shared storage while it is below target.' }),
    el('div', { class: 'stockpile-goals' }, ...stockpiles),
  );
}
