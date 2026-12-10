import { useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  ExternalLink,
  Hospital,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  Radio,
  ShieldAlert,
  X,
} from 'lucide-react';
import { runAiTriage } from '../../lib/backendApi';
import {
  fetchNearbyHospitals,
  getCurrentCoordinates,
  reverseGeocode,
} from '../../lib/nearbyHospitals';
import { supabase } from '../../lib/supabase';
import { createSpeechRecognizer, type BrowserSpeechRecognition } from '../../lib/voiceSpeech';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { EmergencyRequest, NearbyHospital } from '../../types/database';
import { SemanticBadge } from '../common/StatusBadge';

const QUICK_EMERGENCIES = [
  'Severe chest pain and sweating',
  'Sudden difficulty breathing',
  'Severe accident / heavy bleeding',
  'Stroke signs / slurred speech / fainting',
];

export function EmergencySosModal({
  onClose,
  onDispatched,
}: {
  onClose: () => void;
  onDispatched: (sos: EmergencyRequest) => void;
}) {
  const { healthPassport } = useAuth();
  const { pushToast } = useToast();

  const [description, setDescription] = useState('');
  const [inputMode, setInputMode] = useState<'text' | 'voice' | 'quick_trigger'>('text');
  const [recording, setRecording] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [address, setAddress] = useState<string>('');
  const [hospitals, setHospitals] = useState<NearbyHospital[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [activeSos, setActiveSos] = useState<EmergencyRequest | null>(null);

  const recognizerRef = useRef<BrowserSpeechRecognition | null>(null);

  const requestLocation = async () => {
    setLocLoading(true);
    try {
      const pos = await getCurrentCoordinates();
      setCoords(pos);
      const [addr, nearby] = await Promise.all([
        reverseGeocode(pos.latitude, pos.longitude),
        fetchNearbyHospitals(pos.latitude, pos.longitude),
      ]);
      setAddress(addr);
      setHospitals(nearby);
    } catch (err) {
      pushToast({
        title: 'Location not captured',
        message:
          err instanceof Error
            ? `${err.message} You can still send SOS immediately.`
            : 'Enable GPS to attach exact coordinates.',
        variant: 'warning',
      });
    } finally {
      setLocLoading(false);
    }
  };

  useEffect(() => {
    requestLocation();
    return () => {
      recognizerRef.current?.abort();
    };
  }, []);

  // Realtime watch once SOS is active
  useEffect(() => {
    if (!activeSos?.id) return;
    const channel = supabase
      .channel(`sos-watch-${activeSos.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'emergency_requests',
          filter: `id=eq.${activeSos.id}`,
        },
        async () => {
          const { data } = await supabase
            .from('emergency_requests')
            .select('*, assigned_doctor:profiles!emergency_requests_assigned_doctor_id_fkey(id, full_name, phone)')
            .eq('id', activeSos.id)
            .single();
          if (data) setActiveSos(data as EmergencyRequest);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeSos?.id]);

  const toggleVoice = () => {
    if (recording) {
      recognizerRef.current?.stop();
      setRecording(false);
      return;
    }
    const recognizer = createSpeechRecognizer();
    if (!recognizer) {
      pushToast({
        title: 'Speech-to-Text unavailable',
        message: 'Type or tap a quick emergency option below.',
        variant: 'warning',
      });
      return;
    }
    recognizerRef.current = recognizer;
    setInputMode('voice');
    let finalTxt = description ? `${description} ` : '';
    recognizer.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const chunk = ev.results[i][0].transcript;
        if (ev.results[i].isFinal) finalTxt += `${chunk} `;
        else interim += chunk;
      }
      setDescription(`${finalTxt}${interim}`.trim());
    };
    recognizer.onend = () => setRecording(false);
    recognizer.start();
    setRecording(true);
  };

  const triggerSos = async (overrideText?: string, mode?: 'text' | 'voice' | 'quick_trigger') => {
    const finalText = (overrideText ?? description).trim() || 'Immediate emergency medical assistance requested';
    setSubmitting(true);
    try {
      const triage = await runAiTriage(finalText, 'emergency');
      const { data, error } = await supabase.rpc('dispatch_emergency_sos', {
        p_description_text: finalText,
        p_input_mode: mode ?? inputMode,
        p_emergency_category: triage.emergencyCategory,
        p_severity: triage.severity,
        p_latitude: coords?.latitude ?? null,
        p_longitude: coords?.longitude ?? null,
        p_location_address: address || null,
        p_location_permission_granted: Boolean(coords),
        p_nearby_hospitals: hospitals,
      });

      if (error) throw error;
      const res = data as {
        emergency_id: string;
        sos_code: string;
        notified_doctors_count: number;
        emergency_contact_notified: boolean;
      };

      const { data: fullSos } = await supabase
        .from('emergency_requests')
        .select('*')
        .eq('id', res.emergency_id)
        .single();

      if (fullSos) {
        const typed = fullSos as EmergencyRequest;
        setActiveSos(typed);
        onDispatched(typed);
      }

      pushToast({
        title: `SOS ${res.sos_code} Activated`,
        message: `Alerted ${res.notified_doctors_count} online doctor(s)${
          res.emergency_contact_notified ? ' & notified your emergency contact' : ''
        }.`,
        variant: 'emergency',
      });
    } catch (err) {
      pushToast({
        title: 'SOS Dispatch Error',
        message: err instanceof Error ? err.message : 'Unable to send SOS',
        variant: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border-2 border-rose-500 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="bg-gradient-to-r from-rose-600 to-red-700 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/20 flex items-center justify-center animate-pulse">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-extrabold tracking-tight">
                Emergency SOS Medical Dispatch
              </h3>
              <p className="text-xs text-rose-100">
                Shares GPS coordinates, alerts online doctors & notifies emergency contacts.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 hover:bg-white/15" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {activeSos ? (
            <div className="space-y-4">
              <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-mono font-bold text-rose-700">{activeSos.sos_code}</p>
                    <h4 className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
                      {activeSos.emergency_category}
                    </h4>
                  </div>
                  <SemanticBadge status={activeSos.status} />
                </div>
                <p className="mt-2 text-sm text-slate-700">{activeSos.description_text}</p>

                <div className="mt-4 grid sm:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white border border-rose-200 p-3">
                    <p className="font-bold text-slate-700 flex items-center gap-1.5">
                      <Radio className="h-4 w-4 text-rose-600 animate-pulse" />
                      Responder Status
                    </p>
                    {activeSos.assigned_doctor ? (
                      <p className="mt-1 text-emerald-700 font-bold">
                        Dr. {activeSos.assigned_doctor.full_name} accepted your SOS!
                      </p>
                    ) : (
                      <p className="mt-1 text-slate-600">
                        Alerted {activeSos.notified_doctor_ids.length} online doctor(s). Waiting for claim...
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-white border border-rose-200 p-3">
                    <p className="font-bold text-slate-700 flex items-center gap-1.5">
                      <PhoneCall className="h-4 w-4 text-rose-600" />
                      Emergency Contact
                    </p>
                    {activeSos.emergency_contact_notified && activeSos.emergency_contact_snapshot ? (
                      <p className="mt-1 text-emerald-700 font-semibold">
                        Notified {activeSos.emergency_contact_snapshot.name} (
                        {activeSos.emergency_contact_snapshot.phone})
                      </p>
                    ) : (
                      <p className="mt-1 text-amber-700">
                        No emergency contact configured in Health Passport.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {hospitals.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <Hospital className="h-4 w-4 text-rose-600" />
                    Nearby Hospitals & Emergency Centers
                  </h4>
                  {hospitals.map((h, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{h.name}</p>
                        <p className="text-slate-500">
                          {h.address} {h.distanceKm !== null ? `• ${h.distanceKm} km away` : ''}
                        </p>
                      </div>
                      <a
                        href={h.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-bold text-sky-600 hover:underline"
                      >
                        Directions <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-2xl bg-slate-900 text-white p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase text-rose-400">National Ambulance Hotline</p>
                  <p className="text-sm font-semibold mt-0.5">
                    For immediate life-threatening emergencies, also call 108 or 112.
                  </p>
                </div>
                <a
                  href="tel:112"
                  className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold hover:bg-rose-700"
                >
                  Call 112
                </a>
              </div>
            </div>
          ) : (
            <>
              {/* Location Bar */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MapPin className="h-5 w-5 text-rose-600 mt-0.5 shrink-0" />
                  <div className="text-xs">
                    <p className="font-bold text-slate-900">
                      {locLoading
                        ? 'Detecting live GPS location...'
                        : coords
                        ? 'Location Ready for Emergency Responders'
                        : 'Location Permission Pending / Unavailable'}
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      {address ||
                        (coords
                          ? `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
                          : 'Click Refresh Location or allow browser GPS access.')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestLocation}
                  disabled={locLoading}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  {locLoading ? 'Locating...' : 'Refresh GPS'}
                </button>
              </div>

              {/* Emergency Contact Check */}
              <div className="rounded-2xl border border-slate-200 px-4 py-3 flex items-center justify-between text-xs bg-white">
                <span className="text-slate-600">
                  <strong>Health Passport Emergency Contact:</strong>{' '}
                  {healthPassport?.emergency_contact_phone
                    ? `${healthPassport.emergency_contact_name} (${healthPassport.emergency_contact_phone})`
                    : 'Not configured yet (update in Health Passport tab)'}
                </span>
              </div>

              {/* Quick Chips */}
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  One-Tap Critical Situations
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_EMERGENCIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => {
                        setDescription(item);
                        setInputMode('quick_trigger');
                      }}
                      className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Voice / Text Description */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Describe Emergency (Voice or Text)
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoice}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-bold text-white cursor-pointer ${
                      recording ? 'bg-rose-700 animate-pulse' : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {recording ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                    {recording ? 'Stop Voice' : 'Speak Emergency'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setInputMode('text');
                  }}
                  placeholder="Speak or type what happened (e.g., severe chest pain, breathing trouble, fall injury)..."
                  className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm focus:border-rose-500 focus:outline-none"
                />
              </div>

              {hospitals.length > 0 && (
                <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2 bg-slate-50/60">
                  <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Hospital className="h-4 w-4 text-rose-600" />
                    {hospitals.length} Nearby Hospital(s) Detected via OpenStreetMap
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {hospitals.slice(0, 4).map((h, i) => (
                      <a
                        key={i}
                        href={h.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-white border border-slate-200 px-3 py-2 text-xs hover:border-sky-300 transition flex items-center justify-between"
                      >
                        <span className="font-semibold text-slate-800 truncate pr-2">{h.name}</span>
                        <span className="text-slate-500 shrink-0">{h.distanceKm} km</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => triggerSos()}
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-6 py-3 text-sm font-extrabold text-white shadow-xl shadow-rose-500/30 hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <AlertOctagon className="h-5 w-5" />
                  )}
                  {submitting ? 'Dispatching SOS...' : 'ACTIVATE EMERGENCY SOS'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
