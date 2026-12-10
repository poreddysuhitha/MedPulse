import { describe, expect, it } from 'vitest';
import { calculateCommissionBreakdown } from '../../shared/razorpayMath';
import { computeRazorpaySignature, verifyRazorpaySignature } from '../../server/razorpayVerify';

describe('Razorpay Financial Math & HMAC Verification', () => {
  it('calculates paise, platform commission, and doctor earnings accurately', () => {
    const res = calculateCommissionBreakdown(1000, 15);
    expect(res.amountPaise).toBe(100000);
    expect(res.commissionAmount).toBe(150);
    expect(res.doctorEarnings).toBe(850);
  });

  it('clamps out-of-range commission rates safely', () => {
    const res = calculateCommissionBreakdown(500, 80);
    expect(res.commissionRate).toBe(50);
    expect(res.commissionAmount).toBe(250);
    expect(res.doctorEarnings).toBe(250);
  });

  it('verifies authentic Razorpay HMAC-SHA256 signatures and rejects tampered payloads', () => {
    const secret = 'rzp_test_secret_12345';
    const orderId = 'order_ABC123';
    const paymentId = 'pay_XYZ789';
    const validSig = computeRazorpaySignature(orderId, paymentId, secret);

    expect(verifyRazorpaySignature(orderId, paymentId, validSig, secret)).toBe(true);
    expect(verifyRazorpaySignature(orderId, 'pay_TAMPERED', validSig, secret)).toBe(false);
    expect(verifyRazorpaySignature('order_TAMPERED', paymentId, validSig, secret)).toBe(false);
    expect(verifyRazorpaySignature(orderId, paymentId, validSig, 'wrong_secret')).toBe(false);
    expect(verifyRazorpaySignature('', paymentId, validSig, secret)).toBe(false);
  });
});
