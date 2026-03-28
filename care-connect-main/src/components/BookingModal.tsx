import { useState, useEffect } from 'react';
import { Doctor, TimeSlot } from '@/data/types';
import { getAvailableSlots, bookAppointment } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { format, startOfDay } from 'date-fns';
import {
  CalendarDays, Clock, CheckCircle2, Stethoscope, AlertCircle, Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

interface BookingModalProps {
  doctor: Doctor | null;
  open: boolean;
  onClose: () => void;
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

export default function BookingModal({ doctor, open, onClose }: BookingModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [booked, setBooked] = useState(false);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const [booking, setBooking] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    // BUG-11 FIX: clear stale slot immediately when either doctor or date changes,
    // BEFORE the async fetch, so no stale slot can ever be submitted.
    setSelectedSlot(null);
    const fetchSlots = async () => {
      if (!selectedDate || !doctor) return;
      try {
        setLoading(true);
        const doctorId = Number(doctor.id);
        if (!doctorId) { setSlots([]); setLoading(false); return; }
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        const response = await getAvailableSlots(doctorId, formattedDate);
        if (response.slots && response.slots.length > 0) {
          setSlots(response.slots.map((s: any) => ({
            id: s.id.toString(),
            time: s.start_time.substring(0, 5),
            available: !s.is_booked,
          })));
        } else {
          setSlots([]);
        }
      } catch {
        toast.error('Failed to fetch available slots');
        setSlots([]);
      } finally {
        setLoading(false);
      }
    };
    fetchSlots();
  }, [selectedDate, doctor]);

  const handleBook = async () => {
    if (!doctor || !selectedDate || !selectedSlot) return;
    if (!user) { toast.error('You must be logged in to book an appointment'); return; }

    const doctorId = Number(doctor.id);
    if (!doctorId) { toast.error('Invalid doctor. Please try again.'); return; }

    setBooking(true);
    try {
      await bookAppointment(doctorId, Number(selectedSlot.id));
      setBooked(true);
      // BUG-12 FIX: notify AppLayout to refresh the nav badge count immediately
      window.dispatchEvent(new Event('careconnect:appointment-booked'));
      toast.success('Appointment booked!', {
        description: `${doctor.name} — ${format(selectedDate, 'PPP')} at ${selectedSlot.time}`,
      });
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to book. Please try again.');
    } finally {
      setBooking(false);
    }
  };

  const handleClose = () => {
    setSelectedDate(undefined);
    setSelectedSlot(null);
    setBooked(false);
    onClose();
  };

  if (!doctor) return null;

  const availableCount = slots.filter(s => s.available).length;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[480px] max-h-[90vh] overflow-y-auto p-0 gap-0">

        {/* Header band */}
        <div className="bg-gradient-hero px-6 py-5 rounded-t-xl">
          <DialogHeader>
            <DialogTitle className="text-white font-display text-lg">
              {booked ? '🎉 Booking Confirmed!' : 'Book Appointment'}
            </DialogTitle>
          </DialogHeader>

          {/* Doctor mini-card inside header */}
          {!booked && (
            <div className="mt-3 flex items-center gap-3 rounded-xl bg-white/12 px-4 py-3 backdrop-blur-sm">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-gradient-primary text-sm font-bold text-white ring-2 ring-white/20">
                {doctor.name.replace('Dr. ', '').split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2)}
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-white text-sm truncate">{doctor.name}</p>
                <p className="text-white/65 text-xs truncate">{doctor.specialization} • ${doctor.fee}</p>
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6">
          <AnimatePresence mode="wait">
            {booked ? (
              /* ── Confirmed state ── */
              <motion.div
                key="confirmed"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                className="flex flex-col items-center py-6 gap-4 text-center"
              >
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-success/10 ring-4 ring-success/20">
                  <CheckCircle2 className="h-10 w-10 text-success" />
                </div>
                <div>
                  <p className="text-xl font-bold text-foreground mb-1">You're all set!</p>
                  <p className="text-sm text-muted-foreground">
                    Appointment with <span className="font-semibold text-foreground">{doctor.name}</span>
                  </p>
                </div>
                <div className="w-full rounded-xl border border-border bg-secondary/40 p-4 text-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" /> Date</span>
                    <span className="font-semibold text-foreground">{format(selectedDate!, 'PPP')}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" /> Time</span>
                    <span className="font-semibold text-foreground">{selectedSlot!.time}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground flex items-center gap-1.5"><Stethoscope className="h-3.5 w-3.5" /> Doctor</span>
                    <span className="font-semibold text-foreground">{doctor.name}</span>
                  </div>
                </div>
                <Button
                  onClick={handleClose}
                  className="w-full bg-primary text-white hover:bg-primary/90 mt-1"
                >
                  Done
                </Button>
              </motion.div>
            ) : (
              /* ── Booking flow ── */
              <motion.div key="booking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">

                {/* Calendar */}
                <div>
                  <label className="flex items-center gap-2 text-sm font-semibold text-foreground mb-2.5">
                    <CalendarDays className="h-4 w-4 text-primary" />
                    Select a Date
                  </label>
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => { setSelectedDate(d); setSelectedSlot(null); }}
                    disabled={(date) => date < startOfDay(new Date()) || date.getDay() === 0}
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
                      <label className="flex items-center justify-between text-sm font-semibold text-foreground mb-2.5">
                        <span className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-primary" />
                          Time Slots — {format(selectedDate, 'EEE, MMM d')}
                        </span>
                        {!loading && availableCount > 0 && (
                          <span className="text-xs font-normal text-muted-foreground">
                            {availableCount} available
                          </span>
                        )}
                      </label>

                      {loading ? (
                        <div className="grid grid-cols-3 gap-2">
                          <SlotSkeleton />
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
                          <AlertCircle className="h-4 w-4 text-warning shrink-0" />
                          No slots available for this date. Try another day.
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

                {/* Confirm button */}
                <Button
                  onClick={handleBook}
                  disabled={!selectedDate || !selectedSlot || booking}
                  className="w-full bg-primary text-white hover:bg-primary/90 gap-2 shadow-glow/40"
                  size="lg"
                >
                  {booking && <Loader2 className="h-4 w-4 animate-spin" />}
                  {booking ? 'Booking…' : 'Confirm Appointment'}
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </DialogContent>
    </Dialog>
  );
}
