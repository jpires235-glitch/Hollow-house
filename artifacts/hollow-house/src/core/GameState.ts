import { DECISION_INTERVAL, TILE } from '../config/Constants';
import { NPCBrain } from '../ai/NPCBrain';
import { tileCenter, toTile, facingFrom } from '../ai/Steering';
import { DARK, HAND_TORCH, HAUNTS, RUIN_PRESSURE } from '../data/danger';
import { OBJECTS } from '../data/objects';
import { ITEMS, RECIPES, TORCH_COST, TORCH_SOURCES, type Recipe } from '../data/items';
import { SURVIVORS, type SurvivorDefinition } from '../data/survivors';
import { ENTERTAINMENT_OBJECTS, HOBBY_LABELS, type RecreationOption } from '../data/entertainment';
import { Character } from '../entities/Character';
import { Ghost } from '../entities/Ghost';
import { InteractiveObject } from '../entities/InteractiveObject';
import { Player } from '../entities/Player';
import { Survivor, type SurvivorWorld } from '../entities/Survivor';
import { CombatManager, isInFront, PLAYER_DAMAGE } from '../simulation/CombatManager';
import { NeedsManager } from '../simulation/NeedsManager';
import { RelationshipManager } from '../simulation/RelationshipManager';
import { ResearchManager } from '../simulation/ResearchManager';
import { ResourceManager } from '../simulation/ResourceManager';
import { TaskManager, type TaskType } from '../simulation/TaskManager';
import { WorldEventManager } from '../simulation/WorldEventManager';
import { Door } from '../world/Door';
import { isProtected, type TorchZone } from '../world/TorchZone';
import { InteractableRegistry } from '../world/InteractableRegistry';
import { buildGrid } from '../world/TileMap';
import { roomAt } from '../world/RoomManager';
import { Clock, isNightMinute } from './Clock';
import { EntityManager } from './EntityManager';
import { EventBus, type GameEvents } from './EventBus';
import { clamp, distance, MAX_RECENT_SHARED_RECREATION_MEMORIES, type Hobby, type SurvivorMemory, type Vector2 } from './types';
import { BoredomManager } from '../simulation/BoredomManager';
import { EntertainmentManager, type FurniturePlacementPreview } from '../simulation/EntertainmentManager';
import { HouseholdManager } from '../simulation/HouseholdManager';
import { FarmingManager, CROPS } from '../simulation/FarmingManager';
import { PetManager } from '../simulation/PetManager';
import { Pet } from '../entities/Pet';
import { PET_DEFINITIONS, type PetDefinition } from '../data/pets';
import { regionAt, REGIONS } from '../world/RegionManager';
import { HomesteadManager } from '../simulation/HomesteadManager';
import { TREE_DAMAGE, TREE_HIT_COST } from '../data/homestead';
import { awardSkillProgress, SKILL_POINTS_PER_ACTIVITY } from '../simulation/SkillProgression';
import type { SkillType } from './types';

export interface MenuOption { label: string; run: () => Menu | null; disabled?: boolean }
/** A renderer-independent dialogue or interaction menu. */
export interface Menu { title: string; text: string; speaker?: string; options: MenuOption[] }

/** The whole simulation. No rendering or DOM code belongs here. */
export class GameState implements SurvivorWorld {
  readonly bus = new EventBus();
  readonly clock = new Clock();
  readonly grid = buildGrid();
  readonly entities = new EntityManager();
  readonly registry = new InteractableRegistry();
  readonly resources = new ResourceManager();
  readonly relationships = new RelationshipManager();
  readonly needs = new NeedsManager();
  readonly boredom = new BoredomManager(this.bus);
  readonly entertainment: EntertainmentManager;
  readonly household: HouseholdManager;
  readonly farming = new FarmingManager();
  readonly pets = new PetManager();
  readonly homestead: HomesteadManager;
  readonly combat = new CombatManager();
  readonly events = new WorldEventManager();
  readonly research = new ResearchManager(this.bus);
  readonly tasks = new TaskManager(this.bus, (t, id) => this.isValidTarget(t, id), (t, id) => this.requirement(t, id));
  readonly brain = new NPCBrain();
  readonly player: Player;
  readonly survivors: Survivor[];
  readonly door: Door;
  ghost: Ghost | null = null;
  /** Roaming ghosts in the wilderness. */
  wisps: { ghost: Ghost; home: Vector2; index: number }[] = [];
  /** Day on which each daily thing was last done, keyed by name. */
  daily: Record<string, number> = {};
  /** Loot gathered in the dark and not yet carried back to safety. */
  haul: Record<string, number> = {};
  private wasExposed = false;
  private protectedThisAttack = new Set<string>();
  private hungerPenaltyAt: Record<string, number> = {};
  private braceTimer = 0;
  private wasNight: boolean;
  private ghostAttackParticipants = new Set<string>();
  private expeditionRegionId: string | null = null;
  private expeditionSeconds = 0;
  private warnedPressureStage = 0;

  constructor() {
    for (const def of OBJECTS) {
      const object = def.type === 'Door' ? new Door(def, this.grid) : new InteractiveObject(def);
      if (object instanceof Door && def.metadata?.startsOpen) object.setOpen(true);
      if (object.blocking)
        for (let y = 0; y < object.h; y++)
          for (let x = 0; x < object.w; x++) this.grid.setBlocked(object.tile.x + x, object.tile.y + y, true, object.id);
      this.registry.register(this.entities.add(object));
    }
    this.door = this.registry.get('front_door') as Door;
    this.player = this.entities.add(new Player(tileCenter({ x: 24, y: 12 }), this.grid));
    this.survivors = SURVIVORS.map((d) => this.entities.add(new Survivor(structuredClone(d.data), this)));
    this.homestead = new HomesteadManager({
      grid: this.grid,
      entities: this.entities,
      registry: this.registry,
      resources: this.resources,
      research: this.research,
      player: this.player,
      survivors: this.survivors,
      bus: this.bus,
      say: (text, tone) => this.say(text, tone),
    });
    this.entertainment = new EntertainmentManager({
      survivors: this.survivors,
      player: this.player,
      registry: this.registry,
      grid: this.grid,
      relationships: this.relationships,
      tasks: this.tasks,
      boredom: this.boredom,
      bus: this.bus,
      threatActive: () => this.threatActive(),
      now: () => this.absoluteMinute,
      nowDay: () => this.clock.currentDay,
      destinationFor: (s, actionId, targetId) => this.destinationFor(s, actionId, targetId),
      say: (text, tone) => this.say(text, tone),
    });
    this.household = new HouseholdManager({
      survivors: this.survivors,
      resources: this.resources,
      registry: this.registry,
      research: this.research,
      torchLit: () => this.torchLit,
      threatActive: () => this.threatActive(),
    });
    this.wasNight = this.clock.isNight;
    this.bus.on('TaskCompletedEvent', (e) => this.onTaskCompleted(e));
    this.bus.on('EntertainmentCompleted', (event) => this.rememberSharedRecreation(event));
    this.bus.on('SurvivorInjuredEvent', ({ survivorId }) => {
      if (this.ghost) this.ghostAttackParticipants.add(survivorId);
    });
    this.bus.on('GhostAttackResolvedEvent', ({ defeated, survivorIds }) => {
      for (const survivorId of survivorIds) {
        this.awardSkill(survivorId, 'combat', SKILL_POINTS_PER_ACTIVITY);
        this.remember(survivorId, {
          kind: 'ghost_emergency',
          text: defeated ? 'Helped drive off a ghost.' : 'Survived a ghost attack.',
          relatedSurvivorId: null,
        });
      }
    });
    this.bus.on('RuinExpeditionResolvedEvent', (event) => this.rememberRuinExpedition(event));
    this.bus.on('ResearchCompletedEvent', ({ bookId }) => {
      this.say(`Research complete: ${this.research.book(bookId)!.title}`, 'good');
      if (bookId === 'ancient_torch_guide') this.say('Visit the old torch by the porch to see what it needs.', 'info');
      for (const [researcherId, assignedBookId] of Object.entries(this.research.state.assignments)) {
        if (assignedBookId !== bookId) continue;
        const task = this.tasks.activeFor(researcherId);
        if (task?.type === 'RESEARCH') this.tasks.completeTask(task.id);
      }
    });
    this.syncWisps();
  }

  say(text: string, tone: GameEvents['MessageEvent']['tone'] = 'info'): void { this.bus.emit('MessageEvent', { text, tone }); }
  survivor(id: string): Survivor { return this.survivors.find((s) => s.id === id)!; }
  threatActive(): boolean { return this.events.isAttackActive; }
  private get absoluteMinute(): number { return this.clock.currentDay * 1440 + this.clock.currentMinute; }
  get currentRegion() { return regionAt(toTile(this.player.position)) ?? { id: 'wilderness', name: 'Wilderness', explorable: true }; }

