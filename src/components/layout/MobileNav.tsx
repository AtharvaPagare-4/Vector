import React, { useState } from 'react';
import {
  BarChart3,
  Bot,
  Calendar,
  CheckSquare,
  Command,
  FolderKanban,
  LayoutDashboard,
  Menu,
  Plus,
  Search,
  Settings,
  Target,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { NavSection } from '../../types/lifeos';

interface MobileNavProps {
  onOpenCommandPalette: () => void;
  onOpenNewTask: () => void;
}

const PRIMARY_MOBILE_TABS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'assistant', label: 'AI', icon: Bot },
];

const ALL_MOBILE_ROUTES: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'assistant', label: 'AI Assistant', icon: Bot },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function MobileNav({ onOpenCommandPalette, onOpenNewTask }: MobileNavProps) {
  const { activeSection, setActiveSection, setSelectedProjectId } = useWorkspace();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const navigate = (section: NavSection) => {
    if (section !== 'projects') setSelectedProjectId(null);
    setActiveSection(section);
    setDrawerOpen(false);
  };

  return (
    <>
      <header className="md:hidden sticky top-0 z-30 h-12 px-4 flex items-center justify-between border-b border-zinc-200/70 dark:border-white/[0.05] bg-[#FAFAFB]/90 dark:bg-[#0C0E12]/90 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-blue-600 text-white flex items-center justify-center">
            <Command className="w-3.5 h-3.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">LifeOS</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenCommandPalette}
            aria-label="Open command palette"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-zinc-600 dark:text-[#8B92A0] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            aria-label="Create task"
            className="h-8 px-2.5 rounded-lg bg-blue-600 text-white text-xs font-medium flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Task
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            className="h-9 w-9 rounded-lg flex items-center justify-center text-zinc-600 dark:text-[#8B92A0] hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
          >
            <Menu className="w-4 h-4" />
          </button>
        </div>
      </header>

      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 border-t border-zinc-200/70 dark:border-white/[0.06] bg-[#FAFAFB]/95 dark:bg-[#111318]/95 backdrop-blur-md grid grid-cols-5 items-center"
      >
        {PRIMARY_MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                active
                  ? 'text-blue-600 dark:text-blue-400 font-medium'
                  : 'text-zinc-500 dark:text-[#8B92A0]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className={`h-full flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
            ['goals', 'calendar', 'analytics', 'settings'].includes(activeSection)
              ? 'text-blue-600 dark:text-blue-400 font-medium'
              : 'text-zinc-500 dark:text-[#8B92A0]'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>

      {drawerOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex justify-end"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="w-72 h-full bg-white dark:bg-[#111318] border-l border-zinc-200 dark:border-white/[0.06] p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3">
              <span className="text-sm font-semibold">Navigation</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-2 space-y-1 flex-1 overflow-y-auto">
              {ALL_MOBILE_ROUTES.map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full h-11 px-3 rounded-lg flex items-center gap-3 text-sm transition-colors ${
                      active
                        ? 'bg-zinc-100 dark:bg-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] font-medium'
                        : 'text-zinc-600 dark:text-[#8B92A0]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
