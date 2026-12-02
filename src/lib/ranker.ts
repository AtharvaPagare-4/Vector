export interface RankableTask {
  id: number;
  title: string;
  priority: string;
  status: string;
  dueDate: string | null;
  estimatedMinutes: number;
}

export interface RankableEvent {
  startTime: string | Date;
  endTime: string | Date;
}

const PRIORITY_SCORE: Record<string, number> = {
  URGENT: 400,
  HIGH: 300,
  MEDIUM: 200,
  LOW: 100,
};

function eventStart(event: RankableEvent): number {
  return new Date(event.startTime).getTime();
}

export function minutesUntilNextEvent(
  events: RankableEvent[],
  now: Date
): number | null {
  const nowMs = now.getTime();
  const validEvents = events
    .map((event) => ({ start: eventStart(event), end: new Date(event.endTime).getTime() }))
    .filter(({ start, end }) => !Number.isNaN(start) && !Number.isNaN(end) && end > start);
  if (validEvents.some(({ start, end }) => start <= nowMs && end > nowMs)) return 0;

  const upcoming = validEvents
    .map(({ start }) => start)
    .filter((ts) => ts > nowMs)
    .sort((a, b) => a - b);
  if (upcoming.length === 0) return null;
  return Math.max(0, Math.round((upcoming[0] - nowMs) / 60000));
}

export function scoreTask(
  task: RankableTask,
  now: Date,
  freeMinutes: number | null
): number {
  if (task.status === 'DONE') return -1;
  let score = PRIORITY_SCORE[task.priority] ?? 0;
  if (task.dueDate) {
    const due = new Date(task.dueDate).getTime();
    if (!Number.isNaN(due)) {
      if (due < now.getTime()) score += 1000;
      else if (
        new Date(due).getFullYear() === now.getFullYear() &&
        new Date(due).getMonth() === now.getMonth() &&
        new Date(due).getDate() === now.getDate()
      ) {
        score += 500;
      }
      const hoursUntil = (due - now.getTime()) / 3600000;
      score += Math.max(0, 120 - hoursUntil);
    }
  }
  if (
    freeMinutes !== null &&
    task.estimatedMinutes > 0 &&
    task.estimatedMinutes <= freeMinutes
  ) {
    score += 150;
  }
  return score;
}

export function rankOpenTasks<T extends RankableTask>(
  tasks: T[],
  events: RankableEvent[],
  now = new Date()
): T[] {
  const freeMinutes = minutesUntilNextEvent(events, now);
  return tasks
    .filter((task) => task.status !== 'DONE')
    .map((task) => ({ task, score: scoreTask(task, now, freeMinutes) }))
    .sort((a, b) => b.score - a.score || a.task.id - b.task.id)
    .map((row) => row.task);
}
