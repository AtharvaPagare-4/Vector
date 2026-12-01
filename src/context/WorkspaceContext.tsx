import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { lifeosApi } from '../lib/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import type {
  ActivityItem,
  AnalyticsSummary,
  CalendarEventItem,
  CalendarProviderStatus,
  GoalItem,
  NavSection,
  ProjectItem,
  TagItem,
  TaskItem,
  TaskStatus,
  ThemePreference,
  UserProfile,
} from '../types/lifeos';

interface WorkspaceContextValue {
  loading: boolean;
  error: string | null;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedProjectId: number | null;
  setSelectedProjectId: (id: number | null) => void;
  openProjectDetail: (projectId: number) => void;
  userEmail: string;
  profile: UserProfile | null;
  tasks: TaskItem[];
  projects: ProjectItem[];
  goals: GoalItem[];
  tags: TagItem[];
  events: CalendarEventItem[];
  activity: ActivityItem[];
  analytics: AnalyticsSummary | null;
  calendarProviders: CalendarProviderStatus[];
  theme: ThemePreference;
  setThemePreference: (next: ThemePreference) => Promise<void>;
  briefing: string | null;
  briefingLoading: boolean;
  briefingError: string | null;
  refreshBriefing: () => Promise<void>;
  refreshWorkspace: (silent?: boolean) => Promise<void>;
  toggleTaskComplete: (task: TaskItem) => Promise<void>;
  updateTaskOptimistic: (
    taskId: number,
    updates: Parameters<typeof lifeosApi.updateTask>[1]
  ) => Promise<void>;
  deleteTaskOptimistic: (taskId: number) => Promise<void>;
  focusTask: TaskItem | null;
  focusElapsedSeconds: number;
  startFocusTask: (taskId: number) => Promise<void>;
  stopFocusTask: (markDone?: boolean) => Promise<void>;
  pendingAiPrompt: string | null;
  setPendingAiPrompt: (prompt: string | null) => void;
  openAssistantWithPrompt: (prompt: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function applyThemeToDocument(theme: ThemePreference) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = theme === 'dark' || (theme === 'system' && prefersDark);
  root.classList.toggle('dark', shouldBeDark);
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(null);

  const [userEmail, setUserEmail] = useState('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [tags, setTags] = useState<TagItem[]>([]);
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [calendarProviders, setCalendarProviders] = useState<CalendarProviderStatus[]>([]);

  const [theme, setTheme] = useState<ThemePreference>('dark');
  const [briefing, setBriefing] = useState<string | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const [focusTaskId, setFocusTaskId] = useState<number | null>(null);
  const [focusElapsedSeconds, setFocusElapsedSeconds] = useState(0);
  const [pendingAiPrompt, setPendingAiPrompt] = useState<string | null>(null);
  const briefingLoadedForUser = useRef<string | null>(null);

  useEffect(() => {
    applyThemeToDocument(theme);
    if (theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => applyThemeToDocument('system');
      mq.addEventListener('change', handler);
      return () => mq.removeEventListener('change', handler);
    }
  }, [theme]);

  useEffect(() => {
    if (!focusTaskId) return;
    const timer = window.setInterval(() => {
      setFocusElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [focusTaskId]);

  const refreshBriefing = useCallback(async () => {
    if (!user) return;
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const res = await lifeosApi.getAiBriefing();
      setBriefing(res.summary);
    } catch (err) {
      setBriefingError(
        err instanceof Error ? err.message : 'Unable to generate AI briefing'
      );
    } finally {
      setBriefingLoading(false);
    }
  }, [user]);

  const refreshWorkspace = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const data = await lifeosApi.bootstrap();
        setUserEmail(data.user.email);
        setProfile(data.profile);
        setTasks(data.tasks);
        setProjects(data.projects);
        setGoals(data.goals);
        setTags(data.tags);
        setEvents(data.events);
        setActivity(data.activity);
        setAnalytics(data.analytics);
        setCalendarProviders(data.calendarProviders);

        if (data.profile?.theme) {
          setTheme(data.profile.theme as ThemePreference);
        }

        if (
          data.profile?.aiBriefingEnabled &&
          briefingLoadedForUser.current !== user.uid
        ) {
          briefingLoadedForUser.current = user.uid;
          void refreshBriefing();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load workspace';
        setError(msg);
        if (!silent) showToast(msg, 'error');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [user, refreshBriefing, showToast]
  );

  useEffect(() => {
    if (user) {
      void refreshWorkspace(false);
    } else {
      briefingLoadedForUser.current = null;
      setTasks([]);
      setProjects([]);
      setGoals([]);
      setEvents([]);
      setTags([]);
      setActivity([]);
      setAnalytics(null);
      setProfile(null);
      setBriefing(null);
      setBriefingError(null);
      setFocusTaskId(null);
      setFocusElapsedSeconds(0);
      setPendingAiPrompt(null);
      setSelectedProjectId(null);
      setLoading(false);
    }
  }, [user, refreshWorkspace]);

  const setThemePreference = async (next: ThemePreference) => {
    setTheme(next);
    applyThemeToDocument(next);
    try {
      const res = await lifeosApi.updateProfile({ theme: next });
      setProfile(res.profile);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save theme preference',
        'error'
      );
    }
  };

  const toggleTaskComplete = async (task: TaskItem) => {
    const nextStatus: TaskStatus = task.status === 'DONE' ? 'TODO' : 'DONE';
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: nextStatus,
              completedAt: nextStatus === 'DONE' ? new Date().toISOString() : null,
            }
          : t
      )
    );
    try {
      await lifeosApi.updateTask(task.id, { status: nextStatus });
      showToast(
        nextStatus === 'DONE' ? `Completed "${task.title}"` : `Reopened "${task.title}"`,
        'success'
      );
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
      await refreshWorkspace(true);
    }
  };

