import { BUILD_YARD, CONSTRUCTION_PLANS, EMPTY_STOCKPILE_TARGETS, planTileCandidates } from '../data/homestead';
import type { ConstructionPlan } from '../data/homestead';
import type { ObjectDefinition, InteractiveObject } from '../entities/InteractiveObject';
import { InteractiveObject as InteractiveWorldObject } from '../entities/InteractiveObject';
import type { EntityManager } from '../core/EntityManager';
import type { EventBus } from '../core/EventBus';
import type { Vector2 } from '../core/types';
import { TILE } from '../config/Constants';
import type { InteractableRegistry } from '../world/InteractableRegistry';
import type { CollisionGrid } from '../world/CollisionGrid';
import { ROOMS, roomAt } from '../world/RoomManager';
import type { ResourceManager } from './ResourceManager';
import type { ResearchManager } from './ResearchManager';
import type { Player } from '../entities/Player';
import type { Survivor } from '../entities/Survivor';

export interface HomesteadWorld {
  grid: CollisionGrid;
  entities: EntityManager;
  registry: InteractableRegistry;
  resources: ResourceManager;
  research: ResearchManager;
  player: Player;
  survivors: Survivor[];
  bus: EventBus;
  say: (text: string, tone?: 'info' | 'good' | 'alert') => void;
}

/** Land clearing, timber production, construction, and simple stockpile goals. */
export class HomesteadManager {
  readonly stockpileTargets = { ...EMPTY_STOCKPILE_TARGETS };

  constructor(private readonly world: HomesteadWorld) {}

  plan(id: string): ConstructionPlan | undefined { return CONSTRUCTION_PLANS.find((entry) => entry.id === id); }
  plans(): readonly ConstructionPlan[] { return CONSTRUCTION_PLANS; }

  projectSummary(): string[] {
    const trees = this.world.registry.all().filter((object) => object.objectType === 'Tree');
    const cleared = trees.filter((tree) => tree.metadata.cleared === true).length;
    const lines = [`Property clearing · ${cleared}/${trees.length} trees cleared`];
    for (const plan of CONSTRUCTION_PLANS) {
      const project = this.projectObject(plan);
      if (plan.furnishingId && !this.isPlanStarted(plan) && !this.isPlanComplete(plan)) continue;
      if (this.isPlanComplete(plan)) lines.push(`${plan.name} · complete`);
      else if (project) lines.push(`${plan.name} · ${Math.floor(this.projectProgress(project) / plan.requiredWork * 100)}% built`);
      else lines.push(`${plan.name} · ${!plan.researchUnlock || this.world.research.isUnlocked(plan.researchUnlock)
        ? 'available at the workbench'
        : this.world.research.isDiscovered('practical_carpentry') ? 'research The Practical Carpenter' : 'find The Practical Carpenter at the hardware store'}`);
    }
    lines.push(`Timber · ${this.world.resources.shared('log')} logs, ${this.world.resources.storage.count('plank')} stored planks`);
    return lines;
  }

  setStockpileTarget(item: string, amount: number): void {
    if (!(item in this.stockpileTargets)) return;
    this.stockpileTargets[item] = Math.max(0, Math.min(200, Math.round(amount)));
  }

  isBelowStockpileTarget(item: string): boolean {
    const target = this.stockpileTargets[item];
    return target !== undefined && this.world.resources.storage.count(item) < target;
  }

  canChop(tree: InteractiveObject): boolean {
    return tree.objectType === 'Tree' && tree.built && tree.metadata.cleared !== true &&
      this.world.resources.shared('axe_basic') + this.world.resources.shared('axe_iron') > 0;
  }

