import { Doctor } from '@/data/types';
import { Star, Clock, BadgeCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

interface DoctorCardProps {
  doctor: Doctor;
  onBook: (doctor: Doctor) => void;
  index: number;
}

export default function DoctorCard({ doctor, onBook, index }: DoctorCardProps) {
  const initials = doctor.name.replace('Dr. ', '').split(' ').map(n => n[0]).join('');

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className="group relative rounded-xl border border-border bg-card p-5 shadow-card transition-all hover:shadow-elevated hover:border-primary/30"
    >
      <div className="flex gap-4">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-lg font-bold text-primary-foreground">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-display font-semibold text-foreground truncate">{doctor.name}</h3>
            <BadgeCheck className="h-4 w-4 text-primary shrink-0" />
          </div>
          <p className="text-sm text-muted-foreground">{doctor.specialization}</p>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Star className="h-3.5 w-3.5 fill-warning text-warning" />
              <span className="font-semibold text-foreground">{doctor.rating}</span>
              <span>({doctor.reviewCount})</span>
            </span>
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {doctor.experience}+ yrs
            </span>
            <span className="font-semibold text-foreground">${doctor.fee}</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          doctor.available
            ? 'bg-success/10 text-success'
            : 'bg-destructive/10 text-destructive'
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full ${doctor.available ? 'bg-success' : 'bg-destructive'}`} />
          {doctor.available ? 'Available Today' : 'Unavailable'}
        </span>

        <Button
          size="sm"
          onClick={() => onBook(doctor)}
          disabled={!doctor.available}
          className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90"
        >
          Book Now
        </Button>
      </div>
    </motion.div>
  );
}
