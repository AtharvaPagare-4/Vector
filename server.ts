import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { type AuthRequest, requireAuth } from './src/middleware/auth.ts';
import { aiRateLimit } from './src/server/rateLimit.ts';
import {
  addGoalMilestone,
  bulkUpdateUserTasks,
  createUserGoal,
  createUserProject,
  createUserTask,
  deleteGoalMilestone,
  deleteUserGoal,
  deleteUserProject,
  deleteUserTask,
  getAnalyticsSummary,
  getUserProfile,
  listUserActivity,
  listUserGoals,
  listUserProjects,
  listUserTags,
  listUserTasks,
  type TaskPriority,
  type TaskStatus,
  toggleGoalMilestone,
  updateUserGoal,
  updateUserProfile,
  updateUserProject,
  updateUserTask,
} from './src/server/repositories/lifeos.ts';
import {
  googleCalendarProvider,
  localCalendarProvider,
} from './src/server/calendar/provider.ts';
import {
  aiProvider,
  formatGeminiError,
  type ParsedNaturalLanguagePlan,
} from './src/server/ai/provider.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'lifeos' });
});

// Helper to parse numeric route param safely
function parseId(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
}

// Bootstrap workspace data in one round-trip
app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.dbUser!.id;
    const [
      profile,
      tasks,
      projects,
      goals,
      tags,
      events,
      activity,
      analytics,
      localCalStatus,
      googleCalStatus,
    ] = await Promise.all([
      getUserProfile(userId),
      listUserTasks(userId),
      listUserProjects(userId),
      listUserGoals(userId),
      listUserTags(userId),
      localCalendarProvider.listEvents(userId),
      listUserActivity(userId, 30),
      getAnalyticsSummary(userId),
      localCalendarProvider.getStatus(),
      googleCalendarProvider.getStatus(),
    ]);

    res.json({
      user: {
        id: req.dbUser!.id,
        email: req.dbUser!.email,
        uid: req.dbUser!.uid,
      },
      profile,
      tasks,
      projects,
      goals,
      tags,
      events,
      activity,
      analytics,
      calendarProviders: [localCalStatus, googleCalStatus],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load workspace';
    res.status(500).json({ error: message });
  }
});

// Profile & Settings
app.get('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await getUserProfile(req.dbUser!.id);
    res.json({ profile, email: req.dbUser!.email });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load profile';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    const updates: Record<string, unknown> = {};
    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      updates.displayName = body.displayName.trim().slice(0, 80);
    }
    if (typeof body.timezone === 'string') updates.timezone = body.timezone.slice(0, 80);
    if (['dark', 'light', 'system'].includes(body.theme)) updates.theme = body.theme;
    if (typeof body.workdayStart === 'string') updates.workdayStart = body.workdayStart.slice(0, 10);
    if (typeof body.workdayEnd === 'string') updates.workdayEnd = body.workdayEnd.slice(0, 10);
    if (typeof body.aiBriefingEnabled === 'boolean') {
      updates.aiBriefingEnabled = body.aiBriefingEnabled;
    }
    if (typeof body.notificationsEnabled === 'boolean') {
      updates.notificationsEnabled = body.notificationsEnabled;
    }

    const profile = await updateUserProfile(req.dbUser!.id, updates);
    res.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    res.status(500).json({ error: message });
  }
});

// Tasks
app.get('/api/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await listUserTasks(req.dbUser!.id);
    res.json({ tasks: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch tasks';
    res.status(500).json({ error: message });
  }
});