  // ---------- fixed step ----------
  step(delta: number): void {
    if (this.clock.isPaused) return;
    const day = this.clock.currentDay;
    const minutes = this.clock.advance(delta);
    if (this.clock.currentDay !== day) this.startDay();
    if (this.clock.isNight && !this.wasNight) this.bus.emit('NightStartedEvent', { day: this.clock.currentDay });
    if (this.clock.isNight !== this.wasNight) {
      this.syncWisps();
      if (this.clock.isNight && this.exposed) this.say('Night is falling and the dark is filling up. Get to safety!', 'alert');
    }
    this.wasNight = this.clock.isNight;

    if (this.events.update(delta, minutes, this.clock.currentMinute, this.torchLit ? 0.5 : 1)) this.startAttack();

    for (const s of this.survivors) {
      const comfortable = ['living', 'kitchen', 'bedroom', 'library'].includes(s.location);
      this.needs.update(s.data, s.state, minutes, comfortable);
      s.location = roomAt(toTile(s.position))?.id ?? s.location;
      this.checkHunger(s);
      const task = this.tasks.activeFor(s.id);
      this.boredom.update(s.data, {
        state: s.state,
        actionId: s.action.id,
        taskType: task?.type ?? null,
        gameMinutes: minutes,
        now: this.absoluteMinute,
        emergency: this.threatActive() || s.health < 30 || s.data.hunger < 15 || s.data.energy < 10 ||
          s.state === 'DEFENDING' || s.state === 'FLEEING' || s.state === 'INTERRUPTED',
      });
      this.entertainment.maybeRequest(s);
      s.decisionTimer -= delta;
      if (s.needsDecision || s.decisionTimer <= 0) this.decide(s);
    }
    this.player.location = roomAt(toTile(this.player.position))?.id ?? this.player.location;
    this.pets.update(delta, minutes, this.survivors, this.resources, this.grid);
    this.entities.update(delta);
    this.entertainment.update(minutes);
    if (this.ghost) this.updateAttack(delta);
    this.updateRuinPressure(delta);
    this.updateWisps(delta);
  }

  // ---------- survivor AI ----------
  decide(s: Survivor): void {
    s.needsDecision = false;
    s.decisionTimer = DECISION_INTERVAL;
    const task = this.tasks.activeFor(s.id);
    const action = this.brain.decide(s.data, {
      minute: this.clock.currentMinute,
      now: this.absoluteMinute,
      threat: this.threatActive() ? { inside: this.ghostInside(), doorHealth: this.door.durability } : null,
      task: task && { id: task.id, type: task.type, targetId: task.targetObjectId },
      following: s.following,
      wood: this.resources.shared('wood'),
      food: this.resources.shared('food'),
      entertainment: this.entertainment.availableFor(s.id),
    });
    if (task) {
      if (action.id === `task:${task.id}`) this.tasks.resumeTask(task.id);
      else this.tasks.pauseTask(task.id);
    }
    if (action.recreation) this.entertainment.begin(s, action.recreation);
    else {
      if (s.data.boredom.activityObjectId && !this.threatActive()) this.entertainment.interrupt(s.id);
      s.apply(action, this.destinationFor(s, action.id, action.targetId));
    }
  }

  availableEntertainment(survivorId: string): RecreationOption[] { return this.entertainment.availableFor(survivorId); }
  buildableEntertainment(): ReturnType<EntertainmentManager['buildables']> { return this.entertainment.buildables(); }
  get furniturePlacement(): FurniturePlacementPreview | null { return this.entertainment.placementPreview; }
  beginFurnitureMove(objectId: string): boolean { return this.entertainment.beginMove(objectId); }
  updateFurniturePlacement(tile: Vector2): FurniturePlacementPreview | null { return this.entertainment.updatePlacement(tile); }
  placeFurniture(tile: Vector2): string | null { return this.entertainment.placeAt(tile); }
  cancelFurniturePlacement(): void { this.entertainment.cancelPlacement(); }
  constructionOptions(back: () => Menu): MenuOption[] {
    return this.homestead.plans().map((plan) => {
      const completed = this.homestead.isPlanComplete(plan);
      const inProgress = this.homestead.isPlanStarted(plan);
      const tile = completed || inProgress ? null : this.homestead.findBuildTile(plan);
      const locked = !!plan.researchUnlock && !this.research.isUnlocked(plan.researchUnlock);
      const cost = Object.entries(plan.cost).map(([item, count]) => `${count} ${item}`).join(', ');
      const book = this.research.isDiscovered('practical_carpentry')
        ? 'research The Practical Carpenter' : 'find The Practical Carpenter at the hardware store';
      const location = plan.requiredRoom
        ? ` · ${plan.requiredRoom.replace('_', ' ')}`
        : tile ? ` · yard ${tile.x},${tile.y}` : ' · no clear space';
      return {
        label: completed ? `${plan.name} · built`
          : inProgress ? `${plan.name} · construction ${this.homestead.planProgress(plan)}%`
            : locked ? `${plan.name} (${book})`
              : `${plan.name} (${cost})${location}`,
        disabled: completed || inProgress || locked || !tile || !this.resources.canAffordShared(plan.cost),
        run: () => {
          if (!tile || !this.homestead.startConstruction(plan.id, tile)) this.say(`Cannot start ${plan.name}: check research, materials, and clear space.`, 'alert');
          return back();
        },
      };
    });
  }
  private constructionSiteMenu(o: InteractiveObject, again: () => Menu): Menu {
    const plan = this.homestead.plan(String(o.metadata.planId)) ??
      this.homestead.plans().find((entry) => entry.furnishingId === o.id);
    if (!plan) return this.note(o.name, 'A homestead project is being built here.');
    const progress = this.homestead.planProgress(plan);
    if (!this.homestead.isPlanComplete(plan)) return this.note(o.name, `${plan.name} · construction ${progress}% complete.`, [
      { label: 'Work on it', run: () => { this.workOnConstruction(o.id); return again(); } },
      ...this.survivors.map((survivor) => ({
        label: `Ask ${survivor.data.name} to build`,
        disabled: !this.isValidTarget('CONSTRUCT', o.id) || !!this.tasks.activeFor(survivor.id),
        run: () => this.reply(survivor, this.assign(survivor.id, 'CONSTRUCT', o.id)),
      })),
    ]);
    if (plan.id === 'smokehouse') return this.note(o.name, 'The smokehouse preserves gathered food with branches. Its provisions can be cooked into pantry porridge.', [
      ...this.recipeTaskOptions('smokehouse', o.id),
    ]);
    if (plan.id === 'sawmill') return this.note(o.name, 'A working sawmill. Two logs make three planks.', [
      { label: 'Process logs into planks', disabled: !this.isValidTarget('PROCESS', o.id), run: () => { this.processLogs(o.id); return again(); } },
      ...this.survivors.map((survivor) => ({
        label: `Ask ${survivor.data.name} to process logs`,
        disabled: !this.isValidTarget('PROCESS', o.id) || !!this.tasks.activeFor(survivor.id),
        run: () => this.reply(survivor, this.assign(survivor.id, 'PROCESS', o.id)),
      })),
    ]);
    if (plan.id === 'woodshed') return this.note(o.name, `The woodshed increases shared storage to ${this.resources.storage.capacity}. Set stockpile goals in the Pack panel.`);
    return this.note(o.name, `${plan.name} is ready to use.`);
  }
  chopTree(treeId: string): boolean {
    const tree = this.registry.get(treeId);
    if (!tree || !this.homestead.canChop(tree)) return false;
    if (this.player.stamina < TREE_HIT_COST) {
      this.say('You need a moment to catch your breath before chopping again.', 'alert');
      return false;
    }
    this.player.stamina -= TREE_HIT_COST;
    this.player.attackTimer = 0.22;
    const damage = this.resources.shared('axe_iron') > 0 ? TREE_DAMAGE.iron : TREE_DAMAGE.basic;
    const result = this.homestead.chop(treeId, damage);
    if (result && !result.felled) this.say(`Chopped ${tree.name}. ${Math.ceil(result.remaining)} strength remains.`, 'info');
    return !!result;
  }
  removeTreeStump(treeId: string): boolean { return this.homestead.removeStump(treeId); }
  workOnConstruction(siteId: string): boolean {
    const site = this.registry.get(siteId);
    if (!site || !this.homestead.isConstructionTarget(siteId) || site.metadata.completed === true || this.player.stamina < TREE_HIT_COST) return false;
    this.player.stamina -= TREE_HIT_COST;
    this.homestead.addConstructionWork(siteId, 14);
    return true;
  }
  processLogs(siteId: string): boolean { return this.homestead.processLogs(siteId); }
  adoptPet(species: 'dog' | 'cat'): boolean {
    const definition = PET_DEFINITIONS.find((pet) => pet.species === species);
    if (!definition || this.pets.hasSpecies(species) || !this.resources.takeShared('food', 3)) return false;
    const favorite = species === 'dog' ? 'mike' : 'sarah';
    const pet = this.entities.add(new Pet(`pet_${species}`, definition, tileCenter({ x: 23, y: 12 }), favorite));
    this.pets.adopt(pet, favorite);
    return true;
  }
  feedPet(petId: string): boolean { return this.pets.feed(petId, this.resources); }
  helpPetRest(petId: string): boolean { return this.pets.helpRest(petId); }
  restorePet(data: { id: string; species: PetDefinition['species']; position: Vector2; hunger: number; energy: number; affection: Record<string, number>; favoriteSurvivorId: string }): void {
    const definition = PET_DEFINITIONS.find((pet) => pet.species === data.species);
    if (!definition) return;
    const pet = new Pet(data.id, definition, data.position, data.favoriteSurvivorId);
    pet.hunger = clamp(data.hunger);
    pet.energy = clamp(data.energy);
    pet.affection = { ...data.affection };
    this.pets.adopt(pet, data.favoriteSurvivorId);
    this.entities.add(pet);
  }
  assignRecreation(survivorId: string, objectId: string, hobby: Hobby): string | null {
    return this.entertainment.assign(survivorId, objectId, hobby);
  }
  encourageSocial(survivorId: string): string | null { return this.entertainment.encourageSocial(survivorId); }
  cancelRecreation(survivorId: string): void { this.entertainment.cancel(survivorId); }

