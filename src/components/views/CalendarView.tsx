import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import { isSameDay, toLocalDateTimeInputValue } from '../../lib/date';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import type { CalendarEventItem, TaskItem } from '../../types/lifeos';

interface CalendarViewProps {
  onEditTask: (task: TaskItem) => void;
}

type CalendarMode = 'month' | 'week' | 'day';

export function CalendarView({ onEditTask }: CalendarViewProps) {
  const { events, tasks, refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [mode, setMode] = useState<CalendarMode>('week');
  const [cursorDate, setCursorDate] = useState(() => new Date());
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [saving, setSaving] = useState(false);

  const openCreateModalForDate = (date: Date, hour = 10) => {
    const start = new Date(date);
    start.setHours(hour, 0, 0, 0);
    const end = new Date(start);
    end.setHours(hour + 1, 0, 0, 0);
    setTitle('');
    setDescription('');
    setLocation('');
    setColor('#3B82F6');
    setStartTime(toLocalDateTimeInputValue(start.toISOString()));
    setEndTime(toLocalDateTimeInputValue(end.toISOString()));
    setCreateOpen(true);
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startTime || !endTime) return;
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      showToast('Please choose valid start and end times.', 'error');
      return;
    }
    if (end.getTime() <= start.getTime()) {
      showToast('End time must be after start time.', 'error');
      return;
    }
    setSaving(true);
    try {
      await lifeosApi.createEvent({
        title: title.trim(),
        description: description.trim(),
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        location: location.trim(),
        color,
      });
      await refreshWorkspace(true);
      showToast('Calendar event created', 'success');
      setCreateOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create event', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (eventId: number) => {
    try {
      await lifeosApi.deleteEvent(eventId);
      await refreshWorkspace(true);
      showToast('Event removed', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete event', 'error');
    }
  };

  const stepDate = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (mode === 'month') next.setMonth(next.getMonth() + dir);
    else if (mode === 'week') next.setDate(next.getDate() + dir * 7);
    else next.setDate(next.getDate() + dir);
    setCursorDate(next);
  };

  const monthGridDays = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const start = new Date(year, month, 1 - startOffset);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [cursorDate]);

  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(cursorDate.getDate() - cursorDate.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [cursorDate]);

  const itemsForDay = (day: Date) => {
    const dayEvents = events.filter((ev) => isSameDay(new Date(ev.startTime), day));
    const scheduledTasks = tasks.filter(
      (t) => t.scheduledStart && isSameDay(new Date(t.scheduledStart), day)
    );
    const dueTasks = tasks.filter(
      (t) =>
        t.dueDate &&
        isSameDay(new Date(t.dueDate), day) &&
        !scheduledTasks.some((st) => st.id === t.id)
    );
    return { dayEvents, scheduledTasks, dueTasks };
  };

  const headerTitle = useMemo(() => {
    if (mode === 'month') {
      return cursorDate.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
    }
    if (mode === 'day') {
      return cursorDate.toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
      });
    }
    const first = weekDays[0];
    const last = weekDays[6];
    return `${first.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })} – ${last.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })}`;
  }, [mode, cursorDate, weekDays]);

  const today = new Date();

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
            Calendar
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
            Time blocks, scheduled work, and deadlines in one view.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => openCreateModalForDate(cursorDate)}
        >
          <Plus className="w-3.5 h-3.5" />
          New event
        </Button>
      </header>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCursorDate(new Date())}>
            Today
          </Button>
          <div className="flex items-center bg-white dark:bg-[#12151C] border border-zinc-200/70 dark:border-white/[0.06] rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => stepDate(-1)}
              aria-label="Previous period"
              className="h-8 w-8 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepDate(1)}
              aria-label="Next period"
              className="h-8 w-8 flex items-center justify-center hover:bg-zinc-100 dark:hover:bg-white/[0.06] border-l border-zinc-200/70 dark:border-white/[0.06] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <span className="text-sm sm:text-[15px] font-semibold ml-1">
            {headerTitle}
          </span>
        </div>

        <div className="flex items-center gap-0.5 p-1 rounded-lg bg-zinc-200/60 dark:bg-[#12151C]">
          {(['month', 'week', 'day'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-all cursor-pointer ${
                mode === m
                  ? 'bg-white dark:bg-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] shadow-sm'
                  : 'text-zinc-600 dark:text-[#8B92A0]'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Month View */}
      {mode === 'month' && (
        <div className="rounded-xl border border-zinc-200/60 dark:border-white/[0.06] bg-white/80 dark:bg-[#12151C] overflow-hidden">
          <div className="grid grid-cols-7 border-b border-zinc-200/60 dark:border-white/[0.06] text-[11px] font-medium text-zinc-500 dark:text-[#6B7280]">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="px-2.5 py-2 text-center">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 divide-x divide-y divide-zinc-200/50 dark:divide-white/[0.05]">
            {monthGridDays.map((day, idx) => {
              const inMonth = day.getMonth() === cursorDate.getMonth();
              const isToday = isSameDay(day, today);
              const { dayEvents, scheduledTasks, dueTasks } = itemsForDay(day);
              return (
                <div
                  key={idx}
                  onClick={() => openCreateModalForDate(day)}
                  className={`min-h-[96px] p-2 transition-colors hover:bg-zinc-100/60 dark:hover:bg-white/[0.03] cursor-pointer ${
                    !inMonth ? 'opacity-40' : ''
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`font-mono text-xs tabular-nums w-6 h-6 flex items-center justify-center rounded-md ${
                        isToday
                          ? 'bg-blue-600 text-white font-semibold'
                          : 'text-zinc-600 dark:text-[#8B92A0]'
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={`ev-${ev.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="px-1.5 py-0.5 rounded text-[11px] truncate bg-blue-500/15 text-blue-600 dark:text-blue-300"
                      >
                        {ev.title}
                      </div>
                    ))}
                    {[...scheduledTasks, ...dueTasks].slice(0, 2).map((t) => (
                      <div
                        key={`t-${t.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onEditTask(t);
                        }}
                        className={`px-1.5 py-0.5 rounded text-[11px] truncate bg-zinc-100 dark:bg-white/[0.05] ${
                          t.status === 'DONE'
                            ? 'line-through text-zinc-400'
                            : 'text-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        {t.title}
                      </div>
                    ))}
                    {dayEvents.length + scheduledTasks.length + dueTasks.length > 4 && (
                      <div className="text-[10px] font-mono text-zinc-400 pl-1">
                        +{dayEvents.length + scheduledTasks.length + dueTasks.length - 4} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Week View */}
      {mode === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 rounded-xl border border-zinc-200/60 dark:border-white/[0.06] bg-white/80 dark:bg-[#12151C] divide-y md:divide-y-0 md:divide-x divide-zinc-200/50 dark:divide-white/[0.05] overflow-hidden">
          {weekDays.map((day, idx) => {
            const isToday = isSameDay(day, today);
            const { dayEvents, scheduledTasks, dueTasks } = itemsForDay(day);
            return (
              <div key={idx} className="min-h-[280px] flex flex-col">
                <div
                  className={`px-3 py-2.5 border-b border-zinc-200/50 dark:border-white/[0.05] flex items-center justify-between ${
                    isToday ? 'bg-blue-500/[0.08]' : ''
                  }`}
                >
                  <span className="text-xs font-medium text-zinc-500 dark:text-[#8B92A0]">
                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                  <span
                    className={`font-mono text-xs tabular-nums w-6 h-6 rounded-md flex items-center justify-center ${
                      isToday
                        ? 'bg-blue-600 text-white font-semibold'
                        : 'text-zinc-800 dark:text-[#ECEEF2]'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                </div>

                <div className="p-2.5 space-y-2 flex-1">
                  {dayEvents.map((ev) => (
                    <EventCard
                      key={`ev-${ev.id}`}
                      event={ev}
                      onDelete={() => handleDeleteEvent(ev.id)}
                    />
                  ))}

                  {scheduledTasks.map((t) => (
                    <button
                      key={`st-${t.id}`}
                      type="button"
                      onClick={() => onEditTask(t)}
                      className="w-full text-left p-2 rounded-lg bg-zinc-100/80 dark:bg-white/[0.04] hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] text-xs space-y-0.5 cursor-pointer transition-colors"
                    >
                      <div className="font-mono text-[10px] text-blue-500 tabular-nums">
                        {new Date(t.scheduledStart!).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}{' '}
                        · Focus
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-[#ECEEF2] truncate">
                        {t.title}
                      </div>
                    </button>
                  ))}

                  {dueTasks.map((t) => (
                    <button
                      key={`dt-${t.id}`}
                      type="button"
                      onClick={() => onEditTask(t)}
                      className="w-full text-left p-2 rounded-lg bg-zinc-50 dark:bg-white/[0.02] hover:bg-zinc-100 dark:hover:bg-white/[0.05] text-xs space-y-0.5 cursor-pointer transition-colors"
                    >
                      <div className="font-mono text-[10px] text-amber-500 tabular-nums">
                        Due{' '}
                        {new Date(t.dueDate!).toLocaleTimeString('en-US', {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </div>
                      <div
                        className={`truncate ${
                          t.status === 'DONE'
                            ? 'line-through text-zinc-400'
                            : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {t.title}
                      </div>
                    </button>
                  ))}

                  {dayEvents.length === 0 &&
                    scheduledTasks.length === 0 &&
                    dueTasks.length === 0 && (
                      <button
                        type="button"
                        onClick={() => openCreateModalForDate(day)}
                        className="w-full h-14 rounded-lg text-[11px] text-zinc-400 dark:text-[#5B6270] hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-600 dark:hover:text-[#8B92A0] transition-colors cursor-pointer"
                      >
                        + Add block
                      </button>
                    )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Day View */}
      {mode === 'day' && (
        <div className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 space-y-3">
          {(() => {
            const { dayEvents, scheduledTasks, dueTasks } = itemsForDay(cursorDate);
            if (
              dayEvents.length === 0 &&
              scheduledTasks.length === 0 &&
              dueTasks.length === 0
            ) {
              return (
                <div className="py-10 text-center space-y-3">
                  <p className="text-sm text-zinc-500 dark:text-[#8B92A0]">
                    No events or deadlines scheduled for this day.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => openCreateModalForDate(cursorDate)}
                  >
                    Schedule a focus block
                  </Button>
                </div>
              );
            }
            return (
              <div className="space-y-2">
                {dayEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-medium text-sm text-zinc-900 dark:text-[#ECEEF2]">
                        {ev.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-[#8B92A0] font-mono tabular-nums">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {new Date(ev.startTime).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}{' '}
                          –{' '}
                          {new Date(ev.endTime).toLocaleTimeString('en-US', {
                            hour: 'numeric',
                            minute: '2-digit',
                          })}
                        </span>
                        {ev.location && (
                          <span className="flex items-center gap-1 font-sans">
                            <MapPin className="w-3.5 h-3.5" />
                            {ev.location}
                          </span>
                        )}
                      </div>
                      {ev.description && (
                        <p className="text-xs text-zinc-500 dark:text-[#8B92A0] pt-1">
                          {ev.description}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(ev.id)}
                      aria-label={`Delete ${ev.title}`}
                      className="p-1.5 text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {[...scheduledTasks, ...dueTasks].map((task) => (
                  <div
                    key={task.id}
                    onClick={() => onEditTask(task)}
                    className="p-3.5 rounded-xl bg-zinc-50 dark:bg-white/[0.03] hover:bg-zinc-100 dark:hover:bg-white/[0.05] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-900 dark:text-[#ECEEF2]">
                        {task.title}
                      </div>
                      <div className="text-xs text-zinc-500 dark:text-[#8B92A0] font-mono tabular-nums">
                        {task.priority} · {task.estimatedMinutes}m
                      </div>
                    </div>
                    <span className="text-xs font-mono text-zinc-400">
                      {task.scheduledStart ? 'Scheduled' : 'Deadline'}
                    </span>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Create Event Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule calendar event"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
              Event Title
            </label>
            <input
              type="text"
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Deep Work: System Design"
              className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
                Start
              </label>
              <input
                type="datetime-local"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg text-xs font-mono bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
                End
              </label>
              <input
                type="datetime-local"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg text-xs font-mono bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
              Location / Link
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Workspace or Google Meet"
              className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Schedule event'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function EventCard({
  event,
  onDelete,
}: {
  event: CalendarEventItem;
  onDelete: () => void;
}) {
  return (
    <div className="p-2 rounded-lg bg-blue-500/10 text-xs space-y-0.5 group">
      <div className="flex items-center justify-between gap-1">
        <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400 tabular-nums">
          {new Date(event.startTime).toLocaleTimeString('en-US', {
            hour: 'numeric',
            minute: '2-digit',
          })}
        </span>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`Remove ${event.title}`}
          className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-rose-500 transition-opacity cursor-pointer"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      <div className="font-medium text-zinc-900 dark:text-[#ECEEF2] truncate">
        {event.title}
      </div>
    </div>
  );
}
