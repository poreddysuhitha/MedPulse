import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BadgeCheck,
  Calendar,
  CreditCard,
  FileHeart,
  LayoutDashboard,
  MessageSquare,
  Percent,
  ShieldAlert,
  Stethoscope,
  Users,
} from 'lucide-react';
import { formatCurrency } from '../../shared/razorpayMath';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type {
  Appointment,
  DoctorProfile,
  EmergencyRequest,
  PaymentRecord,
  PlatformSettings,
  Profile,
} from '../types/database';
import { Navbar } from '../components/common/Navbar';
import { AvailabilityBadge, SemanticBadge } from '../components/common/StatusBadge';
import { ChatPanel } from '../components/common/ChatPanel';
import { HealthPassportModal } from '../components/common/HealthPassportModal';

type AdminTab =
  | 'overview'
  | 'doctors'
  | 'patients'
  | 'appointments'
  | 'emergency'
  | 'payments'
  | 'messages';

export function AdminDashboard() {
  const { user, profile } = useAuth();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [patients, setPatients] = useState<Profile[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [emergencies, setEmergencies] = useState<EmergencyRequest[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [commissionInput, setCommissionInput] = useState('15');
  const [savingCommission, setSavingCommission] = useState(false);
  const [verifyNotes, setVerifyNotes] = useState<Record<string, string>>({});
  const [passportPatient, setPassportPatient] = useState<{ id: string; name: string } | null>(null);

  const loadAll = useCallback(async () => {
    if (!isSupabaseConfigured || !user?.id) return;

    const [docsRes, patsRes, aptsRes, sosRes, payRes, setRes] = await Promise.all([
      supabase
        .from('doctor_profiles')
        .select('*, profiles!doctor_profiles_id_fkey(id, full_name, email, phone, avatar_url)')
        .order('created_at', { ascending: false }),
      supabase
        .from('profiles')
        .select('*')
        .eq('role', 'patient')
        .order('created_at', { ascending: false }),
      supabase
        .from('appointments')
        .select(
          '*, patient:profiles!appointments_patient_id_fkey(id, full_name, email), doctor:profiles!appointments_doctor_id_fkey(id, full_name, email)'
        )
        .order('created_at', { ascending: false })
        .limit(60),
      supabase
        .from('emergency_requests')
        .select(
          '*, patient:profiles!emergency_requests_patient_id_fkey(id, full_name, phone), assigned_doctor:profiles!emergency_requests_assigned_doctor_id_fkey(id, full_name)'
        )
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('payments')
        .select(
          '*, patient:profiles!payments_patient_id_fkey(full_name, email), doctor:profiles!payments_doctor_id_fkey(full_name)'
        )
        .order('created_at', { ascending: false })
        .limit(100),
      supabase.from('platform_settings').select('*').eq('id', 1).single(),
    ]);

    if (docsRes.data) setDoctors(docsRes.data as DoctorProfile[]);
    if (patsRes.data) setPatients(patsRes.data as Profile[]);
    if (aptsRes.data) setAppointments(aptsRes.data as Appointment[]);
    if (sosRes.data) setEmergencies(sosRes.data as EmergencyRequest[]);
    if (payRes.data) setPayments(payRes.data as PaymentRecord[]);
    if (setRes.data) {
      const s = setRes.data as PlatformSettings;
      setSettings(s);
      setCommissionInput(String(s.commission_rate));
    }
  }, [user?.id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    const channel = supabase
      .channel('admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'doctor_profiles' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'appointments' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emergency_requests' }, loadAll)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, loadAll)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll, user?.id]);

  const verifyDoctor = async (
    doctorId: string,
    status: 'approved' | 'rejected' | 'suspended'
  ) => {
    const { error } = await supabase.rpc('admin_verify_doctor', {
      p_doctor_id: doctorId,
      p_status: status,
      p_notes: verifyNotes[doctorId] || null,
    });
    if (error) {
      pushToast({ title: 'Verification failed', message: error.message, variant: 'error' });
      return;
    }
    pushToast({
      title: `Doctor ${status}`,
      message: 'Doctor has been notified in real time.',
      variant: status === 'approved' ? 'success' : 'info',
    });
    loadAll();
  };

  const updateCommission = async (e: React.FormEvent) => {
    e.preventDefault();
    const rate = Number(commissionInput);
    if (Number.isNaN(rate) || rate < 0 || rate > 50) {
      pushToast({
        title: 'Invalid commission rate',
        message: 'Commission must be between 0% and 50%.',
        variant: 'warning',
      });
      return;
    }
    setSavingCommission(true);
    try {
      const { error } = await supabase
        .from('platform_settings')
        .update({
          commission_rate: rate,
          updated_by: user?.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);
      if (error) throw error;
      pushToast({
        title: `Platform commission set to ${rate}%`,
        message: 'Applies immediately to all new Razorpay orders.',
        variant: 'success',
      });
      loadAll();
    } catch (err) {
      pushToast({
        title: 'Failed to update commission',
        message: err instanceof Error ? err.message : 'Database error',
        variant: 'error',
      });
    } finally {
      setSavingCommission(false);
    }
  };

  const pendingDoctors = doctors.filter((d) => d.verification_status === 'pending');
  const onlineDoctors = doctors.filter((d) => d.is_available);
  const paidPayments = payments.filter((p) => p.status === 'paid');
  const grossRevenue = paidPayments.reduce((s, p) => s + Number(p.amount), 0);
  const platformCommission = paidPayments.reduce((s, p) => s + Number(p.commission_amount), 0);
  const activeSos = emergencies.filter((e) => e.status === 'active');

  const allContacts: Pick<Profile, 'id' | 'full_name' | 'role'>[] = [
    ...doctors
      .filter((d) => d.profiles)
      .map((d) => ({
        id: d.id,
        full_name: `Dr. ${d.profiles!.full_name} (${d.specialization})`,
        role: 'doctor' as const,
      })),
    ...patients.map((p) => ({
      id: p.id,
      full_name: p.full_name,
      role: 'patient' as const,
    })),
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 grid lg:grid-cols-12 gap-6 flex-1">
        <aside className="lg:col-span-3 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
              Platform Administration
            </p>
            <p className="font-display text-lg font-extrabold text-slate-900 mt-0.5">
              {profile?.full_name}
            </p>
            <p className="text-xs text-slate-500">{profile?.email}</p>

            <nav className="mt-4 space-y-1">
              {[
                { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
                {
                  id: 'doctors',
                  label: `Doctors (${pendingDoctors.length} pending)`,
                  icon: Stethoscope,
                },
                { id: 'patients', label: `Patients (${patients.length})`, icon: Users },
                { id: 'appointments', label: 'Appointments', icon: Calendar },
                {
                  id: 'emergency',
                  label: `Emergency SOS (${activeSos.length})`,
                  icon: ShieldAlert,
                },
                { id: 'payments', label: 'Payments & Commission', icon: CreditCard },
                { id: 'messages', label: 'Broadcast / Chat', icon: MessageSquare },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id as AdminTab)}
                  className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition cursor-pointer ${
                    tab === item.id
                      ? 'bg-slate-900 text-white shadow-sm'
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

        <main className="lg:col-span-9 space-y-6">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Registered Patients</p>
                  <p className="font-display text-2xl font-extrabold text-slate-900 mt-1">
                    {patients.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Doctors (Online / Total)</p>
                  <p className="font-display text-2xl font-extrabold text-emerald-600 mt-1">
                    {onlineDoctors.length}{' '}
                    <span className="text-base text-slate-400 font-semibold">/ {doctors.length}</span>
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">Gross Volume</p>
                  <p className="font-display text-2xl font-extrabold text-sky-600 mt-1">
                    {formatCurrency(grossRevenue)}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Platform Commission ({settings?.commission_rate ?? 15}%)
                  </p>
                  <p className="font-display text-2xl font-extrabold text-indigo-600 mt-1">
                    {formatCurrency(platformCommission)}
                  </p>
                </div>
              </div>

              {pendingDoctors.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-bold text-amber-900">
                      {pendingDoctors.length} Doctor Registration(s) Awaiting Approval
                    </p>
                    <p className="text-xs text-amber-800">
                      Verify license numbers and qualifications before activating.
                    </p>
                  </div>
                  <button
                    onClick={() => setTab('doctors')}
                    className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer shrink-0"
                  >
                    Review Queue
                  </button>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-5">
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                    <Activity className="h-4 w-4 text-emerald-600" />
                    Live Doctor Availability Monitor
                  </h3>
                  {doctors.length === 0 ? (
                    <p className="text-xs text-slate-500">No doctors registered yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {doctors.map((d) => (
                        <div
                          key={d.id}
                          className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              Dr. {d.profiles?.full_name ?? 'Doctor'}
                            </p>
                            <p className="text-slate-500">{d.specialization}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <SemanticBadge status={d.verification_status} />
                            <AvailabilityBadge available={d.is_available} size="sm" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
                    <ShieldAlert className="h-4 w-4 text-rose-600" />
                    Recent Emergency SOS Alerts
                  </h3>
                  {emergencies.length === 0 ? (
                    <p className="text-xs text-slate-500">No emergency alerts recorded.</p>
                  ) : (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {emergencies.slice(0, 6).map((sos) => (
                        <div
                          key={sos.id}
                          className="rounded-xl border border-rose-100 bg-rose-50/40 px-3 py-2 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-rose-700">
                              {sos.sos_code}
                            </span>
                            <SemanticBadge status={sos.status} />
                          </div>
                          <p className="font-bold text-slate-900">
                            {sos.patient?.full_name} — {sos.emergency_category}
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
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Doctor Verification, Approval & Availability Monitor
              </h2>
              {doctors.length === 0 ? (
                <p className="text-sm text-slate-500">No doctors registered yet.</p>
              ) : (
                <div className="space-y-4">
                  {doctors.map((d) => (
                    <div
                      key={d.id}
                      className="rounded-2xl border border-slate-200 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-display text-base font-bold text-slate-900">
                              Dr. {d.profiles?.full_name ?? 'Doctor'}
                            </h3>
                            <SemanticBadge status={d.verification_status} />
                            <AvailabilityBadge available={d.is_available} size="sm" />
                          </div>
                          <p className="text-xs text-slate-600 mt-1">
                            {d.specialization} • {d.qualifications} • {d.experience_years} yrs exp • Fee:{' '}
                            {formatCurrency(Number(d.consultation_fee))}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            License: <span className="font-mono font-bold">{d.license_number}</span> • Email:{' '}
                            {d.profiles?.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                        <input
                          type="text"
                          value={verifyNotes[d.id] ?? d.verification_notes ?? ''}
                          onChange={(e) =>
                            setVerifyNotes((prev) => ({ ...prev, [d.id]: e.target.value }))
                          }
                          placeholder="Optional verification / audit notes..."
                          className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => verifyDoctor(d.id, 'approved')}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            <BadgeCheck className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            onClick={() => verifyDoctor(d.id, 'rejected')}
                            className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            onClick={() => verifyDoctor(d.id, 'suspended')}
                            className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Suspend
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'patients' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Registered Patients
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2.5 pr-4">Name</th>
                      <th className="py-2.5 pr-4">Email</th>
                      <th className="py-2.5 pr-4">Phone</th>
                      <th className="py-2.5 pr-4">Joined</th>
                      <th className="py-2.5">Health Passport</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {patients.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 pr-4 font-bold text-slate-900">{p.full_name}</td>
                        <td className="py-3 pr-4 text-slate-600">{p.email}</td>
                        <td className="py-3 pr-4 text-slate-600">{p.phone ?? '—'}</td>
                        <td className="py-3 pr-4 text-slate-500">
                          {new Date(p.created_at).toLocaleDateString()}
                        </td>
                        <td className="py-3">
                          <button
                            onClick={() =>
                              setPassportPatient({ id: p.id, name: p.full_name })
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-50 border border-sky-200 px-2.5 py-1 text-xs font-bold text-sky-700 hover:bg-sky-100 cursor-pointer"
                          >
                            <FileHeart className="h-3.5 w-3.5" />
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'appointments' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-slate-900">
                Platform Appointments Monitor
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 pr-4">Code</th>
                      <th className="py-2 pr-4">Patient</th>
                      <th className="py-2 pr-4">Doctor</th>
                      <th className="py-2 pr-4">Scheduled</th>
                      <th className="py-2 pr-4">Fee</th>
                      <th className="py-2 pr-4">Payment</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {appointments.map((a) => (
                      <tr key={a.id}>
                        <td className="py-2.5 pr-4 font-mono font-bold">{a.appointment_code}</td>
                        <td className="py-2.5 pr-4">{a.patient?.full_name ?? 'Patient'}</td>
                        <td className="py-2.5 pr-4">Dr. {a.doctor?.full_name ?? 'Doctor'}</td>
                        <td className="py-2.5 pr-4">
                          {new Date(a.scheduled_at).toLocaleString()}
                        </td>
                        <td className="py-2.5 pr-4 font-bold">
                          {formatCurrency(Number(a.consultation_fee))}
                        </td>
                        <td className="py-2.5 pr-4">
                          <SemanticBadge status={a.payment_status} />
                        </td>
                        <td className="py-2.5">
                          <SemanticBadge status={a.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'emergency' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
              <h2 className="font-display text-lg font-extrabold text-rose-700">
                Emergency SOS Incident Monitor
              </h2>
              {emergencies.length === 0 ? (
                <p className="text-sm text-slate-500">No SOS incidents recorded.</p>
              ) : (
                <div className="space-y-3">
                  {emergencies.map((sos) => (
                    <div
                      key={sos.id}
                      className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs font-bold text-rose-700">
                            {sos.sos_code}
                          </span>
                          <h3 className="font-display text-sm font-bold text-slate-900">
                            {sos.patient?.full_name} — {sos.emergency_category}
                          </h3>
                        </div>
                        <SemanticBadge status={sos.status} />
                      </div>
                      <p className="text-xs text-slate-700">{sos.description_text}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                        <span>
                          {sos.assigned_doctor
                            ? `Assigned to Dr. ${sos.assigned_doctor.full_name}`
                            : `Notified ${sos.notified_doctor_ids.length} online doctor(s)`}
                        </span>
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
                            className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="space-y-6">
              <form
                onSubmit={updateCommission}
                className="rounded-2xl border border-indigo-200 bg-white p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4"
              >
                <div className="space-y-1">
                  <h2 className="flex items-center gap-2 font-display text-base font-extrabold text-slate-900">
                    <Percent className="h-4 w-4 text-indigo-600" />
                    Platform Commission Rate (%)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Automatically splits future verified Razorpay appointment payments between platform commission and doctor payouts.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    value={commissionInput}
                    onChange={(e) => setCommissionInput(e.target.value)}
                    className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                  />
                  <button
                    type="submit"
                    disabled={savingCommission}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    {savingCommission ? 'Saving...' : 'Update Rate'}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 overflow-x-auto">
                <h3 className="font-display text-base font-bold text-slate-900 mb-3">
                  Platform Transaction Ledger
                </h3>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 text-slate-500 uppercase">
                    <tr>
                      <th className="py-2 pr-4">Receipt</th>
                      <th className="py-2 pr-4">Patient</th>
                      <th className="py-2 pr-4">Doctor</th>
                      <th className="py-2 pr-4">Gross</th>
                      <th className="py-2 pr-4">Commission</th>
                      <th className="py-2 pr-4">Doctor Net</th>
                      <th className="py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-4 font-mono font-bold">{p.receipt_number}</td>
                        <td className="py-2.5 pr-4">{p.patient?.full_name ?? 'Patient'}</td>
                        <td className="py-2.5 pr-4">Dr. {p.doctor?.full_name ?? 'Doctor'}</td>
                        <td className="py-2.5 pr-4 font-bold">{formatCurrency(Number(p.amount))}</td>
                        <td className="py-2.5 pr-4 text-indigo-700 font-bold">
                          {formatCurrency(Number(p.commission_amount))} ({p.commission_rate}%)
                        </td>
                        <td className="py-2.5 pr-4 text-emerald-700 font-bold">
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
              contacts={allContacts}
              contextType="admin_direct"
              title="Communicate with Doctors & Patients"
            />
          )}
        </main>
      </div>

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
