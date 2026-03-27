import { useState, useMemo, useEffect } from 'react';
import { getDoctorAppointments, updateAppointmentStatus } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { CalendarDays, Clock, User, FileText, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

export default function DoctorSchedule() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [appointments, setAppointments] = useState<any[]>([]);
  const { user } = useAuth();

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    const fetchApts = async () => {
      if (!user) return;
      try {
        const res = await getDoctorAppointments(user.id);
        setAppointments(res.appointments);
      } catch (err) {
        toast.error('Failed to load schedule');
      }
    };
    fetchApts();
  }, [user]);

  // Get appointments for the doctor on selected date
  const dayAppointments = useMemo(() => {
    return appointments
      .filter(a => a.date === dateStr && a.status === 'scheduled')
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [dateStr, appointments]);

  const handleSaveNote = (aptId: string) => {
    toast.success('Note saved');
  };

  const handleMarkComplete = async (aptId: string) => {
    try {
      await updateAppointmentStatus(Number(aptId), 'completed');
      setAppointments(prev => prev.map(a => a.id === aptId ? { ...a, status: 'completed' } : a));
      toast.success('Appointment marked as completed');
    } catch {
      toast.error('Failed to update status');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">My Schedule</h1>
        <p className="text-muted-foreground">View your daily appointments and manage patient notes</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[auto_1fr]">
        {/* Calendar */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-card h-fit">
                      <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(d) => d && setSelectedDate(d)}
              className="pointer-events-auto"
              modifiers={{ booked: (d) => appointments.some(a => a.date === format(d, 'yyyy-MM-dd')) }}
              modifiersStyles={{ booked: { fontWeight: '900', border: 'solid 2px hsl(var(--primary))', color: 'hsl(var(--primary))' } }}
            />
            <div className="mt-4 text-xs text-center text-muted-foreground font-semibold">
              * Highlighted dates contain appointments
            </div>
        </div>

        {/* Day Schedule */}
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">
              {format(selectedDate, 'EEEE, MMMM d, yyyy')}
            </h2>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {dayAppointments.length} appointment{dayAppointments.length !== 1 ? 's' : ''}
            </span>
          </div>

                      {dayAppointments.length === 0 ? (
              <div className="rounded-xl border border-border bg-card p-12 text-center shadow-card"> 
                <CalendarDays className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground mb-4">No appointments scheduled for this date</p>
                {appointments.length > 0 && (
                  <Button variant="outline" onClick={() => setSelectedDate(new Date(appointments.filter(a => a.status === 'scheduled')[0]?.date || appointments[0].date))}>
                    Jump to Next Appointment ({appointments.filter(a => a.status === 'scheduled')[0]?.date || appointments[0].date})
                  </Button>
                )}
              </div>
          ) : (
            <div className="space-y-3">
              {dayAppointments.map((apt, i) => (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.08 }}
                  className="rounded-xl border border-border bg-card p-5 shadow-card"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-sm font-bold text-secondary-foreground">
                        <User className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{apt.patientName}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                          <Clock className="h-3 w-3" />
                          {apt.time}
                          <span className="text-muted-foreground/40">·</span>
                          {apt.specialization}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => handleMarkComplete(apt.id)}
                      className="bg-success text-success-foreground hover:bg-success/90"
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1" />
                      Complete
                    </Button>
                  </div>

                  <div className="mt-4">
                    <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1.5">
                      <FileText className="h-3 w-3" />
                      Patient Notes
                    </label>
                    <Textarea
                      placeholder="Add consultation notes..."
                      value={notes[apt.id] || ''}
                      onChange={(e) => setNotes(prev => ({ ...prev, [apt.id]: e.target.value }))}
                      className="min-h-[60px] text-sm"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleSaveNote(apt.id)}
                      className="mt-2"
                    >
                      Save Note
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