  private destinationFor(s: Survivor, actionId: string, targetId: string | null): Vector2 | null {
    const here = toTile(s.position);
    if (actionId === 'defend') return this.grid.nearestWalkable({ x: this.door.tile.x - (s.id === 'sarah' ? 1 : 0), y: this.door.tile.y - 2 }, here);
    if (actionId === 'flee') return this.grid.nearestWalkable({ x: 23, y: 4 }, here);
    if (actionId === 'follow') return this.grid.nearestWalkable(toTile(this.player.position), here);
    if (targetId === 'front_door') return this.grid.nearestWalkable({ x: this.door.tile.x, y: this.door.tile.y - 1 }, here);
    const o = targetId ? this.registry.get(targetId) : undefined;
    if (!o) return here;
    if (actionId.startsWith('recreation:') && s.data.boredom.activityPartnerId) {
      const partnerId = s.data.boredom.activityPartnerId;
      const y = s.id < partnerId ? o.tile.y + o.h : o.tile.y - 1;
      return this.grid.nearestWalkable({ x: o.tile.x + Math.floor((o.w - 1) / 2), y }, here);
    }
    // Stand beside the object. Each survivor gets their own side so they don't overlap.
    const offset = s.id === 'sarah' ? o.w - 1 : 0;
    if (o.objectType === 'Bed') return this.grid.nearestWalkable({ x: o.tile.x, y: o.tile.y + o.h }, here);
    const below = o.tile.y + o.h >= 15 && o.tile.y <= 15 ? o.tile.y - 1 : o.tile.y + o.h;
    return this.grid.nearestWalkable({ x: o.tile.x + offset, y: below }, here);
  }

  performActivity(s: Survivor, delta: number): void {
    const state = s.state;
    s.velocity = { x: 0, y: 0 };
    if (state === 'WALKING' || state === 'FLEEING') { s.followPath(this.grid, delta); return; }
    if (state === 'FOLLOWING') {
      if (distance(s.position, this.player.position) > TILE * 1.6) {
        s.setDestination(this.grid.nearestWalkable(toTile(this.player.position), toTile(s.position)));
        s.followPath(this.grid, delta);
      }
      return;
    }
    if (state === 'DEFENDING') { this.defend(s, delta); return; }
    if (state === 'REPAIRING' && s.action.id === 'brace') { this.brace(s, delta); return; }

    // Work only happens once they are standing where the work is.
    if (!s.arrived || state !== s.action.state) return;
    const target = s.action.targetId ? this.registry.get(s.action.targetId) : undefined;
    if (target) s.facing = facingFrom(target.position.x - s.position.x, target.position.y - s.position.y);
    const minutes = delta * 2;
    if (s.action.id === 'eat' || s.action.id === 'eat_now') {
      if (s.data.hunger < 70 && this.resources.takeShared('food')) {
        this.needs.eat(s.data);
        this.say(`${s.data.name} had something to eat.`);
      }
    }
    if (state === 'SOCIALIZING' && !s.action.id.startsWith('recreation:'))
      for (const other of this.survivors)
        if (other !== s && other.state === 'SOCIALIZING' && distance(other.position, s.position) < TILE * 4)
          this.relationships.bond(s.data, other.data, delta * 0.04);

    const task = this.tasks.activeFor(s.id);
    if (!task || s.action.id !== `task:${task.id}`) return;
    if (task.type === 'REPAIR') this.repairWork(s, task.id, delta);
    else if (task.type === 'RESEARCH') {
      this.tasks.work(task, 0, 0, delta);
      const bookId = this.research.state.assignments[s.id];
      this.research.advance(s.id, s.data.skills.research, minutes, this.research.skillEfficiencyBonus('research'));
      task.progress = this.research.percent(bookId);
      if (this.research.isComplete(bookId)) this.tasks.completeTask(task.id);
    } else if (task.type === 'CHOP') {
      const baseWork = this.tasks.work(task, 3, s.data.skills.construction, delta, this.research.skillEfficiencyBonus('construction'));
      const toolBonus = this.resources.shared('axe_iron') > 0 ? 1.5 : 1;
      const result = this.homestead.chop(task.targetObjectId, baseWork * toolBonus);
      if (!result) {
        this.tasks.failTask(task.id);
        s.data.currentTaskId = null;
        s.needsDecision = true;
        this.say(`${s.data.name} could not reach that tree.`, 'alert');
      } else if (result.felled) this.tasks.completeTask(task.id);
      else task.progress = Number(this.registry.get(task.targetObjectId)!.metadata.maxHealth) - result.remaining;
    } else if (task.type === 'PROCESS') {
      this.tasks.work(task, 3, s.data.skills.construction, delta, this.research.skillEfficiencyBonus('construction'));
      if (task.progress >= task.requiredProgress) {
        if (this.homestead.processLogs(task.targetObjectId)) this.tasks.completeTask(task.id);
        else {
          this.tasks.failTask(task.id);
          s.data.currentTaskId = null;
          s.needsDecision = true;
          this.say(`${s.data.name} could not finish processing; the sawmill needs logs and storage space.`, 'alert');
        }
      }
    } else if (task.type === 'COOK' || task.type === 'PRODUCE') {
      const skill = task.type === 'COOK' ? s.data.skills.farming : s.data.skills.construction;
      const efficiency = task.type === 'COOK'
        ? this.research.skillEfficiencyBonus('farming') : this.research.skillEfficiencyBonus('construction');
      this.tasks.work(task, 3, skill, delta, efficiency);
      if (task.progress >= task.requiredProgress) {
        const recipe = RECIPES.find((entry) => entry.id === task.recipeId);
        if (!recipe || !this.isRecipeTaskAvailable(recipe, task.targetObjectId) || !this.resources.craft(recipe)) {
          this.tasks.failTask(task.id);
          s.data.currentTaskId = null;
          s.needsDecision = true;
          this.say(`${s.data.name} could not finish ${recipe?.name ?? 'the recipe'}; check its ingredients and storage space.`, 'alert');
        } else {
          this.tasks.completeTask(task.id);
          this.say(`${s.data.name} prepared ${recipe.name}.`, 'good');
        }
      }
    } else if (task.type === 'BUILD') {
      const gained = this.tasks.work(task, 3, s.data.skills.construction, delta, this.research.skillEfficiencyBonus('construction'));
      const finished = this.entertainment.addBuildWork(task.targetObjectId, gained);
      const object = this.registry.get(task.targetObjectId);
      if (object) task.progress = Number(object.metadata.buildProgress ?? task.progress);
      if (finished) this.tasks.completeTask(task.id);
    } else if (task.type === 'CONSTRUCT') {
      const site = this.registry.get(task.targetObjectId);
      if (site?.metadata.completed === true) {
        this.tasks.completeTask(task.id);
        return;
      }
      const gained = this.tasks.work(task, 3, s.data.skills.construction, delta, this.research.skillEfficiencyBonus('construction'));
      const finished = this.homestead.addConstructionWork(task.targetObjectId, gained);
      if (site) task.progress = Number(site.metadata.progress ?? task.progress);
      if (finished) this.tasks.completeTask(task.id);
    } else if (task.type === 'FARM') {
      this.tasks.work(task, 3, s.data.skills.farming, delta, this.research.skillEfficiencyBonus('farming'));
      if (task.progress >= task.requiredProgress) {
        const plot = this.registry.get(task.targetObjectId);
        const result = plot && this.farming.work(plot, this.clock.currentDay, this.resources);
        if (!result) {
          this.tasks.failTask(task.id);
          s.data.currentTaskId = null;
          s.needsDecision = true;
          this.say(`${s.data.name} could not work that plot.`, 'alert');
          return;
        }
        const description: Record<typeof result, string> = {
          planted: 'planted carrots and watered them',
          watered: 'watered the crops',
          harvested: 'harvested the crops',
        };
        this.say(`${s.data.name} ${description[result]} at ${plot.name}.`, 'good');
        this.tasks.completeTask(task.id);
      }
    } else if (task.type !== 'DEFEND') {
      this.tasks.work(task, 3, task.type === 'GATHER' ? s.data.skills.farming : 0, delta,
        task.type === 'GATHER' ? this.research.skillEfficiencyBonus('farming') : 0);
      if (task.progress >= task.requiredProgress) this.tasks.completeTask(task.id);
    }
  }

  private repairWork(s: Survivor, taskId: string, delta: number): void {
    const task = this.tasks.get(taskId)!;
    const target = this.registry.get(task.targetObjectId)!;
    const rate = this.research.isUnlocked('efficient_repairs') ? 6 : 4;
    const before = task.progress;
    // Fresh damage adds to the job (and to its wood cost).
    task.requiredProgress = before + (100 - target.durability);
    const gained = this.tasks.work(task, rate, s.data.skills.construction, delta, this.research.skillEfficiencyBonus('construction'));
    // One wood pays for every 25 points of repair.
    if (Math.floor(before / 25) !== Math.floor(task.progress / 25) || before === 0) {
      if (!this.resources.takeShared('wood')) {
        task.progress = before;
        this.tasks.failTask(task.id);
        this.say(`${s.data.name}: “Out of wood. I can’t finish this.”`, 'alert');
        return;
      }
    }
    if (target instanceof Door) target.repair(gained);
    else target.durability = clamp(target.durability + gained);
    if (target.durability >= 100) this.tasks.completeTask(task.id);
  }

  private brace(s: Survivor, delta: number): void {
    s.facing = 'down';
    this.braceTimer += delta;
    if (this.door.durability < 100 && this.door.durability > 0 && this.braceTimer >= 4 && this.resources.takeShared('wood')) {
      this.braceTimer = 0;
      this.door.repair(5 + s.data.skills.construction * 2);
    }
  }

