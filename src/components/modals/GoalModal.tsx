import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { lifeosApi } from '../../lib/api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import type { GoalItem } from '../../types/lifeos';

interface GoalModalProps {
  open: boolean;
  onClose: () => void;
  editingGoal?: GoalItem | null;
}

export function GoalModal({ open, onClose, editingGoal = null }: GoalModalProps) {
  const { projects, refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Engineering');
  const [targetDate, setTargetDate] = useState('');
  const [projectId, setProjectId] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      setTitle(editingGoal.title);
      setDescription(editingGoal.description || '');
      setCategory(editingGoal.category || 'Engineering');
      setTargetDate(
        editingGoal.targetDate
          ? new Date(editingGoal.targetDate).toISOString().slice(0, 10)
          : ''
      );
      setProjectId(editingGoal.projectId ? String(editingGoal.projectId) : '');
      setMilestonesText('');
    } else {
      setTitle('');
      setDescription('');
      setCategory('Engineering');
      setTargetDate('');
      setProjectId('');
      setMilestonesText('');
    }
  }, [open, editingGoal]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (editingGoal) {
        await lifeosApi.updateGoal(editingGoal.id, {
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || 'Personal',
          targetDate: targetDate ? new Date(`${targetDate}T18:00:00`).toISOString() : null,
          projectId: projectId ? Number(projectId) : null,
        });
        showToast('Goal updated', 'success');
      } else {
        await lifeosApi.createGoal({
          title: title.trim(),
          description: description.trim(),
          category: category.trim() || 'Personal',
          targetDate: targetDate ? new Date(`${targetDate}T18:00:00`).toISOString() : null,
          projectId: projectId ? Number(projectId) : null,
          milestones: milestonesText
            .split('\n')
            .map((m) => m.trim())
            .filter(Boolean),
        });
        showToast('Goal created', 'success');
      }
      await refreshWorkspace(true);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save goal', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingGoal ? 'Edit goal' : 'Create goal'}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Goal Title
          </label>
          <input
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Become strong in C++"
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
            placeholder="What success looks like and why it matters"
            className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Category
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Engineering"
              className="w-full h-9 px-3 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Target Date
            </label>
            <input
              type="date"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Linked Project
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="">None</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!editingGoal && (
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Initial Milestones (one per line)
            </label>
            <textarea
              rows={3}
              value={milestonesText}
              onChange={(e) => setMilestonesText(e.target.value)}
              placeholder={"Master move semantics & RAII\nImplement lock-free queue\nSolve 25 systems problems"}
              className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : editingGoal ? 'Save goal' : 'Create goal'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
