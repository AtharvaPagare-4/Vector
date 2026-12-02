import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { Button } from './components/ui/Button';
import type { GoalItem, ProjectItem, TaskItem } from './types/lifeos';

const DashboardView = lazy(() => import('./components/views/DashboardView').then((m) => ({ default: m.DashboardView })));
const TasksView = lazy(() => import('./components/views/TasksView').then((m) => ({ default: m.TasksView })));
const ProjectsView = lazy(() => import('./components/views/ProjectsView').then((m) => ({ default: m.ProjectsView })));
const GoalsView = lazy(() => import('./components/views/GoalsView').then((m) => ({ default: m.GoalsView })));
const CalendarView = lazy(() => import('./components/views/CalendarView').then((m) => ({ default: m.CalendarView })));
const AnalyticsView = lazy(() => import('./components/views/AnalyticsView').then((m) => ({ default: m.AnalyticsView })));
const AssistantView = lazy(() => import('./components/views/AssistantView').then((m) => ({ default: m.AssistantView })));
const SettingsView = lazy(() => import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView })));
const CommandPalette = lazy(() => import('./components/modals/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const TaskModal = lazy(() => import('./components/modals/TaskModal').then((m) => ({ default: m.TaskModal })));
const ProjectModal = lazy(() => import('./components/modals/ProjectModal').then((m) => ({ default: m.ProjectModal })));
const GoalModal = lazy(() => import('./components/modals/GoalModal').then((m) => ({ default: m.GoalModal })));
const WhatNowModal = lazy(() => import('./components/modals/WhatNowModal').then((m) => ({ default: m.WhatNowModal })));

class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFB] dark:bg-[#0C0E12] px-6">
          <div className="max-w-sm text-center space-y-3">
            <h1 className="text-lg font-semibold">This section couldn’t load</h1>
            <p className="text-sm text-zinc-500 dark:text-[#8B92A0]">Refresh the page to retry loading the app.</p>
            <Button type="button" variant="primary" onClick={() => window.location.reload()}>
              Refresh app
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function WorkspaceShell() {
  const { user, loading: authLoading } = useAuth();
  const {
    loading: workspaceLoading,
    error: workspaceError,
    activeSection,
    setActiveSection,
    refreshWorkspace,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [whatNowOpen, setWhatNowOpen] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [defaultTaskProjectId, setDefaultTaskProjectId] = useState<number | null>(
    null
  );

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<ProjectItem | null>(null);

  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<GoalItem | null>(null);

  const taskSearchRef = useRef<HTMLInputElement | null>(null);

  // Global keyboard shortcuts: Cmd/Ctrl+K, N, /
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }

      if (isTyping || commandOpen || taskModalOpen || projectModalOpen || goalModalOpen || whatNowOpen) {
        return;
      }

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingTask(null);
        setDefaultTaskProjectId(null);
        setTaskModalOpen(true);
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveSection('tasks');
        setTimeout(() => taskSearchRef.current?.focus(), 60);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    user,
    commandOpen,
    taskModalOpen,
    projectModalOpen,
    goalModalOpen,
    whatNowOpen,
    setActiveSection,
  ]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFB] dark:bg-[#0C0E12]">
        <div className="text-sm text-zinc-500 dark:text-[#8B92A0]">
          Initializing LifeOS...
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const openNewTask = (projectId: number | null = null) => {
    setEditingTask(null);
    setDefaultTaskProjectId(projectId);
    setTaskModalOpen(true);
  };

  const openEditTask = (task: TaskItem) => {
    setEditingTask(task);
    setDefaultTaskProjectId(null);
    setTaskModalOpen(true);
  };

  const openNewProject = () => {
    setEditingProject(null);
    setProjectModalOpen(true);
  };

  const openEditProject = (project: ProjectItem) => {
    setEditingProject(project);
    setProjectModalOpen(true);
  };

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalModalOpen(true);
  };

  const openEditGoal = (goal: GoalItem) => {
    setEditingGoal(goal);
    setGoalModalOpen(true);
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAFAFB] dark:bg-[#0C0E12] text-zinc-900 dark:text-[#ECEEF2]">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenNewTask={() => openNewTask(null)}
      />

      <MobileNav
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenNewTask={() => openNewTask(null)}
      />

      <main className="flex-1 min-w-0 pb-16 md:pb-0 overflow-y-auto">
        {workspaceLoading ? (
          <div className="max-w-[1120px] mx-auto px-5 sm:px-10 py-10 space-y-6">
            <div className="h-7 w-56 bg-zinc-200/80 dark:bg-white/[0.06] rounded-md animate-pulse" />
            <div className="h-4 w-80 bg-zinc-200/60 dark:bg-white/[0.04] rounded-md animate-pulse" />
            <div className="h-12 rounded-xl bg-zinc-200/60 dark:bg-[#12151C] animate-pulse" />
            <div className="space-y-2 pt-2">
              <div className="h-14 rounded-lg bg-zinc-200/50 dark:bg-[#12151C] animate-pulse" />
              <div className="h-14 rounded-lg bg-zinc-200/50 dark:bg-[#12151C] animate-pulse" />
              <div className="h-14 rounded-lg bg-zinc-200/50 dark:bg-[#12151C] animate-pulse" />
            </div>
          </div>
        ) : workspaceError ? (
          <div className="max-w-xl mx-auto mt-16 p-6 rounded-xl border border-rose-500/25 bg-rose-500/10 space-y-3">
            <div className="text-sm font-medium text-rose-600 dark:text-rose-300">
              {workspaceError}
            </div>
            <Button size="sm" variant="secondary" onClick={() => void refreshWorkspace(false)}>
              Retry loading workspace
            </Button>
          </div>
        ) : (
          <Suspense fallback={<div className="max-w-[1120px] mx-auto px-5 sm:px-10 py-10 text-sm text-zinc-500 dark:text-[#8B92A0]">Loading section…</div>}>
            {activeSection === 'dashboard' && (
              <DashboardView
                onOpenNewTask={() => openNewTask(null)}
                onEditTask={openEditTask}
                onOpenWhatNow={() => setWhatNowOpen(true)}
              />
            )}
            {activeSection === 'tasks' && (
              <TasksView
                onOpenNewTask={() => openNewTask(null)}
                onEditTask={openEditTask}
                searchInputRef={taskSearchRef}
              />
            )}
            {activeSection === 'projects' && (
              <ProjectsView
                onOpenNewProject={openNewProject}
                onEditProject={openEditProject}
                onOpenNewTaskForProject={(pid) => openNewTask(pid)}
                onEditTask={openEditTask}
              />
            )}
            {activeSection === 'goals' && (
              <GoalsView
                onOpenNewGoal={openNewGoal}
                onEditGoal={openEditGoal}
              />
            )}
            {activeSection === 'calendar' && (
              <CalendarView onEditTask={openEditTask} />
            )}
            {activeSection === 'analytics' && <AnalyticsView />}
            {activeSection === 'assistant' && <AssistantView />}
            {activeSection === 'settings' && <SettingsView />}
          </Suspense>
        )}
      </main>

      <Suspense fallback={null}>
        {commandOpen && (
          <CommandPalette
            open
            onClose={() => setCommandOpen(false)}
            onOpenNewTask={() => openNewTask(null)}
            onOpenNewProject={openNewProject}
            onOpenWhatNow={() => setWhatNowOpen(true)}
          />
        )}

        {taskModalOpen && (
          <TaskModal
            open
            onClose={() => setTaskModalOpen(false)}
            editingTask={editingTask}
            defaultProjectId={defaultTaskProjectId}
          />
        )}

        {projectModalOpen && (
          <ProjectModal
            open
            onClose={() => setProjectModalOpen(false)}
            editingProject={editingProject}
          />
        )}

        {goalModalOpen && (
          <GoalModal
            open
            onClose={() => setGoalModalOpen(false)}
            editingGoal={editingGoal}
          />
        )}

        {whatNowOpen && <WhatNowModal open onClose={() => setWhatNowOpen(false)} />}
      </Suspense>
    </div>
  );
}

function UserWorkspace() {
  const { user } = useAuth();
  return (
    <WorkspaceProvider key={user?.uid ?? 'signed-out'}>
      <WorkspaceShell />
    </WorkspaceProvider>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <UserWorkspace />
        </ToastProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}
