import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface AdminOverviewData {
  users: {
    id: number;
    email: string;
    fullName: string;
    role: string;
    experienceLevel: string;
    preferredLanguage: string;
    selectedCareerSlug: string;
    createdAt: string;
  }[];
  subscriptions: { userId: number; plan: string; status: string }[];
  aiUsage: { id: number; userId: number; usageDate: string; messageCount: number }[];
  reports: { id: number; targetType: string; targetId: number; reason: string; status: string; createdAt: string }[];
  auditLogs: { id: number; actorEmail: string; action: string; targetEntity: string; targetId: string; createdAt: string }[];
  plans: { id: number; planKey: string; name: string; monthlyPriceUsd: number; dailyAiLimit: number }[];
}

export const AdminPage: React.FC = () => {
  const { profile, catalog, refreshCatalog, notify } = useApp();
  const [tab, setTab] = useState<'overview' | 'users' | 'resources' | 'opportunities' | 'translations' | 'reports' | 'logs'>('overview');
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Resource creation form
  const [resTitle, setResTitle] = useState('');
  const [resProvider, setResProvider] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resCat, setResCat] = useState('Web Development');
  const [resTopic, setResTopic] = useState('');

  // Opportunity creation form
  const [oppTitle, setOppTitle] = useState('');
  const [oppOrg, setOppOrg] = useState('');
  const [oppUrl, setOppUrl] = useState('');
  const [oppCat, setOppCat] = useState('Remote Positions');
  const [oppDesc, setOppDesc] = useState('');
  const [oppDeadline, setOppDeadline] = useState('2027-03-31');

  // Translation override form
  const [trLocale, setTrLocale] = useState<'en' | 'om' | 'am'>('om');
  const [trKey, setTrKey] = useState('hero.title');
  const [trVal, setTrVal] = useState('');

  const loadAdmin = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/admin/overview');
      const payload = await res.json();
      if (!res.ok) throw new Error(payload.error || 'Admin access denied.');
      setData(payload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin console.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmin();
  }, [loadAdmin]);

  if (!profile || profile.role === 'learner') {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-100">
        Administrator authorization is required to access this workspace.
      </div>
    );
  }

  const updateUserRole = async (userId: number, role: string) => {
    try {
      const res = await authFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      if (!res.ok) throw new Error('Role update failed.');
      await loadAdmin();
      notify('User role updated and logged.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error updating role.', 'error');
    }
  };

  const updateUserSub = async (userId: number, plan: 'free' | 'premium') => {
    try {
      const res = await authFetch(`/api/admin/users/${userId}/subscription`, {
        method: 'PATCH',
        body: JSON.stringify({ plan }),
      });
      if (!res.ok) throw new Error('Subscription update failed.');
      await loadAdmin();
      notify(`User plan set to ${plan}.`, 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Error updating subscription.', 'error');
    }
  };

  const verifyResource = async (id: number, verificationStatus: 'verified' | 'pending' | 'flagged') => {
    const res = await authFetch(`/api/admin/resources/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verificationStatus }),
    });
    if (res.ok) {
      await refreshCatalog();
      await loadAdmin();
      notify('Resource verification updated.', 'success');
    }
  };

  const addResource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/resources', {
        method: 'POST',
        body: JSON.stringify({
          title: resTitle,
          provider: resProvider,
          externalUrl: resUrl,
          category: resCat,
          topic: resTopic,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add resource');
      setResTitle('');
      setResProvider('');
      setResUrl('');
      setResTopic('');
      await refreshCatalog();
      await loadAdmin();
      notify('Verified resource added.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create resource.', 'error');
    }
  };

  const addOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/opportunities', {
        method: 'POST',
        body: JSON.stringify({
          title: oppTitle,
          organization: oppOrg,
          applicationUrl: oppUrl,
          category: oppCat,
          description: oppDesc,
          deadlineDate: oppDeadline,
          source: oppOrg,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add opportunity');
      setOppTitle('');
      setOppOrg('');
      setOppUrl('');
      setOppDesc('');
      await refreshCatalog();
      await loadAdmin();
      notify('Opportunity published.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to create opportunity.', 'error');
    }
  };

  const saveTranslation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await authFetch('/api/admin/translations', {
        method: 'POST',
        body: JSON.stringify({ locale: trLocale, key: trKey, value: trVal }),
      });
      if (!res.ok) throw new Error('Translation save failed.');
      setTrVal('');
      await refreshCatalog();
      await loadAdmin();
      notify('Translation override saved.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  const moderateReport = async (id: number, status: 'resolved' | 'dismissed', hideTarget: boolean) => {
    const res = await authFetch(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, hideTarget }),
    });
    if (res.ok) {
      await loadAdmin();
      notify('Moderation action logged.', 'success');
    }
  };

  const subByUser = new Map((data?.subscriptions ?? []).map((s) => [s.userId, s]));

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          DevPath AI Administration Console
        </h1>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Signed in as {profile.email} · Role: <strong className="uppercase">{profile.role.replace('_', ' ')}</strong>
        </p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {(['overview', 'users', 'resources', 'opportunities', 'translations', 'reports', 'logs'] as const).map((tKey) => (
            <button
              key={tKey}
              type="button"
              onClick={() => setTab(tKey)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                tab === tKey
                  ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                  : 'border border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              {tKey}
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="text-sm text-slate-500">Loading admin metrics...</p>}
      {errorMsg && <p className="text-sm text-red-600">{errorMsg}</p>}

      {data && tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
            <p className="text-xs text-slate-500">Registered Users</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{data.users.length}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
            <p className="text-xs text-slate-500">Verified Resources</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">{catalog?.resources.length ?? 0}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
            <p className="text-xs text-slate-500">Open Moderation Reports</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {data.reports.filter((r) => r.status === 'open').length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
            <p className="text-xs text-slate-500">Recent AI Usage Records</p>
            <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
              {data.aiUsage.reduce((sum, u) => sum + u.messageCount, 0)}
            </p>
          </div>
        </div>
      )}

      {data && tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#11192E]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-4">User</th>
                <th className="py-2 pr-4">Level / Lang</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2">Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.users.map((u) => {
                const sub = subByUser.get(u.id);
                return (
                  <tr key={u.id}>
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#10172A] dark:text-white">{u.fullName}</p>
                      <p className="text-slate-500">{u.email}</p>
                    </td>
                    <td className="py-3 pr-4">{u.experienceLevel} · {u.preferredLanguage}</td>
                    <td className="py-3 pr-4">
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value)}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        {['learner', 'super_admin', 'content_manager', 'resource_reviewer', 'opportunity_reviewer', 'translator', 'moderator'].map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3">
                      <select
                        value={sub?.plan ?? 'free'}
                        onChange={(e) => updateUserSub(u.id, e.target.value as 'free' | 'premium')}
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                      >
                        <option value="free">free</option>
                        <option value="premium">premium</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'resources' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#11192E]">
            <h2 className="font-display text-base font-bold">Resource Verification Queue</h2>
            <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800 max-h-96 overflow-y-auto">
              {(catalog?.resources ?? []).map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.title}</p>
                    <p className="text-slate-500">{r.provider} · {r.verificationStatus} ({r.lastCheckedAt})</p>
                  </div>
                  <select
                    value={r.verificationStatus}
                    onChange={(e) => verifyResource(r.id, e.target.value as 'verified' | 'pending' | 'flagged')}
                    className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="verified">verified</option>
                    <option value="pending">pending</option>
                    <option value="flagged">flagged</option>
                  </select>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={addResource} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 lg:col-span-5 dark:border-slate-800 dark:bg-[#11192E]">
            <h2 className="font-display text-base font-bold">Add Verified Resource</h2>
            <input type="text" required placeholder="Resource Title" value={resTitle} onChange={(e) => setResTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <input type="text" required placeholder="Provider (e.g., MDN Web Docs)" value={resProvider} onChange={(e) => setResProvider(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <input type="url" required placeholder="https://..." value={resUrl} onChange={(e) => setResUrl(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <input type="text" required placeholder="Category" value={resCat} onChange={(e) => setResCat(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <input type="text" required placeholder="Topic summary" value={resTopic} onChange={(e) => setResTopic(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <button type="submit" className="w-full rounded-lg bg-[#635BDB] py-2 text-xs font-semibold text-white">Add Resource</button>
          </form>
        </div>
      )}

      {tab === 'opportunities' && (
        <form onSubmit={addOpportunity} className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold">Publish Verified Opportunity</h2>
          <input type="text" required placeholder="Position or Portal Title" value={oppTitle} onChange={(e) => setOppTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <input type="text" required placeholder="Organization" value={oppOrg} onChange={(e) => setOppOrg(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <input type="url" required placeholder="Official Application URL (https://...)" value={oppUrl} onChange={(e) => setOppUrl(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <div className="grid grid-cols-2 gap-3">
            <input type="text" required placeholder="Category" value={oppCat} onChange={(e) => setOppCat(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
            <input type="date" required value={oppDeadline} onChange={(e) => setOppDeadline(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          </div>
          <textarea required rows={3} placeholder="Role description & prerequisites..." value={oppDesc} onChange={(e) => setOppDesc(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <button type="submit" className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white">Publish Opportunity</button>
        </form>
      )}

      {tab === 'translations' && (
        <form onSubmit={saveTranslation} className="max-w-xl rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold">Dynamic Locale Override Manager</h2>
          <select value={trLocale} onChange={(e) => setTrLocale(e.target.value as 'en' | 'om' | 'am')} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900">
            <option value="en">English (en)</option>
            <option value="om">Afaan Oromo (om)</option>
            <option value="am">Amharic (am)</option>
          </select>
          <input type="text" required placeholder="Translation Key (e.g., hero.title)" value={trKey} onChange={(e) => setTrKey(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <textarea required rows={3} placeholder="Localized text value..." value={trVal} onChange={(e) => setTrVal(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900" />
          <button type="submit" className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white">Save Override</button>
        </form>
      )}

      {data && tab === 'reports' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold">Moderation Queue</h2>
          {data.reports.length === 0 ? (
            <p className="text-xs text-slate-500">No moderation reports submitted.</p>
          ) : (
            data.reports.map((rep) => (
              <div key={rep.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 text-xs dark:border-slate-800">
                <div>
                  <p className="font-semibold">{rep.targetType} #{rep.targetId} · {rep.status}</p>
                  <p className="text-slate-500">{rep.reason}</p>
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => moderateReport(rep.id, 'resolved', true)} className="rounded bg-red-600 px-2.5 py-1 text-white">Resolve & Hide</button>
                  <button type="button" onClick={() => moderateReport(rep.id, 'dismissed', false)} className="rounded border border-slate-300 px-2.5 py-1 dark:border-slate-700">Dismiss</button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {data && tab === 'logs' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-2 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold">Administrative Audit Logs</h2>
          {data.auditLogs.length === 0 ? (
            <p className="text-xs text-slate-500">No audit entries logged yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {data.auditLogs.map((log) => (
                <div key={log.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="font-mono">{log.action} → {log.targetEntity} ({log.targetId})</span>
                  <span className="text-slate-500">{log.actorEmail}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
