import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  BadgeCheck,
  HeartPulse,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import { MEDICAL_SPECIALIZATIONS } from '../../shared/clinicalTriage';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Navbar } from '../components/common/Navbar';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;

export function AuthPage() {
  const [params] = useSearchParams();
  const initialMode = params.get('mode') === 'register' ? 'register' : 'login';
  const initialRole = params.get('role') === 'doctor' ? 'doctor' : 'patient';

  const { signIn } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<'patient' | 'doctor'>(initialRole);
  const [loading, setLoading] = useState(false);

  // Common Auth Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  // Patient Health Passport Onboarding Fields (collected during registration)
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [conditionsText, setConditionsText] = useState('');
  const [allergiesText, setAllergiesText] = useState('');
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelation, setEcRelation] = useState('');

  // Doctor Registration Fields
  const [specialization, setSpecialization] = useState<string>('General Medicine');
  const [qualifications, setQualifications] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [experienceYears, setExperienceYears] = useState('3');
  const [consultationFee, setConsultationFee] = useState('500');
  const [city, setCity] = useState('');
  const [clinicAddress, setClinicAddress] = useState('');
  const [bio, setBio] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      pushToast({
        title: 'Configure Supabase first',
        message: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.',
        variant: 'error',
      });
      return;
    }
    setLoading(true);
    try {
      const profile = await signIn(email.trim(), password);
      pushToast({
        title: `Welcome back, ${profile?.full_name ?? 'User'}`,
        variant: 'success',
      });
      if (profile?.role === 'admin') navigate('/admin');
      else if (profile?.role === 'doctor') navigate('/doctor');
      else navigate('/patient');
    } catch (err) {
      pushToast({
        title: 'Sign in failed',
        message: err instanceof Error ? err.message : 'Check your credentials and try again.',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      pushToast({
        title: 'Configure Supabase first',
        message: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.',
        variant: 'error',
      });
      return;
    }
    setLoading(true);
    try {
      const metadata: Record<string, unknown> =
        role === 'doctor'
          ? {
              role: 'doctor',
              full_name: fullName.trim(),
              phone: phone.trim(),
              specialization,
              qualifications: qualifications.trim(),
              license_number: licenseNumber.trim(),
              experience_years: Number(experienceYears) || 0,
              consultation_fee: Number(consultationFee) || 500,
              city: city.trim(),
              clinic_address: clinicAddress.trim(),
              bio: bio.trim(),
            }
          : {
              role: 'patient',
              full_name: fullName.trim(),
              phone: phone.trim(),
              date_of_birth: dob || null,
              gender: gender || null,
              blood_group: bloodGroup || null,
              existing_conditions: conditionsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              allergies: allergiesText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              emergency_contact_name: ecName.trim() || null,
              emergency_contact_phone: ecPhone.trim() || null,
              emergency_contact_relation: ecRelation.trim() || null,
            };

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: metadata },
      });

      if (error) throw error;

      if (data.session) {
        pushToast({
          title:
            role === 'doctor'
              ? 'Doctor Account Created (Awaiting Admin Verification)'
              : 'Account & Health Passport Created!',
          variant: 'success',
        });
        navigate(role === 'doctor' ? '/doctor' : '/patient');
      } else {
        pushToast({
          title: 'Registration Submitted — Check Your Email',
          message:
            'Confirm your email link to activate your session, then sign in here.',
          variant: 'info',
        });
        setMode('login');
      }
    } catch (err) {
      pushToast({
        title: 'Registration failed',
        message: err instanceof Error ? err.message : 'Unable to register account',
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 medical-grid-bg">
      <Navbar />

      <div className="flex-1 max-w-5xl w-full mx-auto px-4 py-10 grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
          <div className="inline-flex items-center gap-2 rounded-full bg-sky-100 px-3 py-1 text-xs font-bold text-sky-800">
            <ShieldCheck className="h-4 w-4" />
            Role-Based Supabase Auth & RLS
          </div>
          <h1 className="font-display text-3xl font-extrabold text-slate-900">
            {mode === 'login' ? 'Sign in to MedPulse' : 'Join the MedPulse Care Network'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Access your Patient Health Passport, Doctor Consultation Hub, or Platform Admin
            Control Center using encrypted role-based authentication.
          </p>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
            <div className="flex items-start gap-2.5">
              <HeartPulse className="h-4 w-4 text-rose-500 mt-0.5 shrink-0" />
              <p className="text-slate-600">
                <strong>Patients:</strong> Create your digital Health Passport during registration,
                speak symptoms via Voice AI, book Razorpay-verified slots, and trigger SOS.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <Stethoscope className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
              <p className="text-slate-600">
                <strong>Doctors:</strong> Register with your medical license & qualifications.
                Admin verifies credentials before your profile goes live.
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <BadgeCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
              <p className="text-slate-600">
                <strong>Admins:</strong> Sign in directly with your Admin account to verify doctors,
                monitor SOS alerts, and adjust platform commission.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl shadow-slate-900/5">
          {/* Login / Register Toggle */}
          <div className="grid grid-cols-2 rounded-2xl bg-slate-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`rounded-xl py-2.5 text-sm font-bold transition cursor-pointer ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`rounded-xl py-2.5 text-sm font-bold transition cursor-pointer ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'
              }`}
            >
              Create Account
            </button>
          </div>

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-sky-600 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
              >
                {loading ? 'Authenticating...' : 'Sign In to Dashboard'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-5">
              {/* Role Selector */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('patient')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-bold transition cursor-pointer ${
                    role === 'patient'
                      ? 'border-sky-600 bg-sky-50 text-sky-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <User className="h-4 w-4" />
                  Register as Patient
                </button>
                <button
                  type="button"
                  onClick={() => setRole('doctor')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border p-3.5 text-xs font-bold transition cursor-pointer ${
                    role === 'doctor'
                      ? 'border-teal-600 bg-teal-50 text-teal-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Stethoscope className="h-4 w-4" />
                  Register as Doctor
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={role === 'doctor' ? 'Aarav Mehta' : 'Riya Sharma'}
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Password (min 6 chars) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              {role === 'patient' ? (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-4 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
                    <Activity className="h-4 w-4 text-sky-600" />
                    Health Passport Initialization (Editable anytime)
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Blood Group
                      </label>
                      <select
                        value={bloodGroup}
                        onChange={(e) => setBloodGroup(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">Select</option>
                        {BLOOD_GROUPS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Date of Birth
                      </label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Gender
                      </label>
                      <select
                        value={gender}
                        onChange={(e) => setGender(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        <option value="">Select</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Non-binary">Non-binary</option>
                        <option value="Prefer not to say">Prefer not to say</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={conditionsText}
                      onChange={(e) => setConditionsText(e.target.value)}
                      placeholder="Conditions (e.g. Asthma)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={allergiesText}
                      onChange={(e) => setAllergiesText(e.target.value)}
                      placeholder="Allergies (e.g. Penicillin)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid sm:grid-cols-3 gap-3">
                    <input
                      type="text"
                      value={ecName}
                      onChange={(e) => setEcName(e.target.value)}
                      placeholder="Emergency Contact"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="tel"
                      value={ecPhone}
                      onChange={(e) => setEcPhone(e.target.value)}
                      placeholder="Contact Phone"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={ecRelation}
                      onChange={(e) => setEcRelation(e.target.value)}
                      placeholder="Relation (Spouse)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-teal-200 bg-teal-50/50 p-4 space-y-3.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                    <Stethoscope className="h-4 w-4 text-teal-600" />
                    Medical Credentials (Verified by Admin before Activation)
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Specialization *
                      </label>
                      <select
                        value={specialization}
                        onChange={(e) => setSpecialization(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      >
                        {MEDICAL_SPECIALIZATIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Qualifications *
                      </label>
                      <input
                        type="text"
                        required
                        value={qualifications}
                        onChange={(e) => setQualifications(e.target.value)}
                        placeholder="e.g. MBBS, MD (Cardiology)"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Medical License Number *
                      </label>
                      <input
                        type="text"
                        required
                        value={licenseNumber}
                        onChange={(e) => setLicenseNumber(e.target.value)}
                        placeholder="e.g. NMC-2021-88412"
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Experience (yrs) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="70"
                          required
                          value={experienceYears}
                          onChange={(e) => setExperienceYears(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Fee (₹) *
                        </label>
                        <input
                          type="number"
                          min="50"
                          required
                          value={consultationFee}
                          onChange={(e) => setConsultationFee(e.target.value)}
                          className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="City (e.g. Bengaluru)"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={clinicAddress}
                      onChange={(e) => setClinicAddress(e.target.value)}
                      placeholder="Clinic / Hospital Address"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Short clinical biography..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-2xl bg-sky-600 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
              >
                {loading
                  ? 'Creating Account...'
                  : role === 'doctor'
                  ? 'Submit Doctor Registration for Verification'
                  : 'Register & Create Health Passport'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
