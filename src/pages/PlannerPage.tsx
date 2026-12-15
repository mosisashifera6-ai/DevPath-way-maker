import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface StudyPlan {
  id: number;
  title: string;
  dailyMinutes: number;
  activeDays: string[];
  reminderTime: string;
}

interface StudyTask {
  id: number;
  title: string;
  objective: string;
  taskDate: string;
  durationMinutes: number;
  exerciseNote: string;
  taskType: 'study' | 'revision' | 'project';
  completed: boolean;
}

const ALL_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const PlannerPage: React.FC = () => {
  const { firebaseUser, notify, refreshMe } = useApp();
  const [viewMode, setViewMode] = useState<'daily' | 'weekly' | 'calendar'>('daily');
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [loading, setLoading] = useState(true);

  const [dailyMinutes, setDailyMinutes] = useState(60);
  const [activeDays, setActiveDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [reminderTime, setReminderTime] = useState('19:00');

  const [title, setTitle] = useState('');
  const [objective, setObjective] = useState('');
  const [taskDate, setTaskDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [taskType, setTaskType] = useState<'study' | 'revision' | 'project'>('study');
  const [exerciseNote, setExerciseNote] = useState('');

  const loadPlanner = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const res = await authFetch('/api/planner');
      if (res.ok) {
        const data = await res.json();
        setPlan(data.plan);
        setTasks(data.tasks ?? []);
        if (data.plan) {
          setDailyMinutes(data.plan.dailyMinutes);
          setActiveDays(data.plan.activeDays ?? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
          setReminderTime(data.plan.reminderTime ?? '19:00');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    void loadPlanner();
  }, [loadPlanner]);

  const saveScheduleSettings = async () => {
    try {
      const res = await authFetch('/api/planner/settings', {
        method: 'PATCH',
        body: JSON.stringify({ dailyMinutes, activeDays, reminderTime }),
      });
      if (!res.ok) throw new Error('Unable to update schedule settings.');
      await loadPlanner();
      await refreshMe();
      notify('Study schedule preferences saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to save schedule.', 'error');
    }
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/planner/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title,
          objective,
          taskDate,
          durationMinutes,
          exerciseNote,
          taskType,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Could not add task.');
      }
      setTitle('');
      setObjective('');
      setExerciseNote('');
      await loadPlanner();
      notify('Study task added to schedule.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create task.', 'error');
    }
  };

  const toggleTask = async (task: StudyTask) => {
    try {
      const res = await authFetch(`/api/planner/tasks/${task.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed: !task.completed }),
      });
      if (!res.ok) throw new Error('Failed to update task');
      await loadPlanner();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const deleteTask = async (taskId: number) => {
    try {
      const res = await authFetch(`/api/planner/tasks/${taskId}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Failed to delete task');
      await loadPlanner();
      notify('Task removed.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
    }
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const completedCount = tasks.filter((t) => t.completed).length;
  const totalMinutesPlanned = tasks.reduce((sum, t) => sum + t.durationMinutes, 0);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, StudyTask[]>();
    for (const t of tasks) {
      const arr = map.get(t.taskDate) ?? [];
      arr.push(t);
      map.set(t.taskDate, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [tasks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Daily & Weekly Study Planner
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {plan?.title ?? 'My Study Plan'} · <span className="font-mono tabular-nums">{completedCount}/{tasks.length}</span> completed ·{' '}
            <span className="font-mono tabular-nums">{totalMinutesPlanned}</span> total minutes scheduled
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-700 dark:bg-slate-900">
          {(['daily', 'weekly', 'calendar'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize ${
                viewMode === m
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-[#635BDB] dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Customizable Schedule Controls */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h2 className="font-display text-sm font-bold text-[#10172A] dark:text-white">
          Schedule Preferences & Reminders
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-4 items-end">
          <div>
            <label htmlFor="plan-mins" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
              Daily Target
            </label>
            <select
              id="plan-mins"
              value={dailyMinutes}
              onChange={(e) => setDailyMinutes(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value={30}>30 minutes daily</option>
              <option value={60}>1 hour daily</option>
              <option value={120}>2 hours daily</option>
              <option value={180}>3 hours daily</option>
              <option value={240}>4 hours daily</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">Active Study Days</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {ALL_DAYS.map((day) => {
                const active = activeDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() =>
                      setActiveDays((prev) =>
                        prev.includes(day) ? (prev.length > 1 ? prev.filter((d) => d !== day) : prev) : [...prev, day],
                      )
                    }
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[#635BDB] bg-[#635BDB] text-white'
                        : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1">
              <label htmlFor="plan-reminder" className="block text-xs font-medium text-slate-600 dark:text-slate-300">
                Reminder
              </label>
              <input
                id="plan-reminder"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="button"
              onClick={saveScheduleSettings}
              className="rounded-lg bg-[#10172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] dark:bg-[#635BDB]"
            >
              Save
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Task List / Weekly / Calendar View */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            {viewMode === 'daily'
              ? 'Scheduled Study Tasks'
              : viewMode === 'weekly'
                ? 'Weekly Task Breakdown'
                : 'Calendar Schedule View'}
          </h2>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading tasks...</p>
          ) : tasks.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No tasks scheduled yet. Add a study, revision, or project task on the right.
            </p>
          ) : viewMode === 'daily' ? (
            <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
              {tasks.map((task) => (
                <div key={task.id} className="flex items-start justify-between gap-3 py-3.5">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTask(task)}
                      aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                      className="mt-0.5 shrink-0"
                    >
                      {task.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-[#16A36A]" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-400 hover:text-[#635BDB]" />
                      )}
                    </button>
                    <div>
                      <p className={`text-sm font-semibold ${task.completed ? 'line-through text-slate-400' : 'text-[#10172A] dark:text-white'}`}>
                        {task.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{task.objective}</p>
                      <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                        {task.taskDate === todayIso ? 'Today' : task.taskDate} · {task.durationMinutes} min · {task.taskType}
                      </p>
                      {task.exerciseNote && (
                        <p className="mt-1 text-xs text-slate-500">Exercise: {task.exerciseNote}</p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete study task"
                    className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600 dark:hover:bg-slate-800"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {groupedByDate.map(([dateKey, dayTasks]) => (
                <div key={dateKey} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <p className="font-mono text-xs font-bold tabular-nums text-[#635BDB]">
                    {dateKey === todayIso ? `${dateKey} (Today)` : dateKey}
                  </p>
                  <ul className="mt-2 space-y-2">
                    {dayTasks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => toggleTask(t)}
                          className={`text-left truncate ${t.completed ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}
                        >
                          {t.completed ? '✓ ' : '○ '}
                          {t.title}
                        </button>
                        <span className="font-mono tabular-nums text-slate-500 shrink-0">{t.durationMinutes}m</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Add Task Form */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            Add Study or Revision Task
          </h2>
          <form onSubmit={addTask} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Topic Title
              </label>
              <input
                id="task-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., PostgreSQL Foreign Keys & Joins"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label htmlFor="task-obj" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Learning Objective
              </label>
              <input
                id="task-obj"
                type="text"
                required
                value={objective}
                onChange={(e) => setObjective(e.target.value)}
                placeholder="e.g., Write 5 INNER JOIN and LEFT JOIN queries"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-date" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Date
                </label>
                <input
                  id="task-date"
                  type="date"
                  required
                  value={taskDate}
                  onChange={(e) => setTaskDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label htmlFor="task-mins" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Duration (min)
                </label>
                <input
                  id="task-mins"
                  type="number"
                  min={10}
                  max={240}
                  required
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="task-type" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Session Type
              </label>
              <select
                id="task-type"
                value={taskType}
                onChange={(e) => setTaskType(e.target.value as 'study' | 'revision' | 'project')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="study">Study Session</option>
                <option value="revision">Revision & Recall</option>
                <option value="project">Project Deadline / Milestone</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-ex" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Practical Exercise Note (Optional)
              </label>
              <input
                id="task-ex"
                type="text"
                value={exerciseNote}
                onChange={(e) => setExerciseNote(e.target.value)}
                placeholder="e.g., Practice on local Postgres database"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#635BDB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#5249C9]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Task</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
