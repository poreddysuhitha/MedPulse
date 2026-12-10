import { Database, KeyRound, Terminal } from 'lucide-react';
import { isSupabaseConfigured } from '../../lib/supabase';

export function SetupBanner() {
  if (isSupabaseConfigured) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-4 py-3 text-amber-950">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Database className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
          <div className="text-xs sm:text-sm">
            <p className="font-semibold">
              Supabase environment variables are not configured yet.
            </p>
            <p className="text-amber-800 mt-0.5">
              Copy <code className="font-mono bg-amber-100 px-1 rounded">.env.example</code> to{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">.env</code>, add{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code>,{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, and run{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">supabase/migrations/001_initial_schema.sql</code> in Supabase SQL Editor.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-amber-900 shrink-0">
          <span className="inline-flex items-center gap-1 bg-white border border-amber-200 rounded-lg px-2.5 py-1">
            <KeyRound className="h-3.5 w-3.5 text-amber-600" />
            Razorpay + Supabase Secrets
          </span>
          <span className="inline-flex items-center gap-1 bg-white border border-amber-200 rounded-lg px-2.5 py-1">
            <Terminal className="h-3.5 w-3.5 text-amber-600" />
            Live PostgreSQL Mode
          </span>
        </div>
      </div>
    </div>
  );
}
