import type { ScheduleEntry } from '../core/types';

/** Entries may wrap past midnight (start > end). */
export function activeEntry(schedule: ScheduleEntry[], minute: number): ScheduleEntry | null {
  return schedule.find((e) =>
    e.startMinute <= e.endMinute
      ? minute >= e.startMinute && minute < e.endMinute
      : minute >= e.startMinute || minute < e.endMinute,
  ) ?? null;
}
