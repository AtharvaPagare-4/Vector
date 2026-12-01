import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Folder,
  Play,
  Plus,
  RefreshCw,
  Square,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import {
  formatDuration,
  formatRelativeDue,
  formatShortDate,
  getTimeGreeting,
  isDueToday,
  isOverdue,
} from '../../lib/date';
import { Button } from '../ui/Button';
import type { ParsedNaturalLanguagePlan, TaskItem } from '../../types/lifeos';

interface DashboardViewProps {
  onOpenNewTask: () => void;
  onEditTask: (task: TaskItem) => void;
  onOpenWhatNow: () => void;
}

const PRIORITY_WEIGHT: Record<string, number> = {
  URGENT: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const PRIORITY_DOT: Record<string, string> = {
  URGENT: 'bg-rose-500',
  HIGH: 'bg-amber-500',
  MEDIUM: 'bg-blue-500/80',
  LOW: 'bg-zinc-400 dark:bg-zinc-600',
};

const QUICK_SUGGESTIONS = [
  { label: 'Finish sponsorship deck tomorrow at 7 PM', mode: 'parse' as const },
  { label: 'Practice C++ for 1 hour tomorrow', mode: 'parse' as const },
  { label: 'Plan my evening', mode: 'assistant' as const },
  { label: 'Create a project called Portfolio', mode: 'parse' as const },
];

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function DashboardView({
  onOpenNewTask,
  onEditTask,
  onOpenWhatNow,
}: DashboardViewProps) {
  const {
    profile,
    tasks,
    projects,
    analytics,
    briefing,
    briefingLoading,
    briefingError,
    refreshBriefing,
    toggleTaskComplete,
    setActiveSection,
    openProjectDetail,
    openAssistantWithPrompt,
    refreshWorkspace,
    focusTask,
    focusElapsedSeconds,
    startFocusTask,
    stopFocusTask,
  } = useWorkspace();
  const { showToast } = useToast();

  const [nlInput, setNlInput] = useState('');
  const [nlFocused, setNlFocused] = useState(false);
  const [nlParsing, setNlParsing] = useState(false);
  const [nlPlan, setNlPlan] = useState<ParsedNaturalLanguagePlan | null>(null);
  const [nlExecuting, setNlExecuting] = useState(false);
  const [justCompletedIds, setJustCompletedIds] = useState<number[]>([]);
  const commandInputRef = useRef<HTMLInputElement | null>(null);

  const greeting = getTimeGreeting();
  const fullName = profile?.displayName || 'there';
  const firstName = fullName.split(' ')[0] || fullName;
  const formattedToday = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const todaysFocusTasks = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'DONE');
    const sorted = [...open].sort((a, b) => {
      const aToday =
        isDueToday(a.dueDate) || isOverdue(a.dueDate, a.status) ? 1 : 0;
      const bToday =
        isDueToday(b.dueDate) || isOverdue(b.dueDate, b.status) ? 1 : 0;
      if (aToday !== bToday) return bToday - aToday;
      const pw =
        (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0);
      if (pw !== 0) return pw;
      const ad = a.dueDate
        ? new Date(a.dueDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      const bd = b.dueDate
        ? new Date(b.dueDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    });
    return sorted.slice(0, 6);
  }, [tasks]);

  const upcomingTasks = useMemo(() => {
    const focusIds = new Set(todaysFocusTasks.map((t) => t.id));
    return tasks
      .filter((t) => t.status !== 'DONE' && !focusIds.has(t.id) && t.dueDate)
      .sort(
        (a, b) =>
          new Date(a.dueDate!).getTime() - new Date(b.dueDate!).getTime()
      )
      .slice(0, 4);
  }, [tasks, todaysFocusTasks]);

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status === 'ACTIVE').slice(0, 4),
    [projects]
  );

  const last7Days = useMemo(() => {
    const series = analytics?.dailyCompletions ?? [];
    return series.slice(-7);
  }, [analytics]);

  const max7DayCount = useMemo(
    () => Math.max(1, ...last7Days.map((d) => d.count)),
    [last7Days]
  );

  const parseCommandText = async (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    setNlParsing(true);
    setNlPlan(null);
    setNlFocused(false);
    try {
      const res = await lifeosApi.parseCommand(text);
      setNlPlan(res.plan);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to interpret command',
        'error'
      );
    } finally {
      setNlParsing(false);
    }
  };

  const handleQuickParse = async (e: React.FormEvent) => {
    e.preventDefault();
    await parseCommandText(nlInput);
  };

  const handleSuggestionSelect = (suggestion: {
    label: string;
    mode: 'parse' | 'assistant';
  }) => {
    setNlFocused(false);
    if (suggestion.mode === 'assistant') {
      openAssistantWithPrompt(suggestion.label);
      return;
    }
    setNlInput(suggestion.label);
    void parseCommandText(suggestion.label);
  };

  const handleExecutePlan = async () => {
    if (!nlPlan) return;
    setNlExecuting(true);
    try {
      const res = await lifeosApi.executePlan(nlPlan);
      await refreshWorkspace(true);
      showToast(
        `Applied ${res.executed.length} action${res.executed.length === 1 ? '' : 's'}`,
        'success'
      );
      setNlInput('');
      setNlPlan(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to execute action',
        'error'
      );
    } finally {
      setNlExecuting(false);
    }
  };

  const handleAnimatedToggle = (task: TaskItem) => {
    setJustCompletedIds((prev) => [...prev, task.id]);
    setTimeout(() => {
      setJustCompletedIds((prev) => prev.filter((id) => id !== task.id));
      void toggleTaskComplete(task);
    }, 180);
  };

  const overview = analytics?.overview;
  const openTaskCount = tasks.filter((t) => t.status !== 'DONE').length;

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-10">
      {/* Refined Header */}
      <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-5">
        <div className="space-y-1 max-w-xl">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
              {greeting}, {firstName}
            </h1>
            <span className="text-[13px] text-zinc-400 dark:text-[#6B7280]">
              {formattedToday}
            </span>
          </div>

          <div className="group flex items-start gap-2 text-[13.5px] text-zinc-500 dark:text-[#8B92A0] leading-relaxed">
            {briefingLoading ? (
              <span className="inline-block h-4 w-64 bg-zinc-200 dark:bg-white/[0.06] rounded animate-pulse mt-1" />
            ) : briefingError ? (
              <span>
                You have {openTaskCount}{' '}
                {openTaskCount === 1 ? 'priority' : 'priorities'} queued today.
              </span>
            ) : (
              <span>
                {briefing ||
                  `You have ${openTaskCount} ${openTaskCount === 1 ? 'priority' : 'priorities'} today.`}
              </span>
            )}
            <button
              type="button"
              onClick={refreshBriefing}
              disabled={briefingLoading}
              aria-label="Refresh daily summary"
              title="Refresh daily summary"
              className="mt-0.5 p-1 rounded text-zinc-400 opacity-60 hover:opacity-100 hover:text-zinc-700 dark:hover:text-[#ECEEF2] transition-opacity shrink-0 cursor-pointer"
            >
              <RefreshCw
                className={`w-3 h-3 ${briefingLoading ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button variant="command" size="md" onClick={onOpenWhatNow}>
            <Compass className="w-3.5 h-3.5 text-blue-500" />
            What should I do now?
          </Button>
          <Button variant="primary" size="md" onClick={onOpenNewTask}>
            <Plus className="w-3.5 h-3.5" />
            New task
          </Button>
        </div>
      </header>

      {/* Active Focus Banner */}
      {focusTask && (
        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-blue-500/[0.07] dark:bg-blue-500/[0.08] border border-blue-500/20">
          <div className="min-w-0">
            <div className="text-[11px] font-medium tracking-wide uppercase text-blue-600 dark:text-blue-400">
              In Focus
            </div>
            <div className="text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2] truncate">
              {focusTask.title}
            </div>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <span className="font-mono text-sm font-medium tabular-nums text-zinc-900 dark:text-[#ECEEF2] mr-1">
              {formatTimer(focusElapsedSeconds)}
            </span>
            <Button size="sm" variant="secondary" onClick={() => stopFocusTask(false)}>
              <Square className="w-3 h-3" />
              Pause
            </Button>
            <Button size="sm" variant="primary" onClick={() => stopFocusTask(true)}>
              <Check className="w-3.5 h-3.5" />
              Done
            </Button>
          </div>
        </section>
      )}

      {/* Raycast / Spotlight Command Interface */}
      <section className="relative">
        <form
          onSubmit={handleQuickParse}
          className={`flex items-center gap-3 px-4 h-12 rounded-xl bg-white dark:bg-[#13161D] border transition-all duration-150 shadow-[0_2px_12px_rgba(0,0,0,0.04)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.32)] ${
            nlFocused
              ? 'border-blue-500/50 ring-2 ring-blue-500/15'
              : 'border-zinc-200/80 dark:border-white/[0.07] hover:border-zinc-300 dark:hover:border-white/[0.12]'
          }`}
        >
          <Zap className="w-4 h-4 text-blue-500 shrink-0" />
          <input
            ref={commandInputRef}
            type="text"
            value={nlInput}
            onFocus={() => setNlFocused(true)}
            onBlur={() => {
              // allow suggestion click to fire before closing
              setTimeout(() => setNlFocused(false), 160);
            }}
            onChange={(e) => {
              setNlInput(e.target.value);
              if (nlPlan) setNlPlan(null);
            }}
            placeholder="What do you want to get done?"
            className="flex-1 bg-transparent text-[13.5px] text-zinc-900 dark:text-[#ECEEF2] placeholder:text-zinc-400 dark:placeholder:text-[#6B7280] focus:outline-none"
          />
          <div className="flex items-center gap-2 shrink-0">
            {nlInput.trim() ? (
              <Button
                type="submit"
                variant="secondary"
                size="sm"
                disabled={nlParsing}
              >
                {nlParsing ? 'Parsing...' : 'Run ↵'}
              </Button>
            ) : (
              <span className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 dark:text-[#5B6270]">
                <span>Type naturally</span>
                <kbd className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.05] text-[10px]">
                  ↵
                </kbd>
              </span>
            )}
          </div>
        </form>

        {/* Focused Command Suggestions */}
        {nlFocused && !nlInput.trim() && !nlPlan && (
          <div className="animate-modal-in absolute left-0 right-0 top-[calc(100%+6px)] z-20 rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#14171F] shadow-[0_18px_48px_rgba(0,0,0,0.4)] p-2">
            <div className="px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
              Try asking or creating
            </div>
            <div className="mt-0.5 grid grid-cols-1 sm:grid-cols-2 gap-1">
              {QUICK_SUGGESTIONS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSuggestionSelect(s);
                  }}
                  className="px-2.5 py-2 rounded-lg text-left text-[12.5px] text-zinc-600 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.05] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                >
                  <span className="truncate">{s.label}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Parsed Action Preview */}
        {nlPlan && (
          <div className="animate-modal-in mt-3 p-4 rounded-xl bg-white dark:bg-[#14171F] border border-blue-500/25 shadow-lg space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-[11px] font-medium tracking-[0.06em] uppercase text-blue-500">
                  Action Preview
                </div>
                <div className="mt-0.5 text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
                  {nlPlan.summary}
                </div>
                {nlPlan.ambiguityNote && (
                  <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                    {nlPlan.ambiguityNote}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              {nlPlan.actions.map((act, idx) => (
                <div
                  key={idx}
                  className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-white/[0.03] flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-blue-500">
                      {act.actionType.replace('CREATE_', '+ ')}
                    </span>
                    <span className="font-medium text-zinc-900 dark:text-[#ECEEF2]">
                      {act.title}
                    </span>
                  </div>
                  <div className="font-mono text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                    {act.priority}
                    {act.projectName ? ` · ${act.projectName}` : ''}
                    {act.dueDate ? ` · ${formatRelativeDue(act.dueDate)}` : ''}
                    {` · ${act.estimatedMinutes}m`}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setNlPlan(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={handleExecutePlan}
                disabled={nlExecuting}
              >
                {nlExecuting ? 'Creating...' : 'Confirm & Create'}
              </Button>
            </div>
          </div>
        )}
      </section>

      {/* Main Layout: Today's Focus Centerpiece + Secondary Rail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Today's Focus + Upcoming */}
        <div className="lg:col-span-7 space-y-10">
          {/* Today's Focus */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2.5">
                <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-[#ECEEF2]">
                  Today&apos;s Focus
                </h2>
                {todaysFocusTasks.length > 0 && (
                  <span className="font-mono text-[11px] text-zinc-400 dark:text-[#6B7280] tabular-nums">
                    {todaysFocusTasks.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('tasks')}
                className="text-xs text-zinc-500 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                All tasks
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {todaysFocusTasks.length === 0 ? (
              <div className="rounded-xl bg-zinc-100/60 dark:bg-[#12151C] px-6 py-10 text-center space-y-3">
                <div className="text-[10px] font-medium tracking-[0.08em] uppercase text-zinc-400 dark:text-[#5B6270]">
                  Today&apos;s Focus
                </div>
                <div className="text-[15px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
                  You&apos;re clear for today.
                </div>
                <p className="text-[13px] text-zinc-500 dark:text-[#8B92A0] max-w-xs mx-auto">
                  Add a task or let LifeOS decide what deserves your attention.
                </p>
                <div className="pt-2 flex items-center justify-center gap-2">
                  <Button size="sm" variant="secondary" onClick={onOpenNewTask}>
                    <Plus className="w-3.5 h-3.5" />
                    Add task
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-0.5">
                {todaysFocusTasks.map((task) => {
                  const project = task.projectId
                    ? projectMap.get(task.projectId)
                    : undefined;
                  const overdue = isOverdue(task.dueDate, task.status);
                  const completing = justCompletedIds.includes(task.id);

                  return (
                    <div
                      key={task.id}
                      className={`group px-3 py-2.5 -mx-3 rounded-xl flex items-center justify-between gap-3 transition-all duration-150 hover:bg-zinc-100/80 dark:hover:bg-[#151821] ${
                        completing ? 'opacity-40 scale-[0.99]' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => handleAnimatedToggle(task)}
                          aria-label={`Mark "${task.title}" complete`}
                          className={`w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0 transition-all duration-150 cursor-pointer ${
                            task.status === 'DONE' || completing
                              ? 'bg-blue-600 border-blue-600 text-white scale-95'
                              : 'border-zinc-300 dark:border-white/20 hover:border-blue-500'
                          }`}
                        >
                          {(task.status === 'DONE' || completing) && (
                            <Check className="w-3 h-3" />
                          )}
                        </button>

                        <span
                          title={`${task.priority} priority`}
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            PRIORITY_DOT[task.priority] || PRIORITY_DOT.MEDIUM
                          }`}
                        />

                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          className="text-left text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2] hover:text-blue-500 transition-colors truncate cursor-pointer"
                        >
                          {task.title}
                        </button>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="hidden sm:flex items-center gap-2 text-xs text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                          {project && (
                            <span className="text-zinc-600 dark:text-zinc-400 truncate max-w-[110px]">
                              {project.name}
                            </span>
                          )}
                          {project && <span className="text-zinc-300 dark:text-zinc-700">·</span>}
                          <span className={overdue ? 'text-rose-500 font-medium' : ''}>
                            {overdue ? 'Overdue · ' : ''}
                            {formatRelativeDue(task.dueDate)}
                          </span>
                          <span className="text-zinc-300 dark:text-zinc-700">·</span>
                          <span className="font-mono text-[11px]">
                            {formatDuration(task.estimatedMinutes)}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => startFocusTask(task.id)}
                          title="Start focus session"
                          aria-label={`Start focus on ${task.title}`}
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 p-1.5 rounded-md text-zinc-400 hover:text-blue-500 hover:bg-zinc-200/60 dark:hover:bg-white/[0.07] transition-all cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-[#ECEEF2]">
                Upcoming
              </h2>
            </div>

            {upcomingTasks.length === 0 ? (
              <p className="px-1 text-[13px] text-zinc-500 dark:text-[#6B7280]">
                No upcoming deadlines queued beyond today&apos;s focus.
              </p>
            ) : (
              <div className="space-y-0.5">
                {upcomingTasks.map((task) => {
                  const project = task.projectId
                    ? projectMap.get(task.projectId)
                    : undefined;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => onEditTask(task)}
                      className="w-full px-3 py-2 -mx-3 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-zinc-100/80 dark:hover:bg-[#151821] transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            PRIORITY_DOT[task.priority] || PRIORITY_DOT.MEDIUM
                          }`}
                        />
                        <span className="text-[13.5px] text-zinc-800 dark:text-zinc-200 truncate">
                          {task.title}
                        </span>
                        {project && (
                          <span className="hidden sm:inline text-xs text-zinc-400 dark:text-[#6B7280] truncate">
                            {project.name}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11.5px] text-zinc-400 dark:text-[#8B92A0] shrink-0 tabular-nums">
                        {formatRelativeDue(task.dueDate)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right: Projects + Productivity */}
        <div className="lg:col-span-5 space-y-10">
          {/* Projects */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-[#ECEEF2]">
                Projects
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('projects')}
                className="text-xs text-zinc-500 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                All projects
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            {activeProjects.length === 0 ? (
              <p className="px-1 text-[13px] text-zinc-500 dark:text-[#6B7280]">
                No active projects yet.
              </p>
            ) : (
              <div className="space-y-2">
                {activeProjects.map((proj) => (
                  <button
                    key={proj.id}
                    type="button"
                    onClick={() => openProjectDetail(proj.id)}
                    className="w-full text-left p-3.5 rounded-xl bg-white/80 dark:bg-[#12151C] hover:bg-white dark:hover:bg-[#161A23] border border-zinc-200/60 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.09] transition-all duration-150 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Folder
                          className="w-3.5 h-3.5 shrink-0"
                          style={{ color: proj.color }}
                        />
                        <span className="text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2] truncate">
                          {proj.name}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                        {proj.progress}%
                      </span>
                    </div>

                    {proj.description && (
                      <p className="mt-1 text-xs text-zinc-500 dark:text-[#6B7280] truncate">
                        {proj.description}
                      </p>
                    )}

                    <div className="mt-3 h-1 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500 ease-out"
                        style={{
                          width: `${proj.progress}%`,
                          backgroundColor: proj.color,
                        }}
                      />
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                      <span>
                        {proj.totalTasks} {proj.totalTasks === 1 ? 'task' : 'tasks'} ·{' '}
                        {proj.remainingTasks} remaining
                      </span>
                      <span className="font-mono">
                        {proj.deadline
                          ? `Due ${formatShortDate(proj.deadline)}`
                          : 'Ongoing'}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Productivity */}
          <section className="space-y-4">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-[13px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-[#ECEEF2]">
                Productivity
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('analytics')}
                className="text-xs text-zinc-500 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                Analytics
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] space-y-5">
              <div className="grid grid-cols-2 gap-y-5 gap-x-6">
                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
                    {overview?.completedThisWeek ?? 0}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
                    Completed (7d)
                  </div>
                </div>

                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
                    {overview?.completionRate ?? 0}%
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
                    Completion rate
                  </div>
                </div>

                <div>
                  <div className="text-2xl font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
                    {formatDuration(overview?.focusedMinutesWeek ?? 0)}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
                    Focused time
                  </div>
                </div>

                <div>
                  <div
                    className={`text-2xl font-semibold tracking-tight tabular-nums ${
                      (overview?.overdueCount ?? 0) > 0
                        ? 'text-rose-500'
                        : 'text-zinc-900 dark:text-[#ECEEF2]'
                    }`}
                  >
                    {overview?.overdueCount ?? 0}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
                    Overdue
                  </div>
                </div>
              </div>

              {/* Subtle 7-day Activity Bar Visualization */}
              {last7Days.length > 0 && (
                <div className="pt-3 border-t border-zinc-200/60 dark:border-white/[0.05]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] text-zinc-400 dark:text-[#6B7280]">
                      Last 7 days
                    </span>
                  </div>
                  <div className="grid grid-cols-7 gap-2 items-end h-12">
                    {last7Days.map((day) => {
                      const pct =
                        day.count === 0
                          ? 10
                          : Math.max(22, Math.round((day.count / max7DayCount) * 100));
                      const dayInitial = new Date(
                        `${day.date}T12:00:00`
                      ).toLocaleDateString('en-US', { weekday: 'narrow' });
                      return (
                        <div
                          key={day.date}
                          title={`${day.label}: ${day.count} completed`}
                          className="h-full flex flex-col items-center justify-end gap-1"
                        >
                          <div className="w-full flex-1 flex items-end">
                            <div
                              className={`w-full rounded-[3px] transition-all duration-300 ${
                                day.count > 0
                                  ? 'bg-blue-500/85'
                                  : 'bg-zinc-200 dark:bg-white/[0.06]'
                              }`}
                              style={{ height: `${pct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-zinc-400 dark:text-[#5B6270]">
                            {dayInitial}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
