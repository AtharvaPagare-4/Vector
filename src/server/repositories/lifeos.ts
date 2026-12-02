import { and, asc, desc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  activityLog,
  calendarEvents,
  goalMilestones,
  goals,
  profiles,
  projectMembers,
  projects,
  tags,
  tasks,
  taskTags,
  timeEntries,
} from '../../db/schema.ts';

export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

export interface CreateTaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  scheduledStart?: string | null;
  estimatedMinutes?: number;
  actualMinutes?: number | null;
  projectId?: number | null;
  goalId?: number | null;
  notes?: string;
  tagNames?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueDate?: string | null;
  scheduledStart?: string | null;
  estimatedMinutes?: number;
  actualMinutes?: number | null;
  projectId?: number | null;
  goalId?: number | null;
  notes?: string;
  position?: number;
  tagNames?: string[];
}

export async function logUserActivity(
  userId: number,
  entityType: string,
  entityId: number | null,
  action: string,
  summary: string,
  metadata?: Record<string, unknown>
) {
  try {
    await db.insert(activityLog).values({
      userId,
      entityType,
      entityId,
      action,
      summary,
      metadata: metadata ?? null,
    });
  } catch (error) {
    console.error('Activity log insert failed:', error);
  }
}

export async function getUserProfile(userId: number) {
  try {
    const rows = await db
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    throw new Error('Failed to load user profile.', { cause: error });
  }
}

