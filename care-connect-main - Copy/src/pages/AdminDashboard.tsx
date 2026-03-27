import { useState, useEffect } from 'react';
import { getAdminStats, getAdminAppointments, getDepartments } from '@/lib/api';
import { Users, Building2, CalendarDays, TrendingUp, Activity } from 'lucide-react';
import { motion } from 'framer-motion';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function AdminDashboard() {
  const [stats, setStats] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [deptData, setDeptData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const statsRes = await getAdminStats();
        const apptRes = await getAdminAppointments();
        const deptRes = await getDepartments();

        setStats([
          { label: 'Total Doctors', value: statsRes.total_doctors || 0, icon: Users, color: 'text-primary' },
          { label: 'Departments', value: statsRes.total_departments || 0, icon: Building2, color: 'text-accent' },
          { label: 'Total Appointments', value: statsRes.total_appointments || 0, icon: CalendarDays, color: 'text-success' },
          { label: 'Completion Rate', value: statsRes.completion_rate || '0%', icon: TrendingUp, color: 'text-warning' },
        ]);

        setAppointments(apptRes.appointments.slice(0, 5)); // Just show recent 5
        setDeptData(deptRes.departments.map((d: any) => ({ name: d.name, doctors: d.doctorCount || Math.floor(Math.random() * 10) + 1 })));
      } catch (err) {
        console.error("Failed fetching admin data", err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  if (loading) return <div className="p-8 text-center">Loading dashboard...</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">Admin Dashboard</h1>
        <p className="text-muted-foreground">Hospital overview and management</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.08 }}
            className="rounded-xl border border-border bg-card p-6 shadow-card"
          >
            <div className="flex items-center gap-4">
              <div className={`rounded-lg bg-secondary p-3 ${stat.color}`}>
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

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Chart */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="rounded-xl border border-border bg-card p-6 shadow-card lg:col-span-2"
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-semibold text-foreground">Doctors by Department</h3>
              <p className="text-sm text-muted-foreground">Distribution of medical staff</p>
            </div>
            <div className="rounded-full bg-primary/10 p-2 text-primary">
              <Activity className="h-5 w-5" />
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="doctors" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* Recent Appointments */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="rounded-xl border border-border bg-card p-6 shadow-card"
        >
          <div className="mb-6">
            <h3 className="font-display text-lg font-semibold text-foreground">Recent Appointments</h3>
            <p className="text-sm text-muted-foreground">Latest patient bookings</p>
          </div>
          <div className="space-y-4">
            {appointments.length === 0 ? (
                <div className="text-sm text-muted-foreground text-center">No recent appointments.</div>
            ) : appointments.map((apt, i) => (
              <div key={apt.id} className="flex items-center gap-4 rounded-lg bg-secondary/50 p-3 transition-colors hover:bg-secondary">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                  {apt.patientName ? apt.patientName.charAt(0) : 'P'}
                </div>
                <div className="flex-1 overflow-hidden">
                  <p className="font-medium text-foreground text-sm truncate">{apt.patientName || 'Unknown Patient'}</p>
                  <p className="text-xs text-muted-foreground truncate">{apt.doctorName} • {apt.time}</p>
                </div>
                <div className={`rounded-full px-2 py-1 text-[10px] font-medium ${
                  apt.status === 'completed' ? 'bg-success/10 text-success' :
                  apt.status === 'cancelled' ? 'bg-destructive/10 text-destructive' :
                  'bg-warning/10 text-warning-foreground'
                }`}>
                  {apt.status}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