app.post('/api/tasks', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (typeof body.title !== 'string' || !body.title.trim()) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const created = await createUserTask(req.dbUser!.id, {
      title: body.title,
      description: typeof body.description === 'string' ? body.description : '',
      status: (['TODO', 'IN_PROGRESS', 'DONE'].includes(body.status)
        ? body.status
        : 'TODO') as TaskStatus,
      priority: (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(body.priority)
        ? body.priority
        : 'MEDIUM') as TaskPriority,
      dueDate: body.dueDate ?? null,
      scheduledStart: body.scheduledStart ?? null,
      estimatedMinutes:
        typeof body.estimatedMinutes === 'number' ? body.estimatedMinutes : 30,
      projectId: typeof body.projectId === 'number' ? body.projectId : null,
      goalId: typeof body.goalId === 'number' ? body.goalId : null,
      notes: typeof body.notes === 'string' ? body.notes : '',
      tagNames: Array.isArray(body.tagNames) ? body.tagNames.map(String) : undefined,
    });
    res.status(201).json({ task: created });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create task';
    res.status(500).json({ error: message });
  }
});

app.post('/api/tasks/bulk', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (!Array.isArray(body.taskIds)) {
      res.status(400).json({ error: 'taskIds array is required.' });
      return;
    }
    const ids = body.taskIds.map(Number).filter((n: number) => Number.isInteger(n) && n > 0);
    const action = body.action;
    if (!['COMPLETE', 'REOPEN', 'DELETE', 'SET_PRIORITY'].includes(action)) {
      res.status(400).json({ error: 'Invalid bulk action.' });
      return;
    }
    const result = await bulkUpdateUserTasks(req.dbUser!.id, ids, action, body.priority);
    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Bulk action failed';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const taskId = parseId(req.params.id);
    if (!taskId) {
      res.status(400).json({ error: 'Invalid task ID.' });
      return;
    }
    const body = req.body ?? {};
    const updated = await updateUserTask(req.dbUser!.id, taskId, {
      title: typeof body.title === 'string' ? body.title : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      status: ['TODO', 'IN_PROGRESS', 'DONE'].includes(body.status)
        ? body.status
        : undefined,
      priority: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(body.priority)
        ? body.priority
        : undefined,
      dueDate: body.dueDate !== undefined ? body.dueDate : undefined,
      scheduledStart:
        body.scheduledStart !== undefined ? body.scheduledStart : undefined,
      estimatedMinutes:
        typeof body.estimatedMinutes === 'number' ? body.estimatedMinutes : undefined,
      actualMinutes:
        body.actualMinutes !== undefined ? body.actualMinutes : undefined,
      projectId: body.projectId !== undefined ? body.projectId : undefined,
      goalId: body.goalId !== undefined ? body.goalId : undefined,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
      position: typeof body.position === 'number' ? body.position : undefined,
      tagNames: Array.isArray(body.tagNames) ? body.tagNames.map(String) : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ task: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update task';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/tasks/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const taskId = parseId(req.params.id);
    if (!taskId) {
      res.status(400).json({ error: 'Invalid task ID.' });
      return;
    }
    const deleted = await deleteUserTask(req.dbUser!.id, taskId);
    if (!deleted) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    res.json({ deletedId: taskId });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete task';
    res.status(500).json({ error: message });
  }
});

// Projects
app.get('/api/projects', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await listUserProjects(req.dbUser!.id);
    res.json({ projects: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load projects';
    res.status(500).json({ error: message });
  }
});

app.post('/api/projects', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (typeof body.name !== 'string' || !body.name.trim()) {
      res.status(400).json({ error: 'Project name is required.' });
      return;
    }
    const created = await createUserProject(req.dbUser!.id, {
      name: body.name,
      description: typeof body.description === 'string' ? body.description : '',
      icon: typeof body.icon === 'string' ? body.icon : 'folder',
      color: typeof body.color === 'string' ? body.color : '#3B82F6',
      status: typeof body.status === 'string' ? body.status : 'ACTIVE',
      deadline: body.deadline ?? null,
      notes: typeof body.notes === 'string' ? body.notes : '',
    });
    res.status(201).json({ project: created });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create project';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const body = req.body ?? {};
    const updated = await updateUserProject(req.dbUser!.id, projectId, {
      name: typeof body.name === 'string' ? body.name : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      icon: typeof body.icon === 'string' ? body.icon : undefined,
      color: typeof body.color === 'string' ? body.color : undefined,
      status: typeof body.status === 'string' ? body.status : undefined,
      deadline: body.deadline !== undefined ? body.deadline : undefined,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ project: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update project';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/projects/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const projectId = parseId(req.params.id);
    if (!projectId) {
      res.status(400).json({ error: 'Invalid project ID.' });
      return;
    }
    const deleted = await deleteUserProject(req.dbUser!.id, projectId);
    if (!deleted) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
    res.json({ deletedId: projectId });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete project';
    res.status(500).json({ error: message });
  }
});