  private defend(s: Survivor, delta: number): void {
    const ghost = this.ghost;
    if (!ghost) return;
    if (this.ghostInside() && distance(s.position, ghost.position) > TILE) {
      s.setDestination(this.grid.nearestWalkable(toTile(ghost.position), toTile(s.position)));
    }
    s.followPath(this.grid, delta);
    const d = distance(s.position, ghost.position);
    if (d > TILE * 1.3) return;
    this.ghostAttackParticipants.add(s.id);
    s.facing = facingFrom(ghost.position.x - s.position.x, ghost.position.y - s.position.y);
    if (s.attackCooldown === 0) {
      s.attackCooldown = 1.4;
      const combatBonus = this.research.skillEfficiencyBonus('combat');
      if (this.combat.damage(ghost, (2 + s.data.skills.combat * 2) * (1 + combatBonus), s.position, this.grid, 10)) this.endAttack(true);
    }
  }

  private checkHunger(s: Survivor): void {
    if (s.data.hunger >= 25) return;
    const now = this.clock.currentDay * 1440 + this.clock.currentMinute;
    if (now < (this.hungerPenaltyAt[s.id] ?? 0)) return;
    const first = this.hungerPenaltyAt[s.id] === undefined;
    this.hungerPenaltyAt[s.id] = now + 360;
    this.bus.emit('SurvivorHungryEvent', { survivorId: s.id });
    this.say(`${s.data.name} is hungry.`, 'alert');
    // The penalty is for repeatedly ignoring it, so the first warning is free.
    if (!first) this.relationships.apply(s.data, 'hunger_ignored', this.clock.currentDay, this.clock.currentMinute);
  }

  // ---------- tasks ----------
  private isValidTarget(type: TaskType, targetId: string): boolean {
    const o = this.registry.get(targetId);
    if (!o) return false;
    if (type === 'REPAIR') return (o.objectType === 'Damaged' || o instanceof Door) && o.durability < 100;
    if (type === 'RESEARCH') return o.objectType === 'ReadingDesk' && this.research.availableBooks().some((b) => !this.research.isComplete(b.id));
    if (type === 'DEFEND') return o instanceof Door;
    if (type === 'GATHER') {
      const item = String(o.metadata.item);
      const target = this.homestead.stockpileTargets[item];
      const amount = Number(o.metadata.remainingAmount ?? o.metadata.amount);
      return o.objectType === 'ResourcePile' && Number(o.metadata.stock) > 0 &&
        this.resources.storage.total + amount <= this.resources.storage.capacity &&
        (target === undefined || target > 0 && this.homestead.isBelowStockpileTarget(item));
    }
    if (type === 'FARM') return this.door.isOpen && this.farming.canWork(o, this.clock.currentDay, this.resources);
    if (type === 'CHOP') return this.homestead.canChop(o);
    if (type === 'PROCESS') return o.objectType === 'ConstructionSite' && o.metadata.planId === 'sawmill' &&
      o.metadata.completed === true && this.resources.canAffordShared({ log: 2 }) &&
      this.resources.storage.total + 3 <= this.resources.storage.capacity;
    if (type === 'COOK') return o.objectType === 'Kitchen' && o.built;
    if (type === 'PRODUCE') return o.objectType === 'ConstructionSite' &&
      o.metadata.planId === 'smokehouse' && o.metadata.completed === true;
    if (type === 'CONSTRUCT') return this.homestead.isConstructionTarget(targetId);
    if (type === 'SOCIALIZE') return o.objectType === 'Fireplace';
    return o.objectType === 'Bed';
  }
  private requirement(type: TaskType, targetId: string): number {
    if (type === 'REPAIR') return 100 - this.registry.get(targetId)!.durability;
    if (type === 'CHOP') return Number(this.registry.get(targetId)!.metadata.maxHealth);
    if (type === 'CONSTRUCT') return Number(this.registry.get(targetId)!.metadata.requiredWork);
    return 100;
  }
  taskTargets(survivorId: string): { type: TaskType; targetObjectId: string }[] {
    const survivorPosition = this.survivor(survivorId).position;
    const gatherTargets = this.registry.all()
      .filter((o) => o.objectType === 'ResourcePile' && this.isValidTarget('GATHER', o.id))
      .sort((a, b) => distance(survivorPosition, a.position) - distance(survivorPosition, b.position))
      .slice(0, 8)
      .map((o) => ({ type: 'GATHER' as const, targetObjectId: o.id }));
    return [
      ...this.registry.all().filter((o) => o.objectType === 'Damaged' || o instanceof Door).map((o) => ({ type: 'REPAIR' as const, targetObjectId: o.id })),
      { type: 'RESEARCH', targetObjectId: 'reading_desk' },
      ...gatherTargets,
      ...this.registry.all().filter((o) => this.farming.isOutdoorPlot(o) && this.farming.canWork(o, this.clock.currentDay, this.resources))
        .map((o) => ({ type: 'FARM' as const, targetObjectId: o.id })),
      ...this.registry.all().filter((o) => this.isValidTarget('PROCESS', o.id))
        .map((o) => ({ type: 'PROCESS' as const, targetObjectId: o.id })),
      ...this.registry.all().filter((o) => this.isValidTarget('CONSTRUCT', o.id))
        .map((o) => ({ type: 'CONSTRUCT' as const, targetObjectId: o.id })),
      { type: 'DEFEND', targetObjectId: 'front_door' },
      { type: 'SOCIALIZE', targetObjectId: 'fireplace' },
      { type: 'REST', targetObjectId: `bed_${survivorId}` },
    ];
  }
  /** Returns the refusal text, or null on acceptance. */
  assign(survivorId: string, type: TaskType, targetId: string, bookId?: string, recipeId?: string): string | null {
    const s = this.survivor(survivorId);
    const recipe = recipeId ? RECIPES.find((entry) => entry.id === recipeId) : undefined;
    if (type === 'COOK' || type === 'PRODUCE') {
      const expectedStation = type === 'COOK' ? 'stove' : 'smokehouse';
      if (!recipe || recipe.station !== expectedStation || !recipe.work ||
        !this.isRecipeTaskAvailable(recipe, targetId))
        return 'That recipe is locked, missing ingredients, or needs a different station.';
    }
    const result = this.tasks.assignTask(s.data, type, targetId, 60,
      this.clock.currentDay * 1440 + this.clock.currentMinute, recipe?.id);
    if (!result.ok) { this.say(result.reason, 'alert'); return result.reason; }
    if (recipe) result.task.requiredProgress = recipe.work ?? result.task.requiredProgress;
    this.entertainment.interrupt(survivorId, true);
    s.data.boredom.manualActivity = null;
    s.data.boredom.manualActivityTargetId = null;
    s.following = false;
    this.research.unassign(survivorId);
    if (type === 'RESEARCH') {
      const book = bookId ?? this.research.availableBooks().find((b) => !this.research.isComplete(b.id) && !Object.values(this.research.state.assignments).includes(b.id))?.id;
      if (!book || !this.research.assign(book, survivorId)) {
        this.tasks.cancelTask(result.task.id);
        return 'There is no book left to study.';
      }
      result.task.progress = this.research.percent(book);
    }
    if (type === 'CHOP') {
      const target = this.registry.get(targetId)!;
      result.task.progress = Number(target.metadata.maxHealth) - Number(target.metadata.health);
    }
    if (type === 'CONSTRUCT') {
      const target = this.registry.get(targetId)!;
      result.task.progress = Number(target.metadata.progress ?? target.metadata.buildProgress ?? 0);
    }
    s.needsDecision = true;
    this.say(`${s.data.name}: “On it.”`, 'good');
    return null;
  }
  cancelTask(survivorId: string): void {
    const task = this.tasks.activeFor(survivorId);
    if (task) this.tasks.cancelTask(task.id);
    this.research.unassign(survivorId);
    const s = this.survivor(survivorId);
    s.data.currentTaskId = null;
    s.needsDecision = true;
  }
  private onTaskCompleted({ survivorId, taskId }: GameEvents['TaskCompletedEvent']): void {
    const s = this.survivor(survivorId);
    const task = this.tasks.get(taskId)!;
    const skill: Partial<Record<TaskType, SkillType>> = {
      REPAIR: 'construction', CHOP: 'construction', PROCESS: 'construction', PRODUCE: 'construction', CONSTRUCT: 'construction', BUILD: 'construction',
      COOK: 'farming',
      RESEARCH: 'research', FARM: 'farming', GATHER: 'farming',
    };
    const relevantSkill = skill[task.type];
    if (relevantSkill) this.awardSkill(survivorId, relevantSkill, SKILL_POINTS_PER_ACTIVITY);
    s.data.currentTaskId = null;
    s.needsDecision = true;
    if (task.type === 'REPAIR' || task.type === 'RESEARCH' || task.type === 'GATHER' || task.type === 'FARM' ||
      task.type === 'CHOP' || task.type === 'PROCESS' || task.type === 'COOK' || task.type === 'PRODUCE' || task.type === 'CONSTRUCT') {
      this.relationships.apply(s.data, 'shared_project', this.clock.currentDay, this.clock.currentMinute);
      if (task.type === 'CONSTRUCT') {
        const project = this.registry.get(task.targetObjectId);
        if (project) this.remember(survivorId, {
          kind: 'homestead_project',
          text: `Helped finish the ${project.name}.`,
          relatedSurvivorId: null,
        });
      }
      if (task.type === 'GATHER') {
        const o = this.registry.get(task.targetObjectId)!;
        const amount = Number(o.metadata.remainingAmount ?? o.metadata.amount);
        const taken = this.resources.storage.add(String(o.metadata.item), amount);
        if (taken === amount) {
          o.metadata.stock = Math.max(0, Number(o.metadata.stock) - 1);
          delete o.metadata.remainingAmount;
        } else if (taken > 0) o.metadata.remainingAmount = amount - taken;
      }
      this.say(`${s.data.name} finished: ${task.type.toLowerCase()}.`, 'good');
    }
  }

