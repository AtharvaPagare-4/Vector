import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { lifeosApi } from '../../lib/api';
import { toLocalDateTimeInputValue } from '../../lib/date';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import type { TaskItem, TaskPriority, TaskStatus } from '../../types/lifeos';

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  editingTask?: TaskItem | null;
  defaultProjectId?: number | null;
}

export function TaskModal({
  open,
  onClose,
  editingTask = null,
  defaultProjectId = null,
}: TaskModalProps) {
  const { projects, goals, refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('TODO');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [estimatedMinutes, setEstimatedMinutes] = useState('45');
  const [projectId, setProjectId] = useState<string>('');
  const [goalId, setGoalId] = useState<string>('');
  const [tagsInput, setTagsInput] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description || '');
      setStatus(editingTask.status);
      setPriority(editingTask.priority);
      setDueDate(toLocalDateTimeInputValue(editingTask.dueDate));
      setEstimatedMinutes(String(editingTask.estimatedMinutes || 30));
      setProjectId(editingTask.projectId ? String(editingTask.projectId) : '');
      setGoalId(editingTask.goalId ? String(editingTask.goalId) : '');
      setTagsInput(editingTask.tags.map((t) => t.name).join(', '));
      setNotes(editingTask.notes || '');
    } else {
      setTitle('');
      setDescription('');
      setStatus('TODO');
      setPriority('MEDIUM');
      setDueDate('');
      setEstimatedMinutes('30');
      setProjectId(defaultProjectId ? String(defaultProjectId) : '');
      setGoalId('');
      setTagsInput('');
      setNotes('');
    }
  }, [open, editingTask, defaultProjectId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        status,
        priority,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
        estimatedMinutes: Math.max(5, Number(estimatedMinutes) || 30),
        projectId: projectId ? Number(projectId) : null,
        goalId: goalId ? Number(goalId) : null,
        notes,
        tagNames: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      if (editingTask) {
        await lifeosApi.updateTask(editingTask.id, payload);
        showToast('Task updated', 'success');
      } else {
        await lifeosApi.createTask(payload);
        showToast('Task created', 'success');
      }
      await refreshWorkspace(true);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save task', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTask ? 'Edit task' : 'Create task'}
      subtitle="Press Esc to close"
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Title
          </label>
          <input
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Finish sponsorship proposal"
            className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Key deliverables or acceptance criteria"
            className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="TODO">To Do</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="DONE">Done</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Priority
            </label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Est. Duration (min)
            </label>
            <input
              type="number"
              min={5}
              max={600}
              step={5}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm font-mono tabular-nums bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Due Date & Time
            </label>
            <input
              type="datetime-local"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="">No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Connected Goal
            </label>
            <select
              value={goalId}
              onChange={(e) => setGoalId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="">No goal linked</option>
              {goals.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Deep Work, Outreach"
              className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Links, context, or scratchpad notes"
            className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : editingTask ? 'Save changes' : 'Create task'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
