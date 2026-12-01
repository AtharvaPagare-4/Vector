import { useEffect, useState } from 'react';
import { AlertCircle, Compass, Play, RefreshCw, X } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { lifeosApi } from '../../lib/api';
import { useWorkspace } from '../../context/WorkspaceContext';
import type { NextActionRecommendation } from '../../types/lifeos';

interface WhatNowModalProps {
  open: boolean;
  onClose: () => void;
}

export function WhatNowModal({ open, onClose }: WhatNowModalProps) {
  const { startFocusTask } = useWorkspace();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recommendation, setRecommendation] =
    useState<NextActionRecommendation | null>(null);

  const fetchRecommendation = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await lifeosApi.recommendNow();
      setRecommendation(res.recommendation);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not determine your next best action.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void fetchRecommendation();
    }
  }, [open]);

  const handleStart = async () => {
    if (recommendation?.recommendedTaskId) {
      await startFocusTask(recommendation.recommendedTaskId);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      hideHeader
      title="What should I do now?"
      maxWidthClass="max-w-lg"
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.08em] uppercase text-blue-500 dark:text-blue-400">
            <Compass className="w-3.5 h-3.5" />
            <span>What should I do now?</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recommendation"
            className="p-1.5 -mr-1.5 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loading && (
          <div className="py-4 space-y-3">
            <div className="h-6 w-3/4 bg-zinc-200 dark:bg-white/[0.07] rounded animate-pulse" />
            <div className="h-4 w-1/2 bg-zinc-200 dark:bg-white/[0.05] rounded animate-pulse" />
            <div className="h-14 w-full bg-zinc-100 dark:bg-white/[0.04] rounded-lg animate-pulse mt-4" />
          </div>
        )}

        {!loading && error && (
          <div className="p-4 rounded-lg bg-rose-500/10 text-sm text-rose-600 dark:text-rose-300 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <Button size="sm" variant="secondary" onClick={fetchRecommendation}>
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </div>
        )}

        {!loading && !error && recommendation && (
          <div className="space-y-5">
            <div>
              <h3 className="text-[22px] font-semibold tracking-[-0.02em] text-zinc-900 dark:text-[#ECEEF2] leading-snug">
                {recommendation.title}
              </h3>
              <p className="mt-1.5 text-[13px] text-zinc-500 dark:text-[#8B92A0] tabular-nums">
                {recommendation.metaSummary}
              </p>
            </div>

            <p className="text-[14px] text-zinc-600 dark:text-zinc-300 leading-relaxed pl-3.5 border-l-2 border-blue-500/40">
              {recommendation.reason}
            </p>

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={fetchRecommendation}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Re-evaluate
              </Button>

              <div className="flex items-center gap-2">
                <Button type="button" variant="ghost" size="md" onClick={onClose}>
                  Later
                </Button>
                {recommendation.recommendedTaskId && (
                  <Button type="button" variant="primary" size="md" onClick={handleStart}>
                    <Play className="w-3.5 h-3.5" />
                    Start task
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