  private awardSkill(survivorId: string, skill: SkillType, points: number): void {
    const survivor = this.survivor(survivorId);
    const previousLevel = survivor.data.skills[skill];
    const nextLevel = awardSkillProgress(survivor.data, skill, points);
    if (nextLevel > previousLevel)
      this.say(`${survivor.data.name} improved ${skill} to level ${nextLevel}.`, 'good');
  }

  // ---------- combat ----------
  ghostInside(): boolean { return !!this.ghost && toTile(this.ghost.position).y < this.door.tile.y; }
  startAttack(): void {
    this.events.start();
    this.protectedThisAttack.clear();
    this.ghostAttackParticipants.clear();
    this.ghost = this.entities.add(new Ghost(`ghost_${this.events.attacks}`, tileCenter({ x: 14, y: 19 })));
    if (this.torchLit) this.ghost.health = this.ghost.maxHealth = 30;
    for (const s of this.survivors) {
      s.following = false;
      s.needsDecision = true;
      s.machine.change('INTERRUPTED');
      const task = this.tasks.activeFor(s.id);
      if (task && task.type !== 'DEFEND') this.tasks.pauseTask(task.id);
    }
    this.bus.emit('GhostApproachingEvent', { ghostId: this.ghost.id });
    this.say('A ghost is drifting toward the front door!', 'alert');
    this.say('Go to the front door to brace or open it, then swing your bat.', 'info');
  }
  private updateAttack(delta: number): void {
    const ghost = this.ghost!;
    if (ghost.age > 150 && ghost.behaviorState !== 'RETREAT') ghost.behaviorState = 'RETREAT';
    this.combat.updateGhost(ghost, delta, {
      grid: this.grid,
      door: this.door,
      victims: () => [this.player as Character, ...this.survivors.filter((s) => s.health > 1)].filter((c) => toTile(c.position).y < this.door.tile.y),
      doorCooldown: this.torchLit ? 3 : 2,
      onDoorHit: () => {
        this.bus.emit('DoorDamagedEvent', { doorId: this.door.id, health: this.door.durability });
        if (this.door.durability === 0) {
          this.bus.emit('DoorBrokenEvent', { doorId: this.door.id });
          this.say('The front door has broken!', 'alert');
          for (const s of this.survivors) s.needsDecision = true;
        }
      },
      onVictimHit: (victim, damage) => {
        this.combat.damage(victim, damage, ghost.position, this.grid, 14);
        if (victim instanceof Survivor) {
          victim.health = Math.max(1, victim.health);
          victim.data.health = victim.health;
          victim.needsDecision = true;
          this.bus.emit('SurvivorInjuredEvent', { survivorId: victim.id, health: victim.health });
        } else if (this.player.health === 0) this.knockOut();
      },
    });
    if (this.ghost && ghost.behaviorState === 'RETREAT' && ghost.age > 165) this.endAttack(false);
  }
  /** Directional swing: only ghosts in front of the player are hit. */
  playerAttack(): boolean {
    const p = this.player;
    if (p.attackCooldown > 0 || p.stamina < 12 || this.clock.isPaused) return false;
    p.attackCooldown = 0.5;
    p.attackTimer = 0.25;
    p.stamina -= 12;
    let hit = false;
    for (const wisp of [...this.wisps]) {
      if (!isInFront(p.position, p.facing, wisp.ghost.position)) continue;
      hit = true;
      if (this.combat.damage(wisp.ghost, PLAYER_DAMAGE, p.position, this.grid, 22)) this.banishWisp(wisp.index);
    }
    const ghost = this.ghost;
    if (!ghost) return hit;
    // A closed door is solid: no swinging through walls.
    const blocked = this.door.isBlocking && (toTile(ghost.position).y > this.door.tile.y) !== (toTile(p.position).y > this.door.tile.y);
    if (blocked || !isInFront(p.position, p.facing, ghost.position)) return hit;
    for (const s of this.survivors)
      if (ghost.targetEntityId === s.id && !this.protectedThisAttack.has(s.id)) {
        this.protectedThisAttack.add(s.id);
        this.ghostAttackParticipants.add(s.id);
        this.relationships.apply(s.data, 'protected', this.clock.currentDay, this.clock.currentMinute);
      }
    if (this.combat.damage(ghost, PLAYER_DAMAGE, p.position, this.grid, 22)) this.endAttack(true);
    return true;
  }

  // ---------- wilderness ----------
  get torch(): InteractiveObject { return this.registry.get('porch_torch')!; }
  get torchLit(): boolean { return this.torch.metadata.lit === true; }
  torchZones(): TorchZone[] {
    return [{ id: 'porch_torch', position: this.torch.position, radius: TILE * 6, restored: this.torchLit }];
  }
  /** In the yard or beyond, and not within a lit torch's circle. */
  get exposed(): boolean {
    return toTile(this.player.position).y > this.door.tile.y && !isProtected(this.player.position, this.torchZones());
  }
  get ghostsNear(): boolean {
    return this.exposed && this.wisps.some((w) => distance(w.ghost.position, this.player.position) < TILE * 5);
  }
  private get dark() { return this.clock.isNight ? DARK.night : DARK.day; }

  /** Matches the ghosts in the world to the time of day, banishments and torchlight. */
  syncWisps(): void {
    const zones = this.torchZones();
    HAUNTS.forEach((home, index) => {
      const pressureActive = !home.pressure ||
        (this.daily[`ruin_pressure_${home.pressure.region}`] ?? 0) >= home.pressure.stage;
      const wanted = (!home.night || this.clock.isNight) && pressureActive &&
        this.daily[`wisp_${index}`] !== this.clock.currentDay &&
        this.grid.isWalkable(home.x, home.y) && !isProtected(tileCenter(home), zones);
      const existing = this.wisps.find((w) => w.index === index);
      if (wanted && !existing) {
        const ghost = this.entities.add(new Ghost(`wisp_${index}`, tileCenter(home)));
        ghost.health = ghost.maxHealth = DARK.ghostHealth;
        this.wisps.push({ ghost, home, index });
      } else if (!wanted && existing) this.removeWisp(index);
    });
    for (const { ghost } of this.wisps) {
      ghost.speed = this.dark.speed;
      ghost.damage = this.dark.damage;
    }
  }
  private updateRuinPressure(delta: number): void {
    const region = regionAt(toTile(this.player.position));
    const ruinId = region && ['hardware_store', 'abandoned_library', 'old_chapel'].includes(region.id) &&
      this.exposed ? region.id : null;
    if (!ruinId) {
      this.expeditionRegionId = null;
      this.expeditionSeconds = 0;
      this.warnedPressureStage = 0;
      return;
    }
    if (this.expeditionRegionId !== ruinId) {
      this.expeditionRegionId = ruinId;
      this.expeditionSeconds = 0;
      this.warnedPressureStage = 0;
    }
    this.expeditionSeconds += delta;

    const currentStage = this.daily[`ruin_pressure_${ruinId}`] ?? 0;
    if (currentStage >= RUIN_PRESSURE.length) return;
    const nextStage = currentStage + 1;
    const pressure = RUIN_PRESSURE[nextStage - 1];
    if (this.expeditionSeconds >= pressure.warning && this.warnedPressureStage !== nextStage) {
      this.warnedPressureStage = nextStage;
      const name = (region?.name ?? ruinId).toLowerCase();
      this.say(`Something stirs in ${name}. Leave, light a torch, or prepare for more ghosts.`, 'alert');
    }
    if (this.expeditionSeconds >= pressure.arrival) {
      this.daily[`ruin_pressure_${ruinId}`] = nextStage;
      this.syncWisps();
      this.say(`Ghosts are converging on ${(region?.name ?? ruinId).toLowerCase()}!`, 'alert');
    }
  }
  private removeWisp(index: number): void {
    const wisp = this.wisps.find((w) => w.index === index)!;
    this.entities.remove(wisp.ghost.id);
    this.wisps = this.wisps.filter((w) => w !== wisp);
  }
  private banishWisp(index: number): void {
    this.removeWisp(index);
    this.daily[`wisp_${index}`] = this.clock.currentDay;
    this.gain('essence', 1);
    this.say('A ghost faded. +1 ghost essence', 'good');
  }
  /** Adds loot, marking it as at risk if picked up outside the light. */
  private gain(item: string, amount: number): number {
    const added = this.resources.player.add(item, amount);
    if (added && this.exposed) this.haul[item] = (this.haul[item] ?? 0) + added;
    return added;
  }
  private loseHaul(): void {
    const lost: string[] = [];
    for (const [item, n] of Object.entries(this.haul)) {
      const taken = Math.min(n, this.resources.player.count(item));
      if (taken && this.resources.player.remove(item, taken)) lost.push(`${taken} ${ITEMS[item].name.toLowerCase()}`);
    }
    this.haul = {};
    if (lost.length) this.say(`You dropped what you gathered: ${lost.join(', ')}.`, 'alert');
  }
  private updateWisps(delta: number): void {
    const exposed = this.exposed;
    if (exposed && !this.wasExposed)
      this.say(this.player.torchTime > 0 ? 'Your flame holds them back, for now.' : 'You are in the dark. Ghosts hunt here. Light a hand torch!', 'alert');
    this.wasExposed = exposed;
    if (!exposed && Object.keys(this.haul).length) {
      this.haul = {};
      this.say('Back in the light. Your haul is safe.', 'good');
    }
    const zones = this.torchZones();
    const flaming = this.player.torchTime > 0;
    for (const { ghost, home } of [...this.wisps]) {
      let hurt = false;
      this.combat.updateWisp(ghost, home, delta, this.grid, {
        prey: toTile(this.player.position).y > this.door.tile.y ? this.player : null,
        sight: this.dark.sight * TILE,
        flame: flaming ? HAND_TORCH.radius * TILE : 0,
        safe: (p) => isProtected(p, zones),
        onHit: () => { this.combat.damage(this.player, ghost.damage, ghost.position, this.grid, 14); hurt = true; },
      });
      if (hurt && this.player.health === 0) { this.knockOut(); return; }
    }
  }
  /** Returns true once the torch is burning. */
  restoreTorch(): boolean {
    const ready = this.research.isUnlocked('torch_restoration') && !this.torchLit &&
      Object.entries(TORCH_COST).every(([id, n]) => this.resources.shared(id) >= n);
    if (!ready) return false;
    for (const [id, n] of Object.entries(TORCH_COST)) this.resources.takeShared(id, n);
    this.torch.metadata.lit = true;
    this.syncWisps();
    for (const s of this.survivors) s.data.morale = clamp(s.data.morale + 25);
    this.bus.emit('TorchRestoredEvent', { torchId: this.torch.id });
    this.say('The ancient torch roars awake. The yard is safe again!', 'good');
    return true;
  }
  private torchMenu(): Menu {
    if (this.torchLit) return this.note(this.torch.name, 'It burns warm and steady. Roaming ghosts shun its light, and those that attack the house are weaker and rarer.');
    const researched = this.research.isUnlocked('torch_restoration');
    const lines = [
      `${researched ? '✔' : '✘'} Study the Guide to the Ancient Torches (Research, then Ask Sarah)`,
      ...Object.entries(TORCH_COST).map(([id, n]) => {
        const have = this.resources.shared(id);
        return `${have >= n ? '✔' : '✘'} ${ITEMS[id].name}: ${Math.min(have, n)}/${n} (${TORCH_SOURCES[id]})`;
      }),
    ];
    const ready = researched && Object.entries(TORCH_COST).every(([id, n]) => this.resources.shared(id) >= n);
    return this.note(this.torch.name, `Cold, but not dead. To relight it:\n${lines.join('\n')}`,
      [{ label: 'Relight the torch', disabled: !ready, run: () => { this.restoreTorch(); return this.torchMenu(); } }]);
  }

