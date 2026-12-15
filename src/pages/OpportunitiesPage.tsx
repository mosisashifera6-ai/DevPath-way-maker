import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bookmark, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface SavedOppRow {
  opportunityId: number;
  applicationStatus: 'saved' | 'applying' | 'applied' | 'interviewing' | 'archived';
  reminderDate: string;
  notes: string;
}

export const OpportunitiesPage: React.FC<{ inWorkspace?: boolean }> = ({ inWorkspace = false }) => {
  const { catalog, profile, firebaseUser, navigate, notify } = useApp();
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [remoteOnly, setRemoteOnly] = useState(false);
  const [hideExpired, setHideExpired] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedRows, setSavedRows] = useState<SavedOppRow[]>([]);

  const loadSaved = useCallback(async () => {
    if (!firebaseUser) return;
    const res = await authFetch('/api/opportunities/saved');
    if (res.ok) {
      const data = await res.json();
      setSavedRows(data.savedOpportunities ?? []);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadSaved();
  }, [loadSaved]);

  const savedMap = useMemo(
    () => new Map(savedRows.map((s) => [s.opportunityId, s])),
    [savedRows],
  );

  const opportunities = catalog?.opportunities ?? [];
  const categories = useMemo(
    () => Array.from(new Set(opportunities.map((o) => o.category))).sort(),
    [opportunities],
  );

  const userSkillsLower = useMemo(
    () => new Set((profile?.currentSkills ?? []).map((s) => s.toLowerCase())),
    [profile],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return opportunities.filter((o) => {
      if (categoryFilter !== 'all' && o.category !== categoryFilter) return false;
      if (remoteOnly && !o.isRemote) return false;
      if (hideExpired && o.isExpired) return false;
      if (savedOnly && !savedMap.has(o.id)) return false;
      if (!q) return true;
      return (
        o.title.toLowerCase().includes(q) ||
        o.organization.toLowerCase().includes(q) ||
        o.requiredSkills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [opportunities, categoryFilter, remoteOnly, hideExpired, savedOnly, savedMap, query]);

  const trackOpportunity = async (
    opportunityId: number,
    applicationStatus: SavedOppRow['applicationStatus'] | 'remove',
    reminderDate = '',
  ) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    try {
      const res = await authFetch('/api/opportunities/track', {
        method: 'POST',
        body: JSON.stringify({ opportunityId, applicationStatus, reminderDate }),
      });
      if (!res.ok) throw new Error('Unable to update application tracker.');
      await loadSaved();
      notify('Opportunity tracker updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className={inWorkspace ? 'space-y-6' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6'}>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
            Technology Opportunity Center
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Verified job portals, internships, freelance boards, and Ethiojobs listings with skills-gap comparison and application tracking.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roles, React, Remote, Ethiojobs..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter opportunities by category"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <option value="all">All Categories</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900">
          <input
            type="checkbox"
            checked={remoteOnly}
            onChange={(e) => setRemoteOnly(e.target.checked)}
            className="accent-[#635BDB]"
          />
          <span>Remote Only</span>
        </label>

        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-900">
          <input
            type="checkbox"
            checked={hideExpired}
            onChange={(e) => setHideExpired(e.target.checked)}
            className="accent-[#635BDB]"
          />
          <span>Hide Expired</span>
        </label>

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
            Saved & Applied ({savedRows.length})
          </button>
        )}
      </div>

      {/* Opportunity List */}
      <div className="space-y-4">
        {filtered.map((opp) => {
          const tracked = savedMap.get(opp.id);
          const matchedSkills = opp.requiredSkills.filter((s) =>
            userSkillsLower.has(s.toLowerCase()),
          );
          const missingSkills = opp.requiredSkills.filter(
            (s) => !userSkillsLower.has(s.toLowerCase()),
          );

          return (
            <article
              key={opp.id}
              className={`rounded-xl border bg-white p-6 dark:bg-[#11192E] ${
                opp.isExpired
                  ? 'border-amber-300/80 opacity-85 dark:border-amber-800/70'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#635BDB]">{opp.organization}</span>
                    <span>·</span>
                    <span>{opp.category}</span>
                    <span>·</span>
                    <span>{opp.location}</span>
                    {opp.isExpired && (
                      <>
                        <span>·</span>
                        <span className="font-semibold text-amber-700 dark:text-amber-400">
                          Expired Listing
                        </span>
                      </>
                    )}
                    {opp.isSample && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-slate-500">Sample Reference</span>
                      </>
                    )}
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                    {opp.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">{opp.description}</p>

                  <div className="pt-1 text-xs text-slate-500 space-y-1">
                    <p>
                      <strong>Source:</strong> {opp.source} · <strong>Verified:</strong>{' '}
                      <span className="font-mono tabular-nums">{opp.verifiedAt}</span> ·{' '}
                      <strong>Deadline:</strong>{' '}
                      <span className="font-mono tabular-nums">{opp.deadlineDate}</span> ·{' '}
                      <strong>Compensation:</strong> {opp.salaryInfo}
                    </p>
                    {firebaseUser && opp.requiredSkills.length > 0 && (
                      <p>
                        <strong>Skills Gap Check:</strong>{' '}
                        <span className="text-[#16A36A]">
                          Matched ({matchedSkills.length})
                        </span>{' '}
                        ·{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          To practice: {missingSkills.length ? missingSkills.join(', ') : 'All listed skills matched'}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
                  <a
                    href={opp.applicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] dark:bg-[#635BDB]"
                  >
                    <span>Open Official Portal</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>

                  {tracked ? (
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Application status"
                        value={tracked.applicationStatus}
                        onChange={(e) =>
                          trackOpportunity(
                            opp.id,
                            e.target.value as SavedOppRow['applicationStatus'],
                          )
                        }
                        className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        <option value="saved">Saved</option>
                        <option value="applying">Applying</option>
                        <option value="applied">Applied</option>
                        <option value="interviewing">Interviewing</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => trackOpportunity(opp.id, 'remove')}
                        className="text-xs text-slate-500 hover:text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => trackOpportunity(opp.id, 'saved', opp.deadlineDate)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      <span>Save & Track</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
