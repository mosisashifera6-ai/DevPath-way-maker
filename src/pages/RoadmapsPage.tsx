import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, ExternalLink, MessageSquareCode } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface UserRoadmapRow {
  id: number;
  careerId: number;
  pathId: number;
  customTitle: string;
  targetDailyMinutes: number;
  status: string;
}

interface ProgressRow {
  lessonId: number;
  roadmapId: number;
  completed: boolean;
  notes: string;
}

export const RoadmapsPage: React.FC = () => {
  const { catalog, profile, firebaseUser, navigate, notify } = useApp();
  const [userRoadmaps, setUserRoadmaps] = useState<UserRoadmapRow[]>([]);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCareerSlug, setSelectedCareerSlug] = useState(
    profile?.selectedCareerSlug || 'full-stack-web-developer',
  );
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});

  const loadRoadmaps = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/roadmaps');
      if (res.ok) {
        const data = await res.json();
        setUserRoadmaps(data.roadmaps ?? []);
        setProgress(data.progress ?? []);
        const map: Record<number, string> = {};
        for (const p of data.progress ?? []) {
          map[p.lessonId] = p.notes ?? '';
        }
        setNotesDraft(map);
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadRoadmaps();
  }, [loadRoadmaps]);

  const activeRoadmap = userRoadmaps[0] ?? null;

  const activePath = useMemo(() => {
    if (!catalog) return null;
    if (activeRoadmap) {
      return catalog.learningPaths.find((lp) => lp.id === activeRoadmap.pathId) ?? null;
    }
    const career = catalog.careers.find((c) => c.slug === selectedCareerSlug);
    return career ? catalog.learningPaths.find((lp) => lp.careerId === career.id) ?? null : null;
  }, [catalog, activeRoadmap, selectedCareerSlug]);

  const progressMap = useMemo(
    () => new Map(progress.map((p) => [p.lessonId, p])),
    [progress],
  );

  const handleGenerate = async () => {
    try {
      const res = await authFetch('/api/roadmaps/generate', {
        method: 'POST',
        body: JSON.stringify({ careerSlug: selectedCareerSlug }),
      });
      if (!res.ok) throw new Error('Failed to activate roadmap.');
      await loadRoadmaps();
      notify('Personalized roadmap activated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to generate roadmap.', 'error');
    }
  };

  const toggleLesson = async (lessonId: number, currentCompleted: boolean) => {
    if (!activeRoadmap) {
      notify('Activate this roadmap first to save progress.', 'info');
      return;
    }
    try {
      const res = await authFetch('/api/roadmaps/progress', {
        method: 'POST',
        body: JSON.stringify({
          roadmapId: activeRoadmap.id,
          lessonId,
          completed: !currentCompleted,
          notes: notesDraft[lessonId] ?? '',
        }),
      });
      if (!res.ok) throw new Error('Could not update topic progress.');
      await loadRoadmaps();
      notify(!currentCompleted ? 'Topic marked completed.' : 'Topic marked incomplete.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save progress.', 'error');
    }
  };

  const totalLessons = activePath?.modules?.reduce((acc, m) => acc + (m.lessons?.length ?? 0), 0) ?? 0;
  const completedCount =
    activePath?.modules?.reduce(
      (acc, m) => acc + (m.lessons?.filter((l) => progressMap.get(l.id)?.completed).length ?? 0),
      0,
    ) ?? 0;
  const pct = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Personalized Learning Roadmap
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Track stages, modules, exercises, assessments, and linked external documentation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select career roadmap"
            value={selectedCareerSlug}
            onChange={(e) => setSelectedCareerSlug(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            {(catalog?.careers ?? []).map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.title}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleGenerate}
            className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5249C9]"
          >
            Activate Roadmap
          </button>
        </div>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-[#11192E]">
          Loading roadmap...
        </div>
      ) : !activePath ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#11192E]">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Select a career above and click Activate Roadmap to build your personalized study sequence.
          </p>
        </div>
      ) : (
        <>
          {/* Progress Summary */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                  {activePath.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {activePath.level} path · {activePath.estimatedWeeks} weeks estimated ·{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {completedCount}/{totalLessons}
                  </span>{' '}
                  topics completed ({pct}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/planner')}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Open Daily Planner
              </button>
            </div>
            <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-[#16A36A] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Stages & Modules */}
          <div className="space-y-5">
            {(activePath.modules ?? []).map((mod) => (
              <section
                key={mod.id}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#10172A] dark:text-white">
                      {mod.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      Estimated <span className="font-mono tabular-nums">{mod.estimatedHours}h</span> · Completion: {mod.completionCriteria}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-3 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">Objectives</p>
                    <ul className="mt-1 space-y-1">
                      {mod.objectives.map((o) => <li key={o}>• {o}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-200">Prerequisites</p>
                    <ul className="mt-1 space-y-1">
                      {mod.prerequisites.map((pr) => <li key={pr}>• {pr}</li>)}
                    </ul>
                  </div>
                </div>

                {/* Lessons */}
                <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
                  {(mod.lessons ?? []).map((les) => {
                    const isDone = Boolean(progressMap.get(les.id)?.completed);
                    const linkedResources = (catalog?.resources ?? []).filter((r) => r.lessonId === les.id);

                    return (
                      <div key={les.id} className="py-4 first:pt-2 last:pb-0">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => toggleLesson(les.id, isDone)}
                              aria-label={isDone ? `Mark ${les.title} incomplete` : `Mark ${les.title} completed`}
                              className="mt-0.5 text-[#635BDB] shrink-0"
                            >
                              {isDone ? (
                                <CheckCircle2 className="h-5 w-5 text-[#16A36A]" />
                              ) : (
                                <Circle className="h-5 w-5 text-slate-400 hover:text-[#635BDB]" />
                              )}
                            </button>
                            <div>
                              <h4
                                className={`text-sm font-semibold ${
                                  isDone
                                    ? 'line-through text-slate-400 dark:text-slate-500'
                                    : 'text-[#10172A] dark:text-white'
                                }`}
                              >
                                {les.title}
                              </h4>
                              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{les.summary}</p>
                              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                                <strong>Practice Exercise:</strong> {les.exercisePrompt}
                              </p>
                              {les.assessmentQuestion && (
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                  <strong>Self-Check:</strong> {les.assessmentQuestion}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              {les.estimatedMinutes} min
                            </span>
                            <button
                              type="button"
                              onClick={() => navigate(`/mentor?topic=${encodeURIComponent(les.title)}`)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#635BDB] hover:underline"
                            >
                              <MessageSquareCode className="h-3.5 w-3.5" />
                              <span>Ask Mentor</span>
                            </button>
                          </div>
                        </div>

                        {linkedResources.length > 0 && (
                          <div className="mt-2 ml-8 flex flex-wrap gap-3">
                            {linkedResources.map((r) => (
                              <a
                                key={r.id}
                                href={r.externalUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#3987FF] hover:underline"
                              >
                                <span>{r.provider}: {r.title}</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
