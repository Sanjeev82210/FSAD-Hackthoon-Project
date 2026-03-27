import { useState, useEffect } from 'react';
import { Doctor, TimeSlot } from '@/data/types';
import { getAvailableSlots, bookAppointment } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { format } from 'date-fns';
import { CalendarDays, Clock, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

interface BookingModalProps {
  doctor: Doctor | null;
  open: boolean;
  onClose: () => void;
}

export default function BookingModal({ doctor, open, onClose }: BookingModalProps) {
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);
  const [booked, setBooked] = useState(false);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [loading, setLoading] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    const fetchSlots = async () => {
      if (!selectedDate || !doctor) return;

      try {
        setLoading(true);
        const formattedDate = format(selectedDate, 'yyyy-MM-dd');
        // We'll mock API integration to the real endpoint
        const response = await getAvailableSlots(Number(doctor.id) || 1, formattedDate);

        // Map database slots format to frontend format OR use fallback if DB is empty
        if (response.slots && response.slots.length > 0) {
          setSlots(response.slots.map((s: any) => ({
            id: s.id.toString(),
            time: s.start_time.substring(0, 5), // 'HH:mm'
            available: !s.is_booked
          })));
        } else {
          setSlots([]);
        }
      } catch (err) {
        toast.error("Failed to fetch slots");
        setSlots([]);
      } finally {
        setLoading(false);
      }
    };

    fetchSlots();
  }, [selectedDate, doctor]);

  const handleBook = async () => {
    if (!doctor || !selectedDate || !selectedSlot) return;
    if (!user) {
      toast.error('You must be logged in to book an appointment');
      return;
    }

    try {
      await bookAppointment(user.id, Number(doctor.id) || 1, Number(selectedSlot.id));
      setBooked(true);
      toast.success('Appointment booked successfully!', {
        description: `${doctor.name} on ${format(selectedDate, 'PPP')} at ${selectedSlot.time}`,
      });
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to book appointment');
    }
  };

  const handleClose = () => {
    setSelectedDate(undefined);
    setSelectedSlot(null);
    setBooked(false);
    onClose();
  };

  if (!doctor) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {booked ? 'Booking Confirmed!' : `Book with ${doctor.name}`}
          </DialogTitle>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {booked ? (
            <motion.div
              key="confirmed"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center py-8 gap-4"
            >
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success/10">
                <CheckCircle2 className="h-8 w-8 text-success" />
              </div>
              <div className="text-center">
                <p className="text-lg font-semibold text-foreground">Appointment Confirmed</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {doctor.name} &bull; {format(selectedDate!, 'PPP')} &bull; {selectedSlot!.time}
                </p>
              </div>
              <Button onClick={handleClose} className="mt-2 bg-primary text-primary-foreground hover:bg-primary/90">
                Done
              </Button>
            </motion.div>
          ) : (
            <motion.div key="booking" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
              {/* Doctor Info */}
              <div className="flex items-center gap-3 rounded-lg bg-secondary p-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-primary text-sm font-bold text-primary-foreground">
                  {doctor.name.replace('Dr. ', '').split(' ').map(n => n[0]).join('')}
                </div>
                <div>
                  <p className="font-semibold text-foreground text-sm">{doctor.name}</p>
                  <p className="text-xs text-muted-foreground">{doctor.specialization} &bull; ${doctor.fee}</p>
                </div>
              </div>

              {/* Calendar */}
              <div>
                <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                  <CalendarDays className="h-4 w-4 text-primary" />
                  Select Date
                </label>
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(d) => { setSelectedDate(d); setSelectedSlot(null); }}
                  disabled={(date) => date < new Date() || date.getDay() === 0}
                  className="rounded-lg border border-border p-3 pointer-events-auto"
                />
              </div>

              {/* Slots */}
              {selectedDate && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}>
                  <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
                    <Clock className="h-4 w-4 text-primary" />
                    Available Slots &mdash; {format(selectedDate, 'EEE, MMM d')}
                  </label>
                  {loading ? (
                    <div className="text-sm text-muted-foreground p-2">Loading slots...</div>
                  ) : slots.length === 0 ? (
                    <div className="text-sm text-muted-foreground p-2">No slots available for this date.</div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {slots.map((slot) => (
                        <button
                          key={slot.id}
                          disabled={!slot.available}
                          onClick={() => setSelectedSlot(slot)}
                          className={`rounded-lg border px-3 py-2 text-sm font-medium transition-all ${
                            selectedSlot?.id === slot.id
                              ? 'border-primary bg-primary/10 text-primary'
                              : slot.available
                                ? 'border-border bg-card text-foreground hover:border-primary/40'
                                : 'border-border bg-muted text-muted-foreground/40 cursor-not-allowed'
                          }`}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {/* Confirm */}
              <Button
                onClick={handleBook}
                disabled={!selectedDate || !selectedSlot}
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                size="lg"
              >
                Confirm Booking
              </Button>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
}