  const updateTaskOptimistic = async (
    taskId: number,
    updates: Parameters<typeof lifeosApi.updateTask>[1]
  ) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, ...updates } : t))
    );
    try {
      await lifeosApi.updateTask(taskId, updates);
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update task', 'error');
      await refreshWorkspace(true);
    }
  };

  const deleteTaskOptimistic = async (taskId: number) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    try {
      await lifeosApi.deleteTask(taskId);
      showToast('Task deleted', 'info');
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete task', 'error');
      await refreshWorkspace(true);
    }
  };

  const startFocusTask = async (taskId: number) => {
    setFocusTaskId(taskId);
    setFocusElapsedSeconds(0);
    await updateTaskOptimistic(taskId, { status: 'IN_PROGRESS' });
    showToast('Focus session started', 'success');
  };

  const stopFocusTask = async (markDone = false) => {
    if (!focusTaskId) return;
    const elapsedMins = Math.max(1, Math.round(focusElapsedSeconds / 60));
    const currentId = focusTaskId;
    const currentTask = tasks.find((t) => t.id === currentId);
    const totalMinutes = (currentTask?.actualMinutes ?? 0) + elapsedMins;
    setFocusTaskId(null);
    setFocusElapsedSeconds(0);
    if (markDone) {
      await updateTaskOptimistic(currentId, {
        status: 'DONE',
        actualMinutes: totalMinutes,
      });
      showToast(`Logged ${elapsedMins}m and completed task`, 'success');
    } else {
      await updateTaskOptimistic(currentId, { actualMinutes: totalMinutes });
      showToast(`Paused focus timer (${elapsedMins}m logged)`, 'info');
    }
  };

  const openProjectDetail = (projectId: number) => {
    setSelectedProjectId(projectId);
    setActiveSection('projects');
  };

  const openAssistantWithPrompt = (prompt: string) => {
    setPendingAiPrompt(prompt);
    setActiveSection('assistant');
  };

  const focusTask = tasks.find((t) => t.id === focusTaskId) ?? null;

  return (
    <WorkspaceContext.Provider
      value={{
        loading,
        error,
        activeSection,
        setActiveSection,
        selectedProjectId,
        setSelectedProjectId,
        openProjectDetail,
        userEmail,
        profile,
        tasks,
        projects,
        goals,
        tags,
        events,
        activity,
        analytics,
        calendarProviders,
        theme,
        setThemePreference,
        briefing,
        briefingLoading,
        briefingError,
        refreshBriefing,
        refreshWorkspace,
        toggleTaskComplete,
        updateTaskOptimistic,
        deleteTaskOptimistic,
        focusTask,
        focusElapsedSeconds,
        startFocusTask,
        stopFocusTask,
        pendingAiPrompt,
        setPendingAiPrompt,
        openAssistantWithPrompt,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
