import { useState, useEffect } from 'react';
import { getAvailableSlots, rescheduleAppointment } from '@/lib/api';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfDay } from 'date-fns';
import {
  CalendarDays, Clock, RefreshCw, AlertCircle, Loader2, CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

interface TimeSlot {
  id: string;
  time: string;
  available: boolean;
}

interface RescheduleModalProps {
  open: boolean;
  onClose: () => void;
  appointment: {
    id: number;
    doctorId: number;
    doctorName: string;
    currentDate: string;
    currentTime: string;
  } | null;
  onSuccess: (appointmentId: number) => void;
}

function SlotSkeleton() {
  return (
    <>
      {[...Array(6)].map((_, i) => (
        <div key={i} className="h-10 rounded-lg bg-muted animate-pulse" />
      ))}
    </>
  );
}

export default function RescheduleModal({
  open, onClose, appointment, onSuccess,
}: RescheduleModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  // Reset everything when modal opens/closes
  useEffect(() => {
    if (!open) {
      setSelectedDate(undefined);
      setSelectedSlot(null);
      setSlots([]);
      setDone(false);
    }
  }, [open]);

  // Fetch slots whenever the date changes — always fresh to avoid race conditions
  useEffect(() => {
    if (!selectedDate || !appointment) return;

    let cancelled = false; // prevent stale responses from older fetches

    const fetchSlots = async () => {
      setLoadingSlots(true);
      setSelectedSlot(null);
      setSlots([]);
      try {
        const dateStr = format(selectedDate, 'yyyy-MM-dd');
        const res = await getAvailableSlots(appointment.doctorId, dateStr);

        if (cancelled) return; // Discard if user changed date before this resolved

        if (res.slots && res.slots.length > 0) {
          setSlots(
            res.slots.map((s: any) => ({
              id:        s.id.toString(),
              time:      s.start_time.substring(0, 5),
              available: !s.is_booked,
            }))
          );
        } else {
          setSlots([]);
        }
      } catch {
        if (!cancelled) {
          toast.error('Failed to fetch available slots');
          setSlots([]);
        }
      } finally {
        if (!cancelled) setLoadingSlots(false);
      }
    };

    fetchSlots();
    return () => { cancelled = true; }; // cleanup on date change (race condition prevention)
  }, [selectedDate, appointment]);

  const handleRefresh = async () => {
    if (!selectedDate || !appointment) return;
    setLoadingSlots(true);
    setSelectedSlot(null);
    try {
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const res = await getAvailableSlots(appointment.doctorId, dateStr);
      if (res.slots && res.slots.length > 0) {
        setSlots(
          res.slots.map((s: any) => ({
            id:        s.id.toString(),
            time:      s.start_time.substring(0, 5),
            available: !s.is_booked,
          }))
        );
        toast.success('Slots refreshed');
      } else {
        setSlots([]);
      }
    } catch {
      toast.error('Failed to refresh slots');
    } finally {
      setLoadingSlots(false);
    }
  };

  const handleReschedule = async () => {
    if (!appointment || !selectedSlot) return;

    setSubmitting(true);
    try {
      await rescheduleAppointment(appointment.id, Number(selectedSlot.id));
      setDone(true);
      toast.success('Appointment rescheduled!', {
        description: `New time: ${format(selectedDate!, 'PPP')} at ${selectedSlot.time}`,
      });
      // Notify parent to update list
      onSuccess(appointment.id);
    } catch (err: any) {
      // If the slot was grabbed by someone else (race condition), show a clear error
      toast.error(err.response?.data?.error || 'Failed to reschedule. Please choose another slot.');
      // Refresh slots so the now-taken slot is immediately hidden
      await handleRefresh();
    } finally {
      setSubmitting(false);
    }
  };

  if (!appointment) return null;

  const availableCount = slots.filter(s => s.available).length;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto p-0 gap-0">

        {/* Gradient header */}
        <div className="bg-gradient-to-r from-teal-600 to-cyan-600 px-6 py-5 rounded-t-xl">
          <DialogHeader>
            <DialogTitle className="text-white font-display text-lg">
              {done ? '✅ Rescheduled!' : 'Reschedule Appointment'}
            </DialogTitle>
            <DialogDescription className="text-white/65 text-sm mt-0.5">
              {done
                ? 'Your appointment has been moved successfully.'
                : `Currently: ${appointment.currentDate} at ${appointment.currentTime}`}
            </DialogDescription>
          </DialogHeader>

          {!done && (
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/12 px-4 py-2.5 backdrop-blur-sm">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/20 text-sm font-bold text-white">
                {appointment.doctorName
                  .replace('Dr. ', '')
                  .split(' ')
                  .filter(Boolean)
                  .map(n => n[0])
                  .join('')
                  .slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm truncate">{appointment.doctorName}</p>
                <p className="text-white/60 text-xs">Choose a new date and time below</p>
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            {done ? (
              /* ── Success state ── */
              <motion.div
                key="done"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center py-6 gap-4 text-center"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success/10 ring-4 ring-success/20">
                  <CheckCircle2 className="h-10 w-10 text-success" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground mb-1">All set!</p>
                  <p className="text-sm text-muted-foreground">
                    New appointment: <span className="font-semibold text-foreground">{format(selectedDate!, 'PPP')}</span> at{' '}
                    <span className="font-semibold text-foreground">{selectedSlot?.time}</span>
                  </p>
                </div>
                <Button onClick={onClose} className="w-full bg-primary text-white hover:bg-primary/90 mt-1">
                  Close
                </Button>
              </motion.div>
            ) : (
              /* ── Reschedule flow ── */
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

                {/* Calendar */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-foreground mb-2.5">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    Select New Date
                  </label>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={(date) =>
                      date < startOfDay(new Date()) ||
                      date.getDay() === 0
                    }
                    className="rounded-xl border border-border p-3 pointer-events-auto w-full"
                  />
                </div>

                {/* Slots */}
                <AnimatePresence>
                  {selectedDate && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <label className="flex items-center gap-2 text-sm font-semibold text-foreground">
                          <Clock className="h-4 w-4 text-primary" />
                          Available Slots — {format(selectedDate, 'EEE, MMM d')}
                          {!loadingSlots && availableCount > 0 && (
                            <span className="text-xs font-normal text-muted-foreground ml-1">
                              ({availableCount} free)
                            </span>
                          )}
                        </label>
                        {/* Manual refresh button for ultra-fresh slot data */}
                        <button
                          onClick={handleRefresh}
                          disabled={loadingSlots}
                          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors disabled:opacity-40"
                          title="Refresh slot availability"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${loadingSlots ? 'animate-spin' : ''}`} />
                          Refresh
                        </button>
                      </div>

                      {loadingSlots ? (
                        <div className="grid grid-cols-3 gap-2">
                          <SlotSkeleton />
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                          <AlertCircle className="h-4 w-4 text-warning shrink-0" />
                          No slots available for this date. Try another day.
                        </div>
                      ) : availableCount === 0 ? (
                        <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 text-sm text-amber-700 dark:text-amber-400">
                          <AlertCircle className="h-4 w-4 shrink-0" />
                          All slots for this date are already booked. Try another date.
                        </div>
                      ) : (
                        <div className="grid grid-cols-3 gap-2">
                          {slots.map((slot) => (
                            <button
                              key={slot.id}
                              disabled={!slot.available}
                              onClick={() => setSelectedSlot(slot)}
                              className={`rounded-lg border px-3 py-2.5 text-sm font-semibold transition-all ${
                                selectedSlot?.id === slot.id
                                  ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30 shadow-glow/30'
                                  : slot.available
                                    ? 'border-border bg-card text-foreground hover:border-primary/50 hover:bg-primary/5'
                                    : 'border-border bg-muted/50 text-muted-foreground/40 cursor-not-allowed line-through'
                              }`}
                            >
                              {slot.time}
                            </button>
                          ))}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Current appointment note */}
                <div className="rounded-xl border border-border bg-secondary/40 p-3 text-xs text-muted-foreground flex items-start gap-2">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-warning" />
                  Your current slot ({appointment.currentDate} at {appointment.currentTime}) will be
                  automatically freed when you confirm.
                </div>

                {/* Confirm button */}
                <Button
                  onClick={handleReschedule}
                  disabled={!selectedDate || !selectedSlot || submitting}
                  className="w-full bg-primary text-white hover:bg-primary/90 gap-2 shadow-glow/40"
                  size="lg"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Rescheduling…' : 'Confirm Reschedule'}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
