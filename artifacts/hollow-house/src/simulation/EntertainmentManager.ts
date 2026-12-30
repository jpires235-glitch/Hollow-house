import type { EventBus } from '../core/EventBus';
import { clamp, type Hobby, type Vector2 } from '../core/types';
import { HOBBY_LABELS, ENTERTAINMENT_OBJECTS, type RecreationOption } from '../data/entertainment';
import type { Player } from '../entities/Player';
import type { Survivor } from '../entities/Survivor';
import type { BoredomManager } from './BoredomManager';
import type { RelationshipManager } from './RelationshipManager';
import type { TaskManager } from './TaskManager';
import type { InteractableRegistry } from '../world/InteractableRegistry';
import type { CollisionGrid } from '../world/CollisionGrid';
import { roomAt } from '../world/RoomManager';
import { toTile } from '../ai/Steering';

interface EntertainmentWorld {
  survivors: Survivor[];
  player: Player;
  registry: InteractableRegistry;
  grid: CollisionGrid;
  relationships: RelationshipManager;
  tasks: TaskManager;
  boredom: BoredomManager;
  bus: EventBus;
  threatActive(): boolean;
  now(): number;
  nowDay(): number;
  destinationFor(s: Survivor, actionId: string, targetId: string | null): Vector2 | null;
  say(text: string, tone?: 'info' | 'good' | 'alert'): void;
}

export interface FurniturePlacementPreview {
  objectId: string;
  mode: 'move';
  tile: Vector2;
  valid: boolean;
  reason: string;
}

export class EntertainmentManager {
  private placement: FurniturePlacementPreview | null = null;
  constructor(private readonly world: EntertainmentWorld) {}

  get placementPreview(): FurniturePlacementPreview | null { return this.placement; }

  availableFor(survivorId: string): RecreationOption[] {
    const s = this.survivor(survivorId);
    if (this.world.threatActive()) return [];
    const b = s.data.boredom;
    const options: RecreationOption[] = [];
    for (const definition of ENTERTAINMENT_OBJECTS) {
      const object = this.world.registry.get(definition.id);
      if (!object?.built || !object.isInteractable || roomAt(toTile(object.position))?.id !== definition.requiredRoom) continue;
      if (definition.requiresBook && Number(object.metadata.bookCount) <= 0) continue;
      const resumingThisActivity = b.currentActivity !== null && b.activityObjectId === object.id;
      if (b.currentActivity && (!resumingThisActivity || !definition.activities.includes(b.currentActivity))) continue;
      const manualTargetedHere = b.manualActivityTargetId === null || b.manualActivityTargetId === object.id;
      const occupied = this.world.survivors.filter((other) => other.id !== s.id && other.data.boredom.activityObjectId === object.id);
      const hasRoom = occupied.length < definition.interactionSlots;
      const isCurrentSession = b.activityObjectId === object.id && b.currentActivity !== null;
      if (!hasRoom && !isCurrentSession) continue;

      const partner = occupied.find((other) => other.data.boredom.activityPartnerId === s.id) ??
        this.world.survivors.find((other) => other.id !== s.id && !other.data.boredom.activityObjectId &&
          !this.world.tasks.activeFor(other.id) && !other.following && other.state !== 'SLEEPING' &&
          other.health > 30 && other.data.hunger > 15 && other.data.energy > 15);
      for (const hobby of definition.activities) {
        if (!definition.applicableHobbies.includes(hobby) || !manualTargetedHere) continue;
        const manual = b.manualActivity === hobby && (b.manualActivityTargetId === null || b.manualActivityTargetId === object.id);
        if (b.manualActivity && !manual) continue;
        const matchedPartner = definition.social && partner && (hasRoom || isCurrentSession) ? partner : null;
        if (definition.social && !definition.individual && !matchedPartner) continue;
        options.push({
          objectId: object.id,
          objectName: object.name,
          hobby,
          activityLabel: definition.activityLabel ?? HOBBY_LABELS[hobby],
          durationMinutes: definition.durationMinutes,
          entertainmentValue: definition.entertainmentValue,
          basePriority: definition.basePriority,
          isSocial: !!matchedPartner,
          partnerId: matchedPartner?.id ?? null,
          manual,
        });
      }
    }
    return options;
  }

