import { clamp } from '../core/types';
import type { ResearchManager } from './ResearchManager';
import type { ResourceManager } from './ResourceManager';
import type { Survivor } from '../entities/Survivor';
import type { InteractableRegistry } from '../world/InteractableRegistry';
import { ROOMS } from '../world/RoomManager';

export interface HouseholdFactor {
  id: string;
  label: string;
  score: number;
  explanation: string;
}

export interface HouseholdSnapshot {
  homesteadLevel: number;
  homesteadTitle: string;
  homesteadScore: number;
  progressToNextLevel: number;
  wellbeing: number;
  factors: HouseholdFactor[];
  issues: string[];
  functionalRooms: number;
  totalRooms: number;
  availableBeds: number;
}

interface HouseholdWorld {
  survivors: Survivor[];
  resources: ResourceManager;
  registry: InteractableRegistry;
  research: ResearchManager;
  torchLit(): boolean;
  threatActive(): boolean;
}

const ROOM_FIXTURES: Record<string, string[]> = {
  kitchen: ['stove'],
  library: ['bookshelf_1', 'bookshelf_2', 'reading_desk'],
  bedroom: ['bed_player', 'bed_mike', 'bed_sarah'],
  workshop: ['workbench'],
  living: ['fireplace'],
  entrance: ['front_door'],
};
const LEVELS = [
  { score: 0, title: 'Basic Shelter' },
  { score: 6, title: 'Established Home' },
  { score: 10, title: 'Comfortable Homestead' },
  { score: 14, title: 'Thriving Household' },
  { score: 18, title: 'Well-Established Community' },
];
const average = (values: number[], fallback = 100): number =>
  values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : fallback;

/** Derives household progress and present-day wellbeing from existing simulation state. */
export class HouseholdManager {
  constructor(private readonly world: HouseholdWorld) {}

  snapshot(): HouseholdSnapshot {
    const residents = this.world.survivors;
    const functionalRooms = ROOMS.filter((room) => {
      const fixtureIds = ROOM_FIXTURES[room.id];
      return fixtureIds?.some((id) => {
        const object = this.world.registry.get(id);
        return !!object?.built && object.durability > 0;
      }) ?? false;
    });
    const roomsTotal = Object.keys(ROOM_FIXTURES).length;
    const beds = ['bed_player', ...residents.map((survivor) => `bed_${survivor.id}`)]
      .filter((id) => {
        const bed = this.world.registry.get(id);
        return !!bed?.built && bed.durability > 0;
      }).length;
    const repairable = this.world.registry.all().filter((object) => object.objectType === 'Damaged' || object.objectType === 'Door');
    const repairs = average(repairable.map((object) => object.durability));
    const foodInStore = this.world.resources.shared('food');
    const food = clamp(average(residents.map((s) => s.data.hunger)) * 0.75 + Math.min(foodInStore, 10) * 2.5);
    const rest = average(residents.map((s) => s.data.energy));
    const morale = average(residents.map((s) => s.data.morale));
    const safety = clamp((this.world.registry.get('front_door')?.durability ?? 0) * 0.45 +
      (this.world.torchLit() ? 35 : 0) + (this.world.threatActive() ? 0 : 20));
    const relationships = residents.flatMap((s) => Object.values(s.data.relationships));
    const social = average(relationships, 50);
    const recreation = average(residents.map((s) => 100 - s.data.boredom.boredom));
    const housing = clamp(repairs * 0.55 + functionalRooms.length / roomsTotal * 100 * 0.45);
    const factors: HouseholdFactor[] = [
      { id: 'food', label: 'Food security', score: food, explanation: `${foodInStore} shared food; survivor fullness also counts.` },
      { id: 'rest', label: 'Rest', score: rest, explanation: 'Average survivor energy.' },
      { id: 'morale', label: 'Morale', score: morale, explanation: 'Average individual morale.' },
      { id: 'safety', label: 'Safety', score: safety, explanation: 'Front-door condition, porch torch, and current danger.' },
      { id: 'social', label: 'Social connection', score: social, explanation: 'Average survivor-to-survivor relationship.' },
      { id: 'recreation', label: 'Recreation', score: recreation, explanation: 'Less boredom means a higher score.' },
      { id: 'housing', label: 'Housing condition', score: housing, explanation: `Repairs and working room facilities (${functionalRooms.length}/${roomsTotal}).` },
    ];
    const weights: Record<string, number> = {
      food: 0.2, rest: 0.15, morale: 0.15, safety: 0.2, social: 0.1, recreation: 0.1, housing: 0.1,
    };
    const wellbeing = Math.round(factors.reduce((sum, factor) => sum + factor.score * weights[factor.id], 0));
    const issues = factors.filter((factor) => factor.score < 35).map((factor) => {
      if (factor.id === 'food') return 'Food supplies or fullness are low.';
      if (factor.id === 'rest') return 'Someone needs more rest.';
      if (factor.id === 'morale') return 'Household morale is low.';
      if (factor.id === 'safety') return 'Improve the door or restore the porch torch.';
      if (factor.id === 'social') return 'Survivors could use more time together.';
      if (factor.id === 'recreation') return 'Survivors need more enjoyable activities.';
      return 'Repair the house or add working room facilities.';
    });

    const builtHobbies = this.world.registry.all().filter((object) =>
      ['Guitar', 'ChessTable', 'DrawingDesk', 'Garden'].includes(object.objectType) && object.built).length;
    const homesteadScore = functionalRooms.length + builtHobbies * 2 +
      Math.min(4, this.world.research.state.completed.length) * 0.5 + (this.world.torchLit() ? 2 : 0);
    let levelIndex = 0;
    for (let i = 1; i < LEVELS.length; i++) if (homesteadScore >= LEVELS[i].score) levelIndex = i;
    const level = LEVELS[levelIndex];
    const next = LEVELS[levelIndex + 1];
    const progressToNextLevel = next
      ? Math.round(clamp((homesteadScore - level.score) / (next.score - level.score) * 100))
      : 100;

    return {
      homesteadLevel: levelIndex + 1,
      homesteadTitle: level.title,
      homesteadScore: Math.round(homesteadScore * 10) / 10,
      progressToNextLevel,
      wellbeing,
      factors,
      issues,
      functionalRooms: functionalRooms.length,
      totalRooms: roomsTotal,
      availableBeds: beds,
    };
  }
}