  // ---------- attacks ----------
  endAttack(defeated: boolean): void {
    if (!this.ghost) return;
    const survivorIds = [...this.ghostAttackParticipants];
    this.ghostAttackParticipants.clear();
    this.ghost.behaviorState = 'DEAD';
    this.ghost.active = false;
    this.entities.remove(this.ghost.id);
    this.ghost = null;
    this.events.resolve();
    for (const s of this.survivors) {
      s.needsDecision = true;
      const task = this.tasks.activeFor(s.id);
      if (task?.type === 'DEFEND') this.tasks.completeTask(task.id);
    }
    if (defeated) this.resources.player.add('essence', 1);
    this.bus.emit('GhostAttackResolvedEvent', { defeated, survivorIds });
    this.say(defeated ? 'The ghost faded away, leaving a little essence.' : 'The ghost lost interest and drifted off.', 'good');
  }

  private rememberSharedRecreation(event: GameEvents['EntertainmentCompleted']): void {
    const { survivorId, partnerId, hobby, objectId } = event;
    if (!partnerId || survivorId > partnerId) return;
    const definition = ENTERTAINMENT_OBJECTS.find((entry) => entry.id === objectId);
    if (!definition?.social) return;
    const survivor = this.survivor(survivorId);
    const partner = this.survivor(partnerId);
    const action = definition.sharedMemoryAction ?? `Enjoyed ${HOBBY_LABELS[hobby].toLowerCase()}`;
    this.remember(survivorId, {
      kind: 'shared_recreation',
      text: `${action} with ${partner.data.name}.`,
      relatedSurvivorId: partnerId,
    });
    this.remember(partnerId, {
      kind: 'shared_recreation',
      text: `${action} with ${survivor.data.name}.`,
      relatedSurvivorId: survivorId,
    });
  }

  private rememberRuinExpedition(event: GameEvents['RuinExpeditionResolvedEvent']): void {
    if (event.outcome !== 'success') return;
    const ruin = REGIONS.find((region) =>
      region.id === event.ruinId && ['hardware_store', 'abandoned_library', 'old_chapel'].includes(region.id));
    if (!ruin) return;

    for (const survivorId of new Set(event.survivorIds)) {
      this.remember(survivorId, {
        kind: 'ruin_expedition',
        text: `Returned from ${ruin.name} with a discovery.`,
        relatedSurvivorId: null,
      });
    }
  }

  private remember(survivorId: string, memory: Omit<SurvivorMemory, 'day' | 'minute'>): void {
    const survivor = this.survivors.find((candidate) => candidate.id === survivorId);
    if (!survivor) return;
    const entry: SurvivorMemory = {
      ...memory,
      day: Math.floor(this.clock.currentDay),
      minute: Math.floor(this.clock.currentMinute),
    };
    let sharedRecreationCount = 0;
    survivor.data.memories = [entry, ...(survivor.data.memories ?? [])].filter((memory) => {
      if (memory.kind !== 'shared_recreation') return true;
      sharedRecreationCount++;
      return sharedRecreationCount <= MAX_RECENT_SHARED_RECREATION_MEMORIES;
    });
    survivor.data.boredom.recentComment = entry.kind === 'shared_recreation'
      ? `I’ll remember that time with ${this.survivor(entry.relatedSurvivorId!).data.name}.`
      : entry.text;
  }

  private knockOut(): void {
    this.loseHaul();
    this.player.torchTime = 0;
    this.endAttack(false);
    this.say('Everything went soft and grey… you wake up in bed.', 'alert');
    this.sleep();
    this.player.health = 50;
  }

  // ---------- time ----------
  private startDay(): void {
    for (const key of Object.keys(this.daily))
      if (key.startsWith('ruin_pressure_')) delete this.daily[key];
    for (const o of this.registry.all()) {
      const definition = OBJECTS.find((d) => d.id === o.id);
      if (o.objectType === 'ResourcePile' && typeof definition?.metadata?.stock === 'number') {
        o.metadata.stock = definition.metadata.stock;
        delete o.metadata.remainingAmount;
      }
    }
    this.farming.advanceDay(this.clock.currentDay - 1, this.registry.all());
    this.syncWisps();
    this.bus.emit('DayStartedEvent', { day: this.clock.currentDay });
  }
  /** Sleep to 07:00. Returns false during an attack. */
  sleep(): boolean {
    if (this.threatActive()) return false;
    const previousDay = this.clock.currentDay;
    this.player.torchTime = 0;
    if (this.clock.currentMinute >= 7 * 60) this.clock.currentDay++;
    this.clock.currentMinute = 7 * 60;
    if (this.clock.currentDay !== previousDay) this.startDay();
    this.wasNight = isNightMinute(this.clock.currentMinute);
    this.player.health = 100;
    this.player.stamina = 100;
    this.player.position = tileCenter({ x: 22, y: 3 });
    for (const s of this.survivors) {
      if (s.data.boredom.activityObjectId) this.entertainment.interrupt(s.id, true);
      this.needs.sleepThroughNight(s.data);
      s.health = s.data.health;
      s.position = tileCenter({ x: s.id === 'mike' ? 25 : 27, y: 3 });
      s.setDestination(null);
      s.needsDecision = true;
    }
    this.startDay();
    return true;
  }

  // ---------- interactions ----------
  /** What pressing E would do right now. */
  nearbyInteraction(): { label: string; open: () => Menu } | null {
    const near = this.survivors
      .map((s) => ({ s, d: distance(s.position, this.player.position) }))
      .filter((n) => n.d < TILE * 1.4)
      .sort((a, b) => a.d - b.d)[0];
    const object = this.registry.nearest(this.player.position);
    // In an emergency the door matters more than whoever is standing beside it.
    const doorUrgent = this.threatActive() && object?.object === this.door;
    if (near && !doorUrgent && (!object || near.d < object.distance + 20))
      return { label: `Talk to ${near.s.data.name}`, open: () => this.talk(near.s) };
    return object ? {
      label: object.object.objectType === 'SearchContainer' ? `Search ${object.object.name}` : object.object.name,
      open: () => this.interact(object.object),
    } : null;
  }

