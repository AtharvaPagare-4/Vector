import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Edit3,
  Folder,
  Plus,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { lifeosApi } from '../../lib/api';
import {
  formatDuration,
  formatRelativeDue,
  formatShortDate,
} from '../../lib/date';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { ProjectItem, TaskItem } from '../../types/lifeos';

interface ProjectsViewProps {
  onOpenNewProject: () => void;
  onEditProject: (project: ProjectItem) => void;
  onOpenNewTaskForProject: (projectId: number) => void;
  onEditTask: (task: TaskItem) => void;
}

export function ProjectsView({
  onOpenNewProject,
  onEditProject,
  onOpenNewTaskForProject,
  onEditTask,
}: ProjectsViewProps) {
  const {
    projects,
    tasks,
    activity,
    selectedProjectId,
    setSelectedProjectId,
    toggleTaskComplete,
    refreshWorkspace,
  } = useWorkspace();
  const { showToast } = useToast();

  const [confirmDelete, setConfirmDelete] = useState<ProjectItem | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [notesDirty, setNotesDirty] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  const selectedProject = useMemo(
    () => projects.find((p) => p.id === selectedProjectId) ?? null,
    [projects, selectedProjectId]
  );

  useEffect(() => {
    setNotesDraft(selectedProject?.notes || '');
    setNotesDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProject?.id]);

  useEffect(() => {
    if (!notesDirty && selectedProject) {
      setNotesDraft(selectedProject.notes || '');
    }
  }, [notesDirty, selectedProject]);

  const projectTasks = useMemo(
    () =>
      selectedProject
        ? tasks.filter((t) => t.projectId === selectedProject.id)
        : [],
    [tasks, selectedProject]
  );

  const projectActivity = useMemo(
    () =>
      selectedProject
        ? activity.filter(
            (a) =>
              (a.entityType === 'project' && a.entityId === selectedProject.id) ||
              (a.metadata && Number(a.metadata.projectId) === selectedProject.id)
          )
        : [],
    [activity, selectedProject]
  );

  const handleSaveNotes = async () => {
    if (!selectedProject) return;
    setSavingNotes(true);
    try {
      await lifeosApi.updateProject(selectedProject.id, { notes: notesDraft });
      setNotesDirty(false);
      await refreshWorkspace(true);
      showToast('Project notes saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save notes', 'error');
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!confirmDelete) return;
    try {
      await lifeosApi.deleteProject(confirmDelete.id);
      if (selectedProjectId === confirmDelete.id) {
        setSelectedProjectId(null);
      }
      setConfirmDelete(null);
      await refreshWorkspace(true);
      showToast('Project deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete project', 'error');
    }
  };

  if (selectedProject) {
    return (
      <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setSelectedProjectId(null)}
              className="text-xs text-zinc-500 dark:text-[#8B92A0] hover:text-zinc-900 dark:hover:text-[#ECEEF2] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All projects
            </button>
            <div className="flex items-center gap-2.5">
              <Folder
                className="w-5 h-5 shrink-0"
                style={{ color: selectedProject.color }}
              />
              <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
                {selectedProject.name}
              </h1>
            </div>
            {selectedProject.description && (
              <p className="text-[13.5px] text-zinc-500 dark:text-[#8B92A0] max-w-2xl">
                {selectedProject.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onEditProject(selectedProject)}
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit
            </Button>
            <Button
              size="sm"
              variant="primary"
              onClick={() => onOpenNewTaskForProject(selectedProject.id)}
            >
              <Plus className="w-3.5 h-3.5" />
              Add task
            </Button>
          </div>
        </div>

        {/* Clean Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 p-5 rounded-xl bg-white/80 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05]">
          <div>
            <div className="text-2xl font-semibold tabular-nums">
              {selectedProject.progress}%
            </div>
            <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Progress
            </div>
          </div>
          <div>
            <div className="text-2xl font-semibold tabular-nums">
              {selectedProject.completedTasks}/{selectedProject.totalTasks}
            </div>
            <div className="mt-0.5 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Tasks completed
            </div>
          </div>
          <div>
            <div className="text-sm font-mono font-medium tabular-nums pt-1">
              {formatShortDate(selectedProject.deadline)}
            </div>
            <div className="mt-1 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Deadline
            </div>
          </div>
          <div>
            <div className="text-sm font-mono font-medium pt-1">
              {selectedProject.status}
            </div>
            <div className="mt-1 text-xs text-zinc-500 dark:text-[#8B92A0]">
              Status
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Tasks */}
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-[13px] font-semibold text-zinc-900 dark:text-[#ECEEF2]">
              Tasks
            </h2>
            {projectTasks.length === 0 ? (
              <div className="rounded-xl bg-zinc-100/60 dark:bg-[#12151C] p-8 text-center space-y-3">
                <p className="text-sm text-zinc-500 dark:text-[#8B92A0]">
                  No tasks in this project yet.
                </p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onOpenNewTaskForProject(selectedProject.id)}
                >
                  Add first task
                </Button>
              </div>
            ) : (
              <div className="space-y-0.5">
                {projectTasks.map((task) => (
                  <div
                    key={task.id}
                    className="px-3 py-2.5 -mx-3 rounded-xl flex items-center justify-between gap-3 hover:bg-zinc-100/80 dark:hover:bg-[#151821] transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTaskComplete(task)}
                        aria-label={`Toggle ${task.title}`}
                        className={`w-[17px] h-[17px] rounded-[5px] border flex items-center justify-center shrink-0 cursor-pointer ${
                          task.status === 'DONE'
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'border-zinc-300 dark:border-white/20'
                        }`}
                      >
                        {task.status === 'DONE' && <Check className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditTask(task)}
                        className={`text-left text-[13.5px] font-medium truncate cursor-pointer ${
                          task.status === 'DONE'
                            ? 'line-through text-zinc-400'
                            : 'text-zinc-900 dark:text-[#ECEEF2] hover:text-blue-500'
                        }`}
                      >
                        {task.title}
                      </button>
                    </div>
                    <span className="font-mono text-[11.5px] text-zinc-400 dark:text-[#8B92A0] shrink-0 tabular-nums">
                      {formatRelativeDue(task.dueDate)} ·{' '}
                      {formatDuration(task.estimatedMinutes)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes + Activity */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[13px] font-semibold">Notes</h2>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={handleSaveNotes}
                  disabled={savingNotes}
                >
                  {savingNotes ? 'Saving...' : 'Save notes'}
                </Button>
              </div>
              <textarea
                rows={5}
                value={notesDraft}
                onChange={(e) => {
                  setNotesDraft(e.target.value);
                  setNotesDirty(true);
                }}
                placeholder="Write project specs, key links, or next steps..."
                className="w-full p-3.5 rounded-xl text-[13.5px] bg-white dark:bg-[#12151C] border border-zinc-200/70 dark:border-white/[0.06] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="space-y-2.5">
              <h2 className="text-[13px] font-semibold">Activity</h2>
              <div className="space-y-1">
                {projectActivity.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-[#6B7280]">
                    No recent activity recorded.
                  </p>
                ) : (
                  projectActivity.slice(0, 8).map((item) => (
                    <div
                      key={item.id}
                      className="py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-zinc-600 dark:text-zinc-300 truncate">
                        {item.summary}
                      </span>
                      <span className="font-mono text-zinc-400 dark:text-[#5B6270] shrink-0 tabular-nums">
                        {new Date(item.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-view-in max-w-[1120px] mx-auto px-5 sm:px-10 py-8 sm:py-10 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
            Projects
          </h1>
          <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
            Progress updates automatically from completed tasks.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={onOpenNewProject}>
          <Plus className="w-3.5 h-3.5" />
          New project
        </Button>
      </header>

      {projects.length === 0 ? (
        <div className="rounded-xl bg-zinc-100/60 dark:bg-[#12151C] p-12 text-center space-y-3">
          <p className="text-[14px] font-medium text-zinc-900 dark:text-[#ECEEF2]">
            No projects yet
          </p>
          <p className="text-xs text-zinc-500 dark:text-[#8B92A0]">
            Create a project to group related tasks, notes, and deadlines.
          </p>
          <Button size="sm" variant="primary" onClick={onOpenNewProject}>
            Create project
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => (
            <div
              key={project.id}
              className="group rounded-xl bg-white/80 dark:bg-[#12151C] hover:bg-white dark:hover:bg-[#161A23] border border-zinc-200/60 dark:border-white/[0.05] hover:border-zinc-300 dark:hover:border-white/[0.09] p-5 flex flex-col justify-between gap-5 transition-all duration-150"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedProjectId(project.id)}
                    className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                  >
                    <Folder
                      className="w-4 h-4 shrink-0"
                      style={{ color: project.color }}
                    />
                    <span className="text-[15px] font-semibold text-zinc-900 dark:text-[#ECEEF2] hover:text-blue-500 truncate">
                      {project.name}
                    </span>
                  </button>

                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0">
                    <button
                      type="button"
                      onClick={() => onEditProject(project)}
                      aria-label={`Edit ${project.name}`}
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(project)}
                      aria-label={`Delete ${project.name}`}
                      className="p-1 rounded text-zinc-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {project.description && (
                  <p className="mt-2 text-[12.5px] text-zinc-500 dark:text-[#8B92A0] line-clamp-2 leading-relaxed">
                    {project.description}
                  </p>
                )}
              </div>

              <div
                onClick={() => setSelectedProjectId(project.id)}
                className="space-y-2.5 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs tabular-nums">
                  <span className="text-zinc-500 dark:text-[#8B92A0]">
                    {project.completedTasks}/{project.totalTasks} tasks
                  </span>
                  <span className="font-mono font-medium text-zinc-900 dark:text-[#ECEEF2]">
                    {project.progress}%
                  </span>
                </div>

                <div className="h-1 w-full rounded-full bg-zinc-200/80 dark:bg-white/[0.07] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500 ease-out"
                    style={{
                      width: `${project.progress}%`,
                      backgroundColor: project.color,
                    }}
                  />
                </div>

                <div className="flex items-center justify-between text-[11px] text-zinc-400 dark:text-[#5B6270] font-mono tabular-nums pt-0.5">
                  <span>{project.status}</span>
                  <span>
                    {project.deadline
                      ? `Due ${formatShortDate(project.deadline)}`
                      : 'Ongoing'}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={handleDeleteProject}
        title="Delete project?"
        description={`Deleting "${confirmDelete?.name}" removes the project container. Tasks inside will remain unassigned.`}
        confirmLabel="Delete project"
      />
    </div>
  );
}
