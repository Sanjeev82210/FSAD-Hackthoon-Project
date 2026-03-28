import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import AppLayout from "@/components/AppLayout";
import FindDoctors from "@/pages/FindDoctors";
import MyAppointments from "@/pages/MyAppointments";
import DoctorSchedule from "@/pages/DoctorSchedule";
import AdminDashboard from "@/pages/AdminDashboard";
import AdminDoctors from "@/pages/AdminDoctors";
import AdminDepartments from "@/pages/AdminDepartments";
import NotFound from "@/pages/NotFound";
import Login from "@/pages/Login";
import PatientProfile from "@/pages/PatientProfile";
import DoctorProfile from "@/pages/DoctorProfile";
import PrescriptionHistory from "@/pages/PrescriptionHistory";

const queryClient = new QueryClient();

function AppRoutes() {
  const { role, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          <p className="text-sm text-muted-foreground">Loading CareConnect…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <AppLayout>
      <Routes>
        <Route path="/login" element={<Navigate to="/" replace />} />

        {/* ── Patient Routes ─────────────────────────────────── */}
        {role === 'patient' && (
          <>
            <Route path="/"                element={<FindDoctors />} />
            <Route path="/my-appointments" element={<MyAppointments />} />
            <Route path="/prescriptions"   element={<PrescriptionHistory />} />
            <Route path="/profile"         element={<PatientProfile />} />
          </>
        )}

        {/* ── Doctor Routes ──────────────────────────────────── */}
        {role === 'doctor' && (
          <>
            <Route path="/"                element={<DoctorSchedule />} />
            <Route path="/doctor-schedule" element={<DoctorSchedule />} />
            <Route path="/doctor-profile"  element={<DoctorProfile />} />
          </>
        )}

        {/* ── Admin Routes ───────────────────────────────────── */}
        {role === 'admin' && (
          <>
            <Route path="/"                 element={<AdminDashboard />} />
            <Route path="/admin"            element={<AdminDashboard />} />
            <Route path="/admin/doctors"    element={<AdminDoctors />} />
            <Route path="/admin/departments"element={<AdminDepartments />} />
          </>
        )}

        <Route path="*" element={<NotFound />} />
      </Routes>
    </AppLayout>
  );
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
