import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  BookmarkCheck,
  Briefcase,
  Calendar,
  Compass,
  CreditCard,
  FolderGit2,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquareCode,
  Moon,
  Radio,
  Settings,
  ShieldCheck,
  Sun,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { LOCALE_NAMES } from '../i18n/translations.ts';
import type { LocaleCode } from '../types/devpath.ts';

interface SidebarLayoutProps {
  breadcrumb: string;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({ breadcrumb, children }) => {
  const { route, navigate, theme, toggleTheme, locale, setLocale, t, profile, signOutUser } = useApp();
  const [mobileDrawer, setMobileDrawer] = useState(false);

  const isAdmin = profile && profile.role !== 'learner';

  const sections = [
    {
      heading: 'Start & Daily Habit',
      items: [
        { path: '/dashboard', label: `${t('dash.overview', 'Overview')} & 365`, icon: LayoutDashboard },
        { path: '/my-career', label: `1. ${t('dash.myCareer', 'My Career')}`, icon: Compass },
        { path: '/roadmaps', label: `2. ${t('dash.roadmaps', 'Roadmaps')}`, icon: Map },
        { path: '/planner', label: `3. ${t('dash.planner', 'Daily Planner')}`, icon: Calendar },
      ],
    },
    {
      heading: 'Learn & Engineer',
      items: [
        { path: '/resources', label: `4. ${t('dash.resources', 'Resources')}`, icon: BookOpen },
        { path: '/mentor', label: `5. ${t('dash.mentor', 'AI Mentor')}`, icon: MessageSquareCode },
        { path: '/programmer-guide', label: `6. ${t('dash.programmerGuide', 'Programmer Rules')}`, icon: Terminal },
        { path: '/projects', label: `7. ${t('dash.projects', 'Projects')}`, icon: FolderGit2 },
      ],
    },
    {
      heading: 'Proof, Channels & Jobs',
      items: [
        { path: '/certifications', label: `8. ${t('dash.certifications', 'Certifications')}`, icon: Award },
        { path: '/vault', label: `9. ${t('dash.vault', 'Credential Vault')}`, icon: BookmarkCheck },
        { path: '/channels', label: `10. ${t('dash.channels', 'Tech Channels')}`, icon: Radio },
        { path: '/community', label: `11. ${t('dash.community', 'Community')}`, icon: Users },
        { path: '/career-prep', label: `12. ${t('dash.careerPrep', 'Career Prep')}`, icon: GraduationCap },
        { path: '/opportunities', label: `13. ${t('dash.opportunities', 'Opportunities')}`, icon: Briefcase },
      ],
    },
    {
      heading: 'Progress & Account',
      items: [
        { path: '/analytics', label: t('dash.analytics', 'Analytics'), icon: BarChart3 },
        { path: '/subscription', label: t('dash.subscription', 'Subscription'), icon: CreditCard },
        { path: '/settings', label: t('dash.settings', 'Settings'), icon: Settings },
      ],
    },
  ];

  const SidebarBody = () => (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mb-5 flex w-full items-center justify-between px-2 py-1 text-left font-display text-lg font-bold tracking-tight text-[#10172A] dark:text-white"
        >
          <span>{t('brand.name', 'DevPath AI')}</span>
        </button>

        <nav className="space-y-4" aria-label="Workspace Navigation">
          {sections.map((section) => (
            <div key={section.heading}>
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.heading}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    route === item.path || (item.path !== '/dashboard' && route.startsWith(item.path));
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => {
                        navigate(item.path);
                        setMobileDrawer(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[#635BDB]/10 text-[#635BDB] dark:bg-[#635BDB]/20 dark:text-[#A5A0FF]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                navigate('/admin');
                setMobileDrawer(false);
              }}
              className={`mt-3 flex w-full items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium transition-colors dark:border-slate-700 ${
                route.startsWith('/admin')
                  ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span className="truncate">{t('dash.admin', 'Admin Console')}</span>
            </button>
          )}
        </nav>
      </div>

      <div className="mt-6 border-t border-slate-200 pt-4 space-y-3 dark:border-slate-800">
        <div className="px-2">
          <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
            {profile?.fullName || 'Learner'}
          </p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {profile?.experienceLevel ?? 'beginner'} · {profile?.preferredLanguage.toUpperCase() ?? 'EN'}
          </p>
        </div>
        <button
          type="button"
          onClick={signOutUser}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-red-600 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-red-400"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#202A3B] dark:bg-[#0B1120] dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#11192E]">
        <div className="sticky top-0 h-screen overflow-y-auto">
          <SidebarBody />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawer && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileDrawer(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-68 max-w-full bg-white dark:bg-[#11192E] border-r border-slate-200 dark:border-slate-800 overflow-y-auto">
            <div className="flex justify-end p-2">
              <button
                type="button"
                onClick={() => setMobileDrawer(false)}
                aria-label="Close sidebar"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarBody />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 sm:px-6 backdrop-blur dark:border-slate-800 dark:bg-[#11192E]/95">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawer(true)}
              aria-label="Open navigation sidebar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 lg:hidden dark:border-slate-700"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-sm font-medium text-slate-600 truncate dark:text-slate-300">
              <span>DevPath AI</span>
              <span className="mx-2 text-slate-400">/</span>
              <span className="text-slate-900 dark:text-white">{breadcrumb}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label htmlFor="workspace-locale" className="sr-only">
              Language
            </label>
            <select
              id="workspace-locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value as LocaleCode)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {(Object.keys(LOCALE_NAMES) as LocaleCode[]).map((code) => (
                <option key={code} value={code}>
                  {LOCALE_NAMES[code]}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
