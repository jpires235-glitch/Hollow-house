import type { CharacterState, SurvivorData } from '../core/types';
import { clamp } from '../core/types';
import type { RecreationOption } from '../data/entertainment';
import { activeEntry } from './NPCSchedule';
import { chooseAction, type Action, type Candidate } from './DecisionEngine';

export interface BrainContext {
  minute: number;
  now: number;
  threat: { inside: boolean; doorHealth: number } | null;
  task: { id: string; type: string; targetId: string } | null;
  following: boolean;
  wood: number;
  food: number;
  entertainment: RecreationOption[];
}

const TASK_STATE = {
  REPAIR: 'REPAIRING', RESEARCH: 'READING', FARM: 'WORKING', GATHER: 'WORKING',
  CHOP: 'WORKING', PROCESS: 'WORKING', COOK: 'WORKING', PRODUCE: 'WORKING', CONSTRUCT: 'WORKING', BUILD: 'WORKING',
  DEFEND: 'DEFENDING', SOCIALIZE: 'SOCIALIZING', REST: 'SLEEPING',
} as const;

const SCHEDULE_ACTION: Record<string, Omit<Action, 'targetId'>> = {
  wake: { id: 'wake', label: 'Waking up', state: 'IDLE' },
  visit: { id: 'visit', label: 'Pottering about', state: 'IDLE' },
  work: { id: 'work', label: 'Tinkering', state: 'WORKING' },
  eat: { id: 'eat', label: 'Eating', state: 'IDLE' },
  research: { id: 'research', label: 'Studying', state: 'READING' },
  read: { id: 'read', label: 'Reading', state: 'READING' },
  socialize: { id: 'socialize', label: 'Chatting by the fire', state: 'SOCIALIZING' },
  sleep: { id: 'sleep', label: 'Sleeping', state: 'SLEEPING' },
};

const RECREATION_STATE: Record<RecreationOption['hobby'], CharacterState> = {
  reading: 'READING',
  music: 'SOCIALIZING',
  gardening: 'WORKING',
  cooking: 'WORKING',
  drawing: 'READING',
  woodworking: 'WORKING',
  games: 'SOCIALIZING',
  socializing: 'SOCIALIZING',
  exploration: 'WALKING',
  animal_care: 'SOCIALIZING',
};

export function calculateEntertainmentUtility(s: SurvivorData, activity: RecreationOption): number {
  const b = s.boredom;
  let score = activity.basePriority + b.boredom * 0.35;
  if (b.favoriteHobbies.includes(activity.hobby)) score += 30;
  if (b.dislikedHobbies.includes(activity.hobby)) score -= 25;
  if (activity.isSocial && activity.partnerId && b.preferredSocialPartners.includes(activity.partnerId)) score += 15;
  if (activity.hobby === 'reading') score += (s.personality.intellectual ?? s.personality.curiosity) * 15;
  if (activity.hobby === 'drawing') score += (s.personality.creative ?? 0) * 20;
  if (activity.hobby === 'games') score += (s.personality.competitiveness ?? 0) * 15;
  if (b.lastCompletedHobby === activity.hobby) score -= 25;
  if (activity.manual) score += 22;
  return clamp(score);
}

