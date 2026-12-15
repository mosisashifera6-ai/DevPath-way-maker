import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, authFetch, logOut } from '../lib/firebase.ts';
import { BASE_TRANSLATIONS } from '../i18n/translations.ts';
import type { CatalogPayload, LocaleCode, UserProfile } from '../types/devpath.ts';

interface SubscriptionState {
  plan: 'free' | 'premium';
  status: string;
  monthlyPriceUsd: number;
  providerNote?: string;
}

interface AiQuotaState {
  usedToday: number;
  dailyLimit: number;
}

interface ToastMessage {
  id: number;
  type: 'info' | 'success' | 'error';
  text: string;
}

interface AppContextValue {
  route: string;
  navigate: (to: string) => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  locale: LocaleCode;
  setLocale: (loc: LocaleCode) => void;
  t: (key: string, fallback?: string) => string;
  firebaseUser: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  subscription: SubscriptionState;
  aiQuota: AiQuotaState;
  catalog: CatalogPayload | null;
  catalogLoading: boolean;
  catalogError: string | null;
  refreshCatalog: () => Promise<void>;
  refreshMe: () => Promise<void>;
  signOutUser: () => Promise<void>;
  notify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('devpath_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });
  const [locale, setLocaleState] = useState<LocaleCode>(() => {
    const saved = localStorage.getItem('devpath_locale');
    return saved === 'om' || saved === 'am' ? saved : 'en';
  });

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionState>({
    plan: 'free',
    status: 'active',
    monthlyPriceUsd: 0,
  });
  const [aiQuota, setAiQuota] = useState<AiQuotaState>({ usedToday: 0, dailyLimit: 10 });
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((text: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('devpath_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('devpath_locale', locale);
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname) return;
    window.history.pushState({}, '', to);
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const res = await fetch('/api/catalog');
      if (!res.ok) throw new Error('Unable to load DevPath AI catalog.');
      const data = (await res.json()) as CatalogPayload;
      setCatalog(data);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Failed to load catalog.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const refreshMe = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    try {
      const res = await authFetch('/api/me');
      if (!res.ok) return;
      const data = await res.json();
      setProfile(data.profile ?? null);
      if (data.subscription) setSubscription(data.subscription);
      if (data.aiQuota) setAiQuota(data.aiQuota);
      if (data.profile?.preferredLanguage && !localStorage.getItem('devpath_locale_explicit')) {
        const lang = data.profile.preferredLanguage;
        if (lang === 'en' || lang === 'om' || lang === 'am') {
          setLocaleState(lang);
        }
      }
    } catch (err) {
      console.error('Failed to sync profile:', err);
    }
  }, []);

  const setLocale = useCallback(
    (loc: LocaleCode) => {
      localStorage.setItem('devpath_locale_explicit', '1');
      setLocaleState(loc);
      if (auth.currentUser) {
        authFetch('/api/me', {
          method: 'PATCH',
          body: JSON.stringify({ preferredLanguage: loc }),
        }).catch(() => undefined);
      }
    },
    [],
  );

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        await refreshMe();
      } else {
        setProfile(null);
        setSubscription({ plan: 'free', status: 'active', monthlyPriceUsd: 0 });
        setAiQuota({ usedToday: 0, dailyLimit: 10 });
      }
    });
    return () => unsub();
  }, [refreshMe]);

  const signOutUser = useCallback(async () => {
    await logOut();
    setProfile(null);
    navigate('/');
    notify('Signed out safely.', 'info');
  }, [navigate, notify]);

  const t = useCallback(
    (key: string, fallback?: string): string => {
      const dbOverride = catalog?.translations?.[locale]?.[key];
      if (dbOverride) return dbOverride;
      const base = BASE_TRANSLATIONS[locale]?.[key] ?? BASE_TRANSLATIONS.en[key];
      return base ?? fallback ?? key;
    },
    [catalog, locale],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      route,
      navigate,
      theme,
      toggleTheme,
      locale,
      setLocale,
      t,
      firebaseUser,
      authReady,
      profile,
      subscription,
      aiQuota,
      catalog,
      catalogLoading,
      catalogError,
      refreshCatalog,
      refreshMe,
      signOutUser,
      notify,
    }),
    [
      route,
      navigate,
      theme,
      toggleTheme,
      locale,
      setLocale,
      t,
      firebaseUser,
      authReady,
      profile,
      subscription,
      aiQuota,
      catalog,
      catalogLoading,
      catalogError,
      refreshCatalog,
      refreshMe,
      signOutUser,
      notify,
    ],
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-transform ${
            toast.type === 'error'
              ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-100'
              : toast.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
                : 'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
          }`}
        >
          {toast.text}
        </div>
      )}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
