import { useState, useMemo, useEffect } from 'react';
import { getDoctors, getDepartments } from '@/lib/api';
import { Doctor } from '@/data/types';
import DoctorCard from '@/components/DoctorCard';
import BookingModal from '@/components/BookingModal';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { motion } from 'framer-motion';

export default function FindDoctors() {
  const [search, setSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<string | null>(null);
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [doctorsList, setDoctorsList] = useState<any[]>([]);
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const docRes = await getDoctors();
        const depRes = await getDepartments();
        setDoctorsList(docRes.doctors);
        setDepartmentsList(depRes.departments);
      } catch (err) {
        console.error("Failed to fetch data");
      }
    };
    fetchData();
  }, []);

  const filtered = useMemo(() => {
    return doctorsList.filter((d) => {
      const matchSearch = d.name.toLowerCase().includes(search.toLowerCase()) ||
        d.specialization.toLowerCase().includes(search.toLowerCase());
      const matchDept = !selectedDept || d.department === selectedDept;
      return matchSearch && matchDept;
    });
  }, [search, selectedDept, doctorsList]);

  return (
    <div className="space-y-8">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl bg-gradient-hero p-8 md:p-12 text-primary-foreground"
      >
        <h1 className="font-display text-3xl md:text-4xl font-bold mb-2">
          Find Your Doctor
        </h1>
        <p className="text-primary-foreground/80 text-lg mb-6 max-w-xl">
          Browse specialists, check availability, and book your appointment in seconds.
        </p>
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or specialization..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-card text-foreground border-0 shadow-elevated"
          />
        </div>
      </motion.div>

      {/* Departments */}
      <div>
        <h2 className="font-display text-lg font-semibold text-foreground mb-3">Departments</h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedDept(null)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              selectedDept === null
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
            }`}
          >
            All
          </button>
          {departmentsList.map((dept) => (
            <button
              key={dept.id}
              onClick={() => setSelectedDept(dept.name)}
              className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                selectedDept === dept.name
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-secondary-foreground hover:bg-secondary/80'
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>
      </div>

      {/* Doctors Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-lg font-semibold text-foreground">
            {filtered.length} {filtered.length === 1 ? 'Doctor' : 'Doctors'} Available
          </h2>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((doctor, i) => (
            <motion.div
              key={doctor.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
            >
              <DoctorCard
                doctor={{
                  ...doctor,
                  avatar: `https://i.pravatar.cc/150?u=${doctor.id}`,
                  available: true,
                  fee: 150,
                  experience: 10,
                  reviewCount: 120
                }}
                onBook={() => setBookingDoctor(doctor)}
              />
            </motion.div>
          ))}
        </div>
        {filtered.length === 0 && (
          <div className="py-12 text-center text-muted-foreground">
            No doctors found matching your criteria.
          </div>
        )}
      </div>

      <BookingModal
        doctor={bookingDoctor}
        open={!!bookingDoctor}
        onClose={() => setBookingDoctor(null)}
      />
    </div>
  );
}
