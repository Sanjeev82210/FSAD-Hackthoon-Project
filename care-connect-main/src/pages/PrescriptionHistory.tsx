import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getPatientAppointments } from '@/lib/api';
import { jsPDF } from 'jspdf';
import { ClipboardList, Search, Download, Stethoscope, CalendarDays, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';

export default function PrescriptionHistory() {
  const { user } = useAuth();
  const [prescriptions, setPrescriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!user) return;
    getPatientAppointments(user.id).then(data => {
      const completed = (data.appointments || []).filter(
        (a: any) => a.status === 'completed' && (a.prescription || a.notes)
      );
      setPrescriptions(completed);
    }).catch(() => toast.error('Failed to load prescription history'))
      .finally(() => setLoading(false));
  }, [user]);

  const filtered = prescriptions.filter(p =>
    p.doctorName?.toLowerCase().includes(search.toLowerCase()) ||
    p.date?.includes(search) ||
    p.prescription?.toLowerCase().includes(search.toLowerCase())
  );

  const downloadPDF = (apt: any) => {
    try {
      const doc = new jsPDF();
      doc.setFillColor(13, 148, 136);
      doc.rect(0, 0, 210, 40, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22); doc.setFont('helvetica', 'bold');
      doc.text('CareConnect', 20, 18);
      doc.setFontSize(11); doc.setFont('helvetica', 'normal');
      doc.text('Medical Prescription', 20, 28);
      doc.setTextColor(30, 41, 59); doc.setFontSize(10);
      doc.text(`Patient: ${user?.name}`, 20, 55);
      doc.text(`Doctor: ${apt.doctorName}`, 20, 63);
      doc.text(`Date: ${apt.date} at ${apt.time}`, 20, 71);
      doc.setDrawColor(226, 232, 240); doc.line(20, 79, 190, 79);
      doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(13, 148, 136);
      doc.text('Prescription', 20, 90);
      doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 41, 59); doc.setFontSize(10);
      const split = doc.splitTextToSize(apt.prescription || 'No prescription.', 170);
      doc.text(split, 20, 100);
      if (apt.notes) {
        const ny = 100 + split.length * 6 + 10;
        doc.setFont('helvetica', 'bold'); doc.setTextColor(13, 148, 136);
        doc.text('Doctor\'s Notes', 20, ny);
        doc.setFont('helvetica', 'normal'); doc.setTextColor(30, 41, 59);
        doc.text(doc.splitTextToSize(apt.notes, 170), 20, ny + 10);
      }
      doc.save(`Prescription_${apt.date}.pdf`);
      toast.success('Prescription downloaded!');
    } catch { toast.error('Failed to generate PDF'); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground flex items-center gap-2">
            <ClipboardList className="h-6 w-6 text-primary" />
            Prescription History
          </h1>
          <p className="text-muted-foreground text-sm mt-0.5">All your past prescriptions and doctor notes in one place</p>
        </div>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by doctor, date, medicine..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 pr-8"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[...Array(3)].map((_, i) => <div key={i} className="h-36 rounded-xl border border-border bg-card animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-16 text-center">
          <ClipboardList className="h-14 w-14 text-muted-foreground/20 mx-auto mb-3" />
          <p className="font-semibold text-foreground">{search ? 'No results found' : 'No prescriptions yet'}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {search ? 'Try a different search term' : 'Prescriptions will appear here after completed consultations'}
          </p>
        </div>
      ) : (
        <AnimatePresence>
          <div className="space-y-4">
            {filtered.map((apt, i) => (
              <motion.div
                key={apt.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
                className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm shadow-card overflow-hidden"
              >
                {/* Header */}
                <div className="flex items-center justify-between px-5 py-4 border-b border-border/60">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-sm font-bold text-white">
                      {apt.doctorName?.replace('Dr. ', '').split(' ').map((n: string) => n[0]).join('').slice(0, 2) || 'Dr'}
                    </div>
                    <div>
                      <p className="font-semibold text-foreground text-sm">{apt.doctorName}</p>
                      <p className="text-xs text-muted-foreground">{apt.specialization}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground flex items-center gap-1 justify-end">
                        <CalendarDays className="h-3 w-3" />{apt.date}
                      </p>
                      <p className="text-xs text-muted-foreground">{apt.time}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => downloadPDF(apt)} className="gap-1.5 text-primary border-primary/30 hover:bg-primary/8">
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </Button>
                  </div>
                </div>

                {/* Prescription content */}
                <div className="px-5 py-4 space-y-3">
                  {apt.prescription && (
                    <div className="flex gap-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10">
                        <Stethoscope className="h-3.5 w-3.5 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground mb-1">Prescription</p>
                        <p className="text-sm text-muted-foreground leading-relaxed">{apt.prescription}</p>
                      </div>
                    </div>
                  )}
                  {apt.notes && (
                    <div className="flex gap-3">
                      <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent/10">
                        <ClipboardList className="h-3.5 w-3.5 text-accent" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-foreground mb-1">Doctor's Notes</p>
                        <p className="text-sm text-muted-foreground leading-relaxed">{apt.notes}</p>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </div>
  );
}
