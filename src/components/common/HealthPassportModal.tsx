import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  HeartPulse,
  PhoneCall,
  Pill,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import type { HealthPassport } from '../../types/database';

export function HealthPassportModal({
  patientId,
  patientName,
  onClose,
}: {
  patientId: string;
  patientName?: string;
  onClose: () => void;
}) {
  const [passport, setPassport] = useState<HealthPassport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      const { data, error: err } = await supabase
        .from('health_passports')
        .select('*, profiles!health_passports_patient_id_fkey(id, full_name, email, phone)')
        .eq('patient_id', patientId)
        .maybeSingle();

      if (err) {
        setError(err.message);
      } else if (!data) {
        setError(
          'Health Passport is protected until you accept this consultation request, or the patient has not completed one yet.'
        );
      } else {
        setPassport(data as HealthPassport);
      }
      setLoading(false);
    };
    load();
  }, [patientId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        <div className="bg-gradient-to-r from-sky-600 to-teal-600 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold">
                Digital Health Passport
              </h3>
              <p className="text-xs text-sky-100">
                {passport?.profiles?.full_name || patientName || 'Patient Medical Record'}
                {passport?.passport_code ? ` • ${passport.passport_code}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 hover:bg-white/15 transition"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading encrypted Health Passport...
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              {error}
            </div>
          ) : (
            passport && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-2xl bg-rose-50 border border-rose-200/80 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                      <Droplets className="h-4 w-4" />
                      Blood Group
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold text-rose-900">
                      {passport.blood_group || 'Not set'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                      <User className="h-4 w-4" />
                      Gender / DOB
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {passport.gender || '—'}
                    </p>
                    <p className="text-xs text-slate-500">{passport.date_of_birth || 'DOB unset'}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5">
                    <p className="text-xs font-semibold text-slate-600">Vitals</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {passport.height_cm ? `${passport.height_cm} cm` : '—'} /{' '}
                      {passport.weight_kg ? `${passport.weight_kg} kg` : '—'}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-sky-50 border border-sky-200/80 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-700">
                      <PhoneCall className="h-4 w-4" />
                      Emergency Contact
                    </div>
                    <p className="mt-1 text-xs font-bold text-slate-900">
                      {passport.emergency_contact_name || 'Unset'}
                    </p>
                    <p className="text-xs text-sky-700 font-mono">
                      {passport.emergency_contact_phone || '—'}
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                      Allergies
                    </h4>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {passport.allergies.length > 0 ? (
                        passport.allergies.map((a, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800"
                          >
                            {a}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No known allergies recorded</span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 p-4">
                    <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                      <HeartPulse className="h-4 w-4 text-rose-500" />
                      Existing Medical Conditions
                    </h4>
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {passport.existing_conditions.length > 0 ? (
                        passport.existing_conditions.map((c, idx) => (
                          <span
                            key={idx}
                            className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-800"
                          >
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">None reported</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <Pill className="h-4 w-4 text-sky-600" />
                    Current Medications
                  </h4>
                  {passport.current_medications && passport.current_medications.length > 0 ? (
                    <div className="mt-2.5 grid sm:grid-cols-2 gap-2">
                      {passport.current_medications.map((m, idx) => (
                        <div
                          key={idx}
                          className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-xs"
                        >
                          <p className="font-bold text-slate-900">{m.name}</p>
                          <p className="text-slate-500">
                            {m.dosage} {m.frequency ? `• ${m.frequency}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-slate-400">No active medications recorded</p>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Previous Medical History
                  </h4>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {passport.previous_medical_history || 'No previous medical history entered.'}
                  </p>
                </div>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}