function parseOptionalDate(value: string | null | undefined): Date | null {
  if (!value || !String(value).trim()) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date value: "${value}"`);
  }
  return parsed;
}

function toLocalDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function resolveOwnedProjectId(
  userId: number,
  projectId: number | null | undefined
): Promise<number | null> {
  if (!projectId || !Number.isInteger(projectId) || projectId <= 0) return null;
  const rows = await db
    .select({ id: projects.id })
    .from(projects)
    .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
    .limit(1);
  return rows[0]?.id ?? null;
}

async function resolveOwnedGoalId(
  userId: number,
  goalId: number | null | undefined
): Promise<number | null> {
  if (!goalId || !Number.isInteger(goalId) || goalId <= 0) return null;
  const rows = await db
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function updateUserProfile(
  userId: number,
  updates: {
    displayName?: string;
    timezone?: string;
    theme?: string;
    workdayStart?: string;
    workdayEnd?: string;
    aiModel?: string;
    aiBriefingEnabled?: boolean;
    notificationsEnabled?: boolean;
  }
) {
  try {
    const cleanUpdates: Partial<typeof profiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (updates.displayName !== undefined) cleanUpdates.displayName = updates.displayName;
    if (updates.timezone !== undefined) cleanUpdates.timezone = updates.timezone;
    if (updates.theme !== undefined) cleanUpdates.theme = updates.theme;
    if (updates.workdayStart !== undefined) cleanUpdates.workdayStart = updates.workdayStart;
    if (updates.workdayEnd !== undefined) cleanUpdates.workdayEnd = updates.workdayEnd;
    if (updates.aiModel !== undefined) cleanUpdates.aiModel = updates.aiModel;
    if (updates.aiBriefingEnabled !== undefined) {
      cleanUpdates.aiBriefingEnabled = updates.aiBriefingEnabled;
    }
    if (updates.notificationsEnabled !== undefined) {
      cleanUpdates.notificationsEnabled = updates.notificationsEnabled;
    }

    const [updated] = await db
      .update(profiles)
      .set(cleanUpdates)
      .where(eq(profiles.userId, userId))
      .returning();
    return updated;
  } catch (error) {
    console.error('Failed to update profile:', error);
    throw new Error('Failed to update settings.', { cause: error });
  }
}

export async function listUserTags(userId: number) {
  try {
    return await db
      .select()
      .from(tags)
      .where(eq(tags.userId, userId))
      .orderBy(asc(tags.name));
  } catch (error) {
    console.error('Failed to fetch tags:', error);
    throw new Error('Failed to load tags.', { cause: error });
  }
}

type TagDatabaseExecutor = Pick<typeof db, 'delete' | 'select' | 'insert'>;

async function syncTaskTags(
  userId: number,
  taskId: number,
  tagNames: string[],
  executor: TagDatabaseExecutor = db
) {
  await executor.delete(taskTags).where(eq(taskTags.taskId, taskId));
  const cleaned = [...new Set(tagNames.map((t) => t.trim()).filter(Boolean))];
  if (cleaned.length === 0) return;

  const existingTags = await executor.select().from(tags).where(eq(tags.userId, userId));
  const existingMap = new Map(existingTags.map((t) => [t.name.toLowerCase(), t]));

  const tagIds: number[] = [];
  for (const name of cleaned) {
    const found = existingMap.get(name.toLowerCase());
    if (found) {
      tagIds.push(found.id);
    } else {
      const [created] = await executor
        .insert(tags)
        .values({ userId, name, color: '#64748B' })
        .returning();
      tagIds.push(created.id);
    }
  }

  if (tagIds.length > 0) {
    await executor
      .insert(taskTags)
      .values(tagIds.map((tagId) => ({ taskId, tagId })));
  }
}

export async function listUserTasks(userId: number) {
  try {
    const taskRows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId))
      .orderBy(asc(tasks.position), desc(tasks.createdAt));

    if (taskRows.length === 0) return [];

    const taskIds = taskRows.map((t) => t.id);
    const joinedTags = await db
      .select({
        taskId: taskTags.taskId,
        tagId: tags.id,
        name: tags.name,
        color: tags.color,
      })
      .from(taskTags)
      .innerJoin(tags, eq(taskTags.tagId, tags.id))
      .where(inArray(taskTags.taskId, taskIds));

    const tagsByTask = new Map<number, Array<{ id: number; name: string; color: string }>>();
    for (const row of joinedTags) {
      const list = tagsByTask.get(row.taskId) ?? [];
      list.push({ id: row.tagId, name: row.name, color: row.color });
      tagsByTask.set(row.taskId, list);
    }

    return taskRows.map((task) => ({
      ...task,
      tags: tagsByTask.get(task.id) ?? [],
    }));
  } catch (error) {
    console.error('Failed to list tasks:', error);
    throw new Error('Failed to load tasks.', { cause: error });
  }
}

export async function createUserTask(userId: number, input: CreateTaskInput) {
  try {
    const status = input.status ?? 'TODO';
    const [validProjectId, validGoalId] = await Promise.all([
      resolveOwnedProjectId(userId, input.projectId),
      resolveOwnedGoalId(userId, input.goalId),
    ]);
    const estimated = Number(input.estimatedMinutes ?? 30);

    const created = await db.transaction(async (tx) => {
      const [task] = await tx
        .insert(tasks)
        .values({
          userId,
          title: input.title.trim(),
          description: input.description?.trim() ?? '',
          status,
          priority: input.priority ?? 'MEDIUM',
          dueDate: parseOptionalDate(input.dueDate),
          scheduledStart: parseOptionalDate(input.scheduledStart),
          estimatedMinutes: Math.max(5, Math.min(600, Number.isFinite(estimated) ? estimated : 30)),
          actualMinutes: input.actualMinutes ?? null,
          projectId: validProjectId,
          goalId: validGoalId,
          notes: input.notes ?? '',
          completedAt: status === 'DONE' ? new Date() : null,
        })
        .returning();

      if (input.tagNames && input.tagNames.length > 0) {
        await syncTaskTags(userId, task.id, input.tagNames, tx);
      }
      return task;
    });

    await logUserActivity(userId, 'task', created.id, 'task_created', `Created task "${created.title}"`, {
      projectId: created.projectId,
    });

    const allTasks = await listUserTasks(userId);
    return allTasks.find((t) => t.id === created.id) ?? { ...created, tags: [] };
  } catch (error) {
    console.error('Failed to create task:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to create task.', {
      cause: error,
    });
  }
}

export async function updateUserTask(
  userId: number,
  taskId: number,
  input: UpdateTaskInput
) {
  try {
    const existingRows = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .limit(1);

    if (existingRows.length === 0) return null;
    const existing = existingRows[0];

    const nextStatus = input.status ?? existing.status;
    let nextCompletedAt = existing.completedAt;
    if (nextStatus === 'DONE' && existing.status !== 'DONE') {
      nextCompletedAt = new Date();
    } else if (nextStatus !== 'DONE') {
      nextCompletedAt = null;
    }

    const updateValues: Partial<typeof tasks.$inferInsert> = {
      updatedAt: new Date(),
      completedAt: nextCompletedAt,
    };

    if (input.title !== undefined && input.title.trim()) {
      updateValues.title = input.title.trim();
    }
    if (input.description !== undefined) updateValues.description = input.description;
    if (input.status !== undefined) updateValues.status = input.status;
    if (input.priority !== undefined) updateValues.priority = input.priority;
    if (input.dueDate !== undefined) {
      updateValues.dueDate = parseOptionalDate(input.dueDate);
    }
    if (input.scheduledStart !== undefined) {
      updateValues.scheduledStart = parseOptionalDate(input.scheduledStart);
    }
    if (input.estimatedMinutes !== undefined) {
      const est = Number(input.estimatedMinutes);
      if (Number.isFinite(est)) {
        updateValues.estimatedMinutes = Math.max(5, Math.min(600, est));
      }
    }
    if (input.actualMinutes !== undefined) {
      updateValues.actualMinutes = input.actualMinutes;
    }
    if (input.projectId !== undefined) {
      updateValues.projectId = await resolveOwnedProjectId(userId, input.projectId);
    }
    if (input.goalId !== undefined) {
      updateValues.goalId = await resolveOwnedGoalId(userId, input.goalId);
    }
    if (input.notes !== undefined) updateValues.notes = input.notes;
    if (input.position !== undefined && Number.isFinite(input.position)) {
      updateValues.position = input.position;
    }

    const updated = await db.transaction(async (tx) => {
      const [task] = await tx
        .update(tasks)
        .set(updateValues)
        .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
        .returning();
      if (!task) return null;
      if (input.tagNames !== undefined) {
        await syncTaskTags(userId, taskId, input.tagNames, tx);
      }
      return task;
    });
    if (!updated) return null;

    if (input.status === 'DONE' && existing.status !== 'DONE') {
      await logUserActivity(userId, 'task', taskId, 'task_completed', `Completed "${updated.title}"`, {
        projectId: updated.projectId,
      });
    } else if (input.status && input.status !== existing.status) {
      await logUserActivity(
        userId,
        'task',
        taskId,
        'task_status_changed',
        `Moved "${updated.title}" to ${input.status.replace('_', ' ')}`,
        { projectId: updated.projectId }
      );
    }

    const allTasks = await listUserTasks(userId);
    return allTasks.find((t) => t.id === updated.id) ?? { ...updated, tags: [] };
  } catch (error) {
    console.error('Failed to update task:', error);
    throw new Error('Failed to update task.', { cause: error });
  }
}

export async function deleteUserTask(userId: number, taskId: number) {
  try {
    const [deleted] = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
      .returning();
    if (deleted) {
      await logUserActivity(userId, 'task', null, 'task_deleted', `Deleted task "${deleted.title}"`);
    }
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete task:', error);
    throw new Error('Failed to delete task.', { cause: error });
  }
}

export async function bulkUpdateUserTasks(
  userId: number,
  taskIds: number[],
  action: 'COMPLETE' | 'REOPEN' | 'DELETE' | 'SET_PRIORITY',
  priority?: TaskPriority
) {
  try {
    if (taskIds.length === 0) return { updated: 0 };
    if (action === 'DELETE') {
      const deleted = await db
        .delete(tasks)
        .where(and(eq(tasks.userId, userId), inArray(tasks.id, taskIds)))
        .returning();
      return { updated: deleted.length };
    }

    const setValues: Partial<typeof tasks.$inferInsert> = { updatedAt: new Date() };
    if (action === 'COMPLETE') {
      setValues.status = 'DONE';
      setValues.completedAt = new Date();
    } else if (action === 'REOPEN') {
      setValues.status = 'TODO';
      setValues.completedAt = null;
    } else if (action === 'SET_PRIORITY' && priority) {
      setValues.priority = priority;
    }

    const updated = await db
      .update(tasks)
      .set(setValues)
      .where(and(eq(tasks.userId, userId), inArray(tasks.id, taskIds)))
      .returning();
    return { updated: updated.length };
  } catch (error) {
    console.error('Failed bulk task operation:', error);
    throw new Error('Failed to update selected tasks.', { cause: error });
  }
}

export async function listUserProjects(userId: number) {
  try {
    const projectRows = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));

    const taskRows = await db
      .select({
        id: tasks.id,
        projectId: tasks.projectId,
        status: tasks.status,
      })
      .from(tasks)
      .where(eq(tasks.userId, userId));

    return projectRows.map((project) => {
      const projectTasks = taskRows.filter((t) => t.projectId === project.id);
      const totalTasks = projectTasks.length;
      const completedTasks = projectTasks.filter((t) => t.status === 'DONE').length;
      const progress = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);
      return {
        ...project,
        totalTasks,
        completedTasks,
        remainingTasks: totalTasks - completedTasks,
        progress,
      };
    });
  } catch (error) {
    console.error('Failed to list projects:', error);
    throw new Error('Failed to load projects.', { cause: error });
  }
}

export async function createUserProject(
  userId: number,
  input: {
    name: string;
    description?: string;
    icon?: string;
    color?: string;
    status?: string;
    deadline?: string | null;
    notes?: string;
  }
) {
  try {
    const created = await db.transaction(async (tx) => {
      const [project] = await tx
        .insert(projects)
        .values({
          userId,
          name: input.name.trim(),
          description: input.description?.trim() ?? '',
          icon: input.icon ?? 'folder',
          color: input.color ?? '#3B82F6',
          status: input.status ?? 'ACTIVE',
          deadline: parseOptionalDate(input.deadline),
          notes: input.notes ?? '',
        })
        .returning();

      await tx.insert(projectMembers).values({
        projectId: project.id,
        userId,
        role: 'OWNER',
      });
      return project;
    });

    await logUserActivity(
      userId,
      'project',
      created.id,
      'project_created',
      `Created project "${created.name}"`
    );

    return {
      ...created,
      totalTasks: 0,
      completedTasks: 0,
      remainingTasks: 0,
      progress: 0,
    };
  } catch (error) {
    console.error('Failed to create project:', error);
    throw new Error('Failed to create project.', { cause: error });
  }
}

export async function updateUserProject(
  userId: number,
  projectId: number,
  input: {
    name?: string;
    description?: string;
    icon?: string;
    color?: string;
    status?: string;
    deadline?: string | null;
    notes?: string;
  }
) {
  try {
    const setValues: Partial<typeof projects.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined && input.name.trim()) setValues.name = input.name.trim();
    if (input.description !== undefined) setValues.description = input.description;
    if (input.icon !== undefined) setValues.icon = input.icon;
    if (input.color !== undefined) setValues.color = input.color;
    if (input.status !== undefined) setValues.status = input.status;
    if (input.deadline !== undefined) {
      setValues.deadline = parseOptionalDate(input.deadline);
    }
    if (input.notes !== undefined) setValues.notes = input.notes;

    const [updated] = await db
      .update(projects)
      .set(setValues)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning();

    if (!updated) return null;

    await logUserActivity(
      userId,
      'project',
      projectId,
      'project_updated',
      `Updated project "${updated.name}"`
    );

    const all = await listUserProjects(userId);
    return all.find((p) => p.id === projectId) ?? null;
  } catch (error) {
    console.error('Failed to update project:', error);
    throw new Error('Failed to update project.', { cause: error });
  }
}

export async function deleteUserProject(userId: number, projectId: number) {
  try {
    const [deleted] = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning();
    if (deleted) {
      await logUserActivity(
        userId,
        'project',
        null,
        'project_deleted',
        `Deleted project "${deleted.name}"`
      );
    }
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete project:', error);
    throw new Error('Failed to delete project.', { cause: error });
  }
}

export async function listUserGoals(userId: number) {
  try {
    const goalRows = await db
      .select()
      .from(goals)
      .where(eq(goals.userId, userId))
      .orderBy(desc(goals.createdAt));

    const milestoneRows = await db
      .select()
      .from(goalMilestones)
      .where(eq(goalMilestones.userId, userId))
      .orderBy(asc(goalMilestones.sortOrder), asc(goalMilestones.id));

    const taskRows = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userId, userId));

    return goalRows.map((goal) => {
      const ms = milestoneRows.filter((m) => m.goalId === goal.id);
      const linkedTasks = taskRows.filter((t) => t.goalId === goal.id);
      let computedProgress = goal.progress;
      if (ms.length > 0) {
        const doneMs = ms.filter((m) => m.completed).length;
        computedProgress = Math.round((doneMs / ms.length) * 100);
      } else if (linkedTasks.length > 0) {
        const doneT = linkedTasks.filter((t) => t.status === 'DONE').length;
        computedProgress = Math.round((doneT / linkedTasks.length) * 100);
      }
      return {
        ...goal,
        progress: computedProgress,
        milestones: ms,
        linkedTaskCount: linkedTasks.length,
        completedTaskCount: linkedTasks.filter((t) => t.status === 'DONE').length,
      };
    });
  } catch (error) {
    console.error('Failed to list goals:', error);
    throw new Error('Failed to load goals.', { cause: error });
  }
}

export async function createUserGoal(
  userId: number,
  input: {
    title: string;
    description?: string;
    category?: string;
    targetDate?: string | null;
    progress?: number;
    projectId?: number | null;
    milestones?: string[];
  }
) {
  try {
    const validProjectId = await resolveOwnedProjectId(userId, input.projectId);
    const created = await db.transaction(async (tx) => {
      const [goal] = await tx
        .insert(goals)
        .values({
          userId,
          title: input.title.trim(),
          description: input.description?.trim() ?? '',
          category: input.category?.trim() || 'Personal',
          targetDate: parseOptionalDate(input.targetDate),
          progress: Math.max(0, Math.min(100, Number(input.progress ?? 0))),
          projectId: validProjectId,
        })
        .returning();

      const cleaned = input.milestones?.map((m) => m.trim()).filter(Boolean) ?? [];
      if (cleaned.length > 0) {
        await tx.insert(goalMilestones).values(
          cleaned.map((title, idx) => ({
            goalId: goal.id,
            userId,
            title,
            completed: false,
            sortOrder: idx + 1,
          }))
        );
      }
      return goal;
    });

    await logUserActivity(userId, 'goal', created.id, 'goal_created', `Created goal "${created.title}"`);
    const all = await listUserGoals(userId);
    return all.find((g) => g.id === created.id)!;
  } catch (error) {
    console.error('Failed to create goal:', error);
    throw new Error('Failed to create goal.', { cause: error });
  }
}

export async function updateUserGoal(
  userId: number,
  goalId: number,
  input: {
    title?: string;
    description?: string;
    category?: string;
    targetDate?: string | null;
    progress?: number;
    projectId?: number | null;
    status?: string;
  }
) {
  try {
    const setValues: Partial<typeof goals.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.title !== undefined && input.title.trim()) setValues.title = input.title.trim();
    if (input.description !== undefined) setValues.description = input.description;
    if (input.category !== undefined) setValues.category = input.category;
    if (input.targetDate !== undefined) {
      setValues.targetDate = parseOptionalDate(input.targetDate);
    }
    if (input.progress !== undefined && Number.isFinite(Number(input.progress))) {
      setValues.progress = Math.max(0, Math.min(100, Number(input.progress)));
    }
    if (input.projectId !== undefined) {
      setValues.projectId = await resolveOwnedProjectId(userId, input.projectId);
    }
    if (input.status !== undefined) setValues.status = input.status;

    const [updated] = await db
      .update(goals)
      .set(setValues)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
      .returning();
    if (!updated) return null;

    const all = await listUserGoals(userId);
    return all.find((g) => g.id === goalId) ?? null;
  } catch (error) {
    console.error('Failed to update goal:', error);
    throw new Error('Failed to update goal.', { cause: error });
  }
}

export async function deleteUserGoal(userId: number, goalId: number) {
  try {
    const [deleted] = await db
      .delete(goals)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete goal:', error);
    throw new Error('Failed to delete goal.', { cause: error });
  }
}

export async function addGoalMilestone(userId: number, goalId: number, title: string) {
  try {
    const [goal] = await db
      .select()
      .from(goals)
      .where(and(eq(goals.id, goalId), eq(goals.userId, userId)))
      .limit(1);
    if (!goal) return null;

    const existing = await db
      .select()
      .from(goalMilestones)
      .where(eq(goalMilestones.goalId, goalId));

    const [created] = await db
      .insert(goalMilestones)
      .values({
        goalId,
        userId,
        title: title.trim(),
        completed: false,
        sortOrder: existing.length + 1,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to add milestone:', error);
    throw new Error('Failed to add milestone.', { cause: error });
  }
}

export async function toggleGoalMilestone(
  userId: number,
  milestoneId: number,
  completed: boolean
) {
  try {
    const [updated] = await db
      .update(goalMilestones)
      .set({ completed })
      .where(and(eq(goalMilestones.id, milestoneId), eq(goalMilestones.userId, userId)))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to toggle milestone:', error);
    throw new Error('Failed to update milestone.', { cause: error });
  }
}

export async function deleteGoalMilestone(userId: number, milestoneId: number) {
  try {
    const [deleted] = await db
      .delete(goalMilestones)
      .where(and(eq(goalMilestones.id, milestoneId), eq(goalMilestones.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete milestone:', error);
    throw new Error('Failed to delete milestone.', { cause: error });
  }
}

export async function listUserActivity(userId: number, limitCount = 25) {
  try {
    return await db
      .select()
      .from(activityLog)
      .where(eq(activityLog.userId, userId))
      .orderBy(desc(activityLog.createdAt))
      .limit(limitCount);
  } catch (error) {
    console.error('Failed to load activity log:', error);
    throw new Error('Failed to load recent activity.', { cause: error });
  }
}

export async function listCalendarEventsRaw(userId: number) {
  try {
    return await db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.userId, userId))
      .orderBy(asc(calendarEvents.startTime));
  } catch (error) {
    console.error('Failed to load calendar events:', error);
    throw new Error('Failed to load calendar events.', { cause: error });
  }
}

export async function createCalendarEventRaw(
  userId: number,
  input: {
    title: string;
    description?: string;
    startTime: string;
    endTime: string;
    allDay?: boolean;
    location?: string;
    color?: string;
  }
) {
  try {
    const start = parseOptionalDate(input.startTime);
    const end = parseOptionalDate(input.endTime);
    if (!start || !end) {
      throw new Error('Valid startTime and endTime are required.');
    }
    if (end.getTime() <= start.getTime()) {
      throw new Error('Event end time must be after start time.');
    }

    const [created] = await db
      .insert(calendarEvents)
      .values({
        userId,
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        startTime: start,
        endTime: end,
        allDay: Boolean(input.allDay),
        location: input.location?.trim() ?? '',
        provider: 'local',
        color: input.color ?? '#3B82F6',
      })
      .returning();

    await logUserActivity(
      userId,
      'calendar',
      created.id,
      'event_created',
      `Scheduled "${created.title}"`
    );

    return created;
  } catch (error) {
    console.error('Failed to create calendar event:', error);
    throw new Error(error instanceof Error ? error.message : 'Failed to create calendar event.', {
      cause: error,
    });
  }
}

export async function updateCalendarEventRaw(
  userId: number,
  eventId: number,
  input: {
    title?: string;
    description?: string;
    startTime?: string;
    endTime?: string;
    allDay?: boolean;
    location?: string;
    color?: string;
  }
) {
  try {
    return await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(calendarEvents)
        .where(and(eq(calendarEvents.id, eventId), eq(calendarEvents.userId, userId)))
        .limit(1);
      if (!existing) return null;

      const start = input.startTime === undefined
        ? existing.startTime
        : parseOptionalDate(input.startTime);
      const end = input.endTime === undefined
        ? existing.endTime
        : parseOptionalDate(input.endTime);
      if (!start || !end) {
        throw new Error('Valid startTime and endTime are required.');
      }
      if (end.getTime() <= start.getTime()) {
        throw new Error('Event end time must be after start time.');
      }

      const setValues: Partial<typeof calendarEvents.$inferInsert> = {
        startTime: start,
        endTime: end,
      };
      if (input.title !== undefined) {
        if (!input.title.trim()) throw new Error('Event title is required.');
        setValues.title = input.title.trim();
      }
      if (input.description !== undefined) setValues.description = input.description;
      if (input.allDay !== undefined) setValues.allDay = input.allDay;
      if (input.location !== undefined) setValues.location = input.location;
      if (input.color !== undefined) setValues.color = input.color;

      const [updated] = await tx
        .update(calendarEvents)
        .set(setValues)
        .where(and(eq(calendarEvents.id, eventId), eq(calendarEvents.userId, userId)))
        .returning();
      return updated ?? null;
    });
  } catch (error) {
    console.error('Failed to update calendar event:', error);
    throw new Error('Failed to update calendar event.', { cause: error });
  }
}

export async function deleteCalendarEventRaw(userId: number, eventId: number) {
  try {
    const [deleted] = await db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.id, eventId), eq(calendarEvents.userId, userId)))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Failed to delete calendar event:', error);
    throw new Error('Failed to delete calendar event.', { cause: error });
  }
}

export async function recordTaskFocusSession(
  userId: number,
  taskId: number,
  minutes: number,
  startedAt: Date,
  endedAt: Date,
  markDone: boolean
) {
  try {
    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
        .limit(1);
      if (!existing) return null;

      const [task] = await tx
        .update(tasks)
        .set({
          actualMinutes: (existing.actualMinutes ?? 0) + minutes,
          status: markDone ? 'DONE' : existing.status,
          completedAt: markDone ? new Date() : existing.completedAt,
          updatedAt: new Date(),
        })
        .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
        .returning();

      await tx.insert(timeEntries).values({
        userId,
        taskId,
        startedAt,
        endedAt,
        minutes,
        source: 'focus',
      });
      return task;
    });

    if (updated && markDone) {
      await logUserActivity(
        userId,
        'task',
        taskId,
        'task_completed',
        `Completed "${updated.title}"`,
        { actualMinutes: updated.actualMinutes }
      );
    }
    return updated ?? null;
  } catch (error) {
    console.error('Failed to record focus session:', error);
    throw new Error('Failed to save focus session.', { cause: error });
  }
}

export async function getAnalyticsSummary(userId: number) {
  try {
    const allTasks = await listUserTasks(userId);
    const allProjects = await listUserProjects(userId);
    const allGoals = await listUserGoals(userId);

    const now = new Date();
    const weekAgo = new Date(now);
    weekAgo.setDate(now.getDate() - 7);
    const monthAgo = new Date(now);
    monthAgo.setDate(now.getDate() - 30);

    const totalTasks = allTasks.length;
    const completedTasks = allTasks.filter((t) => t.status === 'DONE');
    const overdueTasks = allTasks.filter(
      (t) => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < now
    );

    const completedThisWeek = completedTasks.filter(
      (t) => t.completedAt && new Date(t.completedAt) >= weekAgo
    );
    const completedThisMonth = completedTasks.filter(
      (t) => t.completedAt && new Date(t.completedAt) >= monthAgo
    );

    const completionRate =
      totalTasks === 0 ? 0 : Math.round((completedTasks.length / totalTasks) * 100);

    const focusEntries = await db
      .select({ minutes: timeEntries.minutes })
      .from(timeEntries)
      .where(and(eq(timeEntries.userId, userId), gte(timeEntries.startedAt, weekAgo)));
    const focusedMinutesWeek = focusEntries.reduce(
      (acc, entry) => acc + (entry.minutes ?? 0),
      0
    );

    const estimatedTotalCompleted = completedTasks.reduce(
      (acc, t) => acc + (t.estimatedMinutes ?? 0),
      0
    );
    const actualTotalCompleted = completedTasks.reduce(
      (acc, t) => acc + (t.actualMinutes ?? t.estimatedMinutes ?? 0),
      0
    );

    // Build 14-day daily completion series aligned to consistent local date keys
    const dailyCompletions: Array<{ date: string; label: string; count: number; minutes: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const localDate = toLocalDateKey(d);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const matching = completedTasks.filter((t) => {
        if (!t.completedAt) return false;
        return toLocalDateKey(new Date(t.completedAt)) === localDate;
      });
      dailyCompletions.push({
        date: localDate,
        label,
        count: matching.length,
        minutes: matching.reduce((acc, t) => acc + (t.actualMinutes ?? t.estimatedMinutes ?? 30), 0),
      });
    }

    const byProject = allProjects.map((p) => {
      const pTasks = allTasks.filter((t) => t.projectId === p.id);
      const pDone = pTasks.filter((t) => t.status === 'DONE');
      return {
        id: p.id,
        name: p.name,
        color: p.color,
        total: pTasks.length,
        completed: pDone.length,
        progress: p.progress,
        estimatedMinutes: pTasks.reduce((a, t) => a + t.estimatedMinutes, 0),
      };
    });

    const byPriority = (['URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const).map((prio) => {
      const matching = allTasks.filter((t) => t.priority === prio);
      return {
        priority: prio,
        total: matching.length,
        completed: matching.filter((t) => t.status === 'DONE').length,
      };
    });

    return {
      overview: {
        totalTasks,
        completedTotal: completedTasks.length,
        completedThisWeek: completedThisWeek.length,
        completedThisMonth: completedThisMonth.length,
        overdueCount: overdueTasks.length,
        completionRate,
        focusedMinutesWeek,
        estimatedTotalCompleted,
        actualTotalCompleted,
      },
      dailyCompletions,
      byProject,
      byPriority,
      goalsSummary: allGoals.map((g) => ({
        id: g.id,
        title: g.title,
        category: g.category,
        progress: g.progress,
      })),
    };
  } catch (error) {
    console.error('Failed to compute analytics:', error);
    throw new Error('Failed to load analytics.', { cause: error });
  }
}
