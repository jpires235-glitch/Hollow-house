import type { Hobby } from '../core/types';
import type { ObjectType } from '../entities/InteractiveObject';

export interface EntertainmentDefinition {
  id: string;
  objectType: ObjectType;
  requiredRoom: string;
  activities: Hobby[];
  activityLabel?: string;
  sharedMemoryAction?: string;
  durationMinutes: number;
  entertainmentValue: number;
  applicableHobbies: Hobby[];
  interactionSlots: number;
  social: boolean;
  individual: boolean;
  basePriority: number;
  moraleBonus?: number;
  requiresBook?: boolean;
  buildCost?: Record<string, number>;
  buildWork?: number;
}

export interface RecreationOption {
  objectId: string;
  objectName: string;
  hobby: Hobby;
  activityLabel: string;
  durationMinutes: number;
  entertainmentValue: number;
  basePriority: number;
  isSocial: boolean;
  partnerId: string | null;
  manual: boolean;
}

export const HOBBY_LABELS: Record<Hobby, string> = {
  reading: 'Reading',
  music: 'Music',
  gardening: 'Gardening',
  cooking: 'Cooking',
  drawing: 'Drawing',
  woodworking: 'Woodworking',
  games: 'Games',
  socializing: 'Socializing',
  exploration: 'Exploration',
  animal_care: 'Animal care',
};

/** Object capabilities are data-driven; the catalog can grow without changing NPC scoring. */
export const ENTERTAINMENT_OBJECTS: EntertainmentDefinition[] = [
  {
    id: 'bookshelf_1', objectType: 'Bookshelf', requiredRoom: 'library',
    activities: ['reading'], durationMinutes: 55, entertainmentValue: 34,
    applicableHobbies: ['reading'], interactionSlots: 1, social: false, individual: true,
    basePriority: 8, requiresBook: true,
  },
  {
    id: 'bookshelf_2', objectType: 'Bookshelf', requiredRoom: 'library',
    activities: ['reading'], durationMinutes: 55, entertainmentValue: 34,
    applicableHobbies: ['reading'], interactionSlots: 1, social: false, individual: true,
    basePriority: 8, requiresBook: true,
  },
  {
    id: 'workbench', objectType: 'Workbench', requiredRoom: 'workshop',
    activities: ['woodworking'], durationMinutes: 50, entertainmentValue: 32,
    applicableHobbies: ['woodworking'], interactionSlots: 1, social: false, individual: true,
    basePriority: 8,
  },
  {
    id: 'fireplace', objectType: 'Fireplace', requiredRoom: 'living',
    activities: ['socializing'], sharedMemoryAction: 'Sat by the fire', durationMinutes: 40, entertainmentValue: 30,
    applicableHobbies: ['socializing'], interactionSlots: 2, social: true, individual: true,
    basePriority: 10,
  },
  {
    id: 'playing_cards', objectType: 'PlayingCards', requiredRoom: 'kitchen',
    activities: ['games'], sharedMemoryAction: 'Played cards', durationMinutes: 45, entertainmentValue: 42,
    applicableHobbies: ['games'], interactionSlots: 2, social: true, individual: false,
    basePriority: 13, moraleBonus: 5,
  },
  {
    id: 'guitar', objectType: 'Guitar', requiredRoom: 'living',
    activities: ['music'], sharedMemoryAction: 'Played music', durationMinutes: 45, entertainmentValue: 38,
    applicableHobbies: ['music'], interactionSlots: 2, social: true, individual: true,
    basePriority: 10, buildCost: { wood: 5, cloth: 1 }, buildWork: 360,
  },
  {
    id: 'chess_table', objectType: 'ChessTable', requiredRoom: 'living',
    activities: ['games'], sharedMemoryAction: 'Played chess', durationMinutes: 50, entertainmentValue: 42,
    applicableHobbies: ['games'], interactionSlots: 2, social: true, individual: false,
    basePriority: 12, buildCost: { wood: 7, stone: 2 }, buildWork: 480,
  },
  {
    id: 'drawing_desk', objectType: 'DrawingDesk', requiredRoom: 'library',
    activities: ['drawing'], durationMinutes: 50, entertainmentValue: 36,
    applicableHobbies: ['drawing'], interactionSlots: 1, social: false, individual: true,
    basePriority: 9, buildCost: { wood: 5, cloth: 2 }, buildWork: 360,
  },
  {
    id: 'house_garden', objectType: 'Garden', requiredRoom: 'kitchen',
    activities: ['gardening'], durationMinutes: 45, entertainmentValue: 34,
    applicableHobbies: ['gardening'], interactionSlots: 1, social: false, individual: true,
    basePriority: 9, buildCost: { wood: 4, stone: 2 }, buildWork: 300,
  },
  ...[1, 2, 3].map((plot) => ({
    id: `outdoor_plot_${plot}`, objectType: 'Garden' as const, requiredRoom: 'yard',
    activities: ['gardening' as const], durationMinutes: 45, entertainmentValue: 34,
    applicableHobbies: ['gardening' as const], interactionSlots: 1, social: false, individual: true,
    basePriority: 9, buildCost: { wood: 5, stone: 2 }, buildWork: 360,
  })),
  {
    id: 'recipe_table', objectType: 'ReadingDesk', requiredRoom: 'kitchen',
    activities: ['cooking'], activityLabel: 'Recipe practice',
    durationMinutes: 45, entertainmentValue: 35,
    applicableHobbies: ['cooking'], interactionSlots: 1, social: false, individual: true,
    basePriority: 9, buildCost: { wood: 5, cloth: 1 }, buildWork: 360,
  },
  {
    id: 'puzzle_table', objectType: 'ChessTable', requiredRoom: 'living',
    activities: ['games'], activityLabel: 'Jigsaw puzzle', sharedMemoryAction: 'Worked on a jigsaw',
    durationMinutes: 55, entertainmentValue: 44,
    applicableHobbies: ['games'], interactionSlots: 2, social: true, individual: true,
    basePriority: 12, moraleBonus: 4, buildCost: { wood: 7, cloth: 2 }, buildWork: 480,
  },
  {
    id: 'tea_table', objectType: 'Furniture', requiredRoom: 'living',
    activities: ['socializing'], activityLabel: 'Tea time', sharedMemoryAction: 'Shared tea',
    durationMinutes: 40, entertainmentValue: 32,
    applicableHobbies: ['socializing'], interactionSlots: 2, social: true, individual: true,
    basePriority: 10, moraleBonus: 4, buildCost: { wood: 5, cloth: 2 }, buildWork: 360,
  },
];
