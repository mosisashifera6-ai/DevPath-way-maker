export type LocaleCode = 'en' | 'om' | 'am';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced' | 'professional';
export type UserRole =
  | 'learner'
  | 'super_admin'
  | 'content_manager'
  | 'resource_reviewer'
  | 'opportunity_reviewer'
  | 'translator'
  | 'moderator';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  avatarUrl: string;
  role: UserRole;
  preferredLanguage: LocaleCode;
  experienceLevel: ExperienceLevel;
  dailyStudyMinutes: number;
  weeklyStudyDays: number;
  learningPreferences: string[];
  currentSkills: string[];
  techInterests: string[];
  careerObjective: string;
  selectedCareerSlug: string;
  onboardingCompleted: boolean;
  privacyPublicProfile: boolean;
  bio: string;
  githubHandle: string;
  linkedinUrl: string;
  portfolioUrl: string;
  telegramHandle: string;
}

export interface CareerCategory {
  id: number;
  slug: string;
  name: string;
  nameOm: string;
  nameAm: string;
  overview: string;
  overviewOm: string;
  overviewAm: string;
  iconKey: string;
  sortOrder: number;
}

export interface Career {
  id: number;
  categoryId: number;
  slug: string;
  title: string;
  titleOm: string;
  titleAm: string;
  summary: string;
  overview: string;
  responsibilities: string[];
  languages: string[];
  technologies: string[];
  tools: string[];
  beginnerPrereqs: string[];
  intermediateReqs: string[];
  advancedReqs: string[];
  progressionPaths: string[];
  interviewTopics: string[];
  demandNote: string;
  isSample: boolean;
}

export interface Skill {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
}

export interface Lesson {
  id: number;
  moduleId: number;
  title: string;
  summary: string;
  topicKey: string;
  estimatedMinutes: number;
  exercisePrompt: string;
  milestoneText: string;
  assessmentQuestion: string;
  sortOrder: number;
}

export interface LearningModule {
  id: number;
  pathId: number;
  title: string;
  stageNumber: number;
  objectives: string[];
  prerequisites: string[];
  estimatedHours: number;
  completionCriteria: string;
  sortOrder: number;
  lessons?: Lesson[];
}

export interface LearningPath {
  id: number;
  careerId: number;
  slug: string;
  title: string;
  level: ExperienceLevel;
  estimatedWeeks: number;
  description: string;
  isSample: boolean;
  modules?: LearningModule[];
}

export interface LearningResource {
  id: number;
  title: string;
  provider: string;
  thumbnailUrl: string;
  externalUrl: string;
  category: string;
  topic: string;
  language: string;
  difficultyLevel: ExperienceLevel;
  durationLabel: string;
  isFree: boolean;
  verificationStatus: 'verified' | 'pending' | 'flagged';
  lastCheckedAt: string;
  lessonId: number | null;
  careerId: number | null;
}

export interface ProjectTemplate {
  id: number;
  careerId: number | null;
  slug: string;
  title: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  objective: string;
  requirements: string[];
  technologies: string[];
  skillsPracticed: string[];
  milestones: string[];
  expectedOutput: string;
  testingRequirements: string;
  documentationRequirements: string;
  deploymentGuidance: string;
  isSample: boolean;
}

export interface OpportunityItem {
  id: number;
  title: string;
  organization: string;
  description: string;
  category: string;
  requiredSkills: string[];
  experienceLevel: string;
  location: string;
  isRemote: boolean;
  publishedDate: string;
  deadlineDate: string;
  salaryInfo: string;
  applicationUrl: string;
  source: string;
  verifiedAt: string;
  isExpired: boolean;
  isSample: boolean;
}

export interface PlanConfig {
  id: number;
  planKey: 'free' | 'premium';
  name: string;
  monthlyPriceUsd: number;
  dailyAiLimit: number;
  features: string[];
}

export interface CertificationItem {
  id: number;
  departmentSlug: string;
  title: string;
  provider: string;
  isFree: boolean;
  costNote: string;
  level: ExperienceLevel;
  officialUrl: string;
  whyImportant: string;
  howToGetSteps: string[];
  prerequisites: string[];
  financialAidNote: string;
  verifiedAt: string;
}

export type AchievementCategory =
  | 'certificate'
  | 'portfolio_link'
  | 'hackathon_award'
  | 'badge'
  | 'social_profile';

export interface UserAchievement {
  id: number;
  userId: number;
  title: string;
  category: AchievementCategory;
  issuer: string;
  earnedDate: string;
  credentialUrl: string;
  credentialCode: string;
  notes: string;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TechChannelItem {
  id: number;
  name: string;
  platform: string;
  region: string;
  category: string;
  description: string;
  officialUrl: string;
  handleOrSearchTip: string;
  howToUseForOpps: string;
  verifiedAt: string;
}

export interface DailyTrackerDay {
  date: string;
  totalMinutes: number;
  totalCount: number;
  manualSessions: number;
  completedTasks: number;
  completedLessons: number;
  activityType: string;
  note: string;
}

export interface CatalogPayload {
  categories: CareerCategory[];
  careers: Career[];
  skills: Skill[];
  learningPaths: LearningPath[];
  resources: LearningResource[];
  projects: ProjectTemplate[];
  opportunities: OpportunityItem[];
  plans: PlanConfig[];
  translations: Record<string, Record<string, string>>;
  certifications: CertificationItem[];
  techChannels: TechChannelItem[];
}
