import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  BrainCircuit,
  Calendar,
  CreditCard,
  ExternalLink,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Mic,
  Search,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import { MEDICAL_SPECIALIZATIONS } from '../../shared/clinicalTriage';
import { formatCurrency } from '../../shared/razorpayMath';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Appointment,
  ConsultationRequest,
  EmergencyRequest,
  PaymentRecord,
  Profile,
  PublicDoctor,
} from '../types/database';
import { Navbar } from '../components/common/Navbar';
import { DoctorCard } from '../components/common/DoctorCard';
import { SemanticBadge } from '../components/common/StatusBadge';
import { ChatPanel } from '../components/common/ChatPanel';
import { HealthPassportEditor } from '../components/patient/HealthPassportEditor';
import { VoiceRequestModal } from '../components/patient/VoiceRequestModal';
import { EmergencySosModal } from '../components/patient/EmergencySosModal';
import { BookAppointmentModal } from '../components/patient/BookAppointmentModal';

type PatientTab =
  | 'overview'
  | 'doctors'
  | 'voice'
  | 'appointments'
  | 'passport'
  | 'sos'
  | 'messages';

export function PatientDashboard() {
  const { user, profile, healthPassport, refreshProfile } = useAuth();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as PatientTab) || 'overview';
  const [tab, setTab] = useState<PatientTab>(initialTab);
  const [showVoiceModal, setShowVoiceModal] = useState(searchParams.get('action') === 'voice');
  const [showSosModal, setShowSosModal] = useState(searchParams.get('action') === 'sos');
  const [bookingDoctor, setBookingDoctor] = useState<PublicDoctor | null>(null);

  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [voiceRequests, setVoiceRequests] = useState<ConsultationRequest[]>([]);
  const [sosRequests, setSosRequests] = useState<EmergencyRequest[]>([]);
  const [chatContacts, setChatContacts] = useState<Pick<Profile, 'id' | 'full_name' | 'role'>[]>([]);

  const [searchSpec, setSearchSpec] = useState('All');
  const [searchText, setSearchText] = useState('');
  const [onlineOnly, setOnlineOnly] = useState(false);

  // Patient profile quick editor
  const [editName, setEditName] = useState(profile?.full_name ?? '');
  const [editPhone, setEditPhone] = useState(profile?.phone ?? '');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setEditName(profile?.full_name ?? '');
    setEditPhone(profile?.phone ?? '');
  }, [profile]);

  const loadAll = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) return;

    const [docsRes, aptsRes, payRes, reqRes, sosRes, admRes] = await Promise.all([
      supabase.rpc('list_verified_doctors'),
      supabase
        .from('appointments')
        .select(
          '*, doctor:profiles!appointments_doctor_id_fkey(id, full_name, email, phone)'
        )
        .eq('patient_id', user.id)
        .order('scheduled_at', { ascending: false }),
      supabase
        .from('payments')
        .select(
          '*, appointments(appointment_code, scheduled_at, consultation_type), doctor:profiles!payments_doctor_id_fkey(full_name)'
        )
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('consultation_requests')
        .select(
          '*, accepted_doctor:profiles!consultation_requests_accepted_by_doctor_id_fkey(id, full_name)'
        )
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('emergency_requests')
        .select(
          '*, assigned_doctor:profiles!emergency_requests_assigned_doctor_id_fkey(id, full_name, phone)'
        )
        .eq('patient_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, role').eq('role', 'admin'),
    ]);

    if (docsRes.data) setDoctors(docsRes.data as PublicDoctor[]);
    const aptList = (aptsRes.data ?? []) as Appointment[];
    setAppointments(aptList);
    setPayments((payRes.data ?? []) as PaymentRecord[]);
    const reqList = (reqRes.data ?? []) as ConsultationRequest[];
    setVoiceRequests(reqList);
    setSosRequests((sosRes.data ?? []) as EmergencyRequest[]);

    const contactMap = new Map<string, Pick<Profile, 'id' | 'full_name' | 'role'>>();
    for (const adm of (admRes.data ?? []) as Pick<Profile, 'id' | 'full_name' | 'role'>[]) {
      contactMap.set(adm.id, adm);
    }
    for (const apt of aptList) {
      if (apt.doctor) {
        contactMap.set(apt.doctor.id, {
          id: apt.doctor.id,
          full_name: `Dr. ${apt.doctor.full_name}`,
          role: 'doctor',
        });
      }
    }
    for (const req of reqList) {
      if (req.accepted_doctor) {
        contactMap.set(req.accepted_doctor.id, {
          id: req.accepted_doctor.id,
          full_name: `Dr. ${req.accepted_doctor.full_name}`,
          role: 'doctor',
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
      .channel(`patient-live-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'doctor_profiles' }, loadAll)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'appointments', filter: `patient_id=eq.${user.id}` },
        loadAll
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'consultation_requests',
          filter: `patient_id=eq.${user.id}`,
        },
        loadAll
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'emergency_requests',
          filter: `patient_id=eq.${user.id}`,
        },
        loadAll
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'payments', filter: `patient_id=eq.${user.id}` },
        loadAll
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll, user?.id]);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (searchSpec !== 'All' && d.specialization.toLowerCase() !== searchSpec.toLowerCase()) {
        return false;
      }
      if (onlineOnly && !d.is_available) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        return (
          d.full_name.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          (d.city ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, onlineOnly, searchSpec, searchText]);

  const handleSaveBasicProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ full_name: editName.trim(), phone: editPhone.trim() })
        .eq('id', user.id);
      if (error) throw error;
      await refreshProfile();
      pushToast({ title: 'Profile updated', variant: 'success' });
    } catch (err) {
      pushToast({
        title: 'Update failed',
        message: err instanceof Error ? err.message : 'Unable to save profile',
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const cancelAppointment = async (aptId: string) => {
    const { error } = await supabase
      .from('appointments')
      .update({ status: 'cancelled' })
      .eq('id', aptId);
    if (error) {
      pushToast({ title: 'Unable to cancel', message: error.message, variant: 'error' });
      return;
    }
    pushToast({ title: 'Appointment cancelled', variant: 'info' });
    loadAll();
  };

  const navItems: { id: PatientTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'doctors', label: 'Find Doctors', icon: Stethoscope },
    { id: 'voice', label: 'Voice AI Care', icon: Mic },
    { id: 'appointments', label: 'Appointments & Payments', icon: Calendar },
    { id: 'passport', label: 'Health Passport', icon: ShieldCheck },
    { id: 'sos', label: 'Emergency SOS', icon: ShieldAlert },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
  ];

  const selectTab = (next: PatientTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar onTriggerSos={() => setShowSosModal(true)} />

      {/* Prominent Patient SOS Emergency Strip */}
      <div className="bg-gradient-to-r from-rose-600 to-red-600 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <ShieldAlert className="h-5 w-5 animate-pulse shrink-0" />
            <span>Need urgent medical attention? One-tap SOS captures GPS & alerts online doctors immediately.</span>
          </div>
          <button
            onClick={() => setShowSosModal(true)}
            className="rounded-xl bg-white px-4 py-1.5 text-xs font-extrabold text-rose-700 shadow hover:bg-rose-50 transition cursor-pointer"
          >
            Trigger Emergency SOS
          </button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 grid lg:grid-cols-12 gap-6 flex-1">
        {/* Sidebar Nav */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Patient Portal
            </p>
            <p className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
              {profile?.full_name}
            </p>
            <p className="text-xs text-slate-500">{profile?.email}</p>

            <nav className="mt-4 space-y-1">
              {navItems.map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                      active
                        ? item.id === 'sos'
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-sky-600 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <button
            onClick={() => setShowVoiceModal(true)}
            className="w-full rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 p-4 text-left text-white shadow-lg hover:brightness-105 transition cursor-pointer"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase text-sky-100">
              <BrainCircuit className="h-4 w-4" />
              AI Voice Triage
            </div>
            <p className="mt-1 font-display text-sm font-extrabold">
              Speak Your Symptoms Now
            </p>
            <p className="mt-0.5 text-[11px] text-sky-100">
              Instant speech-to-text & specialist dispatch
            </p>
          </button>
        </aside>

        {/* Main Content */}
        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              {!healthPassport?.is_complete && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      Complete Your Digital Health Passport
                    </p>
                    <p className="text-xs text-amber-800 mt-0.5">
                      Add your Blood Group and Emergency Contact so doctors and SOS responders have vital clinical context.
                    </p>
                  </div>
                  <button
                    onClick={() => selectTab('passport')}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 shrink-0 cursor-pointer"
                  >
                    Complete Passport
                  </button>
                </div>
              )}

              <div className="grid sm:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Online Doctors</p>
                  <p className="font-display text-2xl font-extrabold text-emerald-600 mt-1">
                    {doctors.filter((d) => d.is_available).length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">My Appointments</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                    {appointments.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Voice AI Requests</p>
                  <p className="font-display text-2xl font-extrabold text-sky-600 mt-1">
                    {voiceRequests.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Total Paid</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                    {formatCurrency(
                      payments
                        .filter((p) => p.status === 'paid')
                        .reduce((sum, p) => sum + Number(p.amount), 0)
                    )}
                  </p>
                </div>
              </div>

              {/* Quick Action Grid */}
              <div className="grid sm:grid-cols-3 gap-4">
                <button
                  onClick={() => setShowVoiceModal(true)}
                  className="rounded-2xl border border-sky-200 bg-white p-5 text-left hover:shadow-md transition cursor-pointer"
                >
                  <Mic className="h-6 w-6 text-sky-600" />
                  <h3 className="mt-3 font-display text-sm font-bold text-slate-900">
                    New Voice AI Request
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Record your concern and match online specialists automatically.
                  </p>
                </button>
                <button
                  onClick={() => selectTab('doctors')}
                  className="rounded-2xl border border-teal-200 bg-white p-5 text-left hover:shadow-md transition cursor-pointer"
                >
                  <Stethoscope className="h-6 w-6 text-teal-600" />
                  <h3 className="mt-3 font-display text-sm font-bold text-slate-900">
                    Book a Specialist
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Browse live availability and confirm with Razorpay checkout.
                  </p>
                </button>
                <button
                  onClick={() => setShowSosModal(true)}
                  className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-left hover:shadow-md transition cursor-pointer"
                >
                  <ShieldAlert className="h-6 w-6 text-rose-600" />
                  <h3 className="mt-3 font-display text-sm font-bold text-rose-900">
                    Emergency SOS Dispatch
                  </h3>
                  <p className="mt-1 text-xs text-rose-700">
                    Share live GPS location and notify online doctors & contacts.
                  </p>
                </button>
              </div>

              {/* Recent Voice Requests & Appointments */}
              <div className="grid md:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
                    Recent Voice AI Consultations
                  </h3>
                  {voiceRequests.length === 0 ? (
                    <p className="text-xs text-slate-400">No voice consultation requests yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {voiceRequests.slice(0, 4).map((req) => (
                        <div
                          key={req.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-slate-700">
                              {req.request_code}
                            </span>
                            <SemanticBadge status={req.status} />
                          </div>
                          <p className="font-semibold text-slate-900">
                            {req.identified_specialization} • {req.identified_concern}
                          </p>
                          {req.accepted_doctor && (
                            <p className="text-emerald-700 font-semibold">
                              Assigned to Dr. {req.accepted_doctor.full_name}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h3 className="font-display text-sm font-bold text-slate-900 mb-3">
                    Recent Appointments
                  </h3>
                  {appointments.length === 0 ? (
                    <p className="text-xs text-slate-400">No appointments booked yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {appointments.slice(0, 4).map((apt) => (
                        <div
                          key={apt.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">
                              Dr. {apt.doctor?.full_name ?? 'Specialist'}
                            </span>
                            <SemanticBadge status={apt.status} />
                          </div>
                          <p className="text-slate-500">
                            {new Date(apt.scheduled_at).toLocaleString()} •{' '}
                            {formatCurrency(Number(apt.consultation_fee))}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'doctors' && (
            <div className="space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Search doctor name or city..."
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-3 py-2 text-sm"
                  />
                </div>
                <select
                  value={searchSpec}
                  onChange={(e) => setSearchSpec(e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white"
                >
                  <option value="All">All Specializations</option>
                  {MEDICAL_SPECIALIZATIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlineOnly}
                    onChange={(e) => setOnlineOnly(e.target.checked)}
                  />
                  🟢 Online Only
                </label>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                {filteredDoctors.map((doc) => (
                  <DoctorCard key={doc.id} doctor={doc} onBook={setBookingDoctor} />
                ))}
              </div>
            </div>
          )}

          {tab === 'voice' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-extrabold text-slate-900">
                    AI Voice-to-Text Consultation Requests
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Describe your symptoms by voice, verify the transcription, and broadcast to online matching specialists.
                  </p>
                </div>
                <button
                  onClick={() => setShowVoiceModal(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-sky-700 cursor-pointer shrink-0"
                >
                  <Mic className="h-4 w-4" />
                  Record New Request
                </button>
              </div>

              {voiceRequests.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                  No voice requests yet. Click &ldquo;Record New Request&rdquo; to speak your symptoms.
                </div>
              ) : (
                <div className="space-y-3">
                  {voiceRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-sky-700">
                            {req.request_code}
                          </span>
                          <h3 className="font-display text-base font-bold text-slate-900">
                            {req.identified_concern} ({req.identified_specialization})
                          </h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <SemanticBadge status={req.urgency_level} />
                          <SemanticBadge status={req.status} />
                        </div>
                      </div>
                      <p className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-700">
                        &ldquo;{req.confirmed_text}&rdquo;
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>Notified {req.notified_doctor_ids.length} online doctor(s)</span>
                        {req.accepted_doctor ? (
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <UserCheck className="h-4 w-4" />
                            Accepted by Dr. {req.accepted_doctor.full_name}
                          </span>
                        ) : (
                          <span>Awaiting first available specialist acceptance</span>
                        )}
                      </div>
                      {(req.doctor_notes || req.prescription) && (
                        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs space-y-1">
                          {req.doctor_notes && (
                            <p>
                              <strong>Doctor Notes:</strong> {req.doctor_notes}
                            </p>
                          )}
                          {req.prescription && (
                            <p>
                              <strong>Prescription:</strong> {req.prescription}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'appointments' && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="font-display text-lg font-extrabold text-slate-900">
                  Appointment History & Consultations
                </h2>
                {appointments.length === 0 ? (
                  <p className="text-sm text-slate-500">No appointments booked yet.</p>
                ) : (
                  <div className="space-y-3">
                    {appointments.map((apt) => (
                      <div
                        key={apt.id}
                        className="rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-slate-500">
                              {apt.appointment_code}
                            </span>
                            <SemanticBadge status={apt.status} />
                            <SemanticBadge status={apt.payment_status} />
                          </div>
                          <p className="font-display text-sm font-bold text-slate-900">
                            Dr. {apt.doctor?.full_name ?? 'Specialist'} •{' '}
                            <span className="capitalize">{apt.consultation_type.replace('_', ' ')}</span>
                          </p>
                          <p className="text-xs text-slate-500">
                            Scheduled: {new Date(apt.scheduled_at).toLocaleString()} • Fee:{' '}
                            <strong>{formatCurrency(Number(apt.consultation_fee))}</strong>
                          </p>
                          {apt.symptoms_summary && (
                            <p className="text-xs text-slate-600">Notes: {apt.symptoms_summary}</p>
                          )}
                          {(apt.doctor_notes || apt.prescription) && (
                            <div className="mt-2 rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs space-y-1">
                              {apt.doctor_notes && (
                                <p>
                                  <strong>Clinical Notes:</strong> {apt.doctor_notes}
                                </p>
                              )}
                              {apt.prescription && (
                                <p>
                                  <strong>Prescription:</strong> {apt.prescription}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                        {['requested', 'pending_payment'].includes(apt.status) && (
                          <button
                            onClick={() => cancelAppointment(apt.id)}
                            className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50 shrink-0 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <h2 className="flex items-center gap-2 font-display text-lg font-extrabold text-slate-900">
                  <CreditCard className="h-5 w-5 text-sky-600" />
                  Razorpay Payment History & Receipts
                </h2>
                {payments.length === 0 ? (
                  <p className="text-sm text-slate-500">No payment transactions recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="py-2.5 pr-4">Receipt</th>
                          <th className="py-2.5 pr-4">Doctor</th>
                          <th className="py-2.5 pr-4">Amount</th>
                          <th className="py-2.5 pr-4">Razorpay Payment ID</th>
                          <th className="py-2.5 pr-4">Status</th>
                          <th className="py-2.5">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 pr-4 font-mono font-bold text-slate-900">
                              {p.receipt_number}
                            </td>
                            <td className="py-3 pr-4">Dr. {p.doctor?.full_name ?? 'Doctor'}</td>
                            <td className="py-3 pr-4 font-bold">
                              {formatCurrency(Number(p.amount), p.currency)}
                            </td>
                            <td className="py-3 pr-4 font-mono text-slate-500">
                              {p.razorpay_payment_id ?? '—'}
                            </td>
                            <td className="py-3 pr-4">
                              <SemanticBadge status={p.status} />
                            </td>
                            <td className="py-3 text-slate-500">
                              {new Date(p.paid_at ?? p.created_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'passport' && (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveBasicProfile}
                className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                  <FileText className="h-4 w-4 text-sky-600" />
                  Patient Account Profile
                </h3>
                <div className="grid sm:grid-cols-3 gap-4 items-end">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Full Name
                    </label>
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Phone Number
                    </label>
                    <input
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    {savingProfile ? 'Updating...' : 'Update Contact Profile'}
                  </button>
                </div>
              </form>

              <HealthPassportEditor />
            </div>
          )}

          {tab === 'sos' && (
            <div className="space-y-5">
              <div className="rounded-3xl border-2 border-rose-300 bg-gradient-to-r from-rose-600 to-red-600 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                <div>
                  <h2 className="font-display text-xl font-extrabold flex items-center gap-2">
                    <Activity className="h-6 w-6" />
                    Emergency SOS Control Center
                  </h2>
                  <p className="text-xs text-rose-100 mt-1">
                    Broadcasts live coordinates, emergency category, nearby hospitals, and emergency contact alerts.
                  </p>
                </div>
                <button
                  onClick={() => setShowSosModal(true)}
                  className="rounded-2xl bg-white px-5 py-3 text-sm font-extrabold text-rose-700 shadow hover:bg-rose-50 cursor-pointer shrink-0"
                >
                  Trigger New SOS Alert
                </button>
              </div>

              {sosRequests.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
                  No Emergency SOS requests recorded on your account.
                </div>
              ) : (
                <div className="space-y-3">
                  {sosRequests.map((sos) => (
                    <div
                      key={sos.id}
                      className="rounded-2xl border border-rose-200 bg-white p-5 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-rose-700">
                            {sos.sos_code}
                          </span>
                          <h3 className="font-display text-base font-bold text-slate-900">
                            {sos.emergency_category}
                          </h3>
                        </div>
                        <SemanticBadge status={sos.status} />
                      </div>
                      <p className="text-sm text-slate-700">{sos.description_text}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        <span>{new Date(sos.created_at).toLocaleString()}</span>
                        {sos.latitude && sos.longitude && (
                          <a
                            href={`https://www.google.com/maps?q=${sos.latitude},${sos.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-sky-600 hover:underline"
                          >
                            Shared GPS Location <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                        {sos.assigned_doctor && (
                          <span className="font-bold text-emerald-700">
                            Responder: Dr. {sos.assigned_doctor.full_name}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'messages' && (
            <ChatPanel
              contacts={chatContacts}
              contextType="consultation"
              title="Doctors & Admin Support"
            />
          )}
        </main>
      </div>

      {showVoiceModal && (
        <VoiceRequestModal onClose={() => setShowVoiceModal(false)} onDispatched={loadAll} />
      )}
      {showSosModal && (
        <EmergencySosModal onClose={() => setShowSosModal(false)} onDispatched={() => loadAll()} />
      )}
      {bookingDoctor && (
        <BookAppointmentModal
          doctor={bookingDoctor}
          onClose={() => setBookingDoctor(null)}
          onBooked={loadAll}
        />
      )}
    </div>
  );
}
