import React from 'react';
import {
  ArrowRight,
  BarChart2,
  BookOpen,
  Boxes,
  Check,
  Cloud,
  Cpu,
  Globe,
  Layers,
  Moon,
  Network,
  Shield,
  Smartphone,
  Sun,
  Terminal,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { LOCALE_NAMES } from '../i18n/translations.ts';
import type { LocaleCode } from '../types/devpath.ts';

const DEPT_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  globe: Globe,
  cpu: Cpu,
  shield: Shield,
  'bar-chart': BarChart2,
  smartphone: Smartphone,
  cloud: Cloud,
  layers: Layers,
  terminal: Terminal,
  boxes: Boxes,
  network: Network,
};

export const HomePage: React.FC = () => {
  const { catalog, locale, setLocale, theme, toggleTheme, t, navigate, firebaseUser } = useApp();

  const categories = catalog?.categories ?? [];
  const plans = catalog?.plans ?? [];

  const getLocalizedDeptName = (cat: (typeof categories)[number]) => {
    if (locale === 'om') return cat.nameOm;
    if (locale === 'am') return cat.nameAm;
    return cat.name;
  };

  const getLocalizedDeptOverview = (cat: (typeof categories)[number]) => {
    if (locale === 'om') return cat.overviewOm;
    if (locale === 'am') return cat.overviewAm;
    return cat.overview;
  };

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#202A3B] dark:bg-[#0B1120] dark:text-slate-100">
      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16">
        {/* Clean Language & Theme Utility Strip (placed below top bar per Top Bar Contract) */}
        <div className="mb-10 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {t('brand.tagline', 'Discover Your Path. Learn the Skills. Build Your Future.')}
          </p>
          <div className="flex items-center gap-3">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900">
              {(Object.keys(LOCALE_NAMES) as LocaleCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLocale(code)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    locale === code
                      ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  {LOCALE_NAMES[code]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <h1 className="font-display text-balance text-4xl font-bold tracking-tight text-[#10172A] sm:text-5xl dark:text-white leading-[1.12]">
              {t('hero.title')}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
              {t('hero.subtitle')}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate(firebaseUser ? '/dashboard' : '/onboarding')}
                className="inline-flex items-center gap-2 rounded-lg bg-[#635BDB] px-6 py-3 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#5249C9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635BDB]"
              >
                <span>{t('hero.primaryCta')}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/careers')}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span>{t('hero.secondaryCta')}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800">
              <img
                src="/src/assets/images/hero_devpath_workspace_1797318500378.jpg"
                alt="Software architecture planning monitor and engineering workspace"
                referrerPolicy="no-referrer"
                className="h-72 w-full object-cover sm:h-96 lg:h-full"
              />
            </div>
          </div>
        </div>

        {/* Full-Width Key Platform Facts Strip */}
        <div className="mt-10 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:grid-cols-4 dark:border-slate-800 dark:bg-[#11192E]">
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#10172A] dark:text-white">
              {categories.length || 10}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Technology Departments</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#10172A] dark:text-white">
              {catalog?.careers.length ?? 11}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Structured Career Paths</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#10172A] dark:text-white">
              {catalog?.resources.length ?? 18}
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Verified External Sources</p>
          </div>
          <div>
            <p className="font-mono text-2xl font-semibold tabular-nums text-[#10172A] dark:text-white">
              3
            </p>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Languages (EN / OM / AM)</p>
          </div>
        </div>
      </section>

      {/* 10 Technology Departments */}
      <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#10172A] sm:text-3xl dark:text-white">
                {t('section.departments.title')}
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
                {t('section.departments.subtitle')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/careers')}
              className="text-sm font-semibold text-[#635BDB] hover:underline whitespace-nowrap shrink-0 dark:text-[#8E87FF]"
            >
              Browse all careers →
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {categories.map((cat) => {
              const Icon = DEPT_ICONS[cat.iconKey] ?? BookOpen;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/careers?category=${encodeURIComponent(cat.slug)}`)}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-[#F7F8FC] p-5 text-left transition-colors hover:border-[#635BDB] hover:bg-white dark:border-slate-800 dark:bg-[#0B1120] dark:hover:border-[#635BDB] dark:hover:bg-[#162038]"
                >
                  <div>
                    <Icon className="h-5 w-5 text-[#635BDB] dark:text-[#8E87FF]" />
                    <h3 className="mt-3 font-display text-sm font-semibold text-[#10172A] dark:text-white">
                      {getLocalizedDeptName(cat)}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {getLocalizedDeptOverview(cat)}
                    </p>
                  </div>
                  <span className="mt-4 text-xs font-medium text-[#3987FF] group-hover:underline">
                    Explore track
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Mechanism to Outcome Storytelling */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 dark:border-slate-800">
              <img
                src="/src/assets/images/mentor_collaboration_1797318501871.jpg"
                alt="Engineers collaborating over architecture diagrams and code"
                referrerPolicy="no-referrer"
                className="aspect-4/3 w-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#10172A] sm:text-3xl dark:text-white">
                {t('section.how.title')}
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                {t('section.how.subtitle')}
              </p>
            </div>

            <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#11192E]">
              <div className="p-5">
                <h3 className="font-display text-base font-semibold text-[#10172A] dark:text-white">
                  01. Personalized Career & Roadmap Navigation
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Select your target role and available daily minutes. DevPath AI organizes beginner-to-professional stages, exercises, and milestones so you never guess what to study next.
                </p>
              </div>
              <div className="p-5">
                <h3 className="font-display text-base font-semibold text-[#10172A] dark:text-white">
                  02. Verified External Resources & Daily Study Schedule
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Connect directly to MDN, freeCodeCamp, Traversy Media, Programming with Mosh, and official docs—paired with customizable daily and weekly study plans.
                </p>
              </div>
              <div className="p-5">
                <h3 className="font-display text-base font-semibold text-[#10172A] dark:text-white">
                  03. Adaptive AI Mentor, Certifications, Vault &amp; Hackathon Feeds
                </h3>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Get level-aware explanations in English, Afaan Oromo, or Amharic, follow verified free &amp; paid certifications, store portfolio links &amp; credentials privately, and track global and Ethiopian hackathon hubs.
                </p>
                <div className="mt-3 flex flex-wrap gap-4 text-xs font-semibold text-[#635BDB] dark:text-[#A5A0FF]">
                  <button type="button" onClick={() => navigate('/certifications')} className="hover:underline">
                    Explore Free &amp; Paid Certifications →
                  </button>
                  <button type="button" onClick={() => navigate('/channels')} className="hover:underline">
                    Tech Channels &amp; Hackathons →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Freemium Pricing Preview */}
      <section className="border-t border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#10172A] sm:text-3xl dark:text-white">
              {t('section.pricing.title')}
            </h2>
            <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              {t('section.pricing.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan.planKey}
                className={`flex flex-col justify-between rounded-xl border p-6 ${
                  plan.planKey === 'premium'
                    ? 'border-[#635BDB] bg-[#F7F8FC] dark:bg-[#162038]'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B1120]'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                      {plan.name}
                    </h3>
                    <p className="font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
                      ${plan.monthlyPriceUsd}
                      <span className="text-xs font-normal text-slate-500">/mo</span>
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {plan.dailyAiLimit} AI Mentor messages per day
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => navigate(firebaseUser ? '/subscription' : '/login')}
                  className={`mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    plan.planKey === 'premium'
                      ? 'bg-[#635BDB] text-white hover:bg-[#5249C9]'
                      : 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800'
                  }`}
                >
                  {plan.planKey === 'free' ? 'Start Free' : 'View Plan Details'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#F7F8FC] py-10 dark:border-slate-800 dark:bg-[#0B1120]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-base font-bold text-[#10172A] dark:text-white">DevPath AI</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Global & Ethiopian technology career navigation. External content stays hosted by verified providers.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs font-medium text-slate-600 dark:text-slate-400">
            <button type="button" onClick={() => navigate('/certifications')} className="hover:text-slate-900 dark:hover:text-white">
              Certifications
            </button>
            <button type="button" onClick={() => navigate('/channels')} className="hover:text-slate-900 dark:hover:text-white">
              Channels &amp; Hackathons
            </button>
            <button type="button" onClick={() => navigate('/about')} className="hover:text-slate-900 dark:hover:text-white">
              About
            </button>
            <button type="button" onClick={() => navigate('/contact')} className="hover:text-slate-900 dark:hover:text-white">
              Contact
            </button>
            <button type="button" onClick={() => navigate('/privacy')} className="hover:text-slate-900 dark:hover:text-white">
              Privacy Policy
            </button>
            <button type="button" onClick={() => navigate('/terms')} className="hover:text-slate-900 dark:hover:text-white">
              Terms of Service
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
