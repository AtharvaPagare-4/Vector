import { useWorkspace } from '../../context/WorkspaceContext';
import { formatDuration } from '../../lib/date';

export function AnalyticsView() {
  const { analytics } = useWorkspace();

  if (!analytics) {
    return (
      <div className="max-w-[1120px] mx-auto px-5 sm:px-10 py-10 text-sm text-zinc-500 dark:text-[#8B92A0]">
        Loading analytics...
      </div>
    );
  }

  const { overview, dailyCompletions, byProject, goalsSummary } = analytics;
  const maxDaily = Math.max(1, ...dailyCompletions.map((d) => d.count));

  const estVsActMax = Math.max(
    1,
    overview.estimatedTotalCompleted,
    overview.actualTotalCompleted
  );

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-9">
      <header>
        <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
          Analytics
        </h1>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
          Execution velocity, time calibration, and project momentum.
        </p>
      </header>

      {/* Open KPI summary */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-6 pb-7 border-b border-zinc-200/70 dark:border-white/[0.06]">
        <div>
          <div className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Weekly / Monthly Completed
          </div>
          <div className="mt-1.5 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
            {overview.completedThisWeek}
            <span className="text-zinc-400 dark:text-[#5F6675] font-normal mx-1">/</span>
            {overview.completedThisMonth}
          </div>
        </div>

        <div>
          <div className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Completion Rate
          </div>
          <div className="mt-1.5 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
            {overview.completionRate}%
          </div>
        </div>

        <div>
          <div className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Focused Work (7d)
          </div>
          <div className="mt-1.5 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums text-zinc-900 dark:text-[#ECEEF2]">
            {formatDuration(overview.focusedMinutesWeek)}
          </div>
        </div>

        <div>
          <div className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Overdue Tasks
          </div>
          <div
            className={`mt-1.5 text-2xl sm:text-[26px] font-semibold tracking-tight tabular-nums ${
              overview.overdueCount > 0
                ? 'text-rose-500 dark:text-rose-400'
                : 'text-zinc-900 dark:text-[#ECEEF2]'
            }`}
          >
            {overview.overdueCount}
          </div>
        </div>
      </section>

      {/* 14-day Daily Completions Chart */}
      <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
              Tasks Completed per Day
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Rolling 14-day completion cadence
            </p>
          </div>
          <span className="font-mono text-xs text-zinc-500 dark:text-[#8B92A0] tabular-nums">
            {overview.completedTotal} total
          </span>
        </div>

        <div className="pt-1">
          <div className="grid grid-cols-14 gap-1.5 sm:gap-2.5 items-end h-40">
            {dailyCompletions.map((day) => {
              const heightPct = Math.max(8, Math.round((day.count / maxDaily) * 100));
              return (
                <div
                  key={day.date}
                  className="h-full flex flex-col items-center justify-end gap-1.5 group"
                  title={`${day.label}: ${day.count} task(s), ${day.minutes}m`}
                >
                  <span className="font-mono text-[10px] text-zinc-400 dark:text-[#8B92A0] opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {day.count}
                  </span>
                  <div
                    className={`w-full rounded-[3px] transition-all duration-200 ${
                      day.count > 0
                        ? 'bg-blue-600/90 dark:bg-blue-500/85 group-hover:bg-blue-500 dark:group-hover:bg-blue-400'
                        : 'bg-zinc-200/70 dark:bg-white/[0.06]'
                    }`}
                    style={{ height: day.count > 0 ? `${heightPct}%` : '4px' }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-zinc-400 dark:text-[#5F6675] tabular-nums">
            <span>{dailyCompletions[0]?.label}</span>
            <span>{dailyCompletions[Math.floor(dailyCompletions.length / 2)]?.label}</span>
            <span>{dailyCompletions[dailyCompletions.length - 1]?.label}</span>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Estimated vs Actual Time + Goals */}
        <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
              Estimated vs Actual Time
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Completed tasks duration calibration
            </p>
          </div>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-zinc-600 dark:text-zinc-300">Estimated</span>
                <span className="font-mono text-zinc-700 dark:text-[#ECEEF2]">
                  {formatDuration(overview.estimatedTotalCompleted)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-zinc-400 dark:bg-zinc-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (overview.estimatedTotalCompleted / estVsActMax) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-zinc-600 dark:text-zinc-300">Actual</span>
                <span className="font-mono text-zinc-700 dark:text-[#ECEEF2]">
                  {formatDuration(overview.actualTotalCompleted)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-blue-500 transition-all duration-300"
                  style={{
                    width: `${Math.round(
                      (overview.actualTotalCompleted / estVsActMax) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-3">
            <h3 className="text-xs font-medium text-zinc-500 dark:text-[#8B92A0]">
              Goal Progress
            </h3>
            {goalsSummary.length === 0 ? (
              <p className="text-xs text-zinc-400 dark:text-[#5F6675]">
                No active goals tracked.
              </p>
            ) : (
              goalsSummary.map((g) => (
                <div key={g.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-800 dark:text-[#ECEEF2] truncate pr-3">
                      {g.title}
                    </span>
                    <span className="font-mono text-zinc-500 dark:text-[#8B92A0] shrink-0">
                      {g.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-emerald-500/85 transition-all duration-300"
                      style={{ width: `${g.progress}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Productivity by Project */}
        <section className="rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="text-[15px] font-semibold tracking-[-0.015em] text-zinc-900 dark:text-[#ECEEF2]">
              Productivity by Project
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Task completion ratio across active initiatives
            </p>
          </div>

          {byProject.length === 0 ? (
            <p className="text-xs text-zinc-400 dark:text-[#5F6675] py-6">
              No projects available.
            </p>
          ) : (
            <div className="space-y-4">
              {byProject.map((p) => (
                <div key={p.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="flex items-center gap-2 font-medium text-zinc-800 dark:text-[#ECEEF2]">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: p.color }}
                      />
                      {p.name}
                    </span>
                    <span className="font-mono text-zinc-500 dark:text-[#8B92A0]">
                      {p.completed}/{p.total} · {p.progress}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-200/70 dark:bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${p.progress}%`,
                        backgroundColor: p.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
