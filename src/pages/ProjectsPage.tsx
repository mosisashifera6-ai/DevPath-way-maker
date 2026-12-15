import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, FolderGit2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface ProjectProgressRow {
  projectId: number;
  status: 'not_started' | 'in_progress' | 'completed';
  githubUrl: string;
  deployedUrl: string;
  completedMilestones: number[];
  notes: string;
}

export const ProjectsPage: React.FC = () => {
  const { catalog, firebaseUser, notify } = useApp();
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [progressRows, setProgressRows] = useState<ProjectProgressRow[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [githubInput, setGithubInput] = useState('');
  const [deployedInput, setDeployedInput] = useState('');
  const [statusInput, setStatusInput] = useState<'not_started' | 'in_progress' | 'completed'>('in_progress');

  const loadProgress = useCallback(async () => {
    if (!firebaseUser) return;
    const res = await authFetch('/api/projects/progress');
    if (res.ok) {
      const data = await res.json();
      setProgressRows(data.projectProgress ?? []);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const progressMap = useMemo(
    () => new Map(progressRows.map((p) => [p.projectId, p])),
    [progressRows],
  );

  const projects = (catalog?.projects ?? []).filter(
    (p) => levelFilter === 'all' || p.level === levelFilter,
  );

  const startEditing = (projectId: number) => {
    const existing = progressMap.get(projectId);
    setEditingId(projectId);
    setGithubInput(existing?.githubUrl ?? '');
    setDeployedInput(existing?.deployedUrl ?? '');
    setStatusInput(existing?.status ?? 'in_progress');
  };

  const saveProjectProgress = async (projectId: number, completedMilestones?: number[]) => {
    const existing = progressMap.get(projectId);
    try {
      const res = await authFetch('/api/projects/progress', {
        method: 'POST',
        body: JSON.stringify({
          projectId,
          status: editingId === projectId ? statusInput : (existing?.status ?? 'in_progress'),
          githubUrl: editingId === projectId ? githubInput : (existing?.githubUrl ?? ''),
          deployedUrl: editingId === projectId ? deployedInput : (existing?.deployedUrl ?? ''),
          completedMilestones: completedMilestones ?? existing?.completedMilestones ?? [],
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Could not save project progress.');
      }
      setEditingId(null);
      await loadProgress();
      notify('Portfolio project updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const toggleMilestone = async (projectId: number, idx: number) => {
    const existing = progressMap.get(projectId);
    const current = existing?.completedMilestones ?? [];
    const next = current.includes(idx) ? current.filter((i) => i !== idx) : [...current, idx];
    await saveProjectProgress(projectId, next);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Project & Portfolio Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Practice real engineering requirements, track milestones, and link your GitHub repositories and deployments.
          </p>
        </div>

        <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
          {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                levelFilter === lvl ? 'bg-white text-slate-900 shadow-sm dark:bg-[#635BDB] dark:text-white' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {projects.map((proj) => {
          const prog = progressMap.get(proj.id);
          const doneMilestones = prog?.completedMilestones ?? [];

          return (
            <article
              key={proj.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="capitalize font-semibold text-[#635BDB]">{proj.level} Project</span>
                  <span className="capitalize">{(prog?.status ?? 'not_started').replace('_', ' ')}</span>
                </div>

                <div>
                  <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                    {proj.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{proj.objective}</p>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">Technologies & Skills</p>
                  <p className="mt-0.5">{proj.technologies.join(' · ')}</p>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">Development Milestones</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {proj.milestones.map((m, idx) => {
                      const checked = doneMilestones.includes(idx);
                      return (
                        <li key={m} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleMilestone(proj.id, idx)}
                            className="h-4 w-4 rounded border-slate-300 accent-[#16A36A]"
                          />
                          <span className={checked ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-300'}>
                            {m}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs space-y-1 dark:border-slate-800 dark:bg-slate-900/60">
                  <p><strong>Testing:</strong> {proj.testingRequirements}</p>
                  <p><strong>Docs:</strong> {proj.documentationRequirements}</p>
                  <p><strong>Deployment:</strong> {proj.deploymentGuidance}</p>
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4 dark:border-slate-800">
                {editingId === proj.id ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="url"
                        value={githubInput}
                        onChange={(e) => setGithubInput(e.target.value)}
                        placeholder="https://github.com/username/repo"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <input
                        type="url"
                        value={deployedInput}
                        onChange={(e) => setDeployedInput(e.target.value)}
                        placeholder="https://your-app.vercel.app"
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={statusInput}
                        onChange={(e) => setStatusInput(e.target.value as 'not_started' | 'in_progress' | 'completed')}
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="not_started">Not Started</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                      </select>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium dark:border-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => saveProjectProgress(proj.id)}
                          className="rounded-lg bg-[#635BDB] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Save Links
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-3 text-xs">
                      {prog?.githubUrl && (
                        <a href={prog.githubUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#3987FF] hover:underline">
                          <FolderGit2 className="h-3.5 w-3.5" />
                          <span>GitHub Repo</span>
                        </a>
                      )}
                      {prog?.deployedUrl && (
                        <a href={prog.deployedUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[#16A36A] hover:underline">
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Live Demo</span>
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditing(proj.id)}
                      className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {prog?.githubUrl ? 'Update Repo & Status' : 'Link GitHub & Start'}
                    </button>
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
