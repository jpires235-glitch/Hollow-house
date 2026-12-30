import type { EventBus } from '../core/EventBus';
import type { SkillType } from '../core/types';
import { BOOKS, type BookData } from '../data/books';

export interface ResearchState {
  progress: Record<string, number>;
  completed: string[];
  assignments: Record<string, string>;
  discovered?: string[];
  /** Number of physical copies collected, including the first discovered copy. */
  copies?: Record<string, number>;
}

export const researchRate = (skill: number, efficiencyBonus = 0): number => 1 + skill * 0.25 + efficiencyBonus;

export class ResearchManager {
  state: ResearchState;
  constructor(private bus: EventBus, readonly books: BookData[] = BOOKS) {
    const discovered = books.filter((book) => !book.requiresDiscovery).map((book) => book.id);
    this.state = {
      progress: {}, completed: [], assignments: {}, discovered,
      copies: Object.fromEntries(discovered.map((id) => [id, 1])),
    };
  }

  book(id: string): BookData | undefined { return this.books.find((b) => b.id === id); }
  availableBooks(): BookData[] {
    return this.books.filter((book) => !book.requiresDiscovery || this.isDiscovered(book.id));
  }
  isDiscovered(id: string): boolean {
    const book = this.book(id);
    return !!book && (!book.requiresDiscovery || (this.state.discovered ?? []).includes(id));
  }
  discover(id: string): boolean {
    const book = this.book(id);
    if (!book || !book.requiresDiscovery) return false;
    if (this.isDiscovered(id)) {
      this.state.copies ??= {};
      this.state.copies[id] = (this.state.copies[id] ?? 1) + 1;
      if (!this.isComplete(id)) {
        this.state.progress[id] = Math.min(book.researchDuration, (this.state.progress[id] ?? 0) + book.researchDuration * 0.2);
        if (this.state.progress[id] >= book.researchDuration) this.complete(id);
      }
      return true;
    }
    this.state.discovered ??= [];
    this.state.discovered.push(id);
    this.state.copies ??= {};
    this.state.copies[id] = 1;
    return true;
  }
  copyCount(id: string): number {
    return this.isDiscovered(id) ? Math.max(1, this.state.copies?.[id] ?? 1) : 0;
  }
  isComplete(id: string): boolean { return this.state.completed.includes(id); }
  isUnlocked(unlockId: string): boolean {
    return this.books.some((b) => this.isComplete(b.id) && b.unlockIds.includes(unlockId));
  }
  /** Each studied skill book adds a small, stackable work-efficiency bonus. */
  skillEfficiencyBonus(skill: SkillType): number {
    return this.books.reduce((bonus, book) =>
      bonus + (this.isComplete(book.id) && book.skillUnlocks?.includes(skill) ? 0.1 : 0), 0);
  }
  percent(id: string): number {
    const b = this.book(id);
    return !b ? 0 : this.isComplete(id) ? 100 : Math.floor(((this.state.progress[id] ?? 0) / b.researchDuration) * 100);
  }
  assign(bookId: string, researcherId: string): boolean {
    if (!this.isDiscovered(bookId) || this.isComplete(bookId)) return false;
    this.state.assignments[researcherId] = bookId;
    return true;
  }
  unassign(researcherId: string): void { delete this.state.assignments[researcherId]; }
  /** Call with game minutes of actual study. Returns true when the book is finished. */
  advance(researcherId: string, skill: number, minutes: number, efficiencyBonus = 0): boolean {
    const book = this.book(this.state.assignments[researcherId] ?? '');
    if (!book || this.isComplete(book.id)) return false;
    const next = (this.state.progress[book.id] ?? 0) + minutes * researchRate(skill, efficiencyBonus);
    this.state.progress[book.id] = Math.min(next, book.researchDuration);
    if (next < book.researchDuration) return false;
    this.complete(book.id);
    return true;
  }
  restore(state: ResearchState): void {
    const discovered = state.discovered ?? this.books.filter((book) => !book.requiresDiscovery).map((book) => book.id);
    this.state = {
      ...state,
      progress: { ...state.progress },
      completed: [...state.completed],
      assignments: { ...state.assignments },
      discovered: [...discovered],
      copies: {
        ...Object.fromEntries(discovered.map((id) => [id, 1])),
        ...(state.copies ?? {}),
      },
    };
  }
  private complete(id: string): void {
    if (this.isComplete(id)) return;
    this.state.completed.push(id);
    this.bus.emit('ResearchCompletedEvent', { bookId: id });
    for (const [researcherId, bookId] of Object.entries(this.state.assignments))
      if (bookId === id) this.unassign(researcherId);
  }
}
