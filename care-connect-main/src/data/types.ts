export type UserRole = "patient" | "doctor" | "admin";

export interface Doctor {
  id: string | number;
  name: string;
  specialization: string;
  department?: string;
  experience?: number;
  fee?: number;
  avatar?: string;
  available?: boolean;
  reviewCount?: number;
  rating?: number;
  nextAvailable?: string;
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
  available: boolean;
}

export interface Appointment {
  id: string | number;
  doctorId: string | number;
  doctorName?: string;
  patientName?: string;
  specialization?: string;
  date: string;
  time: string;
  status: "scheduled" | "completed" | "cancelled";
  type?: string;
}