// Goals & Milestones
app.get('/api/goals', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await listUserGoals(req.dbUser!.id);
    res.json({ goals: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load goals';
    res.status(500).json({ error: message });
  }
});

app.post('/api/goals', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (typeof body.title !== 'string' || !body.title.trim()) {
      res.status(400).json({ error: 'Goal title is required.' });
      return;
    }
    const created = await createUserGoal(req.dbUser!.id, {
      title: body.title,
      description: typeof body.description === 'string' ? body.description : '',
      category: typeof body.category === 'string' ? body.category : 'Personal',
      targetDate: body.targetDate ?? null,
      progress: typeof body.progress === 'number' ? body.progress : 0,
      projectId: typeof body.projectId === 'number' ? body.projectId : null,
      milestones: Array.isArray(body.milestones)
        ? body.milestones.map(String)
        : undefined,
    });
    res.status(201).json({ goal: created });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create goal';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const goalId = parseId(req.params.id);
    if (!goalId) {
      res.status(400).json({ error: 'Invalid goal ID.' });
      return;
    }
    const body = req.body ?? {};
    const updated = await updateUserGoal(req.dbUser!.id, goalId, {
      title: typeof body.title === 'string' ? body.title : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      category: typeof body.category === 'string' ? body.category : undefined,
      targetDate: body.targetDate !== undefined ? body.targetDate : undefined,
      progress: typeof body.progress === 'number' ? body.progress : undefined,
      projectId:
        body.projectId === null
          ? null
          : typeof body.projectId === 'number'
            ? body.projectId
            : undefined,
      status: typeof body.status === 'string' ? body.status : undefined,
    });
    if (!updated) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }
    res.json({ goal: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update goal';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/goals/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const goalId = parseId(req.params.id);
    if (!goalId) {
      res.status(400).json({ error: 'Invalid goal ID.' });
      return;
    }
    const deleted = await deleteUserGoal(req.dbUser!.id, goalId);
    if (!deleted) {
      res.status(404).json({ error: 'Goal not found.' });
      return;
    }
    res.json({ deletedId: goalId });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete goal';
    res.status(500).json({ error: message });
  }
});

app.post(
  '/api/goals/:id/milestones',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    try {
      const goalId = parseId(req.params.id);
      if (!goalId || typeof req.body?.title !== 'string' || !req.body.title.trim()) {
        res.status(400).json({ error: 'Goal ID and milestone title are required.' });
        return;
      }
      const milestone = await addGoalMilestone(
        req.dbUser!.id,
        goalId,
        req.body.title
      );
      if (!milestone) {
        res.status(404).json({ error: 'Goal not found.' });
        return;
      }
      res.status(201).json({ milestone });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to add milestone';
      res.status(500).json({ error: message });
    }
  }
);

