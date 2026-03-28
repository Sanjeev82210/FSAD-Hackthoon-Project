import { useState, useEffect, useCallback } from 'react';
import { getAdminStats, getAdminAppointments, getAppointmentLogs } from '@/lib/api';
import { Users, Building2, CalendarDays, TrendingUp, Activity, Clock, CheckCircle, XCircle, UserCheck, RefreshCw, History } from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, Legend
} from 'recharts'; // BUG-20 FIX: removed unused PieChart, Pie, Cell

const CHART_COLORS = ['#0d9488', '#0891b2', '#7c3aed', '#dc2626', '#ea580c', '#16a34a'];

interface AdminStats {
  total_doctors: number;
  total_patients: number;
  total_appointments: number;
  completion_rate: string;
  pending_approvals: number;
  appointmentsPerDay?: { day_label?: string; date?: string; count: number }[];
  deptStats?: { name: string; doctors: number; appointments: number }[];
}

interface AppointmentRow {
  id: number;
  patientName?: string;
  doctorName?: string;
  department?: string;
  date: string;
  time: string;
  status: string;
}

interface LogEntry {
  id: number;
  action: string;
  details: string;
  performed_at: string;
  performed_by_name: string;
  role: string;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload?.length) {
    return (
      <div className="rounded-lg border border-border bg-card px-3 py-2 shadow-elevated text-sm">
        <p className="font-semibold text-foreground">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} style={{ color: p.color }} className="text-xs">
            {p.name}: {p.value}
          </p>
        ))}
      </div>
    );
  }
  return null;
};

