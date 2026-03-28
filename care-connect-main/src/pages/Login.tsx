import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { loginUser, registerUser } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Stethoscope, Eye, EyeOff, User, Mail, Lock, Phone,
  Briefcase, ChevronRight, Shield, Calendar, Activity,
  HeartPulse,
} from 'lucide-react';

// ── Demo credentials ──────────────────────────────────────────────────────────
const DEMO_CREDENTIALS = [
  { role: 'Admin',   email: 'admin@hospital.com',   password: 'Admin@123',   color: 'from-violet-500 to-purple-600',  icon: Shield   },
  { role: 'Patient', email: 'patient@hospital.com', password: 'Patient@123', color: 'from-teal-500 to-cyan-600',     icon: Calendar },
  { role: 'Doctor',  email: 'sarah@hospital.com',   password: 'Doctor@123',  color: 'from-blue-500 to-indigo-600',   icon: Activity },
];

// ── GlowInput ────────────────────────────────────────────────────────────────
interface GlowInputProps {
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  required?: boolean;
  icon?: React.ReactNode;
  rightSlot?: React.ReactNode;
}

function GlowInput({ type = 'text', value, onChange, placeholder, required, icon, rightSlot }: GlowInputProps) {
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const [hovering, setHovering] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const onMove = useCallback((e: React.MouseEvent) => {
    if (!wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    setMouse({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  }, []);

  return (
    <div
      ref={wrapRef}
      className="relative w-full"
      onMouseMove={onMove}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
    >
      {hovering && (
        <>
          <div
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] z-20 rounded-t-md overflow-hidden"
            style={{ background: `radial-gradient(70px circle at ${mouse.x}px 0px, rgba(45,212,191,0.9) 0%, transparent 70%)` }}
          />
          <div
            className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] z-20 rounded-b-md overflow-hidden"
            style={{ background: `radial-gradient(70px circle at ${mouse.x}px 2px, rgba(45,212,191,0.9) 0%, transparent 70%)` }}
          />
        </>
      )}
      {icon && (
        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 text-slate-500 pointer-events-none">
          {icon}
        </div>
      )}
      <input
        type={type}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        required={required}
        className={`
          relative z-10 w-full h-11 rounded-lg border border-white/10
          bg-slate-800/60 px-4 text-sm text-white placeholder:text-slate-500
          outline-none transition-all duration-200
          focus:border-teal-500/50 focus:bg-slate-800 focus:ring-1 focus:ring-teal-500/20
          ${icon ? 'pl-10' : ''}
          ${rightSlot ? 'pr-10' : ''}
        `}
      />
      {rightSlot && (
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 z-20">
          {rightSlot}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Login() {
  const [isLogin, setIsLogin] = useState(true);
  const { loginState } = useAuth();
  const navigate = useNavigate(); // BUG-17 FIX

  const [email, setEmail]                   = useState('');
  const [password, setPassword]             = useState('');
  const [name, setName]                     = useState('');
  const [roleName, setRoleName]             = useState('patient');
  const [phone, setPhone]                   = useState('');
  const [specialisation, setSpecialisation] = useState('');
  const [showPassword, setShowPassword]     = useState(false);
  const [isLoading, setIsLoading]           = useState(false);

  // Cursor glow on right panel
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelMouse, setPanelMouse] = useState({ x: 0, y: 0 });
  const [panelHover, setPanelHover] = useState(false);

  const onPanelMove = useCallback((e: React.MouseEvent) => {
    if (!panelRef.current) return;
    const r = panelRef.current.getBoundingClientRect();
    setPanelMouse({ x: e.clientX - r.left, y: e.clientY - r.top });
  }, []);

  const fillDemo = (cred: (typeof DEMO_CREDENTIALS)[0]) => {
    setEmail(cred.email);
    setPassword(cred.password);
    setIsLogin(true);
    toast.info(`Demo: ${cred.role} credentials filled in`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      if (isLogin) {
        const data = await loginUser({ email, password });
        loginState(data.user, data.token);
        toast.success(`Welcome back, ${data.user.name}!`);
        // BUG-17 FIX: use React Router navigate instead of window.location (avoids full page reload)
        navigate('/', { replace: true });
      } else {
        await registerUser({ name, email, password, roleName, phone, specialisation });
        toast.success(
          'Account created! ' +
          (roleName === 'doctor' ? 'Wait for admin approval before logging in.' : 'You can now log in.')
        );
        // Switch to login mode, keep email pre-filled for convenience, clear sensitive fields
        setIsLogin(true);
        setPassword('');
        setName('');
        setPhone('');
        setSpecialisation('');
        setRoleName('patient');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };


  return (
    <div className="min-h-screen flex">

      {/* ══════════════════════════════════════════════════════════════════════
          LEFT HALF — Full-bleed hospital image with overlay + branding
      ══════════════════════════════════════════════════════════════════════ */}
      <div className="hidden lg:flex relative w-1/2 flex-col overflow-hidden">
        {/* Hospital image */}
        <img
          src="https://images.pexels.com/photos/1692693/pexels-photo-1692693.jpeg?auto=compress&cs=tinysrgb&w=1200&h=1600&dpr=1"
          alt="Modern hospital"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* Gradients */}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/80 via-slate-950/50 to-slate-950/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-slate-950/40" />

        {/* Content over image */}
        <div className="relative z-10 flex flex-col h-full p-10">
          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 shadow-lg shadow-teal-500/30">
              <Stethoscope className="h-5.5 w-5.5 text-white h-6 w-6" />
            </div>
            <span className="text-xl font-bold text-white tracking-tight">CareConnect</span>
          </div>

          {/* Headline — vertically centered */}
          <div className="flex-1 flex flex-col justify-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.1 }}
            >
              <p className="text-sm font-semibold text-teal-400 uppercase tracking-widest mb-4">
                Hospital Management System
              </p>
              <h1 className="text-5xl font-extrabold text-white leading-[1.15] mb-5">
                Your health,<br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-cyan-400">
                  beautifully<br />managed.
                </span>
              </h1>
              <p className="text-slate-400 text-base leading-relaxed max-w-sm">
                Book appointments, view prescriptions, and manage your entire healthcare journey — all in one place.
              </p>
            </motion.div>

            {/* Stat pills */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.35 }}
              className="flex flex-wrap gap-3 mt-10"
            >
              {[
                { label: 'Departments', value: '12+' },
                { label: 'Doctors', value: '50+' },
                { label: 'Patients Served', value: '10k+' },
              ].map((s) => (
                <div key={s.label} className="rounded-xl border border-white/10 bg-white/5 backdrop-blur-sm px-4 py-2.5">
                  <p className="text-lg font-bold text-white">{s.value}</p>
                  <p className="text-xs text-slate-400">{s.label}</p>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Bottom badge */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1.5 backdrop-blur-sm">
              <HeartPulse className="h-3.5 w-3.5 text-teal-400" />
              <span className="text-xs font-semibold text-teal-300">Live System</span>
              <div className="h-1.5 w-1.5 rounded-full bg-teal-400 animate-pulse ml-0.5" />
            </div>
            <span className="text-xs text-slate-600">24/7 Healthcare Access</span>
          </div>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          RIGHT HALF — Form panel
      ══════════════════════════════════════════════════════════════════════ */}
      <div
        ref={panelRef}
        onMouseMove={onPanelMove}
        onMouseEnter={() => setPanelHover(true)}
        onMouseLeave={() => setPanelHover(false)}
        className="relative flex w-full lg:w-1/2 flex-col items-center justify-center overflow-hidden bg-slate-950 p-6"
      >
        {/* Background blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -right-32 w-80 h-80 rounded-full bg-teal-500/10 blur-3xl animate-float" />
          <div className="absolute -bottom-32 -left-32 w-80 h-80 rounded-full bg-cyan-500/10 blur-3xl animate-float-slow" />
        </div>

        {/* Cursor glow */}
        <div
          className={`absolute pointer-events-none w-[500px] h-[500px] rounded-full blur-3xl transition-opacity duration-300
            bg-gradient-to-r from-teal-500/10 via-cyan-500/8 to-blue-500/10
            ${panelHover ? 'opacity-100' : 'opacity-0'}`}
          style={{
            transform: `translate(${panelMouse.x - 250}px, ${panelMouse.y - 250}px)`,
            transition: 'transform 0.1s linear, opacity 0.3s ease',
          }}
        />

        {/* Mobile logo (hidden on lg) */}
        <div className="lg:hidden flex items-center gap-2 mb-8">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500">
            <Stethoscope className="h-4.5 w-4.5 text-white h-5 w-5" />
          </div>
          <span className="text-lg font-bold text-white">CareConnect</span>
        </div>

        {/* Form card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="relative z-10 w-full max-w-sm"
        >
          {/* Heading */}
          <div className="mb-7">
            <h2 className="text-2xl font-bold text-white">
              {isLogin ? 'Welcome back 👋' : 'Create account'}
            </h2>
            <p className="text-slate-400 mt-1 text-sm">
              {isLogin ? 'Sign in to your CareConnect account' : 'Join CareConnect today — it\'s free'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <AnimatePresence mode="wait">
              {!isLogin && (
                <motion.div
                  key="register-fields"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-3.5 overflow-hidden"
                >
                  <GlowInput
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="Full name"
                    icon={<User className="h-4 w-4" />}
                  />

                  <div className="relative">
                    <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 z-10" />
                    <select
                      value={roleName}
                      onChange={(e) => setRoleName(e.target.value)}
                      className="w-full pl-10 h-11 rounded-lg border border-white/10 bg-slate-800/60 px-4 text-sm text-white focus:outline-none focus:border-teal-500/50"
                    >
                      <option value="patient" className="bg-slate-900">Patient</option>
                      <option value="doctor"  className="bg-slate-900">Doctor</option>
                    </select>
                  </div>

                  {roleName === 'patient' && (
                    <GlowInput
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Phone number (optional)"
                      icon={<Phone className="h-4 w-4" />}
                    />
                  )}
                  {roleName === 'doctor' && (
                    <GlowInput
                      value={specialisation}
                      onChange={(e) => setSpecialisation(e.target.value)}
                      placeholder="Specialisation (e.g. Cardiologist)"
                      required={roleName === 'doctor'}
                      icon={<Stethoscope className="h-4 w-4" />}
                    />
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <GlowInput
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Email address"
              icon={<Mail className="h-4 w-4" />}
            />

            <GlowInput
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="Password"
              icon={<Lock className="h-4 w-4" />}
              rightSlot={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-500 hover:text-slate-300 transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full h-11 bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-400 hover:to-cyan-400 text-white font-semibold shadow-lg shadow-teal-500/25 border-0 mt-1"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {isLogin ? 'Signing in…' : 'Creating account…'}
                </span>
              ) : (
                isLogin ? 'Sign In' : 'Create Account'
              )}
            </Button>
          </form>

          {/* Toggle */}
          <div className="mt-5 text-center text-sm">
            <span className="text-slate-500">
              {isLogin ? "Don't have an account? " : 'Already have an account? '}
            </span>
            <button
              type="button"
              onClick={() => {
              // BUG-16 FIX: reset ALL form fields when toggling, not just email + password
              setIsLogin(!isLogin);
              setEmail('');
              setPassword('');
              setName('');
              setPhone('');
              setSpecialisation('');
              setRoleName('patient');
            }}
              className="font-semibold text-teal-400 hover:text-teal-300 transition-colors"
            >
              {isLogin ? 'Sign up' : 'Sign in'}
            </button>
          </div>

          {/* ── Quick Demo Access ──────────────────────────────────────── */}
          <AnimatePresence>
            {isLogin && (
              <motion.div
                key="demo"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-6 pt-6 border-t border-white/8">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-widest text-center mb-3">
                    Quick Demo Access
                  </p>
                  <div className="space-y-2">
                    {DEMO_CREDENTIALS.map((cred) => (
                      <motion.button
                        key={cred.role}
                        type="button"
                        whileHover={{ x: 4, scale: 1.01 }}
                        whileTap={{ scale: 0.99 }}
                        onClick={() => fillDemo(cred)}
                        className="group w-full flex items-center gap-3 rounded-xl border border-white/8 bg-white/[0.03] hover:bg-white/[0.07] hover:border-teal-500/25 p-3 text-left transition-all duration-150"
                      >
                        <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${cred.color} flex-shrink-0 shadow-sm`}>
                          <cred.icon className="h-4 w-4 text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-white leading-none mb-0.5">{cred.role}</p>
                          <p className="text-xs text-slate-500 truncate">{cred.email}</p>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-600 group-hover:text-teal-400 transition-colors flex-shrink-0" />
                      </motion.button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-600 mt-3 text-center">Click any role to auto-fill credentials</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
