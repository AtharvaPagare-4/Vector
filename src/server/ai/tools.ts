import { type FunctionDeclaration, Type } from '@google/genai';
import {
  createCalendarEventRaw,
  createUserGoal,
  createUserProject,
  createUserTask,
  listCalendarEventsRaw,
  listUserGoals,
  listUserProjects,
  listUserTasks,
  type TaskPriority,
  type TaskStatus,
  updateUserProject,
  updateUserTask,
} from '../repositories/lifeos.ts';

export const lifeosToolDeclarations: FunctionDeclaration[] = [
  {
    name: 'get_tasks',
    description:
      'Fetch the user tasks from LifeOS. Optionally filter by status, priority, projectId, or overdue status.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: {
          type: Type.STRING,
          description: 'Optional filter: TODO, IN_PROGRESS, or DONE',
        },
        priority: {
          type: Type.STRING,
          description: 'Optional filter: LOW, MEDIUM, HIGH, or URGENT',
        },
        projectId: {
          type: Type.INTEGER,
          description: 'Optional project ID to filter tasks by',
        },
        onlyOverdue: {
          type: Type.BOOLEAN,
          description: 'Set true to only return incomplete tasks past their due date',
        },
      },
    },
  },
  {
    name: 'get_projects',
    description: 'Fetch all user projects along with progress percentage and task counts.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        status: {
          type: Type.STRING,
          description: 'Optional filter: ACTIVE, PAUSED, COMPLETED, or ARCHIVED',
        },
      },
    },
  },
  {
    name: 'get_goals',
    description: 'Fetch all user goals, milestones, target dates, and completion percentages.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'get_calendar_events',
    description: 'Fetch scheduled calendar events and time blocks for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: 'create_task',
    description: 'Create a new task in LifeOS for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'Clear, actionable task title' },
        description: { type: Type.STRING, description: 'Optional detailed description' },
        priority: {
          type: Type.STRING,
          description: 'LOW, MEDIUM, HIGH, or URGENT (default MEDIUM)',
        },
        dueDate: {
          type: Type.STRING,
          description: 'Optional ISO 8601 datetime string for when task is due',
        },
        scheduledStart: {
          type: Type.STRING,
          description: 'Optional ISO 8601 datetime string for scheduled work block',
        },
        estimatedMinutes: {
          type: Type.INTEGER,
          description: 'Estimated minutes to complete (default 30)',
        },
        projectId: {
          type: Type.INTEGER,
          description: 'Optional numeric project ID to attach task to',
        },
        goalId: {
          type: Type.INTEGER,
          description: 'Optional numeric goal ID to link task to',
        },
        tagNames: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Optional list of tag names',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_task',
    description: 'Update fields on an existing task by ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: { type: Type.INTEGER, description: 'ID of the task to update' },
        title: { type: Type.STRING },
        status: { type: Type.STRING, description: 'TODO, IN_PROGRESS, or DONE' },
        priority: { type: Type.STRING, description: 'LOW, MEDIUM, HIGH, or URGENT' },
        dueDate: { type: Type.STRING, description: 'ISO 8601 datetime or empty to clear' },
        estimatedMinutes: { type: Type.INTEGER },
        projectId: { type: Type.INTEGER },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a task as DONE by task ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskId: { type: Type.INTEGER, description: 'ID of the task to mark complete' },
        actualMinutes: { type: Type.INTEGER, description: 'Optional actual minutes spent' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'create_project',
    description: 'Create a new project in LifeOS.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: 'Project name' },
        description: { type: Type.STRING, description: 'Project summary' },
        deadline: { type: Type.STRING, description: 'Optional ISO 8601 deadline' },
        color: { type: Type.STRING, description: 'Optional hex color such as #3B82F6' },
      },
      required: ['name'],
    },
  },
  {
    name: 'update_project',
    description: 'Update an existing project by ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        projectId: { type: Type.INTEGER, description: 'ID of the project to update' },
        name: { type: Type.STRING },
        description: { type: Type.STRING },
        status: { type: Type.STRING, description: 'ACTIVE, PAUSED, COMPLETED, or ARCHIVED' },
        deadline: { type: Type.STRING },
        notes: { type: Type.STRING },
      },
      required: ['projectId'],
    },
  },
  {
    name: 'create_goal',
    description: 'Create a new long-term goal with optional milestones.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        category: { type: Type.STRING },
        targetDate: { type: Type.STRING, description: 'Optional ISO 8601 target date' },
        projectId: { type: Type.INTEGER },
        milestones: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'create_calendar_event',
    description: 'Create a time-blocked calendar event for the user.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        startTime: { type: Type.STRING, description: 'ISO 8601 start timestamp' },
        endTime: { type: Type.STRING, description: 'ISO 8601 end timestamp' },
        location: { type: Type.STRING },
      },
      required: ['title', 'startTime', 'endTime'],
    },
  },
];

export interface ExecutedToolAction {
  tool: string;
  summary: string;
  mutated: boolean;
}

