import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { lifeosApi } from '../../lib/api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import type { ProjectItem } from '../../types/lifeos';

interface ProjectModalProps {
  open: boolean;
  onClose: () => void;
  editingProject?: ProjectItem | null;
}

const ACCENT_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#64748B',
];

export function ProjectModal({
  open,
  onClose,
  editingProject = null,
}: ProjectModalProps) {
  const { refreshWorkspace } = useWorkspace();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#3B82F6');
  const [status, setStatus] = useState('ACTIVE');
  const [deadline, setDeadline] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingProject) {
      setName(editingProject.name);
      setDescription(editingProject.description || '');
      setColor(editingProject.color || '#3B82F6');
      setStatus(editingProject.status || 'ACTIVE');
      setDeadline(
        editingProject.deadline
          ? new Date(editingProject.deadline).toISOString().slice(0, 10)
          : ''
      );
      setNotes(editingProject.notes || '');
    } else {
      setName('');
      setDescription('');
      setColor('#3B82F6');
      setStatus('ACTIVE');
      setDeadline('');
      setNotes('');
    }
  }, [open, editingProject]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        color,
        status,
        deadline: deadline ? new Date(`${deadline}T18:00:00`).toISOString() : null,
        notes,
      };
      if (editingProject) {
        await lifeosApi.updateProject(editingProject.id, payload);
        showToast('Project updated', 'success');
      } else {
        await lifeosApi.createProject(payload);
        showToast('Project created', 'success');
      }
      await refreshWorkspace(true);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save project', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingProject ? 'Edit project' : 'Create project'}
      maxWidthClass="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Project Name
          </label>
          <input
            type="text"
            autoFocus
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Yugaantar"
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
            placeholder="Scope, key outcomes, and stakeholders"
            className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50 resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Deadline
            </label>
            <input
              type="date"
              value={deadline}
              onChange={(e) => setDeadline(e.target.value)}
              className="w-full h-9 px-3 rounded-lg text-sm font-mono bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full h-9 px-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
            >
              <option value="ACTIVE">Active</option>
              <option value="PAUSED">Paused</option>
              <option value="COMPLETED">Completed</option>
              <option value="ARCHIVED">Archived</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
            Accent Color
          </label>
          <div className="flex items-center gap-2">
            {ACCENT_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                aria-label={`Select color ${hex}`}
                className={`w-7 h-7 rounded-md transition-transform cursor-pointer ${
                  color === hex
                    ? 'ring-2 ring-offset-2 ring-blue-500 dark:ring-offset-[#12151B] scale-105'
                    : 'opacity-75 hover:opacity-100'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Project Notes
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Architecture decisions, links, meeting notes"
            className="w-full p-2.5 rounded-lg text-sm bg-zinc-50 dark:bg-[#0C0E12] border border-zinc-200 dark:border-white/[0.08] text-zinc-900 dark:text-[#ECEEF2] focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500/50"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? 'Saving...' : editingProject ? 'Save project' : 'Create project'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
