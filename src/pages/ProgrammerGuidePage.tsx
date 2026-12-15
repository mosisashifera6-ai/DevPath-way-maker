import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Code2,
  GitBranch,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

const SIMPLE_TECH_ORDER = [
  {
    step: '01',
    title: 'Choose 1 Clear Tech Career',
    desc: 'Pick one primary path instead of jumping between 5 unrelated topics.',
    path: '/my-career',
    cta: 'Set My Career',
  },
  {
    step: '02',
    title: 'Follow Your Roadmap in Order',
    desc: 'Learn prerequisites and core concepts stage by stage without skipping basics.',
    path: '/roadmaps',
    cta: 'Open Roadmap',
  },
  {
    step: '03',
    title: 'Code & Study Every Day (365-Day Streak)',
    desc: 'Consistency beats intensity. Log 30–60 minutes daily on your 365-day tracker.',
    path: '/dashboard',
    cta: 'Open 365 Tracker',
  },
  {
    step: '04',
    title: 'Use Official Docs & AI Mentor',
    desc: 'Study verified documentation/courses and ask AI Mentor whenever you are stuck.',
    path: '/resources',
    cta: 'Resources & Mentor',
  },
  {
    step: '05',
    title: 'Practice Programmer Rules & Habits',
    desc: 'Use Git daily, debug methodically, keep secrets safe, and write clean code.',
    path: '#must-follow-rules',
    cta: 'Checklist Below',
  },
  {
    step: '06',
    title: 'Build & Deploy Real Projects',
    desc: 'Turn knowledge into live deployed apps with clean GitHub repositories.',
    path: '/projects',
    cta: 'Build Projects',
  },
  {
    step: '07',
    title: 'Earn Certificates & Save Proof in Vault',
    desc: 'Get recognized free/paid certs and keep all links, handles, and awards in one vault.',
    path: '/certifications',
    cta: 'Certs & Vault',
  },
  {
    step: '08',
    title: 'Join Channels, Hackathons & Apply',
    desc: 'Follow verified LinkedIn, GitHub, Telegram channels, compete in hackathons, and apply.',
    path: '/channels',
    cta: 'Channels & Jobs',
  },
];

const PROGRAMMER_RULES = [
  {
    key: 'rule_git_daily',
    icon: GitBranch,
    title: 'Rule 1: Use Git & GitHub Professionally Every Day',
    summary: 'Version control is mandatory in every engineering team.',
    mustDo: 'Create a repository for every project, add a .gitignore, commit small logical changes with clear messages (e.g., "feat: add form validation"), and push regularly.',
    avoid: 'Never upload code as ZIP files or commit .env files, passwords, or private API keys.',
  },
  {
    key: 'rule_debug_method',
    icon: Terminal,
    title: 'Rule 2: Debug Methodically Instead of Guessing',
    summary: 'Great programmers read errors carefully before changing code.',
    mustDo: 'Read the full error message and exact line number, reproduce the bug with the smallest input, inspect browser Console/Network or server logs, and test one hypothesis at a time.',
    avoid: 'Do not blindly copy-paste random fixes without understanding why the error happened.',
  },
  {
    key: 'rule_clean_readme',
    icon: Code2,
    title: 'Rule 3: Write Clean Code, Tests & a Real README.md',
    summary: 'Code is read by humans and recruiters far more often than it is written.',
    mustDo: 'Use descriptive variable/function names, handle empty/error edge cases, write basic unit or smoke tests, and write a README with setup steps and screenshots.',
    avoid: 'Never leave half-broken projects without instructions or screenshots when sharing your portfolio.',
  },
  {
    key: 'rule_security_hygiene',
    icon: ShieldCheck,
    title: 'Rule 4: Practice Security Hygiene From Day One',
    summary: 'Protect your accounts, your users, and your career reputation.',
    mustDo: 'Enable 2FA on GitHub, email, and cloud accounts; validate user inputs on the server; use parameterized queries; verify Telegram/social channels directly from official websites.',
    avoid: 'Never hardcode secrets in frontend JavaScript or trust unverified job/scholarship channels asking for fees.',
  },
  {
    key: 'rule_fundamentals_cli',
    icon: Terminal,
    title: 'Rule 5: Master Terminal, Typing & Core Fundamentals',
    summary: 'Frameworks change; HTTP, SQL, Linux, and problem-solving stay valuable forever.',
    mustDo: 'Practice basic terminal commands (cd, ls, grep, curl, git), understand how HTTP requests and SQL databases work, and solve 2–3 small coding/logic problems each week.',
    avoid: 'Do not chase every brand-new framework before mastering your primary language and core fundamentals.',
  },
  {
    key: 'rule_ship_public',
    icon: Sparkles,
    title: 'Rule 6: Escape Tutorial Hell — Ship & Share Proof of Work',
    summary: 'Watching videos feels productive, but building and shipping creates real skill.',
    mustDo: 'After watching any tutorial, build a small variation on your own without looking, deploy it live, enter hackathons (Devpost, Zindi, A2SV), and save your link in your Vault.',
    avoid: 'Do not watch 10 tutorials in a row without writing your own code and pushing it to GitHub.',
  },
];