app.patch('/api/milestones/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const milestoneId = parseId(req.params.id);
    if (!milestoneId) {
      res.status(400).json({ error: 'Invalid milestone ID.' });
      return;
    }
    const updated = await toggleGoalMilestone(
      req.dbUser!.id,
      milestoneId,
      Boolean(req.body?.completed)
    );
    if (!updated) {
      res.status(404).json({ error: 'Milestone not found.' });
      return;
    }
    res.json({ milestone: updated });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update milestone';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/milestones/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const milestoneId = parseId(req.params.id);
    if (!milestoneId) {
      res.status(400).json({ error: 'Invalid milestone ID.' });
      return;
    }
    const deleted = await deleteGoalMilestone(req.dbUser!.id, milestoneId);
    if (!deleted) {
      res.status(404).json({ error: 'Milestone not found.' });
      return;
    }
    res.json({ deletedId: milestoneId });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete milestone';
    res.status(500).json({ error: message });
  }
});

// Calendar
app.get('/api/calendar', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const [events, localStatus, googleStatus] = await Promise.all([
      localCalendarProvider.listEvents(req.dbUser!.id),
      localCalendarProvider.getStatus(),
      googleCalendarProvider.getStatus(),
    ]);
    res.json({ events, providers: [localStatus, googleStatus] });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load calendar';
    res.status(500).json({ error: message });
  }
});

app.post('/api/calendar', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body ?? {};
    if (
      typeof body.title !== 'string' ||
      !body.title.trim() ||
      typeof body.startTime !== 'string' ||
      typeof body.endTime !== 'string'
    ) {
      res.status(400).json({ error: 'Title, startTime, and endTime are required.' });
      return;
    }
    const event = await localCalendarProvider.createEvent(req.dbUser!.id, {
      title: body.title,
      description: typeof body.description === 'string' ? body.description : '',
      startTime: body.startTime,
      endTime: body.endTime,
      allDay: Boolean(body.allDay),
      location: typeof body.location === 'string' ? body.location : '',
      color: typeof body.color === 'string' ? body.color : '#3B82F6',
    });
    res.status(201).json({ event });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to create event';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/calendar/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = parseId(req.params.id);
    if (!eventId) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    const event = await localCalendarProvider.updateEvent(
      req.dbUser!.id,
      eventId,
      req.body ?? {}
    );
    if (!event) {
      res.status(404).json({ error: 'Calendar event not found.' });
      return;
    }
    res.json({ event });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to update event';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/calendar/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const eventId = parseId(req.params.id);
    if (!eventId) {
      res.status(400).json({ error: 'Invalid event ID.' });
      return;
    }
    const ok = await localCalendarProvider.deleteEvent(req.dbUser!.id, eventId);
    if (!ok) {
      res.status(404).json({ error: 'Calendar event not found.' });
      return;
    }
    res.json({ deletedId: eventId });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to delete event';
    res.status(500).json({ error: message });
  }
});

// Analytics & Activity
app.get('/api/analytics', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const analytics = await getAnalyticsSummary(req.dbUser!.id);
    res.json({ analytics });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load analytics';
    res.status(500).json({ error: message });
  }
});

app.get('/api/activity', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const activity = await listUserActivity(req.dbUser!.id, 40);
    res.json({ activity });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load activity';
    res.status(500).json({ error: message });
  }
});

// AI Endpoints (Server-Side Gemini)
app.post('/api/ai/briefing', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const profile = await getUserProfile(req.dbUser!.id);
    const displayName = profile?.displayName || 'there';
    const nowIso =
      typeof req.body?.nowIso === 'string' ? req.body.nowIso : new Date().toISOString();
    const summary = await aiProvider.generateBriefing(req.dbUser!.id, displayName, nowIso);
    res.json({ summary });
  } catch (error) {
    console.error('AI briefing error:', error);
    res.status(500).json({ error: formatGeminiError(error) });
  }
});

app.post('/api/ai/recommend-now', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const nowIso =
      typeof req.body?.nowIso === 'string' ? req.body.nowIso : new Date().toISOString();
    const recommendation = await aiProvider.recommendNextAction(req.dbUser!.id, nowIso);
    res.json({ recommendation });
  } catch (error) {
    console.error('AI recommend-now error:', error);
    res.status(500).json({ error: formatGeminiError(error) });
  }
});