  talk(s: Survivor, line?: string): Menu {
    const def: SurvivorDefinition = SURVIVORS.find((d) => d.data.id === s.id)!;
    const day = this.clock.currentDay;
    const request = def.request;
    s.facing = facingFrom(this.player.position.x - s.position.x, this.player.position.y - s.position.y);
    const asked = this.daily[`request_${s.id}`] !== day;
    return {
      title: s.data.name, speaker: s.id,
      text: line ?? def.greetings[(day + Math.floor(this.clock.currentMinute / 180)) % def.greetings.length],
      options: [
        { label: 'Ask a personal question', run: () => this.personalQuestions(s) },
        { label: 'Chat', run: () => {
          if (this.daily[`chat_${s.id}`] !== day) {
            this.daily[`chat_${s.id}`] = day;
            this.relationships.apply(s.data, 'chat', day, this.clock.currentMinute);
          }
          return this.talk(s, def.greetings[Math.floor(this.clock.currentMinute) % def.greetings.length]);
        } },
        { label: asked ? 'Anything you need?' : 'Request done for today', disabled: !asked, run: () => ({
          title: s.data.name, speaker: s.id, text: request.line,
          options: [
            { label: `Give ${request.amount} ${request.item}`, disabled: this.resources.player.count(request.item) < request.amount, run: () => {
              this.resources.player.remove(request.item, request.amount);
              this.daily[`request_${s.id}`] = day;
              this.relationships.apply(s.data, 'request_fulfilled', day, this.clock.currentMinute);
              return this.talk(s, request.thanks);
            } },
            { label: 'Maybe later', run: () => this.talk(s) },
          ],
        }) },
        { label: 'Share a meal (1 food)', disabled: this.resources.player.count('food') < 1 || s.data.hunger > 85, run: () => {
          this.resources.player.remove('food');
          this.needs.eat(s.data);
          this.relationships.apply(s.data, 'gift_meal', day, this.clock.currentMinute);
          return this.talk(s, 'Oh, that hit the spot. Thank you.');
        } },
        { label: s.following ? 'Go back to your day' : 'Walk with me', disabled: this.threatActive(), run: () => {
          if (!s.following && s.data.respect < 20 && s.data.affection < 20) return this.talk(s, 'I’ve got things to do. Ask me once we know each other. (needs 20 respect or affection)');
          s.following = !s.following;
          s.needsDecision = true;
          return null;
        } },
        ...(s.id === 'mike' ? [{ label: 'Please repair the front door', disabled: this.door.durability >= 100, run: () => this.reply(s, this.assign(s.id, 'REPAIR', 'front_door')) }] : []),
        ...(s.id === 'sarah' ? [{ label: 'Please research a book', run: () => this.reply(s, this.assign(s.id, 'RESEARCH', 'reading_desk')) }] : []),
      ],
    };
  }
  private personalQuestions(s: Survivor, line?: string): Menu {
    const def = SURVIVORS.find((d) => d.data.id === s.id)!;
    const day = this.clock.currentDay;
    return {
      title: `A question for ${s.data.name}`,
      speaker: s.id,
      text: line ?? 'Choose something you would like to ask.',
      options: [
        ...def.personalQuestions.map((topic) => {
          const questionKey = `personal_question_${s.id}_${topic.id}`;
          const askedToday = this.daily[questionKey] === day;
          const locked = topic.unlockRespect !== undefined && s.data.respect < topic.unlockRespect;
          const label = locked
            ? `🔒 ${topic.question} (requires ${topic.unlockRespect} respect; current: ${Math.floor(s.data.respect)})`
            : topic.question;
          return {
            label: askedToday ? `${label} (asked today)` : label,
            disabled: askedToday || locked,
            run: () => {
              this.daily[questionKey] = day;
              return {
                title: s.data.name,
                speaker: s.id,
                text: this.personalAnswer(topic.answer),
                options: [
                  { label: topic.supportiveReply, run: () => {
                    const rewardKey = `personal_question_reward_${s.id}`;
                    if (this.daily[rewardKey] !== day) {
                      this.daily[rewardKey] = day;
                      this.relationships.apply(s.data, 'personal_question', day, this.clock.currentMinute);
                      s.data.morale = clamp(s.data.morale + 2);
                      return this.personalQuestions(s, 'They appreciate you taking the time to listen.');
                    }
                    return this.personalQuestions(s, 'They seem glad you asked, even if you have already shared a thoughtful moment today.');
                  } },
                  { label: 'Ask another question', run: () => this.personalQuestions(s, 'What else would you like to ask?') },
                  { label: 'Back to conversation', run: () => this.talk(s, 'Thanks for telling me. What would you like to do?') },
                  { label: 'End conversation', run: () => null },
                ],
              };
            },
          };
        }),
        { label: 'Back to conversation', run: () => this.talk(s) },
        { label: 'End conversation', run: () => null },
      ],
    };
  }
  private personalAnswer(answer: string | { when: 'front_door_repaired' | 'drawing_desk_built'; fallback: string; improved: string }): string {
    if (typeof answer === 'string') return answer;
    const improvementComplete = answer.when === 'front_door_repaired'
      ? this.door.durability >= 100
      : this.registry.get('drawing_desk')?.built === true && (this.registry.get('drawing_desk')?.durability ?? 0) > 0;
    return improvementComplete ? answer.improved : answer.fallback;
  }
  private reply(s: Survivor, refusal: string | null): Menu {
    return { title: s.data.name, speaker: s.id, text: refusal ?? 'Sure. I’ll head over now.', options: [] };
  }

  craft(recipe: Recipe): boolean {
    if (recipe.work || (recipe.unlock && !this.research.isUnlocked(recipe.unlock))) return false;
    const station = recipe.station === 'workbench' ? this.registry.get('workbench')
      : recipe.station === 'stove' ? this.registry.get('stove') : undefined;
    if (!station?.built) return false;
    if (recipe.output === 'barricade' && (this.door.durability <= 0 || this.door.bracing >= this.maxBracing)) return false;
    if (!this.resources.craft(recipe)) return false;
    if (recipe.output === 'barricade') this.door.reinforce(40, this.maxBracing);
    return true;
  }
  get maxBracing(): number { return this.research.isUnlocked('better_barricades') ? 80 : 40; }

  useItem(id: string): boolean {
    if (!this.resources.shared(id)) return false;
    if (id === 'handtorch' && this.player.torchTime <= 0) {
      this.player.torchTime = HAND_TORCH.seconds;
      this.resources.takeShared(id);
      this.say('Hand torch lit. 30 seconds.', 'good');
      return true;
    }
    if (id === 'bandage' && this.player.health < 100) this.player.health = clamp(this.player.health + 35);
    else if (id === 'food' && (this.player.health < 100 || this.player.stamina < 100)) {
      this.player.health = clamp(this.player.health + 10);
      this.player.stamina = 100;
    } else if (id === 'stew') {
      for (const s of this.survivors) { this.needs.eat(s.data, 60); s.data.morale = clamp(s.data.morale + 20); }
      this.player.health = 100;
    } else if (id === 'porridge') {
      for (const s of this.survivors) { this.needs.eat(s.data, 45); s.data.morale = clamp(s.data.morale + 8); }
    } else return false;
    this.resources.takeShared(id);
    this.say(`Used ${ITEMS[id].name}.`);
    return true;
  }

  private note(title: string, text: string, options: MenuOption[] = []): Menu { return { title, text, options }; }
  private cost(r: Recipe): string { return Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(', '); }
  private isRecipeTaskAvailable(recipe: Recipe, targetId: string): boolean {
    if (!recipe.work || (recipe.unlock && !this.research.isUnlocked(recipe.unlock)) ||
      !this.resources.canCraft(recipe)) return false;
    const station = this.registry.get(targetId);
    if (!station?.built) return false;
    return recipe.station === 'stove'
      ? station.objectType === 'Kitchen'
      : recipe.station === 'smokehouse' && station.objectType === 'ConstructionSite' &&
        station.metadata.planId === 'smokehouse' && station.metadata.completed === true;
  }
  private recipeTaskOptions(station: 'stove' | 'smokehouse', targetId: string): MenuOption[] {
    const type: TaskType = station === 'stove' ? 'COOK' : 'PRODUCE';
    return RECIPES.filter((recipe) => recipe.station === station && recipe.work).flatMap((recipe) =>
      this.survivors.map((survivor) => ({
        label: `Ask ${survivor.data.name} to ${station === 'stove' ? 'prepare' : 'make'} ${recipe.name} (${this.cost(recipe)}; work)`,
        disabled: !!this.tasks.activeFor(survivor.id) || !this.isRecipeTaskAvailable(recipe, targetId),
        run: () => this.reply(survivor, this.assign(survivor.id, type, targetId, undefined, recipe.id)),
      })));
  }
  private craftOptions(station: Recipe['station'], back: () => Menu): MenuOption[] {
    return RECIPES.filter((r) => r.station === station && !r.work).map((r) => {
      const locked = !!r.unlock && !this.research.isUnlocked(r.unlock);
      return {
        label: locked ? `${r.name} (needs research)` : `${r.name} (${this.cost(r)})`,
        disabled: locked || !this.resources.canCraft(r),
        run: () => { if (this.craft(r)) this.say(`Made: ${r.name}.`, 'good'); return back(); },
      };
    });
  }

