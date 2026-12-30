import type { ScheduleEntry } from '../core/types';

const at = (h: number, m = 0) => h * 60 + m;
const entry = (startMinute: number, endMinute: number, activity: ScheduleEntry['activity'], targetId: string | null, priority = 50): ScheduleEntry =>
  ({ startMinute, endMinute, activity, targetId, priority });

export const SCHEDULES: Record<string, ScheduleEntry[]> = {
  mike: [
    entry(at(7), at(8), 'wake', 'bed_mike'),
    entry(at(8), at(9), 'visit', 'workbench'),
    entry(at(9), at(12), 'work', 'workbench'),
    entry(at(12), at(13), 'eat', 'stove', 60),
    entry(at(13), at(18), 'work', 'workbench'),
    entry(at(18), at(22), 'socialize', 'fireplace'),
    entry(at(22), at(7), 'sleep', 'bed_mike', 70),
  ],
  sarah: [
    entry(at(7, 30), at(8), 'wake', 'bed_sarah'),
    entry(at(8), at(9), 'visit', 'stove'),
    entry(at(9), at(12), 'read', 'bookshelf_1'),
    entry(at(12), at(13), 'eat', 'stove', 60),
    entry(at(13), at(18), 'research', 'reading_desk'),
    entry(at(18), at(22), 'socialize', 'fireplace'),
    entry(at(22), at(7, 30), 'sleep', 'bed_sarah', 70),
  ],
};
