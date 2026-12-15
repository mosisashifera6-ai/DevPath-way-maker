import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck2, Flame, Plus, X } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';
import type { DailyTrackerDay } from '../types/devpath.ts';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatIsoUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoUtc(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function addDaysUtc(date: Date, days: number): Date {
  const copy = new Date(date.getTime());
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

function getLevel(day: DailyTrackerDay | undefined): 0 | 1 | 2 | 3 | 4 {
  if (!day || (day.totalCount === 0 && day.totalMinutes === 0)) return 0;
  if (day.totalMinutes >= 120 || day.totalCount >= 4) return 4;
  if (day.totalMinutes >= 60 || day.totalCount >= 3) return 3;
  if (day.totalMinutes >= 30 || day.totalCount >= 2) return 2;
  return 1;
}

const LEVEL_CLASSES: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: 'bg-[#EBEDF0] border border-[#E1E4E8] dark:bg-[#161B22] dark:border-[#21262D]',
  1: 'bg-[#9BE9A8] border border-[#85DC94] dark:bg-[#0E4429] dark:border-[#135A36]',
  2: 'bg-[#40C463] border border-[#34B055] dark:bg-[#006D32] dark:border-[#05823E]',
  3: 'bg-[#30A14E] border border-[#288D43] dark:bg-[#26A641] dark:border-[#2EB94B]',
  4: 'bg-[#216E39] border border-[#1B5C2F] dark:bg-[#39D353] dark:border-[#4AE264]',
};

interface GridCell {
  iso: string;
  inRange: boolean;
  month: number;
  dayOfMonth: number;
  data?: DailyTrackerDay;
}

export const DailyContributionTracker: React.FC = () => {
  const { firebaseUser, notify } = useApp();
  const [daysData, setDaysData] = useState<DailyTrackerDay[]>([]);
  const [loading, setLoading] = useState(true);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const currentYear = Number(todayIso.slice(0, 4));
  const [selectedRange, setSelectedRange] = useState<'rolling' | number>('rolling');

  // Selected day & logger form state
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [showLogger, setShowLogger] = useState(false);
  const [minutesStudied, setMinutesStudied] = useState(45);
  const [activityType, setActivityType] = useState<'coding' | 'study' | 'project' | 'debugging' | 'hackathon'>('coding');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTracker = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/daily-tracker');
      if (res.ok) {
        const json = await res.json();
        setDaysData(json.days ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadTracker();
  }, [loadTracker]);

  const dayMap = useMemo(() => new Map(daysData.map((d) => [d.date, d])), [daysData]);

  // Build 365-day or full calendar-year GitHub matrix (Sunday=0 .. Saturday=6)
  const { weeks, monthLabels, rangeDaysCount, rangeSessions, rangeMinutes, activeDaysInRange } = useMemo(() => {
    let startDate: Date;
    let endDate: Date;

    if (selectedRange === 'rolling') {
      endDate = parseIsoUtc(todayIso);
      startDate = addDaysUtc(endDate, -364); // 365 days inclusive
    } else {
      startDate = new Date(Date.UTC(selectedRange, 0, 1));
      endDate = new Date(Date.UTC(selectedRange, 11, 31));
    }

    const startIso = formatIsoUtc(startDate);
    const endIso = formatIsoUtc(endDate);

    // Pad start backward to Sunday
    const gridStart = addDaysUtc(startDate, -startDate.getUTCDay());
    // Pad end forward to Saturday
    const gridEnd = addDaysUtc(endDate, 6 - endDate.getUTCDay());

    const builtWeeks: GridCell[][] = [];
    const labels: { weekIndex: number; label: string }[] = [];

    let cursor = gridStart;
    let weekIdx = 0;
    let lastLabeledMonth = -1;

    while (cursor <= gridEnd) {
      const col: GridCell[] = [];
      let monthStartInCol: number | null = null;

      for (let row = 0; row < 7; row++) {
        const iso = formatIsoUtc(cursor);
        const inRange = iso >= startIso && iso <= endIso;
        const month = cursor.getUTCMonth();
        const dom = cursor.getUTCDate();

        if (inRange && dom === 1) {
          monthStartInCol = month;
        } else if (inRange && weekIdx === 0 && row === startDate.getUTCDay()) {
          monthStartInCol = month;
        }

        col.push({
          iso,
          inRange,
          month,
          dayOfMonth: dom,
          data: inRange ? dayMap.get(iso) : undefined,
        });
        cursor = addDaysUtc(cursor, 1);
      }

      if (monthStartInCol !== null && monthStartInCol !== lastLabeledMonth) {
        // Avoid crowded overlapping label if week 0 is just 1-2 days before next month
        const prev = labels[labels.length - 1];
        if (!prev || weekIdx - prev.weekIndex >= 2) {
          labels.push({ weekIndex: weekIdx, label: MONTH_NAMES[monthStartInCol] });
          lastLabeledMonth = monthStartInCol;
        }
      }

      builtWeeks.push(col);
      weekIdx += 1;
    }

    let totalDays = 0;
    let sessionsSum = 0;
    let minutesSum = 0;
    let activeCount = 0;

    for (const col of builtWeeks) {
      for (const cell of col) {
        if (!cell.inRange) continue;
        totalDays += 1;
        if (cell.data && (cell.data.totalCount > 0 || cell.data.totalMinutes > 0)) {
          sessionsSum += Math.max(1, cell.data.totalCount);
          minutesSum += cell.data.totalMinutes;
          activeCount += 1;
        }
      }
    }

    return {
      weeks: builtWeeks,
      monthLabels: labels,
      rangeDaysCount: totalDays,
      rangeSessions: sessionsSum,
      rangeMinutes: minutesSum,
      activeDaysInRange: activeCount,
    };
  }, [selectedRange, todayIso, dayMap]);

  // Compute current & longest streaks across all recorded history
  const { currentStreak, longestStreak } = useMemo(() => {
    const activeDates = new Set(
      daysData.filter((d) => d.totalCount > 0 || d.totalMinutes > 0).map((d) => d.date),
    );
    if (activeDates.size === 0) return { currentStreak: 0, longestStreak: 0 };

    let cur = 0;
    let checkDate = parseIsoUtc(todayIso);
    if (!activeDates.has(todayIso)) {
      // Allow streak to continue if yesterday was logged and today hasn't been logged yet
      checkDate = addDaysUtc(checkDate, -1);
    }
    while (activeDates.has(formatIsoUtc(checkDate))) {
      cur += 1;
      checkDate = addDaysUtc(checkDate, -1);
    }

    const sorted = Array.from(activeDates).sort();
    let best = 0;
    let run = 0;
    let prevDate: Date | null = null;
    for (const iso of sorted) {
      const d = parseIsoUtc(iso);
      if (prevDate && formatIsoUtc(addDaysUtc(prevDate, 1)) === iso) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
      prevDate = d;
    }

    return { currentStreak: cur, longestStreak: best };
  }, [daysData, todayIso]);

  const handleLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await authFetch('/api/daily-tracker', {
        method: 'POST',
        body: JSON.stringify({
          logDate: selectedDate,
          minutesStudied,
          activityType,
          note,
          mode: 'add',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not log activity.');
      setNote('');
      setShowLogger(false);
      await loadTracker();
      notify(`Logged ${minutesStudied} mins for ${selectedDate}. Keep the streak going!`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save check-in.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const selectedDayInfo = dayMap.get(selectedDate);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0D1117]">
      {/* GitHub-style Header + Year Selector */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-baseline gap-2">
            <h2 className="font-display text-base font-semibold text-[#10172A] dark:text-[#E6EDF3]">
              <span className="font-mono tabular-nums">{rangeSessions}</span> coding &amp; study sessions{' '}
              {selectedRange === 'rolling' ? 'in the last 365 days' : `in ${selectedRange}`}
            </h2>
            <span className="text-xs text-slate-500 dark:text-[#8B949E]">
              · <span className="font-mono tabular-nums">{activeDaysInRange}/{rangeDaysCount}</span> active days ·{' '}
              <span className="font-mono tabular-nums">{Math.round((rangeMinutes / 60) * 10) / 10}</span> hrs total
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-[#8B949E]">
            <span className="inline-flex items-center gap-1">
              <Flame className="h-3.5 w-3.5 text-[#26A641]" />
              Current streak: <strong className="font-mono tabular-nums text-[#10172A] dark:text-white">{currentStreak}d</strong>
            </span>
            <span>·</span>
            <span>
              Longest streak: <strong className="font-mono tabular-nums text-[#10172A] dark:text-white">{longestStreak}d</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSelectedDate(todayIso);
              setShowLogger((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#238636] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#2EA043]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Log Today</span>
          </button>

          <div className="inline-flex items-center gap-1">
            {[
              { key: 'rolling' as const, label: '365 Days' },
              { key: currentYear, label: String(currentYear) },
              { key: currentYear - 1, label: String(currentYear - 1) },
            ].map((opt) => {
              const active = selectedRange === opt.key;
              return (
                <button
                  key={String(opt.key)}
                  type="button"
                  onClick={() => setSelectedRange(opt.key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1F6FEB] text-white'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-[#8B949E] dark:hover:bg-[#161B22] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 365-Day GitHub Heatmap Frame */}
      <div className="mt-4 rounded-lg border border-slate-200 bg-[#FAFBFD] p-4 dark:border-[#30363D] dark:bg-[#0D1117]">
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-[#8B949E]">
            Loading 365-day activity grid...
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="inline-block min-w-full">
              {/* Month Header Row */}
              <div className="flex items-center text-[11px] text-slate-500 dark:text-[#8B949E] mb-1.5 pl-8">
                <div
                  className="grid gap-[3px]"
                  style={{ gridTemplateColumns: `repeat(${weeks.length}, 12px)` }}
                >
                  {weeks.map((_, wIdx) => {
                    const found = monthLabels.find((m) => m.weekIndex === wIdx);
                    return (
                      <div key={wIdx} className="relative h-4 overflow-visible">
                        {found && (
                          <span className="absolute left-0 top-0 whitespace-nowrap font-medium">
                            {found.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weekday Axis + 53x7 Grid */}
              <div className="flex items-start gap-2">
                <div className="grid grid-rows-7 gap-[3px] w-6 shrink-0 text-[11px] leading-[12px] text-slate-500 dark:text-[#8B949E]">
                  <span className="h-[12px]" />
                  <span className="h-[12px]">Mon</span>
                  <span className="h-[12px]" />
                  <span className="h-[12px]">Wed</span>
                  <span className="h-[12px]" />
                  <span className="h-[12px]">Fri</span>
                  <span className="h-[12px]" />
                </div>

                <div
                  className="grid gap-[3px]"
                  style={{ gridTemplateColumns: `repeat(${weeks.length}, 12px)` }}
                  role="grid"
                  aria-label="365-day coding and study tracker"
                >
                  {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                      {week.map((cell) => {
                        if (!cell.inRange) {
                          return <div key={cell.iso} className="h-[12px] w-[12px]" aria-hidden="true" />;
                        }
                        const lvl = getLevel(cell.data);
                        const isSelected = selectedDate === cell.iso;
                        const summary = cell.data
                          ? `${cell.iso}: ${cell.data.totalCount} session(s), ${cell.data.totalMinutes} min`
                          : `${cell.iso}: No study or coding logged yet`;

                        return (
                          <button
                            key={cell.iso}
                            type="button"
                            title={summary}
                            aria-label={summary}
                            onClick={() => {
                              setSelectedDate(cell.iso);
                              setShowLogger(true);
                            }}
                            className={`h-[12px] w-[12px] rounded-[2px] transition-transform hover:scale-125 focus:outline-none ${LEVEL_CLASSES[lvl]} ${
                              isSelected ? 'ring-2 ring-[#3987FF] ring-offset-1 dark:ring-offset-[#0D1117]' : ''
                            }`}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Bottom Legend Row (matches GitHub footer) */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 text-xs text-slate-500 dark:border-[#21262D] dark:text-[#8B949E]">
          <div className="flex flex-wrap items-center gap-2">
            <CalendarCheck2 className="h-3.5 w-3.5 text-[#26A641]" />
            <span>
              Selected <strong className="font-mono text-[#10172A] dark:text-white">{selectedDate}</strong>:{' '}
              {selectedDayInfo
                ? `${selectedDayInfo.totalCount} session(s) · ${selectedDayInfo.totalMinutes} min (${selectedDayInfo.activityType})${selectedDayInfo.note ? ` — "${selectedDayInfo.note}"` : ''}`
                : 'No activity logged yet. Click any day square to log study or coding.'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span>Less</span>
            {([0, 1, 2, 3, 4] as const).map((lvl) => (
              <span
                key={lvl}
                className={`inline-block h-[11px] w-[11px] rounded-[2px] ${LEVEL_CLASSES[lvl]}`}
                aria-hidden="true"
              />
            ))}
            <span>More</span>
          </div>
        </div>
      </div>

      {/* Inline Quick Check-In Drawer */}
      {showLogger && (
        <form
          onSubmit={handleLogSubmit}
          className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 dark:border-[#30363D] dark:bg-[#161B22]"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#10172A] dark:text-white">
              Log Daily Coding or Study Session
            </h3>
            <button
              type="button"
              onClick={() => setShowLogger(false)}
              aria-label="Close daily logger"
              className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="tracker-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Date
              </label>
              <input
                id="tracker-date"
                type="date"
                value={selectedDate}
                max={todayIso}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0D1117] dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="tracker-mins" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Minutes Coded / Studied
              </label>
              <select
                id="tracker-mins"
                value={minutesStudied}
                onChange={(e) => setMinutesStudied(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0D1117] dark:text-white"
              >
                <option value={15}>15 min (Quick check-in)</option>
                <option value={30}>30 min</option>
                <option value={45}>45 min</option>
                <option value={60}>60 min (1 hour)</option>
                <option value={90}>90 min (Deep focus)</option>
                <option value={120}>120 min (2 hours)</option>
                <option value={180}>180+ min (Project sprint)</option>
              </select>
            </div>

            <div>
              <label htmlFor="tracker-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Focus Area
              </label>
              <select
                id="tracker-type"
                value={activityType}
                onChange={(e) =>
                  setActivityType(e.target.value as 'coding' | 'study' | 'project' | 'debugging' | 'hackathon')
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0D1117] dark:text-white"
              >
                <option value="coding">Coding &amp; GitHub Commits</option>
                <option value="study">Roadmap / Concept Study</option>
                <option value="project">Building Portfolio Project</option>
                <option value="debugging">Problem Solving &amp; Debugging</option>
                <option value="hackathon">Hackathon Sprint</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="What did you build, fix, or learn? (e.g., Completed TypeScript exercises & pushed 2 commits)"
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0D1117] dark:text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#238636] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#2EA043] disabled:opacity-60"
            >
              {submitting ? 'Saving...' : 'Save to 365-Day Tracker'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
