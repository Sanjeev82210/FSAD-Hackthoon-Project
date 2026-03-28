import { useState, useEffect } from 'react';
import { getPatientAppointments, cancelAppointment as apiCancelAppointment } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { CalendarDays, Clock, XCircle, Download, FileText, AlertTriangle, Stethoscope, RefreshCcw, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import RescheduleModal from '@/components/RescheduleModal';

const statusStyles: Record<string, string> = {
  upcoming: 'bg-accent/10 text-accent border-accent/20',
  scheduled: 'bg-accent/10 text-accent border-accent/20',
  rescheduled: 'bg-warning/10 text-warning-foreground border-warning/20',
  completed: 'bg-success/10 text-success border-success/20',
  cancelled: 'bg-destructive/10 text-destructive border-destructive/20',
};

const priorityBadge: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700 border-red-200',
  high: 'bg-orange-100 text-orange-700 border-orange-200',
  normal: '',
};

export default function MyAppointments() {
  const [list, setList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelTarget, setCancelTarget] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [rescheduleTarget, setRescheduleTarget] = useState<{
    id: number;
    doctorId: number;
    doctorName: string;
    currentDate: string;
    currentTime: string;
  } | null>(null);
  const { user } = useAuth();

  const fetchAppointments = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await getPatientAppointments(user.id);
      const mapped = (data.appointments || []).map((a: any) => ({
        ...a,
        displayStatus: (a.status === 'scheduled' || a.status === 'rescheduled') ? 'upcoming' : a.status
      }));
      setList(mapped);
    } catch {
      toast.error('Failed to load appointments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchAppointments(); }, [user]);

  const cancelAppointment = async (id: number) => {
    setCancelTarget(null);
    try {
      await apiCancelAppointment(id);
      setList(prev => prev.map(a =>
        a.id === id ? { ...a, status: 'cancelled', displayStatus: 'cancelled' } : a
      ));
      toast.success('Appointment cancelled. The slot is now free for others.');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to cancel appointment');
    }
  };

  // Called by RescheduleModal on success — update the local list immediately
  const handleRescheduleSuccess = (appointmentId: number) => {
    setList(prev => prev.map(a =>
      a.id === appointmentId
        ? { ...a, status: 'rescheduled', displayStatus: 'upcoming' }
        : a
    ));
    setRescheduleTarget(null);
  };

  const downloadPrescription = (apt: any) => {
    try {
      const doc = new jsPDF();
      
      // Header
      doc.setFillColor(13, 148, 136); // teal
      doc.rect(0, 0, 210, 40, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('CareConnect Clinic', 20, 18);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'normal');
      doc.text('Medical Prescription & Consultation Notes', 20, 28);

      // Patient info
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Patient Details', 20, 55);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(`Patient Name: ${user?.name || 'N/A'}`, 20, 65);
      doc.text(`Doctor: ${apt.doctorName}`, 20, 73);
      doc.text(`Specialization: ${apt.specialization || 'N/A'}`, 20, 81);
      doc.text(`Date of Visit: ${apt.date} at ${apt.time}`, 20, 89);

      // Divider
      doc.setDrawColor(226, 232, 240);
      doc.line(20, 97, 190, 97);

      // Prescription
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(13, 148, 136);
      doc.text('Prescription', 20, 108);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      const prescriptionText = apt.prescription || 'No prescription provided.';
      const splitPrescription = doc.splitTextToSize(prescriptionText, 170);
      doc.text(splitPrescription, 20, 118);

      // Notes
      const notesY = 118 + (splitPrescription.length * 6) + 12;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(13, 148, 136);
      doc.text('Doctor\'s Notes', 20, notesY);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(10);
      const notesText = apt.notes || 'No additional notes.';
      const splitNotes = doc.splitTextToSize(notesText, 170);
      doc.text(splitNotes, 20, notesY + 10);

      // Footer
      doc.setFillColor(248, 250, 252);
      doc.rect(0, 270, 210, 30, 'F');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('This document was generated by CareConnect. For medical emergencies, contact your local hospital.', 20, 282);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-IN')}`, 20, 290);

      doc.save(`CareConnect_Prescription_${(apt.date ?? 'NA').replace(/-/g, '')}.pdf`);
      toast.success('Prescription downloaded!');
    } catch (err) {
      toast.error('Error generating PDF');
    }
  };

  const tabs = [
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ] as const;

  if (loading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">My Appointments</h1>
          <p className="text-muted-foreground">Manage your upcoming and past appointments</p>
        </div>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-28 rounded-xl border border-border bg-card animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">My Appointments</h1>
          <p className="text-muted-foreground">Track and manage your healthcare visits</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Search bar */}
          <div className="relative w-full sm:w-60">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search doctor or date…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 pr-8 h-9"
            />
            {search && (
              <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            {list.filter(a => a.displayStatus === 'upcoming').length} upcoming
          </div>
        </div>
      </div>

      <Tabs defaultValue="upcoming">
        <TabsList className="bg-secondary gap-1">
          {tabs.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="data-[state=active]:bg-card">
              {t.label}
              <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-xs font-semibold text-muted-foreground">
                {list.filter(a => a.displayStatus === t.value && (
                  !search || a.doctorName?.toLowerCase().includes(search.toLowerCase()) || a.date?.includes(search)
                )).length}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map(t => (
          <TabsContent key={t.value} value={t.value} className="mt-4 space-y-3">
            <AnimatePresence>
              {list.filter(a => a.displayStatus === t.value && (
                !search || a.doctorName?.toLowerCase().includes(search.toLowerCase()) || a.date?.includes(search)
              )).map((apt, i) => (
                <motion.div
                  key={apt.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ delay: i * 0.05 }}
                  className="rounded-xl border border-border bg-card shadow-card overflow-hidden"
                >
                  {/* Card header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5">
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-base font-bold text-primary-foreground">
                        {apt.doctorName?.replace('Dr. ', '').split(' ').filter(Boolean).map((n: string) => n[0]).join('').slice(0, 2) || 'Dr'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-foreground text-sm truncate max-w-[180px]" title={apt.doctorName}>
                            {apt.doctorName}
                          </p>
                          {apt.priority && apt.priority !== 'normal' && (
                            <span className={`rounded-full border px-1.5 py-0.5 text-[10px] uppercase tracking-wider font-bold ${priorityBadge[apt.priority] || ''}`}>
                              {apt.priority}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate max-w-[180px]">{apt.specialization}</p>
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
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-medium capitalize ${statusStyles[apt.status] || ''}`}>
                        {apt.status}
                      </span>
                      {apt.displayStatus === 'upcoming' && (
                        <>
                          {/* Reschedule button */}
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-primary border-primary/30 hover:bg-primary/8 gap-1"
                            onClick={() => setRescheduleTarget({
                              id: apt.id,
                              doctorId: apt.doctorId,
                              doctorName: apt.doctorName,
                              currentDate: apt.date,
                              currentTime: apt.time,
                            })}
                          >
                            <RefreshCcw className="h-3.5 w-3.5" />
                            Reschedule
                          </Button>
                          {/* Cancel button */}
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive hover:bg-destructive/10"
                            onClick={() => setCancelTarget(apt.id)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Cancel
                          </Button>
                        </>
                      )}
                      {(apt.prescription || apt.notes) && apt.displayStatus === 'completed' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-primary border-primary/30 hover:bg-primary/10"
                          onClick={() => downloadPrescription(apt)}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download PDF
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Prescription section (only when completed and has data) */}
                  {apt.displayStatus === 'completed' && (apt.prescription || apt.notes) && (
                    <div className="border-t border-border bg-muted/30 px-5 py-4 space-y-3">
                      {apt.prescription && (
                        <div className="flex gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
                            <Stethoscope className="h-3.5 w-3.5 text-primary" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground mb-0.5">Prescription</p>
                            <p className="text-xs text-muted-foreground leading-relaxed">{apt.prescription}</p>
                          </div>
                        </div>
                      )}
                      {apt.notes && (
                        <div className="flex gap-2">
                          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent/10">
                            <FileText className="h-3.5 w-3.5 text-accent" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-foreground mb-0.5">Doctor's Notes</p>
                            <p className="text-xs text-muted-foreground leading-relaxed">{apt.notes}</p>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Upcoming — no prescription yet notice */}
                  {apt.displayStatus === 'upcoming' && (
                    <div className="border-t border-border bg-accent/5 px-5 py-2.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <AlertTriangle className="h-3.5 w-3.5 text-warning flex-shrink-0" />
                      Prescription and notes will appear here after your consultation is completed.
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {/* BUG-10 FIX: empty-state now checks both tab status AND active search filter */}
            {list.filter(a => a.displayStatus === t.value && (
              !search || a.doctorName?.toLowerCase().includes(search.toLowerCase()) || a.date?.includes(search)
            )).length === 0 && (
              <div className="py-16 text-center">
                <CalendarDays className="h-12 w-12 text-muted-foreground/20 mx-auto mb-3" />
                {search
                  ? <>
                      <p className="text-muted-foreground text-sm">No results match &ldquo;{search}&rdquo;</p>
                      <button onClick={() => setSearch('')} className="text-xs text-primary mt-1 hover:underline">Clear search</button>
                    </>
                  : <>
                      <p className="text-muted-foreground text-sm">No {t.value} appointments</p>
                      {t.value === 'upcoming' && (
                        <p className="text-xs text-muted-foreground mt-1">Head to Find Doctors to book your next visit</p>
                      )}
                    </>
                }
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {/* Cancel Confirmation AlertDialog */}
      <AlertDialog open={cancelTarget !== null} onOpenChange={() => setCancelTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Appointment?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this appointment? The time slot will be freed up for other patients.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Appointment</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => cancelTarget !== null && cancelAppointment(cancelTarget)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Yes, Cancel It
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* ── Reschedule Modal ─────────────────────────────────── */}
      <RescheduleModal
        open={!!rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        appointment={rescheduleTarget}
        onSuccess={handleRescheduleSuccess}
      />
    </div>
  );
}
