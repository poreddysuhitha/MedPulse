import { BadgeCheck, Calendar, MapPin, Star, Stethoscope } from 'lucide-react';
import type { PublicDoctor } from '../../types/database';
import { AvailabilityBadge } from './StatusBadge';
import { formatCurrency } from '../../../shared/razorpayMath';

export function DoctorCard({
  doctor,
  onBook,
  bookLabel = 'Book Appointment',
}: {
  doctor: PublicDoctor;
  onBook: (doctor: PublicDoctor) => void;
  bookLabel?: string;
}) {
  const initials = doctor.full_name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join('');

  return (
    <div className="group rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm hover:shadow-lg hover:border-sky-200 transition-all duration-200 flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-sky-100 to-teal-100 border border-sky-200/70 flex items-center justify-center font-display font-bold text-lg text-sky-700 shrink-0">
              {initials || 'DR'}
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="font-display text-base font-bold text-slate-900 group-hover:text-sky-700 transition">
                  Dr. {doctor.full_name}
                </h3>
                <BadgeCheck className="h-4 w-4 text-sky-500 shrink-0" aria-label="Verified Doctor" />
              </div>
              <p className="text-xs font-semibold text-sky-700 mt-0.5">{doctor.specialization}</p>
              <p className="text-xs text-slate-500 mt-0.5">{doctor.qualifications}</p>
            </div>
          </div>
          <AvailabilityBadge available={doctor.is_available} size="sm" />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1">
            <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
            {doctor.experience_years} yrs exp
          </span>
          <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-1 text-amber-800 font-medium">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            {Number(doctor.rating).toFixed(1)} ({doctor.total_consultations} visits)
          </span>
          {doctor.city && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              {doctor.city}
            </span>
          )}
        </div>

        {doctor.bio && (
          <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">{doctor.bio}</p>
        )}
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
            Consultation Fee
          </p>
          <p className="font-display text-lg font-extrabold text-slate-900">
            {formatCurrency(Number(doctor.consultation_fee))}
          </p>
        </div>
        <button
          onClick={() => onBook(doctor)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm shadow-sky-500/20 hover:bg-sky-700 transition cursor-pointer"
        >
          <Calendar className="h-4 w-4" />
          {bookLabel}
        </button>
      </div>
    </div>
  );
}
