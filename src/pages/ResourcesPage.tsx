import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, CheckCircle2, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface SavedResourceRow {
  resourceId: number;
  completed: boolean;
}

export const ResourcesPage: React.FC<{ inWorkspace?: boolean }> = ({ inWorkspace = false }) => {
  const { catalog, firebaseUser, navigate, notify, t } = useApp();
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [priceFilter, setPriceFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedRows, setSavedRows] = useState<SavedResourceRow[]>([]);

  const loadSaved = useCallback(async () => {
    if (!firebaseUser) return;
    const res = await authFetch('/api/resources/saved');
    if (res.ok) {
      const data = await res.json();
      setSavedRows(data.savedResources ?? []);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const savedMap = useMemo(
    () => new Map(savedRows.map((s) => [s.resourceId, s])),
    [savedRows],
  );

  const resources = catalog?.resources ?? [];
  const categories = useMemo(
    () => Array.from(new Set(resources.map((r) => r.category))).sort(),
    [resources],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return resources.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (levelFilter !== 'all' && r.difficultyLevel !== levelFilter) return false;
      if (priceFilter === 'free' && !r.isFree) return false;
      if (priceFilter === 'paid' && r.isFree) return false;
      if (savedOnly && !savedMap.has(r.id)) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.provider.toLowerCase().includes(q) ||
        r.topic.toLowerCase().includes(q)
      );
    });
  }, [resources, categoryFilter, levelFilter, priceFilter, savedOnly, savedMap, query]);

  const handleToggle = async (resourceId: number, action: 'save' | 'complete') => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    try {
      const res = await authFetch('/api/resources/toggle', {
        method: 'POST',
        body: JSON.stringify({ resourceId, action }),
      });
      if (!res.ok) throw new Error('Unable to update resource status.');
      await loadSaved();
      notify(action === 'save' ? 'Bookmark updated.' : 'Completion status updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.', 'error');
    }
  };

  return (
    <div className={inWorkspace ? 'space-y-6' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6'}>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
            Learning Resource Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {t('common.externalNote')} · Curated official documentation, freeCodeCamp, Traversy Media, Programming with Mosh, and university platforms.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search MDN, React, Python, SQL..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <select
          aria-label="Filter by difficulty"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="all">All Levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>

        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(['all', 'free', 'paid'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPriceFilter(p)}
              className={`rounded-md px-3 py-1 text-xs font-medium capitalize ${
                priceFilter === p ? 'bg-[#10172A] text-white dark:bg-[#635BDB]' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {firebaseUser && (
          <button
            type="button"
            onClick={() => setSavedOnly((s) => !s)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium ${
              savedOnly
                ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#635BDB]'
                : 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            Saved Only ({savedRows.length})
          </button>
        )}
      </div>

      {/* Resource Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((resItem) => {
          const saved = savedMap.get(resItem.id);
          return (
            <article
              key={resItem.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{resItem.provider} · {resItem.isFree ? 'Free' : 'Paid'}</span>
                  <span className="font-mono text-[11px]">{resItem.verificationStatus} · {resItem.lastCheckedAt}</span>
                </div>

                <h2 className="mt-2 font-display text-base font-bold text-[#10172A] dark:text-white">
                  {resItem.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{resItem.topic}</p>
                <p className="mt-2 text-xs text-slate-500">
                  {resItem.category} · {resItem.difficultyLevel} · {resItem.durationLabel}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                <a
                  href={resItem.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3987FF] hover:underline"
                >
                  <span>Open External Site</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggle(resItem.id, 'save')}
                    aria-label="Save resource"
                    className={`rounded p-1.5 ${saved ? 'text-[#635BDB]' : 'text-slate-400 hover:text-slate-700'}`}
                  >
                    <Bookmark className="h-4 w-4" fill={saved ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggle(resItem.id, 'complete')}
                    aria-label="Mark resource completed"
                    className={`rounded p-1.5 ${saved?.completed ? 'text-[#16A36A]' : 'text-slate-400 hover:text-[#16A36A]'}`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
