import type { EventBus } from '../core/EventBus';
import type { SkillType, SurvivorData } from '../core/types';

export type TaskType = 'REPAIR' | 'RESEARCH' | 'FARM' | 'GATHER' | 'CHOP' | 'PROCESS' | 'COOK' | 'PRODUCE' | 'CONSTRUCT' | 'BUILD' | 'DEFEND' | 'SOCIALIZE' | 'REST';
export type TaskStatus = 'AVAILABLE' | 'ASSIGNED' | 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'FAILED';

export interface Task {
  id: string;
  type: TaskType;
  assignedSurvivorId: string;
  targetObjectId: string;
  priority: number;
  status: TaskStatus;
  progress: number;
  requiredProgress: number;
  createdAt: number;
  recipeId?: string;
}

const REQUIRED_RESPECT: Record<TaskType, number> = {
  REST: 0, SOCIALIZE: 20, REPAIR: 40, RESEARCH: 40, FARM: 40, GATHER: 40,
  CHOP: 40, PROCESS: 40, COOK: 40, PRODUCE: 40, CONSTRUCT: 40, BUILD: 40, DEFEND: 60,
};
const TASK_SKILL: Partial<Record<TaskType, SkillType>> = {
  REPAIR: 'construction', RESEARCH: 'research', FARM: 'farming', GATHER: 'farming',
  CHOP: 'construction', PROCESS: 'construction', COOK: 'farming', PRODUCE: 'construction',
  CONSTRUCT: 'construction', BUILD: 'construction', DEFEND: 'combat',
};

/** A survivor is happy to do what they excel at, however little they trust you yet. */
export function requiredRespect(s: SurvivorData, type: TaskType): number {
  const skill = TASK_SKILL[type];
  return skill && s.skills[skill] >= 4 ? 0 : REQUIRED_RESPECT[type];
}

export function refusalReason(s: SurvivorData, type: TaskType): string | null {
  if (type !== 'REST') {
    if (s.health < 30) return `${s.name}: “I’m too hurt. Let me recover first.”`;
    if (s.energy < 20) return `${s.name}: “I can barely keep my eyes open.”`;
    if (s.hunger < 15) return `${s.name}: “Food first. Then we talk.”`;
  }
  const need = requiredRespect(s, type);
  if (s.respect >= need) return null;
  const excuse = type === 'DEFEND' ? 'That is dangerous, and I don’t trust your plan that much yet.'
    : s.personality.stubbornness > 0.5 ? 'No. I’ve got my own way of doing things.'
    : 'I’m not sure that’s for me yet. Maybe once I know you better.';
  return `${s.name}: “${excuse}” (needs respect ${need}, has ${Math.round(s.respect)})`;
}

export type AssignResult = { ok: true; task: Task } | { ok: false; reason: string };

export class TaskManager {
  tasks: Task[] = [];
  private nextId = 1;
  constructor(private bus: EventBus, private isValidTarget: (type: TaskType, targetId: string) => boolean, private requirement: (type: TaskType, targetId: string) => number = () => 100) {}

  activeFor(survivorId: string): Task | null {
    return this.tasks.find((t) => t.assignedSurvivorId === survivorId && t.status !== 'COMPLETED' && t.status !== 'FAILED') ?? null;
  }
  get(id: string): Task | undefined { return this.tasks.find((t) => t.id === id); }

  assignTask(s: SurvivorData, type: TaskType, targetId: string, priority = 50, createdAt = 0, recipeId?: string): AssignResult {
    if (!this.isValidTarget(type, targetId)) return { ok: false, reason: 'There is nothing to do there right now.' };
    const reason = refusalReason(s, type);
    if (reason) return { ok: false, reason };
    const taken = this.tasks.some((t) => t.type === type && t.targetObjectId === targetId && t.assignedSurvivorId !== s.id &&
      (type === 'REPAIR' || type === 'RESEARCH' || type === 'FARM' || type === 'GATHER' ||
        type === 'CHOP' || type === 'PROCESS' || type === 'COOK' || type === 'PRODUCE' ||
        type === 'CONSTRUCT' || type === 'BUILD') &&
      t.status !== 'COMPLETED' && t.status !== 'FAILED');
    if (taken) return { ok: false, reason: 'Someone is already on that.' };
    const current = this.activeFor(s.id);
    if (current) this.cancelTask(current.id);
    const task: Task = {
      id: `task_${this.nextId++}`, type, assignedSurvivorId: s.id, targetObjectId: targetId, priority,
      status: 'ASSIGNED', progress: 0, requiredProgress: this.requirement(type, targetId), createdAt,
      ...(recipeId ? { recipeId } : {}),
    };
    this.tasks.push(task);
    s.currentTaskId = task.id;
    this.bus.emit('TaskAssignedEvent', { taskId: task.id, survivorId: s.id });
    return { ok: true, task };
  }
  cancelTask(id: string): void { this.tasks = this.tasks.filter((t) => t.id !== id); }
  failTask(id: string): void { const t = this.get(id); if (t) t.status = 'FAILED'; }
  pauseTask(id: string): void {
    const t = this.get(id);
    if (t && (t.status === 'ASSIGNED' || t.status === 'IN_PROGRESS')) t.status = 'PAUSED';
  }
  resumeTask(id: string): void {
    const t = this.get(id);
    if (t?.status === 'PAUSED') t.status = 'ASSIGNED';
  }
  completeTask(id: string): void {
    const t = this.get(id);
    if (!t || t.status === 'COMPLETED' || t.status === 'FAILED') return;
    t.status = 'COMPLETED';
    t.progress = t.requiredProgress;
    this.bus.emit('TaskCompletedEvent', { taskId: id, survivorId: t.assignedSurvivorId });
  }
  /** progress = baseRate * (1 + skill * 0.15) */
  work(task: Task, baseRate: number, skill: number, seconds: number, efficiencyBonus = 0): number {
    const gained = baseRate * (1 + skill * 0.15 + efficiencyBonus) * seconds;
    task.status = 'IN_PROGRESS';
    task.progress = Math.min(task.requiredProgress, task.progress + gained);
    return gained;
  }
  /** Types that can be requested right now, with a valid target. */
  getAvailableTasks(targets: { type: TaskType; targetObjectId: string }[]): { type: TaskType; targetObjectId: string; status: 'AVAILABLE' }[] {
    return targets.filter((c) => this.isValidTarget(c.type, c.targetObjectId)).map((c) => ({ ...c, status: 'AVAILABLE' as const }));
  }
  restore(tasks: Task[]): void {
    this.tasks = tasks.map((t) => ({ ...t }));
    this.nextId = 1 + Math.max(0, ...tasks.map((t) => Number(t.id.split('_')[1]) || 0));
  }
}
