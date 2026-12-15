import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    fullName: text('full_name').default('').notNull(),
    avatarUrl: text('avatar_url').default('').notNull(),
    role: text('role').default('learner').notNull(),
    preferredLanguage: text('preferred_language').default('en').notNull(),
    experienceLevel: text('experience_level').default('beginner').notNull(),
    dailyStudyMinutes: integer('daily_study_minutes').default(60).notNull(),
    weeklyStudyDays: integer('weekly_study_days').default(5).notNull(),
    learningPreferences: jsonb('learning_preferences').$type<string[]>().default([]).notNull(),
    currentSkills: jsonb('current_skills').$type<string[]>().default([]).notNull(),
    techInterests: jsonb('tech_interests').$type<string[]>().default([]).notNull(),
    careerObjective: text('career_objective').default('').notNull(),
    selectedCareerSlug: text('selected_career_slug').default('').notNull(),
    onboardingCompleted: boolean('onboarding_completed').default(false).notNull(),
    privacyPublicProfile: boolean('privacy_public_profile').default(false).notNull(),
    bio: text('bio').default('').notNull(),
    githubHandle: text('github_handle').default('').notNull(),
    linkedinUrl: text('linkedin_url').default('').notNull(),
    portfolioUrl: text('portfolio_url').default('').notNull(),
    telegramHandle: text('telegram_handle').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('profiles_role_idx').on(table.role)],
);

