import { SAVE_KEY, SAVE_VERSION, TILE } from '../config/Constants';
import { Ghost, type GhostState } from '../entities/Ghost';
import { Door } from '../world/Door';
import type { RelationshipLogEntry } from '../simulation/RelationshipManager';
import type { ResearchState } from '../simulation/ResearchManager';
import type { Task } from '../simulation/TaskManager';
import type { WorldEventManager } from '../simulation/WorldEventManager';
import { InteractiveObject, type ObjectType } from '../entities/InteractiveObject';
import { GameState } from './GameState';
import { type Facing, type SurvivorData, type SurvivorMemory, type Vector2 } from './types';

export interface SavedPet {
  id: string;
  species: 'dog' | 'cat' | 'rabbit';
  position: Vector2;
  hunger: number;
  energy: number;
  affection: Record<string, number>;
  favoriteSurvivorId: string;
}

export interface SaveData {
  version: number;
  day: number;
  minute: number;
  player: { position: Vector2; health: number; stamina: number; facing: Facing; torchTime?: number };
  survivors: (SurvivorData & { following: boolean })[];
  inventory: { player: Record<string, number>; storage: Record<string, number> };
  tasks: Task[];
  relationships: { log: RelationshipLogEntry[] };
  research: ResearchState;
  world: {
    events: ReturnType<WorldEventManager['serialize']>;
    daily: Record<string, number>;
    haul?: Record<string, number>;
    ghost: { position: Vector2; health: number; maxHealth: number; behaviorState: GhostState; age: number } | null;
  };
  objects: {
    id: string; tile?: Vector2; durability: number; metadata: Record<string, string | number | boolean>;
    isOpen?: boolean; bracing?: number; dynamic?: boolean; objectType?: ObjectType; name?: string;
    w?: number; h?: number; blocking?: boolean; isInteractable?: boolean;
  }[];
  pets?: SavedPet[];
  homestead?: { stockpileTargets: Record<string, number> };
}
export type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>;

