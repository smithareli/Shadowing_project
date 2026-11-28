export type Recommendation = {
  id: number;
  taskId: string;
  taskName: string;
  reason: string;
  startTime: string;
  endTime: string;
};

export const mapRec = (r: any): Recommendation => ({
  id: r.id,
  taskId: String(r.task_id),
  taskName: r.task_name ?? 'Task',
  reason: r.reason ?? '',
  startTime: r.start_time ?? '',
  endTime: r.end_time ?? '',
});