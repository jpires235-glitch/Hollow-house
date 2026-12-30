import { STARTING_ITEMS, type Recipe } from '../data/items';

export class Inventory {
  items: Record<string, number>;
  constructor(initial: Record<string, number> = {}, public capacity = 120) {
    this.items = { ...initial };
  }
  count(id: string): number { return this.items[id] ?? 0; }
  get total(): number { return Object.values(this.items).reduce((a, b) => a + b, 0); }
  /** Returns how many actually fit. */
  add(id: string, amount: number): number {
    const added = Math.max(0, Math.min(amount, this.capacity - this.total));
    if (added) this.items[id] = this.count(id) + added;
    return added;
  }
  remove(id: string, amount = 1): boolean {
    if (amount === 0) return true;
    if (amount < 0) return false;
    if (this.count(id) < amount) return false;
    this.items[id] -= amount;
    if (this.items[id] === 0) delete this.items[id];
    return true;
  }
  transfer(to: Inventory, id: string, amount: number): number {
    const moved = to.add(id, Math.min(amount, this.count(id)));
    if (moved) this.remove(id, moved);
    return moved;
  }
  canAfford(cost: Record<string, number>): boolean {
    return Object.entries(cost).every(([id, n]) => this.count(id) >= n);
  }
}

export class ResourceManager {
  player = new Inventory(STARTING_ITEMS);
  storage = new Inventory({}, 400);

  /** Ingredients come from the pack first, then the storage chest. */
  canCraft(recipe: Recipe): boolean {
    return Object.entries(recipe.cost).every(([id, n]) => this.player.count(id) + this.storage.count(id) >= n) &&
      (recipe.output === 'barricade' ||
        this.player.capacity - this.player.total + this.storage.capacity - this.storage.total >= recipe.amount);
  }
  craft(recipe: Recipe): boolean {
    if (!this.canCraft(recipe)) return false;
    for (const [id, n] of Object.entries(recipe.cost)) {
      const fromPack = Math.min(n, this.player.count(id));
      this.player.remove(id, fromPack);
      this.storage.remove(id, n - fromPack);
    }
    if (recipe.output !== 'barricade') {
      const addedToPack = this.player.add(recipe.output, recipe.amount);
      if (addedToPack < recipe.amount) this.storage.add(recipe.output, recipe.amount - addedToPack);
    }
    return true;
  }
  /** Shared supplies come from storage first, then the pack, including split stacks. */
  takeShared(id: string, n = 1): boolean {
    if (this.shared(id) < n) return false;
    const fromStorage = Math.min(n, this.storage.count(id));
    if (fromStorage) this.storage.remove(id, fromStorage);
    const fromPack = n - fromStorage;
    if (fromPack) this.player.remove(id, fromPack);
    return true;
  }
  shared(id: string): number { return this.player.count(id) + this.storage.count(id); }
  canAffordShared(cost: Record<string, number>): boolean {
    return Object.entries(cost).every(([id, amount]) => this.shared(id) >= amount);
  }
  takeSharedCost(cost: Record<string, number>): boolean {
    if (!this.canAffordShared(cost)) return false;
    for (const [id, amount] of Object.entries(cost)) this.takeShared(id, amount);
    return true;
  }
}
