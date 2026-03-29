import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request interceptor: attach JWT to every request ──────────────────────────
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// ── Response interceptor: auto-logout on 401 (expired token) ──────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ─── AUTH ─────────────────────────────────────────────────────────────────────
export const loginUser = async (credentials: { email: string; password: string }) => {
  const response = await api.post('/auth/login', credentials);
  if (response.data.token) {
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('user', JSON.stringify(response.data.user));
  }
  return response.data;
};

export const registerUser = async (userData: {
  name: string;
  email: string;
  password: string;
  roleName: string;
  phone?: string;
  specialisation?: string;
}) => {
  const response = await api.post('/auth/register', userData);
  return response.data;
};

export const logoutUser = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

// ─── PROFILE ──────────────────────────────────────────────────────────────────
export const getProfile = async () => {
  const response = await api.get('/profile');
  return response.data;
};

export const updateProfile = async (data: {
  name?: string;
  phone?: string;
  date_of_birth?: string;
  specialisation?: string;
  bio?: string;
  consultation_fee?: number;
  experience_years?: number;
}) => {
  const response = await api.put('/profile', data);
  return response.data;
};

export const updatePassword = async (currentPassword: string, newPassword: string) => {
  const response = await api.put('/profile/password', { currentPassword, newPassword });
  return response.data;
};

// ─── DOCTORS ──────────────────────────────────────────────────────────────────
export const getDoctors = async (params?: { search?: string; department?: string }) => {
  const response = await api.get('/doctors', { params });
  return response.data;
};

export const getDepartments = async () => {
  const response = await api.get('/departments');
  return response.data;
};

// ─── SLOTS & LEAVES ───────────────────────────────────────────────────────────
export const getAvailableSlots = async (doctorId: number, date: string) => {
  const response = await api.get(`/slots/${doctorId}/${date}`);
  return response.data;
};

export const markDoctorLeave = async (leave_date: string, reason?: string) => {
  const response = await api.post('/doctor/leaves', { leave_date, reason: reason || '' });
  return response.data;
};

export const getDoctorLeaves = async () => {
  const response = await api.get('/doctor/leaves');
  return response.data;
};

export const deleteDoctorLeave = async (id: number) => {
  const response = await api.delete(`/doctor/leaves/${id}`);
  return response.data;
};

// ─── APPOINTMENTS ─────────────────────────────────────────────────────────────
export const bookAppointment = async (doctorId: number, slotId: number) => {
  const response = await api.post('/appointments', { doctorId, slotId });
  return response.data;
};

export const getPatientAppointments = async (patientId: number) => {
  const response = await api.get(`/appointments/patient/${patientId}`);
  return response.data;
};

export const getDoctorAppointments = async () => {
  const response = await api.get('/appointments/doctor');
  return response.data;
};

export const cancelAppointment = async (appointmentId: number) => {
  const response = await api.put(`/appointments/${appointmentId}/cancel`);
  return response.data;
};

export const rescheduleAppointment = async (appointmentId: number, newSlotId: number) => {
  const response = await api.put(`/appointments/${appointmentId}/reschedule`, { newSlotId });
  return response.data;
};

export const updateAppointmentStatus = async (appointmentId: number, status: string) => {
  const response = await api.put(`/appointments/${appointmentId}/status`, { status });
  return response.data;
};

export const updateAppointmentDetails = async (id: number, data: {
  status?: string;
  priority?: string;
  notes?: string;
  prescription?: string;
}) => {
  const response = await api.put(`/appointments/${id}/status`, data);
  return response.data;
};

// ─── ADMIN ────────────────────────────────────────────────────────────────────
export const getAdminStats = async () => {
  const response = await api.get('/admin/stats');
  return response.data;
};

export const getAdminAppointments = async (params?: { status?: string; limit?: number }) => {
  const response = await api.get('/admin/appointments', { params });
  return response.data;
};

export const getPendingDoctors = async () => {
  const response = await api.get('/admin/pending-doctors');
  return response.data;
};

export const getAllDoctors = async () => {
  const response = await api.get('/admin/all-doctors');
  return response.data;
};

export const approveDoctor = async (id: number, departmentId: number) => {
  const response = await api.put(`/admin/approve-doctor/${id}`, { departmentId });
  return response.data;
};

export const rejectDoctor = async (id: number) => {
  const response = await api.put(`/admin/reject-doctor/${id}`);
  return response.data;
};

export const createDepartment = async (data: { name: string; description?: string }) => {
  const response = await api.post('/admin/departments', data);
  return response.data;
};

export const updateDepartment = async (id: number, data: { name: string; description?: string }) => {
  const response = await api.put(`/admin/departments/${id}`, data);
  return response.data;
};

export const deleteDepartment = async (id: number) => {
  const response = await api.delete(`/admin/departments/${id}`);
  return response.data;
};

export const assignDoctorDepartment = async (doctorId: number, departmentId: number | null) => {
  const response = await api.put(`/admin/doctors/${doctorId}/department`, { departmentId });
  return response.data;
};

export const generateDoctorSlots = async (
  doctorId: number,
  data: { date: string; startTime: string; endTime: string; duration: number }
) => {
  const response = await api.post(`/admin/doctors/${doctorId}/generate-slots`, data);
  return response.data;
};

export const getAppointmentLogs = async (limit = 20, offset = 0) => {
  const response = await api.get(`/admin/appointment-logs?limit=${limit}&offset=${offset}`);
  return response.data;
};
