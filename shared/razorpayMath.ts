export interface CommissionBreakdown {
  consultationFee: number;
  amountPaise: number;
  commissionRate: number;
  commissionAmount: number;
  doctorEarnings: number;
}

export function calculateCommissionBreakdown(
  consultationFee: number,
  commissionRate: number
): CommissionBreakdown {
  const safeFee = Math.max(0, Number(consultationFee) || 0);
  const safeRate = Math.min(50, Math.max(0, Number(commissionRate) || 0));

  const commissionAmount = Number(((safeFee * safeRate) / 100).toFixed(2));
  const doctorEarnings = Number((safeFee - commissionAmount).toFixed(2));
  const amountPaise = Math.round(safeFee * 100);

  return {
    consultationFee: Number(safeFee.toFixed(2)),
    amountPaise,
    commissionRate: Number(safeRate.toFixed(2)),
    commissionAmount,
    doctorEarnings,
  };
}

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `₹${amount.toFixed(2)}`;
  }
}
