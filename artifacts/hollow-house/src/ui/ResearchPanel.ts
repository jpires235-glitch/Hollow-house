import type { GameState } from '../core/GameState';
import { RECIPES } from '../data/items';
import { el, meter } from './dom';

export function researchPanel(game: GameState, refresh: () => void, notice: string): HTMLElement {
  const books = game.research.availableBooks();
  const skillNames: Record<string, string> = { construction: 'Construction', combat: 'Combat', farming: 'Farming', research: 'Research' };
  const outcomeText = (book: typeof books[number]): string[] => {
    const skills = (book.skillUnlocks ?? []).map((skill) => `${skillNames[skill]} know-how (+10% work efficiency)`);
    const recipeNames = book.unlockIds.flatMap((id) => RECIPES.filter((recipe) => recipe.unlock === id).map((recipe) => recipe.name));
    const otherUnlocks = book.unlockIds.filter((id) => !RECIPES.some((recipe) => recipe.unlock === id)).map((id) => id.replace(/_/g, ' '));
    return [...skills, ...recipeNames, ...otherUnlocks];
  };
  const renderBook = (book: typeof books[number]) => {
    const readerId = Object.entries(game.research.state.assignments).find(([, id]) => id === book.id)?.[0];
    const complete = game.research.isComplete(book.id);
    const copies = game.research.copyCount(book.id);
    const status = complete ? 'Research completed'
      : readerId ? `Being studied by ${game.survivor(readerId).data.name}` : 'Owned · ready to study';
    const outcomes = outcomeText(book);
    return el('article', { class: 'card' },
      el('p', { class: 'small', text: `${book.category} book · ${status} · ${copies} ${copies === 1 ? 'copy' : 'copies'}` }),
      el('h3', { text: book.title }),
      el('p', { text: book.description }),
      meter(complete ? 'Research complete' : 'Study progress', game.research.percent(book.id), '#c9a24a'),
      el('p', { class: 'small', text: outcomes.length ? `Unlocks: ${outcomes.join(' · ')}` : 'Records household history.' }),
      el('p', { class: 'small', text: copies > 1 ? 'Extra copies add 20% study progress while research is unfinished.' : '' }),
      el('div', { class: 'tasks' }, ...(complete ? [] : game.survivors.map((survivor) =>
        el('button', {
          text: `Ask ${survivor.data.name} to study`,
          onClick: () => { game.assign(survivor.id, 'RESEARCH', 'reading_desk', book.id); refresh(); },
        })))),
    );
  };
  const studyingIds = new Set(Object.values(game.research.state.assignments));
  const completed = books.filter((book) => game.research.isComplete(book.id));
  const studying = books.filter((book) => !game.research.isComplete(book.id) && studyingIds.has(book.id));
  const ready = books.filter((book) => !game.research.isComplete(book.id) && !studyingIds.has(book.id));
  const group = (title: string, list: typeof books) => el('section', {},
    el('h3', { text: `${title} (${list.length})` }),
    list.length ? el('div', { class: 'cards' }, ...list.map(renderBook)) : el('p', { class: 'small', text: 'None yet.' }),
  );
  return el('section', { class: 'panel wide' },
    el('h2', { text: 'Research (R)' }),
    el('p', { class: 'notice', text: notice }),
    group('Owned and ready to study', ready),
    group('Being studied', studying),
    group('Completed research', completed),
  );
}
