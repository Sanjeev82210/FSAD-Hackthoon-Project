import { useState, useMemo, useEffect } from 'react';
import { getDoctors, getDepartments } from '@/lib/api';
import { Doctor } from '@/data/types';
import DoctorCard from '@/components/DoctorCard';
import BookingModal from '@/components/BookingModal';
import { Search, Stethoscope, Users, Building2, Award, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import { toast } from 'sonner';

function DoctorSkeleton() {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card space-y-4">
      <div className="flex items-start gap-4">
        <div className="h-14 w-14 rounded-xl bg-muted animate-pulse" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="h-4 w-32 rounded-md bg-muted animate-pulse" />
          <div className="h-3 w-24 rounded-md bg-muted animate-pulse" />
          <div className="h-3 w-16 rounded-full bg-muted animate-pulse" />
        </div>
      </div>
      <div className="border-t border-border/60 pt-3 flex gap-4">
        <div className="h-3 w-16 rounded bg-muted animate-pulse" />
        <div className="h-3 w-12 rounded bg-muted animate-pulse" />
        <div className="h-3 w-8 rounded bg-muted animate-pulse ml-auto" />
      </div>
      <div className="flex items-center justify-between">
        <div className="h-6 w-24 rounded-full bg-muted animate-pulse" />
        <div className="h-8 w-24 rounded-lg bg-muted animate-pulse" />
      </div>
    </div>
  );
}

export default function FindDoctors() {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [docRes, depRes] = await Promise.all([getDoctors(), getDepartments()]);
        setDoctorsList(docRes.doctors || []);
        setDepartmentsList(depRes.departments || []);
      } catch {
        toast.error('Failed to load doctors. Is the backend running?');
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    return doctorsList.filter((d) => {
      const matchSearch =
        d.name?.toLowerCase().includes(search.toLowerCase()) ||
        d.specialization?.toLowerCase().includes(search.toLowerCase()) ||
        d.department?.toLowerCase().includes(search.toLowerCase());
      const matchDept = !selectedDept || d.department === selectedDept;
      return matchSearch && matchDept;
    });
  }, [search, selectedDept, doctorsList]);

  if (error) {
    return (
      <div className="py-24 text-center space-y-2">
        <Stethoscope className="h-12 w-12 text-muted-foreground/20 mx-auto" />
        <p className="text-destructive font-semibold">Could not connect to the server.</p>
        <p className="text-sm text-muted-foreground">Make sure the backend is running on port 5000.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* ── Hero ──────────────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
        className="relative rounded-2xl bg-gradient-hero p-8 md:p-12 text-white overflow-hidden"
      >
        {/* Background decorations */}
        <div className="absolute inset-0 bg-grid-white opacity-[0.04] pointer-events-none" />
        <div className="absolute -top-12 -right-12 h-64 w-64 rounded-full bg-white/5 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 h-40 w-40 rounded-full bg-white/5 blur-2xl pointer-events-none" />
        <Stethoscope className="absolute top-6 right-8 h-32 w-32 text-white/6 hidden md:block" />

        <div className="relative z-10">
          <p className="text-white/60 text-sm font-semibold uppercase tracking-widest mb-2">
            CareConnect
          </p>
          <h1 className="font-display text-3xl md:text-4xl lg:text-5xl font-extrabold mb-3 text-balance">
            Find Your Perfect Doctor
          </h1>
          <p className="text-white/75 text-base mb-7 max-w-lg">
            Browse verified specialists, check real-time availability, and book your appointment in seconds.
          </p>

          {/* Search bar */}
          <div className="relative max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50 z-10" />
            <input
              type="text"
              placeholder="Search by name, specialty, or department..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-white/15 backdrop-blur-sm border border-white/20 text-white placeholder:text-white/45 text-sm outline-none focus:bg-white/20 focus:border-white/40 transition-all"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Quick stats */}
          <div className="mt-7 flex flex-wrap gap-5 text-sm">
            {[
              { icon: <Users className="h-4 w-4" />,     label: `${doctorsList.length} Verified Doctors`    },
              { icon: <Building2 className="h-4 w-4" />, label: `${departmentsList.length} Specializations` },
              { icon: <Award className="h-4 w-4" />,     label: '5★ Patient Satisfaction'                  },
            ].map(({ icon, label }) => (
              <div key={label} className="flex items-center gap-2 text-white/80">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/12">
                  {icon}
                </div>
                {label}
              </div>
            ))}
          </div>
        </div>
      </motion.div>

      {/* ── Department Filters ──────────────────────────────────── */}
      <div>
        <h2 className="font-display text-base font-semibold text-foreground mb-3 flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          Filter by Department
        </h2>
        {loading ? (
          <div className="flex flex-wrap gap-2">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-9 w-24 rounded-full bg-muted animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setSelectedDept(null)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                selectedDept === null
                  ? 'bg-primary text-white shadow-glow ring-1 ring-primary/30'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'
              }`}
            >
              All
              <span className="ml-1.5 text-xs opacity-65">({doctorsList.length})</span>
            </button>
            {departmentsList.map((dept) => (
              <button
                key={dept.id}
                onClick={() => setSelectedDept(dept.name === selectedDept ? null : dept.name)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-all ${
                  selectedDept === dept.name
                    ? 'bg-primary text-white shadow-glow ring-1 ring-primary/30'
                    : 'bg-secondary text-secondary-foreground hover:bg-secondary/70'
                }`}
              >
                {dept.name}
                {/* BUG-19 FIX: MySQL2 returns COUNT() as BigInt/string — use Number() coercion */}
                {Number(dept.doctorCount) > 0 && (
                  <span className="ml-1.5 text-xs opacity-65">({Number(dept.doctorCount)})</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ── Results ────────────────────────────────────────────── */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {loading ? (
              <span className="text-muted-foreground text-base">Loading doctors…</span>
            ) : (
              <>
                <span className="text-primary">{filtered.length}</span>{' '}
                {filtered.length === 1 ? 'Doctor' : 'Doctors'} Available
                {(search || selectedDept) && (
                  <span className="text-muted-foreground text-sm font-normal ml-2">
                    {search && `for "${search}"`}
                    {search && selectedDept && ' in '}
                    {selectedDept && selectedDept}
                  </span>
                )}
              </>
            )}
          </h2>
          {(search || selectedDept) && (
            <button
              onClick={() => { setSearch(''); setSelectedDept(null); }}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3.5 w-3.5" />
              Clear all filters
            </button>
          )}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {loading
            ? [...Array(8)].map((_, i) => <DoctorSkeleton key={i} />)
            : filtered.map((doctor, i) => (
                <DoctorCard key={doctor.id} index={i} doctor={doctor} onBook={() => setBookingDoctor(doctor)} />
              ))
          }
        </div>

        <AnimatePresence>
          {!loading && filtered.length === 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="py-20 text-center"
            >
              <Search className="h-14 w-14 text-muted-foreground/15 mx-auto mb-4" />
              <p className="font-semibold text-foreground mb-1">No doctors found</p>
              <p className="text-sm text-muted-foreground">
                Try a different name, specialty, or clear your filters
              </p>
              <button
                onClick={() => { setSearch(''); setSelectedDept(null); }}
                className="mt-4 rounded-lg bg-primary/10 px-4 py-2 text-sm font-medium text-primary hover:bg-primary/15 transition-colors"
              >
                Clear filters
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <BookingModal
        doctor={bookingDoctor}
        open={!!bookingDoctor}
        onClose={() => setBookingDoctor(null)}
      />
    </div>
  );
}
