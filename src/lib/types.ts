export interface Profile {
  id: string
  user_id: string
  full_name: string
  phone: string
  address: string
  date_of_birth: string
  gender: 'Male' | 'Female' | 'Other'
  created_at: string
}

export interface Hospital {
  id: string
  name: string
  address: string
  latitude: number
  longitude: number
  phone: string | null
  image_url: string | null
  is_active: boolean
  created_at: string
}

export interface Service {
  id: string
  hospital_id: string
  name: string
  description: string | null
  fee_per_person: number
  avg_duration_minutes: number
  is_active: boolean
  created_at: string
  hospitals?: Hospital
}

export interface Token {
  id: string
  token_number: number
  service_id: string
  booked_by: string
  num_patients: number
  total_fee: number
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  payment_status: 'pending' | 'paid' | 'free' | 'refunded' | 'refund_requested'
  status: 'waiting' | 'called' | 'serving' | 'done' | 'no_show' | 'cancelled' | 'pending_return'
  called_at: string | null
  served_at: string | null
  no_show_at: string | null
  return_eligible_at: string | null
  created_at: string
  services?: Service & { hospitals?: Hospital }
  profiles?: Profile
}

export interface TokenPatient {
  id: string
  token_id: string
  patient_id: string
  created_at: string
  profiles?: Profile
}

export interface RefundRequest {
  id: string
  token_id: string
  requested_by: string
  reason: string | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  tokens?: Token
}

export interface StaffUser {
  id: string
  hospital_id: string
  name: string
  email: string
  role: 'staff' | 'admin'
  created_at: string
  hospitals?: Hospital
}

export interface QueueStatus {
  service_id: string
  service_name: string
  avg_duration_minutes: number
  hospital_id: string
  hospital_name: string
  waiting_count: number
  current_token: number | null
  estimated_wait_minutes: number
}