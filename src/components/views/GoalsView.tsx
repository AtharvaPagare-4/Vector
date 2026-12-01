import { useMemo, useState } from 'react';
import { Check, Edit3, Plus, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import { formatShortDate } from '../../lib/date';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { GoalItem } from '../../types/lifeos';

interface GoalsViewProps {
  onOpenNewGoal: () => void;
  onEditGoal: (goal: GoalItem) => void;
}

export function GoalsView({ onOpenNewGoal, onEditGoal }: GoalsViewProps) {
  const { goals, projects, refreshWorkspace, openProjectDetail } = useWorkspace();
  const { showToast } = useToast();

  const [newMilestoneText, setNewMilestoneText] = useState<Record<number, string>>({});
  const [confirmDelete, setConfirmDelete] = useState<GoalItem | null>(null);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const handleToggleMilestone = async (milestoneId: number, completed: boolean) => {
    try {
      await lifeosApi.toggleMilestone(milestoneId, completed);
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update milestone', 'error');
    }
  };

  const handleAddMilestone = async (goalId: number) => {
    const title = (newMilestoneText[goalId] || '').trim();
    if (!title) return;
    try {
      await lifeosApi.addMilestone(goalId, title);
      setNewMilestoneText((prev) => ({ ...prev, [goalId]: '' }));
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add milestone', 'error');
    }
  };

  const handleDeleteMilestone = async (milestoneId: number) => {
    try {
      await lifeosApi.deleteMilestone(milestoneId);
      await refreshWorkspace(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to remove milestone', 'error');
    }
  };

  const handleDeleteGoal = async () => {
    if (!confirmDelete) return;
    try {
      await lifeosApi.deleteGoal(confirmDelete.id);
      setConfirmDelete(null);
      await refreshWorkspace(true);
      showToast('Goal deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete goal', 'error');
    }
  };

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
            Goals
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
            Track long-term outcomes with milestones and linked projects.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={onOpenNewGoal}>
          <Plus className="w-3.5 h-3.5" />
          New goal
        </Button>
      </header>

      {goals.length === 0 ? (
        <div className="rounded-xl bg-zinc-100/60 dark:bg-[#12151C] p-12 text-center space-y-3">
          <p className="text-[14px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
            No goals defined yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Add a quarterly skill or project milestone target.
          </p>
          <Button size="sm" variant="primary" onClick={onOpenNewGoal}>
            Create first goal
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {goals.map((goal) => {
            const linkedProject = goal.projectId
              ? projectMap.get(goal.projectId)
              : undefined;
            return (
              <div
                key={goal.id}
                className="group rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-zinc-500 dark:text-[#8B92A0]">
                      {goal.category} · Target {formatShortDate(goal.targetDate)}
                      {linkedProject ? (
                        <>
                          {' '}
                          ·{' '}
                          <button
                            type="button"
                            onClick={() => openProjectDetail(linkedProject.id)}
                            className="text-blue-500 hover:underline cursor-pointer"
                          >
                            {linkedProject.name}
                          </button>
                        </>
                      ) : null}
                    </div>
                    <h2 className="mt-1 text-[16px] font-semibold tracking-tight text-zinc-900 dark:text-[#ECEEF2]">
                      {goal.title}
                    </h2>
                    {goal.description && (
                      <p className="mt-1 text-[12.5px] text-zinc-500 dark:text-[#8B92A0] leading-relaxed">
                        {goal.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditGoal(goal)}
                      aria-label={`Edit ${goal.title}`}
                      className="p-1.5 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(goal)}
                      aria-label={`Delete ${goal.title}`}
                      className="p-1.5 rounded text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-zinc-500 dark:text-[#8B92A0]">
                      {goal.milestones.filter((m) => m.completed).length}/
                      {goal.milestones.length} milestones
                      {goal.linkedTaskCount > 0
                        ? ` · ${goal.completedTaskCount}/${goal.linkedTaskCount} linked tasks`
                        : ''}
                    </span>
                    <span className="font-mono font-medium text-zinc-900 dark:text-[#ECEEF2]">
                      {goal.progress}%
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-500 ease-out"
                      style={{ width: `${goal.progress}%` }}
                    />
                  </div>
                </div>

                {/* Milestones */}
                <div className="pt-2 space-y-2">
                  {goal.milestones.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 group/ms text-[13px]"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleMilestone(m.id, !m.completed)}
                        className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <span
                          className={`w-[16px] h-[16px] rounded-[4px] border flex items-center justify-center shrink-0 transition-colors ${
                            m.completed
                              ? 'bg-blue-600 border-blue-600 text-white'
                              : 'border-zinc-300 dark:border-white/20'
                          }`}
                        >
                          {m.completed && <Check className="w-3 h-3" />}
                        </span>
                        <span
                          className={`truncate ${
                            m.completed
                              ? 'line-through text-zinc-400 dark:text-[#5B6270]'
                              : 'text-zinc-800 dark:text-zinc-200'
                          }`}
                        >
                          {m.title}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(m.id)}
                        aria-label={`Remove milestone ${m.title}`}
                        className="opacity-0 group-hover/ms:opacity-100 p-1 text-zinc-400 hover:text-rose-500 transition-opacity cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}

                  <div className="flex items-center gap-2 pt-2">
                    <input
                      type="text"
                      value={newMilestoneText[goal.id] || ''}
                      onChange={(e) =>
                        setNewMilestoneText((prev) => ({
                          ...prev,
                          [goal.id]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleAddMilestone(goal.id);
                        }
                      }}
                      placeholder="Add milestone..."
                      className="flex-1 h-8 px-3 rounded-lg text-xs bg-zinc-100/70 dark:bg-white/[0.04] border border-transparent focus:border-blue-500/40 focus:outline-none"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleAddMilestone(goal.id)}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDeleteGoal}
        title="Delete goal?"
        description={`Are you sure you want to delete "${confirmDelete?.title}" and its milestones?`}
        confirmLabel="Delete goal"
      />
    </div>
  );
}
