import { Doctor } from '@/data/types';
import { Star, Clock, BadgeCheck, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { useState } from 'react';

interface DoctorCardProps {
  doctor: Doctor;
  onBook: (doctor: Doctor) => void;
  index: number;
}

export default function DoctorCard({ doctor, onBook, index = 0 }: DoctorCardProps) {
  // Generate deterministic initials from doctor name
  const initials = doctor.name
    .replace('Dr. ', '')
    .split(' ')
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: index * 0.05, ease: 'easeOut' }}
      className="group relative flex flex-col rounded-2xl border border-border bg-card p-5 shadow-card card-hover overflow-hidden"
    >
      {/* Subtle top gradient accent */}
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-primary opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

      {/* Header row */}
      <div className="flex gap-4 items-start">
        {/* Avatar */}
        <div className="relative shrink-0">
          {doctor.avatar ? (
            <img
              src={doctor.avatar}
              alt={doctor.name}
              className="h-14 w-14 rounded-xl object-cover ring-2 ring-border"
            />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-primary text-lg font-bold text-white ring-2 ring-primary/20">
              {initials}
            </div>
          )}
          {/* Online dot */}
          {doctor.available && (
            <span className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-success ring-2 ring-card" />
          )}
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-0.5">
            <h3 className="font-display font-semibold text-foreground truncate text-[0.95rem]">
              {doctor.name}
            </h3>
            <BadgeCheck className="h-4 w-4 text-primary shrink-0" />
          </div>
          <p className="text-sm text-muted-foreground truncate">{doctor.specialization}</p>

          {/* Department badge */}
          {doctor.department && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary/8 px-2 py-0.5 text-[11px] font-semibold text-primary">
              <MapPin className="h-2.5 w-2.5" />
              {doctor.department}
            </span>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground border-t border-border/60 pt-3">
        <span className="flex items-center gap-1">
          <Star className="h-3.5 w-3.5 fill-warning text-warning" />
          <span className="font-semibold text-foreground">{doctor.rating}</span>
          <span className="text-muted-foreground/70">({doctor.reviewCount})</span>
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {doctor.experience}+ yrs
        </span>
        <span className="ml-auto font-bold text-foreground text-sm">${doctor.fee}</span>
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          doctor.available
            ? 'bg-success/10 text-success'
            : 'bg-muted text-muted-foreground'
        }`}>
          <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${doctor.available ? 'bg-success' : 'bg-muted-foreground/50'}`} />
          {doctor.available ? 'Available' : 'Unavailable'}
        </span>

        <Button
          size="sm"
          onClick={() => onBook(doctor)}
          disabled={!doctor.available}
          className="rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 shadow-glow/50 transition-all"
        >
          Book Now
        </Button>
      </div>
    </motion.div>
  );
}
