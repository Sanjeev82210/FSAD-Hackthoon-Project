import axios from 'axios';

const API_URL = 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Intercept requests to add the JWT token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// --- AUTHENTICATION ---
export const loginUser = async (credentials: any) => {
  const response = await api.post('/auth/login', credentials);
  if (response.data.token) {
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('user', JSON.stringify(response.data.user));
  }
  return response.data;
};

export const registerUser = async (userData: any) => {
  const response = await api.post('/auth/register', userData);
  return response.data;
};

export const logoutUser = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
};

// --- DOCTORS ---
export const getDoctors = async () => {
  const response = await api.get('/doctors');
  return response.data;
};

export const getDepartments = async () => {
  const response = await api.get('/departments');
  return response.data;
};

// --- APPOINTMENTS ---
export const getAvailableSlots = async (doctorId: number, date: string) => {
  const response = await api.get(`/slots/${doctorId}/${date}`);
  return response.data;
};

export const bookAppointment = async (patientId: number, doctorId: number, slotId: number) => {
  const response = await api.post('/appointments', {
    patientId,
    doctorId,
    slotId,
  });
  return response.data;
};

export const rescheduleAppointment = async (appointmentId: number, newSlotId: number) => {
  const response = await api.put(`/appointments/${appointmentId}/reschedule`, {
    newSlotId,
  });
  return response.data;
};

export const getPatientAppointments = async (patientId: number) => {
  const response = await api.get(`/appointments/patient/${patientId}`);
  return response.data;
};

export const getDoctorAppointments = async (doctorId: number) => {
  const response = await api.get(`/appointments/doctor/${doctorId}`);
  return response.data;
};

export const updateAppointmentStatus = async (appointmentId: number, status: string) => {
  const response = await api.put(`/appointments/${appointmentId}/status`, { status });
  return response.data;
};

export const cancelAppointment = async (appointmentId: number) => {
  const response = await api.put(`/appointments/${appointmentId}/cancel`);
  return response.data;
};


// --- ADMIN STATS ---
export const getAdminStats = async () => {
  const response = await api.get('/admin/stats');
  return response.data;
};

export const getAdminAppointments = async () => {
  const response = await api.get('/admin/appointments');
  return response.data;
};
