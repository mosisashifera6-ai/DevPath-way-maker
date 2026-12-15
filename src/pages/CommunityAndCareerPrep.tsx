import React, { useCallback, useEffect, useState } from 'react';
import { Flag, MessageSquare, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface CommunityReply {
  id: number;
  postId: number;
  body: string;
  authorName: string;
  createdAt: string;
}

interface CommunityPost {
  id: number;
  category: string;
  title: string;
  body: string;
  tags: string[];
  authorName: string;
  authorCareer: string;
  authorLevel: string;
  createdAt: string;
  replies: CommunityReply[];
}

export const CommunityPage: React.FC = () => {
  const { firebaseUser, notify } = useApp();
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState('study_group');
  const [replyText, setReplyText] = useState<Record<number, string>>({});

  const loadPosts = useCallback(async () => {
    const res = await fetch('/api/community');
    if (res.ok) {
      const data = await res.json();
      setPosts(data.posts ?? []);
    }
  }, []);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    try {
      const res = await authFetch('/api/community/posts', {
        method: 'POST',
        body: JSON.stringify({ category, title, body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not publish post.');
      setTitle('');
      setBody('');
      await loadPosts();
      notify('Community post published.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Post failed.', 'error');
    }
  };

  const addReply = async (postId: number) => {
    const text = (replyText[postId] ?? '').trim();
    if (!text) return;
    try {
      const res = await authFetch(`/api/community/posts/${postId}/replies`, {
        method: 'POST',
        body: JSON.stringify({ body: text }),
      });
      if (!res.ok) throw new Error('Failed to post reply.');
      setReplyText((prev) => ({ ...prev, [postId]: '' }));
      await loadPosts();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Reply failed.', 'error');
    }
  };

  const reportPost = async (postId: number) => {
    try {
      const res = await authFetch('/api/community/report', {
        method: 'POST',
        body: JSON.stringify({
          targetType: 'community_post',
          targetId: postId,
          reason: 'Flagged by community member for moderator review',
        }),
      });
      if (!res.ok) throw new Error('Could not submit report.');
      notify('Report sent to moderators.', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Report failed.', 'error');
    }
  };

  const filtered = posts.filter((p) => categoryFilter === 'all' || p.category === categoryFilter);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
          Developer Community & Study Groups
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Connect around study groups, open-source projects, challenges, and mentorship. Contact emails are never publicly exposed.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            {['all', 'study_group', 'project_collab', 'mentorship', 'discussion', 'challenge', 'hackathon', 'open_source'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium capitalize ${
                  categoryFilter === cat
                    ? 'border-[#635BDB] bg-[#635BDB] text-white'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-[#11192E]">
              No discussions in this category yet. Start the first thread on the right.
            </div>
          ) : (
            filtered.map((post) => (
              <article key={post.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-3 dark:border-slate-800 dark:bg-[#11192E]">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {post.authorName} · {post.authorLevel} · {post.category.replace('_', ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => reportPost(post.id)}
                    aria-label="Report post"
                    className="inline-flex items-center gap-1 hover:text-red-600"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Report</span>
                  </button>
                </div>

                <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">{post.title}</h2>
                <p className="text-sm text-slate-600 whitespace-pre-wrap dark:text-slate-300">{post.body}</p>

                <div className="border-t border-slate-100 pt-3 space-y-2 dark:border-slate-800">
                  {post.replies.map((r) => (
                    <div key={r.id} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">{r.authorName}: </span>
                      <span className="text-slate-600 dark:text-slate-300">{r.body}</span>
                    </div>
                  ))}
                  <div className="flex gap-2 pt-1">
                    <input
                      type="text"
                      value={replyText[post.id] ?? ''}
                      onChange={(e) => setReplyText((prev) => ({ ...prev, [post.id]: e.target.value }))}
                      placeholder="Write a helpful reply..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => addReply(post.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#10172A] px-3 py-1.5 text-xs font-medium text-white dark:bg-[#635BDB]"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Reply</span>
                    </button>
                  </div>
                </div>
              </article>
            ))
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 h-fit lg:col-span-4 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">Start a Discussion</h2>
          <form onSubmit={createPost} className="mt-4 space-y-3">
            <div>
              <label htmlFor="comm-cat" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Channel
              </label>
              <select
                id="comm-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                <option value="study_group">Study Group</option>
                <option value="project_collab">Project Collaboration</option>
                <option value="mentorship">Mentorship</option>
                <option value="discussion">Technical Discussion</option>
                <option value="challenge">Learning Challenge</option>
                <option value="hackathon">Hackathon Team</option>
                <option value="open_source">Open Source</option>
              </select>
            </div>
            <div>
              <label htmlFor="comm-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Title
              </label>
              <input
                id="comm-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Looking for 2 peers for TypeScript study group"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label htmlFor="comm-body" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Details
              </label>
              <textarea
                id="comm-body"
                rows={4}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share your goal, timezone, and preferred stack..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#635BDB] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5249C9]"
            >
              <Plus className="h-4 w-4" />
              <span>Publish Post</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};

const PREP_ITEMS = [
  { key: 'cv_structured', title: 'One-Page Technical CV', guide: 'Lead with measurable projects, technical stack, and clear outcomes rather than generic buzzwords.' },
  { key: 'portfolio_live', title: 'Deployed Portfolio & GitHub READMEs', guide: 'Ensure at least 2 projects include architecture notes, setup commands, and live links.' },
  { key: 'linkedin_aligned', title: 'LinkedIn Profile & Headline Alignment', guide: 'Match your headline and summary to your target role, skills, and completed projects.' },
  { key: 'interview_stories', title: 'STAR Technical Problem-Solving Stories', guide: 'Prepare 3 concrete debugging or system trade-off examples to explain clearly in interviews.' },
  { key: 'freelance_scope', title: 'Freelancing Scope & Proposal Template', guide: 'Practice writing clear deliverables, timelines, and communication expectations before bidding.' },
];

export const CareerPrepPage: React.FC = () => {
  const { firebaseUser, navigate, notify } = useApp();
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch('/api/career-prep')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.items) return;
        const map: Record<string, boolean> = {};
        for (const it of data.items) map[it.itemKey] = Boolean(it.completed);
        setCheckedMap(map);
      })
      .catch(() => undefined);
  }, [firebaseUser]);

  const toggleItem = async (itemKey: string) => {
    const next = !checkedMap[itemKey];
    setCheckedMap((prev) => ({ ...prev, [itemKey]: next }));
    try {
      const res = await authFetch('/api/career-prep', {
        method: 'POST',
        body: JSON.stringify({ itemKey, completed: next }),
      });
      if (!res.ok) throw new Error('Failed to save item.');
      notify('Career readiness checklist updated.', 'success');
    } catch {
      notify('Could not save checklist update.', 'error');
    }
  };

  const completedCount = PREP_ITEMS.filter((i) => checkedMap[i.key]).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-[#11192E]">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">
            Career Preparation & Interview Readiness
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Evidence-based checklist across CV, portfolio, LinkedIn, interview communication, and freelancing (<span className="font-mono tabular-nums">{completedCount}/{PREP_ITEMS.length}</span> complete).
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate('/vault')}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Open Credential Vault
          </button>
          <button
            type="button"
            onClick={() => navigate('/certifications')}
            className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Certifications Guide
          </button>
          <button
            type="button"
            onClick={() => navigate('/mentor?topic=Technical%20Interview%20Practice')}
            className="rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#5249C9]"
          >
            Practice Interview with AI Mentor
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#11192E]">
        {PREP_ITEMS.map((item) => (
          <label key={item.key} className="flex items-start gap-4 p-5 cursor-pointer hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
            <input
              type="checkbox"
              checked={Boolean(checkedMap[item.key])}
              onChange={() => toggleItem(item.key)}
              className="mt-1 h-4 w-4 accent-[#16A36A]"
            />
            <div>
              <p className="text-sm font-semibold text-[#10172A] dark:text-white">{item.title}</p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{item.guide}</p>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
};
