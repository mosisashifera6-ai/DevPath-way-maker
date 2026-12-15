import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import { LOCALE_NAMES } from '../i18n/translations.ts';
import type { ExperienceLevel, LocaleCode } from '../types/devpath.ts';

export const MyCareerPage: React.FC = () => {
  const { catalog, profile, navigate } = useApp();
  const career = catalog?.careers.find((c) => c.slug === profile?.selectedCareerSlug) ?? null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          My Primary Career Track
        </h1>
        {career ? (
          <div className="mt-4 space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#635BDB] dark:text-[#8E87FF]">
              {career.title}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">{career.overview}</p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate(`/careers/${career.slug}`)}
                className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white"
              >
                View Complete Career Guide
              </button>
              <button
                type="button"
                onClick={() => navigate('/careers')}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Switch or Compare Careers
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              You have not selected a primary career track yet.
            </p>
            <button
              type="button"
              onClick={() => navigate('/careers')}
              className="mt-3 rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white"
            >
              Explore 10 Departments
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const AnalyticsPage: React.FC = () => {
  const { firebaseUser, aiQuota, profile } = useApp();
  const [stats, setStats] = useState({
    lessonsDone: 0,
    tasksDone: 0,
    tasksTotal: 0,
    projectsDone: 0,
    projectsActive: 0,
    savedResources: 0,
    savedOpps: 0,
  });

  useEffect(() => {
    if (!firebaseUser) return;
    Promise.all([
      authFetch('/api/roadmaps').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/planner').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/projects/progress').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/resources/saved').then((r) => (r.ok ? r.json() : null)),
      authFetch('/api/opportunities/saved').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([rm, pl, pr, rs, op]) => {
        setStats({
          lessonsDone: (rm?.progress ?? []).filter((p: { completed: boolean }) => p.completed).length,
          tasksDone: (pl?.tasks ?? []).filter((t: { completed: boolean }) => t.completed).length,
          tasksTotal: (pl?.tasks ?? []).length,
          projectsDone: (pr?.projectProgress ?? []).filter((p: { status: string }) => p.status === 'completed').length,
          projectsActive: (pr?.projectProgress ?? []).filter((p: { status: string }) => p.status === 'in_progress').length,
          savedResources: (rs?.savedResources ?? []).length,
          savedOpps: (op?.savedOpportunities ?? []).length,
        });
      })
      .catch(() => undefined);
  }, [firebaseUser]);

  const cards = [
    { label: 'Roadmap Topics Completed', value: stats.lessonsDone },
    { label: 'Study Tasks Completed', value: `${stats.tasksDone}/${stats.tasksTotal}` },
    { label: 'Projects In Progress / Done', value: `${stats.projectsActive} / ${stats.projectsDone}` },
    { label: 'Saved External Resources', value: stats.savedResources },
    { label: 'Tracked Job Opportunities', value: stats.savedOpps },
    { label: 'AI Mentor Messages Today', value: `${aiQuota.usedToday}/${aiQuota.dailyLimit}` },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          Learning Progress Analytics
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Verified activity metrics across your roadmaps, daily study planner, portfolio builds, and career tracking ({profile?.dailyStudyMinutes ?? 60} min/day target).
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
            <p className="text-xs text-slate-500 dark:text-slate-400">{c.label}</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
              {c.value}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SubscriptionPage: React.FC = () => {
  const { catalog, subscription, aiQuota, refreshMe, notify } = useApp();
  const [busy, setBusy] = useState(false);

  const requestPlan = async (plan: 'free' | 'premium') => {
    setBusy(true);
    try {
      const res = await authFetch('/api/subscription/request', {
        method: 'POST',
        body: JSON.stringify({ plan }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update plan.');
      await refreshMe();
      notify(data.message, data.requiresBillingSetup ? 'info' : 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Request failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          Subscription & Entitlements
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Current Plan: <strong className="capitalize">{subscription.plan}</strong> ({subscription.status.replace('_', ' ')}) · Daily AI Quota:{' '}
          <span className="font-mono tabular-nums">{aiQuota.usedToday}/{aiQuota.dailyLimit}</span>
        </p>
        {subscription.providerNote && (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{subscription.providerNote}</p>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {(catalog?.plans ?? []).map((plan) => {
          const isCurrent = subscription.plan === plan.planKey && subscription.status === 'active';
          return (
            <div key={plan.planKey} className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
              <div>
                <div className="flex items-baseline justify-between">
                  <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">{plan.name}</h2>
                  <span className="font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
                    ${plan.monthlyPriceUsd}/mo
                  </span>
                </div>
                <ul className="mt-4 space-y-2">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A36A]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={busy || isCurrent}
                onClick={() => requestPlan(plan.planKey)}
                className="mt-6 w-full rounded-lg bg-[#635BDB] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#5249C9] disabled:opacity-50"
              >
                {isCurrent
                  ? 'Active Plan'
                  : plan.planKey === 'premium'
                    ? 'Request Pro Upgrade'
                    : 'Switch to Free Plan'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SettingsPage: React.FC = () => {
  const { profile, catalog, refreshMe, notify, setLocale } = useApp();

  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [preferredLanguage, setPreferredLanguage] = useState<LocaleCode>(profile?.preferredLanguage ?? 'en');
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(profile?.experienceLevel ?? 'beginner');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [githubHandle, setGithubHandle] = useState(profile?.githubHandle ?? '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile?.linkedinUrl ?? '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile?.portfolioUrl ?? '');
  const [telegramHandle, setTelegramHandle] = useState(profile?.telegramHandle ?? '');
  const [privacyPublicProfile, setPrivacyPublicProfile] = useState(Boolean(profile?.privacyPublicProfile));
  const [currentSkills, setCurrentSkills] = useState<string[]>(profile?.currentSkills ?? []);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setPreferredLanguage(profile.preferredLanguage);
    setExperienceLevel(profile.experienceLevel);
    setBio(profile.bio);
    setGithubHandle(profile.githubHandle);
    setLinkedinUrl(profile.linkedinUrl);
    setPortfolioUrl(profile.portfolioUrl ?? '');
    setTelegramHandle(profile.telegramHandle ?? '');
    setPrivacyPublicProfile(profile.privacyPublicProfile);
    setCurrentSkills(profile.currentSkills);
  }, [profile]);

  const toggleSkill = (name: string) => {
    setCurrentSkills((prev) => (prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]));
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName,
          preferredLanguage,
          experienceLevel,
          bio,
          githubHandle,
          linkedinUrl,
          portfolioUrl,
          telegramHandle,
          privacyPublicProfile,
          currentSkills,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save settings.');
      setLocale(preferredLanguage);
      await refreshMe();
      notify('Profile and privacy settings saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={saveSettings} className="max-w-3xl space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          Profile & Privacy Settings
        </h1>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Display Name
            </label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="set-lang" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Preferred Language
            </label>
            <select
              id="set-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LocaleCode)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {(Object.keys(LOCALE_NAMES) as LocaleCode[]).map((code) => (
                <option key={code} value={code}>{LOCALE_NAMES[code]}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="set-level" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Experience Level
            </label>
            <select
              id="set-level"
              value={experienceLevel}
              onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
              <option value="professional">Professional</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-gh" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              GitHub Username
            </label>
            <input
              id="set-gh"
              type="text"
              value={githubHandle}
              onChange={(e) => setGithubHandle(e.target.value)}
              placeholder="e.g., abebe-dev"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-li" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              LinkedIn URL (Optional)
            </label>
            <input
              id="set-li"
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://www.linkedin.com/in/..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label htmlFor="set-portfolio" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Portfolio Website URL (Optional)
            </label>
            <input
              id="set-portfolio"
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              placeholder="https://yourportfolio.dev"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-tg" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Telegram Handle (Optional)
          </label>
          <input
            id="set-tg"
            type="text"
            value={telegramHandle}
            onChange={(e) => setTelegramHandle(e.target.value)}
            placeholder="@username"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div>
          <label htmlFor="set-bio" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            Short Bio
          </label>
          <textarea
            id="set-bio"
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
            My Verified Skills (used for opportunity gap comparison)
          </span>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(catalog?.skills ?? []).map((sk) => {
              const active = currentSkills.includes(sk.name);
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => toggleSkill(sk.name)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    active
                      ? 'border-[#635BDB] bg-[#635BDB] text-white'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {sk.name}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-800">
          <input
            type="checkbox"
            checked={privacyPublicProfile}
            onChange={(e) => setPrivacyPublicProfile(e.target.checked)}
            className="mt-0.5 accent-[#635BDB]"
          />
          <span>
            <strong className="block text-slate-800 dark:text-slate-200">
              Show my display name in Community threads
            </strong>
            When disabled (default), community posts display &ldquo;Community Learner&rdquo;. Your email address is never shown publicly.
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-[#635BDB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9] disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
};
