import { useEffect, useRef, useState } from 'react';
import {
  BrainCircuit,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  MEDICAL_SPECIALIZATIONS,
  type ConsultationTriageResult,
} from '../../../shared/clinicalTriage';
import { runAiTriage } from '../../lib/backendApi';
import { supabase } from '../../lib/supabase';
import { createSpeechRecognizer, type BrowserSpeechRecognition } from '../../lib/voiceSpeech';
import { useToast } from '../../context/ToastContext';

export function VoiceRequestModal({
  onClose,
  onDispatched,
}: {
  onClose: () => void;
  onDispatched: () => void;
}) {
  const { pushToast } = useToast();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [rawTranscript, setRawTranscript] = useState('');
  const [confirmedText, setConfirmedText] = useState('');
  const [speechSupported] = useState(() => Boolean(createSpeechRecognizer()));
  const [analyzing, setAnalyzing] = useState(false);
  const [triage, setTriage] = useState<ConsultationTriageResult | null>(null);
  const [selectedSpecialization, setSelectedSpecialization] = useState('General Medicine');
  const [onlineDoctorCount, setOnlineDoctorCount] = useState<number | null>(null);
  const [broadenToGeneral, setBroadenToGeneral] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  const recognizerRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    return () => {
      recognizerRef.current?.abort();
      mediaRecorderRef.current?.stop();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    const checkOnlineDoctors = async () => {
      const { count } = await supabase
        .from('doctor_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('verification_status', 'approved')
        .eq('is_available', true)
        .ilike('specialization', selectedSpecialization);
      setOnlineDoctorCount(count ?? 0);
    };
    checkOnlineDoctors();
  }, [selectedSpecialization]);

  const startRecording = async () => {
    try {
      setSeconds(0);
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        if (typeof MediaRecorder !== 'undefined') {
          const recorder = new MediaRecorder(stream);
          mediaRecorderRef.current = recorder;
          recorder.start();
        }
      }

      const recognizer = createSpeechRecognizer();
      if (recognizer) {
        recognizerRef.current = recognizer;
        let finalText = confirmedText ? `${confirmedText} ` : '';
        recognizer.onresult = (event) => {
          let interim = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const chunk = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalText += `${chunk} `;
            } else {
              interim += chunk;
            }
          }
          const combined = `${finalText}${interim}`.trim();
          setRawTranscript(combined);
          setConfirmedText(combined);
        };
        recognizer.onerror = (ev) => {
          if (ev.error !== 'aborted') {
            pushToast({
              title: 'Voice capture notice',
              message: `Speech recognition reported: ${ev.error}. You can edit or type your text below.`,
              variant: 'warning',
            });
          }
        };
        recognizer.onend = () => setRecording(false);
        recognizer.start();
      }
      setRecording(true);
    } catch (err) {
      pushToast({
        title: 'Microphone permission needed',
        message:
          err instanceof Error
            ? err.message
            : 'Allow microphone access or type your symptoms directly.',
        variant: 'warning',
      });
    }
  };

  const stopRecording = () => {
    recognizerRef.current?.stop();
    mediaRecorderRef.current?.stop();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
    if (confirmedText.trim()) {
      handleAnalyze(confirmedText);
    }
  };

  const handleAnalyze = async (textToAnalyze = confirmedText) => {
    if (!textToAnalyze.trim()) {
      pushToast({
        title: 'Enter or record symptoms first',
        variant: 'warning',
      });
      return;
    }
    setAnalyzing(true);
    try {
      const result = await runAiTriage(textToAnalyze, 'consultation');
      setTriage(result);
      setSelectedSpecialization(result.identifiedSpecialization);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDispatch = async () => {
    if (!confirmedText.trim()) return;
    setDispatching(true);
    try {
      const activeTriage = triage ?? (await runAiTriage(confirmedText, 'consultation'));
      const { data, error } = await supabase.rpc('dispatch_voice_consultation_request', {
        p_raw_transcript: rawTranscript || confirmedText,
        p_confirmed_text: confirmedText,
        p_identified_concern: activeTriage.identifiedConcern,
        p_identified_specialization: selectedSpecialization,
        p_urgency_level: activeTriage.urgencyLevel,
        p_ai_confidence: activeTriage.confidence,
        p_ai_summary: activeTriage.aiSummary,
        p_recommended_actions: activeTriage.recommendedActions,
        p_audio_duration_seconds: seconds || null,
        p_broaden_to_general: broadenToGeneral,
      });

      if (error) throw error;
      const result = data as { request_code: string; notified_count: number };
      pushToast({
        title: `Voice Request ${result.request_code} Sent!`,
        message:
          result.notified_count > 0
            ? `Notified ${result.notified_count} online ${selectedSpecialization} doctor(s). First doctor to accept claims the request.`
            : 'Saved your request. No matching specialists were online at this moment.',
        variant: result.notified_count > 0 ? 'success' : 'warning',
      });
      onDispatched();
      onClose();
    } catch (err) {
      pushToast({
        title: 'Dispatch failed',
        message: err instanceof Error ? err.message : 'Unable to submit request',
        variant: 'error',
      });
    } finally {
      setDispatching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="bg-gradient-to-r from-sky-600 to-indigo-600 px-6 py-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/15 flex items-center justify-center">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold">
                AI Voice-to-Text Consultation Request
              </h3>
              <p className="text-xs text-sky-100">
                Speak your symptoms, confirm the text, and notify online specialists instantly.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 hover:bg-white/15" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Recorder Card */}
          <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/70 to-indigo-50/60 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={recording ? stopRecording : startRecording}
                className={`relative h-16 w-16 rounded-full flex items-center justify-center text-white shadow-lg transition cursor-pointer ${
                  recording
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/30'
                    : 'bg-sky-600 hover:bg-sky-700 shadow-sky-500/30'
                }`}
              >
                {recording && (
                  <span className="absolute inset-0 rounded-full bg-rose-500 animate-pulse-ring" />
                )}
                {recording ? <MicOff className="h-7 w-7 relative" /> : <Mic className="h-7 w-7 relative" />}
              </button>
              <div>
                <p className="font-display text-sm font-bold text-slate-900">
                  {recording
                    ? `Listening... (${seconds}s) — Click to stop`
                    : 'Click microphone to describe your symptoms'}
                </p>
                <p className="text-xs text-slate-600 mt-0.5">
                  {speechSupported
                    ? 'Real-time Speech-to-Text active. Speak clearly in English.'
                    : 'Web Speech API unavailable in this browser — type or paste symptoms below.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleAnalyze(confirmedText)}
              disabled={analyzing || !confirmedText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-sky-200 px-3.5 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50 disabled:opacity-50 cursor-pointer shrink-0"
            >
              {analyzing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Analyze Symptoms
            </button>
          </div>

          {/* Confirm & Edit Transcript */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Confirm & Edit Converted Text
              </label>
              <span className="text-[11px] text-slate-400">
                Edit anything misheard before notifying doctors
              </span>
            </div>
            <textarea
              rows={4}
              value={confirmedText}
              onChange={(e) => setConfirmedText(e.target.value)}
              placeholder="Example: I've had sharp chest tightness and mild dizziness since this morning..."
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm text-slate-800 focus:border-sky-500 focus:outline-none"
            />
          </div>

          {/* AI Triage Results */}
          {triage && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-bold text-emerald-900">
                    AI Identified Concern: {triage.identifiedConcern}
                  </span>
                </div>
                <span className="rounded-full bg-white border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold uppercase text-emerald-700">
                  Urgency: {triage.urgencyLevel} • {Math.round(triage.confidence * 100)}% match
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{triage.aiSummary}</p>
            </div>
          )}

          {/* Specialization & Live Online Doctor Availability */}
          <div className="rounded-2xl border border-slate-200 p-4 space-y-3 bg-slate-50/60">
            <div className="grid sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">
                  Target Medical Specialization
                </label>
                <select
                  value={selectedSpecialization}
                  onChange={(e) => setSelectedSpecialization(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-sky-500 focus:outline-none"
                >
                  {MEDICAL_SPECIALIZATIONS.map((spec) => (
                    <option key={spec} value={spec}>
                      {spec}
                    </option>
                  ))}
                </select>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-center gap-2.5">
                <Stethoscope className="h-5 w-5 text-sky-600 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {onlineDoctorCount === null
                      ? 'Checking availability...'
                      : `${onlineDoctorCount} Online ${selectedSpecialization} Doctor(s)`}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    First doctor to accept claims your request exclusively.
                  </p>
                </div>
              </div>
            </div>

            {onlineDoctorCount === 0 && selectedSpecialization !== 'General Medicine' && (
              <label className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={broadenToGeneral}
                  onChange={(e) => setBroadenToGeneral(e.target.checked)}
                  className="rounded border-amber-400"
                />
                <span>
                  No {selectedSpecialization} doctor is currently online. Also notify online{' '}
                  <strong>General Medicine</strong> doctors.
                </span>
              </label>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDispatch}
              disabled={dispatching || !confirmedText.trim()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-700 disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {dispatching ? 'Notifying Online Doctors...' : 'Confirm & Send to Doctors'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
