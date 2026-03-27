import { useState, useEffect } from 'react';
import { getPatientAppointments, cancelAppointment as apiCancelAppointment } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { CalendarDays, Clock, User, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

const statusStyles: Record<string, string> = {
  upcoming: 'bg-accent/10 text-accent',
  scheduled: 'bg-accent/10 text-accent',
  rescheduled: 'bg-accent/10 text-accent',
  completed: 'bg-success/10 text-success',
  cancelled: 'bg-destructive/10 text-destructive',
};

export default function MyAppointments() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const fetchAppointments = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await getPatientAppointments(user.id);
      // Map 'scheduled' or 'rescheduled' from DB to 'upcoming' for tab consistency
      const mapped = data.appointments.map((a: any) => ({
        ...a,
        displayStatus: (a.status === 'scheduled' || a.status === 'rescheduled') ? 'upcoming' : a.status
      }));
      setList(mapped);
    } catch (error) {
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAppointments();
  }, [user]);

  const cancelAppointment = async (id: number) => {
    try {
      await apiCancelAppointment(id);
      setList(prev => prev.map(a => a.id === id ? { ...a, status: 'cancelled', displayStatus: 'cancelled' } : a));
      toast.success('Appointment cancelled successfully');
    } catch (error) {
      toast.error('Failed to cancel appointment');
    }
  };

  const tabs = [
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'completed', label: 'Past' },
    { value: 'cancelled', label: 'Cancelled' },
  ] as const;

  if (loading) {
    return <div className="p-8 text-center text-muted-foreground">Loading appointments...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">My Appointments</h1>
        <p className="text-muted-foreground">Manage your upcoming and past appointments</p>
      </div>

      <Tabs defaultValue="upcoming">
        <TabsList className="bg-secondary">
          {tabs.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="data-[state=active]:bg-card">
              {t.label}
              <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                {list.filter(a => a.displayStatus === t.value).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map(t => (
          <TabsContent key={t.value} value={t.value} className="mt-4 space-y-3">
            {list.filter(a => a.displayStatus === t.value).map((apt, i) => (
              <motion.div
                key={apt.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-card"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-sm font-bold text-primary-foreground">
                    {apt.doctorName.replace('Dr. ', '').split(' ').map((n: string) => n[0]).join('')}
                  </div>
                  <div>
                    <p className="font-semibold text-foreground text-sm">{apt.doctorName}</p>
                    <p className="text-xs text-muted-foreground">{apt.specialization}</p>
                    <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {apt.date}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {apt.time}
                      </span>
                    </div>
                    {apt.notes && (
                      <p className="mt-1.5 text-xs text-muted-foreground italic">Note: {apt.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyles[apt.status] || ''}`}>
                    {apt.status}
                  </span>
                  {apt.displayStatus === 'upcoming' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-destructive hover:text-destructive hover:bg-destructive/10"
                      onClick={() => cancelAppointment(apt.id)}
                    >
                      <XCircle className="h-4 w-4 mr-1" />
                      Cancel
                    </Button>
                  )}
                </div>
              </motion.div>
            ))}
            {list.filter(a => a.displayStatus === t.value).length === 0 && (
              <div className="py-12 text-center text-muted-foreground text-sm">
                No {t.value} appointments
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