export default function AdminDashboard() {
  const [statsData, setStatsData] = useState<AdminStats | null>(null);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [apptPerDay, setApptPerDay] = useState<{ name: string; appointments: number }[]>([]);
  const [deptData, setDeptData] = useState<{ name: string; doctors: number; appointments: number }[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
      try {
        const [statsRes, apptRes, logsRes] = await Promise.all([
          getAdminStats(),
          getAdminAppointments({ limit: 6 }),
          getAppointmentLogs(10)
        ]);

        setStatsData(statsRes);
        setAppointments(apptRes.appointments || []);
        setLogs(logsRes.logs || []);

        // Appointments per day chart
        if (statsRes.appointmentsPerDay?.length > 0) {
          setApptPerDay(statsRes.appointmentsPerDay.map((d: any) => ({
            name: d.day_label || d.date?.slice(5), // e.g. "Mon" or "03-24"
            appointments: Number(d.count)
          })));
        }

        // Department chart
        if (statsRes.deptStats?.length > 0) {
          setDeptData(statsRes.deptStats.map((d: any) => ({
            name: d.name,
            doctors: Number(d.doctors),
            appointments: Number(d.appointments)
          })));
        }
      } catch (err) {
        console.error('Failed fetching admin data', err);
      } finally {
        setLoading(false);
      }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 rounded-xl border border-border bg-card animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const stats = [
    {
      label: 'Approved Doctors',
      value: statsData?.total_doctors ?? 0,
      icon: Users,
      color: 'text-teal-600',
      bg: 'bg-teal-50',
      border: 'border-teal-100',
    },
    {
      label: 'Total Patients',
      value: statsData?.total_patients ?? 0,
      icon: UserCheck,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
      border: 'border-blue-100',
    },
    {
      label: 'Total Appointments',
      value: statsData?.total_appointments ?? 0,
      icon: CalendarDays,
      color: 'text-violet-600',
      bg: 'bg-violet-50',
      border: 'border-violet-100',
    },
    {
      label: 'Completion Rate',
      value: statsData?.completion_rate ?? '0%',
      icon: TrendingUp,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
      border: 'border-emerald-100',
    },
  ];

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      completed: 'bg-success/10 text-success',
      cancelled: 'bg-destructive/10 text-destructive',
      scheduled: 'bg-accent/10 text-accent',
      rescheduled: 'bg-warning/10 text-warning-foreground',
    };
    return map[status] || 'bg-muted text-muted-foreground';
  };

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Admin Dashboard</h1>
          <p className="text-muted-foreground">Hospital overview and real-time analytics</p>
        </div>
        <div className="flex items-center gap-3">
          {statsData?.pending_approvals > 0 && (
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              className="flex items-center gap-2 rounded-full bg-warning/10 border border-warning/20 px-4 py-2 text-sm font-medium text-warning-foreground"
            >
              <Clock className="h-4 w-4" />
              {statsData.pending_approvals} doctor{statsData.pending_approvals > 1 ? 's' : ''} pending approval
            </motion.div>
          )}
          <Button variant="outline" size="sm" onClick={fetchData} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className={`rounded-xl border ${stat.border} bg-card p-6 shadow-card`}
          >
            <div className="flex items-center gap-4">
              <div className={`rounded-xl ${stat.bg} p-3 ${stat.color}`}>
                <stat.icon className="h-6 w-6" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                <p className="font-display text-2xl font-bold text-foreground">{stat.value}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Appointments per Day — Line Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-xl border border-border bg-card p-6 shadow-card"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">Appointments Per Day</h3>
              <p className="text-xs text-muted-foreground">Last 7 days activity</p>
            </div>
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="h-[220px] w-full">
            {apptPerDay.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={apptPerDay} margin={{ top: 5, right: 10, left: -30, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line
                    type="monotone"
                    dataKey="appointments"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    dot={{ fill: '#0d9488', strokeWidth: 2, r: 4 }}
                    activeDot={{ r: 6, fill: '#0d9488' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No appointment data for the past 7 days
              </div>
            )}
          </div>
        </motion.div>

        {/* Doctors by Department — Bar Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-xl border border-border bg-card p-6 shadow-card"
        >
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-display text-base font-semibold text-foreground">Departments Overview</h3>
              <p className="text-xs text-muted-foreground">Doctors & appointments by department</p>
            </div>
            <div className="rounded-full bg-accent/10 p-2 text-accent">
              <Building2 className="h-4 w-4" />
            </div>
          </div>
          <div className="h-[220px] w-full">
            {deptData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData} margin={{ top: 5, right: 10, left: -30, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} dy={8} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                  <Bar dataKey="doctors" name="Doctors" fill="#0d9488" radius={[4, 4, 0, 0]} maxBarSize={36} />
                  <Bar dataKey="appointments" name="Appointments" fill="#0891b2" radius={[4, 4, 0, 0]} maxBarSize={36} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No department data available
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Recent Appointments Table */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="rounded-xl border border-border bg-card shadow-card overflow-hidden"
      >
        <div className="p-6 border-b border-border">
          <h3 className="font-display text-base font-semibold text-foreground">Recent Appointments</h3>
          <p className="text-xs text-muted-foreground mt-0.5">Latest 6 bookings across all doctors</p>
        </div>
        <div className="overflow-x-auto">
          {appointments.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">No appointments yet</div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-secondary/50">
                <tr>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Patient</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Doctor</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Department</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date & Time</th>
                  <th className="text-left px-6 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {appointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-secondary/30 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                          {apt.patientName?.charAt(0) || 'P'}
                        </div>
                        <span className="font-medium text-foreground truncate max-w-[140px]" title={apt.patientName}>
                          {apt.patientName || '—'}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-foreground max-w-[140px] truncate" title={apt.doctorName}>{apt.doctorName || '—'}</td>
                    <td className="px-6 py-4 text-muted-foreground">{apt.department || '—'}</td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {apt.date} <span className="text-primary font-medium">{apt.time}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusBadge(apt.status)}`}>
                        {apt.status === 'completed' && <CheckCircle className="h-3 w-3" />}
                        {apt.status === 'cancelled' && <XCircle className="h-3 w-3" />}
                        {apt.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </motion.div>

      {/* Appointment Activity Log */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65 }}
        className="rounded-xl border border-border bg-card shadow-card overflow-hidden"
      >
        <div className="p-6 border-b border-border flex items-center justify-between">
          <div>
            <h3 className="font-display text-base font-semibold text-foreground flex items-center gap-2">
              <History className="h-4 w-4 text-primary" />
              Activity Log
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">Recent appointment actions across all users</p>
          </div>
        </div>
        <div className="p-4">
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No activity yet</p>
          ) : (
            <div className="relative pl-5 space-y-4">
              <div className="absolute left-2 top-0 bottom-0 w-px bg-border" />
              {logs.map((log, i) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.04 }}
                  className="relative flex gap-3"
                >
                  {/* Timeline dot */}
                  <div className={`absolute -left-[17px] flex h-4 w-4 items-center justify-center rounded-full border-2 border-background ${
                    log.action === 'created'        ? 'bg-success' :
                    log.action === 'cancelled'      ? 'bg-destructive' :
                    log.action === 'completed'      ? 'bg-primary' :
                    log.action === 'rescheduled'    ? 'bg-warning' : 'bg-muted-foreground'
                  }`} />
                  <div className="flex-1 min-w-0 rounded-lg border border-border bg-secondary/30 px-3 py-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-foreground capitalize">
                        {log.action.replace('_', ' ')} by {log.performed_by_name}
                        <span className="ml-1.5 text-[10px] font-normal text-muted-foreground uppercase tracking-wider">({log.role})</span>
                      </p>
                      <time className="text-[10px] text-muted-foreground flex-shrink-0">
                        {new Date(log.performed_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </time>
                    </div>
                    {log.details && <p className="text-xs text-muted-foreground mt-0.5 truncate">{log.details}</p>}
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
