import React from 'react';
import {
  BarChart3,
  Bot,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  FolderKanban,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  Target,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { NavSection } from '../../types/lifeos';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  onOpenCommandPalette: () => void;
  onOpenNewTask: () => void;
}

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{
    id: NavSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }>;
}> = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'tasks', label: 'Tasks', icon: CheckSquare },
      { id: 'projects', label: 'Projects', icon: FolderKanban },
      { id: 'goals', label: 'Goals', icon: Target },
    ],
  },
  {
    label: 'Planning',
    items: [
      { id: 'calendar', label: 'Calendar', icon: Calendar },
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Intelligence',
    items: [{ id: 'assistant', label: 'AI Assistant', icon: Bot }],
  },
  {
    label: 'Settings',
    items: [{ id: 'settings', label: 'Settings', icon: Settings }],
  },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  onOpenCommandPalette,
  onOpenNewTask,
}: SidebarProps) {
  const { activeSection, setActiveSection, setSelectedProjectId, profile, tasks } =
    useWorkspace();

  const openCount = tasks.filter((t) => t.status !== 'DONE').length;

  return (
    <aside
      className={`hidden md:flex flex-col shrink-0 border-r border-zinc-200/70 dark:border-white/[0.05] bg-[#F4F5F7] dark:bg-[#111318] transition-[width] duration-200 ease-out ${
        collapsed ? 'w-[64px]' : 'w-[236px]'
      }`}
    >
      {/* Brand Row */}
      <div className="h-14 px-3.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setSelectedProjectId(null);
            setActiveSection('dashboard');
          }}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
        >
          <div className="w-7 h-7 rounded-lg bg-blue-600/95 text-white flex items-center justify-center shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <Command className="w-3.5 h-3.5" />
          </div>
          {!collapsed && (
            <span className="text-[14px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-[#ECEEF2] whitespace-nowrap">
              LifeOS
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-md text-zinc-400 dark:text-[#6B7280] hover:text-zinc-800 dark:hover:text-[#ECEEF2] hover:bg-zinc-200/60 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Quiet Command Trigger */}
      <div className="px-3 pb-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Command Palette (⌘K)"
          className={`flex-1 h-8 px-2.5 rounded-lg bg-white/80 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.07] border border-zinc-200/80 dark:border-white/[0.06] text-zinc-500 dark:text-[#8B92A0] flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } text-xs transition-colors cursor-pointer`}
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Search or command</span>}
          </span>
          {!collapsed && (
            <kbd className="font-mono text-[10px] text-zinc-400 dark:text-[#6B7280]">
              ⌘K
            </kbd>
          )}
        </button>

        {!collapsed && (
          <button
            type="button"
            onClick={onOpenNewTask}
            title="New Task (N)"
            aria-label="New Task"
            className="h-8 w-8 rounded-lg bg-white/80 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-zinc-200/80 dark:border-white/[0.06] text-zinc-700 dark:text-[#ECEEF2] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className="flex-1 px-2.5 py-1 space-y-5 overflow-y-auto"
        aria-label="Main navigation"
      >
        {NAV_GROUPS.map((group) => (
          <div key={group.label} className="space-y-0.5">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[10px] font-medium tracking-[0.06em] uppercase text-zinc-400 dark:text-[#5B6270]">
                {group.label}
              </div>
            )}

            {group.items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id !== 'projects') setSelectedProjectId(null);
                    setActiveSection(item.id);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`relative w-full h-8 px-2.5 rounded-lg flex items-center ${
                    collapsed ? 'justify-center' : 'justify-between'
                  } text-[13px] transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-zinc-200/75 dark:bg-white/[0.07] text-zinc-900 dark:text-[#ECEEF2] font-medium'
                      : 'text-zinc-600 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] hover:bg-zinc-200/40 dark:hover:bg-white/[0.035]'
                  }`}
                >
                  {active && !collapsed && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-full bg-blue-500"
                    />
                  )}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-[15px] h-[15px] shrink-0 transition-colors ${
                        active
                          ? 'text-blue-500'
                          : 'text-zinc-400 dark:text-[#6B7280]'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </span>
                  {!collapsed && item.id === 'tasks' && openCount > 0 && (
                    <span className="font-mono text-[11px] text-zinc-400 dark:text-[#6B7280] tabular-nums">
                      {openCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Account Footer */}
      <div className="p-2.5 mt-auto">
        <button
          type="button"
          onClick={() => setActiveSection('settings')}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center' : 'gap-2.5'
          } p-2 rounded-lg hover:bg-zinc-200/50 dark:hover:bg-white/[0.04] transition-colors text-left cursor-pointer`}
        >
          {profile?.avatarUrl ? (
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-full object-cover shrink-0 ring-1 ring-black/10 dark:ring-white/10"
            />
          ) : (
            <div className="w-6 h-6 rounded-full bg-zinc-200 dark:bg-white/10 text-[11px] font-medium flex items-center justify-center shrink-0">
              {(profile?.displayName || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-[12.5px] font-medium text-zinc-900 dark:text-[#ECEEF2] truncate leading-tight">
                {profile?.displayName || 'Account'}
              </div>
              <div className="text-[11px] text-zinc-500 dark:text-[#6B7280] truncate leading-tight mt-0.5">
                Personal OS
              </div>
            </div>
          )}
        </button>
      </div>
    </aside>
  );
}
