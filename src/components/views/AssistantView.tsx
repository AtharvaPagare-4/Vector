import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, CheckCircle2, Compass, Wrench } from 'lucide-react';
import { lifeosApi } from '../../lib/api';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import type { ChatTurnMessage } from '../../types/lifeos';

const SUGGESTIONS = [
  'I have 3 hours free tonight. What should I work on?',
  'What should I prioritize today?',
  'How productive was I this week?',
  'Create a task to review system design notes tomorrow at 8 PM',
];

export function AssistantView() {
  const { refreshWorkspace, pendingAiPrompt, setPendingAiPrompt } = useWorkspace();
  const { showToast } = useToast();

  const [messages, setMessages] = useState<ChatTurnMessage[]>([
    {
      role: 'assistant',
      content:
        'Connected to your tasks, projects, goals, and calendar. Ask me to prioritize your day, plan a focus block, review your weekly velocity, or create and update tasks directly.',
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<ChatTurnMessage[]>(messages);
  const sendingRef = useRef(false);
  const lastDispatchedPromptRef = useRef<string | null>(null);

  messagesRef.current = messages;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || sendingRef.current) return;

      sendingRef.current = true;
      setSending(true);

      const nextMessages: ChatTurnMessage[] = [
        ...messagesRef.current.slice(0, 1),
        ...messagesRef.current.slice(1).slice(-98),
        { role: 'user', content: trimmed },
      ];
      setMessages(nextMessages);
      setInput('');

      try {
        const apiMessages = nextMessages
          .filter((_, idx) => idx > 0)
          .slice(-30)
          .map((m) => ({ role: m.role, content: m.content }));

        const res = await lifeosApi.chatAi(apiMessages);

        setMessages((prev) => [
          ...prev.slice(0, 1),
          ...prev.slice(1).slice(-98),
          {
            role: 'assistant',
            content: res.reply,
            executedActions: res.executedActions,
          },
        ]);

        if (res.didMutate) {
          await refreshWorkspace(true);
          showToast('Workspace updated', 'success');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI request failed';
        setMessages((prev) => [
          ...prev.slice(0, 1),
          ...prev.slice(1).slice(-98),
          {
            role: 'assistant',
            content: `Unable to complete request: ${msg}`,
          },
        ]);
        showToast(msg, 'error');
      } finally {
        sendingRef.current = false;
        setSending(false);
      }
    },
    [refreshWorkspace, showToast]
  );

  useEffect(() => {
    if (!pendingAiPrompt) {
      lastDispatchedPromptRef.current = null;
      return;
    }
    if (lastDispatchedPromptRef.current === pendingAiPrompt || sendingRef.current) {
      return;
    }
    const promptToSend = pendingAiPrompt;
    lastDispatchedPromptRef.current = promptToSend;
    setPendingAiPrompt(null);
    void sendMessage(promptToSend);
  }, [pendingAiPrompt, setPendingAiPrompt, sendMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="animate-view-in max-w-[860px] mx-auto px-5 sm:px-10 py-6 sm:py-8 h-[calc(100vh-7rem)] md:h-screen flex flex-col">
      <header className="pb-5 border-b border-zinc-200/70 dark:border-white/[0.06] shrink-0">
        <h1 className="text-[22px] sm:text-2xl font-semibold tracking-[-0.025em] text-zinc-900 dark:text-[#ECEEF2]">
          AI Assistant
        </h1>
        <p className="mt-1 text-[13px] text-zinc-500 dark:text-[#8B92A0]">
          Live read and write access to your tasks, projects, goals, and calendar.
        </p>
      </header>

      {/* Conversation feed */}
      <div className="flex-1 overflow-y-auto py-6 space-y-5 pr-1">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex ${
              msg.role === 'user' ? 'justify-end' : 'justify-start'
            }`}
          >
            {msg.role === 'user' ? (
              <div className="max-w-[80%] rounded-xl px-4 py-2.5 text-[14px] leading-relaxed bg-blue-600 text-white shadow-[0_1px_2px_rgba(0,0,0,0.2)]">
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            ) : (
              <div className="max-w-[88%] rounded-xl px-4 py-3.5 text-[14px] leading-relaxed bg-white/85 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] text-zinc-800 dark:text-[#ECEEF2]">
                <div className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.06em] text-blue-600 dark:text-blue-400 mb-1.5">
                  <Compass className="w-3 h-3" />
                  <span>LifeOS</span>
                </div>

                <div className="whitespace-pre-wrap text-zinc-700 dark:text-zinc-200">
                  {msg.content}
                </div>

                {msg.executedActions && msg.executedActions.length > 0 && (
                  <div className="mt-3 pt-2.5 border-t border-zinc-200/70 dark:border-white/[0.06] space-y-1.5">
                    {msg.executedActions.map((act, aIdx) => (
                      <div
                        key={aIdx}
                        className="flex items-center gap-2 text-xs font-mono text-zinc-500 dark:text-[#8B92A0]"
                      >
                        {act.mutated ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Wrench className="w-3 h-3 text-zinc-400 dark:text-zinc-500 shrink-0" />
                        )}
                        <span>{act.summary}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-xl px-4 py-3 bg-white/85 dark:bg-[#12151C] border border-zinc-200/60 dark:border-white/[0.05] text-[13px] text-zinc-500 dark:text-[#8B92A0]">
              Checking your workspace...
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Starter prompts */}
      {messages.length <= 2 && !sending && (
        <div className="pb-3 flex flex-wrap gap-1.5 shrink-0">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void sendMessage(s)}
              className="px-3 py-1.5 rounded-lg text-xs bg-zinc-100/80 dark:bg-white/[0.04] hover:bg-zinc-200/70 dark:hover:bg-white/[0.08] border border-zinc-200/60 dark:border-white/[0.05] text-zinc-600 dark:text-zinc-300 transition-colors cursor-pointer text-left"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="pt-2 shrink-0"
      >
        <div className="flex items-center gap-2 p-1.5 pl-4 rounded-xl bg-white dark:bg-[#12151C] border border-zinc-200/80 dark:border-white/[0.08] focus-within:border-blue-500/50 focus-within:ring-2 focus-within:ring-blue-500/20 transition-all">
          <input
            type="text"
            value={input}
            maxLength={4000}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about priorities, plan your evening, or create and update tasks..."
            className="flex-1 h-9 bg-transparent text-[14px] text-zinc-900 dark:text-[#ECEEF2] placeholder:text-zinc-400 dark:placeholder:text-[#5F6675] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            aria-label="Send message"
            className="h-8 px-3 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-35 disabled:pointer-events-none text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>Send</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </form>
    </div>
  );
}
