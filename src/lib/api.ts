import { getCurrentUser } from './firebase';
import type {
  AnalyticsSummary,
  BootstrapResponse,
  CalendarEventItem,
  ChatTurnMessage,
  GoalItem,
  NextActionRecommendation,
  ParsedNaturalLanguagePlan,
  ProjectItem,
  TaskItem,
  TaskPriority,
  TaskStatus,
  UserProfile,
} from '../types/lifeos';

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Authentication required');
  }
  const token = await user.getIdToken();

  const res = await fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const lifeosApi = {
  bootstrap: () => apiRequest<BootstrapResponse>('/api/bootstrap'),

  updateProfile: (payload: Partial<UserProfile>) =>
    apiRequest<{ profile: UserProfile }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createTask: (payload: {
    title: string;
    description?: string;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueDate?: string | null;
    scheduledStart?: string | null;
    estimatedMinutes?: number;
    projectId?: number | null;
    goalId?: number | null;
    notes?: string;
    tagNames?: string[];
  }) =>
    apiRequest<{ task: TaskItem }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateTask: (
    id: number,
    payload: Partial<{
      title: string;
      description: string;
      status: TaskStatus;
      priority: TaskPriority;
      dueDate: string | null;
      scheduledStart: string | null;
      estimatedMinutes: number;
      actualMinutes: number | null;
      projectId: number | null;
      goalId: number | null;
      notes: string;
      position: number;
      tagNames: string[];
    }>
  ) =>
    apiRequest<{ task: TaskItem }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  recordFocusSession: (
    id: number,
    payload: { minutes: number; startedAt: string; endedAt: string; markDone: boolean }
  ) =>
    apiRequest<{ task: TaskItem }>(`/api/tasks/${id}/focus-sessions`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteTask: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/tasks/${id}`, { method: 'DELETE' }),

  bulkTasks: (
    taskIds: number[],
    action: 'COMPLETE' | 'REOPEN' | 'DELETE' | 'SET_PRIORITY',
    priority?: TaskPriority
  ) =>
    apiRequest<{ updated: number }>('/api/tasks/bulk', {
      method: 'POST',
      body: JSON.stringify({ taskIds, action, priority }),
    }),

  createProject: (payload: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    deadline?: string | null;
    notes?: string;
  }) =>
    apiRequest<{ project: ProjectItem }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (
    id: number,
    payload: Partial<{
      name: string;
      description: string;
      icon: string;
      color: string;
      status: string;
      deadline: string | null;
      notes: string;
    }>
  ) =>
    apiRequest<{ project: ProjectItem }>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/projects/${id}`, { method: 'DELETE' }),

  createGoal: (payload: {
    title: string;
    description?: string;
    category?: string;
    targetDate?: string | null;
    progress?: number;
    projectId?: number | null;
    milestones?: string[];
  }) =>
    apiRequest<{ goal: GoalItem }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateGoal: (
    id: number,
    payload: Partial<{
      title: string;
      description: string;
      category: string;
      targetDate: string | null;
      progress: number;
      projectId: number | null;
      status: string;
    }>
  ) =>
    apiRequest<{ goal: GoalItem }>(`/api/goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteGoal: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/goals/${id}`, { method: 'DELETE' }),

  addMilestone: (goalId: number, title: string) =>
    apiRequest<{ milestone: unknown }>(`/api/goals/${goalId}/milestones`, {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),

  toggleMilestone: (milestoneId: number, completed: boolean) =>
    apiRequest<{ milestone: unknown }>(`/api/milestones/${milestoneId}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed }),
    }),

  deleteMilestone: (milestoneId: number) =>
    apiRequest<{ deletedId: number }>(`/api/milestones/${milestoneId}`, {
      method: 'DELETE',
    }),

  createEvent: (payload: {
    title: string;
    description?: string;
    startTime: string;
    endTime: string;
    allDay?: boolean;
    location?: string;
    color?: string;
  }) =>
    apiRequest<{ event: CalendarEventItem }>('/api/calendar', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEvent: (
    id: number,
    payload: Partial<{
      title: string;
      description: string;
      startTime: string;
      endTime: string;
      allDay: boolean;
      location: string;
      color: string;
    }>
  ) =>
    apiRequest<{ event: CalendarEventItem }>(`/api/calendar/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: number) =>
    apiRequest<{ deletedId: number }>(`/api/calendar/${id}`, { method: 'DELETE' }),

  getAnalytics: () => apiRequest<{ analytics: AnalyticsSummary }>('/api/analytics'),

  getAiBriefing: () =>
    apiRequest<{ summary: string }>('/api/ai/briefing', {
      method: 'POST',
    }),

  recommendNow: () =>
    apiRequest<{ recommendation: NextActionRecommendation }>('/api/ai/recommend-now', {
      method: 'POST',
    }),

  parseCommand: (input: string) =>
    apiRequest<{ plan: ParsedNaturalLanguagePlan }>('/api/ai/parse-command', {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),

  executePlan: (plan: ParsedNaturalLanguagePlan) =>
    apiRequest<{ executed: Array<{ type: string; id: number; title: string }> }>(
      '/api/ai/execute-plan',
      {
        method: 'POST',
        body: JSON.stringify({ plan }),
      }
    ),

  chatAi: (messages: Array<Pick<ChatTurnMessage, 'role' | 'content'>>) =>
    apiRequest<{
      reply: string;
      executedActions: Array<{ tool: string; summary: string; mutated: boolean }>;
      didMutate: boolean;
    }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
};
