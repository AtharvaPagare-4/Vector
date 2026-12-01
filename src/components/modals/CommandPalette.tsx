import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Calendar,
  CheckSquare,
  Compass,
  FolderKanban,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Target,
  Zap,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import { formatRelativeDue } from '../../lib/date';
import type { NavSection, ParsedNaturalLanguagePlan } from '../../types/lifeos';
import { Button } from '../ui/Button';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenNewTask: () => void;
  onOpenNewProject: () => void;
  onOpenWhatNow: () => void;
}

const ROUTES: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Go to Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Go to Tasks', icon: CheckSquare },
  { id: 'projects', label: 'Go to Projects', icon: FolderKanban },
  { id: 'goals', label: 'Go to Goals', icon: Target },
  { id: 'calendar', label: 'Go to Calendar', icon: Calendar },
  { id: 'analytics', label: 'Go to Analytics', icon: BarChart3 },
  { id: 'assistant', label: 'Open AI Assistant', icon: Bot },
  { id: 'settings', label: 'Go to Settings', icon: Settings },
];

export function CommandPalette({
  open,
  onClose,
  onOpenNewTask,
  onOpenNewProject,
  onOpenWhatNow,
}: CommandPaletteProps) {
  const {
    tasks,
    projects,
    setActiveSection,
    openProjectDetail,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [nlPlan, setNlPlan] = useState<ParsedNaturalLanguagePlan | null>(null);
  const [parsing, setParsing] = useState(false);
  const [executing, setExecuting] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setNlPlan(null);
      setParsing(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const trimmed = query.trim().toLowerCase();

  const matchingRoutes = useMemo(
    () =>
      ROUTES.filter((r) => !trimmed || r.label.toLowerCase().includes(trimmed)),
    [trimmed]
  );

  const matchingProjects = useMemo(() => {
    if (!trimmed) return projects.slice(0, 3);
    return projects
      .filter(
        (p) =>
          p.name.toLowerCase().includes(trimmed) ||
          p.description.toLowerCase().includes(trimmed)
      )
      .slice(0, 5);
  }, [projects, trimmed]);

  const matchingTasks = useMemo(() => {
    if (!trimmed) return tasks.filter((t) => t.status !== 'DONE').slice(0, 4);
    return tasks
      .filter(
        (t) =>
          t.title.toLowerCase().includes(trimmed) ||
          t.description.toLowerCase().includes(trimmed)
      )
      .slice(0, 6);
  }, [tasks, trimmed]);

  const handleParseNaturalLanguage = async () => {
    if (!query.trim()) return;
    setParsing(true);
    setNlPlan(null);
    try {
      const res = await lifeosApi.parseCommand(query.trim());
      setNlPlan(res.plan);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to parse command', 'error');
    } finally {
      setParsing(false);
    }
  };

  const handleConfirmPlan = async () => {
    if (!nlPlan) return;
    setExecuting(true);
    try {
      const res = await lifeosApi.executePlan(nlPlan);
      await refreshWorkspace(true);
      showToast(
        `Created ${res.executed.length} item${res.executed.length === 1 ? '' : 's'}`,
        'success'
      );
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to execute plan', 'error');
    } finally {
      setExecuting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[13vh] px-4 bg-black/65 backdrop-blur-[3px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
    >
      <div className="animate-modal-in w-full max-w-xl rounded-xl border border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#14171F] shadow-[0_28px_80px_rgba(0,0,0,0.55)] overflow-hidden">
        <div className="flex items-center gap-3 px-4 h-12 border-b border-zinc-200/70 dark:border-white/[0.06]">
          <Search className="w-4 h-4 text-zinc-400 dark:text-[#6B7280] shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              if (nlPlan) setNlPlan(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && query.trim()) {
                e.preventDefault();
                void handleParseNaturalLanguage();
              }
            }}
            placeholder='Search tasks, projects, or type "Finish deck tomorrow at 7 PM"'
            className="flex-1 bg-transparent text-[13.5px] text-zinc-900 dark:text-[#ECEEF2] placeholder:text-zinc-400 dark:placeholder:text-[#6B7280] focus:outline-none"
          />
          <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.06] text-zinc-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[62vh] overflow-y-auto p-2 space-y-3">
          {query.trim().length > 3 && (
            <div className="p-3 rounded-lg bg-blue-500/[0.06] border border-blue-500/20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-blue-600 dark:text-blue-400 font-medium">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Natural language command</span>
                </div>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={handleParseNaturalLanguage}
                  disabled={parsing}
                >
                  {parsing ? 'Interpreting...' : 'Interpret ⌘↵'}
                </Button>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-[#8B92A0]">
                Convert &ldquo;{query.trim()}&rdquo; into structured actions.
              </p>

              {nlPlan && (
                <div className="mt-3 pt-3 border-t border-blue-500/15 space-y-2.5">
                  <div className="text-xs font-medium text-zinc-800 dark:text-[#ECEEF2]">
                    {nlPlan.summary}
                  </div>
                  {nlPlan.ambiguityNote && (
                    <div className="text-xs text-amber-600 dark:text-amber-400">
                      Note: {nlPlan.ambiguityNote}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    {nlPlan.actions.map((act, idx) => (
                      <div
                        key={idx}
                        className="px-2.5 py-2 rounded-md bg-white dark:bg-[#0C0E12] text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-[11px] text-blue-500 mr-2">
                            {act.actionType.replace('CREATE_', '+ ')}
                          </span>
                          <span className="font-medium text-zinc-900 dark:text-[#ECEEF2]">
                            {act.title}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-zinc-400 shrink-0 tabular-nums">
                          {act.priority} ·{' '}
                          {act.dueDate
                            ? formatRelativeDue(act.dueDate)
                            : `${act.estimatedMinutes}m`}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setNlPlan(null)}>
                      Discard
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={handleConfirmPlan}
                      disabled={executing}
                    >
                      {executing ? 'Creating...' : 'Confirm & Execute'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <div className="px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
              Actions
            </div>
            <div className="space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenWhatNow();
                }}
                className="w-full px-2.5 h-9 rounded-lg flex items-center justify-between text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Compass className="w-4 h-4 text-blue-500" />
                  <span>What should I do now?</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNewTask();
                }}
                className="w-full px-2.5 h-9 rounded-lg flex items-center justify-between text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Plus className="w-4 h-4 text-zinc-400" />
                  <span>Create new task</span>
                </span>
                <kbd className="font-mono text-[10px] text-zinc-400">N</kbd>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenNewProject();
                }}
                className="w-full px-2.5 h-9 rounded-lg flex items-center justify-between text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <FolderKanban className="w-4 h-4 text-zinc-400" />
                  <span>Create new project</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            </div>
          </div>

          {matchingTasks.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
                Tasks
              </div>
              <div className="space-y-0.5">
                {matchingTasks.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setActiveSection('tasks');
                      onClose();
                    }}
                    className="w-full px-2.5 h-9 rounded-lg flex items-center justify-between gap-3 text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
                  >
                    <span className="truncate">{t.title}</span>
                    <span className="font-mono text-[11px] text-zinc-400 shrink-0 tabular-nums">
                      {t.priority} · {formatRelativeDue(t.dueDate)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingProjects.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
                Projects
              </div>
              <div className="space-y-0.5">
                {matchingProjects.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      openProjectDetail(p.id);
                      onClose();
                    }}
                    className="w-full px-2.5 h-9 rounded-lg flex items-center justify-between gap-3 text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: p.color }}
                      />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-mono text-[11px] text-zinc-400 shrink-0 tabular-nums">
                      {p.progress}% · {p.remainingTasks} left
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingRoutes.length > 0 && (
            <div>
              <div className="px-2.5 py-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
                Navigation
              </div>
              <div className="space-y-0.5">
                {matchingRoutes.map((route) => {
                  const Icon = route.icon;
                  return (
                    <button
                      key={route.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(route.id);
                        onClose();
                      }}
                      className="w-full px-2.5 h-9 rounded-lg flex items-center gap-2.5 text-[13px] text-zinc-700 dark:text-[#ECEEF2] hover:bg-zinc-100 dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
                    >
                      <Icon className="w-4 h-4 text-zinc-400 dark:text-[#6B7280]" />
                      <span>{route.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
