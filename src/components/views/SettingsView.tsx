import React, { useEffect, useState } from 'react';
import { LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import { Button } from '../ui/Button';
import type { ThemePreference } from '../../types/lifeos';

const SHORTCUTS = [
  { key: '⌘ / Ctrl + K', action: 'Open Command Palette' },
  { key: 'N', action: 'Create new task' },
  { key: '/', action: 'Focus task search' },
  { key: 'Esc', action: 'Close active modal or dialog' },
];

export function SettingsView() {
  const { logout } = useAuth();
  const {
    profile,
    userEmail,
    theme,
    setThemePreference,
    calendarProviders,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const [displayName, setDisplayName] = useState('');
  const [timezone, setTimezone] = useState('America/Los_Angeles');
  const [workdayStart, setWorkdayStart] = useState('09:00');
  const [workdayEnd, setWorkdayEnd] = useState('18:00');
  const [aiBriefingEnabled, setAiBriefingEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName || '');
      setTimezone(profile.timezone || 'America/Los_Angeles');
      setWorkdayStart(profile.workdayStart || '09:00');
      setWorkdayEnd(profile.workdayEnd || '18:00');
      setAiBriefingEnabled(profile.aiBriefingEnabled);
      setNotificationsEnabled(profile.notificationsEnabled);
    }
  }, [profile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await lifeosApi.updateProfile({
        displayName: displayName.trim() || 'User',
        timezone,
        workdayStart,
        workdayEnd,
        aiBriefingEnabled,
        notificationsEnabled,
      });
      await refreshWorkspace(true);
      showToast('Settings saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full h-9 px-3 rounded-lg text-[13px] bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50';

  return (
    <div className="animate-view-in max-w-[820px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-8">
      <header>
        <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
          Settings
        </h1>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
          Configure your profile, theme, AI preferences, calendar providers, and shortcuts.
        </p>
      </header>

      {/* Profile, Notifications, AI Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] overflow-hidden"
      >
        <div className="p-5 sm:p-6 space-y-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
            Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1.5">
                Timezone
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1.5">
                Workday Start
              </label>
              <input
                type="time"
                value={workdayStart}
                onChange={(e) => setWorkdayStart(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-600 dark:text-[#8B92A0] mb-1.5">
                Workday End
              </label>
              <input
                type="time"
                value={workdayEnd}
                onChange={(e) => setWorkdayEnd(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 border-t border-zinc-200/60 dark:border-white/[0.05] space-y-4">
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
            Notifications &amp; AI Preferences
          </h2>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
                Daily AI Briefing
              </div>
              <div className="text-xs text-zinc-500 dark:text-[#8B92A0] mt-0.5">
                Summarize priorities and deadlines at the top of your dashboard.
              </div>
            </div>
            <input
              type="checkbox"
              checked={aiBriefingEnabled}
              onChange={(e) => setAiBriefingEnabled(e.target.checked)}
              className="w-4 h-4 accent-blue-600 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="text-[13.5px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
                In-app action notifications
              </div>
              <div className="text-xs text-zinc-500 dark:text-[#8B92A0] mt-0.5">
                Show success and status messages after workspace actions. Errors remain visible.
              </div>
            </div>
            <input
              type="checkbox"
              checked={notificationsEnabled}
              onChange={(e) => setNotificationsEnabled(e.target.checked)}
              className="w-4 h-4 accent-blue-600 cursor-pointer"
            />
          </label>
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-zinc-200/60 dark:border-white/[0.05] flex justify-end">
          <Button type="submit" variant="primary" size="sm" disabled={saving}>
            {saving ? 'Saving...' : 'Save preferences'}
          </Button>
        </div>
      </form>

      {/* Appearance */}
      <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-3.5">
        <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
          Appearance
        </h2>
        <div className="grid grid-cols-3 gap-2.5 max-w-md">
          {(
            [
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'system', label: 'System', icon: Monitor },
            ] as Array<{
              id: ThemePreference;
              label: string;
              icon: React.ComponentType<{ className?: string }>;
            }>
          ).map((item) => {
            const Icon = item.icon;
            const active = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => void setThemePreference(item.id)}
                className={`h-10 px-3 rounded-lg border text-[13px] font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-blue-500/60 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                    : 'border-zinc-200 dark:border-white/[0.07] text-zinc-600 dark:text-[#8B92A0] hover:bg-zinc-100/70 dark:hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Calendar Integrations */}
      <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-3.5">
        <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
          Calendar Integrations
        </h2>
        <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
          {calendarProviders.map((prov) => (
            <div
              key={prov.provider}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="text-[13.5px] font-medium capitalize text-zinc-900 dark:text-[#ECEEF2]">
                  {prov.provider} Calendar
                </div>
                <div className="text-xs text-zinc-500 dark:text-[#8B92A0] mt-0.5">
                  {prov.setupNote || `Capabilities: ${prov.capabilities.join(', ')}`}
                </div>
              </div>
              <span
                className={`font-mono text-xs shrink-0 ${
                  prov.connected
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-zinc-400 dark:text-[#5F6675]'
                }`}
              >
                {prov.connected ? 'Active' : 'Adapter Ready'}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-3.5">
        <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
          Keyboard Shortcuts
        </h2>
        <div className="divide-y divide-zinc-200/60 dark:divide-white/[0.05]">
          {SHORTCUTS.map((s) => (
            <div
              key={s.key}
              className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between text-[13px]"
            >
              <span className="text-zinc-700 dark:text-zinc-300">{s.action}</span>
              <kbd className="font-mono text-[11px] px-2 py-0.5 rounded bg-zinc-100 dark:bg-white/[0.05] border border-zinc-200/80 dark:border-white/[0.08] text-zinc-500 dark:text-[#8B92A0]">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Account */}
      <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
            Account
          </h2>
          <p className="text-xs text-zinc-500 dark:text-[#8B92A0] mt-0.5">
            Signed in as <span className="font-mono">{userEmail}</span>
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void logout()}>
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </Button>
      </section>
    </div>
  );
}
