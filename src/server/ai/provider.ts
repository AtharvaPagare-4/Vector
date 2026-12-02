import { type Content, GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  getAnalyticsSummary,
  getUserProfile,
  listCalendarEventsRaw,
  listUserGoals,
  listUserProjects,
  listUserTasks,
} from '../repositories/lifeos.ts';
import {
  type ExecutedToolAction,
  executeLifeOSTool,
  lifeosToolDeclarations,
} from './tools.ts';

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
    priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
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
}

export interface ChatAssistantResponse {
  reply: string;
  executedActions: ExecutedToolAction[];
  didMutate: boolean;
}

export interface AIProvider {
  readonly name: string;
  generateBriefing(userId: number, displayName: string, nowIso: string): Promise<string>;
  recommendNextAction(userId: number, nowIso: string): Promise<NextActionRecommendation>;
  parseNaturalLanguageCommand(
    userId: number,
    input: string,
    nowIso: string
  ): Promise<ParsedNaturalLanguagePlan>;
  chatWithTools(
    userId: number,
    messages: ChatTurnMessage[],
    nowIso: string
  ): Promise<ChatAssistantResponse>;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const DEFAULT_MODEL = 'gemini-4-hydrogen';

function safeParseJson<T>(rawText: string | undefined, fallback: T): T {
  const cleaned = (rawText ?? '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

export function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'AI request failed');
  try {
    const parsed = JSON.parse(raw) as { error?: { code?: number; message?: string; status?: string } };
    if (parsed?.error?.message) {
      if (parsed.error.code === 400 || parsed.error.status === 'INVALID_ARGUMENT') {
        return 'Gemini API key is invalid. Please check your GEMINI_API_KEY in Settings > Secrets.';
      }
      if (parsed.error.code === 403 || parsed.error.status === 'PERMISSION_DENIED') {
        return 'Gemini API permission denied. Please verify your GEMINI_API_KEY in Settings > Secrets.';
      }
      if (parsed.error.code === 429 || parsed.error.status === 'RESOURCE_EXHAUSTED') {
        return 'Gemini API rate limit reached. Please retry in a moment or check your API quota.';
      }
      return parsed.error.message;
    }
  } catch {
    // not JSON, return original message
  }
  return raw;
}

export class GeminiAIProvider implements AIProvider {
  readonly name = 'gemini';