export const ProgrammerGuidePage: React.FC = () => {
  const { firebaseUser, navigate, notify } = useApp();
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});
  const [loggingToday, setLoggingToday] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch('/api/career-prep')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.items) return;
        const map: Record<string, boolean> = {};
        for (const it of data.items) {
          map[it.itemKey] = Boolean(it.completed);
        }
        setCheckedMap(map);
      })
      .catch(() => undefined);
  }, [firebaseUser]);

  const toggleRule = async (itemKey: string) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    const next = !checkedMap[itemKey];
    setCheckedMap((prev) => ({ ...prev, [itemKey]: next }));
    try {
      const res = await authFetch('/api/career-prep', {
        method: 'POST',
        body: JSON.stringify({ itemKey, completed: next }),
      });
      if (!res.ok) throw new Error('Could not save habit state.');
      notify('Programmer habit checklist updated.', 'success');
    } catch {
      notify('Could not save checklist update.', 'error');
    }
  };

  const logCodingHabitToday = async () => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    setLoggingToday(true);
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const res = await authFetch('/api/daily-tracker', {
        method: 'POST',
        body: JSON.stringify({
          logDate: todayIso,
          minutesStudied: 45,
          activityType: 'coding',
          note: 'Practiced core programmer rules & daily coding session',
          mode: 'add',
        }),
      });
      if (!res.ok) throw new Error('Could not log today.');
      notify('Logged 45 minutes to your 365-day Dashboard tracker!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to log today.', 'error');
    } finally {
      setLoggingToday(false);
    }
  };

  const masteredCount = PROGRAMMER_RULES.filter((r) => checkedMap[r.key]).length;

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Simple Tech Path &amp; Must-Follow Programmer Rules
          </h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">
            Follow these 8 simple steps in order—and master the 6 non-negotiable engineering habits every programmer and technologist must practice daily.
          </p>
        </div>

        <button
          type="button"
          disabled={loggingToday}
          onClick={() => void logCodingHabitToday()}
          className="inline-flex items-center gap-2 rounded-lg bg-[#238636] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#2EA043] disabled:opacity-60"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{loggingToday ? 'Logging...' : 'Log 45m Coding Today'}</span>
        </button>
      </div>

      {/* Part 1: Simple 8-Step Order */}
      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#10172A] dark:text-white">
            The Simple 8-Step Order Every Tech Learner Must Follow
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Start at Step 01 and move sequentially so you never feel lost about what to do next.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SIMPLE_TECH_ORDER.map((item) => (
            <div
              key={item.step}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div>
                <p className="font-mono text-xs font-bold text-[#635BDB] dark:text-[#A5A0FF]">
                  STEP {item.step}
                </p>
                <h3 className="mt-1.5 font-display text-sm font-bold text-[#10172A] dark:text-white">
                  {item.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.desc}
                </p>
              </div>

              {item.path.startsWith('#') ? (
                <a
                  href={item.path}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#3987FF] hover:underline"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="mt-4 inline-flex items-center gap-1 text-left text-xs font-semibold text-[#3987FF] hover:underline"
                >
                  <span>{item.cta}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Part 2: 6 Must-Follow Programmer Habits */}
      <section id="must-follow-rules" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-[#10172A] dark:text-white">
              6 Essential Rules Every Programmer Must Follow
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Check off each rule once you actively practice it in your daily workflow (<span className="font-mono tabular-nums">{masteredCount}/{PROGRAMMER_RULES.length}</span> practiced).
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/mentor?topic=Git%2C%20Debugging%20%26%20Clean%20Code')}
            className="text-xs font-semibold text-[#635BDB] hover:underline dark:text-[#A5A0FF]"
          >
            Ask AI Mentor about any rule →
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {PROGRAMMER_RULES.map((rule) => {
            const Icon = rule.icon;
            const checked = Boolean(checkedMap[rule.key]);
            return (
              <article
                key={rule.key}
                className={`rounded-xl border bg-white p-6 transition-colors dark:bg-[#11192E] ${
                  checked
                    ? 'border-[#16A36A]/60 dark:border-[#16A36A]/50'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[#635BDB] dark:text-[#A5A0FF]" />
                    <div>
                      <h3 className="font-display text-base font-bold text-[#10172A] dark:text-white">
                        {rule.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        {rule.summary}
                      </p>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer shrink-0 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => void toggleRule(rule.key)}
                      className="h-4 w-4 accent-[#16A36A]"
                    />
                    <span>{checked ? 'Practiced' : 'Practice'}</span>
                  </label>
                </div>

                <div className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-[#F7F8FC] p-4 text-xs dark:border-slate-800 dark:bg-[#0B1120]">
                  <p className="text-slate-700 dark:text-slate-200">
                    <strong className="text-[#16A36A]">Must Do:</strong> {rule.mustDo}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    <strong className="text-amber-600 dark:text-amber-400">Avoid:</strong> {rule.avoid}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
