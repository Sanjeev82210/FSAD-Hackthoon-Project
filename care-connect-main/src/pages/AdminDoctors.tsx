import { useState, useEffect } from 'react';
import { getAllDoctors, approveDoctor, rejectDoctor, generateDoctorSlots, assignDoctorDepartment } from '@/lib/api';
import { api } from '@/lib/api';
import { Doctor } from '@/data/types';
import { toast } from 'sonner';
import { Search, CheckCircle, XCircle, Clock, Star, CalendarPlus, Building2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';

export default function AdminDoctors() {
  const [search, setSearch] = useState('');
  const [doctorsList, setDoctorsList] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'approved'>('all');
  // AlertDialog state for reject confirmation
  const [rejectTarget, setRejectTarget] = useState<{ id: number; name: string } | null>(null);
  // Approve with Department modal
  const [approveTarget, setApproveTarget] = useState<{ id: number; name: string } | null>(null);
  const [departments, setDepartments] = useState<{ id: number; name: string }[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<number | ''>('');
  const [approving, setApproving] = useState(false);
  // Assign Department modal (for already-approved doctors with no department)
  const [assignTarget, setAssignTarget] = useState<{ id: number; name: string } | null>(null);
  const [assignDeptId, setAssignDeptId] = useState<number | ''>('');
  const [assigning, setAssigning] = useState(false);
  // Generate Slots dialog state
  const [slotTarget, setSlotTarget] = useState<{ id: number; name: string } | null>(null);
  const [slotDate, setSlotDate] = useState('');
  const [slotStart, setSlotStart] = useState('09:00');
  const [slotEnd, setSlotEnd] = useState('17:00');
  const [slotDuration, setSlotDuration] = useState(30);
  const [slotGenerating, setSlotGenerating] = useState(false);

  const fetchDoctors = async () => {
    try {
      const res = await getAllDoctors();
      setDoctorsList(res.doctors || []);
    } catch {
      toast.error('Failed to load doctors');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchDoctors(); }, []);

  const handleApprove = async () => {
    if (!approveTarget || !selectedDeptId) return;
    setApproving(true);
    try {
      await approveDoctor(Number(approveTarget.id), Number(selectedDeptId));
      const deptName = departments.find(d => d.id === selectedDeptId)?.name ?? 'department';
      toast.success(`${approveTarget.name} approved and assigned to ${deptName}!`);
      setDoctorsList(prev => prev.map(d =>
        d.id === approveTarget.id
          ? { ...d, is_approved: true, department: deptName }
          : d
      ));
      setApproveTarget(null);
      setSelectedDeptId('');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to approve doctor');
    } finally {
      setApproving(false);
    }
  };

  // When the approve modal opens, fetch departments if not already loaded
  const openApproveModal = async (id: number, name: string) => {
    setApproveTarget({ id, name });
    setSelectedDeptId('');
    if (departments.length === 0) {
      try {
        const res = await api.get('/departments');
        setDepartments(res.data.departments || []);
      } catch {
        toast.error('Failed to load departments');
      }
    }
  };

  // Assign department to an already-approved doctor who has no department
  const openAssignModal = async (id: number, name: string) => {
    setAssignTarget({ id, name });
    setAssignDeptId('');
    if (departments.length === 0) {
      try {
        const res = await api.get('/departments');
        setDepartments(res.data.departments || []);
      } catch {
        toast.error('Failed to load departments');
      }
    }
  };

  const handleAssignDepartment = async () => {
    if (!assignTarget || !assignDeptId) return;
    setAssigning(true);
    try {
      await assignDoctorDepartment(Number(assignTarget.id), Number(assignDeptId));
      const deptName = departments.find(d => d.id === assignDeptId)?.name ?? 'department';
      toast.success(`${assignTarget.name} assigned to ${deptName}!`);
      setDoctorsList(prev => prev.map(d =>
        d.id === assignTarget.id ? { ...d, department: deptName } : d
      ));
      setAssignTarget(null);
      setAssignDeptId('');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to assign department');
    } finally {
      setAssigning(false);
    }
  };

  const handleRejectConfirmed = async () => {
    if (!rejectTarget) return;
    const { id, name } = rejectTarget;
    setRejectTarget(null);
    try {
      await rejectDoctor(id);
      toast.success(`${name}'s application has been rejected. Their account is preserved.`);
      setDoctorsList(prev => prev.filter(d => d.id !== id));
    } catch {
      toast.error('Failed to reject doctor');
    }
  };

  const handleGenerateSlots = async () => {
    if (!slotTarget || !slotDate) return;
    setSlotGenerating(true);
    try {
      const res = await generateDoctorSlots(slotTarget.id, {
        date: slotDate, startTime: slotStart, endTime: slotEnd, duration: slotDuration
      });
      toast.success(res.message);
      setSlotTarget(null);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to generate slots');
    } finally {
      setSlotGenerating(false);
    }
  };

  const filtered = doctorsList.filter(d => {
    const matchSearch =
      d.name?.toLowerCase().includes(search.toLowerCase()) ||
      d.specialisation?.toLowerCase().includes(search.toLowerCase()) ||
      (d as any).department?.toLowerCase().includes(search.toLowerCase());
    const matchTab =
      activeTab === 'all' ||
      (activeTab === 'pending' && !d.is_approved) ||
      (activeTab === 'approved' && d.is_approved);
    return matchSearch && matchTab;
  });

  const pendingCount  = doctorsList.filter(d => !d.is_approved).length;
  const approvedCount = doctorsList.filter(d =>  d.is_approved).length;

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">Doctors Management</h1>
            <p className="text-muted-foreground">Approve, manage and monitor medical staff</p>
          </div>
          <div className="flex items-center gap-2">
            {pendingCount > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-warning/10 border border-warning/20 px-3 py-1.5 text-sm font-semibold text-warning-foreground">
                <Clock className="h-3.5 w-3.5" />
                {pendingCount} pending
              </span>
            )}
          </div>
        </div>

        {/* Tabs + Search */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex rounded-lg border border-border bg-secondary/50 p-1 gap-1">
            {[
              { key: 'all',      label: `All (${doctorsList.length})` },
              { key: 'pending',  label: `Pending (${pendingCount})` },
              { key: 'approved', label: `Approved (${approvedCount})` },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as typeof activeTab)}
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition-all ${
                  activeTab === tab.key
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or specialisation..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Doctor Cards Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl border border-border bg-card animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-12 text-center">
            <p className="text-muted-foreground">No doctors found matching your criteria.</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {filtered.map((doc, i) => (
                <motion.div
                  key={doc.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: i * 0.05 }}
                  className="rounded-xl border border-border bg-card p-5 shadow-card flex flex-col gap-4"
                >
                  {/* Header */}
                  <div className="flex items-start gap-3">
                    <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-primary text-lg font-bold text-primary-foreground">
                      {doc.name?.charAt(0) || 'D'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground truncate">{doc.name}</p>
                      <p className="text-sm text-muted-foreground truncate">{doc.specialisation || 'No specialisation listed'}</p>
                      {(doc as any).department && (
                        <span className="inline-block mt-1 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold text-accent uppercase tracking-wider">
                          {(doc as any).department}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Meta */}
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-sm">
                      <Star className="h-3.5 w-3.5 text-warning fill-warning" />
                      <span className="font-medium text-foreground">{doc.rating ? Number(doc.rating).toFixed(1) : '—'}</span>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold flex items-center gap-1 ${
                      doc.is_approved
                        ? 'bg-success/10 text-success'
                        : 'bg-warning/10 text-warning-foreground'
                    }`}>
                      {doc.is_approved
                        ? <><CheckCircle className="h-3 w-3" /> Approved</>
                        : <><Clock className="h-3 w-3" /> Pending</>
                      }
                    </span>
                  </div>

                  {/* Email */}
                  <p className="text-xs text-muted-foreground truncate">{doc.email}</p>

                  {/* Actions */}
                  {!doc.is_approved && (
                    <div className="flex gap-2 pt-1 border-t border-border">
                      <Button
                        size="sm"
                        className="flex-1 bg-success text-success-foreground hover:bg-success/90"
                        onClick={() => openApproveModal(Number(doc.id), doc.name)}
                      >
                        <CheckCircle className="h-3.5 w-3.5 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-destructive border-destructive/30 hover:bg-destructive/10"
                        onClick={() => setRejectTarget({ id: Number(doc.id), name: doc.name })}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Reject
                      </Button>
                    </div>
                  )}
                  {/* Assign Department — for approved doctors with no department */}
                  {doc.is_approved && !(doc as any).department && (
                    <div className="pt-1 border-t border-warning/30 bg-warning/5 rounded-b-xl -mx-5 -mb-4 px-5 pb-4">
                      <p className="text-[11px] text-warning-foreground mb-2 flex items-center gap-1">
                        <Building2 className="h-3 w-3" />
                        No department assigned
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full gap-1.5 text-warning-foreground border-warning/40 hover:bg-warning/10"
                        onClick={() => openAssignModal(Number(doc.id), doc.name)}
                      >
                        <Building2 className="h-3.5 w-3.5" />
                        Assign Department
                      </Button>
                    </div>
                  )}
                  {/* Generate Slots — for approved doctors */}
                  {doc.is_approved && (
                    <div className="pt-1 border-t border-border">
                      <Button
                        size="sm"
                        variant="outline"
                        className="w-full gap-1.5 text-primary border-primary/30 hover:bg-primary/10"
                        onClick={() => { setSlotTarget({ id: Number(doc.id), name: doc.name }); setSlotDate(''); }}
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Generate Slots
                      </Button>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      {/* Assign Department Dialog (for already-approved doctors) */}
      <Dialog open={!!assignTarget} onOpenChange={(open) => { if (!open) { setAssignTarget(null); setAssignDeptId(''); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-warning-foreground" />
              Assign Department
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              <strong>{assignTarget?.name}</strong> is approved but has no department. Assign one below:
            </p>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Department *</Label>
              <select
                value={assignDeptId}
                onChange={e => setAssignDeptId(Number(e.target.value))}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">— Select a department —</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setAssignTarget(null); setAssignDeptId(''); }}>Cancel</Button>
            <Button
              onClick={handleAssignDepartment}
              disabled={!assignDeptId || assigning}
              className="bg-primary text-primary-foreground"
            >
              {assigning ? 'Assigning…' : 'Assign Department'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve with Department Dialog */}
      <Dialog open={!!approveTarget} onOpenChange={(open) => { if (!open) { setApproveTarget(null); setSelectedDeptId(''); } }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-success" />
              Approve Doctor
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Approving <strong>{approveTarget?.name}</strong>. Select a department to assign them to:
            </p>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Department *</Label>
              <select
                value={selectedDeptId}
                onChange={e => setSelectedDeptId(Number(e.target.value))}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">— Select a department —</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setApproveTarget(null); setSelectedDeptId(''); }}>Cancel</Button>
            <Button
              onClick={handleApprove}
              disabled={!selectedDeptId || approving}
              className="bg-success text-success-foreground hover:bg-success/90"
            >
              {approving ? 'Approving…' : 'Approve & Assign'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Confirmation AlertDialog (replaces window.confirm) */}
      <AlertDialog open={!!rejectTarget} onOpenChange={() => setRejectTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Doctor Application?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reject <strong>Dr. {rejectTarget?.name}</strong>'s application and remove their doctor profile.
              Their user account will be kept intact. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRejectConfirmed}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Reject Application
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Generate Slots Dialog */}
      <Dialog open={!!slotTarget} onOpenChange={() => setSlotTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarPlus className="h-5 w-5 text-primary" />
              Generate Slots — {slotTarget?.name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Date</Label>
              <Input
                type="date"
                value={slotDate}
                onChange={e => setSlotDate(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-sm font-medium mb-1.5 block">Start Time</Label>
                <Input type="time" value={slotStart} onChange={e => setSlotStart(e.target.value)} />
              </div>
              <div>
                <Label className="text-sm font-medium mb-1.5 block">End Time</Label>
                <Input type="time" value={slotEnd} onChange={e => setSlotEnd(e.target.value)} />
              </div>
            </div>
            <div>
              <Label className="text-sm font-medium mb-1.5 block">Consultation Duration</Label>
              <select
                value={slotDuration}
                onChange={e => setSlotDuration(Number(e.target.value))}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes (default)</option>
                <option value={45}>45 minutes</option>
                <option value={60}>60 minutes</option>
              </select>
            </div>
            {slotDate && slotStart && slotEnd && (() => {
              const startMin = parseInt(slotStart.split(':')[0]) * 60 + parseInt(slotStart.split(':')[1]);
              const endMin   = parseInt(slotEnd.split(':')[0])   * 60 + parseInt(slotEnd.split(':')[1]);
              const count    = Math.max(0, Math.floor((endMin - startMin) / slotDuration));
              return endMin <= startMin
                ? <p className="text-xs text-destructive text-center">⚠ End time must be after start time</p>
                : <p className="text-xs text-muted-foreground text-center">Will generate ~{count} slot{count !== 1 ? 's' : ''}</p>;
            })()}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSlotTarget(null)}>Cancel</Button>
            <Button
              onClick={handleGenerateSlots}
              disabled={!slotDate || slotGenerating || (
                slotStart && slotEnd &&
                (parseInt(slotEnd.split(':')[0]) * 60 + parseInt(slotEnd.split(':')[1])) <=
                (parseInt(slotStart.split(':')[0]) * 60 + parseInt(slotStart.split(':')[1]))
              )}
              className="bg-primary text-primary-foreground"
            >
              {slotGenerating ? 'Generating…' : 'Generate Slots'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
