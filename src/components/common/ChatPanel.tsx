import { useEffect, useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { DirectMessage, Profile } from '../../types/database';

export function ChatPanel({
  contacts,
  contextType = 'admin_direct',
  title = 'Direct Messages',
}: {
  contacts: Pick<Profile, 'id' | 'full_name' | 'role'>[];
  contextType?: 'admin_direct' | 'consultation' | 'appointment' | 'emergency';
  title?: string;
}) {
  const { user, profile } = useAuth();
  const { pushToast } = useToast();
  const [selectedId, setSelectedId] = useState<string>(contacts[0]?.id ?? '');
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!selectedId && contacts.length > 0) {
      setSelectedId(contacts[0].id);
    }
  }, [contacts, selectedId]);

  useEffect(() => {
    if (!user?.id) return;

    const load = async () => {
      const { data } = await supabase
        .from('messages')
        .select('*')
        .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
        .order('created_at', { ascending: true })
        .limit(100);
      if (data) setMessages(data as DirectMessage[]);
    };
    load();

    const channel = supabase
      .channel(`messages-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const msg = payload.new as DirectMessage;
          if (msg.sender_id === user.id || msg.recipient_id === user.id) {
            setMessages((prev) =>
              prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const activeThread = messages.filter(
    (m) =>
      (m.sender_id === user?.id && m.recipient_id === selectedId) ||
      (m.recipient_id === user?.id && m.sender_id === selectedId)
  );

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || !selectedId || !body.trim()) return;
    setSending(true);
    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          sender_id: user.id,
          recipient_id: selectedId,
          context_type: contextType,
          body: body.trim(),
        })
        .select('*')
        .single();
      if (error) throw error;
      if (data) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.id) ? prev : [...prev, data as DirectMessage]
        );
      }

      if (profile?.role === 'admin') {
        await supabase.from('notifications').insert({
          recipient_id: selectedId,
          sender_id: user.id,
          type: 'admin_message',
          title: 'Message from MedPulse Admin',
          message: body.trim().slice(0, 140),
          priority: 'normal',
          related_entity_type: 'message',
        });
      }

      setBody('');
    } catch (err) {
      pushToast({
        title: 'Could not send message',
        message: err instanceof Error ? err.message : 'Unexpected error',
        variant: 'error',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden grid md:grid-cols-3 min-h-[420px]">
      <div className="border-b md:border-b-0 md:border-r border-slate-200 bg-slate-50/70 p-4">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 mb-3">
          <MessageSquare className="h-4 w-4 text-sky-600" />
          {title}
        </h3>
        {contacts.length === 0 ? (
          <p className="text-xs text-slate-500">No contacts available yet.</p>
        ) : (
          <div className="space-y-1.5 max-h-80 overflow-y-auto">
            {contacts.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left rounded-xl px-3 py-2.5 text-xs transition cursor-pointer ${
                  selectedId === c.id
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-sky-200'
                }`}
              >
                <p className="font-bold truncate">{c.full_name}</p>
                <p
                  className={`text-[10px] uppercase tracking-wider mt-0.5 ${
                    selectedId === c.id ? 'text-sky-100' : 'text-slate-400'
                  }`}
                >
                  {c.role}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="md:col-span-2 flex flex-col justify-between">
        <div className="p-4 space-y-3 max-h-80 overflow-y-auto flex-1">
          {!selectedId ? (
            <p className="text-sm text-slate-400 text-center py-12">Select a conversation</p>
          ) : activeThread.length === 0 ? (
            <p className="text-sm text-slate-400 text-center py-12">
              No messages yet. Start a conversation below.
            </p>
          ) : (
            activeThread.map((m) => {
              const mine = m.sender_id === user?.id;
              return (
                <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                      mine
                        ? 'bg-sky-600 text-white rounded-br-sm'
                        : 'bg-slate-100 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    <p>{m.body}</p>
                    <p
                      className={`mt-1 text-[10px] ${
                        mine ? 'text-sky-100' : 'text-slate-400'
                      }`}
                    >
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <form onSubmit={sendMessage} className="border-t border-slate-100 p-3 flex gap-2">
          <input
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write a secure message..."
            disabled={!selectedId}
            className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!selectedId || sending || !body.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-50 transition cursor-pointer"
          >
            <Send className="h-4 w-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
