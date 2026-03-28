export type UserRole = "patient" | "doctor" | "admin";

export interface Doctor {
  id: string | number;
  name: string;
  specialization: string;
  specialisation?: string;       // API returns both spellings
  department?: string;
  department_id?: string | number;
  experience?: number;
  fee?: number;
  avatar?: string;
  available?: boolean;
  reviewCount?: number;
  rating?: number;
  nextAvailable?: string;
  email?: string;
  phone?: string;
  is_approved?: boolean;
}

export interface Department {
  id: string | number;
  name: string;
  description?: string;
  icon?: any;
  doctorCount?: number;
}

export interface TimeSlot {
  id: string | number;
  time: string;
  start_time?: string;
  end_time?: string;
  slot_date?: string;
  available: boolean;
  is_booked?: boolean;
}

export interface Appointment {
  id: string | number;
  doctorId?: string | number;
  doctorName?: string;
  patientName?: string;
  patientPhone?: string;
  specialization?: string;
  date: string;
  time: string;
  status: "scheduled" | "completed" | "cancelled" | "rescheduled";
  type?: string;
  priority?: "low" | "medium" | "high" | "urgent";
  notes?: string;
  prescription?: string;
}
