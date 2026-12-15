import React, { useMemo, useState } from 'react';
import { Award, BookmarkPlus, CheckCircle2, ChevronDown, ChevronUp, ExternalLink, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { CertificationItem } from '../types/devpath.ts';

export const CertificationsPage: React.FC<{ inWorkspace?: boolean }> = ({ inWorkspace = false }) => {
  const { catalog, firebaseUser, navigate, notify } = useApp();
  const [query, setQuery] = useState('');
  const [costFilter, setCostFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [deptFilter, setDeptFilter] = useState('all');
  const [levelFilter, setLevelFilter] = useState('all');
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedCertIds, setSavedCertIds] = useState<Record<number, boolean>>({});

  const categories = catalog?.categories ?? [];
  const certifications = catalog?.certifications ?? [];

  const deptNameBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.slug, c.name);
    }
    return map;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return certifications.filter((cert) => {
      if (costFilter === 'free' && !cert.isFree) return false;
      if (costFilter === 'paid' && cert.isFree) return false;
      if (deptFilter !== 'all' && cert.departmentSlug !== deptFilter) return false;
      if (levelFilter !== 'all' && cert.level !== levelFilter) return false;
      if (!q) return true;
      const deptName = deptNameBySlug.get(cert.departmentSlug) ?? '';
      return (
        cert.title.toLowerCase().includes(q) ||
        cert.provider.toLowerCase().includes(q) ||
        cert.whyImportant.toLowerCase().includes(q) ||
        deptName.toLowerCase().includes(q)
      );
    });
  }, [certifications, costFilter, deptFilter, levelFilter, query, deptNameBySlug]);

  const toggleSteps = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const saveToVault = async (cert: CertificationItem) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    setSavingId(cert.id);
    try {
      const res = await authFetch('/api/achievements', {
        method: 'POST',
        body: JSON.stringify({
          title: cert.title,
          category: 'certificate',
          issuer: cert.provider,
          credentialUrl: cert.officialUrl,
          notes: `${cert.isFree ? 'Free' : 'Paid'} certification (${cert.costNote}). Saved as target/earned credential.`,
          isPublic: false,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'Could not save to Credential Vault.');
      }
      setSavedCertIds((prev) => ({ ...prev, [cert.id]: true }));
      notify('Saved to your Credential Vault. Update status or certificate ID anytime in Vault.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const freeCount = certifications.filter((c) => c.isFree).length;
  const paidCount = certifications.length - freeCount;

  return (
    <div className={inWorkspace ? 'space-y-6' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-6'}>
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
            Free &amp; Paid Technology Certifications Guide
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            Learn which certifications hold real weight across all 10 technology fields, where to earn them officially, financial aid options, and step-by-step instructions.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search AWS, Security+, Kaggle, CS50..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
            {[
              { key: 'all', label: `All (${certifications.length})` },
              { key: 'free', label: `Free (${freeCount})` },
              { key: 'paid', label: `Paid / Aid (${paidCount})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCostFilter(tab.key as 'all' | 'free' | 'paid')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  costFilter === tab.key
                    ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by department"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="all">All 10 Departments</option>
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => navigate(firebaseUser ? '/vault' : '/login')}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#635BDB]/40 px-3 py-2 text-xs font-semibold text-[#635BDB] whitespace-nowrap hover:bg-[#635BDB]/10 dark:text-[#A5A0FF]"
        >
          <Award className="h-3.5 w-3.5" />
          <span>{firebaseUser ? 'Open My Credential Vault' : 'Sign In to Save Credentials'}</span>
        </button>
      </div>

      {/* Note on portfolio vs certificates */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#11192E] dark:text-slate-300">
        <strong className="text-[#10172A] dark:text-white">Industry Reality Check:</strong> Certificates prove structured study and baseline exam readiness, especially in Cybersecurity, Cloud, and Networking—while deployed GitHub projects remain essential for Software, Web, Mobile, and AI hiring. Always verify current exam fees on the official provider page.
      </div>

      {/* Certifications List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#11192E] dark:text-slate-400">
          No certifications match your current filter. Try resetting your search or department filter.
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((cert) => {
            const deptName = deptNameBySlug.get(cert.departmentSlug) ?? cert.departmentSlug;
            const stepsOpen = expandedIds[cert.id] ?? true;
            const isSaved = Boolean(savedCertIds[cert.id]);

            return (
              <article
                key={cert.id}
                className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#635BDB] dark:text-[#A5A0FF]">{cert.provider}</span>
                      <span>·</span>
                      <span>{deptName}</span>
                      <span>·</span>
                      <span className="capitalize">{cert.level}</span>
                      <span>·</span>
                      <span className={cert.isFree ? 'font-semibold text-[#16A36A]' : 'font-semibold text-amber-600 dark:text-amber-400'}>
                        {cert.isFree ? 'Free Certification' : 'Paid / Financial Aid Available'}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                      {cert.title}
                    </h2>

                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      <strong className="text-[#10172A] dark:text-slate-100">Why it matters:</strong> {cert.whyImportant}
                    </p>

                    <div className="grid grid-cols-1 gap-2 pt-1 text-xs text-slate-600 sm:grid-cols-2 dark:text-slate-300">
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">Cost &amp; Access:</strong> {cert.costNote}
                      </p>
                      <p>
                        <strong className="text-slate-800 dark:text-slate-200">Prerequisites:</strong>{' '}
                        {cert.prerequisites.length ? cert.prerequisites.join(', ') : 'Beginner friendly'}
                      </p>
                    </div>

                    {cert.financialAidNote && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        <strong className="text-slate-700 dark:text-slate-300">Financial Aid &amp; Discount Tip:</strong>{' '}
                        {cert.financialAidNote}
                      </p>
                    )}

                    {/* Expandable How to Get Steps */}
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => toggleSteps(cert.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#635BDB] hover:underline dark:text-[#A5A0FF]"
                      >
                        {stepsOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                        <span>{stepsOpen ? 'Hide How-to-Get Steps' : `Show How-to-Get Steps (${cert.howToGetSteps.length})`}</span>
                      </button>

                      {stepsOpen && cert.howToGetSteps.length > 0 && (
                        <ol className="mt-2.5 space-y-1.5 rounded-lg border border-slate-200 bg-[#F7F8FC] p-4 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#0B1120] dark:text-slate-300">
                          {cert.howToGetSteps.map((step, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <span className="font-mono font-semibold text-[#635BDB] dark:text-[#A5A0FF]">
                                {String(idx + 1).padStart(2, '0')}.
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-stretch gap-2 shrink-0 lg:w-52">
                    <a
                      href={cert.officialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10172A] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#1E293B] dark:bg-[#635BDB] dark:hover:bg-[#5249C9]"
                    >
                      <span>Where to Get (Official)</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>

                    <button
                      type="button"
                      disabled={savingId === cert.id || isSaved}
                      onClick={() => void saveToVault(cert)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {isSaved ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#16A36A]" />
                          <span>Saved in Vault</span>
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          <span>{savingId === cert.id ? 'Saving...' : 'Save to My Vault'}</span>
                        </>
                      )}
                    </button>

                    <span className="text-center font-mono text-[11px] text-slate-400">
                      Verified {cert.verifiedAt}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
