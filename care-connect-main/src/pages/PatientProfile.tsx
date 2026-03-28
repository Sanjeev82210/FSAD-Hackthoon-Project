import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getProfile, updateProfile, updatePassword } from '@/lib/api';
import { User, Mail, Phone, Calendar, Lock, Loader2, CheckCircle2, Edit2, Save } from 'lucide-react';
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

export default function PatientProfile() {
  const { user, loginState } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Editable fields
  const [name, setName]   = useState('');
  const [phone, setPhone]   = useState('');
  const [dob, setDob]     = useState('');

  // Password change
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  useEffect(() => {
    getProfile().then(d => {
      setProfile(d);
      setName(d.name || '');
      setPhone(d.phone || '');
      setDob(d.date_of_birth ? d.date_of_birth.split('T')[0] : '');
    }).catch(() => toast.error('Failed to load profile')).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!name.trim() || name.trim().length < 2) { toast.error('Name must be at least 2 characters'); return; }
    setSaving(true);
    try {
      const updated = await updateProfile({ name: name.trim(), phone: phone.trim(), date_of_birth: dob || undefined });
      setProfile((p: any) => ({ ...p, ...updated.profile }));
      // Update AuthContext so header name changes immediately
      if (user) loginState({ ...user, name: name.trim() }, localStorage.getItem('token')!);
      setEditing(false);
      toast.success('Profile updated successfully!');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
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
      toast.success('Password changed successfully!');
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">My Profile</h1>
          <p className="text-muted-foreground text-sm mt-0.5">Manage your personal information and security</p>
        </div>
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-primary text-xl font-bold text-white shadow-glow">
        {/* BUG-04 FIX: .filter(Boolean) guards against empty string producing undefined */}
        {user?.name.split(' ').filter(Boolean).map(n => n[0]).join('').slice(0, 2)}
        </div>
      </div>

      {/* Personal Info Card */}
      <InfoCard title="Personal Information" icon={<User className="h-4 w-4" />}>
        <div className="grid gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Full Name</label>
            {editing ? (
              <Input value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" />
            ) : (
              <p className="text-foreground font-medium">{profile?.name || '—'}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5" /> Email
            </label>
            <p className="text-foreground font-medium">{profile?.email}</p>
            <p className="text-xs text-muted-foreground">Email cannot be changed</p>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5" /> Phone
            </label>
            {editing ? (
              <Input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+91 98765 43210" type="tel" />
            ) : (
              <p className="text-foreground font-medium">{profile?.phone || '—'}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" /> Date of Birth
            </label>
            {editing ? (
              <Input value={dob} onChange={e => setDob(e.target.value)} type="date" max={new Date().toISOString().split('T')[0]} />
            ) : (
              // BUG-13 FIX: format DOB as human-readable string in view mode
              <p className="text-foreground font-medium">
                {dob
                  ? new Date(dob + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
                  : '—'}
              </p>
            )}
          </div>
        </div>

        <div className="flex gap-2 pt-2">
          {editing ? (
            <>
              <Button onClick={handleSave} disabled={saving} className="gap-2 bg-primary text-white hover:bg-primary/90">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? 'Saving…' : 'Save Changes'}
              </Button>
              {/* BUG-02 FIX: cancel resets all three fields including dob */}
              <Button variant="outline" onClick={() => { setEditing(false); setName(profile?.name || ''); setPhone(profile?.phone || ''); setDob(profile?.date_of_birth ? profile.date_of_birth.split('T')[0] : ''); }} disabled={saving}>
                Cancel
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => setEditing(true)} className="gap-2">
              <Edit2 className="h-4 w-4" /> Edit Profile
            </Button>
          )}
        </div>
      </InfoCard>

      {/* Change Password Card */}
      <InfoCard title="Change Password" icon={<Lock className="h-4 w-4" />}>
        <form onSubmit={handlePasswordChange} className="space-y-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Current Password</label>
            <Input type="password" value={oldPass} onChange={e => setOldPass(e.target.value)} placeholder="Enter current password" required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">New Password</label>
            <Input type="password" value={newPass} onChange={e => setNewPass(e.target.value)} placeholder="Min 8 characters" required minLength={8} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Confirm New Password</label>
            <Input type="password" value={confirmPass} onChange={e => setConfirmPass(e.target.value)} placeholder="Re-enter new password" required />
            {newPass && confirmPass && newPass !== confirmPass && (
              <p className="text-xs text-destructive">Passwords do not match</p>
            )}
            {newPass && confirmPass && newPass === confirmPass && (
              <p className="text-xs text-success flex items-center gap-1"><CheckCircle2 className="h-3 w-3" />Passwords match</p>
            )}
          </div>
          <Button type="submit" disabled={changingPass || !oldPass || !newPass || !confirmPass || newPass !== confirmPass} className="gap-2 w-full">
            {changingPass ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {changingPass ? 'Changing…' : 'Change Password'}
          </Button>
        </form>
      </InfoCard>
    </motion.div>
  );
}