  chop(treeId: string, damage: number): { felled: boolean; remaining: number } | null {
    const tree = this.world.registry.get(treeId);
    if (!tree || !this.canChop(tree)) return null;
    const health = Math.max(0, Number(tree.metadata.health) - damage);
    tree.metadata.health = health;
    if (health > 0) return { felled: false, remaining: health };

    tree.metadata.health = 0;
    tree.metadata.cleared = true;
    this.setObjectBlocking(tree, false);
    const firstTile = this.dropTile(tree.tile, { x: 1, y: 0 });
    const secondTile = this.dropTile(tree.tile, { x: -1, y: 0 });
    const logs = Number(tree.metadata.logs) || 1;
    const branches = Number(tree.metadata.branches) || 1;
    this.addDrop(`drop_${tree.id}_logs`, tree.name + ' logs', 'log', logs, firstTile);
    this.addDrop(`drop_${tree.id}_branches`, tree.name + ' branches', 'branch', branches, secondTile);
    this.world.bus.emit('TreeFelledEvent', { treeId: tree.id, logs, branches });
    this.world.say(`${tree.name} fell. Collect the logs and branches.`, 'good');
    return { felled: true, remaining: 0 };
  }

  removeStump(treeId: string): boolean {
    const tree = this.world.registry.get(treeId);
    if (!tree || tree.objectType !== 'Tree' || tree.metadata.cleared !== true || tree.metadata.stumpRemoved === true) return false;
    tree.metadata.stumpRemoved = true;
    this.addDrop(`drop_${tree.id}_stump`, 'Removed tree stump', 'branch', 1, tree.tile);
    this.world.bus.emit('StumpRemovedEvent', { treeId });
    return true;
  }

  findBuildTile(plan: ConstructionPlan): Vector2 | null {
    if (plan.furnishingId) {
      const object = this.world.registry.get(plan.furnishingId);
      const room = ROOMS.find((entry) => entry.id === plan.requiredRoom);
      if (!object || object.built || object.metadata.constructionStarted === true || !room) return null;
      const preferred = object.tile;
      const candidates = [preferred];
      for (let y = room.y; y <= room.y + room.h - plan.height; y++)
        for (let x = room.x; x <= room.x + room.w - plan.width; x++)
          if (x !== preferred.x || y !== preferred.y) candidates.push({ x, y });
      return candidates.find((tile) => this.canPlaceAt(plan, tile)) ?? null;
    }
    for (const tile of planTileCandidates(plan)) if (this.canPlaceAt(plan, tile)) return tile;
    return null;
  }

  canPlaceAt(plan: ConstructionPlan, tile: Vector2): boolean {
    const x = Math.floor(tile.x);
    const y = Math.floor(tile.y);
    const { width, height } = plan;
    const furnishing = plan.furnishingId ? this.world.registry.get(plan.furnishingId) : undefined;
    if (plan.furnishingId && (!furnishing || furnishing.built || furnishing.metadata.constructionStarted === true)) return false;
    const room = plan.requiredRoom ? ROOMS.find((entry) => entry.id === plan.requiredRoom) : undefined;
    if (plan.requiredRoom) {
      if (!room || x < room.x || y < room.y || x + width > room.x + room.w || y + height > room.y + room.h) return false;
    } else {
      const yard = BUILD_YARD;
      if (x < yard.x || y < yard.y || x + width > yard.x + yard.width || y + height > yard.y + yard.height) return false;
    }
    for (let ty = y; ty < y + height; ty++)
      for (let tx = x; tx < x + width; tx++) {
        if (plan.requiredRoom && roomAt({ x: tx, y: ty })?.id !== plan.requiredRoom) return false;
        if (!this.world.grid.isWalkable(tx, ty)) return false;
        if (this.world.registry.all().some((object) => object.id !== furnishing?.id &&
          (object.built || object.metadata.constructionStarted === true) &&
          tx >= object.tile.x && tx < object.tile.x + object.w && ty >= object.tile.y && ty < object.tile.y + object.h)) return false;
        const occupied = [this.world.player, ...this.world.survivors].some((actor) => {
          const actorTile = { x: Math.floor(actor.position.x / TILE), y: Math.floor(actor.position.y / TILE) };
          return actorTile.x === tx && actorTile.y === ty;
        });
        if (occupied) return false;
      }
    return true;
  }

