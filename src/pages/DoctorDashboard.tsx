import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Calendar,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileHeart,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Power,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { formatCurrency } from '../../shared/razorpayMath';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Appointment,
  ConsultationRequest,
  ConsultationRequestTarget,
  EmergencyRequest,
  PaymentRecord,
  Profile,
} from '../types/database';
import { Navbar } from '../components/common/Navbar';
import { AvailabilityBadge, SemanticBadge } from '../components/common/StatusBadge';
import { HealthPassportModal } from '../components/common/HealthPassportModal';
import { ChatPanel } from '../components/common/ChatPanel';
import { DoctorVerificationGate } from '../components/doctor/DoctorVerificationGate';

type DoctorTab = 'overview' | 'requests' | 'sos' | 'appointments' | 'earnings' | 'messages';

export function DoctorDashboard() {
  const { user, profile, doctorProfile, toggleDoctorAvailability } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<DoctorTab>('overview');
  const [toggling, setToggling] = useState(false);

  const [targets, setTargets] = useState<ConsultationRequestTarget[]>([]);
  const [acceptedVoiceReqs, setAcceptedVoiceReqs] = useState<ConsultationRequest[]>([]);
  const [sosAlerts, setSosAlerts] = useState<EmergencyRequest[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [chatContacts, setChatContacts] = useState<Pick<Profile, 'id' | 'full_name' | 'role'>[]>([]);

  const [passportPatient, setPassportPatient] = useState<{ id: string; name?: string } | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<string, { notes: string; rx: string }>>({});

  const loadAll = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) return;

    const [tgtRes, accRes, sosRes, aptRes, payRes, admRes] = await Promise.all([
      supabase
        .from('consultation_request_targets')
        .select(
          '*, consultation_requests(*, patient:profiles!consultation_requests_patient_id_fkey(id, full_name, email, phone))'
        )
        .eq('doctor_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('consultation_requests')
        .select(
          '*, patient:profiles!consultation_requests_patient_id_fkey(id, full_name, email, phone)'
        )
        .eq('accepted_by_doctor_id', user.id)
        .order('accepted_at', { ascending: false }),
      supabase
        .from('emergency_requests')
        .select(
          '*, patient:profiles!emergency_requests_patient_id_fkey(id, full_name, email, phone)'
        )
        .or(`assigned_doctor_id.eq.${user.id},notified_doctor_ids.cs.{${user.id}}`)
        .order('created_at', { ascending: false }),
      supabase
        .from('appointments')
        .select('*, patient:profiles!appointments_patient_id_fkey(id, full_name, email, phone)')
        .eq('doctor_id', user.id)
        .order('scheduled_at', { ascending: false }),
      supabase
        .from('payments')
        .select(
          '*, appointments(appointment_code, scheduled_at, consultation_type), patient:profiles!payments_patient_id_fkey(full_name, email)'
        )
        .eq('doctor_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, role').eq('role', 'admin'),
    ]);

    const targetList = (tgtRes.data ?? []) as ConsultationRequestTarget[];
    setTargets(targetList);
    const accList = (accRes.data ?? []) as ConsultationRequest[];
    setAcceptedVoiceReqs(accList);
    setSosAlerts((sosRes.data ?? []) as EmergencyRequest[]);
    const aptList = (aptRes.data ?? []) as Appointment[];
    setAppointments(aptList);
    setPayments((payRes.data ?? []) as PaymentRecord[]);

    const contactMap = new Map<string, Pick<Profile, 'id' | 'full_name' | 'role'>>();
    for (const adm of (admRes.data ?? []) as Pick<Profile, 'id' | 'full_name' | 'role'>[]) {
      contactMap.set(adm.id, adm);
    }
    for (const apt of aptList) {
      if (apt.patient) {
        contactMap.set(apt.patient.id, {
          id: apt.patient.id,
          full_name: apt.patient.full_name,
          role: 'patient',
        });
      }
    }
    for (const req of accList) {
      if (req.patient) {
        contactMap.set(req.patient.id, {
          id: req.patient.id,
          full_name: req.patient.full_name,
          role: 'patient',
        });
      }
    }
    setChatContacts(Array.from(contactMap.values()));
  }, [user?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    const channel = supabase
      .channel(`doctor-live-${user.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'consultation_request_targets', filter: `doctor_id=eq.${user.id}` },
        loadAll
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'consultation_requests' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emergency_requests' }, loadAll)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments', filter: `doctor_id=eq.${user.id}` },
        loadAll
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments', filter: `doctor_id=eq.${user.id}` },
        loadAll
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll, user?.id]);

  const handleAvailabilityToggle = async () => {
    if (!doctorProfile) return;
    setToggling(true);
    try {
      const next = !doctorProfile.is_available;
      await toggleDoctorAvailability(next);
      pushToast({
        title: next ? 'You are now Online (Available)' : 'You are now Offline',
        message: next
          ? 'Patients and AI Voice Triage can now route requests to you.'
          : 'New incoming consultation requests are paused.',
        variant: next ? 'success' : 'info',
      });
    } catch (err) {
      pushToast({
        title: 'Cannot change availability',
        message: err instanceof Error ? err.message : 'Error updating status',
        variant: 'error',
      });
    } finally {
      setToggling(false);
    }
  };

  const handleAcceptVoiceRequest = async (requestId: string) => {
    const { data, error } = await supabase.rpc('accept_consultation_request', {
      p_request_id: requestId,
    });
    if (error) {
      pushToast({ title: 'Accept failed', message: error.message, variant: 'error' });
      return;
    }
    const res = data as {
      accepted: boolean;
      reason?: string;
      accepted_by_name?: string;
      request_code?: string;
      cancelled_doctor_count?: number;
    };
    if (!res.accepted) {
      pushToast({
        title: 'Request Already Accepted',
        message: `Another doctor (${res.accepted_by_name ?? 'a colleague'}) claimed this request first. Pending alerts were closed automatically.`,
        variant: 'warning',
      });
    } else {
      pushToast({
        title: `Accepted ${res.request_code}!`,
        message: `Health Passport unlocked. ${res.cancelled_doctor_count ?? 0} other doctor alert(s) closed.`,
        variant: 'success',
      });
    }
    loadAll();
  };

  const handleRejectVoiceRequest = async (requestId: string) => {
    const { error } = await supabase.rpc('reject_consultation_request', {
      p_request_id: requestId,
    });
    if (error) {
      pushToast({ title: 'Error', message: error.message, variant: 'error' });
      return;
    }
    pushToast({ title: 'Request declined', variant: 'info' });
    loadAll();
  };

  const handleAcceptSos = async (emergencyId: string) => {
    const { data, error } = await supabase.rpc('accept_emergency_request', {
      p_emergency_id: emergencyId,
    });
    if (error) {
      pushToast({ title: 'Failed to claim SOS', message: error.message, variant: 'error' });
      return;
    }
    const res = data as { accepted: boolean; sos_code?: string };
    if (!res.accepted) {
      pushToast({
        title: 'SOS Already Claimed',
        message: 'Another doctor has already responded to this emergency.',
        variant: 'warning',
      });
    } else {
      pushToast({
        title: `Responding to ${res.sos_code}`,
        message: 'Patient Health Passport and live location are now unlocked.',
        variant: 'success',
      });
    }
    loadAll();
  };

  const handleAppointmentStatus = async (
    aptId: string,
    status: Appointment['status'],
    extra?: { doctor_notes?: string; prescription?: string }
  ) => {
    const { error } = await supabase
      .from('appointments')
      .update({ status, ...extra })
      .eq('id', aptId);
    if (error) {
      pushToast({ title: 'Update failed', message: error.message, variant: 'error' });
      return;
    }
    pushToast({ title: `Appointment ${status.replace('_', ' ')}`, variant: 'success' });
    loadAll();
  };

  const saveVoiceNotes = async (reqId: string, markComplete: boolean) => {
    const draft = notesDraft[reqId] ?? { notes: '', rx: '' };
    const { error } = await supabase
      .from('consultation_requests')
      .update({
        doctor_notes: draft.notes,
        prescription: draft.rx,
        status: markComplete ? 'completed' : 'in_progress',
      })
      .eq('id', reqId);
    if (error) {
      pushToast({ title: 'Could not save notes', message: error.message, variant: 'error' });
      return;
    }
    pushToast({
      title: markComplete ? 'Voice Consultation Completed' : 'Clinical notes saved',
      variant: 'success',
    });
    loadAll();
  };

  const pendingTargets = targets.filter(
    (t) => t.status === 'pending' && t.consultation_requests?.status === 'open'
  );
  const activeSosCount = sosAlerts.filter((s) => s.status === 'active').length;
  const paidPayments = payments.filter((p) => p.status === 'paid');
  const netEarnings = paidPayments.reduce((s, p) => s + Number(p.doctor_earnings), 0);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {!doctorProfile ? (
        <div className="p-12 text-center text-sm text-slate-500">
          Loading Doctor Workspace...
        </div>
      ) : doctorProfile.verification_status !== 'approved' ? (
        <div className="px-4">
          <DoctorVerificationGate doctorProfile={doctorProfile} />
        </div>
      ) : (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 grid lg:grid-cols-12 gap-6 flex-1">
          {/* Sidebar */}
          <aside className="lg:col-span-3 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-4">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-600">
                    Verified Doctor
                  </span>
                  <BadgeCheck className="h-4 w-4 text-sky-500" />
                </div>
                <p className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
                  Dr. {profile?.full_name}
                </p>
                <p className="text-xs text-slate-500">
                  {doctorProfile.specialization} • {doctorProfile.qualifications}
                </p>
              </div>

              {/* Availability Switch Card */}
              <div
                className={`rounded-2xl border p-3.5 space-y-3 ${
                  doctorProfile.is_available
                    ? 'border-emerald-200 bg-emerald-50/70'
                    : 'border-rose-200 bg-rose-50/70'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">Duty Status</span>
                  <AvailabilityBadge available={doctorProfile.is_available} size="sm" />
                </div>
                <button
                  onClick={handleAvailabilityToggle}
                  disabled={toggling}
                  className={`w-full flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-extrabold text-white transition cursor-pointer ${
                    doctorProfile.is_available
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {toggling
                    ? 'Updating...'
                    : doctorProfile.is_available
                    ? 'Switch to Offline'
                    : 'Go Online Now'}
                </button>
              </div>

              <nav className="space-y-1">
                {[
                  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
                  {
                    id: 'requests',
                    label: `Voice Requests (${pendingTargets.length})`,
                    icon: Mic,
                  },
                  {
                    id: 'sos',
                    label: `Emergency SOS (${activeSosCount})`,
                    icon: ShieldAlert,
                  },
                  { id: 'appointments', label: 'Appointments', icon: Calendar },
                  { id: 'earnings', label: 'Earnings & Payouts', icon: CreditCard },
                  { id: 'messages', label: 'Messages', icon: MessageSquare },
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setTab(item.id as DoctorTab)}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                      tab === item.id
                        ? 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                ))}
              </nav>
            </div>
          </aside>

          {/* Main Workspace */}
          <main className="lg:col-span-9 space-y-6">
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid sm:grid-cols-4 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Incoming Voice Alerts</p>
                    <p className="font-display text-2xl font-extrabold text-sky-600 mt-1">
                      {pendingTargets.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Active SOS Alerts</p>
                    <p className="font-display text-2xl font-extrabold text-rose-600 mt-1">
                      {activeSosCount}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Appointments</p>
                    <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                      {appointments.length}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Net Earnings</p>
                    <p className="font-display text-2xl font-extrabold text-emerald-600 mt-1">
                      {formatCurrency(netEarnings)}
                    </p>
                  </div>
                </div>

                {activeSosCount > 0 && (
                  <div className="rounded-2xl border-2 border-rose-400 bg-rose-50 p-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <ShieldAlert className="h-6 w-6 text-rose-600 animate-pulse" />
                      <div>
                        <p className="text-sm font-extrabold text-rose-900">
                          {activeSosCount} Active Emergency SOS Alert(s) Need Immediate Response
                        </p>
                        <p className="text-xs text-rose-700">
                          Accepting unlocks patient Health Passport & GPS coordinates.
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => setTab('sos')}
                      className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 shrink-0 cursor-pointer"
                    >
                      Respond Now
                    </button>
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-extrabold text-slate-900">
                      Pending AI Voice Requests Waiting for Acceptance
                    </h2>
                    <button
                      onClick={() => setTab('requests')}
                      className="text-xs font-bold text-sky-600 hover:underline cursor-pointer"
                    >
                      View all
                    </button>
                  </div>
                  {pendingTargets.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {doctorProfile.is_available
                        ? 'No open voice requests right now. New requests will appear instantly here.'
                        : 'You are Offline. Switch status to Online to receive live voice consultation requests.'}
                    </p>
                  ) : (
                    pendingTargets.map((tgt) => {
                      const req = tgt.consultation_requests!;
                      return (
                        <div
                          key={tgt.id}
                          className="rounded-2xl border border-sky-200 bg-sky-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-bold text-sky-700">
                                {req.request_code}
                              </span>
                              <SemanticBadge status={req.urgency_level} />
                            </div>
                            <p className="text-sm font-bold text-slate-900">
                              {req.patient?.full_name ?? 'Patient'} — {req.identified_concern}
                            </p>
                            <p className="text-xs text-slate-600">&ldquo;{req.confirmed_text}&rdquo;</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() => handleRejectVoiceRequest(req.id)}
                              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                            >
                              Decline
                            </button>
                            <button
                              onClick={() => handleAcceptVoiceRequest(req.id)}
                              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              Accept Request
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {tab === 'requests' && (
              <div className="space-y-6">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                  <h2 className="font-display text-lg font-extrabold text-slate-900">
                    Incoming Voice Consultation Queue
                  </h2>
                  {targets.length === 0 ? (
                    <p className="text-sm text-slate-500">No voice consultation alerts received yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {targets.map((tgt) => {
                        const req = tgt.consultation_requests;
                        if (!req) return null;
                        const isOpen = tgt.status === 'pending' && req.status === 'open';
                        return (
                          <div
                            key={tgt.id}
                            className={`rounded-2xl border p-4 space-y-2 ${
                              tgt.status === 'cancelled_by_other'
                                ? 'border-slate-200 bg-slate-50 opacity-75'
                                : 'border-slate-200 bg-white'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-slate-700">
                                  {req.request_code}
                                </span>
                                <SemanticBadge status={req.urgency_level} />
                                <SemanticBadge status={tgt.status} />
                              </div>
                              <span className="text-xs text-slate-400">
                                {new Date(req.created_at).toLocaleString()}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-slate-900">
                              {req.patient?.full_name ?? 'Patient'} • {req.identified_concern}
                            </p>
                            <p className="text-xs text-slate-600 bg-slate-50 rounded-xl p-3">
                              &ldquo;{req.confirmed_text}&rdquo;
                            </p>
                            {tgt.status === 'cancelled_by_other' && (
                              <p className="text-xs font-semibold text-amber-700">
                                Closed automatically: another specialist accepted this request first.
                              </p>
                            )}
                            {isOpen && (
                              <div className="flex justify-end gap-2 pt-1">
                                <button
                                  onClick={() => handleRejectVoiceRequest(req.id)}
                                  className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                                >
                                  Decline
                                </button>
                                <button
                                  onClick={() => handleAcceptVoiceRequest(req.id)}
                                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                >
                                  Accept & Unlock Health Passport
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Accepted Voice Consultations with Health Passport Access */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                  <h2 className="font-display text-lg font-extrabold text-slate-900">
                    My Accepted Voice Consultations
                  </h2>
                  {acceptedVoiceReqs.length === 0 ? (
                    <p className="text-sm text-slate-500">
                      Accept a request above to unlock the patient’s Health Passport and add clinical notes.
                    </p>
                  ) : (
                    <div className="space-y-4">
                      {acceptedVoiceReqs.map((req) => {
                        const draft = notesDraft[req.id] ?? {
                          notes: req.doctor_notes ?? '',
                          rx: req.prescription ?? '',
                        };
                        return (
                          <div
                            key={req.id}
                            className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono text-xs font-bold text-emerald-700">
                                  {req.request_code}
                                </span>
                                <h3 className="font-display text-base font-bold text-slate-900">
                                  {req.patient?.full_name} — {req.identified_concern}
                                </h3>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() =>
                                    setPassportPatient({
                                      id: req.patient_id,
                                      name: req.patient?.full_name,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                                >
                                  <FileHeart className="h-3.5 w-3.5" />
                                  View Health Passport
                                </button>
                                <SemanticBadge status={req.status} />
                              </div>
                            </div>

                            <p className="text-xs text-slate-700">&ldquo;{req.confirmed_text}&rdquo;</p>

                            <div className="grid sm:grid-cols-2 gap-3">
                              <textarea
                                rows={2}
                                value={draft.notes}
                                onChange={(e) =>
                                  setNotesDraft((prev) => ({
                                    ...prev,
                                    [req.id]: { ...draft, notes: e.target.value },
                                  }))
                                }
                                placeholder="Clinical notes / advice..."
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                              />
                              <textarea
                                rows={2}
                                value={draft.rx}
                                onChange={(e) =>
                                  setNotesDraft((prev) => ({
                                    ...prev,
                                    [req.id]: { ...draft, rx: e.target.value },
                                  }))
                                }
                                placeholder="Prescription / dosage instructions..."
                                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                              />
                            </div>
                            <div className="flex justify-end gap-2">
                              <button
                                onClick={() => saveVoiceNotes(req.id, false)}
                                className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                              >
                                Save Draft
                              </button>
                              <button
                                onClick={() => saveVoiceNotes(req.id, true)}
                                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                              >
                                Mark Completed
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'sos' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-rose-700">
                  <Activity className="h-5 w-5" />
                  Emergency SOS Dispatch Feed
                </h2>
                {sosAlerts.length === 0 ? (
                  <p className="text-sm text-slate-500">No Emergency SOS alerts assigned or notified.</p>
                ) : (
                  <div className="space-y-3">
                    {sosAlerts.map((sos) => {
                      const claimedByMe = sos.assigned_doctor_id === user?.id;
                      return (
                        <div
                          key={sos.id}
                          className={`rounded-2xl border p-4 space-y-3 ${
                            sos.status === 'active'
                              ? 'border-rose-300 bg-rose-50/70'
                              : 'border-slate-200 bg-white'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono text-xs font-bold text-rose-700">
                                {sos.sos_code}
                              </span>
                              <h3 className="font-display text-base font-bold text-slate-900">
                                {sos.emergency_category} — {sos.patient?.full_name ?? 'Patient'}
                              </h3>
                            </div>
                            <SemanticBadge status={sos.status} />
                          </div>

                          <p className="text-sm text-slate-700">{sos.description_text}</p>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                            {sos.location_address && <span>Location: {sos.location_address}</span>}
                            {sos.latitude && sos.longitude && (
                              <a
                                href={`https://www.google.com/maps?q=${sos.latitude},${sos.longitude}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 font-bold text-sky-600 hover:underline"
                              >
                                Open GPS Map <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>

                          <div className="flex flex-wrap justify-end gap-2">
                            {sos.status === 'active' && (
                              <button
                                onClick={() => handleAcceptSos(sos.id)}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                              >
                                Claim & Respond Now
                              </button>
                            )}
                            {claimedByMe && (
                              <>
                                <button
                                  onClick={() =>
                                    setPassportPatient({
                                      id: sos.patient_id,
                                      name: sos.patient?.full_name,
                                    })
                                  }
                                  className="inline-flex items-center gap-1 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                                >
                                  <FileHeart className="h-3.5 w-3.5" />
                                  Health Passport
                                </button>
                                {sos.status !== 'resolved' && (
                                  <button
                                    onClick={async () => {
                                      await supabase
                                        .from('emergency_requests')
                                        .update({
                                          status: 'resolved',
                                          resolved_at: new Date().toISOString(),
                                        })
                                        .eq('id', sos.id);
                                      loadAll();
                                    }}
                                    className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    Mark Resolved
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'appointments' && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  Booked Appointments & Consultations
                </h2>
                {appointments.length === 0 ? (
                  <p className="text-sm text-slate-500">No booked appointments yet.</p>
                ) : (
                  <div className="space-y-4">
                    {appointments.map((apt) => {
                      const canViewPassport = ['confirmed', 'in_progress', 'completed'].includes(
                        apt.status
                      );
                      const draft = notesDraft[apt.id] ?? {
                        notes: apt.doctor_notes ?? '',
                        rx: apt.prescription ?? '',
                      };
                      return (
                        <div
                          key={apt.id}
                          className="rounded-2xl border border-slate-200 p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold text-slate-500">
                                  {apt.appointment_code}
                                </span>
                                <SemanticBadge status={apt.status} />
                                <SemanticBadge status={apt.payment_status} />
                              </div>
                              <p className="font-display text-base font-bold text-slate-900 mt-1">
                                {apt.patient?.full_name ?? 'Patient'} •{' '}
                                {new Date(apt.scheduled_at).toLocaleString()}
                              </p>
                              {apt.symptoms_summary && (
                                <p className="text-xs text-slate-600 mt-0.5">
                                  Patient Notes: {apt.symptoms_summary}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              {apt.status === 'requested' && (
                                <>
                                  <button
                                    onClick={() => handleAppointmentStatus(apt.id, 'rejected')}
                                    className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 cursor-pointer"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                  <button
                                    onClick={() => handleAppointmentStatus(apt.id, 'confirmed')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Accept & Unlock Passport
                                  </button>
                                </>
                              )}

                              {canViewPassport && (
                                <button
                                  onClick={() =>
                                    setPassportPatient({
                                      id: apt.patient_id,
                                      name: apt.patient?.full_name,
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                                >
                                  <FileHeart className="h-3.5 w-3.5" />
                                  Health Passport
                                </button>
                              )}
                            </div>
                          </div>

                          {['confirmed', 'in_progress'].includes(apt.status) && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
                              <div className="grid sm:grid-cols-2 gap-2.5">
                                <textarea
                                  rows={2}
                                  value={draft.notes}
                                  onChange={(e) =>
                                    setNotesDraft((prev) => ({
                                      ...prev,
                                      [apt.id]: { ...draft, notes: e.target.value },
                                    }))
                                  }
                                  placeholder="Consultation clinical notes..."
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                                />
                                <textarea
                                  rows={2}
                                  value={draft.rx}
                                  onChange={(e) =>
                                    setNotesDraft((prev) => ({
                                      ...prev,
                                      [apt.id]: { ...draft, rx: e.target.value },
                                    }))
                                  }
                                  placeholder="Prescription..."
                                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                                />
                              </div>
                              <div className="flex justify-end gap-2">
                                {apt.status === 'confirmed' && (
                                  <button
                                    onClick={() =>
                                      handleAppointmentStatus(apt.id, 'in_progress', {
                                        doctor_notes: draft.notes,
                                        prescription: draft.rx,
                                      })
                                    }
                                    className="rounded-xl bg-sky-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                                  >
                                    Start Consultation
                                  </button>
                                )}
                                <button
                                  onClick={() =>
                                    handleAppointmentStatus(apt.id, 'completed', {
                                      doctor_notes: draft.notes,
                                      prescription: draft.rx,
                                    })
                                  }
                                  className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer"
                                >
                                  Save & Complete Visit
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'earnings' && (
              <div className="space-y-5">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Gross Fees Collected</p>
                    <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                      {formatCurrency(paidPayments.reduce((s, p) => s + Number(p.amount), 0))}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white p-4">
                    <p className="text-xs font-semibold text-slate-500">Platform Commission</p>
                    <p className="font-display text-2xl font-extrabold text-amber-600 mt-1">
                      {formatCurrency(
                        paidPayments.reduce((s, p) => s + Number(p.commission_amount), 0)
                      )}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-xs font-semibold text-emerald-700">Your Net Earnings</p>
                    <p className="font-display text-2xl font-extrabold text-emerald-800 mt-1">
                      {formatCurrency(netEarnings)}
                    </p>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 overflow-x-auto">
                  <h3 className="font-display text-base font-bold text-slate-900 mb-3">
                    Payment Breakdown Ledger
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500 uppercase">
                      <tr>
                        <th className="py-2 pr-4">Receipt</th>
                        <th className="py-2 pr-4">Patient</th>
                        <th className="py-2 pr-4">Gross</th>
                        <th className="py-2 pr-4">Commission</th>
                        <th className="py-2 pr-4">Net Payout</th>
                        <th className="py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2.5 pr-4 font-mono font-bold">{p.receipt_number}</td>
                          <td className="py-2.5 pr-4">{p.patient?.full_name ?? 'Patient'}</td>
                          <td className="py-2.5 pr-4">{formatCurrency(Number(p.amount))}</td>
                          <td className="py-2.5 pr-4 text-slate-500">
                            {formatCurrency(Number(p.commission_amount))} ({p.commission_rate}%)
                          </td>
                          <td className="py-2.5 pr-4 font-bold text-emerald-700">
                            {formatCurrency(Number(p.doctor_earnings))}
                          </td>
                          <td className="py-2.5">
                            <SemanticBadge status={p.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'messages' && (
              <ChatPanel
                contacts={chatContacts}
                contextType="consultation"
                title="Patients & Admin"
              />
            )}
          </main>
        </div>
      )}

      {passportPatient && (
        <HealthPassportModal
          patientId={passportPatient.id}
          patientName={passportPatient.name}
          onClose={() => setPassportPatient(null)}
        />
      )}
    </div>
  );
}
