import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatDuration,
  formatShortDate,
  isSameDay,
  isOverdue,
  toLocalDateInputValue,
  toLocalDateTimeInputValue,
  toIsoInTimezone,
} from '../src/lib/date.ts';

test('formatDuration handles minute and hour values', () => {
  assert.equal(formatDuration(45), '45m');
  assert.equal(formatDuration(60), '1h');
  assert.equal(formatDuration(95), '1h 35m');
  assert.equal(formatDuration(0), '0m');
  assert.equal(formatDuration(null), '—');
});

test('date helpers safely handle missing and invalid values', () => {
  assert.equal(formatShortDate(null), '—');
  assert.equal(formatShortDate('invalid'), '—');
  assert.equal(toLocalDateInputValue(null), '');
  assert.equal(toLocalDateTimeInputValue('invalid'), '');
  assert.equal(isSameDay(new Date('invalid'), new Date()), false);
  assert.equal(isOverdue('invalid', 'TODO'), false);
});

test('overdue check ignores completed tasks', () => {
  assert.equal(isOverdue('2000-01-01T00:00:00.000Z', 'DONE'), false);
});

test('timezone conversion preserves the correct local offset', () => {
  const instant = new Date('2026-12-02T12:00:00.000Z');
  assert.equal(toIsoInTimezone(instant, 'Asia/Kolkata'), '2026-12-02T17:30:00+05:30');
  assert.equal(toIsoInTimezone(instant, 'invalid/timezone'), instant.toISOString());
});