export class NPCBrain {
  candidates(s: SurvivorData, ctx: BrainContext): Candidate[] {
    const p = s.personality;
    const list: Candidate[] = [];
    const entry = activeEntry(s.schedule, ctx.minute);

    if (ctx.threat) {
      const defendAssigned = ctx.task?.type === 'DEFEND';
      const hurt = s.health < 30;
      list.push({
        id: 'defend', label: 'Defending the house', state: 'DEFENDING', targetId: null, basePriority: 50,
        personalityModifier: 0.5 + p.bravery + p.protective * 0.4,
        skillModifier: 0.7 + s.skills.combat * 0.1,
        needModifier: hurt ? 0.2 : s.energy < 15 ? 0.6 : 1,
        eventModifier: defendAssigned ? 1.6 : 1,
      });
      list.push({
        id: 'flee', label: 'Taking cover', state: 'FLEEING', targetId: null, basePriority: 55,
        personalityModifier: 1.6 - p.bravery,
        needModifier: hurt ? 1.8 : 1,
        eventModifier: defendAssigned ? 0.3 : ctx.threat.inside ? 1.15 : 1,
      });
      list.push({
        id: 'brace', label: 'Bracing the front door', state: 'REPAIRING', targetId: 'front_door', basePriority: 50,
        personalityModifier: 0.6 + p.practicality * 0.6,
        skillModifier: 0.5 + s.skills.construction * 0.25,
        needModifier: hurt ? 0.2 : 1,
        eventModifier: ctx.threat.doorHealth < 70 ? 1.5 : 0.7,
        valid: !ctx.threat.inside && ctx.wood > 0 && ctx.threat.doorHealth > 0 && s.skills.construction >= 3,
      });
      return list;
    }

    if (ctx.following)
      list.push({ id: 'follow', label: 'Following you', state: 'FOLLOWING', targetId: 'player', basePriority: 75 });
    if (entry) {
      const action = SCHEDULE_ACTION[entry.activity];
      list.push({
        ...action, targetId: entry.targetId, basePriority: entry.priority,
        needModifier: entry.activity === 'eat' && s.hunger > 90 ? 0.6 : 1,
      });
    }
    if (ctx.task)
      list.push({
        id: `task:${ctx.task.id}`, label: `Task: ${ctx.task.type.toLowerCase()}`,
        // With no ghost about, a guard simply waits by the door.
        state: ctx.task.type === 'DEFEND' ? 'IDLE' : TASK_STATE[ctx.task.type as keyof typeof TASK_STATE], targetId: ctx.task.targetId,
        basePriority: 65,
        // Sleep and meals still come first; everything else yields to the task.
        scheduleWeight: entry?.activity === 'sleep' ? 0.6 : entry?.activity === 'eat' ? 0.9 : 1.15,
      });
    const canTakeRecreation = !ctx.task && s.health > 30 && s.hunger > 15 && s.energy > 15;
    if (canTakeRecreation) for (const activity of ctx.entertainment) {
      const activeSession = s.boredom.currentActivity === activity.hobby &&
        s.boredom.activityObjectId === activity.objectId;
      const allowed = activity.manual || activeSession ||
        (ctx.now >= s.boredom.recreationCooldownUntil && s.boredom.boredom > 25);
      if (!allowed) continue;
      const hobby = activity.activityLabel.toLowerCase();
      const utility = calculateEntertainmentUtility(s, activity);
      list.push({
        id: `recreation:${activity.objectId}:${activity.hobby}`,
        label: activity.manual ? `Choosing ${hobby}` : `${activity.isSocial ? 'Joining in' : 'Enjoying'} ${hobby}`,
        state: RECREATION_STATE[activity.hobby],
        targetId: activity.objectId,
        basePriority: Math.min(78, activeSession ? Math.max(68, utility) : utility),
        scheduleWeight: activity.manual ? 1.1 : 1,
        valid: true,
        recreation: activity,
      });
    }
    list.push({
      id: 'eat_now', label: 'Looking for food', state: 'IDLE', targetId: 'stove', basePriority: 40,
      needModifier: s.hunger < 30 ? 2.3 : 0, valid: ctx.food > 0,
    });
    list.push({
      id: 'nap', label: 'Having a nap', state: 'SLEEPING', targetId: `bed_${s.id}`, basePriority: 40,
      needModifier: s.energy < 20 ? 2.4 : 0,
    });
    list.push({
      id: 'cheer_up', label: 'Seeking company', state: 'SOCIALIZING', targetId: 'fireplace', basePriority: 35,
      needModifier: s.morale < 30 ? 2 : 0,
    });
    list.push({
      id: 'idle', label: 'Relaxing', state: 'IDLE', targetId: s.skills.research >= 4 ? 'bookshelf_1' : 'workbench',
      basePriority: 10, personalityModifier: 1 + p.curiosity * 0.2,
    });
    return list;
  }

  decide(s: SurvivorData, ctx: BrainContext): Action {
    const best = chooseAction(this.candidates(s, ctx))!;
    return { id: best.id, label: best.label, state: best.state, targetId: best.targetId, recreation: best.recreation };
  }
}