  interact(o: InteractiveObject): Menu {
    const again = () => this.interact(o);
    if (o.metadata.constructionStarted === true && !o.built) return this.constructionSiteMenu(o, again);
    if (o instanceof Door) {
      const front = o.id === 'front_door';
      const occupied = [this.player, ...this.survivors].some((c) => { const t = toTile(c.position); return t.x === o.tile.x && t.y === o.tile.y; });
      const options: MenuOption[] = [{ label: o.isOpen ? 'Close' : 'Open', disabled: o.durability <= 0 || (o.isOpen && occupied), run: () => { o.setOpen(!o.isOpen); return null; } }];
      if (front) options.push(
        { label: 'Repair +20 (1 wood)', disabled: o.durability >= 100 || !this.resources.player.count('wood') || occupied, run: () => { if (this.resources.player.remove('wood')) o.repair(20); return again(); } },
        { label: 'Reinforce +20 bracing (2 wood)', disabled: o.durability <= 0 || o.bracing >= this.maxBracing || this.resources.player.count('wood') < 2, run: () => { if (this.resources.player.remove('wood', 2)) o.reinforce(20, this.maxBracing); return again(); } },
      );
      return this.note(o.name, front ? `Condition: ${o.stage} (${Math.round(o.durability)}/100). Bracing ${Math.round(o.bracing)}/${this.maxBracing}.` : 'A plain wooden door.', options);
    }
    switch (o.objectType) {
      case 'Bookshelf':
        return this.note(o.name, 'Dusty spines. Some of them hum.', this.research.availableBooks().map((b) => ({
          label: `${b.title} — ${this.research.percent(b.id)}%`,
          run: () => this.note(b.title, `${b.category}. ${b.description}`, [{ label: 'Back', run: again }]),
        })));
      case 'ReadingDesk':
        return this.note(o.name, 'Who should study what? Sarah reads far faster than Mike.', this.research.availableBooks().flatMap((b) =>
          this.survivors.map((s) => ({
            label: `${s.data.name}: ${b.title} (${this.research.percent(b.id)}%)`,
            disabled: this.research.isComplete(b.id),
            run: () => this.reply(s, this.assign(s.id, 'RESEARCH', o.id, b.id)),
          }))));
      case 'Workbench':
        return this.note(o.name, 'Tools, shavings and one very old radio.', [
          ...this.craftOptions('workbench', again),
          ...this.constructionOptions(again),
        ]);
      case 'Kitchen': return this.note(o.name, 'Prepare a quick recipe yourself or ask a survivor to spend time cooking a researched pantry meal.', [
        ...this.craftOptions('stove', again),
        ...this.recipeTaskOptions('stove', o.id),
      ]);
      case 'Tree': {
        const cleared = o.metadata.cleared === true;
        if (cleared) return this.note(o.name, o.metadata.stumpRemoved ? 'The stump is gone.' : 'The tree is gone; its stump can still be removed.', [
          { label: 'Remove stump', disabled: o.metadata.stumpRemoved === true || !this.resources.canAffordShared({ axe_basic: 1 }) && !this.resources.canAffordShared({ axe_iron: 1 }),
            run: () => {
              if (this.removeTreeStump(o.id)) this.say('Cleared the stump and opened the tile.', 'good');
              return again();
            } },
        ]);
        const toolMessage = this.homestead.canChop(o) ? '' : ' A basic or iron axe must be in shared storage.';
        return this.note(o.name, `${String(o.metadata.kind)} tree · strength ${Math.ceil(Number(o.metadata.health))}/${Number(o.metadata.maxHealth)}.${toolMessage}`, [
          { label: 'Chop once', disabled: !this.homestead.canChop(o) || this.player.stamina < TREE_HIT_COST, run: () => { this.chopTree(o.id); return again(); } },
          ...this.survivors.map((survivor) => ({
            label: `Ask ${survivor.data.name} to chop`,
            disabled: !this.isValidTarget('CHOP', o.id) || !!this.tasks.activeFor(survivor.id),
            run: () => this.reply(survivor, this.assign(survivor.id, 'CHOP', o.id)),
          })),
        ]);
      }
      case 'ConstructionSite': {
        const planId = String(o.metadata.planId);
        const plan = this.homestead.plan(planId);
        if (!plan) return this.note(o.name, 'A homestead project is being built here.');
        return this.constructionSiteMenu(o, again);
      }
      case 'PlayingCards': {
        const invitations = this.survivors.map((s) => {
          const partner = this.survivors.find((other) => other !== s);
          const available = this.availableEntertainment(s.id).some((activity) => activity.objectId === o.id && activity.isSocial);
          return {
            label: `Invite ${partner?.data.name ?? 'someone'} to play cards`,
            disabled: !available,
            run: () => {
              this.assignRecreation(s.id, o.id, 'games');
              return this.note(o.name, `${s.data.name} is heading over for a game of cards.`);
            },
          };
        });
        return this.note(o.name, 'A well-worn deck. The survivors can meet here for a quiet game and a little company.', invitations);
      }
      case 'Bed':
        if (o.metadata.owner !== 'player') return this.note(o.name, 'Not your bed.');
        return this.note(o.name, this.threatActive() ? 'No sleeping while a ghost is about!' : 'Soft enough. Sleep until 07:00?', [
          { label: 'Sleep', disabled: this.threatActive(), run: () => { this.sleep(); return null; } },
        ]);
      case 'StorageChest': {
        const { player, storage } = this.resources;
        const move = (from: typeof player, to: typeof player, verb: string) =>
          ['wood', 'stone', 'food', 'cloth', 'crystal', 'essence', 'seeds', 'log', 'branch', 'plank', 'iron_scrap', 'axe_basic', 'axe_iron'].filter((id) => from.count(id)).map((id) => ({
            label: `${verb} ${Math.min(5, from.count(id))} ${id}`,
            run: () => { from.transfer(to, id, 5); return again(); },
          }));
        const held = Object.entries(storage.items).map(([k, v]) => `${v} ${k}`).join(', ') || 'empty';
        return this.note(o.name, `Stored: ${held}. Survivors can draw on these.`, [...move(player, storage, 'Store'), ...move(storage, player, 'Take')]);
      }
      case 'Fireplace': {
        const used = this.daily.fire === this.clock.currentDay;
        return this.note(o.name, used ? 'The fire is crackling happily.' : 'A cold hearth.', [{
          label: 'Light a fire (1 wood)', disabled: used || !this.resources.player.count('wood'),
          run: () => {
            this.resources.player.remove('wood');
            this.daily.fire = this.clock.currentDay;
            for (const s of this.survivors) s.data.morale = clamp(s.data.morale + 12);
            this.say('The house feels warmer. Spirits lift.', 'good');
            return again();
          },
        }]);
      }
      case 'Garden': {
        const cropId = typeof o.metadata.cropId === 'string' ? o.metadata.cropId : null;
        if (!cropId) return this.note(o.name, 'Plant a seed, water it each day, and harvest after 2–3 days.', CROPS.map((crop) => ({
          label: `Plant ${crop.name} (1 seed, ${crop.daysToGrow} days)`,
          disabled: this.resources.shared('seeds') < 1,
          run: () => {
            if (this.farming.plant(o, crop.id, this.resources)) this.say(`${crop.name} planted. Water the garden today.`, 'good');
            return again();
          },
        })));
        if (this.farming.stage(o) === 'ready') return this.note(o.name, `${this.farming.cropName(o)} are ready to harvest.`, [{
          label: `Harvest ${this.farming.cropName(o)}`,
          run: () => { const yieldAmount = this.farming.harvest(o, this.resources); this.say(`Harvested ${yieldAmount} food.`, 'good'); return again(); },
        }]);
        const watered = Number(o.metadata.wateredDay) === this.clock.currentDay;
        const crop = CROPS.find((entry) => entry.id === cropId)!;
        const progress = `${Math.min(Number(o.metadata.growthDays ?? 0), crop.daysToGrow)}/${crop.daysToGrow} growth days`;
        return this.note(o.name, `${this.farming.cropName(o)}: ${this.farming.stage(o)} (${progress}). Watered ${watered ? 'today' : 'not yet today'}.`, [
          { label: watered ? 'Watered today' : 'Water today', disabled: watered, run: () => { this.farming.water(o, this.clock.currentDay); return again(); } },
        ]);
      }
      case 'ResourcePile': {
        const stock = Number(o.metadata.stock);
        const item = String(o.metadata.item);
        const amount = Number(o.metadata.remainingAmount ?? o.metadata.amount);
        const itemName = ITEMS[item]?.name ?? item;
        return this.note(o.name, stock ? `There is ${itemName.toLowerCase()} to collect.` : 'Picked clean. Check again tomorrow.', [{
          label: `Collect ${amount} ${itemName}`, disabled: !stock,
          run: () => {
            const added = this.gain(item, amount);
            if (added === amount) {
              o.metadata.stock = stock - 1;
              delete o.metadata.remainingAmount;
            } else if (added > 0) o.metadata.remainingAmount = amount - added;
            this.say(added ? `+${added} ${itemName.toLowerCase()}` : 'Your pack is full.', added ? 'good' : 'alert');
            return again();
          },
        }]);
      }
      case 'SearchContainer': {
        const item = String(o.metadata.item);
        const remaining = Math.max(0, Number(o.metadata.amount) || 0);
        const bookId = typeof o.metadata.bookId === 'string' ? o.metadata.bookId : '';
        if (bookId) {
          const book = this.research.book(bookId);
          const found = this.research.isDiscovered(bookId);
          const completed = this.research.isComplete(bookId);
          return this.note(o.name, found ? `${book?.title ?? 'The book'} is in the Research collection (${this.research.copyCount(bookId)} ${this.research.copyCount(bookId) === 1 ? 'copy' : 'copies'}).` : 'A useful book is tucked inside.', [{
            label: found ? `Take another copy of ${book?.title ?? 'book'}` : `Take ${book?.title ?? 'book'}`,
            disabled: remaining === 0,
            run: () => {
              const duplicate = found;
              if (this.research.discover(bookId)) {
                o.metadata.amount = 0;
                o.metadata.searched = true;
                this.say(duplicate
                  ? completed ? `Added another copy of ${book!.title} to the collection.` : `The extra copy of ${book!.title} adds 20% study progress.`
                  : `Found ${book!.title}. It is available in Research.`, 'good');
              }
              return again();
            },
          }]);
        }
        return this.note(o.name, remaining ? `There may be ${remaining} ${ITEMS[item]?.name.toLowerCase() ?? item} inside.` : 'Already searched. Nothing useful remains.', [{
          label: remaining ? `Take ${remaining} ${ITEMS[item]?.name ?? item}` : 'Nothing left to take',
          disabled: remaining === 0,
          run: () => {
            const added = this.gain(item, remaining);
            if (added) {
              const left = remaining - added;
              o.metadata.amount = left;
              o.metadata.searched = left === 0;
            }
            this.say(added ? `+${added} ${ITEMS[item]?.name.toLowerCase() ?? item}` : 'Your pack is full.', added ? 'good' : 'alert');
            return again();
          },
        }]);
      }
      case 'Damaged':
        return this.note(o.name, o.durability >= 100 ? 'Good as new.' : `Condition ${Math.round(o.durability)}/100.`, [
          { label: 'Fix a little (1 wood)', disabled: o.durability >= 100 || !this.resources.player.count('wood'), run: () => { this.resources.player.remove('wood'); o.durability = clamp(o.durability + 15); return again(); } },
          { label: 'Ask Mike to repair it', disabled: o.durability >= 100, run: () => this.reply(this.survivor('mike'), this.assign('mike', 'REPAIR', o.id)) },
        ]);
      case 'Torch': return this.torchMenu();
      default: return this.note(o.name, 'Cozy.');
    }
  }
}
