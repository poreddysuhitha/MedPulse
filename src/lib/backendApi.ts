import { supabase } from './supabase';
import {
  analyzeConsultationText,
  classifyEmergencyText,
  type ConsultationTriageResult,
  type EmergencyTriageResult,
} from '../../shared/clinicalTriage';

const backendMode = (import.meta.env.VITE_BACKEND_MODE as string | undefined)?.trim() || 'edge';
const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';

async function getAccessToken(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) {
    throw new Error('You must be signed in to perform this action.');
  }
  return token;
}

async function callLocalApi<T>(path: string, body: unknown): Promise<T> {
  const token = await getAccessToken();
  const url = `${apiBaseUrl}${path}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

async function callEdgeFunction<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, {
    body: body as Record<string, unknown>,
  });
  if (error) {
    throw new Error(error.message || `Edge Function ${name} failed`);
  }
  if (data && typeof data === 'object' && 'error' in data && (data as { error?: string }).error) {
    throw new Error((data as { error: string }).error);
  }
  return data as T;
}

export interface CreateOrderRequest {
  doctor_id: string;
  scheduled_at: string;
  consultation_type: 'video' | 'in_person' | 'voice_followup';
  symptoms_summary: string;
  source_request_id?: string | null;
}

export interface CreateOrderResponse {
  key_id: string;
  order_id: string;
  amount_paise: number;
  currency: string;
  fee: number;
  commission_rate: number;
  appointment_id: string;
  appointment_code: string;
  payment_id: string;
  receipt_number: string;
  doctor_name: string;
  specialization: string;
  prefill: {
    name: string;
    email: string;
    contact: string;
  };
}

export interface VerifyPaymentRequest {
  action?: 'verify' | 'fail';
  appointment_id: string;
  razorpay_order_id: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
  failure_reason?: string;
}

export interface VerifyPaymentResponse {
  verified: boolean;
  receipt_number?: string;
  payment_id?: string;
  appointment_id?: string;
  paid_at?: string;
  payment_method?: string;
  status?: string;
}

export async function createRazorpayOrder(payload: CreateOrderRequest): Promise<CreateOrderResponse> {
  if (backendMode === 'local') {
    return callLocalApi<CreateOrderResponse>('/api/razorpay/create-order', payload);
  }
  return callEdgeFunction<CreateOrderResponse>('razorpay-create-order', payload);
}

export async function verifyRazorpayPayment(
  payload: VerifyPaymentRequest
): Promise<VerifyPaymentResponse> {
  if (backendMode === 'local') {
    return callLocalApi<VerifyPaymentResponse>('/api/razorpay/verify-payment', payload);
  }
  return callEdgeFunction<VerifyPaymentResponse>('razorpay-verify-payment', payload);
}

export async function runAiTriage(
  text: string,
  mode: 'consultation'
): Promise<ConsultationTriageResult>;
export async function runAiTriage(
  text: string,
  mode: 'emergency'
): Promise<EmergencyTriageResult>;
export async function runAiTriage(
  text: string,
  mode: 'consultation' | 'emergency'
): Promise<ConsultationTriageResult | EmergencyTriageResult> {
  try {
    if (backendMode === 'local') {
      return await callLocalApi('/api/ai/triage', { text, mode });
    }
    return await callEdgeFunction('ai-triage', { text, mode });
  } catch {
    // Deterministic clinical NLP analyzer provides reliable fallback when Edge Function is not yet deployed
    return mode === 'emergency' ? classifyEmergencyText(text) : analyzeConsultationText(text);
  }
}
