import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile, updateProfile, updatePassword } from '@/lib/api';
import { Stethoscope, DollarSign, Clock, FileText, Lock, Loader2, Save, Edit2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { motion } from 'framer-motion';

function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-border bg-card/80 backdrop-blur-sm shadow-card p-6 space-y-4">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">{icon}</div>
        <h2 className="font-display font-semibold text-foreground">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export default function DoctorProfile() {
  const { user, loginState } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState('');
  const [specialisation, setSpecialisation] = useState('');
  const [bio, setBio] = useState('');
  const [fee, setFee] = useState('');
  const [experience, setExperience] = useState('');

  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    getProfile().then(d => {
      setProfile(d);
      setName(d.name || '');
      setSpecialisation(d.specialisation || '');
      setBio(d.bio || '');
      setFee(d.consultation_fee?.toString() || '');
      setExperience(d.experience_years?.toString() || '');
    }).catch(() => toast.error('Failed to load profile')).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!name.trim() || name.trim().length < 2) { toast.error('Name must be at least 2 chars'); return; }
    setSaving(true);
    try {
      const updated = await updateProfile({
        name: name.trim(),
        specialisation: specialisation.trim(),
        bio: bio.trim(),
        consultation_fee: fee ? Number(fee) : undefined,
        experience_years: experience ? Number(experience) : undefined,
      });
      setProfile((p: any) => ({ ...p, ...updated.profile }));
      if (user) loginState({ ...user, name: name.trim() }, localStorage.getItem('token')!);
      setEditing(false);
      toast.success('Profile updated!');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPass.length < 8) { toast.error('New password must be at least 8 characters'); return; }
    if (newPass !== confirmPass) { toast.error('Passwords do not match'); return; }
    setChangingPass(true);
    try {
      await updatePassword(oldPass, newPass);
      toast.success('Password changed!');
      setOldPass(''); setNewPass(''); setConfirmPass('');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setChangingPass(false);
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center py-24">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );

  return (
    <motion.div className="max-w-2xl mx-auto space-y-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">Doctor Profile</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage your professional information</p>
        </div>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-primary text-xl font-bold text-white shadow-glow">
        {/* BUG-08 FIX: .filter(Boolean) guards against empty name producing undefined */}
        {user?.name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2)}
        </div>
      </div>

      <InfoCard title="Professional Information" icon={<Stethoscope className="h-4 w-4" />}>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Full Name</label>
            {editing ? <Input value={name} onChange={e => setName(e.target.value)} /> : <p className="text-foreground font-medium">{profile?.name || '—'}</p>}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><Stethoscope className="h-3.5 w-3.5"/>Specialisation</label>
            {editing ? <Input value={specialisation} onChange={e => setSpecialisation(e.target.value)} placeholder="e.g. Cardiology" /> : <p className="text-foreground font-medium">{profile?.specialisation || '—'}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><DollarSign className="h-3.5 w-3.5"/>Consultation Fee</label>
              {editing ? <Input value={fee} onChange={e => setFee(e.target.value)} type="number" min="0" placeholder="150" /> : <p className="text-foreground font-medium">${profile?.consultation_fee || '—'}</p>}
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><Clock className="h-3.5 w-3.5"/>Experience (yrs)</label>
              {editing ? <Input value={experience} onChange={e => setExperience(e.target.value)} type="number" min="0" placeholder="10" /> : <p className="text-foreground font-medium">{profile?.experience_years || '—'}</p>}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5"><FileText className="h-3.5 w-3.5"/>Bio / About</label>
            {editing ? (
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                placeholder="Write a short bio about yourself..."
              />
            ) : (
              <p className="text-foreground text-sm leading-relaxed">{profile?.bio || '—'}</p>
            )}
          </div>
          <div className="flex gap-2 pt-1">
            {editing ? (
              <>
                <Button onClick={handleSave} disabled={saving} className="gap-2 bg-primary text-white hover:bg-primary/90">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {saving ? 'Saving…' : 'Save Changes'}
                </Button>
                {/* BUG-07 FIX: Cancel resets ALL editing fields back to saved profile values */}
                <Button variant="outline" onClick={() => {
                  setEditing(false);
                  setName(profile?.name || '');
                  setSpecialisation(profile?.specialisation || '');
                  setBio(profile?.bio || '');
                  setFee(profile?.consultation_fee?.toString() || '');
                  setExperience(profile?.experience_years?.toString() || '');
                }} disabled={saving}>Cancel</Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => setEditing(true)} className="gap-2">
                <Edit2 className="h-4 w-4" /> Edit Profile
              </Button>
            )}
          </div>
        </div>
      </InfoCard>

      <InfoCard title="Change Password" icon={<Lock className="h-4 w-4" />}>
        <form onSubmit={handlePasswordChange} className="space-y-3">
          <Input type="password" value={oldPass} onChange={e => setOldPass(e.target.value)} placeholder="Current password" required />
          <Input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="New password (min 8 chars)" required minLength={8} />
          <Input type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} placeholder="Confirm new password" required />
          {newPass && confirmPass && newPass !== confirmPass && <p className="text-xs text-destructive">Passwords do not match</p>}
          {newPass && confirmPass && newPass === confirmPass && <p className="text-xs text-success flex items-center gap-1"><CheckCircle2 className="h-3 w-3"/>Passwords match</p>}
          <Button type="submit" disabled={changingPass || !oldPass || !newPass || !confirmPass || newPass !== confirmPass} className="w-full gap-2">
            {changingPass ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {changingPass ? 'Changing…' : 'Change Password'}
          </Button>
        </form>
      </InfoCard>
    </motion.div>
  );
}
