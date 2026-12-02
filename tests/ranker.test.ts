import assert from 'node:assert/strict';
import test from 'node:test';
import { minutesUntilNextEvent, rankOpenTasks, scoreTask } from '../src/lib/ranker.ts';

const now = new Date('2026-12-02T10:00:00.000Z');

test('task ranking prioritizes overdue and urgent work while excluding completed tasks', () => {
  const tasks = [
    { id: 1, title: 'Later', priority: 'LOW', status: 'TODO', dueDate: null, estimatedMinutes: 30 },
    { id: 2, title: 'Urgent', priority: 'URGENT', status: 'TODO', dueDate: null, estimatedMinutes: 30 },
    { id: 3, title: 'Overdue', priority: 'LOW', status: 'IN_PROGRESS', dueDate: '2026-12-01T10:00:00.000Z', estimatedMinutes: 30 },
    { id: 4, title: 'Done', priority: 'URGENT', status: 'DONE', dueDate: null, estimatedMinutes: 30 },
  ];

  assert.deepEqual(rankOpenTasks(tasks, [], now).map((task) => task.id), [3, 2, 1]);
});

test('calendar capacity uses the next valid future event', () => {
  const events = [
    { startTime: 'not-a-date', endTime: 'not-a-date' },
    { startTime: '2026-12-02T10:30:00.000Z', endTime: '2026-12-02T11:00:00.000Z' },
    { startTime: '2026-12-02T12:00:00.000Z', endTime: '2026-12-02T12:30:00.000Z' },
  ];

  assert.equal(minutesUntilNextEvent(events, now), 30);
  assert.equal(minutesUntilNextEvent([], now), null);
  assert.equal(
    minutesUntilNextEvent(
      [{ startTime: '2026-12-02T09:30:00.000Z', endTime: '2026-12-02T10:30:00.000Z' }],
      now
    ),
    0
  );
});

test('task score treats invalid due dates as having no deadline penalty', () => {
  const task = {
    id: 1,
    title: 'Task',
    priority: 'MEDIUM',
    status: 'TODO',
    dueDate: 'invalid',
    estimatedMinutes: 30,
  };
  assert.equal(scoreTask(task, now, null), 200);
});
