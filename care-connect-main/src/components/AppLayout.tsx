import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { motion } from 'framer-motion';
import {
  Search, CalendarDays, LayoutDashboard, Users, Building2,
  Stethoscope, LogOut, Bell, Moon, Sun, User, ClipboardList,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserRole } from '@/data/types';
import { InfiniteGridBackground } from '@/components/ui/infinite-grid-background';
import { useState, useEffect, useMemo } from 'react';
import { getPatientAppointments } from '@/lib/api';

const roleColors: Record<UserRole, string> = {
  patient: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-400',
  doctor:  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-400',
  admin:   'bg-violet-500/15 text-violet-700 dark:text-violet-400',
};

const roleLabels: Record<UserRole, string> = {
  patient: 'Patient',
  doctor:  'Doctor',
  admin:   'Admin',
};

function UserAvatar({ name }: { name: string }) {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(n => n[0].toUpperCase()).join('');
  return (
    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-primary text-xs font-bold text-white select-none shrink-0">
      {initials}
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { role, user, logoutState } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [upcomingCount, setUpcomingCount] = useState(0);

  // BUG-12 FIX: Re-fetch count on mount AND whenever a booking occurs.
  // BookingModal dispatches 'careconnect:appointment-booked' on success.
  const refreshCount = () => {
    if (role !== 'patient' || !user) return;
    getPatientAppointments(user.id).then(data => {
      const upcoming = (data.appointments || []).filter(
        (a: any) => a.status === 'scheduled' || a.status === 'rescheduled'
      ).length;
      setUpcomingCount(upcoming);
    }).catch(() => {});
  };

  useEffect(() => {
    refreshCount();
    window.addEventListener('careconnect:appointment-booked', refreshCount);
    return () => window.removeEventListener('careconnect:appointment-booked', refreshCount);
  }, [role, user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!role || !user) return <>{children}</>;

  // BUG-06 FIX: memoize navItems so JSX icons are not recreated on every render.
  // Only rebuilds when upcomingCount changes (which drives the badge).
  const navItems = useMemo<Record<UserRole, { to: string; label: string; icon: React.ReactNode; badge?: number }[]>>(() => ({
    patient: [
      { to: '/',                label: 'Find Doctors',    icon: <Search       className="w-4 h-4" /> },
      { to: '/my-appointments', label: 'My Appointments', icon: <CalendarDays className="w-4 h-4" />, badge: upcomingCount },
      { to: '/prescriptions',   label: 'Prescriptions',   icon: <ClipboardList className="w-4 h-4" /> },
    ],
    doctor: [
      { to: '/doctor-schedule', label: 'My Schedule', icon: <CalendarDays className="w-4 h-4" /> },
    ],
    admin: [
      { to: '/admin',             label: 'Dashboard',   icon: <LayoutDashboard className="w-4 h-4" /> },
      { to: '/admin/doctors',     label: 'Doctors',     icon: <Users           className="w-4 h-4" /> },
      { to: '/admin/departments', label: 'Departments', icon: <Building2       className="w-4 h-4" /> },
    ],
  }), [upcomingCount]);

  const profileRoute = role === 'doctor' ? '/doctor-profile' : '/profile';

  const handleLogout = () => {
    logoutState();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background relative">
      {/* ── Animated grid background (fixed behind everything) ── */}
      <InfiniteGridBackground />

      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-border/60 bg-card/75 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-4">

          {/* Logo */}
          <Link to="/" className="flex shrink-0 items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-primary shadow-glow transition-transform group-hover:scale-105">
              <Stethoscope className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-[1.05rem] font-bold tracking-tight text-foreground">
              Care<span className="text-gradient">Connect</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-0.5 flex-1 justify-center">
            {navItems[role].map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                    active ? 'text-primary' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/80'
                  }`}
                >
                  {item.icon}
                  {item.label}
                  {/* Appointment count badge */}
                  {item.badge && item.badge > 0 ? (
                    <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-white ring-2 ring-card">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                  {active && (
                    <motion.div
                      layoutId="nav-indicator"
                      className="absolute inset-0 rounded-lg bg-primary/10 ring-1 ring-primary/20"
                      transition={{ type: 'spring', bounce: 0.18, duration: 0.4 }}
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-1.5">
            {/* Dark mode toggle */}
            <button
              onClick={toggleTheme}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
              aria-label="Toggle dark mode"
            >
              {theme === 'dark'
                ? <Sun  className="h-4 w-4" />
                : <Moon className="h-4 w-4" />}
            </button>

            {/* Notification bell */}
            <button className="relative flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors">
              <Bell className="h-4 w-4" />
              {upcomingCount > 0 && (
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-primary" />
              )}
            </button>

            {/* User Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2.5 rounded-xl border border-border bg-card/80 px-3 py-1.5 text-sm font-medium text-foreground transition-all hover:bg-secondary hover:border-border/80 focus:outline-none focus:ring-2 focus:ring-ring/30">
                <UserAvatar name={user.name} />
                <span className="hidden sm:block max-w-[120px] truncate">{user.name}</span>
                <span className={`hidden sm:block rounded-md px-2 py-0.5 text-xs font-semibold ${roleColors[role]}`}>
                  {roleLabels[role]}
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <div className="px-3 py-2.5">
                  <p className="text-sm font-semibold text-foreground truncate">{user.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild className="cursor-pointer gap-2">
                  <Link to={profileRoute}>
                    <User className="h-4 w-4" />
                    <span className="font-medium">My Profile</span>
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer text-destructive focus:text-destructive gap-2"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="font-medium">Sign out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* ── Mobile Nav ─────────────────────────────────────────── */}
      <nav className="md:hidden sticky top-16 z-40 border-b border-border/60 bg-card/75 backdrop-blur-xl">
        <div className="container flex gap-1 overflow-x-auto py-2 scrollbar-hide">
          {navItems[role].map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium transition-all ${
                  active ? 'bg-primary/10 text-primary ring-1 ring-primary/20' : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                }`}
              >
                {item.icon}
                {item.label}
                {item.badge && item.badge > 0 ? (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-white">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ── Content ─────────────────────────────────────────────── */}
      <main className="relative z-10 container py-6 md:py-8">
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </main>
    </div>
  );
}
