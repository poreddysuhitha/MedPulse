import { BadgeAlert, Clock, ShieldCheck, XCircle } from 'lucide-react';
import type { DoctorProfile } from '../../types/database';

export function DoctorVerificationGate({ doctorProfile }: { doctorProfile: DoctorProfile }) {
  const isRejected =
    doctorProfile.verification_status === 'rejected' ||
    doctorProfile.verification_status === 'suspended';

  return (
    <div className="max-w-2xl mx-auto my-10 rounded-3xl border border-slate-200 bg-white p-8 shadow-xl text-center space-y-5">
      <div
        className={`mx-auto h-16 w-16 rounded-2xl flex items-center justify-center ${
          isRejected ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'
        }`}
      >
        {isRejected ? <XCircle className="h-9 w-9" /> : <Clock className="h-9 w-9" />}
      </div>

      <div>
        <span className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider bg-slate-50 border-slate-200 text-slate-700">
          <BadgeAlert className="h-3.5 w-3.5" />
          Verification Status: {doctorProfile.verification_status}
        </span>
        <h2 className="mt-3 font-display text-2xl font-extrabold text-slate-900">
          {isRejected
            ? 'Doctor Account Requires Admin Review'
            : 'Your Medical Credentials Are Pending Verification'}
        </h2>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {isRejected
            ? doctorProfile.verification_notes ||
              'Your account is currently suspended or declined. Please check messages from Admin.'
            : 'For patient safety, all doctors must be verified by a MedPulse Admin before going Online or accepting consultation requests. This page refreshes automatically once approved.'}
        </p>
      </div>

      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left text-xs grid sm:grid-cols-2 gap-3">
        <div>
          <p className="text-slate-400 font-semibold">Specialization</p>
          <p className="font-bold text-slate-800">{doctorProfile.specialization}</p>
        </div>
        <div>
          <p className="text-slate-400 font-semibold">License Number</p>
          <p className="font-mono font-bold text-slate-800">{doctorProfile.license_number}</p>
        </div>
        <div>
          <p className="text-slate-400 font-semibold">Qualifications</p>
          <p className="font-bold text-slate-800">{doctorProfile.qualifications}</p>
        </div>
        <div>
          <p className="text-slate-400 font-semibold">Experience / Fee</p>
          <p className="font-bold text-slate-800">
            {doctorProfile.experience_years} yrs • ₹{doctorProfile.consultation_fee}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="h-4 w-4 text-teal-600" />
        Real-time verification listener active
      </div>
    </div>
  );
}