  startConstruction(planId: string, tile: Vector2): InteractiveObject | null {
    const plan = this.plan(planId);
    if (!plan || this.isPlanStarted(plan) || this.isPlanComplete(plan) ||
      (plan.researchUnlock && !this.world.research.isUnlocked(plan.researchUnlock)) || !this.canPlaceAt(plan, tile) ||
      !this.world.resources.canAffordShared(plan.cost)) return null;
    if (!this.world.resources.takeSharedCost(plan.cost)) return null;
    if (plan.furnishingId) {
      const furnishing = this.world.registry.get(plan.furnishingId);
      if (!furnishing) return null;
      furnishing.moveToTile(tile);
      furnishing.metadata.built = false;
      furnishing.metadata.constructionStarted = true;
      furnishing.metadata.planId = plan.id;
      furnishing.metadata.progress = 0;
      furnishing.metadata.requiredWork = plan.requiredWork;
      furnishing.metadata.completed = false;
      if (furnishing.blocking)
        for (let y = 0; y < furnishing.h; y++)
          for (let x = 0; x < furnishing.w; x++)
            this.world.grid.setBlocked(furnishing.tile.x + x, furnishing.tile.y + y, true, furnishing.id);
      for (const survivor of this.world.survivors) survivor.needsDecision = true;
      this.world.bus.emit('ConstructionStartedEvent', { siteId: furnishing.id, planId: plan.id });
      this.world.say(`${plan.name} worksite started. Interact with it or assign a survivor a Construct task in the Household Overview.`, 'good');
      return furnishing;
    }
    const def: ObjectDefinition = {
      id: `building_${plan.id}`,
      type: 'ConstructionSite',
      name: plan.name,
      tile,
      w: plan.width,
      h: plan.height,
      blocking: true,
      dynamic: true,
      metadata: { planId: plan.id, progress: 0, requiredWork: plan.requiredWork, completed: false, built: true },
    };
    const site = this.addDynamicObject(def);
    this.world.bus.emit('ConstructionStartedEvent', { siteId: site.id, planId: plan.id });
    this.world.say(`${plan.name} site started. Assign a survivor or work on it yourself.`, 'good');
    return site;
  }

  addConstructionWork(siteId: string, amount: number): boolean {
    const site = this.world.registry.get(siteId);
    const plan = site && this.planForObject(site);
    if (!site || !plan || !this.isConstructionTarget(siteId) || site.metadata.completed === true) return false;
    const progress = Math.min(plan.requiredWork, this.projectProgress(site) + Math.max(0, amount));
    site.metadata.progress = progress;
    if (progress < plan.requiredWork) return false;
    site.metadata.progress = plan.requiredWork;
    site.metadata.completed = true;
    if (plan.furnishingId) {
      site.metadata.built = true;
      site.metadata.constructionStarted = false;
      delete site.metadata.buildProgress;
      delete site.metadata.requiredWork;
    } else {
      for (let y = 0; y < site.h; y++)
        for (let x = 0; x < site.w; x++) this.world.grid.setBlocked(site.tile.x + x, site.tile.y + y, true, site.id);
    }
    if (plan.id === 'woodshed') this.world.resources.storage.capacity += 150;
    this.world.bus.emit('BuildingCompletedEvent', { siteId: site.id, planId: plan.id });
    this.world.say(`${plan.name} is ready.`, 'good');
    return true;
  }

