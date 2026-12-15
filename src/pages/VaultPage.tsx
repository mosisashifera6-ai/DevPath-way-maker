import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, ExternalLink, FolderGit2, Globe, Lock, Plus, Search, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { AchievementCategory, UserAchievement } from '../types/devpath.ts';

const CATEGORY_LABELS: Record<AchievementCategory, string> = {
  certificate: 'Certificate',
  portfolio_link: 'Portfolio & Project Link',
  hackathon_award: 'Hackathon / Award',
  badge: 'Digital Badge',
  social_profile: 'Developer Social Link',
};

export const VaultPage: React.FC = () => {
  const { profile, firebaseUser, refreshMe, notify, navigate } = useApp();
  const [items, setItems] = useState<UserAchievement[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'all' | AchievementCategory>('all');
  const [query, setQuery] = useState('');

  // Quick Portfolio & Links Profile Editor
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl ?? '');
  const [githubHandle, setGithubHandle] = useState(profile?.githubHandle ?? '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl ?? '');
  const [telegramHandle, setTelegramHandle] = useState(profile?.telegramHandle ?? '');
  const [savingLinks, setSavingLinks] = useState(false);

  // Add Achievement / Credential Form
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AchievementCategory>('certificate');
  const [issuer, setIssuer] = useState('');
  const [earnedDate, setEarnedDate] = useState('');
  const [credentialUrl, setCredentialUrl] = useState('');
  const [credentialCode, setCredentialCode] = useState('');
  const [notes, setNotes] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setPortfolioUrl(profile.portfolioUrl ?? '');
    setGithubHandle(profile.githubHandle ?? '');
    setLinkedinUrl(profile.linkedinUrl ?? '');
    setTelegramHandle(profile.telegramHandle ?? '');
  }, [profile]);

  const loadVault = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/achievements');
      if (res.ok) {
        const data = await res.json();
        setItems(data.achievements ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadVault();
  }, [loadVault]);

  const saveQuickLinks = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLinks(true);
    try {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          portfolioUrl,
          githubHandle,
          linkedinUrl,
          telegramHandle,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save portfolio links.');
      await refreshMe();
      notify('Portfolio and developer profile links saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSavingLinks(false);
    }
  };

  const addAchievement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) {
      notify('Please enter a title of at least 2 characters.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await authFetch('/api/achievements', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          category,
          issuer: issuer.trim(),
          earnedDate: earnedDate.trim(),
          credentialUrl: credentialUrl.trim(),
          credentialCode: credentialCode.trim(),
          notes: notes.trim(),
          isPublic,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save credential.');
      setTitle('');
      setIssuer('');
      setEarnedDate('');
      setCredentialUrl('');
      setCredentialCode('');
      setNotes('');
      setIsPublic(false);
      setShowAddForm(false);
      await loadVault();
      notify('Credential saved to your personal vault.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const removeItem = async (id: number) => {
    try {
      const res = await authFetch(`/api/achievements/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Could not remove item.');
      setItems((prev) => prev.filter((item) => item.id !== id));
      notify('Removed from Credential Vault.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.issuer.toLowerCase().includes(q) ||
        item.notes.toLowerCase().includes(q) ||
        item.credentialCode.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, query]);

  const cleanGithubHandle = githubHandle.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?github\.com\//, '');

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Portfolio, Certificates &amp; Achievement Vault
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Keep all your verified certificate links, portfolio URLs, hackathon placements, badges, and developer social handles organized in one private place.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#5249C9]"
          >
            <Plus className="h-4 w-4" />
            <span>{showAddForm ? 'Close Form' : 'Add Certificate or Link'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/certifications')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Award className="h-4 w-4" />
            <span>Browse Certifications</span>
          </button>
        </div>
      </div>

      {/* Private Storage Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#11192E] dark:text-slate-300">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#635BDB]" />
        <p>
          <strong className="text-[#10172A] dark:text-white">Where your information is stored:</strong> All links, certificate IDs, and achievements you save here are stored privately in your authenticated DevPath AI database account and are isolated per user. Also back up original certificate PDFs in Google Drive, GitHub, and your LinkedIn Licenses &amp; Certifications section.
        </p>
      </div>

      {/* Core Portfolio & Social Links Card */}
      <form
        onSubmit={saveQuickLinks}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-[#11192E]"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
              My Core Portfolio &amp; Developer Links
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Keep your main portfolio website, GitHub, LinkedIn, and Telegram handle ready when applying to jobs or hackathons.
            </p>
          </div>
          <button
            type="submit"
            disabled={savingLinks}
            className="rounded-lg bg-[#10172A] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#1E293B] disabled:opacity-60 dark:bg-[#635BDB]"
          >
            {savingLinks ? 'Saving...' : 'Save Profile Links'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="vault-portfolio" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Portfolio Website URL
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="vault-portfolio"
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                placeholder="https://yourportfolio.dev"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {portfolioUrl.startsWith('http') && (
                <a
                  href={portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open portfolio website"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#635BDB] dark:border-slate-700 dark:text-slate-300"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vault-github" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              GitHub Username
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="vault-github"
                type="text"
                value={githubHandle}
                onChange={(e) => setGithubHandle(e.target.value)}
                placeholder="e.g., abebe-dev"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {cleanGithubHandle && (
                <a
                  href={`https://github.com/${encodeURIComponent(cleanGithubHandle)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open GitHub profile"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#635BDB] dark:border-slate-700 dark:text-slate-300"
                >
                  <FolderGit2 className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vault-linkedin" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              LinkedIn Profile URL
            </label>
            <div className="mt-1 flex items-center gap-2">
              <input
                id="vault-linkedin"
                type="url"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://www.linkedin.com/in/..."
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              {linkedinUrl.startsWith('http') && (
                <a
                  href={linkedinUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Open LinkedIn profile"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-[#635BDB] dark:border-slate-700 dark:text-slate-300"
                >
                  <Globe className="h-4 w-4" />
                </a>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="vault-telegram" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Telegram Handle (for Hackathons &amp; Study Groups)
            </label>
            <input
              id="vault-telegram"
              type="text"
              value={telegramHandle}
              onChange={(e) => setTelegramHandle(e.target.value)}
              placeholder="@username"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>
      </form>

      {/* Add Credential / Achievement Form */}
      {showAddForm && (
        <form
          onSubmit={addAchievement}
          className="rounded-xl border border-[#635BDB]/40 bg-white p-6 space-y-4 dark:bg-[#11192E]"
        >
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            Save New Certificate, Portfolio Link, or Achievement
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ach-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title *
              </label>
              <input
                id="ach-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., AWS Certified Cloud Practitioner or Zindi Top 10"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="ach-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Category
              </label>
              <select
                id="ach-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as AchievementCategory)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {(Object.keys(CATEGORY_LABELS) as AchievementCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ach-issuer" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Issuer / Platform / Event
              </label>
              <input
                id="ach-issuer"
                type="text"
                value={issuer}
                onChange={(e) => setIssuer(e.target.value)}
                placeholder="e.g., Coursera, freeCodeCamp, Devpost, A2SV"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="ach-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date Earned / Completed
              </label>
              <input
                id="ach-date"
                type="text"
                value={earnedDate}
                onChange={(e) => setEarnedDate(e.target.value)}
                placeholder="e.g., 2026-12"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="ach-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Verification / Project URL
              </label>
              <input
                id="ach-url"
                type="url"
                value={credentialUrl}
                onChange={(e) => setCredentialUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="ach-code" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Credential / Certificate ID (Optional)
              </label>
              <input
                id="ach-code"
                type="text"
                value={credentialCode}
                onChange={(e) => setCredentialCode(e.target.value)}
                placeholder="e.g., FCC-948201 or AWS-CP-2026"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ach-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Notes / Impact Summary
            </label>
            <textarea
              id="ach-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Summarize skills verified, hackathon team role, or live demo details."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="accent-[#635BDB]"
              />
              <span>Mark as portfolio-ready achievement</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#635BDB] px-5 py-2 text-xs font-semibold text-white hover:bg-[#5249C9] disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save to Vault'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Filter & Search Saved Items */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: 'all', label: `All (${items.length})` },
            { key: 'certificate', label: 'Certificates' },
            { key: 'portfolio_link', label: 'Portfolio Links' },
            { key: 'hackathon_award', label: 'Hackathons & Awards' },
            { key: 'badge', label: 'Badges' },
            { key: 'social_profile', label: 'Social Links' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setCategoryFilter(tab.key as 'all' | AchievementCategory)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                categoryFilter === tab.key
                  ? 'border-[#635BDB] bg-[#635BDB] text-white'
                  : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-[#11192E] dark:text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search saved vault items..."
            className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Vault List */}
      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#11192E]">
          Loading your Credential Vault...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-[#11192E]">
          <p className="text-sm font-medium text-[#10172A] dark:text-white">
            No saved certificates or achievements yet.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Add your portfolio link, completed certificate URL, or hackathon result above—or save a target credential from the Certifications Guide.
          </p>
          <button
            type="button"
            onClick={() => setShowAddForm(true)}
            className="mt-4 rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white"
          >
            Add First Item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#635BDB] dark:text-[#A5A0FF]">
                    {CATEGORY_LABELS[item.category]}
                    {item.issuer ? ` · ${item.issuer}` : ''}
                  </span>
                  {item.earnedDate && (
                    <span className="font-mono tabular-nums">{item.earnedDate}</span>
                  )}
                </div>

                <h3 className="font-display text-base font-bold text-[#10172A] dark:text-white">
                  {item.title}
                </h3>

                {item.credentialCode && (
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    Credential ID: {item.credentialCode}
                  </p>
                )}

                {item.notes && (
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {item.notes}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                {item.credentialUrl ? (
                  <a
                    href={item.credentialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3987FF] hover:underline"
                  >
                    <span>Open Verification / Link</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-slate-400">No URL attached</span>
                )}

                <button
                  type="button"
                  onClick={() => void removeItem(item.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 dark:hover:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
