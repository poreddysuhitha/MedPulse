import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  HeartPulse,
  PhoneCall,
  Pill,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MedicationItem } from '../../types/database';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'] as const;
const GENDERS = ['Male', 'Female', 'Non-binary', 'Prefer not to say', 'Other'] as const;

export function HealthPassportEditor({ onSaved }: { onSaved?: () => void }) {
  const { user, profile, healthPassport, refreshProfile } = useAuth();
  const { pushToast } = useToast();

  const [dob, setDob] = useState('');
  const [gender, setGender] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [address, setAddress] = useState('');
  const [conditions, setConditions] = useState<string[]>([]);
  const [conditionInput, setConditionInput] = useState('');
  const [allergies, setAllergies] = useState<string[]>([]);
  const [allergyInput, setAllergyInput] = useState('');
  const [history, setHistory] = useState('');
  const [medications, setMedications] = useState<MedicationItem[]>([]);
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelation, setEcRelation] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!healthPassport) return;
    setDob(healthPassport.date_of_birth ?? '');
    setGender(healthPassport.gender ?? '');
    setBloodGroup(healthPassport.blood_group ?? '');
    setHeightCm(healthPassport.height_cm ? String(healthPassport.height_cm) : '');
    setWeightKg(healthPassport.weight_kg ? String(healthPassport.weight_kg) : '');
    setAddress(healthPassport.address ?? '');
    setConditions(healthPassport.existing_conditions ?? []);
    setAllergies(healthPassport.allergies ?? []);
    setHistory(healthPassport.previous_medical_history ?? '');
    setMedications(healthPassport.current_medications ?? []);
    setEcName(healthPassport.emergency_contact_name ?? '');
    setEcPhone(healthPassport.emergency_contact_phone ?? '');
    setEcRelation(healthPassport.emergency_contact_relation ?? '');
  }, [healthPassport]);

  const addTag = (
    value: string,
    list: string[],
    setter: (next: string[]) => void,
    clear: (v: string) => void
  ) => {
    const clean = value.trim();
    if (!clean) return;
    if (!list.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      setter([...list, clean]);
    }
    clear('');
  };

  const handleAddMedication = () => {
    setMedications((prev) => [...prev, { name: '', dosage: '', frequency: '' }]);
  };

  const updateMedication = (index: number, field: keyof MedicationItem, val: string) => {
    setMedications((prev) =>
      prev.map((m, idx) => (idx === index ? { ...m, [field]: val } : m))
    );
  };

  const removeMedication = (index: number) => {
    setMedications((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSaving(true);
    try {
      const cleanMeds = medications.filter((m) => m.name.trim() !== '');
      const isComplete = Boolean(bloodGroup && ecName.trim() && ecPhone.trim());

      const payload = {
        patient_id: user.id,
        date_of_birth: dob || null,
        gender: gender || null,
        blood_group: bloodGroup || null,
        height_cm: heightCm ? Number(heightCm) : null,
        weight_kg: weightKg ? Number(weightKg) : null,
        address: address.trim() || null,
        existing_conditions: conditions,
        allergies,
        previous_medical_history: history.trim() || null,
        current_medications: cleanMeds,
        emergency_contact_name: ecName.trim() || null,
        emergency_contact_phone: ecPhone.trim() || null,
        emergency_contact_relation: ecRelation.trim() || null,
        is_complete: isComplete,
      };

      const { error } = await supabase
        .from('health_passports')
        .upsert(payload, { onConflict: 'patient_id' });

      if (error) throw error;
      await refreshProfile();
      pushToast({
        title: 'Health Passport Saved',
        message: isComplete
          ? 'Your Health Passport is complete and ready for doctor consultations and SOS.'
          : 'Saved! Add Blood Group and Emergency Contact to mark your passport complete.',
        variant: 'success',
      });
      onSaved?.();
    } catch (err) {
      pushToast({
        title: 'Failed to save Health Passport',
        message: err instanceof Error ? err.message : 'Unexpected database error',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-sky-600 via-sky-700 to-teal-600 p-6 text-white shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Digital Health Passport
              </h2>
              <p className="text-xs text-sky-100 mt-0.5">
                {profile?.full_name} • Passport ID:{' '}
                <span className="font-mono font-semibold">
                  {healthPassport?.passport_code ?? 'Generating...'}
                </span>
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
              healthPassport?.is_complete
                ? 'bg-emerald-400/20 text-emerald-50 border border-emerald-200/40'
                : 'bg-amber-400/25 text-amber-50 border border-amber-200/40'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {healthPassport?.is_complete ? 'Complete & Active' : 'Needs Blood Group & Emergency Contact'}
          </span>
        </div>
        <p className="mt-3 text-xs text-sky-100/90 max-w-2xl">
          Encrypted with Row Level Security. Only you and doctors who accept your consultation or
          Emergency SOS request can access this record.
        </p>
      </div>

      {/* Personal Information & Blood Group */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <Droplets className="h-4 w-4 text-rose-500" />
          Personal Information & Blood Group
        </h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Date of Birth
            </label>
            <input
              type="date"
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Gender</label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none bg-white"
            >
              <option value="">Select gender</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Blood Group *
            </label>
            <select
              value={bloodGroup}
              onChange={(e) => setBloodGroup(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none bg-white"
            >
              <option value="">Select blood group</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Height (cm)
            </label>
            <input
              type="number"
              min="30"
              max="260"
              step="0.1"
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="e.g. 172"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Weight (kg)
            </label>
            <input
              type="number"
              min="2"
              max="350"
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 68"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Home Address / City
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street, City, Postal Code"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Existing Conditions & Allergies */}
      <div className="grid md:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <HeartPulse className="h-4 w-4 text-rose-500" />
            Existing Medical Conditions
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={conditionInput}
              onChange={(e) => setConditionInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag(conditionInput, conditions, setConditions, setConditionInput);
                }
              }}
              placeholder="e.g. Hypertension, Asthma"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addTag(conditionInput, conditions, setConditions, setConditionInput)}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['Diabetes', 'Hypertension', 'Asthma', 'Thyroid'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => addTag(preset, conditions, setConditions, () => {})}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-sky-300 cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {conditions.map((c, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-800"
              >
                {c}
                <button
                  type="button"
                  onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                  className="hover:text-rose-950 ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            Allergies
          </h3>
          <div className="flex gap-2">
            <input
              type="text"
              value={allergyInput}
              onChange={(e) => setAllergyInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag(allergyInput, allergies, setAllergies, setAllergyInput);
                }
              }}
              placeholder="e.g. Penicillin, Peanuts"
              className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => addTag(allergyInput, allergies, setAllergies, setAllergyInput)}
              className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              Add
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['Penicillin', 'Sulfa Drugs', 'Peanuts', 'Dust / Pollen'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => addTag(preset, allergies, setAllergies, () => {})}
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-amber-300 cursor-pointer"
              >
                + {preset}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {allergies.map((a, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs font-semibold text-amber-800"
              >
                {a}
                <button
                  type="button"
                  onClick={() => setAllergies((prev) => prev.filter((_, i) => i !== idx))}
                  className="hover:text-amber-950 ml-0.5"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Medications & Medical History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
            <Pill className="h-4 w-4 text-sky-600" />
            Current Medications
          </h3>
          <button
            type="button"
            onClick={handleAddMedication}
            className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700 hover:bg-sky-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Medication
          </button>
        </div>

        {medications.length === 0 ? (
          <p className="text-xs text-slate-500">No current medications added.</p>
        ) : (
          <div className="space-y-2.5">
            {medications.map((med, idx) => (
              <div key={idx} className="grid sm:grid-cols-10 gap-2 items-center">
                <input
                  value={med.name}
                  onChange={(e) => updateMedication(idx, 'name', e.target.value)}
                  placeholder="Medication name"
                  className="sm:col-span-4 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={med.dosage}
                  onChange={(e) => updateMedication(idx, 'dosage', e.target.value)}
                  placeholder="Dosage (e.g. 500mg)"
                  className="sm:col-span-3 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <input
                  value={med.frequency}
                  onChange={(e) => updateMedication(idx, 'frequency', e.target.value)}
                  placeholder="Frequency (e.g. 1x daily)"
                  className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={() => removeMedication(idx)}
                  className="sm:col-span-1 flex items-center justify-center rounded-xl border border-rose-200 p-2 text-rose-600 hover:bg-rose-50 cursor-pointer"
                  aria-label="Remove medication"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Previous Medical History (Surgeries, hospitalizations, chronic notes)
          </label>
          <textarea
            rows={3}
            value={history}
            onChange={(e) => setHistory(e.target.value)}
            placeholder="Summarize past surgeries, treatments, or relevant family history..."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Emergency Contact */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-900">
          <PhoneCall className="h-4 w-4 text-rose-600" />
          Emergency Contact Details (Notified during Emergency SOS)
        </h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Contact Full Name *
            </label>
            <input
              type="text"
              value={ecName}
              onChange={(e) => setEcName(e.target.value)}
              placeholder="e.g. Ananya Sharma"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Contact Phone *
            </label>
            <input
              type="tel"
              value={ecPhone}
              onChange={(e) => setEcPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Relationship
            </label>
            <input
              type="text"
              value={ecRelation}
              onChange={(e) => setEcRelation(e.target.value)}
              placeholder="e.g. Spouse / Parent"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-2xl bg-sky-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/25 hover:bg-sky-700 disabled:opacity-60 transition cursor-pointer"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving Health Passport...' : 'Save Health Passport'}
        </button>
      </div>
    </form>
  );
}
