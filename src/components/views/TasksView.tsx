import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  GripVertical,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import {
  formatDuration,
  formatRelativeDue,
  isDueToday,
  isOverdue,
} from '../../lib/date';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { TaskItem, TaskPriority, TaskStatus } from '../../types/lifeos';

interface TasksViewProps {
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

type TaskViewTab = 'list' | 'kanban' | 'today' | 'upcoming' | 'overdue';
type SortKey = 'dueDate' | 'priority' | 'estimatedMinutes' | 'createdAt' | 'position';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const PRIORITY_DOT: Record<TaskPriority, string> = {
  URGENT: 'bg-rose-500',
  HIGH: 'bg-amber-500',
  MEDIUM: 'bg-blue-500/80',
  LOW: 'bg-zinc-400 dark:bg-zinc-600',
};

const KANBAN_COLUMNS: Array<{ status: TaskStatus; label: string }> = [
  { status: 'TODO', label: 'To Do' },
  { status: 'IN_PROGRESS', label: 'In Progress' },
  { status: 'DONE', label: 'Done' },
];

export function TasksView({
  onOpenNewTask,
  onEditTask,
  searchInputRef,
}: TasksViewProps) {
  const {
    tasks,
    projects,
    toggleTaskComplete,
    updateTaskOptimistic,
    deleteTaskOptimistic,
    startFocusTask,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const localSearchRef = useRef<HTMLInputElement | null>(null);
  const effectiveSearchRef = searchInputRef || localSearchRef;

  const [viewTab, setViewTab] = useState<TaskViewTab>('list');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [projectFilter, setProjectFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SortKey>('dueDate');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [confirmSingleDelete, setConfirmSingleDelete] = useState<TaskItem | null>(
    null
  );
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const weekLater = new Date(now);
    weekLater.setDate(now.getDate() + 7);

    let list = tasks.filter((t) => {
      if (q) {
        const matchesText =
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.tags.some((tag) => tag.name.toLowerCase().includes(q));
        if (!matchesText) return false;
      }
      if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
      if (projectFilter !== 'ALL' && String(t.projectId || '') !== projectFilter) {
        return false;
      }

      if (viewTab === 'today') {
        return t.status !== 'DONE' && (isDueToday(t.dueDate) || isOverdue(t.dueDate, t.status));
      }
      if (viewTab === 'upcoming') {
        return (
          t.status !== 'DONE' &&
          t.dueDate &&
          new Date(t.dueDate) >= now &&
          new Date(t.dueDate) <= weekLater
        );
      }
      if (viewTab === 'overdue') {
        return isOverdue(t.dueDate, t.status);
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (viewTab === 'list') {
        if (a.status === 'DONE' && b.status !== 'DONE') return 1;
        if (a.status !== 'DONE' && b.status === 'DONE') return -1;
      }
      if (sortBy === 'position') {
        if (a.position !== b.position) return a.position - b.position;
        return a.id - b.id;
      }
      if (sortBy === 'priority') {
        return PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      }
      if (sortBy === 'estimatedMinutes') {
        return b.estimatedMinutes - a.estimatedMinutes;
      }
      if (sortBy === 'createdAt') {
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }
      const ad = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    });

    return list;
  }, [tasks, search, priorityFilter, projectFilter, viewTab, sortBy]);

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleBulkAction = async (
    action: 'COMPLETE' | 'REOPEN' | 'DELETE' | 'SET_PRIORITY',
    priority?: TaskPriority
  ) => {
    if (selectedIds.length === 0) return;
    try {
      await lifeosApi.bulkTasks(selectedIds, action, priority);
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      await refreshWorkspace(true);
      showToast('Bulk update applied', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Bulk action failed', 'error');
    }
  };

  const handleDropOnColumn = async (targetStatus: TaskStatus) => {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;
    await updateTaskOptimistic(task.id, { status: targetStatus });
  };

  const handleListReorder = async (draggedId: number, targetId: number) => {
    if (draggedId === targetId) return;
    const fromIndex = filteredTasks.findIndex((t) => t.id === draggedId);
    const toIndex = filteredTasks.findIndex((t) => t.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;

    const reordered = [...filteredTasks];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);

    setSortBy('position');

    const prevTask = toIndex > 0 ? reordered[toIndex - 1] : null;
    const nextTask = toIndex < reordered.length - 1 ? reordered[toIndex + 1] : null;

    if (prevTask && nextTask && prevTask.position < nextTask.position - 1) {
      const mid = Math.floor((prevTask.position + nextTask.position) / 2);
      await updateTaskOptimistic(draggedId, { position: mid });
      return;
    }

    if (!prevTask && nextTask && nextTask.position > 1) {
      await updateTaskOptimistic(draggedId, { position: nextTask.position - 10 });
      return;
    }

    if (prevTask && !nextTask) {
      await updateTaskOptimistic(draggedId, { position: prevTask.position + 10 });
      return;
    }

    try {
      await Promise.all(
        reordered.map((t, index) => {
          const nextPos = (index + 1) * 100;
          return t.position !== nextPos
            ? lifeosApi.updateTask(t.id, { position: nextPos })
            : Promise.resolve();
        })
      );
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to reorder tasks', 'error');
      await refreshWorkspace(true);
    }
  };

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-7">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
            Tasks
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0] tabular-nums">
            {tasks.filter((t) => t.status !== 'DONE').length} open ·{' '}
            {tasks.filter((t) => isOverdue(t.dueDate, t.status)).length} overdue
          </p>
        </div>

        <Button variant="primary" size="md" onClick={onOpenNewTask}>
          <Plus className="w-3.5 h-3.5" />
          New task
        </Button>
      </header>

      {/* View Switcher + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-0.5 p-1 rounded-lg bg-zinc-200/60 dark:bg-[#12151C] overflow-x-auto">
          {(
            [
              { id: 'list', label: 'List' },
              { id: 'kanban', label: 'Board' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'overdue', label: 'Overdue' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewTab(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                viewTab === tab.id
                  ? 'bg-white dark:bg-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] shadow-sm'
                  : 'text-zinc-600 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={effectiveSearchRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter tasks (/)"
              className="h-8 pl-8 pr-3 w-full sm:w-48 rounded-lg text-xs bg-white dark:bg-[#12151C] border border-zinc-200/80 dark:border-white/[0.06] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Filter by priority"
            className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-[#12151C] border border-zinc-200/80 dark:border-white/[0.06] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="ALL">All priorities</option>
            <option value="URGENT">Urgent</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>

          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            aria-label="Filter by project"
            className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-[#12151C] border border-zinc-200/80 dark:border-white/[0.06] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="ALL">All projects</option>
            {projects.map((p) => (
              <option key={p.id} value={String(p.id)}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortKey)}
            aria-label="Sort tasks"
            className="h-8 px-2.5 rounded-lg text-xs bg-white dark:bg-[#12151C] border border-zinc-200/80 dark:border-white/[0.06] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          >
            <option value="dueDate">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="estimatedMinutes">Sort: Duration</option>
            <option value="createdAt">Sort: Newest</option>
            <option value="position">Sort: Manual</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-blue-500/[0.08] border border-blue-500/25 text-xs">
          <span className="font-medium text-zinc-900 dark:text-[#ECEEF2] tabular-nums">
            {selectedIds.length} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulkAction('COMPLETE')}
            >
              Mark done
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulkAction('REOPEN')}
            >
              Reopen
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => handleBulkAction('SET_PRIORITY', 'HIGH')}
            >
              High priority
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={() => setConfirmBulkDelete(true)}
            >
              Delete
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setSelectedIds([])}
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Kanban Board View */}
      {viewTab === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {KANBAN_COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            return (
              <div
                key={col.status}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => void handleDropOnColumn(col.status)}
                className="rounded-xl bg-zinc-100/60 dark:bg-[#11141B] p-3 min-h-[380px] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between px-1.5 py-1">
                  <span className="text-xs font-medium text-zinc-600 dark:text-[#8B92A0]">
                    {col.label}
                  </span>
                  <span className="font-mono text-[11px] text-zinc-400 dark:text-[#5B6270] tabular-nums">
                    {colTasks.length}
                  </span>
                </div>

                {colTasks.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-zinc-400 dark:text-[#5B6270] py-8">
                    Drop task here
                  </div>
                ) : (
                  colTasks.map((task) => {
                    const project = task.projectId
                      ? projectMap.get(task.projectId)
                      : undefined;
                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={() => setDraggedTaskId(task.id)}
                        onClick={() => onEditTask(task)}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#161922] border border-zinc-200/60 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.1] cursor-grab active:cursor-grabbing space-y-2 transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-2 min-w-0">
                            <span
                              className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                                PRIORITY_DOT[task.priority]
                              }`}
                            />
                            <span className="text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2] leading-snug">
                              {task.title}
                            </span>
                          </div>
                          <GripVertical className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                        </div>

                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-zinc-500 dark:text-[#8B92A0] tabular-nums pl-3.5">
                          <span className="font-mono">
                            {formatDuration(task.estimatedMinutes)}
                          </span>
                          {project && (
                            <>
                              <span>·</span>
                              <span>{project.name}</span>
                            </>
                          )}
                          {task.dueDate && (
                            <>
                              <span>·</span>
                              <span
                                className={
                                  isOverdue(task.dueDate, task.status)
                                    ? 'text-rose-500'
                                    : ''
                                }
                              >
                                {formatRelativeDue(task.dueDate)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Open, Borderless Linear-style Task Rows */
        <div className="space-y-0.5">
          {filteredTasks.length === 0 ? (
            <div className="rounded-xl bg-zinc-100/60 dark:bg-[#12151C] p-12 text-center space-y-3">
              <p className="text-[14px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
                No tasks match this view
              </p>
              <p className="text-xs text-zinc-500 dark:text-[#8B92A0]">
                Adjust your filters or add a new task to get started.
              </p>
              <div className="pt-1">
                <Button size="sm" variant="secondary" onClick={onOpenNewTask}>
                  <Plus className="w-3.5 h-3.5" />
                  Create task
                </Button>
              </div>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const project = task.projectId
                ? projectMap.get(task.projectId)
                : undefined;
              const overdue = isOverdue(task.dueDate, task.status);
              const isSelected = selectedIds.includes(task.id);

              return (
                <div
                  key={task.id}
                  draggable
                  onDragStart={() => setDraggedTaskId(task.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async () => {
                    if (!draggedTaskId || draggedTaskId === task.id) return;
                    const draggedId = draggedTaskId;
                    setDraggedTaskId(null);
                    await handleListReorder(draggedId, task.id);
                  }}
                  className={`group px-3 py-2.5 -mx-3 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                    isSelected
                      ? 'bg-blue-500/[0.08]'
                      : 'hover:bg-zinc-100/80 dark:hover:bg-[#151821]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(task.id)}
                      aria-label={`Select ${task.title}`}
                      className={`w-3.5 h-3.5 rounded accent-blue-600 cursor-pointer transition-opacity ${
                        isSelected
                          ? 'opacity-100'
                          : 'opacity-25 group-hover:opacity-100'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => toggleTaskComplete(task)}
                      aria-label={`Toggle completion for ${task.title}`}
                      className={`w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        task.status === 'DONE'
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'border-zinc-300 dark:border-white/20 hover:border-blue-500'
                      }`}
                    >
                      {task.status === 'DONE' && <Check className="w-3 h-3" />}
                    </button>

                    <span
                      title={`${task.priority} priority`}
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        PRIORITY_DOT[task.priority]
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      className={`text-left text-[13.5px] font-medium truncate cursor-pointer ${
                        task.status === 'DONE'
                          ? 'line-through text-zinc-400 dark:text-[#5B6270]'
                          : 'text-zinc-900 dark:text-[#ECEEF2] hover:text-blue-500'
                      }`}
                    >
                      {task.title}
                    </button>

                    {task.tags.length > 0 && (
                      <span className="hidden lg:inline text-xs text-zinc-400 dark:text-[#5B6270] truncate">
                        {task.tags.map((t) => `#${t.name}`).join(' ')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                      {project && (
                        <>
                          <span className="text-zinc-600 dark:text-zinc-400">
                            {project.name}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                        </>
                      )}
                      <span className={overdue ? 'text-rose-500 font-medium' : ''}>
                        {overdue ? 'Overdue · ' : ''}
                        {formatRelativeDue(task.dueDate)}
                      </span>
                      <span className="text-zinc-300 dark:text-zinc-700">·</span>
                      <span className="font-mono text-[11px]">
                        {formatDuration(task.estimatedMinutes)}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      {task.status !== 'DONE' && (
                        <button
                          type="button"
                          onClick={() => startFocusTask(task.id)}
                          title="Start focus"
                          aria-label={`Start focus on ${task.title}`}
                          className="p-1.5 rounded-md text-zinc-400 hover:text-blue-500 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setConfirmSingleDelete(task)}
                        title="Delete task"
                        aria-label={`Delete ${task.title}`}
                        className="p-1.5 rounded-md text-zinc-400 hover:text-rose-500 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmBulkDelete}
        onClose={() => setConfirmBulkDelete(false)}
        onConfirm={() => void handleBulkAction('DELETE')}
        title="Delete selected tasks?"
        description={`This will permanently delete ${selectedIds.length} selected task(s).`}
        confirmLabel="Delete tasks"
      />

      <ConfirmDialog
        open={Boolean(confirmSingleDelete)}
        onClose={() => setConfirmSingleDelete(null)}
        onConfirm={async () => {
          if (confirmSingleDelete) {
            await deleteTaskOptimistic(confirmSingleDelete.id);
            setConfirmSingleDelete(null);
          }
        }}
        title="Delete task?"
        description={`Are you sure you want to delete "${confirmSingleDelete?.title}"?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