export const careerCategories = pgTable('career_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  nameOm: text('name_om').notNull(),
  nameAm: text('name_am').notNull(),
  overview: text('overview').notNull(),
  overviewOm: text('overview_om').notNull(),
  overviewAm: text('overview_am').notNull(),
  iconKey: text('icon_key').default('code').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const careers = pgTable(
  'careers',
  {
    id: serial('id').primaryKey(),
    categoryId: integer('category_id')
      .references(() => careerCategories.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    titleOm: text('title_om').notNull(),
    titleAm: text('title_am').notNull(),
    summary: text('summary').notNull(),
    overview: text('overview').notNull(),
    responsibilities: jsonb('responsibilities').$type<string[]>().default([]).notNull(),
    languages: jsonb('languages').$type<string[]>().default([]).notNull(),
    technologies: jsonb('technologies').$type<string[]>().default([]).notNull(),
    tools: jsonb('tools').$type<string[]>().default([]).notNull(),
    beginnerPrereqs: jsonb('beginner_prereqs').$type<string[]>().default([]).notNull(),
    intermediateReqs: jsonb('intermediate_reqs').$type<string[]>().default([]).notNull(),
    advancedReqs: jsonb('advanced_reqs').$type<string[]>().default([]).notNull(),
    progressionPaths: jsonb('progression_paths').$type<string[]>().default([]).notNull(),
    interviewTopics: jsonb('interview_topics').$type<string[]>().default([]).notNull(),
    demandNote: text('demand_note').default('').notNull(),
    isSample: boolean('is_sample').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('careers_category_idx').on(table.categoryId)],
);

export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const careerSkills = pgTable(
  'career_skills',
  {
    id: serial('id').primaryKey(),
    careerId: integer('career_id')
      .references(() => careers.id, { onDelete: 'cascade' })
      .notNull(),
    skillId: integer('skill_id')
      .references(() => skills.id, { onDelete: 'cascade' })
      .notNull(),
    level: text('level').default('beginner').notNull(),
    importance: text('importance').default('core').notNull(),
  },
  (table) => [uniqueIndex('career_skills_unique_idx').on(table.careerId, table.skillId)],
);

export const learningPaths = pgTable(
  'learning_paths',
  {
    id: serial('id').primaryKey(),
    careerId: integer('career_id')
      .references(() => careers.id, { onDelete: 'cascade' })
      .notNull(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    level: text('level').default('beginner').notNull(),
    estimatedWeeks: integer('estimated_weeks').default(12).notNull(),
    description: text('description').notNull(),
    isSample: boolean('is_sample').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('learning_paths_career_idx').on(table.careerId)],
);

export const learningModules = pgTable(
  'learning_modules',
  {
    id: serial('id').primaryKey(),
    pathId: integer('path_id')
      .references(() => learningPaths.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    stageNumber: integer('stage_number').default(1).notNull(),
    objectives: jsonb('objectives').$type<string[]>().default([]).notNull(),
    prerequisites: jsonb('prerequisites').$type<string[]>().default([]).notNull(),
    estimatedHours: integer('estimated_hours').default(10).notNull(),
    completionCriteria: text('completion_criteria').default('').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('learning_modules_path_idx').on(table.pathId)],
);

export const lessons = pgTable(
  'lessons',
  {
    id: serial('id').primaryKey(),
    moduleId: integer('module_id')
      .references(() => learningModules.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    topicKey: text('topic_key').notNull(),
    estimatedMinutes: integer('estimated_minutes').default(45).notNull(),
    exercisePrompt: text('exercise_prompt').notNull(),
    milestoneText: text('milestone_text').default('').notNull(),
    assessmentQuestion: text('assessment_question').default('').notNull(),
    sortOrder: integer('sort_order').default(0).notNull(),
  },
  (table) => [index('lessons_module_idx').on(table.moduleId)],
);

export const resources = pgTable(
  'resources',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    provider: text('provider').notNull(),
    thumbnailUrl: text('thumbnail_url').default('').notNull(),
    externalUrl: text('external_url').notNull(),
    category: text('category').notNull(),
    topic: text('topic').notNull(),
    language: text('language').default('en').notNull(),
    difficultyLevel: text('difficulty_level').default('beginner').notNull(),
    durationLabel: text('duration_label').default('Self-paced').notNull(),
    isFree: boolean('is_free').default(true).notNull(),
    verificationStatus: text('verification_status').default('verified').notNull(),
    lastCheckedAt: text('last_checked_at').default('2026-12-01').notNull(),
    lessonId: integer('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    careerId: integer('career_id').references(() => careers.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('resources_category_idx').on(table.category),
    index('resources_topic_idx').on(table.topic),
  ],
);

export const userRoadmaps = pgTable(
  'user_roadmaps',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    careerId: integer('career_id')
      .references(() => careers.id, { onDelete: 'cascade' })
      .notNull(),
    pathId: integer('path_id')
      .references(() => learningPaths.id, { onDelete: 'cascade' })
      .notNull(),
    customTitle: text('custom_title').default('').notNull(),
    targetDailyMinutes: integer('target_daily_minutes').default(60).notNull(),
    status: text('status').default('active').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_roadmaps_user_idx').on(table.userId)],
);

export const userProgress = pgTable(
  'user_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id')
      .references(() => lessons.id, { onDelete: 'cascade' })
      .notNull(),
    roadmapId: integer('roadmap_id')
      .references(() => userRoadmaps.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').default(false).notNull(),
    notes: text('notes').default('').notNull(),
    completedAt: timestamp('completed_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('user_progress_unique_idx').on(table.userId, table.lessonId)],
);

export const studyPlans = pgTable(
  'study_plans',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').default('My Personalized Study Plan').notNull(),
    dailyMinutes: integer('daily_minutes').default(60).notNull(),
    activeDays: jsonb('active_days').$type<string[]>().default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']).notNull(),
    reminderTime: text('reminder_time').default('19:00').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('study_plans_user_idx').on(table.userId)],
);

export const studyTasks = pgTable(
  'study_tasks',
  {
    id: serial('id').primaryKey(),
    planId: integer('plan_id')
      .references(() => studyPlans.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    lessonId: integer('lesson_id').references(() => lessons.id, { onDelete: 'set null' }),
    resourceId: integer('resource_id').references(() => resources.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    objective: text('objective').notNull(),
    taskDate: text('task_date').notNull(),
    durationMinutes: integer('duration_minutes').default(45).notNull(),
    exerciseNote: text('exercise_note').default('').notNull(),
    taskType: text('task_type').default('study').notNull(),
    completed: boolean('completed').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('study_tasks_user_date_idx').on(table.userId, table.taskDate),
    index('study_tasks_plan_idx').on(table.planId),
  ],
);

export const projects = pgTable(
  'projects',
  {
    id: serial('id').primaryKey(),
    careerId: integer('career_id').references(() => careers.id, { onDelete: 'set null' }),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    level: text('level').default('beginner').notNull(),
    objective: text('objective').notNull(),
    requirements: jsonb('requirements').$type<string[]>().default([]).notNull(),
    technologies: jsonb('technologies').$type<string[]>().default([]).notNull(),
    skillsPracticed: jsonb('skills_practiced').$type<string[]>().default([]).notNull(),
    milestones: jsonb('milestones').$type<string[]>().default([]).notNull(),
    expectedOutput: text('expected_output').notNull(),
    testingRequirements: text('testing_requirements').notNull(),
    documentationRequirements: text('documentation_requirements').notNull(),
    deploymentGuidance: text('deployment_guidance').notNull(),
    isSample: boolean('is_sample').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('projects_level_idx').on(table.level)],
);

export const projectProgress = pgTable(
  'project_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: integer('project_id')
      .references(() => projects.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').default('not_started').notNull(),
    githubUrl: text('github_url').default('').notNull(),
    deployedUrl: text('deployed_url').default('').notNull(),
    completedMilestones: jsonb('completed_milestones').$type<number[]>().default([]).notNull(),
    notes: text('notes').default('').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('project_progress_unique_idx').on(table.userId, table.projectId)],
);

export const opportunities = pgTable(
  'opportunities',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    organization: text('organization').notNull(),
    description: text('description').notNull(),
    category: text('category').notNull(),
    requiredSkills: jsonb('required_skills').$type<string[]>().default([]).notNull(),
    experienceLevel: text('experience_level').default('junior').notNull(),
    location: text('location').default('Remote').notNull(),
    isRemote: boolean('is_remote').default(true).notNull(),
    publishedDate: text('published_date').notNull(),
    deadlineDate: text('deadline_date').notNull(),
    salaryInfo: text('salary_info').default('Not publicly listed').notNull(),
    applicationUrl: text('application_url').notNull(),
    source: text('source').notNull(),
    verifiedAt: text('verified_at').notNull(),
    isExpired: boolean('is_expired').default(false).notNull(),
    isSample: boolean('is_sample').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('opportunities_category_idx').on(table.category)],
);

export const savedOpportunities = pgTable(
  'saved_opportunities',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    opportunityId: integer('opportunity_id')
      .references(() => opportunities.id, { onDelete: 'cascade' })
      .notNull(),
    applicationStatus: text('application_status').default('saved').notNull(),
    reminderDate: text('reminder_date').default('').notNull(),
    notes: text('notes').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_opportunities_unique_idx').on(table.userId, table.opportunityId)],
);

export const savedResources = pgTable(
  'saved_resources',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    resourceId: integer('resource_id')
      .references(() => resources.id, { onDelete: 'cascade' })
      .notNull(),
    completed: boolean('completed').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_resources_unique_idx').on(table.userId, table.resourceId)],
);

export const aiConversations = pgTable(
  'ai_conversations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    careerSlug: text('career_slug').default('').notNull(),
    topicContext: text('topic_context').default('').notNull(),
    locale: text('locale').default('en').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('ai_conversations_user_idx').on(table.userId)],
);

export const aiMessages = pgTable(
  'ai_messages',
  {
    id: serial('id').primaryKey(),
    conversationId: integer('conversation_id')
      .references(() => aiConversations.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull(),
    content: text('content').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('ai_messages_conv_idx').on(table.conversationId)],
);

export const aiUsage = pgTable(
  'ai_usage',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    usageDate: text('usage_date').notNull(),
    messageCount: integer('message_count').default(0).notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('ai_usage_user_date_idx').on(table.userId, table.usageDate)],
);

export const translations = pgTable(
  'translations',
  {
    id: serial('id').primaryKey(),
    locale: text('locale').notNull(),
    key: text('key').notNull(),
    value: text('value').notNull(),
    updatedBy: text('updated_by').default('system').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('translations_locale_key_idx').on(table.locale, table.key)],
);

export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  plan: text('plan').default('free').notNull(),
  status: text('status').default('active').notNull(),
  monthlyPriceUsd: integer('monthly_price_usd').default(0).notNull(),
  providerNote: text('provider_note').default('Free tier active').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const planConfigs = pgTable('plan_configs', {
  id: serial('id').primaryKey(),
  planKey: text('plan_key').notNull().unique(),
  name: text('name').notNull(),
  monthlyPriceUsd: integer('monthly_price_usd').default(0).notNull(),
  dailyAiLimit: integer('daily_ai_limit').default(10).notNull(),
  features: jsonb('features').$type<string[]>().default([]).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    reporterUserId: integer('reporter_user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    targetType: text('target_type').notNull(),
    targetId: integer('target_id').notNull(),
    reason: text('reason').notNull(),
    status: text('status').default('open').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('reports_status_idx').on(table.status)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => profiles.id, { onDelete: 'set null' }),
    actorEmail: text('actor_email').notNull(),
    action: text('action').notNull(),
    targetEntity: text('target_entity').notNull(),
    targetId: text('target_id').default('').notNull(),
    details: jsonb('details').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('audit_logs_created_idx').on(table.createdAt)],
);

export const communityPosts = pgTable(
  'community_posts',
  {
    id: serial('id').primaryKey(),
    authorUserId: integer('author_user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').default('discussion').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    tags: jsonb('tags').$type<string[]>().default([]).notNull(),
    isHidden: boolean('is_hidden').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('community_posts_category_idx').on(table.category)],
);

export const communityReplies = pgTable(
  'community_replies',
  {
    id: serial('id').primaryKey(),
    postId: integer('post_id')
      .references(() => communityPosts.id, { onDelete: 'cascade' })
      .notNull(),
    authorUserId: integer('author_user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    body: text('body').notNull(),
    isHidden: boolean('is_hidden').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('community_replies_post_idx').on(table.postId)],
);

export const careerPrepChecklist = pgTable(
  'career_prep_checklist',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    itemKey: text('item_key').notNull(),
    completed: boolean('completed').default(false).notNull(),
    notes: text('notes').default('').notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('career_prep_user_item_idx').on(table.userId, table.itemKey)],
);

export const certifications = pgTable(
  'certifications',
  {
    id: serial('id').primaryKey(),
    departmentSlug: text('department_slug').notNull(),
    title: text('title').notNull(),
    provider: text('provider').notNull(),
    isFree: boolean('is_free').default(true).notNull(),
    costNote: text('cost_note').notNull(),
    level: text('level').default('beginner').notNull(),
    officialUrl: text('official_url').notNull(),
    whyImportant: text('why_important').notNull(),
    howToGetSteps: jsonb('how_to_get_steps').$type<string[]>().default([]).notNull(),
    prerequisites: jsonb('prerequisites').$type<string[]>().default([]).notNull(),
    financialAidNote: text('financial_aid_note').default('').notNull(),
    verifiedAt: text('verified_at').default('2026-12-15').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('certifications_dept_idx').on(table.departmentSlug)],
);

export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    category: text('category').default('certificate').notNull(),
    issuer: text('issuer').default('').notNull(),
    earnedDate: text('earned_date').default('').notNull(),
    credentialUrl: text('credential_url').default('').notNull(),
    credentialCode: text('credential_code').default('').notNull(),
    notes: text('notes').default('').notNull(),
    isPublic: boolean('is_public').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('user_achievements_user_idx').on(table.userId)],
);

export const techChannels = pgTable(
  'tech_channels',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    platform: text('platform').notNull(),
    region: text('region').default('Global').notNull(),
    category: text('category').default('Hackathons & Competitions').notNull(),
    description: text('description').notNull(),
    officialUrl: text('official_url').notNull(),
    handleOrSearchTip: text('handle_or_search_tip').default('').notNull(),
    howToUseForOpps: text('how_to_use_for_opps').notNull(),
    verifiedAt: text('verified_at').default('2026-12-15').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('tech_channels_platform_idx').on(table.platform),
    index('tech_channels_region_idx').on(table.region),
  ],
);

export const dailyStudyLogs = pgTable(
  'daily_study_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    logDate: text('log_date').notNull(),
    minutesStudied: integer('minutes_studied').default(30).notNull(),
    sessionsCount: integer('sessions_count').default(1).notNull(),
    activityType: text('activity_type').default('coding').notNull(),
    note: text('note').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('daily_study_logs_user_date_idx').on(table.userId, table.logDate),
    index('daily_study_logs_user_idx').on(table.userId),
  ],
);

export const profilesRelations = relations(profiles, ({ many, one }) => ({
  roadmaps: many(userRoadmaps),
  progress: many(userProgress),
  studyPlans: many(studyPlans),
  savedOpportunities: many(savedOpportunities),
  savedResources: many(savedResources),
  conversations: many(aiConversations),
  subscription: one(subscriptions, {
    fields: [profiles.id],
    references: [subscriptions.userId],
  }),
}));

export const careerCategoriesRelations = relations(careerCategories, ({ many }) => ({
  careers: many(careers),
}));

export const careersRelations = relations(careers, ({ one, many }) => ({
  category: one(careerCategories, {
    fields: [careers.categoryId],
    references: [careerCategories.id],
  }),
  learningPaths: many(learningPaths),
  careerSkills: many(careerSkills),
}));
