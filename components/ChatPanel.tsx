'use client';
import { useEffect, useRef, useState } from 'react';
import { MessageSquare, SendHorizontal } from 'lucide-react';
import type { ChatMessage } from '@/lib/collab/room-connection';
import { colorFor } from '@/lib/format';
import { EmptyState } from './ui';

interface Props {
  messages: ChatMessage[];
  selfId: string;
  onSend: (text: string) => Promise<void>;
  error?: string | null;
}

export function ChatPanel({ messages, selfId, onSend, error }: Props) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const send = async () => {
    const t = text.trim();
    if (!t || sending) return;
    setSending(true);
    setText('');
    try {
      await onSend(t.slice(0, 2000));
    } catch {
      setText(t);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-ink-900">
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
        {messages.length === 0 ? (
          <EmptyState icon={<MessageSquare className="h-6 w-6" />} title="No messages yet">
            Say hi and agree on who drives first.
          </EmptyState>
        ) : (
          messages.map((m, i) => {
            const mine = m.user_id === selfId;
            const showName = i === 0 || messages[i - 1].user_id !== m.user_id;
            return (
              <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                {showName && (
                  <span className="mb-1 text-[11px] font-medium" style={{ color: colorFor(m.user_id) }}>
                    {mine ? 'You' : m.name}
                  </span>
                )}
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${
                    mine ? 'rounded-br-md bg-brand-500 text-white' : 'rounded-bl-md bg-ink-800 text-slate-100'
                  }`}
                  title={new Date(m.created_at).toLocaleTimeString()}
                >
                  {m.content}
                </div>
              </div>
            );
          })
        )}
      </div>
      {error && <div className="px-3 pb-1 text-xs text-red-300">{error}</div>}
      <form
        className="flex shrink-0 items-end gap-2 border-t border-ink-700 p-2"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          rows={1}
          className="input max-h-28 min-h-[38px] resize-none"
          placeholder="Message your partner…"
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button className="btn-primary h-[38px] px-3" disabled={!text.trim() || sending} aria-label="Send">
          <SendHorizontal className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
