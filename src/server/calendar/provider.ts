import {
  createCalendarEventRaw,
  deleteCalendarEventRaw,
  listCalendarEventsRaw,
  updateCalendarEventRaw,
} from '../repositories/lifeos.ts';

export interface CalendarEventRecord {
  id: number;
  userId: number;
  title: string;
  description: string;
  startTime: Date;
  endTime: Date;
  allDay: boolean;
  location: string;
  provider: string;
  externalId: string | null;
  color: string;
  createdAt: Date;
}

export interface CreateCalendarEventDTO {
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  allDay?: boolean;
  location?: string;
  color?: string;
}

export interface CalendarProviderStatus {
  provider: 'local' | 'google';
  connected: boolean;
  accountEmail?: string;
  capabilities: string[];
  setupNote?: string;
}

export interface CalendarProvider {
  readonly id: 'local' | 'google';
  listEvents(userId: number): Promise<CalendarEventRecord[]>;
  createEvent(userId: number, input: CreateCalendarEventDTO): Promise<CalendarEventRecord>;
  updateEvent(
    userId: number,
    eventId: number,
    input: Partial<CreateCalendarEventDTO>
  ): Promise<CalendarEventRecord | null>;
  deleteEvent(userId: number, eventId: number): Promise<boolean>;
  getStatus(userId: number): Promise<CalendarProviderStatus>;
}

export class LocalCalendarProvider implements CalendarProvider {
  readonly id = 'local' as const;

  async listEvents(userId: number): Promise<CalendarEventRecord[]> {
    return listCalendarEventsRaw(userId);
  }

  async createEvent(
    userId: number,
    input: CreateCalendarEventDTO
  ): Promise<CalendarEventRecord> {
    return createCalendarEventRaw(userId, input);
  }

  async updateEvent(
    userId: number,
    eventId: number,
    input: Partial<CreateCalendarEventDTO>
  ): Promise<CalendarEventRecord | null> {
    return updateCalendarEventRaw(userId, eventId, input);
  }

  async deleteEvent(userId: number, eventId: number): Promise<boolean> {
    const deleted = await deleteCalendarEventRaw(userId, eventId);
    return Boolean(deleted);
  }

  async getStatus(): Promise<CalendarProviderStatus> {
    return {
      provider: 'local',
      connected: true,
      capabilities: ['create', 'update', 'delete', 'task-deadlines'],
    };
  }
}

/**
 * Clean adapter interface for future Google Calendar OAuth integration.
 * No credentials are hardcoded; OAuth tokens are supplied at runtime when enabled.
 */
export class GoogleCalendarProvider implements CalendarProvider {
  readonly id = 'google' as const;

  async listEvents(): Promise<CalendarEventRecord[]> {
    return [];
  }

  async createEvent(): Promise<CalendarEventRecord> {
    throw new Error('Google Calendar OAuth is not connected.');
  }

  async updateEvent(): Promise<CalendarEventRecord | null> {
    throw new Error('Google Calendar OAuth is not connected.');
  }

  async deleteEvent(): Promise<boolean> {
    throw new Error('Google Calendar OAuth is not connected.');
  }

  async getStatus(): Promise<CalendarProviderStatus> {
    return {
      provider: 'google',
      connected: false,
      capabilities: ['two-way-sync', 'free-busy', 'external-events'],
      setupNote:
        'Connect Google Calendar OAuth scopes in Settings when ready to sync external events.',
    };
  }
}

export const localCalendarProvider = new LocalCalendarProvider();
export const googleCalendarProvider = new GoogleCalendarProvider();
