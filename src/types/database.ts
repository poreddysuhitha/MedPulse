export type UserRole = 'patient' | 'doctor' | 'admin';

export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface DoctorProfile {
  id: string;
  specialization: string;
  qualifications: string;
  license_number: string;
  experience_years: number;
  consultation_fee: number;
  bio: string | null;
  clinic_address: string | null;
  city: string | null;
  languages: string[];
  verification_status: VerificationStatus;
  verification_notes: string | null;
  verified_by: string | null;
  verified_at: string | null;
  is_available: boolean;
  last_status_change: string;
  rating: number;
  total_consultations: number;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone' | 'avatar_url'>;
}

export interface PublicDoctor {
  id: string;
  full_name: string;
  avatar_url: string | null;
  specialization: string;
  qualifications: string;
  license_number: string;
  experience_years: number;
  consultation_fee: number;
  bio: string | null;
  clinic_address: string | null;
  city: string | null;
  languages: string[];
  verification_status: VerificationStatus;
  is_available: boolean;
  last_status_change: string;
  rating: number;
  total_consultations: number;
}

export interface MedicationItem {
  name: string;
  dosage: string;
  frequency: string;
}

export interface HealthPassport {
  id: string;
  patient_id: string;
  passport_code: string;
  date_of_birth: string | null;
  gender: string | null;
  blood_group: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  address: string | null;
  existing_conditions: string[];
  allergies: string[];
  previous_medical_history: string | null;
  current_medications: MedicationItem[];
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relation: string | null;
  is_complete: boolean;
  created_at: string;
  updated_at: string;
  profiles?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
}

export interface PlatformSettings {
  id: number;
  commission_rate: number;
  currency: string;
  emergency_hotline: string;
  updated_by: string | null;
  updated_at: string;
}

export interface Appointment {
  id: string;
  appointment_code: string;
  patient_id: string;
  doctor_id: string;
  scheduled_at: string;
  duration_minutes: number;
  consultation_type: 'video' | 'in_person' | 'voice_followup';
  symptoms_summary: string | null;
  doctor_notes: string | null;
  prescription: string | null;
  status: 'pending_payment' | 'requested' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'rejected';
  consultation_fee: number;
  commission_rate: number;
  commission_amount: number;
  doctor_earnings: number;
  payment_status: 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';
  source_request_id: string | null;
  created_at: string;
  updated_at: string;
  patient?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
  doctor?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'> & {
    doctor_profiles?: Pick<DoctorProfile, 'specialization' | 'qualifications' | 'clinic_address' | 'is_available'>;
  };
}

export interface PaymentRecord {
  id: string;
  receipt_number: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount: number;
  currency: string;
  commission_rate: number;
  commission_amount: number;
  doctor_earnings: number;
  status: 'created' | 'paid' | 'failed' | 'refunded';
  payment_method: string | null;
  failure_reason: string | null;
  paid_at: string | null;
  created_at: string;
  appointments?: Pick<Appointment, 'appointment_code' | 'scheduled_at' | 'consultation_type'>;
  patient?: Pick<Profile, 'full_name' | 'email'>;
  doctor?: Pick<Profile, 'full_name'>;
}

export interface ConsultationRequest {
  id: string;
  request_code: string;
  patient_id: string;
  raw_transcript: string;
  confirmed_text: string;
  audio_duration_seconds: number | null;
  identified_concern: string;
  identified_specialization: string;
  urgency_level: 'routine' | 'priority' | 'urgent';
  ai_confidence: number;
  ai_summary: string | null;
  recommended_actions: string[];
  status: 'open' | 'accepted' | 'in_progress' | 'completed' | 'cancelled' | 'expired';
  accepted_by_doctor_id: string | null;
  accepted_at: string | null;
  doctor_notes: string | null;
  prescription: string | null;
  notified_doctor_ids: string[];
  created_at: string;
  updated_at: string;
  patient?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
  accepted_doctor?: Pick<Profile, 'id' | 'full_name'>;
}

export interface ConsultationRequestTarget {
  id: string;
  request_id: string;
  doctor_id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled_by_other' | 'expired';
  responded_at: string | null;
  created_at: string;
  consultation_requests?: ConsultationRequest;
}

export interface NearbyHospital {
  name: string;
  address: string;
  distanceKm: number | null;
  phone?: string;
  latitude: number;
  longitude: number;
  mapsUrl: string;
}

export interface EmergencyRequest {
  id: string;
  sos_code: string;
  patient_id: string;
  description_text: string;
  input_mode: 'voice' | 'text' | 'quick_trigger';
  emergency_category: string;
  severity: 'high' | 'critical';
  latitude: number | null;
  longitude: number | null;
  location_address: string | null;
  location_permission_granted: boolean;
  nearby_hospitals: NearbyHospital[];
  emergency_contact_notified: boolean;
  emergency_contact_snapshot: {
    name?: string | null;
    phone?: string | null;
    relation?: string | null;
  } | null;
  status: 'active' | 'accepted' | 'dispatched' | 'resolved' | 'cancelled';
  assigned_doctor_id: string | null;
  accepted_at: string | null;
  resolved_at: string | null;
  resolution_notes: string | null;
  notified_doctor_ids: string[];
  created_at: string;
  updated_at: string;
  patient?: Pick<Profile, 'id' | 'full_name' | 'email' | 'phone'>;
  assigned_doctor?: Pick<Profile, 'id' | 'full_name' | 'phone'>;
}

export interface NotificationItem {
  id: string;
  recipient_id: string;
  sender_id: string | null;
  type: string;
  title: string;
  message: string;
  priority: 'normal' | 'high' | 'critical';
  related_entity_type: string | null;
  related_entity_id: string | null;
  metadata: Record<string, unknown>;
  is_read: boolean;
  is_dismissed: boolean;
  created_at: string;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  recipient_id: string;
  context_type: 'admin_direct' | 'consultation' | 'appointment' | 'emergency';
  context_id: string | null;
  subject: string | null;
  body: string;
  is_read: boolean;
  created_at: string;
  sender?: Pick<Profile, 'id' | 'full_name' | 'role'>;
  recipient?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}
