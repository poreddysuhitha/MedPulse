import { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, ShieldAlert, Trash2 } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { NotificationItem } from '../../types/database';

export function NotificationBell({
  onNotificationClick,
}: {
  onNotificationClick?: (item: NotificationItem) => void;
}) {
  const { user } = useAuth();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;

    const load = async () => {
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', user.id)
        .eq('is_dismissed', false)
        .order('created_at', { ascending: false })
        .limit(25);
      if (data) setItems(data as NotificationItem[]);
    };
    load();

    const channel = supabase
      .channel(`notifications-bell-${user.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationItem;
          setItems((prev) => [incoming, ...prev].slice(0, 25));
          pushToast({
            title: incoming.title,
            message: incoming.message,
            variant:
              incoming.priority === 'critical'
                ? 'emergency'
                : incoming.type === 'request_closed_by_other'
                ? 'warning'
                : 'info',
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${user.id}`,
        },
        (payload) => {
          const updated = payload.new as NotificationItem;
          setItems((prev) =>
            updated.is_dismissed
              ? prev.filter((n) => n.id !== updated.id)
              : prev.map((n) => (n.id === updated.id ? updated : n))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [pushToast, user?.id]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const unreadCount = items.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    if (!user?.id) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const dismissOne = async (id: string) => {
    await supabase.from('notifications').update({ is_dismissed: true, is_read: true }).eq('id', id);
    setItems((prev) => prev.filter((n) => n.id !== id));
  };

  if (!user) return null;

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-2.5 text-slate-700 hover:bg-slate-50 hover:text-sky-600 transition"
        aria-label="Open notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[11px] font-bold text-white shadow">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 bg-slate-50/70">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Real-Time Notifications</h3>
              <p className="text-xs text-slate-500">{unreadCount} unread updates</p>
            </div>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:text-sky-700"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No active notifications right now.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    if (!item.is_read) {
                      supabase.from('notifications').update({ is_read: true }).eq('id', item.id);
                      setItems((prev) =>
                        prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n))
                      );
                    }
                    onNotificationClick?.(item);
                    setOpen(false);
                  }}
                  className={`p-3.5 cursor-pointer transition hover:bg-slate-50 ${
                    item.priority === 'critical'
                      ? 'bg-rose-50/70'
                      : !item.is_read
                      ? 'bg-sky-50/50'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      {item.priority === 'critical' && (
                        <ShieldAlert className="h-4 w-4 text-rose-600 mt-0.5 shrink-0" />
                      )}
                      <div>
                        <p className="text-xs font-bold text-slate-900">{item.title}</p>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          {item.message}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1">
                          {new Date(item.created_at).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        dismissOne(item.id);
                      }}
                      className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                      aria-label="Dismiss"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
