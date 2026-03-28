import { useState, useMemo, useEffect, useCallback } from 'react';
import {
  getDoctorAppointments, updateAppointmentStatus, markDoctorLeave,
  updateAppointmentDetails, getDoctorLeaves, deleteDoctorLeave
} from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { format, parseISO } from 'date-fns';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { CalendarDays, Clock, User, FileText, CheckCircle2, BedDouble, Trash2, AlertCircle, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

const priorityColors: Record<string, string> = {
  normal: 'bg-slate-100 text-slate-600',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

/** Normalize priority string from DB to lowercase */
function normalizePriority(p?: string): string {
  if (!p) return 'normal';
  return p.toLowerCase();
}

export default function DoctorSchedule() {
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [prescriptions, setPrescriptions] = useState<Record<string, string>>({});
  const [noteFields, setNoteFields] = useState<Record<string, string>>({});
  const [priority, setPriority] = useState<Record<string, string>>({});
  const [appointments, setAppointments] = useState<any[]>([]);
  const [leaves, setLeaves] = useState<any[]>([]);
  const [leaveDate, setLeaveDate] = useState<string>('');
  const [leaveReason, setLeaveReason] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  const fetchData = useCallback(async () => {
    if (!user) return;
    try {
      const [aptsRes, leavesRes] = await Promise.all([
        getDoctorAppointments(),
        getDoctorLeaves()
      ]);
      setAppointments(aptsRes.appointments || []);
      setLeaves(leavesRes.leaves || []);
    } catch {
      toast.error('Failed to load schedule data');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Show all non-cancelled appointments for the selected day (not just scheduled)
  const dayAppointments = useMemo(() => {
    return appointments
      .filter(a => a.date === dateStr && a.status !== 'cancelled')
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [dateStr, appointments]);

  const isOnLeave = useMemo(() => {
    return leaves.some(l => l.leave_date === dateStr);
  }, [dateStr, leaves]);

  // Save both prescription AND notes as separate fields
  const handleSaveDetails = async (aptId: string) => {
    try {
      const prescription = prescriptions[aptId] ?? '';
      const notes = noteFields[aptId] ?? '';
      const p = normalizePriority(priority[aptId] || 'normal');
      await updateAppointmentDetails(Number(aptId), { prescription, notes, priority: p });
      toast.success('Notes & priority saved');
    } catch {
      toast.error('Failed to save details');
    }
  };

  const handleMarkLeave = async () => {
    if (!leaveDate) return toast.error('Please select a leave date');
    try {
      const result = await markDoctorLeave(leaveDate, leaveReason);
      toast.success(result.message || `Leave applied for ${leaveDate}`);
      setLeaveDate('');
      setLeaveReason('');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to apply leave');
    }
  };

  const handleCancelLeave = async (leaveId: number, date: string) => {
    try {
      await deleteDoctorLeave(leaveId);
      toast.success(`Leave for ${date} cancelled`);
      setLeaves(prev => prev.filter(l => l.id !== leaveId));
    } catch {
      toast.error('Failed to cancel leave');
    }
  };

  const handleMarkComplete = async (aptId: string | number) => {
    try {
      await updateAppointmentStatus(Number(aptId), 'completed');
      // BUG-15 FIX: use Number() coercion on both sides — apt.id from API is a number,
      // but aptId is passed as string from JSX. Strict === would always be false.
      setAppointments(prev => prev.map(a => Number(a.id) === Number(aptId) ? { ...a, status: 'completed' } : a));
      toast.success('Appointment marked as completed');
    } catch {
      toast.error('Failed to update status');
    }
  };

  if (loading) return <div className="p-8 text-center text-muted-foreground">Loading your schedule...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">My Schedule</h1>
          <p className="text-muted-foreground">Manage your appointments and availability</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchData} className="gap-2 self-start">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[auto_1fr_auto]">
        {/* Calendar */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 shadow-card h-fit">
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={(d) => d && setSelectedDate(d)}
              className="pointer-events-auto"
              modifiers={{
                booked: (d) => appointments.some(a => a.date === format(d, 'yyyy-MM-dd') && a.status === 'scheduled'),
                leave: (d) => leaves.some(l => l.leave_date === format(d, 'yyyy-MM-dd')),
              }}
              modifiersStyles={{
                booked: { fontWeight: '900', border: '2px solid hsl(var(--primary))', color: 'hsl(var(--primary))' },
                leave: { backgroundColor: 'hsl(var(--destructive)/0.12)', color: 'hsl(var(--destructive))' },
              }}
            />
            <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-primary" />
                Appointments scheduled
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-destructive" />
                Leave / unavailable
              </div>
            </div>
          </div>

          {/* Leave Management */}
          <div className="rounded-xl border border-border bg-card p-4 shadow-card">
            <h3 className="font-display text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-destructive" />
              Mark Unavailability
            </h3>
            <div className="space-y-2">
              <Input
                type="date"
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className="text-sm"
                min={format(new Date(), 'yyyy-MM-dd')}
              />
              <Input
                type="text"
                placeholder="Reason (optional)"
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                className="text-sm"
              />
              <Button
                variant="destructive"
                size="sm"
                className="w-full"
                onClick={handleMarkLeave}
              >
                Apply Leave
              </Button>
            </div>

            {leaves.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Scheduled Leaves</p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  <AnimatePresence>
                    {leaves.map(leave => (
                      <motion.div
                        key={leave.id}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -8 }}
                        className="flex items-center justify-between gap-2 rounded-lg bg-destructive/5 border border-destructive/10 px-2.5 py-1.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-destructive">{leave.leave_date}</p>
                          {leave.reason && (
                            <p className="text-[10px] text-muted-foreground truncate">{leave.reason}</p>
                          )}
                        </div>
                        <button
                          onClick={() => handleCancelLeave(leave.id, leave.leave_date)}
                          className="text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                          title="Cancel leave"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Day Schedule */}
        <div className="space-y-4 min-w-0">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold text-foreground">
              {format(selectedDate, 'EEEE, MMMM d, yyyy')}
            </h2>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {dayAppointments.length} appointment{dayAppointments.length !== 1 ? 's' : ''}
            </span>
            {isOnLeave && (
              <span className="rounded-full bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> On Leave
              </span>
            )}
          </div>

          {isOnLeave ? (
            <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 text-center">
              <BedDouble className="h-10 w-10 text-destructive/40 mx-auto mb-3" />
              <p className="text-destructive font-medium">You are on leave this day</p>
              <p className="text-sm text-muted-foreground mt-1">No appointments can be scheduled.</p>
            </div>
          ) : dayAppointments.length === 0 ? (
            <div className="rounded-xl border border-border bg-card p-12 text-center shadow-card">
              <CalendarDays className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground mb-4">No appointments scheduled for this date</p>
              {appointments.filter(a => a.status === 'scheduled').length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const next = appointments.filter(a => a.status === 'scheduled')[0];
                    if (next?.date) {
                      // Use parseISO to avoid timezone off-by-one issues
                      setSelectedDate(parseISO(next.date));
                    }
                  }}
                >
                  Jump to Next Appointment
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
                  className={`rounded-xl border bg-card p-5 shadow-card ${
                    apt.status === 'completed' ? 'border-success/30 bg-success/5' : 'border-border'
                  }`}
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary text-sm font-bold text-primary-foreground">
                        <User className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="font-semibold text-foreground">{apt.patientName}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" />
                            {apt.time}
                          </div>
                          {apt.patientPhone && (
                            <span className="text-xs text-muted-foreground">· {apt.patientPhone}</span>
                          )}
                          {apt.priority && apt.priority !== 'normal' && (
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${priorityColors[apt.priority] || ''}`}>
                              {apt.priority}
                            </span>
                          )}
                          {apt.status === 'completed' && (
                            <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success">
                              ✓ Completed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {apt.status !== 'completed' && (
                      <Button
                        size="sm"
                        onClick={() => handleMarkComplete(apt.id)}
                        className="bg-success text-success-foreground hover:bg-success/90 shadow-sm"
                      >
                        <CheckCircle2 className="h-4 w-4 mr-1" />
                        Complete
                      </Button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {/* Prescription field */}
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1.5">
                        <FileText className="h-3 w-3" />
                        Prescription
                      </label>
                      <Textarea
                        placeholder="Prescribe medication..."
                        value={prescriptions[apt.id] !== undefined ? prescriptions[apt.id] : (apt.prescription || '')}
                        onChange={(e) => setPrescriptions(prev => ({ ...prev, [apt.id]: e.target.value }))}
                        className="min-h-[60px] text-sm resize-none"
                      />
                    </div>
                    {/* Notes field */}
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1.5">
                        <FileText className="h-3 w-3" />
                        Consultation Notes
                      </label>
                      <Textarea
                        placeholder="Add consultation notes..."
                        value={noteFields[apt.id] !== undefined ? noteFields[apt.id] : (apt.notes || '')}
                        onChange={(e) => setNoteFields(prev => ({ ...prev, [apt.id]: e.target.value }))}
                        className="min-h-[60px] text-sm resize-none"
                      />
                    </div>
                    <div className="flex gap-3 items-center">
                      <select
                        className="flex-1 rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                        value={priority[apt.id] || normalizePriority(apt.priority)}
                        onChange={(e) => setPriority(prev => ({ ...prev, [apt.id]: e.target.value }))}
                      >
                        <option value="normal">Normal Priority</option>
                        <option value="high">High Priority</option>
                        <option value="urgent">Urgent Priority</option>
                      </select>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSaveDetails(apt.id)}
                        className="flex-shrink-0"
                      >
                        Save Notes
                      </Button>
                      {/* BUG-21 FIX: clarify that Save Notes ≠ Complete */}
                      <span className="text-[10px] text-muted-foreground leading-tight">
                        Saves notes only — click Complete ↑ to close
                      </span>
                    </div>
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
