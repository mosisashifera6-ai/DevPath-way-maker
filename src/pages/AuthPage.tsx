import React, { useState } from 'react';
import {
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase.ts';
import { useApp } from '../context/AppContext.tsx';

interface AuthPageProps {
  initialMode?: 'login' | 'register' | 'reset';
}

export const AuthPage: React.FC<AuthPageProps> = ({ initialMode = 'login' }) => {
  const { navigate, notify, refreshMe } = useApp();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  const handleGoogle = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      await signInWithGoogle();
      await refreshMe();
      notify('Signed in with Google.', 'success');
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg(null);
    try {
      if (mode === 'reset') {
        await resetPasswordEmail(email.trim());
        setResetSent(true);
        notify('Password recovery email sent if an account exists.', 'success');
        return;
      }
      if (mode === 'register') {
        await signUpWithEmail(email.trim(), password, fullName);
        await refreshMe();
        notify('Account created. Let us personalize your learning roadmap.', 'success');
        navigate('/onboarding');
        return;
      }
      await signInWithEmail(email.trim(), password);
      await refreshMe();
      notify('Welcome back to DevPath AI.', 'success');
      navigate('/dashboard');
    } catch (err: unknown) {
      const code = (err as { code?: string }).code ?? '';
      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In below or enable Email/Password in Firebase Authentication.',
        );
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          {mode === 'login' ? 'Sign in to DevPath AI' : mode === 'register' ? 'Create your learner account' : 'Reset password'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          {mode === 'reset'
            ? 'Enter your email address to receive a password recovery link.'
            : 'Save roadmaps, daily schedules, projects, and AI mentor history securely.'}
        </p>

        {errorMsg && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
            {errorMsg}
          </div>
        )}

        {resetSent && mode === 'reset' && (
          <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
            Recovery link sent to {email}. Check your inbox.
          </div>
        )}

        {mode !== 'reset' && (
          <div className="mt-6">
            <button
              type="button"
              disabled={busy}
              onClick={handleGoogle}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <span>Continue with Google</span>
            </button>
            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>or use email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-[#635BDB] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5249C9] disabled:opacity-60"
          >
            {busy
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Send Recovery Link'}
          </button>
        </form>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          {mode !== 'login' && (
            <button type="button" onClick={() => setMode('login')} className="hover:text-[#635BDB] hover:underline">
              Back to Sign In
            </button>
          )}
          {mode === 'login' && (
            <>
              <button type="button" onClick={() => setMode('register')} className="hover:text-[#635BDB] hover:underline">
                Create an account
              </button>
              <button type="button" onClick={() => setMode('reset')} className="hover:text-[#635BDB] hover:underline">
                Forgot password?
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
