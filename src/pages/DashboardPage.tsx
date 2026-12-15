import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookmarkCheck,
  Calendar,
  CheckCircle2,
  Compass,
  FolderGit2,
  MessageSquareCode,
  Radio,
  Terminal,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { DailyContributionTracker } from '../components/DailyContributionTracker.tsx';

interface StudyTask {
  id: number;
  title: string;
  taskDate: string;
  durationMinutes: number;
  completed: boolean;
}

export const DashboardPage: React.FC = () => {
  const { profile, catalog, aiQuota, subscription, navigate, firebaseUser } = useApp();
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [completedLessons, setCompletedLessons] = useState(0);
  const [totalLessons, setTotalLessons] = useState(0);
  const [savedOppsCount, setSavedOppsCount] = useState(0);

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;

    Promise.all([
      authFetch('/api/planner').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/roadmaps').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/opportunities/saved').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([plannerData, roadmapData, oppData]) => {
        if (!active) return;
        if (plannerData?.tasks) setTasks(plannerData.tasks);
        if (oppData?.savedOpportunities) setSavedOppsCount(oppData.savedOpportunities.length);
        if (roadmapData?.roadmaps?.[0] && catalog) {
          const activePath = catalog.learningPaths.find((lp) => lp.id === roadmapData.roadmaps[0].pathId);
          const allLessons = activePath?.modules?.flatMap((m) => m.lessons ?? []) ?? [];
          setTotalLessons(allLessons.length);
          const doneIds = new Set(
            (roadmapData.progress ?? [])
              .filter((p: { completed: boolean }) => p.completed)
              .map((p: { lessonId: number }) => p.lessonId),
          );
          setCompletedLessons(allLessons.filter((l) => doneIds.has(l.id)).length);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [firebaseUser, catalog]);

  const activeCareer = catalog?.careers.find((c) => c.slug === profile?.selectedCareerSlug) ?? null;
  const todayIso = new Date().toISOString().slice(0, 10);
  const todaysTasks = tasks.filter((t) => t.taskDate === todayIso || !t.completed).slice(0, 4);

  return (
    <div className="space-y-6">
      {!profile?.onboardingCompleted && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#635BDB]/40 bg-white p-5 sm:flex-row sm:items-center dark:bg-[#11192E]">
          <div>
            <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
              Complete your onboarding to customize your study plan
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
              Set your target career, daily minutes, and experience level in under 60 seconds.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/onboarding')}
            className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#5249C9]"
          >
            Start Onboarding
          </button>
        </div>
      )}

      {/* Header Greeting */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-[#635BDB] dark:text-[#8E87FF]">
              {activeCareer ? activeCareer.title : 'Technology Career Explorer'} · {profile?.experienceLevel ?? 'beginner'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#10172A] dark:text-white">
              Welcome back, {profile?.fullName || 'Learner'}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigate('/mentor')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249C9]"
            >
              <MessageSquareCode className="h-4 w-4" />
              <span>Ask AI Mentor</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/roadmaps')}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <span>Resume Roadmap</span>
            </button>
          </div>
        </div>
      </div>

      {/* 365-Day GitHub-Style Daily Tracker */}
      <DailyContributionTracker />

      {/* Simple Step-by-Step Order Strip */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-[#10172A] dark:text-white">
              Simple Order to Follow (Step 1 → Step 8)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Follow this exact path in order so you build strong programming habits without confusion.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/programmer-guide')}
            className="text-xs font-semibold text-[#635BDB] hover:underline dark:text-[#A5A0FF]"
          >
            Open Programmer Rules &amp; Full Order →
          </button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {[
            { num: '1', label: 'Pick Career', path: '/my-career' },
            { num: '2', label: 'Roadmap', path: '/roadmaps' },
            { num: '3', label: 'Daily Plan', path: '/planner' },
            { num: '4', label: 'Docs & AI', path: '/resources' },
            { num: '5', label: 'Code Rules', path: '/programmer-guide' },
            { num: '6', label: 'Projects', path: '/projects' },
            { num: '7', label: 'Certs & Vault', path: '/vault' },
            { num: '8', label: 'Channels & Jobs', path: '/channels' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => navigate(s.path)}
              className="flex flex-col items-start rounded-lg border border-slate-200 bg-[#F7F8FC] p-3 text-left transition-colors hover:border-[#635BDB] dark:border-slate-800 dark:bg-[#0B1120]"
            >
              <span className="font-mono text-[11px] font-bold text-[#635BDB] dark:text-[#A5A0FF]">
                Step {s.num}
              </span>
              <span className="mt-0.5 text-xs font-semibold text-[#10172A] dark:text-white">
                {s.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Roadmap Progress</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
            {completedLessons}/{totalLessons || 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">Topics completed</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Daily Study Target</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
            {profile?.dailyStudyMinutes ?? 60} min
          </p>
          <p className="mt-1 text-xs text-slate-500">{profile?.weeklyStudyDays ?? 5} days/week</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
          <p className="text-xs text-slate-500 dark:text-slate-400">AI Mentor Quota Today</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
            {aiQuota.usedToday}/{aiQuota.dailyLimit}
          </p>
          <p className="mt-1 text-xs text-slate-500 capitalize">{subscription.plan} plan</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tracked Opportunities</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
            {savedOppsCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">Saved applications</p>
        </div>
      </div>

      {/* Main Split: Study Queue & Career Snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#11192E]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
              Upcoming Study Tasks
            </h2>
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BDB] hover:underline"
            >
              <Calendar className="h-3.5 w-3.5" />
              <span>Open Planner</span>
            </button>
          </div>

          {todaysTasks.length === 0 ? (
            <div className="mt-5 rounded-lg border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                No study tasks scheduled yet. Activate a roadmap or add a task in Daily Planner.
              </p>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="mt-3 rounded-lg bg-[#10172A] px-4 py-2 text-xs font-semibold text-white dark:bg-[#635BDB]"
              >
                Create Study Task
              </button>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {todaysTasks.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <CheckCircle2
                      className={`h-4 w-4 shrink-0 ${task.completed ? 'text-[#16A36A]' : 'text-slate-300 dark:text-slate-600'}`}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#10172A] dark:text-white">
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">{task.taskDate}</p>
                    </div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-500 shrink-0">
                    {task.durationMinutes}m
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 space-y-4 dark:border-slate-800 dark:bg-[#11192E]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
              Quick Workspace Actions
            </h2>
            <Compass className="h-4 w-4 text-[#635BDB]" />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => navigate('/my-career')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-semibold text-[#10172A] dark:text-white">My Career Track</p>
                <p className="text-xs text-slate-500">{activeCareer?.title ?? 'Select a primary career'}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/programmer-guide')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <Terminal className="h-4 w-4 text-[#635BDB]" />
                <div>
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">Must-Follow Programmer Rules</p>
                  <p className="text-xs text-slate-500">Git, debugging, clean code &amp; security habits</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/projects')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <FolderGit2 className="h-4 w-4 text-[#3987FF]" />
                <div>
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">Portfolio Projects</p>
                  <p className="text-xs text-slate-500">Link GitHub repos & track milestones</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/vault')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <BookmarkCheck className="h-4 w-4 text-[#16A36A]" />
                <div>
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">Credential &amp; Portfolio Vault</p>
                  <p className="text-xs text-slate-500">Store certificates, links, badges &amp; handles</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/certifications')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <Award className="h-4 w-4 text-[#635BDB]" />
                <div>
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">Free &amp; Paid Certifications</p>
                  <p className="text-xs text-slate-500">Where to get credentials &amp; financial aid</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/channels')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div className="flex items-center gap-3">
                <Radio className="h-4 w-4 text-[#3987FF]" />
                <div>
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">Tech Channels &amp; Hackathons</p>
                  <p className="text-xs text-slate-500">Global &amp; Ethiopia Telegram, LinkedIn &amp; events</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/opportunities')}
              className="flex w-full items-center justify-between rounded-lg border border-slate-200 p-3.5 text-left hover:border-[#635BDB] dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-semibold text-[#10172A] dark:text-white">Opportunity Center</p>
                <p className="text-xs text-slate-500">Compare your skills against live portals</p>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400" />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
