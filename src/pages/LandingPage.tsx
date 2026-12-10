import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  CreditCard,
  HeartPulse,
  Mic,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from 'lucide-react';
import { MEDICAL_SPECIALIZATIONS } from '../../shared/clinicalTriage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type { PublicDoctor } from '../types/database';
import { Navbar } from '../components/common/Navbar';
import { DoctorCard } from '../components/common/DoctorCard';
import { BookAppointmentModal } from '../components/patient/BookAppointmentModal';
import { useToast } from '../context/ToastContext';

export function LandingPage() {
  const { user, profile } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSpec, setSelectedSpec] = useState<string>('All');
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [bookingDoctor, setBookingDoctor] = useState<PublicDoctor | null>(null);

  const loadDoctors = async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    const { data, error } = await supabase.rpc('list_verified_doctors');
    if (!error && data) {
      setDoctors(data as PublicDoctor[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadDoctors();
    if (!isSupabaseConfigured) return;

    const channel = supabase
      .channel('public-doctor-availability')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'doctor_profiles' },
        () => {
          loadDoctors();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (selectedSpec !== 'All' && d.specialization.toLowerCase() !== selectedSpec.toLowerCase()) {
        return false;
      }
      if (onlineOnly && !d.is_available) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          d.full_name.toLowerCase().includes(q) ||
          d.specialization.toLowerCase().includes(q) ||
          d.qualifications.toLowerCase().includes(q) ||
          (d.city ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [doctors, onlineOnly, searchQuery, selectedSpec]);

  const onlineCount = doctors.filter((d) => d.is_available).length;

  const handleBookClick = (doctor: PublicDoctor) => {
    if (!user || !profile) {
      pushToast({
        title: 'Sign in as a Patient to Book',
        message: 'Create a free account or sign in to book appointments and pay securely.',
        variant: 'info',
      });
      navigate('/auth?mode=login');
      return;
    }
    if (profile.role !== 'patient') {
      pushToast({
        title: 'Patient account required',
        message: 'Only patient accounts can book appointments with specialists.',
        variant: 'warning',
      });
      return;
    }
    setBookingDoctor(doctor);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-white medical-grid-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-bold text-sky-700">
              <Sparkles className="h-3.5 w-3.5" />
              AI Voice Triage • Digital Health Passport • Live Emergency SOS
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
              Trusted Doctors, Instant{' '}
              <span className="bg-gradient-to-r from-sky-600 to-teal-500 bg-clip-text text-transparent">
                AI Care & SOS Dispatch
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Search verified specialists with live availability, speak your symptoms for
              automatic specialist routing, carry a unified Health Passport, and trigger
              GPS-enabled Emergency SOS in seconds.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={
                  user && profile
                    ? profile.role === 'admin'
                      ? '/admin'
                      : profile.role === 'doctor'
                      ? '/doctor'
                      : '/patient'
                    : '/auth?mode=register'
                }
                className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-500/25 hover:bg-sky-700 transition"
              >
                {user ? 'Open My Dashboard' : 'Create Free Health Passport'}
                <ArrowRight className="h-4 w-4" />
              </Link>

              <Link
                to={user && profile?.role === 'patient' ? '/patient?action=voice' : '/auth?mode=login'}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-800 hover:border-sky-300 hover:bg-sky-50/40 transition"
              >
                <Mic className="h-4 w-4 text-sky-600" />
                Voice AI Request
              </Link>

              <Link
                to={user && profile?.role === 'patient' ? '/patient?action=sos' : '/auth?mode=login'}
                className="inline-flex items-center gap-2 rounded-2xl bg-rose-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-rose-500/25 hover:bg-rose-700 transition"
              >
                <ShieldAlert className="h-4 w-4 animate-pulse" />
                Emergency SOS
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 max-w-lg">
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
                <p className="font-display text-2xl font-extrabold text-slate-900">
                  {doctors.length}
                </p>
                <p className="text-xs font-medium text-slate-500">Verified Doctors</p>
              </div>
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-3.5">
                <p className="font-display text-2xl font-extrabold text-emerald-700">
                  {onlineCount}
                </p>
                <p className="text-xs font-medium text-emerald-700">Online Right Now</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3.5">
                <p className="font-display text-2xl font-extrabold text-sky-700">
                  {MEDICAL_SPECIALIZATIONS.length}
                </p>
                <p className="text-xs font-medium text-slate-500">Medical Specialties</p>
              </div>
            </div>
          </div>

          {/* Interactive Healthcare Architecture Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-sky-900/5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-sky-100 text-sky-700 flex items-center justify-center">
                    <HeartPulse className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-slate-900">
                      Connected Clinical Workflow
                    </p>
                    <p className="text-xs text-slate-500">Real-Time Supabase & Razorpay</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live Network
                </span>
              </div>

              <div className="space-y-3">
                {[
                  {
                    icon: Mic,
                    color: 'bg-indigo-50 text-indigo-600',
                    title: '1. Speak Symptoms → AI Triage',
                    desc: 'Voice-to-text identifies specialty & alerts all online specialists.',
                  },
                  {
                    icon: CheckCircle2,
                    color: 'bg-emerald-50 text-emerald-600',
                    title: '2. Atomic First-Doctor Claim',
                    desc: 'First accepting doctor locks request & closes it for others automatically.',
                  },
                  {
                    icon: ShieldCheck,
                    color: 'bg-sky-50 text-sky-600',
                    title: '3. Health Passport Unlocks',
                    desc: 'Accepting doctor securely views allergies, blood group & medications.',
                  },
                  {
                    icon: CreditCard,
                    color: 'bg-teal-50 text-teal-600',
                    title: '4. Razorpay Verified Booking',
                    desc: 'HMAC-verified consultation checkout with transparent receipts.',
                  },
                ].map((step) => (
                  <div
                    key={step.title}
                    className="flex items-start gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3"
                  >
                    <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${step.color}`}>
                      <step.icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{step.title}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                        {step.desc}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search & Verified Doctor Directory */}
      <section className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              Find Verified Doctors Near You
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Live green/red availability updates dynamically as doctors log in, consult, or step offline.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 cursor-pointer select-none shadow-sm">
            <input
              type="checkbox"
              checked={onlineOnly}
              onChange={(e) => setOnlineOnly(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Show Online Doctors Only ({onlineCount})
          </label>
        </div>

        {/* Search & Filter Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search doctor name, specialization, qualification, or city..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <select
            value={selectedSpec}
            onChange={(e) => setSelectedSpec(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="All">All Specializations</option>
            {MEDICAL_SPECIALIZATIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {/* Specialty Chips */}
        <div id="specialties" className="flex flex-wrap gap-2">
          {['All', ...MEDICAL_SPECIALIZATIONS].map((spec) => (
            <button
              key={spec}
              onClick={() => setSelectedSpec(spec)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                selectedSpec === spec
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-white border border-slate-200 text-slate-600 hover:border-sky-300'
              }`}
            >
              {spec}
            </button>
          ))}
        </div>

        {/* Doctors Grid */}
        {loading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-56 rounded-2xl border border-slate-200 bg-white p-5 animate-pulse"
              />
            ))}
          </div>
        ) : filteredDoctors.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Stethoscope className="h-10 w-10 text-slate-300 mx-auto" />
            <h3 className="mt-3 font-display text-lg font-bold text-slate-900">
              {doctors.length === 0
                ? 'No verified doctors registered yet'
                : 'No doctors match your filters'}
            </h3>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              {doctors.length === 0
                ? 'Doctors can register through the Doctor Portal and appear here immediately after Admin credential verification.'
                : 'Try clearing the specialization filter or toggling off Online Only.'}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              {doctors.length === 0 ? (
                <Link
                  to="/auth?mode=register&role=doctor"
                  className="rounded-xl bg-sky-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-sky-700"
                >
                  Register as a Doctor
                </Link>
              ) : (
                <button
                  onClick={() => {
                    setSelectedSpec('All');
                    setSearchQuery('');
                    setOnlineOnly(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDoctors.map((doc) => (
              <DoctorCard key={doc.id} doctor={doc} onBook={handleBookClick} />
            ))}
          </div>
        )}
      </section>

      {/* AI Care & Emergency SOS Pillars */}
      <section id="ai-care" className="bg-white border-y border-slate-200 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-3 gap-6">
          <div className="rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-50 to-white p-6 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-sky-600 text-white flex items-center justify-center">
              <BrainCircuit className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              AI Voice-to-Text Triage
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Patients record symptoms by voice, confirm edited transcripts, and dispatch alerts to
              all online doctors in the detected specialty. First-doctor acceptance locks the request
              atomically and notifies peers.
            </p>
          </div>

          <div className="rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50 to-white p-6 space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-teal-600 text-white flex items-center justify-center">
              <Users className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Role-Based Health Portals
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dedicated Patient, Doctor, and Admin dashboards secured by Supabase Auth & Row Level
              Security. Health Passports unlock for doctors only after accepting a request.
            </p>
          </div>

          <div
            id="emergency-sos"
            className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50 to-white p-6 space-y-3"
          >
            <div className="h-12 w-12 rounded-2xl bg-rose-600 text-white flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              Emergency SOS Response
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Captures GPS location with consent, classifies critical category via voice or text,
              surfaces nearby hospitals, alerts emergency contacts, and dispatches urgent SOS to
              online doctors.
            </p>
          </div>
        </div>
      </section>

      <footer className="bg-slate-900 text-slate-300 py-8 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-sky-400" />
            <span className="font-display font-bold text-white">MedPulse Healthcare</span>
            <span className="text-slate-500">• Supabase + Razorpay + AI Clinical Triage</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-rose-400 font-semibold">Emergency Helpline: 108 / 112</span>
            <Link to="/auth" className="hover:text-white">
              Patient / Doctor / Admin Portal
            </Link>
          </div>
        </div>
      </footer>

      {bookingDoctor && (
        <BookAppointmentModal
          doctor={bookingDoctor}
          onClose={() => setBookingDoctor(null)}
          onBooked={() => navigate('/patient?tab=appointments')}
        />
      )}
    </div>
  );
}
