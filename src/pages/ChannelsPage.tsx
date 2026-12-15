import React, { useMemo, useState } from 'react';
import { BookmarkPlus, CheckCircle2, ExternalLink, Globe, Radio, Search, ShieldAlert } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { TechChannelItem } from '../types/devpath.ts';

export const ChannelsPage: React.FC<{ inWorkspace?: boolean }> = ({ inWorkspace = false }) => {
  const { catalog, firebaseUser, navigate, notify } = useApp();
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'all' | 'Ethiopia & Africa' | 'Global'>('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedIds, setSavedIds] = useState<Record<number, boolean>>({});

  const channels = catalog?.techChannels ?? [];

  const platforms = useMemo(
    () => Array.from(new Set(channels.map((ch) => ch.platform))).sort(),
    [channels],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return channels.filter((ch) => {
      if (regionFilter !== 'all' && ch.region !== regionFilter) return false;
      if (platformFilter !== 'all' && ch.platform !== platformFilter) return false;
      if (!q) return true;
      return (
        ch.name.toLowerCase().includes(q) ||
        ch.platform.toLowerCase().includes(q) ||
        ch.category.toLowerCase().includes(q) ||
        ch.description.toLowerCase().includes(q) ||
        ch.howToUseForOpps.toLowerCase().includes(q)
      );
    });
  }, [channels, regionFilter, platformFilter, query]);

  const saveChannelToVault = async (ch: TechChannelItem) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    setSavingId(ch.id);
    try {
      const res = await authFetch('/api/achievements', {
        method: 'POST',
        body: JSON.stringify({
          title: `Followed: ${ch.name}`,
          category: 'social_profile',
          issuer: `${ch.platform} · ${ch.region}`,
          credentialUrl: ch.officialUrl,
          notes: `${ch.handleOrSearchTip} | Opportunity focus: ${ch.howToUseForOpps}`,
          isPublic: false,
        }),
      });
      if (!res.ok) throw new Error('Unable to save channel bookmark.');
      setSavedIds((prev) => ({ ...prev, [ch.id]: true }));
      notify('Channel saved to your Credential Vault.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className={inWorkspace ? 'space-y-6' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6'}>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
            Tech Channels, Social Media &amp; Hackathon Directory
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            Official LinkedIn, GitHub, Telegram, Instagram, Facebook, X, YouTube, and hackathon hubs to follow for global competitions and Ethiopian tech opportunities.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Devpost, A2SV, Zindi, Telegram..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {[
              { key: 'all', label: 'All Regions' },
              { key: 'Ethiopia & Africa', label: 'Ethiopia & Africa' },
              { key: 'Global', label: 'Global' },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setRegionFilter(tab.key as 'all' | 'Ethiopia & Africa' | 'Global')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  regionFilter === tab.key
                    ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by platform"
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="all">All Platforms (Hackathons, LinkedIn, GitHub, Telegram, Social)</option>
            {platforms.map((plat) => (
              <option key={plat} value={plat}>
                {plat}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => navigate('/opportunities')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Globe className="h-3.5 w-3.5" />
          <span>Open Job Opportunity Center</span>
        </button>
      </div>

      {/* Verification Safety Guidance */}
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-100">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <p>
          <strong>Safety Check for Telegram, Instagram &amp; Facebook Channels:</strong> Scammers frequently copy popular tech and job channel names on Telegram and Facebook. Always open social handles directly from the organization&apos;s official website listed below and never pay fees to apply for hackathons, internships, or jobs.
        </p>
      </div>

      {/* Directory Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#11192E]">
          No channels match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((ch) => {
            const isSaved = Boolean(savedIds[ch.id]);
            return (
              <article
                key={ch.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-[#635BDB] dark:text-[#A5A0FF]">
                      <Radio className="h-3.5 w-3.5" />
                      <span>{ch.platform}</span>
                    </span>
                    <span>·</span>
                    <span className={ch.region === 'Ethiopia & Africa' ? 'font-semibold text-[#16A36A]' : ''}>
                      {ch.region}
                    </span>
                    <span>·</span>
                    <span>{ch.category}</span>
                  </div>

                  <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                    {ch.name}
                  </h2>

                  <p className="text-sm text-slate-600 dark:text-slate-300">{ch.description}</p>

                  <div className="space-y-1.5 rounded-lg border border-slate-200 bg-[#F7F8FC] p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#0B1120] dark:text-slate-300">
                    <p>
                      <strong className="text-[#10172A] dark:text-white">How to Follow Safely:</strong>{' '}
                      {ch.handleOrSearchTip}
                    </p>
                    <p>
                      <strong className="text-[#10172A] dark:text-white">Hackathon &amp; Career Strategy:</strong>{' '}
                      {ch.howToUseForOpps}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={ch.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#10172A] px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#1E293B] dark:bg-[#635BDB] dark:hover:bg-[#5249C9]"
                    >
                      <span>Open Official Portal</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={savingId === ch.id || isSaved}
                      onClick={() => void saveChannelToVault(ch)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {isSaved ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A36A]" />
                          <span>Saved in Vault</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          <span>{savingId === ch.id ? 'Saving...' : 'Save to Vault'}</span>
                        </>
                      )}
                    </button>
                  </div>

                  <span className="font-mono text-[11px] text-slate-400">
                    Verified {ch.verifiedAt}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
