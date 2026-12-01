export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type ThemePreference = 'dark' | 'light' | 'system';

export type NavSection =
  | 'dashboard'
  | 'tasks'
  | 'projects'
  | 'goals'
  | 'calendar'
  | 'analytics'
  | 'assistant'
  | 'settings';

export interface UserProfile {
  id: number;
  userId: number;
  displayName: string;
  avatarUrl: string | null;
  timezone: string;
  theme: ThemePreference;
  workdayStart: string;
  workdayEnd: string;
  aiModel: string;
  aiBriefingEnabled: boolean;
  notificationsEnabled: boolean;
  updatedAt: string;
}

export interface TagItem {
  id: number;
  name: string;
  color: string;
}

export interface TaskItem {
  id: number;
  userId: number;
  projectId: number | null;
  goalId: number | null;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  scheduledStart: string | null;
  estimatedMinutes: number;
  actualMinutes: number | null;
  notes: string;
  position: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  tags: TagItem[];
}

export interface ProjectItem {
  id: number;
  userId: number;
  name: string;
  description: string;
  icon: string;
  color: string;
  status: string;
  deadline: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  progress: number;
}

export interface GoalMilestoneItem {
  id: number;
  goalId: number;
  userId: number;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface GoalItem {
  id: number;
  userId: number;
  title: string;
  description: string;
  category: string;
  targetDate: string | null;
  progress: number;
  projectId: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
  milestones: GoalMilestoneItem[];
  linkedTaskCount: number;
  completedTaskCount: number;
}

export interface CalendarEventItem {
  id: number;
  userId: number;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  allDay: boolean;
  location: string;
  provider: string;
  externalId: string | null;
  color: string;
  createdAt: string;
}

export interface ActivityItem {
  id: number;
  userId: number;
  entityType: string;
  entityId: number | null;
  action: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface CalendarProviderStatus {
  provider: 'local' | 'google';
  connected: boolean;
  accountEmail?: string;
  capabilities: string[];
  setupNote?: string;
}

export interface AnalyticsSummary {
  overview: {
    totalTasks: number;
    completedTotal: number;
    completedThisWeek: number;
    completedThisMonth: number;
    overdueCount: number;
    completionRate: number;
    focusedMinutesWeek: number;
    estimatedTotalCompleted: number;
    actualTotalCompleted: number;
  };
  dailyCompletions: Array<{
    date: string;
    label: string;
    count: number;
    minutes: number;
  }>;
  byProject: Array<{
    id: number;
    name: string;
    color: string;
    total: number;
    completed: number;
    progress: number;
    estimatedMinutes: number;
  }>;
  byPriority: Array<{
    priority: TaskPriority;
    total: number;
    completed: number;
  }>;
  goalsSummary: Array<{
    id: number;
    title: string;
    category: string;
    progress: number;
  }>;
}

export interface NextActionRecommendation {
  recommendedTaskId: number | null;
  title: string;
  metaSummary: string;
  reason: string;
  suggestedDurationMinutes: number;
  runnerUpIds: number[];
}

export interface ParsedNaturalLanguagePlan {
  summary: string;
  requiresConfirmation: boolean;
  ambiguityNote: string;
  actions: Array<{
    actionType: 'CREATE_TASK' | 'CREATE_PROJECT' | 'CREATE_EVENT';
    title: string;
    description: string;
    priority: TaskPriority;
    dueDate: string | null;
    startTime: string | null;
    endTime: string | null;
    estimatedMinutes: number;
    projectId: number | null;
    projectName: string | null;
    tagNames: string[];
  }>;
}

export interface ChatTurnMessage {
  role: 'user' | 'assistant';
  content: string;
  executedActions?: Array<{
    tool: string;
    summary: string;
    mutated: boolean;
  }>;
}

export interface BootstrapResponse {
  user: {
    id: number;
    email: string;
    uid: string;
  };
  profile: UserProfile;
  tasks: TaskItem[];
  projects: ProjectItem[];
  goals: GoalItem[];
  tags: TagItem[];
  events: CalendarEventItem[];
  activity: ActivityItem[];
  analytics: AnalyticsSummary;
  calendarProviders: CalendarProviderStatus[];
}
