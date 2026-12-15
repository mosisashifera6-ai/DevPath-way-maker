import React, { useCallback, useEffect, useState } from 'react';
import { Copy, Plus, Send } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface Conversation {
  id: number;
  title: string;
  careerSlug: string;
  topicContext: string;
  locale: string;
  updatedAt: string;
}

interface Message {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

const SUGGESTED_QUESTIONS = [
  'Explain how REST API authentication works step by step.',
  'Walk me through a PostgreSQL foreign key vs index example.',
  'Give me 3 interview questions for my current career track and evaluate my reasoning.',
  'Review my project architecture and suggest what tests I should write first.',
];

export const MentorPage: React.FC = () => {
  const { profile, aiQuota, subscription, locale, t, firebaseUser, notify, refreshMe } = useApp();
  const initialTopic = new URLSearchParams(window.location.search).get('topic') ?? '';

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<number, Message[]>>({});
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [input, setInput] = useState(
    initialTopic ? `Please teach me "${initialTopic}" clearly at my ${profile?.experienceLevel ?? 'beginner'} level and suggest a small practice exercise.` : '',
  );
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadConversations = useCallback(async () => {
    if (!firebaseUser) return;
    const res = await authFetch('/api/mentor/conversations');
    if (res.ok) {
      const data = await res.json();
      setConversations(data.conversations ?? []);
      setMessagesByConv(data.messagesByConv ?? {});
      if (!activeConvId && data.conversations?.length) {
        setActiveConvId(data.conversations[0].id);
      }
    }
  }, [firebaseUser, activeConvId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const startNewConversation = async () => {
    setActiveConvId(null);
    setErrorMsg(null);
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      const res = await authFetch('/api/mentor/chat', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId ?? undefined,
          message: text,
          topicContext: initialTopic,
          locale,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI Mentor failed to respond.');
      }
      setInput('');
      setActiveConvId(data.conversationId);
      setMessagesByConv((prev) => ({
        ...prev,
        [data.conversationId]: [
          ...(prev[data.conversationId] ?? []),
          data.userMessage,
          data.assistantMessage,
        ],
      }));
      await refreshMe();
      await loadConversations();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Mentor.');
    } finally {
      setSending(false);
    }
  };

  const copyText = async (text: string) => {
    await navigator.clipboard.writeText(text);
    notify('Response copied to clipboard.', 'success');
  };

  const activeMessages = activeConvId ? (messagesByConv[activeConvId] ?? []) : [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left History Sidebar */}
      <aside className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4 dark:border-slate-800 dark:bg-[#11192E]">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
          <img
            src="/src/assets/images/avatar_mentor_portrait_1797318503626.jpg"
            alt="DevPath AI Mentor portrait"
            referrerPolicy="no-referrer"
            className="h-11 w-11 rounded-full object-cover border border-slate-200 dark:border-slate-700"
          />
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold text-[#10172A] dark:text-white">
              AI Learning Mentor
            </h1>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Mode: {profile?.experienceLevel ?? 'beginner'} · {locale.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
          <span>Daily Usage ({subscription.plan})</span>
          <span className="font-mono tabular-nums font-semibold">
            {aiQuota.usedToday}/{aiQuota.dailyLimit}
          </span>
        </div>
        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className="h-full bg-[#635BDB]"
            style={{ width: `${Math.min(100, Math.round((aiQuota.usedToday / Math.max(1, aiQuota.dailyLimit)) * 100))}%` }}
          />
        </div>

        <button
          type="button"
          onClick={startNewConversation}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-[#10172A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1E293B] dark:bg-[#635BDB]"
        >
          <Plus className="h-4 w-4" />
          <span>New Conversation</span>
        </button>

        <div className="mt-4 space-y-1 max-h-96 overflow-y-auto">
          {conversations.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">No saved conversations yet.</p>
          ) : (
            conversations.map((conv) => (
              <button
                key={conv.id}
                type="button"
                onClick={() => setActiveConvId(conv.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-[#635BDB]/10 font-semibold text-[#635BDB] dark:text-[#A5A0FF]'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="truncate">{conv.title}</p>
              </button>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Canvas */}
      <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 min-h-[600px] dark:border-slate-800 dark:bg-[#11192E]">
        <div className="space-y-4 overflow-y-auto pr-1 max-h-[460px]">
          {activeMessages.length === 0 ? (
            <div className="space-y-5 py-6">
              <div>
                <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
                  Guided Concept Explanations & Code Review
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Adapted to your career ({profile?.selectedCareerSlug || 'exploring'}) and {profile?.experienceLevel ?? 'beginner'} level. Ask for concept analogies, debugging help, exercises, or architecture trade-offs.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendMessage(q)}
                    className="rounded-lg border border-slate-200 p-3 text-left text-xs text-slate-700 hover:border-[#635BDB] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeMessages.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-xl border p-4 ${
                  msg.role === 'user'
                    ? 'ml-8 border-[#635BDB]/30 bg-[#635BDB]/5 dark:bg-[#635BDB]/10'
                    : 'mr-4 border-slate-200 bg-[#F7F8FC] dark:border-slate-800 dark:bg-[#0B1120]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    {msg.role === 'user' ? 'You' : 'DevPath AI Mentor'}
                  </span>
                  {msg.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => copyText(msg.content)}
                      aria-label="Copy mentor response"
                      className="inline-flex items-center gap-1 hover:text-[#635BDB]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy</span>
                    </button>
                  )}
                </div>
                <div className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                  {msg.content}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="rounded-xl border border-slate-200 bg-[#F7F8FC] p-4 text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0B1120]">
              Thinking through your question...
            </div>
          )}
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4 space-y-2 dark:border-slate-800">
          {errorMsg && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="flex items-end gap-2"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask a programming concept, paste an error message, or request practice questions..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#635BDB] px-4 text-sm font-semibold text-white hover:bg-[#5249C9] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              <span>Send</span>
            </button>
          </form>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t('common.aiDisclaimer')}
          </p>
        </div>
      </section>
    </div>
  );
};