export async function executeLifeOSTool(
  userId: number,
  name: string,
  args: Record<string, unknown>
): Promise<{ result: unknown; actionRecord: ExecutedToolAction }> {
  switch (name) {
    case 'get_tasks': {
      let rows = await listUserTasks(userId);
      const status = typeof args.status === 'string' ? args.status : undefined;
      const priority = typeof args.priority === 'string' ? args.priority : undefined;
      const projectId = typeof args.projectId === 'number' ? args.projectId : undefined;
      const onlyOverdue = Boolean(args.onlyOverdue);
      const now = new Date();

      if (status) rows = rows.filter((t) => t.status === status);
      if (priority) rows = rows.filter((t) => t.priority === priority);
      if (projectId !== undefined) rows = rows.filter((t) => t.projectId === projectId);
      if (onlyOverdue) {
        rows = rows.filter(
          (t) => t.status !== 'DONE' && t.dueDate && new Date(t.dueDate) < now
        );
      }

      return {
        result: { count: rows.length, tasks: rows },
        actionRecord: {
          tool: 'get_tasks',
          summary: `Inspected ${rows.length} task${rows.length === 1 ? '' : 's'}`,
          mutated: false,
        },
      };
    }

    case 'get_projects': {
      let rows = await listUserProjects(userId);
      const status = typeof args.status === 'string' ? args.status : undefined;
      if (status) rows = rows.filter((p) => p.status === status);
      return {
        result: { count: rows.length, projects: rows },
        actionRecord: {
          tool: 'get_projects',
          summary: `Reviewed ${rows.length} project${rows.length === 1 ? '' : 's'}`,
          mutated: false,
        },
      };
    }

    case 'get_goals': {
      const rows = await listUserGoals(userId);
      return {
        result: { count: rows.length, goals: rows },
        actionRecord: {
          tool: 'get_goals',
          summary: `Reviewed ${rows.length} goal${rows.length === 1 ? '' : 's'}`,
          mutated: false,
        },
      };
    }

    case 'get_calendar_events': {
      const rows = await listCalendarEventsRaw(userId);
      return {
        result: { count: rows.length, events: rows },
        actionRecord: {
          tool: 'get_calendar_events',
          summary: `Checked ${rows.length} calendar event${rows.length === 1 ? '' : 's'}`,
          mutated: false,
        },
      };
    }

    case 'create_task': {
      const title = String(args.title || '').trim();
      if (!title) {
        return {
          result: { error: 'Task title is required' },
          actionRecord: { tool: 'create_task', summary: 'Failed: missing title', mutated: false },
        };
      }
      const created = await createUserTask(userId, {
        title,
        description: typeof args.description === 'string' ? args.description : undefined,
        priority: (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(String(args.priority))
          ? String(args.priority)
          : 'MEDIUM') as TaskPriority,
        dueDate: typeof args.dueDate === 'string' && args.dueDate ? args.dueDate : null,
        scheduledStart:
          typeof args.scheduledStart === 'string' && args.scheduledStart
            ? args.scheduledStart
            : null,
        estimatedMinutes:
          typeof args.estimatedMinutes === 'number' ? args.estimatedMinutes : 30,
        projectId: typeof args.projectId === 'number' ? args.projectId : null,
        goalId: typeof args.goalId === 'number' ? args.goalId : null,
        tagNames: Array.isArray(args.tagNames)
          ? args.tagNames.map((t) => String(t))
          : undefined,
      });
      return {
        result: { created },
        actionRecord: {
          tool: 'create_task',
          summary: `Created task "${created.title}"`,
          mutated: true,
        },
      };
    }

    case 'update_task': {
      const taskId = Number(args.taskId);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        return {
          result: { error: 'Valid numeric taskId is required' },
          actionRecord: { tool: 'update_task', summary: 'Invalid taskId', mutated: false },
        };
      }
      const updated = await updateUserTask(userId, taskId, {
        title: typeof args.title === 'string' ? args.title : undefined,
        status: (['TODO', 'IN_PROGRESS', 'DONE'].includes(String(args.status))
          ? String(args.status)
          : undefined) as TaskStatus | undefined,
        priority: (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(String(args.priority))
          ? String(args.priority)
          : undefined) as TaskPriority | undefined,
        dueDate:
          args.dueDate === ''
            ? null
            : typeof args.dueDate === 'string'
              ? args.dueDate
              : undefined,
        estimatedMinutes:
          typeof args.estimatedMinutes === 'number' ? args.estimatedMinutes : undefined,
        projectId: typeof args.projectId === 'number' ? args.projectId : undefined,
      });
      if (!updated) {
        return {
          result: { error: `Task #${taskId} not found` },
          actionRecord: { tool: 'update_task', summary: `Task #${taskId} not found`, mutated: false },
        };
      }
      return {
        result: { updated },
        actionRecord: {
          tool: 'update_task',
          summary: `Updated task "${updated.title}"`,
          mutated: true,
        },
      };
    }

    case 'complete_task': {
      const taskId = Number(args.taskId);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        return {
          result: { error: 'Valid positive integer taskId is required' },
          actionRecord: { tool: 'complete_task', summary: 'Invalid taskId', mutated: false },
        };
      }
      const updated = await updateUserTask(userId, taskId, {
        status: 'DONE',
        actualMinutes: typeof args.actualMinutes === 'number' ? args.actualMinutes : undefined,
      });
      if (!updated) {
        return {
          result: { error: `Task #${taskId} not found` },
          actionRecord: {
            tool: 'complete_task',
            summary: `Task #${taskId} not found`,
            mutated: false,
          },
        };
      }
      return {
        result: { completed: updated },
        actionRecord: {
          tool: 'complete_task',
          summary: `Completed "${updated.title}"`,
          mutated: true,
        },
      };
    }

    case 'create_project': {
      const nameVal = String(args.name || '').trim();
      if (!nameVal) {
        return {
          result: { error: 'Project name is required' },
          actionRecord: { tool: 'create_project', summary: 'Missing name', mutated: false },
        };
      }
      const created = await createUserProject(userId, {
        name: nameVal,
        description: typeof args.description === 'string' ? args.description : '',
        deadline: typeof args.deadline === 'string' && args.deadline ? args.deadline : null,
        color: typeof args.color === 'string' ? args.color : '#3B82F6',
      });
      return {
        result: { created },
        actionRecord: {
          tool: 'create_project',
          summary: `Created project "${created.name}"`,
          mutated: true,
        },
      };
    }

    case 'update_project': {
      const projectId = Number(args.projectId);
      if (!Number.isInteger(projectId) || projectId <= 0) {
        return {
          result: { error: 'Valid positive integer projectId is required' },
          actionRecord: { tool: 'update_project', summary: 'Invalid projectId', mutated: false },
        };
      }
      const updated = await updateUserProject(userId, projectId, {
        name: typeof args.name === 'string' ? args.name : undefined,
        description: typeof args.description === 'string' ? args.description : undefined,
        status: ['ACTIVE', 'PAUSED', 'COMPLETED', 'ARCHIVED'].includes(String(args.status))
          ? String(args.status)
          : undefined,
        deadline:
          typeof args.deadline === 'string' && args.deadline ? args.deadline : undefined,
        notes: typeof args.notes === 'string' ? args.notes : undefined,
      });
      if (!updated) {
        return {
          result: { error: `Project #${projectId} not found` },
          actionRecord: {
            tool: 'update_project',
            summary: `Project #${projectId} not found`,
            mutated: false,
          },
        };
      }
      return {
        result: { updated },
        actionRecord: {
          tool: 'update_project',
          summary: `Updated project "${updated.name}"`,
          mutated: true,
        },
      };
    }

    case 'create_goal': {
      const title = String(args.title || '').trim();
      if (!title) {
        return {
          result: { error: 'Goal title is required' },
          actionRecord: { tool: 'create_goal', summary: 'Missing goal title', mutated: false },
        };
      }
      const created = await createUserGoal(userId, {
        title,
        description: typeof args.description === 'string' ? args.description : '',
        category: typeof args.category === 'string' ? args.category : 'Personal',
        targetDate: typeof args.targetDate === 'string' && args.targetDate ? args.targetDate : null,
        projectId: typeof args.projectId === 'number' ? args.projectId : null,
        milestones: Array.isArray(args.milestones)
          ? args.milestones.map((m) => String(m))
          : undefined,
      });
      return {
        result: { created },
        actionRecord: {
          tool: 'create_goal',
          summary: `Created goal "${created.title}"`,
          mutated: true,
        },
      };
    }

    case 'create_calendar_event': {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const startTime = String(args.startTime || '');
      const endTime = String(args.endTime || '');
      const startParsed = new Date(startTime);
      const endParsed = new Date(endTime);
      if (
        !title ||
        title.length > 200 ||
        Number.isNaN(startParsed.getTime()) ||
        Number.isNaN(endParsed.getTime())
      ) {
        return {
          result: { error: 'A title and valid ISO 8601 startTime and endTime are required' },
          actionRecord: { tool: 'create_calendar_event', summary: 'Invalid event input', mutated: false },
        };
      }
      const safeEnd =
        endParsed.getTime() <= startParsed.getTime()
          ? new Date(startParsed.getTime() + 60 * 60000).toISOString()
          : endTime;
      const created = await createCalendarEventRaw(userId, {
        title,
        description:
          typeof args.description === 'string' ? args.description.slice(0, 5000) : '',
        startTime,
        endTime: safeEnd,
        location: typeof args.location === 'string' ? args.location : '',
      });
      return {
        result: { created },
        actionRecord: {
          tool: 'create_calendar_event',
          summary: `Scheduled "${created.title}"`,
          mutated: true,
        },
      };
    }

    default:
      return {
        result: { error: `Unknown tool: ${name}` },
        actionRecord: { tool: name, summary: `Unknown tool ${name}`, mutated: false },
      };
  }
}