  buildables(): { id: string; name: string; room: string; built: boolean; planned: boolean; progress: number; cost: Record<string, number> }[] {
    return ENTERTAINMENT_OBJECTS.filter((definition) => !!definition.buildCost).map((definition) => {
      const object = this.world.registry.get(definition.id)!;
      const planned = object.metadata.constructionStarted === true && !object.built;
      const requiredWork = Number(object.metadata.requiredWork ?? definition.buildWork ?? 1);
      return {
        id: object.id,
        name: object.name,
        room: definition.requiredRoom,
        built: object.built,
        planned,
        progress: planned ? Math.floor(Number(object.metadata.progress ?? object.metadata.buildProgress ?? 0) / Math.max(1, requiredWork) * 100) : 0,
        cost: { ...definition.buildCost! },
      };
    });
  }

  beginMove(objectId: string): boolean {
    const definition = ENTERTAINMENT_OBJECTS.find((entry) => entry.id === objectId && entry.buildCost);
    const object = this.world.registry.get(objectId);
    if (!definition || !object || !object.built || object.metadata.constructionStarted === true) return false;
    this.placement = { objectId, mode: 'move', tile: { ...object.tile }, valid: false, reason: 'Move it to open floor in the same room.' };
    this.updatePlacement(this.placement.tile);
    return true;
  }

  updatePlacement(tile: Vector2): FurniturePlacementPreview | null {
    if (!this.placement) return null;
    const checked = this.checkPlacement(this.placement.objectId, tile);
    this.placement = { objectId: this.placement.objectId, mode: this.placement.mode, tile: { x: Math.floor(tile.x), y: Math.floor(tile.y) }, ...checked };
    return this.placement;
  }

  cancelPlacement(): void { this.placement = null; }

  placeAt(tile: Vector2): string | null {
    if (!this.placement) return 'Choose a furnishing before placing it.';
    const preview = this.updatePlacement(tile)!;
    if (!preview.valid) return preview.reason;
    if (!this.moveBuilt(preview.objectId, preview.tile)) return 'Could not move that furnishing.';
    this.placement = null;
    return null;
  }

  private moveBuilt(objectId: string, tile: Vector2): boolean {
    const object = this.world.registry.get(objectId);
    if (!object?.built || object.metadata.constructionStarted === true) return false;
    if (object.blocking)
      for (let y = 0; y < object.h; y++)
        for (let x = 0; x < object.w; x++)
          this.world.grid.setBlocked(object.tile.x + x, object.tile.y + y, false);
    object.moveToTile(tile);
    if (object.blocking)
      for (let y = 0; y < object.h; y++)
        for (let x = 0; x < object.w; x++)
          this.world.grid.setBlocked(object.tile.x + x, object.tile.y + y, true, object.id);
    for (const survivor of this.world.survivors) survivor.needsDecision = true;
    return true;
  }

  isBuildSite(objectId: string): boolean {
    const definition = ENTERTAINMENT_OBJECTS.find((entry) => entry.id === objectId && entry.buildCost);
    const object = this.world.registry.get(objectId);
    return !!definition && !!object && object.metadata.constructionStarted === true && !object.built;
  }

  buildRequiredWork(objectId: string): number {
    const object = this.world.registry.get(objectId);
    return Number(object?.metadata.requiredWork ?? 0);
  }

  addBuildWork(objectId: string, amount: number): boolean {
    if (!this.isBuildSite(objectId)) return false;
    const object = this.world.registry.get(objectId)!;
    const requiredWork = this.buildRequiredWork(objectId);
    if (requiredWork <= 0) return false;
    const progress = Math.min(requiredWork, Number(object.metadata.buildProgress ?? 0) + Math.max(0, amount));
    object.metadata.buildProgress = progress;
    if (progress < requiredWork) return false;

    object.metadata.built = true;
    object.metadata.constructionStarted = false;
    delete object.metadata.buildProgress;
    delete object.metadata.requiredWork;
    if (object.blocking)
      for (let y = 0; y < object.h; y++)
        for (let x = 0; x < object.w; x++)
          this.world.grid.setBlocked(object.tile.x + x, object.tile.y + y, true, object.id);
    for (const survivor of this.world.survivors) survivor.needsDecision = true;
    this.world.say(`${object.name} is finished and ready to use.`, 'good');
    return true;
  }