  processLogs(siteId: string): boolean {
    const site = this.world.registry.get(siteId);
    if (!site || site.objectType !== 'ConstructionSite' || site.metadata.planId !== 'sawmill' || site.metadata.completed !== true ||
      !this.world.resources.canAffordShared({ log: 2 }) || this.world.resources.storage.total + 3 > this.world.resources.storage.capacity) return false;
    if (!this.world.resources.takeSharedCost({ log: 2 })) return false;
    this.world.resources.storage.add('plank', 3);
    this.world.bus.emit('ResourcesProcessedEvent', { stationId: site.id, input: 'log', inputAmount: 2, output: 'plank', outputAmount: 3 });
    this.world.say('The sawmill turned two logs into three lumber planks.', 'good');
    return true;
  }

  restore(): void {
    const completedSheds = this.world.registry.all().filter((object) =>
      object.objectType === 'ConstructionSite' && object.metadata.planId === 'woodshed' && object.metadata.completed === true).length;
    this.world.resources.storage.capacity = 400 + completedSheds * 150;
  }

  isConstructionTarget(objectId: string): boolean {
    const object = this.world.registry.get(objectId);
    if (!object) return false;
    if (object.objectType === 'ConstructionSite')
      return !!this.plan(String(object.metadata.planId)) && object.metadata.completed !== true;
    const plan = CONSTRUCTION_PLANS.find((entry) => entry.furnishingId === object.id);
    return !!plan && object.metadata.constructionStarted === true && !object.built;
  }

  isPlanStarted(plan: ConstructionPlan): boolean {
    const object = this.projectObject(plan);
    return !!object && (plan.furnishingId
      ? object.metadata.constructionStarted === true && !object.built
      : object.objectType === 'ConstructionSite' && object.metadata.completed !== true);
  }

  isPlanComplete(plan: ConstructionPlan): boolean {
    const object = this.projectObject(plan);
    return !!object && (plan.furnishingId ? object.built : object.metadata.completed === true);
  }

  planProgress(plan: ConstructionPlan): number {
    const object = this.projectObject(plan);
    return object ? Math.floor(this.projectProgress(object) / Math.max(1, plan.requiredWork) * 100) : 0;
  }

  private projectObject(plan: ConstructionPlan): InteractiveObject | undefined {
    if (plan.furnishingId) return this.world.registry.get(plan.furnishingId);
    return this.world.registry.all().find((object) =>
      object.objectType === 'ConstructionSite' && object.metadata.planId === plan.id);
  }

  private planForObject(object: InteractiveObject): ConstructionPlan | undefined {
    return this.plan(String(object.metadata.planId)) ??
      CONSTRUCTION_PLANS.find((entry) => entry.furnishingId === object.id);
  }

  private projectProgress(object: InteractiveObject): number {
    return Number(object.metadata.progress ?? object.metadata.buildProgress ?? 0);
  }

  private dropTile(origin: Vector2, offset: Vector2): Vector2 {
    const candidate = { x: origin.x + offset.x, y: origin.y + offset.y };
    return this.world.grid.nearestWalkable(candidate, candidate) ?? origin;
  }

  private addDrop(id: string, name: string, item: string, amount: number, tile: Vector2): void {
    if (this.world.registry.get(id)) return;
    this.addDynamicObject({
      id, type: 'ResourcePile', name, tile, blocking: false, dynamic: true,
      metadata: { item, amount, stock: 1, persistent: true },
    });
  }

  private addDynamicObject(def: ObjectDefinition): InteractiveObject {
    const object = this.world.entities.add(new InteractiveWorldObject(def));
    this.world.registry.register(object);
    if (object.blocking)
      for (let y = 0; y < object.h; y++)
        for (let x = 0; x < object.w; x++) this.world.grid.setBlocked(object.tile.x + x, object.tile.y + y, true, object.id);
    return object;
  }

  private setObjectBlocking(object: InteractiveObject, blocked: boolean): void {
    for (let y = 0; y < object.h; y++)
      for (let x = 0; x < object.w; x++)
        this.world.grid.setBlocked(object.tile.x + x, object.tile.y + y, blocked, object.id);
  }
}