export function serialize(game: GameState): SaveData {
  const { ghost, player } = game;
  return structuredClone({
    version: SAVE_VERSION,
    day: game.clock.currentDay,
    minute: game.clock.currentMinute,
    player: { position: player.position, health: player.health, stamina: player.stamina, facing: player.facing, torchTime: player.torchTime },
    survivors: game.survivors.map((s) => s.serialize() as unknown as SaveData['survivors'][number]),
    inventory: { player: game.resources.player.items, storage: game.resources.storage.items },
    tasks: game.tasks.tasks,
    relationships: { log: game.relationships.log },
    research: game.research.state,
    world: {
      events: game.events.serialize(),
      daily: game.daily,
      haul: game.haul,
      ghost: ghost && { position: ghost.position, health: ghost.health, maxHealth: ghost.maxHealth, behaviorState: ghost.behaviorState, age: ghost.age },
    },
    objects: game.registry.all().map((o) => o.serialize() as SaveData['objects'][number]),
    pets: game.pets.list().map((pet) => pet.serialize() as SavedPet),
    homestead: { stockpileTargets: { ...game.homestead.stockpileTargets } },
  });
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPercent = (v: unknown): v is number => isNumber(v) && v >= 0 && v <= 100;
const SKILLS = ['construction', 'combat', 'farming', 'research'] as const;
const isSkillProgress = (v: unknown): boolean =>
  isObject(v) && SKILLS.every((skill) => isNumber(v[skill]) && v[skill] >= 0 && v[skill] < 100);
const isPoint = (v: unknown) => isObject(v) && isNumber(v.x) && isNumber(v.y);
const MEMORY_KINDS = new Set(['shared_recreation', 'ghost_emergency', 'homestead_project', 'ruin_expedition']);
const isSurvivorMemory = (v: unknown): v is SurvivorMemory =>
  isObject(v) && typeof v.kind === 'string' && MEMORY_KINDS.has(v.kind) &&
  isNumber(v.day) && Number.isInteger(v.day) && isNumber(v.minute) && Number.isInteger(v.minute) &&
  v.minute >= 0 && v.minute < 1440 && typeof v.text === 'string' && v.text.length > 0 && v.text.length <= 160 &&
  (v.relatedSurvivorId === null || typeof v.relatedSurvivorId === 'string');
const isSurvivorMemories = (v: unknown): v is SurvivorMemory[] =>
  Array.isArray(v) && v.every(isSurvivorMemory);
const DYNAMIC_OBJECT_TYPES = new Set(['ConstructionSite', 'ResourcePile']);
const RELOCATED_WORLD_OBJECTS = new Set([
  'forest_logs', 'forest_stump', 'forest_berries',
  'store_stone', 'store_cloth', 'store_shelves',
  'crystal_altar', 'crystal_nook',
  'chapel_offering_bowl', 'chapel_candle_box', 'chapel_caretaker_basket',
  'library_supply_crate', 'library_first_aid', 'library_pantry', 'library_librarian_journal', 'library_readers_lunch',
  'hardware_carpentry_book', 'hardware_metal_scrap', 'hardware_tool_roll', 'hardware_lumber_rack', 'hardware_lunch_tin',
]);
const HOBBIES = new Set(['reading', 'music', 'gardening', 'cooking', 'drawing', 'woodworking', 'games', 'socializing', 'exploration', 'animal_care']);
const isHobby = (v: unknown): boolean => typeof v === 'string' && HOBBIES.has(v);
const isBoredomComponent = (v: unknown): boolean =>
  isObject(v) && isPercent(v.boredom) && isPercent(v.entertainment) &&
  Array.isArray(v.favoriteHobbies) && v.favoriteHobbies.every(isHobby) &&
  Array.isArray(v.dislikedHobbies) && v.dislikedHobbies.every(isHobby) &&
  (v.currentActivity === null || isHobby(v.currentActivity)) &&
  isNumber(v.lastActivityTime) && isNumber(v.consecutiveWorkMinutes) &&
  Array.isArray(v.preferredSocialPartners) && v.preferredSocialPartners.every((id) => typeof id === 'string') &&
  (v.activityObjectId === null || typeof v.activityObjectId === 'string') &&
  isNumber(v.activityProgressMinutes) &&
  (v.activityPartnerId === null || typeof v.activityPartnerId === 'string') &&
  typeof v.activityStarted === 'boolean' &&
  (v.manualActivity === null || isHobby(v.manualActivity)) &&
  (v.manualActivityTargetId === null || typeof v.manualActivityTargetId === 'string') &&
  typeof v.recentComment === 'string' && isNumber(v.inactiveMinutes) &&
  isNumber(v.lastRequestDay) &&
  (v.lastCompletedHobby === null || isHobby(v.lastCompletedHobby)) &&
  (v.recreationCooldownUntil === undefined || isNumber(v.recreationCooldownUntil));

export function validateSave(data: unknown): data is SaveData {
  if (!isObject(data) || data.version !== SAVE_VERSION) return false;
  const { player, survivors, inventory, research, world, relationships } = data;
  return isNumber(data.day) && isNumber(data.minute) &&
    isObject(player) && isPoint(player.position) && isNumber(player.health) &&
     Array.isArray(survivors) && survivors.every((s) => isObject(s) && typeof s.id === 'string' && isPoint(s.position) && isNumber(s.respect) && isNumber(s.affection) && Array.isArray(s.schedule) &&
         (s.boredom === undefined || isBoredomComponent(s.boredom)) &&
         (s.skillProgress === undefined || isSkillProgress(s.skillProgress)) &&
        (s.memories === undefined || isSurvivorMemories(s.memories))) &&
    isObject(inventory) && isObject(inventory.player) && isObject(inventory.storage) &&
     Array.isArray(data.tasks) && Array.isArray(data.objects) && data.objects.every((object) =>
       isObject(object) && typeof object.id === 'string' && isObject(object.metadata) &&
       (object.dynamic !== true || typeof object.name === 'string' && typeof object.objectType === 'string' &&
         DYNAMIC_OBJECT_TYPES.has(object.objectType) &&
         isPoint(object.tile) && isNumber(object.w) && object.w > 0 && isNumber(object.h) && object.h > 0 &&
         typeof object.blocking === 'boolean' && typeof object.isInteractable === 'boolean')) &&
     isObject(research) && Array.isArray(research.completed) &&
        (research.discovered === undefined || Array.isArray(research.discovered) && research.discovered.every((id) => typeof id === 'string')) &&
        (research.copies === undefined || isObject(research.copies) && Object.values(research.copies).every((count) => isNumber(count) && Number.isInteger(count) && count >= 1)) &&
    isObject(relationships) && Array.isArray(relationships.log) &&
    isObject(world) && isObject(world.events) &&
     (data.homestead === undefined || isObject(data.homestead) && isObject(data.homestead.stockpileTargets) &&
       Object.values(data.homestead.stockpileTargets).every(isNumber)) &&
    (data.pets === undefined || Array.isArray(data.pets) && data.pets.every((pet) =>
      isObject(pet) && typeof pet.id === 'string' && ['dog', 'cat', 'rabbit'].includes(String(pet.species)) &&
      isPoint(pet.position) && isPercent(pet.hunger) && isPercent(pet.energy) &&
      isObject(pet.affection) && Object.values(pet.affection).every(isPercent) && typeof pet.favoriteSurvivorId === 'string'));
}

/** Builds fresh runtime entities and copies plain saved values into them. */
export function restore(data: SaveData): GameState {
  const game = new GameState();
  const save = structuredClone(data);
  game.clock.currentDay = save.day;
  game.clock.currentMinute = save.minute;
  Object.assign(game.player, save.player);
  for (const { following, ...stored } of save.survivors) {
    const s = game.survivors.find((x) => x.id === stored.id);
    if (!s) continue;
    Object.assign(s.data, stored);
    if (!Array.isArray(s.data.memories)) s.data.memories = [];
    if (!isNumber(s.data.boredom.recreationCooldownUntil)) s.data.boredom.recreationCooldownUntil = 0;
    s.health = stored.health;
    s.following = following;
    s.position = { x: (stored.position.x + 0.5) * TILE, y: (stored.position.y + 0.5) * TILE };
  }
  game.resources.player.items = save.inventory.player;
  game.resources.storage.items = save.inventory.storage;
  game.tasks.restore(save.tasks);
  game.relationships.log = save.relationships.log;
  game.research.restore(save.research);
  game.events.restore(save.world.events);
  game.daily = save.world.daily;
  game.haul = save.world.haul ?? {};
  for (const saved of save.objects) {
    let o = game.registry.get(saved.id);
    if (!o && saved.dynamic === true && saved.objectType && saved.name && saved.tile) {
      o = game.entities.add(new InteractiveObject({
        id: saved.id,
        type: saved.objectType,
        name: saved.name,
        tile: saved.tile,
        w: saved.w,
        h: saved.h,
        blocking: saved.blocking,
        isInteractable: saved.isInteractable,
        dynamic: true,
        durability: saved.durability,
        metadata: saved.metadata,
      }));
      game.registry.register(o);
    }
    if (!o) continue;
    if (saved.tile && isNumber(saved.tile.x) && isNumber(saved.tile.y) && !RELOCATED_WORLD_OBJECTS.has(saved.id))
      o.moveToTile({ x: saved.tile.x, y: saved.tile.y });
    o.durability = saved.durability;
    o.metadata = saved.metadata;
    if (o instanceof Door) {
      o.isOpen = !!saved.isOpen;
      o.bracing = saved.bracing ?? 0;
      o.syncGrid();
    } else if (o.objectType === 'Tree') {
      for (let y = 0; y < o.h; y++)
        for (let x = 0; x < o.w; x++) game.grid.setBlocked(o.tile.x + x, o.tile.y + y, o.blocking, o.id);
    } else if (o.blocking)
      for (let y = 0; y < o.h; y++)
        for (let x = 0; x < o.w; x++) game.grid.setBlocked(o.tile.x + x, o.tile.y + y, true, o.id);
  }
  for (const pet of save.pets ?? []) game.restorePet(pet);
  if (save.homestead?.stockpileTargets)
    for (const [item, amount] of Object.entries(save.homestead.stockpileTargets)) game.homestead.setStockpileTarget(item, amount);
  game.homestead.restore();

  // Older saves can leave actors inside the newly placed ruins or tree line.
  // Move only blocked actors to the nearest open tile; walkable saved positions remain exact.
  const safePosition = (position: Vector2): Vector2 => {
    const tile = { x: Math.floor(position.x / TILE), y: Math.floor(position.y / TILE) };
    if (game.grid.isWalkable(tile.x, tile.y)) return position;
    const nearest = game.grid.nearestWalkable(tile, { x: 24, y: 14 }) ?? { x: 24, y: 14 };
    return { x: (nearest.x + 0.5) * TILE, y: (nearest.y + 0.5) * TILE };
  };
  game.player.position = safePosition(game.player.position);
  for (const survivor of game.survivors) {
    survivor.position = safePosition(survivor.position);
    survivor.data.position = { x: survivor.position.x / TILE - 0.5, y: survivor.position.y / TILE - 0.5 };
  }
  for (const pet of game.pets.list()) pet.position = safePosition(pet.position);

  if (save.world.ghost) {
    const position = safePosition(save.world.ghost.position);
    const ghost = new Ghost(`ghost_${game.events.attacks}`, position);
    Object.assign(ghost, save.world.ghost, { position });
    game.ghost = game.entities.add(ghost);
  }
  // Roaming ghosts depend on the restored day, so respawn them from scratch.
  for (const w of game.wisps) game.entities.remove(w.ghost.id);
  game.wisps = [];
  game.syncWisps();
  return game;
}

export function saveGame(game: GameState, storage: Storage): boolean {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(serialize(game)));
    return true;
  } catch {
    return false;
  }
}
export function loadGame(storage: Storage): GameState | null {
  try {
    const data: unknown = JSON.parse(storage.getItem(SAVE_KEY) ?? 'null');
    return validateSave(data) ? restore(data) : null;
  } catch {
    return null;
  }
}
export const newGame = (): GameState => new GameState();
