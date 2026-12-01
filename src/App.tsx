import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { AuthScreen } from './components/auth/AuthScreen';
import { Sidebar } from './components/layout/Sidebar';
import { MobileNav } from './components/layout/MobileNav';
import { CommandPalette } from './components/modals/CommandPalette';
import { TaskModal } from './components/modals/TaskModal';
import { ProjectModal } from './components/modals/ProjectModal';
import { GoalModal } from './components/modals/GoalModal';
import { WhatNowModal } from './components/modals/WhatNowModal';
import { DashboardView } from './components/views/DashboardView';
import { TasksView } from './components/views/TasksView';
import { ProjectsView } from './components/views/ProjectsView';
import { GoalsView } from './components/views/GoalsView';
import { CalendarView } from './components/views/CalendarView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { AssistantView } from './components/views/AssistantView';
import { SettingsView } from './components/views/SettingsView';
import { Button } from './components/ui/Button';
import type { GoalItem, ProjectItem, TaskItem } from './types/lifeos';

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
          <>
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
          </>
        )}
      </main>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onOpenNewTask={() => openNewTask(null)}
        onOpenNewProject={openNewProject}
        onOpenWhatNow={() => setWhatNowOpen(true)}
      />

      <TaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        editingTask={editingTask}
        defaultProjectId={defaultTaskProjectId}
      />

      <ProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        editingProject={editingProject}
      />

      <GoalModal
        open={goalModalOpen}
        onClose={() => setGoalModalOpen(false)}
        editingGoal={editingGoal}
      />

      <WhatNowModal
        open={whatNowOpen}
        onClose={() => setWhatNowOpen(false)}
      />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <WorkspaceProvider>
          <WorkspaceShell />
        </WorkspaceProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