  private checkPlacement(objectId: string, tile: Vector2): Pick<FurniturePlacementPreview, 'valid' | 'reason'> {
    const definition = ENTERTAINMENT_OBJECTS.find((entry) => entry.id === objectId && entry.buildCost);
    const object = this.world.registry.get(objectId);
    if (!definition || !object || !object.built)
      return { valid: false, reason: 'That furnishing cannot be moved.' };
    const x = Math.floor(tile.x);
    const y = Math.floor(tile.y);
    const cells = Array.from({ length: object.h }, (_, dy) =>
      Array.from({ length: object.w }, (_, dx) => ({ x: x + dx, y: y + dy }))).flat();
    if (cells.some((cell) => roomAt(cell)?.id !== definition.requiredRoom))
      return { valid: false, reason: `Keep it on open floor in the ${definition.requiredRoom.replace('_', ' ')}.` };
    if (cells.some((cell) => !this.world.grid.isWalkable(cell.x, cell.y) &&
      this.world.grid.get(cell.x, cell.y)?.blockingObjectId !== object.id))
      return { valid: false, reason: 'That spot is blocked.' };
    if (object.metadata.constructionStarted === true) return { valid: false, reason: 'That item is already under construction.' };
    if (this.world.registry.all().some((other) => other.id !== object.id &&
      (other.built || other.metadata.constructionStarted === true) &&
      cells.some((cell) => cell.x >= other.tile.x && cell.x < other.tile.x + other.w &&
        cell.y >= other.tile.y && cell.y < other.tile.y + other.h)))
      return { valid: false, reason: 'That spot overlaps another object.' };
    if ([this.world.player, ...this.world.survivors].some((actor) => {
      const actorTile = toTile(actor.position);
      return cells.some((cell) => cell.x === actorTile.x && cell.y === actorTile.y);
    })) return { valid: false, reason: 'Move everyone away from that spot first.' };
    return { valid: true, reason: 'Valid spot. Click to move it here.' };
  }

  assign(survivorId: string, objectId: string, hobby: Hobby): string | null {
    const s = this.survivor(survivorId);
    const option = this.availableFor(survivorId).find((entry) => entry.objectId === objectId && entry.hobby === hobby);
    if (!option) return 'That activity is not available right now.';
    s.following = false;
    s.data.boredom.manualActivity = hobby;
    s.data.boredom.manualActivityTargetId = objectId;
    s.needsDecision = true;
    if (option.partnerId) {
      const partner = this.survivor(option.partnerId);
      partner.data.boredom.manualActivity = hobby;
      partner.data.boredom.manualActivityTargetId = objectId;
      partner.needsDecision = true;
    }
    return null;
  }

  encourageSocial(survivorId: string): string | null {
    const option = this.availableFor(survivorId)
      .filter((activity) => activity.isSocial && activity.partnerId)
      .sort((a, b) => Number(this.survivor(b.partnerId!).data.boredom.preferredSocialPartners.includes(survivorId)) -
        Number(this.survivor(a.partnerId!).data.boredom.preferredSocialPartners.includes(survivorId)))[0];
    return option ? this.assign(survivorId, option.objectId, option.hobby) : 'No shared activity is free right now.';
  }

  cancel(survivorId: string): void { this.cancelGroup(this.survivor(survivorId), true); }

  begin(s: Survivor, option: RecreationOption): void {
    const participants = [s, ...(option.partnerId ? [this.survivor(option.partnerId)] : [])];
    const action = {
      id: `recreation:${option.objectId}:${option.hobby}`,
      label: `${HOBBY_LABELS[option.hobby]} at ${option.objectName}`,
      state: this.recreationState(option.hobby),
      targetId: option.objectId,
      recreation: option,
    } as const;
    for (const participant of participants) {
      const b = participant.data.boredom;
      const sameSession = b.activityObjectId === option.objectId && b.currentActivity === option.hobby;
      if (!sameSession) {
        b.currentActivity = option.hobby;
        b.activityObjectId = option.objectId;
        b.activityProgressMinutes = 0;
        b.activityStarted = false;
      }
      b.activityPartnerId = participants.find((other) => other !== participant)?.id ?? null;
      participant.following = false;
      participant.apply(action, this.world.destinationFor(participant, action.id, action.targetId));
    }
  }

