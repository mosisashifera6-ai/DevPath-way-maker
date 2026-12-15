import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';

export const PricingPage: React.FC = () => {
  const { catalog, navigate, firebaseUser } = useApp();
  const plans = catalog?.plans ?? [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
          Freemium Plans & Limits
        </h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Career discovery, structured beginner roadmaps, verified external tutorials, and daily study planning remain free. DevPath Pro expands daily AI mentor capacity and advanced analytics.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {plans.map((plan) => (
          <div
            key={plan.planKey}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
          >
            <div>
              <div className="flex items-baseline justify-between">
                <h2 className="font-display text-xl font-bold text-[#10172A] dark:text-white">{plan.name}</h2>
                <span className="font-mono text-2xl font-bold tabular-nums text-[#10172A] dark:text-white">
                  ${plan.monthlyPriceUsd}/mo
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Daily AI Mentor Quota: <span className="font-mono tabular-nums font-semibold">{plan.dailyAiLimit}</span> messages/day
              </p>
              <ul className="mt-5 space-y-2.5">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
            </div>
            <button
              type="button"
              onClick={() => navigate(firebaseUser ? '/subscription' : '/login')}
              className="mt-6 w-full rounded-lg bg-[#635BDB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9]"
            >
              {firebaseUser ? 'Manage Subscription' : 'Sign In to Get Started'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AboutPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
    <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">About DevPath AI</h1>
    <p className="text-base leading-relaxed text-slate-700 dark:text-slate-300">
      DevPath AI is a centralized technology career navigation platform designed for global learners and tailored for accessibility across Ethiopia in English, Afaan Oromo, and Amharic.
    </p>
    <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-[#11192E]">
      <h2 className="font-display text-lg font-semibold text-[#10172A] dark:text-white">Platform Principles</h2>
      <ul className="list-disc pl-5 space-y-2 text-sm text-slate-600 dark:text-slate-300">
        <li>Connect learners to trusted external educational platforms instead of duplicating tutorials.</li>
        <li>Never fabricate job vacancies, certifications, video URLs, or unrealistic employment guarantees.</li>
        <li>Teach engineering fundamentals step-by-step according to each learner&apos;s current level and schedule.</li>
      </ul>
    </div>
  </div>
);

export const ContactPage: React.FC = () => {
  const { notify } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || message.trim().length < 10) {
      notify('Please enter your name, valid email, and a message of at least 10 characters.', 'error');
      return;
    }
    setSubmitted(true);
    notify('Inquiry recorded. Thank you for reaching out to DevPath AI.', 'success');
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">Contact</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        Suggest verified educational providers, report broken external links, or inquire about institutional partnerships.
      </p>
      {submitted ? (
        <div className="mt-6 rounded-xl border border-emerald-300 bg-emerald-50 p-6 text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100">
          Thank you, {name}. Your message has been received.
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <div>
            <label htmlFor="contact-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Full Name
            </label>
            <input
              id="contact-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="contact-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email Address
            </label>
            <input
              id="contact-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              required
            />
          </div>
          <div>
            <label htmlFor="contact-msg" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Message
            </label>
            <textarea
              id="contact-msg"
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              required
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-[#635BDB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9]"
          >
            Send Message
          </button>
        </form>
      )}
    </div>
  );
};

export const PrivacyPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-4">
    <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">Privacy Policy</h1>
    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      DevPath AI keeps private learner records, email addresses, study schedules, and AI mentor conversations isolated per authenticated user. Private contact details are never displayed publicly in community boards unless you explicitly opt in to a public profile in Settings.
    </p>
  </div>
);

export const TermsPage: React.FC = () => (
  <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-4">
    <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">Terms of Service</h1>
    <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
      DevPath AI organizes educational guidance, external tutorials, and public career opportunity portals. External resources and job postings remain governed by their respective publishers. AI mentor guidance is intended for learning support and does not guarantee accuracy or employment outcomes.
    </p>
  </div>
);