  async generateBriefing(
    userId: number,
    displayName: string,
    nowIso: string
  ): Promise<string> {
    const ai = getGeminiClient();
    const [allTasks, allProjects] = await Promise.all([
      listUserTasks(userId),
      listUserProjects(userId),
    ]);

    const openTasks = allTasks.filter((t) => t.status !== 'DONE');
    const context = {
      currentTime: nowIso,
      userName: displayName,
      openTaskCount: openTasks.length,
      tasks: openTasks.slice(0, 12).map((t) => ({
        title: t.title,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        estimatedMinutes: t.estimatedMinutes,
        project: allProjects.find((p) => p.id === t.projectId)?.name ?? null,
      })),
    };

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: `Summarize today's workload in 1-2 crisp, calm sentences for ${displayName}. Mention how many important tasks need attention and highlight the highest priority or most urgent deadline. Do not use exclamation marks or hype. Context:\n${JSON.stringify(context)}`,
      config: {
        systemInstruction:
          'You are the briefing engine inside LifeOS, a calm, high-precision personal command center. Write concise, factual plain text (max 35 words).',
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    return (
      response.text?.trim() ||
      `You have ${openTasks.length} open tasks queued. Focus on your highest-priority deliverables first.`
    );
  }

  async recommendNextAction(
    userId: number,
    nowIso: string
  ): Promise<NextActionRecommendation> {
    const ai = getGeminiClient();
    const [allTasks, allProjects, events, profile] = await Promise.all([
      listUserTasks(userId),
      listUserProjects(userId),
      listCalendarEventsRaw(userId),
      getUserProfile(userId),
    ]);

    const openTasks = allTasks.filter((t) => t.status !== 'DONE');
    if (openTasks.length === 0) {
      return {
        recommendedTaskId: null,
        title: 'All clear for now',
        metaSummary: '0 pending tasks · Inbox zero',
        reason:
          'Every active task is marked done. Use this window to review weekly goals or plan tomorrow.',
        suggestedDurationMinutes: 15,
        runnerUpIds: [],
      };
    }

    const context = {
      currentTime: nowIso,
      timezone: profile?.timezone ?? 'UTC',
      workdayStart: profile?.workdayStart ?? '09:00',
      workdayEnd: profile?.workdayEnd ?? '18:00',
      openTasks: openTasks.map((t) => ({
        id: t.id,
        title: t.title,
        priority: t.priority,
        status: t.status,
        dueDate: t.dueDate,
        estimatedMinutes: t.estimatedMinutes,
        projectName: allProjects.find((p) => p.id === t.projectId)?.name ?? null,
        projectDeadline: allProjects.find((p) => p.id === t.projectId)?.deadline ?? null,
      })),
      upcomingCalendarEvents: events
        .filter((e) => new Date(e.endTime) >= new Date(nowIso))
        .slice(0, 8)
        .map((e) => ({
          title: e.title,
          startTime: e.startTime,
          endTime: e.endTime,
        })),
    };

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: `Analyze the current time, the user's timezone and workday, calendar commitments, task deadlines, priorities, estimated durations, and project deadlines. Pick the single best task to execute right now, respecting the user's available work time.\n\nData:\n${JSON.stringify(context)}`,
      config: {
        systemInstruction:
          'You are LifeOS execution strategist. Select the single best open task ID from openTasks. Provide crisp reasoning grounded in deadlines, priority, and available time.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            recommendedTaskId: { type: Type.INTEGER },
            title: { type: Type.STRING },
            metaSummary: {
              type: Type.STRING,
              description:
                'Short single line like: High priority · Due tomorrow · ~90 minutes',
            },
            reason: {
              type: Type.STRING,
              description: '2 concise sentences explaining why this is the best next move.',
            },
            suggestedDurationMinutes: { type: Type.INTEGER },
            runnerUpIds: {
              type: Type.ARRAY,
              items: { type: Type.INTEGER },
            },
          },
          required: [
            'recommendedTaskId',
            'title',
            'metaSummary',
            'reason',
            'suggestedDurationMinutes',
          ],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = safeParseJson<Partial<NextActionRecommendation>>(response.text, {});
    const selectedTask = openTasks.find(
      (task) => task.id === parsed.recommendedTaskId
    ) ?? openTasks[0];
    const openTaskIds = new Set(openTasks.map((task) => task.id));
    return {
      recommendedTaskId: selectedTask.id,
      title: selectedTask.title,
      metaSummary:
        parsed.metaSummary ||
        `${selectedTask.priority} priority · ~${selectedTask.estimatedMinutes} minutes`,
      reason:
        parsed.reason ||
        'Selected based on priority weight, upcoming deadline, and current schedule availability.',
      suggestedDurationMinutes:
        Number.isFinite(parsed.suggestedDurationMinutes) &&
        parsed.suggestedDurationMinutes! > 0
          ? Math.min(600, Math.round(parsed.suggestedDurationMinutes!))
          : selectedTask.estimatedMinutes || 30,
      runnerUpIds: Array.isArray(parsed.runnerUpIds)
        ? [...new Set(
            parsed.runnerUpIds.filter(
              (id) => Number.isInteger(id) && openTaskIds.has(id) && id !== selectedTask.id
            )
          )].slice(0, 3)
        : [],
    };
  }

  async parseNaturalLanguageCommand(
    userId: number,
    input: string,
    nowIso: string
  ): Promise<ParsedNaturalLanguagePlan> {
    const ai = getGeminiClient();
    const projectsList = await listUserProjects(userId);

    const context = {
      currentTime: nowIso,
      existingProjects: projectsList.map((p) => ({ id: p.id, name: p.name })),
      userInput: input,
    };

    const response = await ai.models.generateContent({
      model: DEFAULT_MODEL,
      contents: `Parse the natural language productivity command into structured LifeOS actions.\n\nContext:\n${JSON.stringify(context)}`,
      config: {
        systemInstruction: `You parse natural language commands into structured LifeOS actions.
Rules:
- Resolve relative dates ("tomorrow at 7 PM", "Friday", "every weekday at 8 PM") relative to currentTime. Return ISO 8601 strings.
- If the user asks to create a project and a task inside it (e.g. "Create a project called Portfolio and add redesign homepage"), return two actions: first CREATE_PROJECT, then CREATE_TASK referencing projectName.
- Match existing projectId and projectName if clearly identifiable from existingProjects.
- Set requiresConfirmation = true if any date, project, or recurring schedule has ambiguity, and explain clearly in ambiguityNote.
- Priority defaults to MEDIUM unless words like urgent/critical/asap (URGENT), important/deck/deadline (HIGH), or minor/later (LOW) appear.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            requiresConfirmation: { type: Type.BOOLEAN },
            ambiguityNote: { type: Type.STRING },
            actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  actionType: {
                    type: Type.STRING,
                    description: 'CREATE_TASK, CREATE_PROJECT, or CREATE_EVENT',
                  },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  priority: {
                    type: Type.STRING,
                    description: 'LOW, MEDIUM, HIGH, or URGENT',
                  },
                  dueDate: { type: Type.STRING, nullable: true },
                  startTime: { type: Type.STRING, nullable: true },
                  endTime: { type: Type.STRING, nullable: true },
                  estimatedMinutes: { type: Type.INTEGER },
                  projectId: { type: Type.INTEGER, nullable: true },
                  projectName: { type: Type.STRING, nullable: true },
                  tagNames: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['actionType', 'title', 'priority', 'estimatedMinutes'],
              },
            },
          },
          required: ['summary', 'requiresConfirmation', 'ambiguityNote', 'actions'],
        },
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const parsed = safeParseJson<Partial<ParsedNaturalLanguagePlan>>(response.text, {});
    return {
      summary: parsed.summary || `Create "${input}"`,
      requiresConfirmation: Boolean(parsed.requiresConfirmation),
      ambiguityNote: parsed.ambiguityNote || '',
      actions: Array.isArray(parsed.actions) ? parsed.actions : [],
    };
  }

  async chatWithTools(
    userId: number,
    messages: ChatTurnMessage[],
    nowIso: string
  ): Promise<ChatAssistantResponse> {
    const ai = getGeminiClient();
    const analytics = await getAnalyticsSummary(userId);

    const systemInstruction = `You are LifeOS AI, an intelligent personal productivity chief-of-staff.
Current local timestamp: ${nowIso}
User analytics snapshot: ${JSON.stringify(analytics.overview)}

Capabilities:
- You have direct structured tools to inspect tasks, projects, goals, and calendar events, and to create/update/complete tasks, projects, goals, and calendar events.
- Always inspect real user data using tools (get_tasks, get_projects, get_goals, get_calendar_events) before answering questions about priorities, schedules, progress, or productivity.
- When the user asks you to create, update, schedule, or complete items, invoke the corresponding mutation tool directly and confirm the concrete change with exact titles, dates, and IDs.
- Keep responses sharp, scannable, and structured with clean bullet points. Avoid fluff.`;

    const contents: Content[] = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const executedActions: ExecutedToolAction[] = [];
    let didMutate = false;

    const tools = [{ functionDeclarations: lifeosToolDeclarations }];

    for (let step = 0; step < 5; step++) {
      const response = await ai.models.generateContent({
        model: DEFAULT_MODEL,
        contents,
        config: {
          systemInstruction,
          tools,
        },
      });

      const functionCalls = response.functionCalls;
      const modelContent = response.candidates?.[0]?.content;

      if (!functionCalls || functionCalls.length === 0) {
        return {
          reply:
            response.text?.trim() ||
            'I reviewed your workspace. Let me know if you want to schedule or adjust any tasks.',
          executedActions,
          didMutate,
        };
      }

      if (modelContent) {
        contents.push(modelContent);
      }

      const functionResponseParts = [];
      for (const call of functionCalls) {
        const callName = call.name || '';
        const callArgs = (call.args ?? {}) as Record<string, unknown>;
        const { result, actionRecord } = await executeLifeOSTool(
          userId,
          callName,
          callArgs
        );
        executedActions.push(actionRecord);
        if (actionRecord.mutated) didMutate = true;

        functionResponseParts.push({
          functionResponse: {
            id: call.id,
            name: callName,
            response: { result },
          },
        });
      }

      contents.push({
        role: 'user',
        parts: functionResponseParts,
      });
    }

    return {
      reply: 'Completed the requested workspace operations.',
      executedActions,
      didMutate,
    };
  }
}

export const aiProvider: AIProvider = new GeminiAIProvider();
