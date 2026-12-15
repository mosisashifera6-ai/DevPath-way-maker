import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const Navbar: React.FC = () => {
  const { route, navigate, t, firebaseUser } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { path: '/careers', label: t('nav.careers', 'Careers') },
    { path: '/resources', label: t('nav.resources', 'Resources') },
    { path: '/opportunities', label: t('nav.opportunities', 'Opportunities') },
    { path: '/pricing', label: t('nav.pricing', 'Pricing') },
    { path: '/about', label: t('nav.about', 'About') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0B1120]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="font-display text-lg font-bold tracking-tight text-[#10172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635BDB] dark:text-white"
        >
          {t('brand.name', 'DevPath AI')}
        </button>

        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = route === item.path || (item.path !== '/' && route.startsWith(item.path));
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors hover:text-[#10172A] dark:hover:text-white ${
                  active
                    ? 'text-[#635BDB] underline underline-offset-8 decoration-2 dark:text-[#7C75FF]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigate(firebaseUser ? '/dashboard' : '/login')}
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#10172A] px-4 py-2 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#1E293B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#635BDB] dark:bg-[#635BDB] dark:hover:bg-[#5249C9]"
          >
            {firebaseUser ? t('nav.dashboard', 'Dashboard') : t('nav.signIn', 'Sign In')}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden dark:border-slate-700 dark:text-slate-200"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden dark:border-slate-800 dark:bg-[#0B1120]">
          <div className="flex flex-col gap-2">
            {navItems.map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => {
                  navigate(item.path);
                  setMobileOpen(false);
                }}
                className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                navigate(firebaseUser ? '/dashboard' : '/login');
                setMobileOpen(false);
              }}
              className="mt-2 rounded-lg bg-[#635BDB] px-4 py-2.5 text-sm font-medium text-white"
            >
              {firebaseUser ? t('nav.dashboard', 'Dashboard') : t('nav.signIn', 'Sign In')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
