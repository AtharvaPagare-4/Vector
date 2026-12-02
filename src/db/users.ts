import { eq } from 'drizzle-orm';
import { db } from './index.ts';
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
  users,
} from './schema.ts';

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  avatarUrl?: string
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email },
      })
      .returning();

    const user = result[0];
    const fallbackName = displayName?.trim() || email.split('@')[0] || 'User';

    const insertedProfile = await db
      .insert(profiles)
      .values({
        userId: user.id,
        displayName: fallbackName,
        avatarUrl: avatarUrl || null,
      })
      .onConflictDoNothing({ target: profiles.userId })
      .returning();

    if (insertedProfile.length > 0) {
      await seedInitialWorkspace(user.id, fallbackName);
    }

    return user;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

async function seedInitialWorkspace(userId: number, displayName: string) {
  try {
    if (process.env.SEED_DEMO_WORKSPACE !== 'true') {
      await db.transaction(async (tx) => {
        const [starterTask] = await tx
          .insert(tasks)
          .values({
            userId,
            title: 'Plan your first task',
            description: 'Add a clear next action to get started with your workspace.',
            status: 'TODO',
            priority: 'MEDIUM',
            estimatedMinutes: 30,
            position: 1,
          })
          .returning();
        await tx.insert(activityLog).values({
          userId,
          entityType: 'task',
          entityId: starterTask.id,
          action: 'workspace_initialized',
          summary: `Initialized LifeOS workspace for ${displayName}`,
        });
      });
      return;
    }

    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(now.getDate() + 1);
    tomorrow.setHours(19, 0, 0, 0);

    const inTwoDays = new Date(now);
    inTwoDays.setDate(now.getDate() + 2);
    inTwoDays.setHours(17, 0, 0, 0);

    const nextWeek = new Date(now);
    nextWeek.setDate(now.getDate() + 7);
    nextWeek.setHours(18, 0, 0, 0);

    const twoWeeks = new Date(now);
    twoWeeks.setDate(now.getDate() + 14);
    twoWeeks.setHours(18, 0, 0, 0);

    const todayEvening = new Date(now);
    todayEvening.setHours(Math.min(22, Math.max(now.getHours() + 1, 18)), 0, 0, 0);

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    yesterday.setHours(16, 0, 0, 0);

    const insertedProjects = await db
      .insert(projects)
      .values([
        {
          userId,
          name: 'Yugaantar',
          description: 'Flagship tech & innovation summit outreach, sponsorships, and stage logistics.',
          icon: 'compass',
          color: '#3B82F6',
          status: 'ACTIVE',
          deadline: nextWeek,
          notes: 'Focus this week: finalize tier-1 sponsor deck and confirm keynote audio check.',
        },
        {
          userId,
          name: 'Portfolio 2026',
          description: 'Minimalist developer portfolio featuring case studies, benchmarks, and writing.',
          icon: 'layers',
          color: '#10B981',
          status: 'ACTIVE',
          deadline: twoWeeks,
          notes: 'Keep layout typographic and fast. Target sub-40KB initial JS payload.',
        },
        {
          userId,
          name: 'Systems Mastery',
          description: 'Deepening C++ concurrency, lock-free structures, and distributed systems architecture.',
          icon: 'cpu',
          color: '#F59E0B',
          status: 'ACTIVE',
          deadline: twoWeeks,
          notes: 'Practice 60 minutes every weekday evening.',
        },
      ])
      .returning();

    const [yugaantar, portfolio, systems] = insertedProjects;

    await db.insert(projectMembers).values(
      insertedProjects.map((p) => ({
        projectId: p.id,
        userId,
        role: 'OWNER',
      }))
    );

    const insertedGoals = await db
      .insert(goals)
      .values([
        {
          userId,
          title: 'Become strong in C++ & Systems Design',
          description: 'Master memory models, modern C++20 patterns, and distributed consensus fundamentals.',
          category: 'Engineering',
          targetDate: twoWeeks,
          progress: 40,
          projectId: systems.id,
          status: 'ACTIVE',
        },
        {
          userId,
          title: 'Ship flagship developer portfolio',
          description: 'Launch interactive portfolio with 3 architectural case studies and technical blog.',
          category: 'Career',
          targetDate: twoWeeks,
          progress: 50,
          projectId: portfolio.id,
          status: 'ACTIVE',
        },
      ])
      .returning();

    const [cppGoal, portfolioGoal] = insertedGoals;

    await db.insert(goalMilestones).values([
      { goalId: cppGoal.id, userId, title: 'Complete smart pointers & move semantics drill', completed: true, sortOrder: 1 },
      { goalId: cppGoal.id, userId, title: 'Implement thread-safe LRU cache', completed: true, sortOrder: 2 },
      { goalId: cppGoal.id, userId, title: 'Build Raft consensus toy simulator', completed: false, sortOrder: 3 },
      { goalId: cppGoal.id, userId, title: 'Document 5 system design case studies', completed: false, sortOrder: 4 },
      { goalId: portfolioGoal.id, userId, title: 'Design grid & typographic system', completed: true, sortOrder: 1 },
      { goalId: portfolioGoal.id, userId, title: 'Build interactive project showcase', completed: false, sortOrder: 2 },
    ]);

    const insertedTags = await db
      .insert(tags)
      .values([
        { userId, name: 'Deep Work', color: '#3B82F6' },
        { userId, name: 'Outreach', color: '#10B981' },
        { userId, name: 'Study', color: '#F59E0B' },
      ])
      .returning();

    const insertedTasks = await db
      .insert(tasks)
      .values([
        {
          userId,
          projectId: yugaantar.id,
          title: 'Finish sponsorship proposal',
          description: 'Finalize Platinum & Gold tier ROI breakdown and deliverables table for prospective partners.',
          status: 'TODO',
          priority: 'HIGH',
          dueDate: tomorrow,
          scheduledStart: todayEvening,
          estimatedMinutes: 90,
          notes: 'Double check deliverables matrix on slide 6.',
          position: 1,
        },
        {
          userId,
          projectId: yugaantar.id,
          title: 'Follow up with cloud partner leads',
          description: 'Send personalized follow-up notes to 4 engineering VPs from last week.',
          status: 'IN_PROGRESS',
          priority: 'URGENT',
          dueDate: todayEvening,
          estimatedMinutes: 35,
          notes: 'Include updated attendee projection numbers.',
          position: 2,
        },
        {
          userId,
          projectId: portfolio.id,
          goalId: portfolioGoal.id,
          title: 'Redesign homepage hero & case study index',
          description: 'Implement tight editorial spacing and responsive project rows.',
          status: 'TODO',
          priority: 'MEDIUM',
          dueDate: inTwoDays,
          estimatedMinutes: 75,
          position: 3,
        },
        {
          userId,
          projectId: systems.id,
          goalId: cppGoal.id,
          title: 'Implement C++ lock-free ring buffer exercise',
          description: 'Practice atomic acquire/release memory ordering with unit benchmarks.',
          status: 'TODO',
          priority: 'HIGH',
          dueDate: tomorrow,
          estimatedMinutes: 60,
          position: 4,
        },
        {
          userId,
          projectId: yugaantar.id,
          title: 'Confirm AV vendor stage specs',
          description: 'Verify dual 4K projector input requirements and wireless mic frequencies.',
          status: 'DONE',
          priority: 'MEDIUM',
          dueDate: yesterday,
          estimatedMinutes: 30,
          actualMinutes: 25,
          completedAt: yesterday,
          position: 5,
        },
        {
          userId,
          projectId: portfolio.id,
          goalId: portfolioGoal.id,
          title: 'Audit Lighthouse performance & fonts',
          description: 'Ensure zero layout shift and preload display fonts.',
          status: 'DONE',
          priority: 'LOW',
          dueDate: yesterday,
          estimatedMinutes: 40,
          actualMinutes: 35,
          completedAt: yesterday,
          position: 6,
        },
      ])
      .returning();

    if (insertedTasks.length > 0 && insertedTags.length >= 3) {
      await db.insert(taskTags).values([
        { taskId: insertedTasks[0].id, tagId: insertedTags[1].id },
        { taskId: insertedTasks[1].id, tagId: insertedTags[1].id },
        { taskId: insertedTasks[2].id, tagId: insertedTags[0].id },
        { taskId: insertedTasks[3].id, tagId: insertedTags[2].id },
      ]);
    }

    const blockStart = new Date(now);
    blockStart.setHours(10, 0, 0, 0);
    const blockEnd = new Date(now);
    blockEnd.setHours(11, 30, 0, 0);

    const reviewStart = new Date(tomorrow);
    reviewStart.setHours(14, 0, 0, 0);
    const reviewEnd = new Date(tomorrow);
    reviewEnd.setHours(15, 0, 0, 0);

    await db.insert(calendarEvents).values([
      {
        userId,
        title: 'Deep Focus: Architecture & Writing',
        description: 'Protected morning focus block for high-leverage deliverables.',
        startTime: blockStart,
        endTime: blockEnd,
        allDay: false,
        location: 'Workspace',
        provider: 'local',
        color: '#3B82F6',
      },
      {
        userId,
        title: 'Yugaantar Sponsor Sync',
        description: 'Weekly alignment on sponsorship pipeline and venue logistics.',
        startTime: reviewStart,
        endTime: reviewEnd,
        allDay: false,
        location: 'Google Meet',
        provider: 'local',
        color: '#10B981',
      },
    ]);

    await db.insert(activityLog).values({
      userId,
      entityType: 'project',
      entityId: yugaantar.id,
      action: 'workspace_initialized',
      summary: `Initialized LifeOS workspace for ${displayName}`,
    });
  } catch (error) {
    console.error('Failed to seed initial workspace:', error);
  }
}
