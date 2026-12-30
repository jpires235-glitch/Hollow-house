export interface Vector2 { x: number; y: number }
export type Facing = 'up' | 'down' | 'left' | 'right';
export type Animation =
  | 'idle' | 'walk' | 'run' | 'work' | 'repair' | 'read' | 'research'
  | 'attack' | 'interact' | 'combat' | 'sleep' | 'hurt';
export type CharacterState =
  | 'IDLE' | 'WALKING' | 'WORKING' | 'READING' | 'SOCIALIZING' | 'REPAIRING'
  | 'DEFENDING' | 'FLEEING' | 'SLEEPING' | 'FOLLOWING' | 'INTERRUPTED';
export type SkillType = 'construction' | 'combat' | 'farming' | 'research';
export type Hobby =
  | 'reading' | 'music' | 'gardening' | 'cooking' | 'drawing'
  | 'woodworking' | 'games' | 'socializing' | 'exploration' | 'animal_care';
export type SurvivorMemoryKind = 'shared_recreation' | 'ghost_emergency' | 'homestead_project' | 'ruin_expedition';
/** Keep repeated recreation stories useful without crowding out milestones. */
export const MAX_RECENT_SHARED_RECREATION_MEMORIES = 8;
export interface SurvivorMemory {
  kind: SurvivorMemoryKind;
  day: number;
  minute: number;
  text: string;
  relatedSurvivorId: string | null;
}
export interface BoredomComponent {
  boredom: number;
  entertainment: number;
  favoriteHobbies: Hobby[];
  dislikedHobbies: Hobby[];
  currentActivity: Hobby | null;
  lastActivityTime: number;
  consecutiveWorkMinutes: number;
  preferredSocialPartners: string[];
  activityObjectId: string | null;
  activityProgressMinutes: number;
  activityPartnerId: string | null;
  activityStarted: boolean;
  manualActivity: Hobby | null;
  manualActivityTargetId: string | null;
  recentComment: string;
  inactiveMinutes: number;
  lastRequestDay: number;
  lastCompletedHobby: Hobby | null;
  recreationCooldownUntil: number;
}
export interface Personality {
  traits: string[];
  protective: number;
  bravery: number;
  curiosity: number;
  stubbornness: number;
  practicality: number;
  intellectual?: number;
  creative?: number;
  competitiveness?: number;
}
export interface ScheduleEntry {
  startMinute: number;
  endMinute: number;
  activity: 'wake' | 'visit' | 'work' | 'eat' | 'research' | 'read' | 'socialize' | 'sleep';
  targetId: string | null;
  priority: number;
}
export interface SurvivorData {
  id: string;
  name: string;
  personality: Personality;
  skills: Record<SkillType, number>;
  /** Activity progress toward the next skill level; each skill levels every 100 points. */
  skillProgress: Record<SkillType, number>;
  respect: number;
  affection: number;
  health: number;
  /** 100 = well fed, 0 = starving. */
  hunger: number;
  energy: number;
  morale: number;
  memories: SurvivorMemory[];
  boredom: BoredomComponent;
  currentState: CharacterState;
  currentTaskId: string | null;
  schedule: ScheduleEntry[];
  position: Vector2;
  homeRoom: string;
  relationships: Record<string, number>;
}
/** Anything that can draw an entity. Keeps simulation free of Phaser. */
export interface RenderSurface {
  drawActor(id: string, sprite: string, pos: Vector2, animation: Animation, facing: Facing, time: number): void;
}
export const clamp = (v: number, min = 0, max = 100): number => Math.min(max, Math.max(min, v));
export const distance = (a: Vector2, b: Vector2): number => Math.hypot(a.x - b.x, a.y - b.y);
