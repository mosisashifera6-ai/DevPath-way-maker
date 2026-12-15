import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  aiConversations,
  aiMessages,
  aiUsage,
  auditLogs,
  careerCategories,
  careerPrepChecklist,
  careers,
  certifications,
  communityPosts,
  communityReplies,
  dailyStudyLogs,
  learningModules,
  learningPaths,
  lessons,
  opportunities,
  planConfigs,
  profiles,
  projectProgress,
  projects,
  reports,
  resources,
  savedOpportunities,
  savedResources,
  skills,
  studyPlans,
  studyTasks,
  subscriptions,
  techChannels,
  translations,
  userAchievements,
  userProgress,
  userRoadmaps,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { generateMentorReply } from './src/lib/gemini-mentor.ts';

dotenv.config();

const ADMIN_ROLES = new Set([
  'super_admin',
  'content_manager',
  'resource_reviewer',
  'opportunity_reviewer',
  'translator',
  'moderator',
]);

const INITIAL_SUPER_ADMIN_EMAIL = 'mosisashifera0@gmail.com';

// Simple sliding-window rate limiter per user/IP
const rateBucket = new Map<string, number[]>();
function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const timestamps = (rateBucket.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxRequests) {
    rateBucket.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBucket.set(key, timestamps);
  return true;
}

function isSafeExternalUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function getOrCreateProfile(uid: string, email: string, name?: string, picture?: string) {
  const isInitialAdmin = email.toLowerCase() === INITIAL_SUPER_ADMIN_EMAIL;
  const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);
  if (existing[0]) {
    if (isInitialAdmin && existing[0].role === 'learner') {
      const [promoted] = await db
        .update(profiles)
        .set({ role: 'super_admin', updatedAt: new Date() })
        .where(eq(profiles.id, existing[0].id))
        .returning();
      return promoted;
    }
    return existing[0];
  }

  const [created] = await db
    .insert(profiles)
    .values({
      uid,
      email,
      fullName: name || email.split('@')[0] || 'Learner',
      avatarUrl: picture || '',
      role: isInitialAdmin ? 'super_admin' : 'learner',
    })
    .onConflictDoUpdate({
      target: profiles.uid,
      set: { email, updatedAt: new Date() },
    })
    .returning();

  await db
    .insert(subscriptions)
    .values({
      userId: created.id,
      plan: 'free',
      status: 'active',
      monthlyPriceUsd: 0,
      providerNote: 'Free learner tier active',
    })
    .onConflictDoNothing();

  return created;
}

async function writeAuditLog(
  actorUserId: number | null,
  actorEmail: string,
  action: string,
  targetEntity: string,
  targetId: string,
  details: Record<string, unknown> = {},
) {
  await db.insert(auditLogs).values({
    actorUserId,
    actorEmail,
    action,
    targetEntity,
    targetId,
    details,
  });
}

