import { CheckCircle2, Clock, ShieldAlert, XCircle } from 'lucide-react';

export function AvailabilityBadge({
  available,
  size = 'md',
}: {
  available: boolean;
  size?: 'sm' | 'md';
}) {
  const padding = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-xs';
  if (available) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 font-semibold text-emerald-700 ${padding}`}
      >
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
        </span>
        Online • Available
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 font-semibold text-rose-700 ${padding}`}
    >
      <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
      Offline • Unavailable
    </span>
  );
}

export function SemanticBadge({ status }: { status: string }) {
  const s = status.toLowerCase();
  if (['approved', 'paid', 'completed', 'confirmed', 'accepted', 'resolved'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 capitalize">
        <CheckCircle2 className="h-3.5 w-3.5" />
        {status.replace(/_/g, ' ')}
      </span>
    );
  }
  if (['critical', 'urgent', 'active', 'rejected', 'failed', 'suspended'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700 capitalize">
        {['rejected', 'failed', 'suspended'].includes(s) ? (
          <XCircle className="h-3.5 w-3.5" />
        ) : (
          <ShieldAlert className="h-3.5 w-3.5" />
        )}
        {status.replace(/_/g, ' ')}
      </span>
    );
  }
  if (['priority', 'in_progress', 'dispatched', 'open', 'requested'].includes(s)) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-xs font-semibold text-sky-700 capitalize">
        <Clock className="h-3.5 w-3.5" />
        {status.replace(/_/g, ' ')}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700 capitalize">
      <Clock className="h-3.5 w-3.5" />
      {status.replace(/_/g, ' ')}
    </span>
  );
}
