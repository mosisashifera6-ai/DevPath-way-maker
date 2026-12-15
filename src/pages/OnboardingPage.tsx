import React, { useState } from 'react';
import { authFetch } from '../lib/firebase.ts';
import { useApp } from '../context/AppContext.tsx';
import { LOCALE_NAMES } from '../i18n/translations.ts';
import type { ExperienceLevel, LocaleCode } from '../types/devpath.ts';

export const OnboardingPage: React.FC = () => {
  const { catalog, profile, locale, setLocale, firebaseUser, refreshMe, navigate, notify } = useApp();

  const [step, setStep] = useState(1);
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>(
    profile?.experienceLevel ?? 'beginner',
  );
  const [selectedCareerSlug, setSelectedCareerSlug] = useState<string>(
    profile?.selectedCareerSlug || 'full-stack-web-developer',
  );
  const [dailyMinutes, setDailyMinutes] = useState<number>(profile?.dailyStudyMinutes || 60);
  const [weeklyDays, setWeeklyDays] = useState<number>(profile?.weeklyStudyDays || 5);
  const [learningPrefs, setLearningPrefs] = useState<string[]>(
    profile?.learningPreferences?.length ? profile.learningPreferences : ['Hands-on Projects', 'Video Tutorials'],
  );
  const [currentSkills, setCurrentSkills] = useState<string[]>(profile?.currentSkills ?? []);
  const [careerObjective, setCareerObjective] = useState<string>(profile?.careerObjective ?? '');
  const [saving, setSaving] = useState(false);

  const careers = catalog?.careers ?? [];
  const skills = catalog?.skills ?? [];

  const toggleItem = (list: string[], setter: (v: string[]) => void, value: string) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleComplete = async (skipped = false) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    setSaving(true);
    try {
      await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          preferredLanguage: locale,
          experienceLevel,
          dailyStudyMinutes: dailyMinutes,
          weeklyStudyDays: weeklyDays,
          learningPreferences: skipped ? [] : learningPrefs,
          currentSkills: skipped ? [] : currentSkills,
          careerObjective: skipped ? '' : careerObjective,
          selectedCareerSlug,
          onboardingCompleted: true,
        }),
      });
      await authFetch('/api/roadmaps/generate', {
        method: 'POST',
        body: JSON.stringify({
          careerSlug: selectedCareerSlug,
          dailyMinutes,
        }),
      });
      await refreshMe();
      notify('Personalized roadmap and study schedule generated.', 'success');
      navigate('/dashboard');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to save onboarding preferences.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <p className="font-mono text-xs tabular-nums text-[#635BDB]">Step {step} of 3</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-[#10172A] dark:text-white">
              Personalize Your Learning Path
            </h1>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleComplete(true)}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            Skip optional questions →
          </button>
        </div>

        {step === 1 && (
          <div className="mt-6 space-y-6">
            <div>
              <label className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Preferred Interface & AI Mentor Language
              </label>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                {(Object.keys(LOCALE_NAMES) as LocaleCode[]).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLocale(code)}
                    className={`rounded-lg border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      locale === code
                        ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#635BDB] dark:text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {LOCALE_NAMES[code]}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Current Technology Experience Level
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(['beginner', 'intermediate', 'advanced', 'professional'] as ExperienceLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setExperienceLevel(lvl)}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-medium capitalize transition-colors ${
                      experienceLevel === lvl
                        ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#635BDB] dark:text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-lg bg-[#635BDB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9]"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="mt-6 space-y-6">
            <div>
              <label htmlFor="onboard-career" className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Primary Career Goal
              </label>
              <select
                id="onboard-career"
                value={selectedCareerSlug}
                onChange={(e) => setSelectedCareerSlug(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {careers.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-[#10172A] dark:text-white">
                  Daily Study Availability
                </label>
                <select
                  value={dailyMinutes}
                  onChange={(e) => setDailyMinutes(Number(e.target.value))}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  <option value={30}>30 minutes / day</option>
                  <option value={60}>1 hour / day</option>
                  <option value={120}>2 hours / day</option>
                  <option value={180}>3 hours / day</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-[#10172A] dark:text-white">
                  Weekly Study Days
                </label>
                <select
                  value={weeklyDays}
                  onChange={(e) => setWeeklyDays(Number(e.target.value))}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                >
                  {[3, 4, 5, 6, 7].map((d) => (
                    <option key={d} value={d}>
                      {d} days / week
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="rounded-lg bg-[#635BDB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9]"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="mt-6 space-y-6">
            <div>
              <span className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Current Technical Skills (Optional)
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {skills.map((sk) => {
                  const selected = currentSkills.includes(sk.name);
                  return (
                    <button
                      key={sk.id}
                      type="button"
                      onClick={() => toggleItem(currentSkills, setCurrentSkills, sk.name)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-[#635BDB] bg-[#635BDB] text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                      }`}
                    >
                      {sk.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Learning Preferences
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {['Video Tutorials', 'Official Documentation', 'Hands-on Projects', 'Guided Exercises'].map((pref) => {
                  const selected = learningPrefs.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => toggleItem(learningPrefs, setLearningPrefs, pref)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-[#3987FF] bg-[#3987FF]/10 text-[#3987FF]'
                          : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="onboard-obj" className="block text-sm font-semibold text-[#10172A] dark:text-white">
                Career Objective (Optional)
              </label>
              <textarea
                id="onboard-obj"
                rows={3}
                placeholder="e.g., Land an entry-level backend internship or launch freelance React projects within 6 months."
                value={careerObjective}
                onChange={(e) => setCareerObjective(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="flex justify-between pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
              >
                Back
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleComplete(false)}
                className="rounded-lg bg-[#635BDB] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9] disabled:opacity-60"
              >
                {saving ? 'Generating Roadmap...' : 'Generate My Roadmap'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
