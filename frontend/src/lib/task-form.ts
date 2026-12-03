import type { CalTask } from '@/lib/calendar-tasks';

export const calTaskToForm = (t: CalTask) =>
  taskToForm({
    taskId: t.id, title: t.name, description: t.description,
    location: t.location, startTime: t.startTime, endTime: t.endTime,
  });
const pad = (n: number) => String(n).padStart(2, "0");
const ymdOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; };
const hmOf = (iso: string) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export const taskToForm = (t: any) => ({
  id: Number(t.taskId),
  title: t.title,
  description: t.description ?? "",
  location: t.location ?? "",
  start_date: ymdOf(t.startTime),
  end_date: ymdOf(t.endTime),
  startTime: hmOf(t.startTime),
  endTime: hmOf(t.endTime),
});