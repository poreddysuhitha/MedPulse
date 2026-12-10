import { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Loader2,
  Receipt,
  ShieldCheck,
  Video,
  Building2,
  X,
} from 'lucide-react';
import { createRazorpayOrder, verifyRazorpayPayment } from '../../lib/backendApi';
import { loadRazorpayScript } from '../../lib/razorpayCheckout';
import { formatCurrency } from '../../../shared/razorpayMath';
import { useToast } from '../../context/ToastContext';
import type { PublicDoctor } from '../../types/database';

function getDefaultDateTime() {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

export function BookAppointmentModal({
  doctor,
  onClose,
  onBooked,
}: {
  doctor: PublicDoctor;
  onClose: () => void;
  onBooked: () => void;
}) {
  const { pushToast } = useToast();
  const [scheduledAt, setScheduledAt] = useState(getDefaultDateTime);
  const [consultationType, setConsultationType] = useState<'video' | 'in_person'>('video');
  const [symptoms, setSymptoms] = useState('');
  const [processing, setProcessing] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    receiptNumber: string;
    appointmentCode: string;
    paymentId: string;
    paidAt: string;
  } | null>(null);

  const handlePayAndBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setProcessing(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        throw new Error(
          'Razorpay Checkout script failed to load. Check internet connectivity and try again.'
        );
      }

      const isoTime = new Date(scheduledAt).toISOString();
      const order = await createRazorpayOrder({
        doctor_id: doctor.id,
        scheduled_at: isoTime,
        consultation_type: consultationType,
        symptoms_summary: symptoms.trim(),
      });

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: 'MedPulse Healthcare',
        description: `Consultation with Dr. ${order.doctor_name} (${order.specialization})`,
        order_id: order.order_id,
        prefill: order.prefill,
        theme: { color: '#0284c7' },
        handler: async (resp) => {
          try {
            const verified = await verifyRazorpayPayment({
              action: 'verify',
              appointment_id: order.appointment_id,
              razorpay_order_id: resp.razorpay_order_id,
              razorpay_payment_id: resp.razorpay_payment_id,
              razorpay_signature: resp.razorpay_signature,
            });
            if (!verified.verified) {
              throw new Error('Payment signature verification did not pass.');
            }
            setConfirmation({
              receiptNumber: verified.receipt_number ?? order.receipt_number,
              appointmentCode: order.appointment_code,
              paymentId: resp.razorpay_payment_id,
              paidAt: verified.paid_at ?? new Date().toISOString(),
            });
            pushToast({
              title: 'Payment Verified & Appointment Booked!',
              message: `Receipt ${verified.receipt_number ?? order.receipt_number} generated.`,
              variant: 'success',
            });
            onBooked();
          } catch (err) {
            pushToast({
              title: 'Payment verification error',
              message: err instanceof Error ? err.message : 'Verification failed',
              variant: 'error',
            });
          } finally {
            setProcessing(false);
          }
        },
        modal: {
          ondismiss: async () => {
            await verifyRazorpayPayment({
              action: 'fail',
              appointment_id: order.appointment_id,
              razorpay_order_id: order.order_id,
              failure_reason: 'Checkout dismissed by patient',
            }).catch(() => {});
            setProcessing(false);
            pushToast({
              title: 'Payment cancelled',
              message: 'Appointment was not confirmed because Razorpay checkout was closed.',
              variant: 'warning',
            });
          },
        },
      });

      rzp.on('payment.failed', async (resp) => {
        await verifyRazorpayPayment({
          action: 'fail',
          appointment_id: order.appointment_id,
          razorpay_order_id: order.order_id,
          failure_reason: resp.error?.description ?? 'Razorpay payment failed',
        }).catch(() => {});
        setProcessing(false);
        pushToast({
          title: 'Payment failed',
          message: resp.error?.description ?? 'Transaction was declined.',
          variant: 'error',
        });
      });

      rzp.open();
    } catch (err) {
      setProcessing(false);
      pushToast({
        title: 'Unable to start Razorpay checkout',
        message: err instanceof Error ? err.message : 'Backend payment initialization failed',
        variant: 'error',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-sky-600 to-teal-600 px-6 py-5 text-white flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold">
              {confirmation ? 'Payment & Booking Confirmed' : `Book Dr. ${doctor.full_name}`}
            </h3>
            <p className="text-xs text-sky-100">
              {doctor.specialization} • {doctor.qualifications}
            </p>
          </div>
          <button onClick={onClose} className="rounded-xl p-2 hover:bg-white/15" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        {confirmation ? (
          <div className="p-6 space-y-5 text-center">
            <div className="mx-auto h-16 w-16 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="h-9 w-9" />
            </div>
            <div>
              <h4 className="font-display text-xl font-extrabold text-slate-900">
                Appointment Confirmed!
              </h4>
              <p className="text-sm text-slate-600 mt-1">
                Verified securely via Razorpay HMAC-SHA256 signature verification.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-left space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Receipt Number</span>
                <span className="font-mono font-bold text-slate-900">
                  {confirmation.receiptNumber}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Appointment Code</span>
                <span className="font-mono font-bold text-slate-900">
                  {confirmation.appointmentCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Razorpay Payment ID</span>
                <span className="font-mono text-slate-700">{confirmation.paymentId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Amount Paid</span>
                <span className="font-bold text-emerald-700">
                  {formatCurrency(Number(doctor.consultation_fee))}
                </span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-full rounded-2xl bg-sky-600 py-3 text-sm font-bold text-white hover:bg-sky-700 cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handlePayAndBook} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Consultation Mode
              </label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setConsultationType('video')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer ${
                    consultationType === 'video'
                      ? 'border-sky-600 bg-sky-50 text-sky-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Video className="h-4 w-4" />
                  Video Consultation
                </button>
                <button
                  type="button"
                  onClick={() => setConsultationType('in_person')}
                  className={`flex items-center justify-center gap-2 rounded-2xl border p-3 text-xs font-bold transition cursor-pointer ${
                    consultationType === 'in_person'
                      ? 'border-sky-600 bg-sky-50 text-sky-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Building2 className="h-4 w-4" />
                  In-Person Clinic
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Preferred Date & Time
              </label>
              <div className="relative">
                <Calendar className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="datetime-local"
                  required
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Symptoms / Reason for Visit
              </label>
              <textarea
                rows={3}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="Briefly describe symptoms or questions for the doctor..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-sky-500 focus:outline-none"
              />
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-700">
                <span className="flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-sky-600" />
                  Doctor Consultation Fee
                </span>
                <span className="font-display text-base font-extrabold text-slate-900">
                  {formatCurrency(Number(doctor.consultation_fee))}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                Server-verified Razorpay checkout. Receipt issued immediately upon verification.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-bold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
              >
                {processing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4" />
                )}
                {processing
                  ? 'Opening Razorpay...'
                  : `Pay ${formatCurrency(Number(doctor.consultation_fee))} & Book`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
