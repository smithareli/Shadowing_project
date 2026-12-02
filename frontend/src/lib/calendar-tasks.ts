import { expandRange } from '@/components/edit_cycle';

export type CalTask = {
  id: string; name: string; description: string; location: string | null; source: string | null;
  startDate: string; endDate: string; startTime: string; endTime: string; done: boolean;
};

export const mapCalTask = (t: any): CalTask => ({
  id: String(t.id), name: t.name ?? '(Untitled)', description: t.description ?? '',
  location: t.location || null, source: t.source ?? null,
  startDate: t.start_date, endDate: t.end_date,
  startTime: t.start_time ?? '', endTime: t.end_time ?? '', done: !!t.done,
});

// local date as YYYY-MM-DD (don't use toISOString: it's UTC, so after 7pm Eastern it's "tomorrow")
export const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const tasksOnDay = (tasks: CalTask[], day: string) =>
  tasks.filter((t) => t.startDate <= day && day <= t.endDate)
       .sort((a, b) => a.startTime.localeCompare(b.startTime));

const PENDING = '#561532';
const DONE = '#BDBDBD';

// { '2026-12-03': [{ key, color }, ...] }, at most 3 dots per day, pending ones first
export function toDots(tasks: CalTask[], winStart: string, winEnd: string) {
  const byDay: Record<string, { key: string; color: string; done: boolean }[]> = {};
  for (const t of tasks) {
    const from = t.startDate < winStart ? winStart : t.startDate;
    const to = t.endDate > winEnd ? winEnd : t.endDate;
    if (to < from) continue;
    for (const day of expandRange(from, to)) {
      (byDay[day] ??= []).push({ key: t.id, color: t.done ? DONE : PENDING, done: t.done });
    }
  }
  const out: Record<string, { key: string; color: string }[]> = {};
  for (const [day, dots] of Object.entries(byDay)) {
    out[day] = dots.sort((a, b) => Number(a.done) - Number(b.done))
                   .slice(0, 3).map(({ key, color }) => ({ key, color }));
  }
  return out;
}