app.post('/api/ai/parse-command', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const input = typeof req.body?.input === 'string' ? req.body.input.trim() : '';
    if (!input) {
      res.status(400).json({ error: 'Command text is required.' });
      return;
    }
    const nowIso =
      typeof req.body?.nowIso === 'string' ? req.body.nowIso : new Date().toISOString();
    const plan = await aiProvider.parseNaturalLanguageCommand(
      req.dbUser!.id,
      input,
      nowIso
    );
    res.json({ plan });
  } catch (error) {
    console.error('AI parse-command error:', error);
    res.status(500).json({ error: formatGeminiError(error) });
  }
});

app.post('/api/ai/execute-plan', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const plan = req.body?.plan as ParsedNaturalLanguagePlan | undefined;
    if (!plan || !Array.isArray(plan.actions)) {
      res.status(400).json({ error: 'Valid action plan is required.' });
      return;
    }

    const userId = req.dbUser!.id;
    const existingProjects = await listUserProjects(userId);
    const projectMapByName = new Map<string, number>(
      existingProjects.map((p) => [p.name.toLowerCase(), p.id])
    );
    const results: Array<{ type: string; id: number; title: string }> = [];

    for (const action of plan.actions) {
      if (action.actionType === 'CREATE_PROJECT' && action.title?.trim()) {
        const proj = await createUserProject(userId, {
          name: action.title,
          description: action.description || '',
          deadline: action.dueDate || null,
        });
        projectMapByName.set(proj.name.toLowerCase(), proj.id);
        results.push({ type: 'project', id: proj.id, title: proj.name });
      }
    }

    for (const action of plan.actions) {
      if (action.actionType === 'CREATE_TASK' && action.title?.trim()) {
        let projectId = action.projectId ?? null;
        if (!projectId && action.projectName) {
          projectId = projectMapByName.get(action.projectName.toLowerCase()) ?? null;
        }
        const task = await createUserTask(userId, {
          title: action.title,
          description: action.description || '',
          priority: action.priority || 'MEDIUM',
          dueDate: action.dueDate || null,
          scheduledStart: action.startTime || null,
          estimatedMinutes: action.estimatedMinutes || 30,
          projectId,
          tagNames: action.tagNames || [],
        });
        results.push({ type: 'task', id: task.id, title: task.title });
      } else if (action.actionType === 'CREATE_EVENT' && action.title?.trim()) {
        const rawStart = action.startTime || action.dueDate || new Date().toISOString();
        const startDate = Number.isNaN(new Date(rawStart).getTime())
          ? new Date()
          : new Date(rawStart);
        const rawEnd = action.endTime ? new Date(action.endTime) : null;
        const endDate =
          rawEnd && !Number.isNaN(rawEnd.getTime()) && rawEnd.getTime() > startDate.getTime()
            ? rawEnd
            : new Date(startDate.getTime() + (action.estimatedMinutes || 60) * 60000);
        const ev = await localCalendarProvider.createEvent(userId, {
          title: action.title,
          description: action.description || '',
          startTime: startDate.toISOString(),
          endTime: endDate.toISOString(),
        });
        results.push({ type: 'event', id: ev.id, title: ev.title });
      }
    }

    res.json({ executed: results });
  } catch (error) {
    console.error('Execute plan error:', error);
    const message = error instanceof Error ? error.message : 'Failed to execute plan';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/chat', requireAuth, aiRateLimit, async (req: AuthRequest, res: Response) => {
  try {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'Messages array is required.' });
      return;
    }
    const nowIso =
      typeof req.body?.nowIso === 'string' ? req.body.nowIso : new Date().toISOString();
    const response = await aiProvider.chatWithTools(req.dbUser!.id, messages, nowIso);
    res.json(response);
  } catch (error) {
    console.error('AI chat error:', error);
    res.status(500).json({ error: formatGeminiError(error) });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`LifeOS server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