  update(gameMinutes: number): void {
    if (gameMinutes <= 0 || this.world.threatActive()) return;
    for (const s of this.world.survivors) {
      const b = s.data.boredom;
      const objectId = b.activityObjectId;
      const hobby = b.currentActivity;
      if (!objectId || !hobby || !s.action.id.startsWith('recreation:')) continue;
      const partner = b.activityPartnerId ? this.survivor(b.activityPartnerId) : null;
      if (partner && s.id > partner.id) continue;
      const participants = [s, ...(partner ? [partner] : [])];
      const allReady = participants.every((actor) => actor.data.boredom.activityObjectId === objectId &&
        actor.data.boredom.currentActivity === hobby && actor.action.id.startsWith('recreation:') &&
        actor.arrived && actor.state === actor.action.state);
      if (!allReady) continue;
      const definition = ENTERTAINMENT_OBJECTS.find((entry) => entry.id === objectId);
      if (!definition) continue;
      const starting = participants.some((actor) => !actor.data.boredom.activityStarted);
      if (starting && partner)
        this.world.bus.emit('SocialActivityStarted', { objectId, survivorIds: participants.map((actor) => actor.id), hobby });
      for (const actor of participants) {
        const activity = actor.data.boredom;
        if (!activity.activityStarted) {
          activity.activityStarted = true;
          activity.recentComment = partner ? 'It’s nice having company.' : 'I forgot how much I enjoyed this.';
          this.world.bus.emit('EntertainmentStarted', { survivorId: actor.id, objectId, hobby, partnerId: activity.activityPartnerId });
        }
        activity.activityProgressMinutes += gameMinutes;
      }
      if (participants[0].data.boredom.activityProgressMinutes < definition.durationMinutes) continue;
      if (partner) {
        this.world.relationships.bond(s.data, partner.data, 2);
        for (const actor of participants) actor.data.morale = clamp(actor.data.morale + (definition.moraleBonus ?? 3));
      }
      for (const actor of participants) {
        const competitiveBonus = hobby === 'games' ? (actor.data.personality.competitiveness ?? 0) * 10 : 0;
        this.complete(actor, objectId, hobby, definition.entertainmentValue + competitiveBonus);
      }
    }
  }

  maybeRequest(s: Survivor): void {
    const b = s.data.boredom;
    if (this.world.threatActive() || b.boredom < 81 || b.lastRequestDay === this.world.nowDay() || b.currentActivity) return;
    for (const hobby of b.favoriteHobbies) {
      const hasBuiltObject = ENTERTAINMENT_OBJECTS.some((definition) =>
        definition.activities.includes(hobby) && this.world.registry.get(definition.id)?.built);
      if (hasBuiltObject) continue;
      const blueprint = ENTERTAINMENT_OBJECTS.find((definition) =>
        definition.activities.includes(hobby) && definition.buildCost && !this.world.registry.get(definition.id)?.built);
      if (!blueprint) continue;
      const text = `Could we put together a ${this.world.registry.get(blueprint.id)!.name.toLowerCase()}? I miss ${HOBBY_LABELS[hobby].toLowerCase()}.`;
      b.lastRequestDay = this.world.nowDay();
      b.recentComment = text;
      this.world.bus.emit('PersonalRequestCreated', { survivorId: s.id, requestId: `${hobby}_object`, text });
      this.world.say(`${s.data.name}: “${text}”`);
      return;
    }
  }

  interrupt(survivorId: string, clearManual = false): void {
    this.cancelGroup(this.survivor(survivorId), clearManual);
  }

  private complete(s: Survivor, objectId: string, hobby: Hobby, value: number): void {
    const activity = s.data.boredom;
    const partnerId = activity.activityPartnerId;
    this.world.boredom.reduceForActivity(s.data, hobby, value, this.world.now(), partnerId);
    this.world.bus.emit('EntertainmentCompleted', { survivorId: s.id, objectId, hobby, partnerId });
    activity.currentActivity = null;
    activity.activityObjectId = null;
    activity.activityProgressMinutes = 0;
    activity.activityPartnerId = null;
    activity.activityStarted = false;
    activity.manualActivity = null;
    activity.manualActivityTargetId = null;
    s.needsDecision = true;
  }

  private cancelGroup(s: Survivor, clearManual: boolean): void {
    const b = s.data.boredom;
    const objectId = b.activityObjectId;
    const group = [s, ...(b.activityPartnerId ? [this.survivor(b.activityPartnerId)] : [])];
    for (const actor of group) {
      const activity = actor.data.boredom;
      if (activity.activityObjectId !== objectId) continue;
      activity.currentActivity = null;
      activity.activityObjectId = null;
      activity.activityProgressMinutes = 0;
      activity.activityPartnerId = null;
      activity.activityStarted = false;
      if (clearManual) {
        activity.manualActivity = null;
        activity.manualActivityTargetId = null;
      }
      actor.needsDecision = true;
    }
  }

  private recreationState(hobby: Hobby): 'READING' | 'SOCIALIZING' | 'WORKING' {
    if (hobby === 'reading' || hobby === 'drawing') return 'READING';
    if (hobby === 'music' || hobby === 'games' || hobby === 'socializing' || hobby === 'animal_care') return 'SOCIALIZING';
    return 'WORKING';
  }

  private survivor(id: string): Survivor { return this.world.survivors.find((s) => s.id === id)!; }
}