async function requireAdmin(req: AuthRequest, res: express.Response, allowedRoles?: string[]) {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required' });
    return null;
  }
  const profile = await getOrCreateProfile(
    req.user.uid,
    req.user.email ?? '',
    typeof req.user.name === 'string' ? req.user.name : undefined,
  );
  if (!ADMIN_ROLES.has(profile.role)) {
    res.status(403).json({ error: 'Forbidden: Administrator role required' });
    return null;
  }
  if (allowedRoles && profile.role !== 'super_admin' && !allowedRoles.includes(profile.role)) {
    res.status(403).json({ error: 'Forbidden: Insufficient permissions for this admin action' });
    return null;
  }
  return profile;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'devpath-ai' });
  });

  // Public Catalog Endpoint
  app.get('/api/catalog', async (_req, res) => {
    try {
      await ensureSeeded();
      const [
        categoriesList,
        careersList,
        skillsList,
        pathsList,
        modulesList,
        lessonsList,
        resourcesList,
        projectsList,
        opportunitiesList,
        plansList,
        translationOverrides,
        certificationsList,
        channelsList,
      ] = await Promise.all([
        db.select().from(careerCategories).orderBy(asc(careerCategories.sortOrder)),
        db.select().from(careers).orderBy(asc(careers.id)),
        db.select().from(skills).orderBy(asc(skills.name)),
        db.select().from(learningPaths).orderBy(asc(learningPaths.id)),
        db.select().from(learningModules).orderBy(asc(learningModules.sortOrder)),
        db.select().from(lessons).orderBy(asc(lessons.sortOrder)),
        db.select().from(resources).orderBy(asc(resources.id)),
        db.select().from(projects).orderBy(asc(projects.id)),
        db.select().from(opportunities).orderBy(asc(opportunities.isExpired), desc(opportunities.id)),
        db.select().from(planConfigs).orderBy(asc(planConfigs.monthlyPriceUsd)),
        db.select().from(translations),
        db.select().from(certifications).orderBy(asc(certifications.id)),
        db.select().from(techChannels).orderBy(asc(techChannels.id)),
      ]);

      const lessonsByModule = new Map<number, typeof lessonsList>();
      for (const lesson of lessonsList) {
        const arr = lessonsByModule.get(lesson.moduleId) ?? [];
        arr.push(lesson);
        lessonsByModule.set(lesson.moduleId, arr);
      }

      const modulesByPath = new Map<number, (typeof modulesList[number] & { lessons: typeof lessonsList })[]>();
      for (const mod of modulesList) {
        const arr = modulesByPath.get(mod.pathId) ?? [];
        arr.push({ ...mod, lessons: lessonsByModule.get(mod.id) ?? [] });
        modulesByPath.set(mod.pathId, arr);
      }

      const hydratedPaths = pathsList.map((p) => ({
        ...p,
        modules: modulesByPath.get(p.id) ?? [],
      }));

      const transMap: Record<string, Record<string, string>> = { en: {}, om: {}, am: {} };
      for (const row of translationOverrides) {
        if (!transMap[row.locale]) transMap[row.locale] = {};
        transMap[row.locale][row.key] = row.value;
      }

      res.json({
        categories: categoriesList,
        careers: careersList,
        skills: skillsList,
        learningPaths: hydratedPaths,
        resources: resourcesList,
        projects: projectsList,
        opportunities: opportunitiesList,
        plans: plansList,
        translations: transMap,
        certifications: certificationsList,
        techChannels: channelsList,
      });
    } catch (error) {
      console.error('Catalog query failed:', error);
      res.status(500).json({ error: 'Unable to load learning catalog. Please try again.' });
    }
  });

  // Current Authenticated Profile & Subscription
  app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const profile = await getOrCreateProfile(
        req.user!.uid,
        req.user!.email ?? '',
        typeof req.user!.name === 'string' ? req.user!.name : undefined,
        typeof req.user!.picture === 'string' ? req.user!.picture : undefined,
      );
      const [sub] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, profile.id))
        .limit(1);
      const today = new Date().toISOString().slice(0, 10);
      const [usage] = await db
        .select()
        .from(aiUsage)
        .where(and(eq(aiUsage.userId, profile.id), eq(aiUsage.usageDate, today)))
        .limit(1);
      const [planConfig] = await db
        .select()
        .from(planConfigs)
        .where(eq(planConfigs.planKey, sub?.plan ?? 'free'))
        .limit(1);

      res.json({
        profile,
        subscription: sub ?? { plan: 'free', status: 'active', monthlyPriceUsd: 0 },
        aiQuota: {
          usedToday: usage?.messageCount ?? 0,
          dailyLimit: planConfig?.dailyAiLimit ?? 10,
        },
      });
    } catch (error) {
      console.error('Failed to fetch user profile:', error);
      res.status(500).json({ error: 'Failed to load profile' });
    }
  });

  const updateProfileSchema = z.object({
    fullName: z.string().min(1).max(120).optional(),
    preferredLanguage: z.enum(['en', 'om', 'am']).optional(),
    experienceLevel: z.enum(['beginner', 'intermediate', 'advanced', 'professional']).optional(),
    dailyStudyMinutes: z.number().int().min(15).max(480).optional(),
    weeklyStudyDays: z.number().int().min(1).max(7).optional(),
    learningPreferences: z.array(z.string().max(60)).max(10).optional(),
    currentSkills: z.array(z.string().max(80)).max(30).optional(),
    techInterests: z.array(z.string().max(80)).max(15).optional(),
    careerObjective: z.string().max(500).optional(),
    selectedCareerSlug: z.string().max(120).optional(),
    onboardingCompleted: z.boolean().optional(),
    privacyPublicProfile: z.boolean().optional(),
    bio: z.string().max(500).optional(),
    githubHandle: z.string().max(80).optional(),
    linkedinUrl: z.string().max(200).optional(),
    portfolioUrl: z.string().max(250).optional(),
    telegramHandle: z.string().max(80).optional(),
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid profile update input' });
        return;
      }
      if (parsed.data.linkedinUrl && parsed.data.linkedinUrl.trim() && !isSafeExternalUrl(parsed.data.linkedinUrl)) {
        res.status(400).json({ error: 'LinkedIn URL must start with https:// or http://' });
        return;
      }
      if (parsed.data.portfolioUrl && parsed.data.portfolioUrl.trim() && !isSafeExternalUrl(parsed.data.portfolioUrl)) {
        res.status(400).json({ error: 'Portfolio URL must start with https:// or http://' });
        return;
      }
      const existing = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [updated] = await db
        .update(profiles)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(profiles.id, existing.id))
        .returning();
      res.json({ profile: updated });
    } catch (error) {
      console.error('Failed to update profile:', error);
      res.status(500).json({ error: 'Failed to update profile' });
    }
  });

  // Personalized Roadmap & Study Schedule Generation
  const generateRoadmapSchema = z.object({
    careerSlug: z.string().min(1).max(120),
    dailyMinutes: z.number().int().min(15).max(360).optional(),
  });

  app.post('/api/roadmaps/generate', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const parsed = generateRoadmapSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid roadmap parameters' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [career] = await db
        .select()
        .from(careers)
        .where(eq(careers.slug, parsed.data.careerSlug))
        .limit(1);
      if (!career) {
        res.status(404).json({ error: 'Selected career not found' });
        return;
      }
      const [pathRow] = await db
        .select()
        .from(learningPaths)
        .where(eq(learningPaths.careerId, career.id))
        .limit(1);
      if (!pathRow) {
        res.status(404).json({ error: 'No learning path configured for this career' });
        return;
      }

      const targetDailyMinutes = parsed.data.dailyMinutes ?? profile.dailyStudyMinutes ?? 60;

      // Update profile selection
      await db
        .update(profiles)
        .set({
          selectedCareerSlug: career.slug,
          dailyStudyMinutes: targetDailyMinutes,
          onboardingCompleted: true,
          updatedAt: new Date(),
        })
        .where(eq(profiles.id, profile.id));

      // Upsert or create active roadmap
      const existingRoadmap = await db
        .select()
        .from(userRoadmaps)
        .where(and(eq(userRoadmaps.userId, profile.id), eq(userRoadmaps.careerId, career.id)))
        .limit(1);

      let roadmap = existingRoadmap[0];
      if (!roadmap) {
        const [created] = await db
          .insert(userRoadmaps)
          .values({
            userId: profile.id,
            careerId: career.id,
            pathId: pathRow.id,
            customTitle: `${career.title} Plan`,
            targetDailyMinutes,
            status: 'active',
          })
          .returning();
        roadmap = created;
      } else {
        const [updated] = await db
          .update(userRoadmaps)
          .set({ targetDailyMinutes, status: 'active', updatedAt: new Date() })
          .where(eq(userRoadmaps.id, roadmap.id))
          .returning();
        roadmap = updated;
      }

      // Ensure study plan exists and generate 5 upcoming personalized tasks if none scheduled today+
      const existingPlan = await db
        .select()
        .from(studyPlans)
        .where(eq(studyPlans.userId, profile.id))
        .limit(1);

      let plan = existingPlan[0];
      if (!plan) {
        const [createdPlan] = await db
          .insert(studyPlans)
          .values({
            userId: profile.id,
            title: `${career.title} Study Schedule`,
            dailyMinutes: targetDailyMinutes,
            activeDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
            reminderTime: '19:00',
          })
          .returning();
        plan = createdPlan;
      } else {
        const [updatedPlan] = await db
          .update(studyPlans)
          .set({
            title: `${career.title} Study Schedule`,
            dailyMinutes: targetDailyMinutes,
            updatedAt: new Date(),
          })
          .where(eq(studyPlans.id, plan.id))
          .returning();
        plan = updatedPlan;
      }

      const modules = await db
        .select()
        .from(learningModules)
        .where(eq(learningModules.pathId, pathRow.id))
        .orderBy(asc(learningModules.sortOrder));

      const pathLessons: (typeof lessons.$inferSelect)[] = [];
      for (const mod of modules) {
        const modLessons = await db
          .select()
          .from(lessons)
          .where(eq(lessons.moduleId, mod.id))
          .orderBy(asc(lessons.sortOrder));
        pathLessons.push(...modLessons);
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const existingFutureTasks = await db
        .select()
        .from(studyTasks)
        .where(and(eq(studyTasks.userId, profile.id), eq(studyTasks.completed, false)));

      if (existingFutureTasks.length === 0 && pathLessons.length > 0) {
        const tasksToCreate = pathLessons.slice(0, 5).map((les, idx) => {
          const d = new Date();
          d.setDate(d.getDate() + idx);
          return {
            planId: plan.id,
            userId: profile.id,
            lessonId: les.id,
            title: les.title,
            objective: les.summary,
            taskDate: idx === 0 ? todayIso : d.toISOString().slice(0, 10),
            durationMinutes: Math.min(targetDailyMinutes, les.estimatedMinutes),
            exerciseNote: les.exercisePrompt,
            taskType: idx % 3 === 2 ? 'revision' : 'study',
            completed: false,
          };
        });
        await db.insert(studyTasks).values(tasksToCreate);
      }

      res.json({ roadmap, plan });
    } catch (error) {
      console.error('Failed to generate roadmap:', error);
      res.status(500).json({ error: 'Failed to generate personalized roadmap' });
    }
  });

  app.get('/api/roadmaps', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const roadmaps = await db
        .select()
        .from(userRoadmaps)
        .where(eq(userRoadmaps.userId, profile.id))
        .orderBy(desc(userRoadmaps.updatedAt));
      const progress = await db
        .select()
        .from(userProgress)
        .where(eq(userProgress.userId, profile.id));
      res.json({ roadmaps, progress });
    } catch (error) {
      console.error('Failed to fetch roadmaps:', error);
      res.status(500).json({ error: 'Failed to load user roadmaps' });
    }
  });

  const progressSchema = z.object({
    roadmapId: z.number().int().positive(),
    lessonId: z.number().int().positive(),
    completed: z.boolean(),
    notes: z.string().max(2000).optional(),
  });

  app.post('/api/roadmaps/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = progressSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid progress update' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [owned] = await db
        .select()
        .from(userRoadmaps)
        .where(and(eq(userRoadmaps.id, parsed.data.roadmapId), eq(userRoadmaps.userId, profile.id)))
        .limit(1);
      if (!owned) {
        res.status(404).json({ error: 'Roadmap not found' });
        return;
      }

      const [row] = await db
        .insert(userProgress)
        .values({
          userId: profile.id,
          roadmapId: parsed.data.roadmapId,
          lessonId: parsed.data.lessonId,
          completed: parsed.data.completed,
          notes: parsed.data.notes ?? '',
          completedAt: parsed.data.completed ? new Date() : null,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [userProgress.userId, userProgress.lessonId],
          set: {
            completed: parsed.data.completed,
            notes: parsed.data.notes ?? '',
            completedAt: parsed.data.completed ? new Date() : null,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.json({ progress: row });
    } catch (error) {
      console.error('Failed to save lesson progress:', error);
      res.status(500).json({ error: 'Failed to update progress' });
    }
  });

  // Daily Study Planner
  app.get('/api/planner', requireAuth, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      let [plan] = await db
        .select()
        .from(studyPlans)
        .where(eq(studyPlans.userId, profile.id))
        .limit(1);

      if (!plan) {
        const [created] = await db
          .insert(studyPlans)
          .values({
            userId: profile.id,
            title: 'My Personalized Study Schedule',
            dailyMinutes: profile.dailyStudyMinutes || 60,
            activeDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
            reminderTime: '19:00',
          })
          .returning();
        plan = created;
      }

      const tasks = await db
        .select()
        .from(studyTasks)
        .where(eq(studyTasks.userId, profile.id))
        .orderBy(asc(studyTasks.taskDate), asc(studyTasks.id));

      res.json({ plan, tasks });
    } catch (error) {
      console.error('Failed to load planner:', error);
      res.status(500).json({ error: 'Failed to load study planner' });
    }
  });

  const planSettingsSchema = z.object({
    dailyMinutes: z.number().int().min(15).max(360),
    activeDays: z.array(z.string().max(10)).min(1).max(7),
    reminderTime: z.string().max(10),
  });

  app.patch('/api/planner/settings', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = planSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid schedule settings' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [plan] = await db
        .update(studyPlans)
        .set({
          dailyMinutes: parsed.data.dailyMinutes,
          activeDays: parsed.data.activeDays,
          reminderTime: parsed.data.reminderTime,
          updatedAt: new Date(),
        })
        .where(eq(studyPlans.userId, profile.id))
        .returning();
      await db
        .update(profiles)
        .set({ dailyStudyMinutes: parsed.data.dailyMinutes, weeklyStudyDays: parsed.data.activeDays.length })
        .where(eq(profiles.id, profile.id));
      res.json({ plan });
    } catch (error) {
      console.error('Failed to update planner settings:', error);
      res.status(500).json({ error: 'Failed to update schedule settings' });
    }
  });

  const createTaskSchema = z.object({
    title: z.string().min(2).max(160),
    objective: z.string().min(2).max(400),
    taskDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    durationMinutes: z.number().int().min(10).max(240),
    exerciseNote: z.string().max(400).optional(),
    taskType: z.enum(['study', 'revision', 'project']).optional(),
  });

  app.post('/api/planner/tasks', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = createTaskSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid study task fields' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      let [plan] = await db
        .select()
        .from(studyPlans)
        .where(eq(studyPlans.userId, profile.id))
        .limit(1);
      if (!plan) {
        const [created] = await db
          .insert(studyPlans)
          .values({ userId: profile.id, dailyMinutes: profile.dailyStudyMinutes || 60 })
          .returning();
        plan = created;
      }

      const [task] = await db
        .insert(studyTasks)
        .values({
          planId: plan.id,
          userId: profile.id,
          title: parsed.data.title,
          objective: parsed.data.objective,
          taskDate: parsed.data.taskDate,
          durationMinutes: parsed.data.durationMinutes,
          exerciseNote: parsed.data.exerciseNote ?? '',
          taskType: parsed.data.taskType ?? 'study',
          completed: false,
        })
        .returning();

      res.status(201).json({ task });
    } catch (error) {
      console.error('Failed to create task:', error);
      res.status(500).json({ error: 'Failed to create study task' });
    }
  });

  app.patch('/api/planner/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = Number(req.params.id);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        res.status(400).json({ error: 'Invalid task ID' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const completed = Boolean(req.body?.completed);
      const [task] = await db
        .update(studyTasks)
        .set({ completed })
        .where(and(eq(studyTasks.id, taskId), eq(studyTasks.userId, profile.id)))
        .returning();
      if (!task) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }
      res.json({ task });
    } catch (error) {
      console.error('Failed to toggle task:', error);
      res.status(500).json({ error: 'Failed to update study task' });
    }
  });

  app.delete('/api/planner/tasks/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const taskId = Number(req.params.id);
      if (!Number.isInteger(taskId) || taskId <= 0) {
        res.status(400).json({ error: 'Invalid task ID' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const deleted = await db
        .delete(studyTasks)
        .where(and(eq(studyTasks.id, taskId), eq(studyTasks.userId, profile.id)))
        .returning();
      if (!deleted[0]) {
        res.status(404).json({ error: 'Task not found' });
        return;
      }
      res.json({ deletedId: taskId });
    } catch (error) {
      console.error('Failed to delete task:', error);
      res.status(500).json({ error: 'Failed to delete task' });
    }
  });

  // 365-Day GitHub-Style Daily Study & Coding Tracker
  app.get('/api/daily-tracker', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [logsRows, completedTasksRows, completedProgressRows] = await Promise.all([
        db.select().from(dailyStudyLogs).where(eq(dailyStudyLogs.userId, profile.id)),
        db
          .select({
            taskDate: studyTasks.taskDate,
            durationMinutes: studyTasks.durationMinutes,
          })
          .from(studyTasks)
          .where(and(eq(studyTasks.userId, profile.id), eq(studyTasks.completed, true))),
        db
          .select({
            completedAt: userProgress.completedAt,
            updatedAt: userProgress.updatedAt,
          })
          .from(userProgress)
          .where(and(eq(userProgress.userId, profile.id), eq(userProgress.completed, true))),
      ]);

      const dayMap = new Map<
        string,
        {
          date: string;
          totalMinutes: number;
          totalCount: number;
          manualSessions: number;
          completedTasks: number;
          completedLessons: number;
          activityType: string;
          note: string;
        }
      >();

      const getOrInit = (date: string) => {
        let entry = dayMap.get(date);
        if (!entry) {
          entry = {
            date,
            totalMinutes: 0,
            totalCount: 0,
            manualSessions: 0,
            completedTasks: 0,
            completedLessons: 0,
            activityType: 'study',
            note: '',
          };
          dayMap.set(date, entry);
        }
        return entry;
      };

      for (const row of logsRows) {
        const entry = getOrInit(row.logDate);
        entry.totalMinutes += row.minutesStudied;
        entry.manualSessions += row.sessionsCount;
        entry.totalCount += row.sessionsCount;
        entry.activityType = row.activityType;
        entry.note = row.note;
      }

      for (const task of completedTasksRows) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(task.taskDate)) continue;
        const entry = getOrInit(task.taskDate);
        entry.completedTasks += 1;
        entry.totalCount += 1;
        entry.totalMinutes += task.durationMinutes;
      }

      for (const prog of completedProgressRows) {
        const dt = prog.completedAt ?? prog.updatedAt;
        if (!dt) continue;
        const iso = new Date(dt).toISOString().slice(0, 10);
        const entry = getOrInit(iso);
        entry.completedLessons += 1;
        entry.totalCount += 1;
        entry.totalMinutes += 30;
      }

      const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
      res.json({ days, logs: logsRows });
    } catch (error) {
      console.error('Failed to load daily tracker:', error);
      res.status(500).json({ error: 'Failed to load 365-day daily tracker' });
    }
  });

  const dailyLogSchema = z.object({
    logDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    minutesStudied: z.number().int().min(5).max(720),
    activityType: z.enum(['coding', 'study', 'project', 'debugging', 'hackathon']).default('coding'),
    note: z.string().max(400).optional(),
    mode: z.enum(['add', 'set']).default('add'),
  });

  app.post('/api/daily-tracker', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = dailyLogSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid daily tracker entry' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [existing] = await db
        .select()
        .from(dailyStudyLogs)
        .where(and(eq(dailyStudyLogs.userId, profile.id), eq(dailyStudyLogs.logDate, parsed.data.logDate)))
        .limit(1);

      if (existing) {
        const nextMinutes =
          parsed.data.mode === 'set'
            ? parsed.data.minutesStudied
            : Math.min(1440, existing.minutesStudied + parsed.data.minutesStudied);
        const nextSessions =
          parsed.data.mode === 'set' ? Math.max(1, existing.sessionsCount) : existing.sessionsCount + 1;
        const nextNote = parsed.data.note?.trim()
          ? parsed.data.mode === 'set' || !existing.note
            ? parsed.data.note.trim()
            : `${existing.note} · ${parsed.data.note.trim()}`.slice(0, 400)
          : existing.note;

        const [updated] = await db
          .update(dailyStudyLogs)
          .set({
            minutesStudied: nextMinutes,
            sessionsCount: nextSessions,
            activityType: parsed.data.activityType,
            note: nextNote,
            updatedAt: new Date(),
          })
          .where(eq(dailyStudyLogs.id, existing.id))
          .returning();
        res.json({ log: updated });
        return;
      }

      const [created] = await db
        .insert(dailyStudyLogs)
        .values({
          userId: profile.id,
          logDate: parsed.data.logDate,
          minutesStudied: parsed.data.minutesStudied,
          sessionsCount: 1,
          activityType: parsed.data.activityType,
          note: parsed.data.note?.trim() ?? '',
        })
        .returning();

      res.status(201).json({ log: created });
    } catch (error) {
      console.error('Failed to log daily activity:', error);
      res.status(500).json({ error: 'Failed to save daily tracker entry' });
    }
  });

  // Saved Resources
  app.get('/api/resources/saved', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const rows = await db
        .select()
        .from(savedResources)
        .where(eq(savedResources.userId, profile.id));
      res.json({ savedResources: rows });
    } catch (error) {
      console.error('Failed to fetch saved resources:', error);
      res.status(500).json({ error: 'Failed to load saved resources' });
    }
  });

  app.post('/api/resources/toggle', requireAuth, async (req: AuthRequest, res) => {
    try {
      const resourceId = Number(req.body?.resourceId);
      const action = req.body?.action === 'complete' ? 'complete' : 'save';
      if (!Number.isInteger(resourceId) || resourceId <= 0) {
        res.status(400).json({ error: 'Invalid resource ID' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [existing] = await db
        .select()
        .from(savedResources)
        .where(and(eq(savedResources.userId, profile.id), eq(savedResources.resourceId, resourceId)))
        .limit(1);

      if (action === 'save') {
        if (existing) {
          await db.delete(savedResources).where(eq(savedResources.id, existing.id));
          res.json({ saved: false, completed: false });
          return;
        }
        const [created] = await db
          .insert(savedResources)
          .values({ userId: profile.id, resourceId, completed: false })
          .returning();
        res.json({ saved: true, completed: created.completed });
        return;
      }

      const nextCompleted = existing ? !existing.completed : true;
      const [upserted] = await db
        .insert(savedResources)
        .values({ userId: profile.id, resourceId, completed: nextCompleted })
        .onConflictDoUpdate({
          target: [savedResources.userId, savedResources.resourceId],
          set: { completed: nextCompleted },
        })
        .returning();
      res.json({ saved: true, completed: upserted.completed });
    } catch (error) {
      console.error('Failed to toggle saved resource:', error);
      res.status(500).json({ error: 'Failed to update saved resource' });
    }
  });

  // Personal Achievements, Certificates & Portfolio Vault
  app.get('/api/achievements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const items = await db
        .select()
        .from(userAchievements)
        .where(eq(userAchievements.userId, profile.id))
        .orderBy(desc(userAchievements.createdAt));
      res.json({ achievements: items });
    } catch (error) {
      console.error('Failed to fetch achievements:', error);
      res.status(500).json({ error: 'Failed to load credential vault' });
    }
  });

  const achievementSchema = z.object({
    title: z.string().min(2).max(180),
    category: z.enum(['certificate', 'portfolio_link', 'hackathon_award', 'badge', 'social_profile']),
    issuer: z.string().max(120).optional(),
    earnedDate: z.string().max(30).optional(),
    credentialUrl: z.string().max(350).optional(),
    credentialCode: z.string().max(100).optional(),
    notes: z.string().max(1000).optional(),
    isPublic: z.boolean().optional(),
  });

  app.post('/api/achievements', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = achievementSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid credential or achievement fields' });
        return;
      }
      if (parsed.data.credentialUrl && parsed.data.credentialUrl.trim() && !isSafeExternalUrl(parsed.data.credentialUrl)) {
        res.status(400).json({ error: 'Credential URL must start with https:// or http://' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [created] = await db
        .insert(userAchievements)
        .values({
          userId: profile.id,
          title: parsed.data.title,
          category: parsed.data.category,
          issuer: parsed.data.issuer ?? '',
          earnedDate: parsed.data.earnedDate ?? '',
          credentialUrl: parsed.data.credentialUrl ?? '',
          credentialCode: parsed.data.credentialCode ?? '',
          notes: parsed.data.notes ?? '',
          isPublic: Boolean(parsed.data.isPublic),
        })
        .returning();
      res.status(201).json({ achievement: created });
    } catch (error) {
      console.error('Failed to add achievement:', error);
      res.status(500).json({ error: 'Failed to save achievement' });
    }
  });

  app.delete('/api/achievements/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const itemId = Number(req.params.id);
      if (!Number.isInteger(itemId) || itemId <= 0) {
        res.status(400).json({ error: 'Invalid item ID' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const deleted = await db
        .delete(userAchievements)
        .where(and(eq(userAchievements.id, itemId), eq(userAchievements.userId, profile.id)))
        .returning();
      if (!deleted[0]) {
        res.status(404).json({ error: 'Item not found' });
        return;
      }
      res.json({ deletedId: itemId });
    } catch (error) {
      console.error('Failed to delete achievement:', error);
      res.status(500).json({ error: 'Failed to delete item' });
    }
  });

  // Saved Opportunities & Application Tracking
  app.get('/api/opportunities/saved', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const rows = await db
        .select()
        .from(savedOpportunities)
        .where(eq(savedOpportunities.userId, profile.id));
      res.json({ savedOpportunities: rows });
    } catch (error) {
      console.error('Failed to fetch saved opportunities:', error);
      res.status(500).json({ error: 'Failed to load tracked opportunities' });
    }
  });

  const trackOppSchema = z.object({
    opportunityId: z.number().int().positive(),
    applicationStatus: z.enum(['saved', 'applying', 'applied', 'interviewing', 'archived', 'remove']),
    reminderDate: z.string().max(30).optional(),
    notes: z.string().max(1000).optional(),
  });

  app.post('/api/opportunities/track', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = trackOppSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid opportunity tracking request' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      if (parsed.data.applicationStatus === 'remove') {
        await db
          .delete(savedOpportunities)
          .where(
            and(
              eq(savedOpportunities.userId, profile.id),
              eq(savedOpportunities.opportunityId, parsed.data.opportunityId),
            ),
          );
        res.json({ removed: true });
        return;
      }

      const [row] = await db
        .insert(savedOpportunities)
        .values({
          userId: profile.id,
          opportunityId: parsed.data.opportunityId,
          applicationStatus: parsed.data.applicationStatus,
          reminderDate: parsed.data.reminderDate ?? '',
          notes: parsed.data.notes ?? '',
        })
        .onConflictDoUpdate({
          target: [savedOpportunities.userId, savedOpportunities.opportunityId],
          set: {
            applicationStatus: parsed.data.applicationStatus,
            reminderDate: parsed.data.reminderDate ?? '',
            notes: parsed.data.notes ?? '',
          },
        })
        .returning();
      res.json({ tracked: row });
    } catch (error) {
      console.error('Failed to track opportunity:', error);
      res.status(500).json({ error: 'Failed to save opportunity tracking' });
    }
  });

  // Projects & Portfolio Progress
  app.get('/api/projects/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const rows = await db
        .select()
        .from(projectProgress)
        .where(eq(projectProgress.userId, profile.id));
      res.json({ projectProgress: rows });
    } catch (error) {
      console.error('Failed to load project progress:', error);
      res.status(500).json({ error: 'Failed to load project progress' });
    }
  });

  const projectProgressSchema = z.object({
    projectId: z.number().int().positive(),
    status: z.enum(['not_started', 'in_progress', 'completed']),
    githubUrl: z.string().max(300).optional(),
    deployedUrl: z.string().max(300).optional(),
    completedMilestones: z.array(z.number().int().min(0)).max(20).optional(),
    notes: z.string().max(1500).optional(),
  });

  app.post('/api/projects/progress', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = projectProgressSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Invalid project progress payload' });
        return;
      }
      if (parsed.data.githubUrl && parsed.data.githubUrl.trim() && !isSafeExternalUrl(parsed.data.githubUrl)) {
        res.status(400).json({ error: 'GitHub URL must use https:// or http://' });
        return;
      }
      if (parsed.data.deployedUrl && parsed.data.deployedUrl.trim() && !isSafeExternalUrl(parsed.data.deployedUrl)) {
        res.status(400).json({ error: 'Deployed URL must use https:// or http://' });
        return;
      }

      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [row] = await db
        .insert(projectProgress)
        .values({
          userId: profile.id,
          projectId: parsed.data.projectId,
          status: parsed.data.status,
          githubUrl: parsed.data.githubUrl ?? '',
          deployedUrl: parsed.data.deployedUrl ?? '',
          completedMilestones: parsed.data.completedMilestones ?? [],
          notes: parsed.data.notes ?? '',
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [projectProgress.userId, projectProgress.projectId],
          set: {
            status: parsed.data.status,
            githubUrl: parsed.data.githubUrl ?? '',
            deployedUrl: parsed.data.deployedUrl ?? '',
            completedMilestones: parsed.data.completedMilestones ?? [],
            notes: parsed.data.notes ?? '',
            updatedAt: new Date(),
          },
        })
        .returning();
      res.json({ progress: row });
    } catch (error) {
      console.error('Failed to save project progress:', error);
      res.status(500).json({ error: 'Failed to save project progress' });
    }
  });

  // Career Prep Checklist
  app.get('/api/career-prep', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const items = await db
        .select()
        .from(careerPrepChecklist)
        .where(eq(careerPrepChecklist.userId, profile.id));
      res.json({ items });
    } catch (error) {
      console.error('Failed to fetch career prep checklist:', error);
      res.status(500).json({ error: 'Failed to load career readiness checklist' });
    }
  });

  app.post('/api/career-prep', requireAuth, async (req: AuthRequest, res) => {
    try {
      const itemKey = String(req.body?.itemKey ?? '').slice(0, 80);
      const completed = Boolean(req.body?.completed);
      const notes = String(req.body?.notes ?? '').slice(0, 1000);
      if (!itemKey) {
        res.status(400).json({ error: 'Checklist item key is required' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [item] = await db
        .insert(careerPrepChecklist)
        .values({
          userId: profile.id,
          itemKey,
          completed,
          notes,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [careerPrepChecklist.userId, careerPrepChecklist.itemKey],
          set: { completed, notes, updatedAt: new Date() },
        })
        .returning();
      res.json({ item });
    } catch (error) {
      console.error('Failed to save career prep item:', error);
      res.status(500).json({ error: 'Failed to update checklist item' });
    }
  });

  // Community Discussions & Moderation (respects user privacy — never exposes email/contact info)
  app.get('/api/community', optionalAuth, async (_req, res) => {
    try {
      await ensureSeeded();
      const posts = await db
        .select({
          id: communityPosts.id,
          category: communityPosts.category,
          title: communityPosts.title,
          body: communityPosts.body,
          tags: communityPosts.tags,
          createdAt: communityPosts.createdAt,
          authorName: profiles.fullName,
          authorCareer: profiles.selectedCareerSlug,
          authorLevel: profiles.experienceLevel,
          authorPublic: profiles.privacyPublicProfile,
        })
        .from(communityPosts)
        .innerJoin(profiles, eq(communityPosts.authorUserId, profiles.id))
        .where(eq(communityPosts.isHidden, false))
        .orderBy(desc(communityPosts.createdAt))
        .limit(50);

      const replies = await db
        .select({
          id: communityReplies.id,
          postId: communityReplies.postId,
          body: communityReplies.body,
          createdAt: communityReplies.createdAt,
          authorName: profiles.fullName,
          authorPublic: profiles.privacyPublicProfile,
        })
        .from(communityReplies)
        .innerJoin(profiles, eq(communityReplies.authorUserId, profiles.id))
        .where(eq(communityReplies.isHidden, false))
        .orderBy(asc(communityReplies.createdAt));

      const repliesByPost = new Map<number, typeof replies>();
      for (const r of replies) {
        const arr = repliesByPost.get(r.postId) ?? [];
        arr.push({
          ...r,
          authorName: r.authorPublic ? r.authorName : 'Community Learner',
        });
        repliesByPost.set(r.postId, arr);
      }

      res.json({
        posts: posts.map((p) => ({
          id: p.id,
          category: p.category,
          title: p.title,
          body: p.body,
          tags: p.tags,
          createdAt: p.createdAt,
          authorName: p.authorPublic ? p.authorName : 'Community Learner',
          authorCareer: p.authorPublic ? p.authorCareer : '',
          authorLevel: p.authorLevel,
          replies: repliesByPost.get(p.id) ?? [],
        })),
      });
    } catch (error) {
      console.error('Failed to load community:', error);
      res.status(500).json({ error: 'Failed to load community discussions' });
    }
  });

  const createPostSchema = z.object({
    category: z.enum(['discussion', 'study_group', 'project_collab', 'mentorship', 'challenge', 'hackathon', 'open_source']),
    title: z.string().min(4).max(160),
    body: z.string().min(10).max(3000),
    tags: z.array(z.string().max(40)).max(5).optional(),
  });

  app.post('/api/community/posts', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!checkRateLimit(`community:${req.user!.uid}`, 8, 60_000)) {
        res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment before posting again.' });
        return;
      }
      const parsed = createPostSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Post title must be at least 4 characters and body at least 10 characters.' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [post] = await db
        .insert(communityPosts)
        .values({
          authorUserId: profile.id,
          category: parsed.data.category,
          title: parsed.data.title,
          body: parsed.data.body,
          tags: parsed.data.tags ?? [],
        })
        .returning();
      res.status(201).json({ post });
    } catch (error) {
      console.error('Failed to create community post:', error);
      res.status(500).json({ error: 'Failed to publish post' });
    }
  });

  app.post('/api/community/posts/:id/replies', requireAuth, async (req: AuthRequest, res) => {
    try {
      const postId = Number(req.params.id);
      const body = String(req.body?.body ?? '').trim();
      if (!Number.isInteger(postId) || postId <= 0 || body.length < 3 || body.length > 2000) {
        res.status(400).json({ error: 'Reply must be between 3 and 2000 characters' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [reply] = await db
        .insert(communityReplies)
        .values({ postId, authorUserId: profile.id, body })
        .returning();
      res.status(201).json({ reply });
    } catch (error) {
      console.error('Failed to post reply:', error);
      res.status(500).json({ error: 'Failed to post reply' });
    }
  });

  app.post('/api/community/report', requireAuth, async (req: AuthRequest, res) => {
    try {
      const targetType = z.enum(['community_post', 'resource', 'opportunity']).parse(req.body?.targetType);
      const targetId = Number(req.body?.targetId);
      const reason = String(req.body?.reason ?? '').trim();
      if (!Number.isInteger(targetId) || targetId <= 0 || reason.length < 5 || reason.length > 500) {
        res.status(400).json({ error: 'Please provide a clear reason (5–500 characters).' });
        return;
      }
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [report] = await db
        .insert(reports)
        .values({
          reporterUserId: profile.id,
          targetType,
          targetId,
          reason,
          status: 'open',
        })
        .returning();
      res.status(201).json({ report });
    } catch (error) {
      console.error('Failed to submit report:', error);
      res.status(400).json({ error: 'Invalid report request' });
    }
  });

  // AI Learning Mentor Endpoints
  app.get('/api/mentor/conversations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const convs = await db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.userId, profile.id))
        .orderBy(desc(aiConversations.updatedAt));

      const messagesByConv: Record<number, typeof aiMessages.$inferSelect[]> = {};
      for (const conv of convs.slice(0, 15)) {
        const msgs = await db
          .select()
          .from(aiMessages)
          .where(eq(aiMessages.conversationId, conv.id))
          .orderBy(asc(aiMessages.createdAt));
        messagesByConv[conv.id] = msgs;
      }

      res.json({ conversations: convs, messagesByConv });
    } catch (error) {
      console.error('Failed to load mentor conversations:', error);
      res.status(500).json({ error: 'Failed to load AI mentor history' });
    }
  });

  app.post('/api/mentor/conversations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const title = String(req.body?.title ?? 'New Mentoring Session').slice(0, 140);
      const topicContext = String(req.body?.topicContext ?? '').slice(0, 200);
      const [conv] = await db
        .insert(aiConversations)
        .values({
          userId: profile.id,
          title,
          careerSlug: profile.selectedCareerSlug,
          topicContext,
          locale: profile.preferredLanguage,
        })
        .returning();
      res.status(201).json({ conversation: conv });
    } catch (error) {
      console.error('Failed to create conversation:', error);
      res.status(500).json({ error: 'Failed to start conversation' });
    }
  });

  const mentorChatSchema = z.object({
    conversationId: z.number().int().positive().optional(),
    message: z.string().min(2).max(4000),
    topicContext: z.string().max(200).optional(),
    projectTitle: z.string().max(200).optional(),
    locale: z.enum(['en', 'om', 'am']).optional(),
  });

  app.post('/api/mentor/chat', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!checkRateLimit(`ai:${req.user!.uid}`, 15, 60_000)) {
        res.status(429).json({ error: 'Too many mentor messages per minute. Please pause briefly.' });
        return;
      }
      const parsed = mentorChatSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Message must be between 2 and 4000 characters.' });
        return;
      }

      await ensureSeeded();
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      const [sub] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, profile.id))
        .limit(1);
      const [planConfig] = await db
        .select()
        .from(planConfigs)
        .where(eq(planConfigs.planKey, sub?.plan ?? 'free'))
        .limit(1);

      const dailyLimit = planConfig?.dailyAiLimit ?? 10;
      const today = new Date().toISOString().slice(0, 10);
      const [usageRow] = await db
        .select()
        .from(aiUsage)
        .where(and(eq(aiUsage.userId, profile.id), eq(aiUsage.usageDate, today)))
        .limit(1);

      if ((usageRow?.messageCount ?? 0) >= dailyLimit) {
        res.status(429).json({
          error: `Daily AI mentor limit (${dailyLimit} messages on ${sub?.plan ?? 'free'} plan) reached. Check Subscription for expanded access.`,
          quotaExceeded: true,
        });
        return;
      }

      let convId = parsed.data.conversationId;
      if (convId) {
        const [ownedConv] = await db
          .select()
          .from(aiConversations)
          .where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, profile.id)))
          .limit(1);
        if (!ownedConv) {
          res.status(404).json({ error: 'Conversation not found' });
          return;
        }
      } else {
        const [newConv] = await db
          .insert(aiConversations)
          .values({
            userId: profile.id,
            title: parsed.data.message.slice(0, 64),
            careerSlug: profile.selectedCareerSlug,
            topicContext: parsed.data.topicContext ?? '',
            locale: parsed.data.locale ?? profile.preferredLanguage,
          })
          .returning();
        convId = newConv.id;
      }

      const history = await db
        .select()
        .from(aiMessages)
        .where(eq(aiMessages.conversationId, convId))
        .orderBy(asc(aiMessages.createdAt));

      let selectedCareerTitle = profile.selectedCareerSlug;
      if (profile.selectedCareerSlug) {
        const [c] = await db
          .select({ title: careers.title })
          .from(careers)
          .where(eq(careers.slug, profile.selectedCareerSlug))
          .limit(1);
        if (c) selectedCareerTitle = c.title;
      }

      const assistantReply = await generateMentorReply({
        preferredLanguage: parsed.data.locale ?? profile.preferredLanguage,
        experienceLevel: profile.experienceLevel,
        selectedCareerTitle,
        currentModuleTitle: parsed.data.topicContext ?? '',
        currentProjectTitle: parsed.data.projectTitle ?? '',
        history: history.map((h) => ({ role: h.role as 'user' | 'assistant', content: h.content })),
        userMessage: parsed.data.message,
      });

      const [userMsg] = await db
        .insert(aiMessages)
        .values({ conversationId: convId, role: 'user', content: parsed.data.message })
        .returning();

      const [aiMsg] = await db
        .insert(aiMessages)
        .values({ conversationId: convId, role: 'assistant', content: assistantReply })
        .returning();

      await db
        .update(aiConversations)
        .set({ updatedAt: new Date() })
        .where(eq(aiConversations.id, convId));

      const [updatedUsage] = await db
        .insert(aiUsage)
        .values({
          userId: profile.id,
          usageDate: today,
          messageCount: 1,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [aiUsage.userId, aiUsage.usageDate],
          set: {
            messageCount: sql`${aiUsage.messageCount} + 1`,
            updatedAt: new Date(),
          },
        })
        .returning();

      res.json({
        conversationId: convId,
        userMessage: userMsg,
        assistantMessage: aiMsg,
        aiQuota: {
          usedToday: updatedUsage.messageCount,
          dailyLimit,
        },
      });
    } catch (error: unknown) {
      console.error('AI mentor chat error:', error);
      const status = (error as { statusCode?: number }).statusCode ?? 500;
      const message = error instanceof Error ? error.message : 'AI Mentor request failed';
      res.status(status).json({ error: message });
    }
  });

  // Freemium Subscription Status & Plan Inquiry (Honest: never fabricates payment confirmation)
  app.post('/api/subscription/request', requireAuth, async (req: AuthRequest, res) => {
    try {
      const targetPlan = req.body?.plan === 'premium' ? 'premium' : 'free';
      const profile = await getOrCreateProfile(req.user!.uid, req.user!.email ?? '');
      if (targetPlan === 'free') {
        const [updated] = await db
          .update(subscriptions)
          .set({
            plan: 'free',
            status: 'active',
            monthlyPriceUsd: 0,
            providerNote: 'Free learner tier active',
            updatedAt: new Date(),
          })
          .where(eq(subscriptions.userId, profile.id))
          .returning();
        res.json({
          subscription: updated,
          message: 'Free learner plan is active.',
        });
        return;
      }

      // Honest handling: do NOT invent payment confirmation; record pending verification unless verified by billing admin
      const [planConfig] = await db
        .select()
        .from(planConfigs)
        .where(eq(planConfigs.planKey, 'premium'))
        .limit(1);

      const [updated] = await db
        .update(subscriptions)
        .set({
          status: 'pending_verification',
          monthlyPriceUsd: planConfig?.monthlyPriceUsd ?? 12,
          providerNote: 'Upgrade requested — payment provider checkout not configured in preview; awaiting billing verification.',
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.userId, profile.id))
        .returning();

      res.json({
        subscription: updated,
        requiresBillingSetup: true,
        message: 'Upgrade request recorded. A real payment gateway webhook or administrator confirmation is required to activate DevPath Pro entitlements.',
      });
    } catch (error) {
      console.error('Subscription update failed:', error);
      res.status(500).json({ error: 'Unable to update subscription request' });
    }
  });

  // Admin Console Routes (Protected Server-Side)
  app.get('/api/admin/overview', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res);
      if (!admin) return;
      await ensureSeeded();

      const [usersList, usageList, reportsList, logsList, plansList, subsList] = await Promise.all([
        db
          .select({
            id: profiles.id,
            email: profiles.email,
            fullName: profiles.fullName,
            role: profiles.role,
            experienceLevel: profiles.experienceLevel,
            preferredLanguage: profiles.preferredLanguage,
            selectedCareerSlug: profiles.selectedCareerSlug,
            createdAt: profiles.createdAt,
          })
          .from(profiles)
          .orderBy(desc(profiles.createdAt)),
        db.select().from(aiUsage).orderBy(desc(aiUsage.usageDate)).limit(50),
        db.select().from(reports).orderBy(desc(reports.createdAt)).limit(50),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(80),
        db.select().from(planConfigs).orderBy(asc(planConfigs.monthlyPriceUsd)),
        db.select().from(subscriptions),
      ]);

      res.json({
        users: usersList,
        subscriptions: subsList,
        aiUsage: usageList,
        reports: reportsList,
        auditLogs: logsList,
        plans: plansList,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Failed to load admin overview' });
    }
  });

  app.patch('/api/admin/users/:id/role', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin']);
      if (!admin) return;
      const targetId = Number(req.params.id);
      const role = z
        .enum(['learner', 'super_admin', 'content_manager', 'resource_reviewer', 'opportunity_reviewer', 'translator', 'moderator'])
        .parse(req.body?.role);
      if (!Number.isInteger(targetId) || targetId <= 0) {
        res.status(400).json({ error: 'Invalid user ID' });
        return;
      }

      const [updated] = await db
        .update(profiles)
        .set({ role, updatedAt: new Date() })
        .where(eq(profiles.id, targetId))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'User not found' });
        return;
      }

      await writeAuditLog(admin.id, admin.email, 'UPDATE_USER_ROLE', 'profiles', String(targetId), { newRole: role });
      res.json({ user: updated });
    } catch (error) {
      console.error('Admin role update failed:', error);
      res.status(400).json({ error: 'Invalid role update request' });
    }
  });

  app.patch('/api/admin/users/:id/subscription', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin']);
      if (!admin) return;
      const targetUserId = Number(req.params.id);
      const plan = req.body?.plan === 'premium' ? 'premium' : 'free';
      const [planConfig] = await db
        .select()
        .from(planConfigs)
        .where(eq(planConfigs.planKey, plan))
        .limit(1);

      const [updated] = await db
        .insert(subscriptions)
        .values({
          userId: targetUserId,
          plan,
          status: 'active',
          monthlyPriceUsd: planConfig?.monthlyPriceUsd ?? (plan === 'premium' ? 12 : 0),
          providerNote: `Set to ${plan} by ${admin.email}`,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: subscriptions.userId,
          set: {
            plan,
            status: 'active',
            monthlyPriceUsd: planConfig?.monthlyPriceUsd ?? (plan === 'premium' ? 12 : 0),
            providerNote: `Set to ${plan} by ${admin.email}`,
            updatedAt: new Date(),
          },
        })
        .returning();

      await writeAuditLog(admin.id, admin.email, 'UPDATE_SUBSCRIPTION', 'subscriptions', String(targetUserId), { plan });
      res.json({ subscription: updated });
    } catch (error) {
      console.error('Admin subscription update failed:', error);
      res.status(500).json({ error: 'Failed to update user subscription' });
    }
  });

  app.post('/api/admin/resources', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin', 'content_manager', 'resource_reviewer']);
      if (!admin) return;
      const schema = z.object({
        title: z.string().min(3).max(200),
        provider: z.string().min(2).max(100),
        externalUrl: z.string().url(),
        category: z.string().min(2).max(80),
        topic: z.string().min(2).max(140),
        language: z.enum(['en', 'om', 'am']).default('en'),
        difficultyLevel: z.enum(['beginner', 'intermediate', 'advanced', 'professional']).default('beginner'),
        durationLabel: z.string().max(60).default('Self-paced'),
        isFree: z.boolean().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success || !isSafeExternalUrl(parsed.data.externalUrl)) {
        res.status(400).json({ error: 'Invalid resource fields or unsafe URL' });
        return;
      }

      const [created] = await db
        .insert(resources)
        .values({
          ...parsed.data,
          verificationStatus: 'verified',
          lastCheckedAt: new Date().toISOString().slice(0, 10),
        })
        .returning();

      await writeAuditLog(admin.id, admin.email, 'CREATE_RESOURCE', 'resources', String(created.id), {
        title: created.title,
      });
      res.status(201).json({ resource: created });
    } catch (error) {
      console.error('Failed to add resource:', error);
      res.status(500).json({ error: 'Failed to create resource' });
    }
  });

  app.patch('/api/admin/resources/:id/verify', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin', 'resource_reviewer', 'content_manager']);
      if (!admin) return;
      const id = Number(req.params.id);
      const status = z.enum(['verified', 'pending', 'flagged']).parse(req.body?.verificationStatus);
      const [updated] = await db
        .update(resources)
        .set({ verificationStatus: status, lastCheckedAt: new Date().toISOString().slice(0, 10) })
        .where(eq(resources.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Resource not found' });
        return;
      }
      await writeAuditLog(admin.id, admin.email, 'VERIFY_RESOURCE', 'resources', String(id), { status });
      res.json({ resource: updated });
    } catch (error) {
      console.error('Failed to verify resource:', error);
      res.status(400).json({ error: 'Invalid verification update' });
    }
  });

  app.post('/api/admin/opportunities', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin', 'opportunity_reviewer', 'content_manager']);
      if (!admin) return;
      const schema = z.object({
        title: z.string().min(3).max(200),
        organization: z.string().min(2).max(120),
        description: z.string().min(10).max(2000),
        category: z.string().min(2).max(80),
        requiredSkills: z.array(z.string().max(80)).default([]),
        experienceLevel: z.string().default('junior'),
        location: z.string().default('Remote'),
        isRemote: z.boolean().default(true),
        deadlineDate: z.string().min(8).max(20),
        salaryInfo: z.string().max(120).default('Not publicly listed'),
        applicationUrl: z.string().url(),
        source: z.string().min(2).max(80),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success || !isSafeExternalUrl(parsed.data.applicationUrl)) {
        res.status(400).json({ error: 'Invalid opportunity fields or unsafe URL' });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const [created] = await db
        .insert(opportunities)
        .values({
          ...parsed.data,
          publishedDate: today,
          verifiedAt: today,
          isExpired: false,
          isSample: false,
        })
        .returning();

      await writeAuditLog(admin.id, admin.email, 'CREATE_OPPORTUNITY', 'opportunities', String(created.id), {
        title: created.title,
      });
      res.status(201).json({ opportunity: created });
    } catch (error) {
      console.error('Failed to create opportunity:', error);
      res.status(500).json({ error: 'Failed to create opportunity' });
    }
  });

  app.post('/api/admin/translations', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin', 'translator', 'content_manager']);
      if (!admin) return;
      const locale = z.enum(['en', 'om', 'am']).parse(req.body?.locale);
      const key = z.string().min(2).max(120).parse(req.body?.key);
      const value = z.string().min(1).max(1000).parse(req.body?.value);

      const [row] = await db
        .insert(translations)
        .values({
          locale,
          key,
          value,
          updatedBy: admin.email,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [translations.locale, translations.key],
          set: { value, updatedBy: admin.email, updatedAt: new Date() },
        })
        .returning();

      await writeAuditLog(admin.id, admin.email, 'UPSERT_TRANSLATION', 'translations', `${locale}:${key}`, { value });
      res.json({ translation: row });
    } catch (error) {
      console.error('Translation update failed:', error);
      res.status(400).json({ error: 'Invalid translation update' });
    }
  });

  app.patch('/api/admin/plans/:planKey', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin']);
      if (!admin) return;
      const planKey = z.enum(['free', 'premium']).parse(req.params.planKey);
      const monthlyPriceUsd = z.number().int().min(0).max(500).parse(req.body?.monthlyPriceUsd);
      const dailyAiLimit = z.number().int().min(1).max(5000).parse(req.body?.dailyAiLimit);

      const [updated] = await db
        .update(planConfigs)
        .set({ monthlyPriceUsd, dailyAiLimit, updatedAt: new Date() })
        .where(eq(planConfigs.planKey, planKey))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Plan not found' });
        return;
      }

      await writeAuditLog(admin.id, admin.email, 'UPDATE_PLAN_CONFIG', 'plan_configs', planKey, {
        monthlyPriceUsd,
        dailyAiLimit,
      });
      res.json({ plan: updated });
    } catch (error) {
      console.error('Plan config update failed:', error);
      res.status(400).json({ error: 'Invalid plan configuration' });
    }
  });

  app.patch('/api/admin/reports/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const admin = await requireAdmin(req, res, ['super_admin', 'moderator']);
      if (!admin) return;
      const id = Number(req.params.id);
      const status = z.enum(['open', 'reviewed', 'resolved', 'dismissed']).parse(req.body?.status);
      const hideTarget = Boolean(req.body?.hideTarget);

      const [updated] = await db
        .update(reports)
        .set({ status })
        .where(eq(reports.id, id))
        .returning();
      if (!updated) {
        res.status(404).json({ error: 'Report not found' });
        return;
      }

      if (hideTarget && updated.targetType === 'community_post') {
        await db
          .update(communityPosts)
          .set({ isHidden: true })
          .where(eq(communityPosts.id, updated.targetId));
      }

      await writeAuditLog(admin.id, admin.email, 'MODERATE_REPORT', 'reports', String(id), { status, hideTarget });
      res.json({ report: updated });
    } catch (error) {
      console.error('Moderation update failed:', error);
      res.status(400).json({ error: 'Invalid moderation update' });
    }
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (isProd) {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT || 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`DevPath AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start DevPath AI server:', err);
  process.exit(1);
});
