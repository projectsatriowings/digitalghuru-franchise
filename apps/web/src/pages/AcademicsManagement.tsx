import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { apiFetch } from '../services/api';
import { Batch, Subject } from '../types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ConfirmationModal } from '../components/ConfirmationModal';
import { StudentAvatar } from '../components/StudentAvatar';
import { SchedulePicker } from '../components/SchedulePicker';
import { AddStaffModal } from '../components/staff/AddStaffModal';
import {
  Layers,
  BookOpen,
  Plus,
  X,
  Users,
  Edit2,
  Trash2,
  Power,
  GraduationCap,
  CheckCircle2,
  Search,
  UserCheck,
  UserPlus,
  ChevronRight,
  ChevronLeft,
  Sparkles,
  BookMarked,
  Info,
  Calendar,
  Clock,
  ArrowLeft,
  Check,
  AlertCircle,
  Phone,
  Award,
  RefreshCw,
  Loader2,
} from 'lucide-react';

interface StaffOption {
  staffProfileId: string;
  userId: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  employeeCode: string | null;
  designation: string;
}

interface StudentOption {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  photoUrl?: string | null;
  status: string;
}

interface AcademicsManagementProps {
  onNavigateTab?: (tab: string) => void;
}

export const AcademicsManagement: React.FC<AcademicsManagementProps> = ({ onNavigateTab }) => {
  const { activeInstitute, user } = useAuth();
  const { success, error, info } = useToast();

  const [batches, setBatches] = useState<Batch[]>([]);
  const [availableStaff, setAvailableStaff] = useState<StaffOption[]>([]);
  const [instituteStudents, setInstituteStudents] = useState<StudentOption[]>([]);
  const [franchiseCourses, setFranchiseCourses] = useState<any[]>([]);
  const [showAddTrainerModal, setShowAddTrainerModal] = useState(false);
  const [noBranchContext, setNoBranchContext] = useState(false);
  const [loading, setLoading] = useState(true);

  // Search & Filter state for batches
  const [batchSearch, setBatchSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [yearFilter, setYearFilter] = useState<string>('ALL');

  // Currently viewed/selected batch for full details
  const [selectedBatchDetails, setSelectedBatchDetails] = useState<Batch | null>(null);
  const [batchDetailTab, setBatchDetailTab] = useState<'overview' | 'subjects' | 'students' | 'allocations' | 'staff'>('overview');
  const [batchDetailLoading, setBatchDetailLoading] = useState(false);

  // Modals
  const [showBatchModal, setShowBatchModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [batchStep, setBatchStep] = useState<1 | 2 | 3>(1);
  const [batchModalError, setBatchModalError] = useState<string | null>(null);

  // Batch Subject Modals
  const [showAddSubjectModal, setShowAddSubjectModal] = useState(false);
  const [editingBatchSubject, setEditingBatchSubject] = useState<any | null>(null);

  // Enroll Student Modal
  const [showEnrollModal, setShowEnrollModal] = useState(false);
  const [selectedStudentToEnroll, setSelectedStudentToEnroll] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');

  // Assign Staff Modal
  const [showAssignStaffModal, setShowAssignStaffModal] = useState(false);
  const [selectedStaffToAssign, setSelectedStaffToAssign] = useState('');
  const [isAssigningStaff, setIsAssigningStaff] = useState(false);

  // Student Subject Allocations Modal
  const [allocatingStudent, setAllocatingStudent] = useState<any | null>(null);
  const [selectedAllocationSubjectIds, setSelectedAllocationSubjectIds] = useState<string[]>([]);
  const [allocationLoading, setAllocationLoading] = useState(false);

  // Confirmation Modals
  const [confirmDeactivate, setConfirmDeactivate] = useState<{ isOpen: boolean; batch: Batch | null }>({
    isOpen: false,
    batch: null,
  });
  const [confirmDeleteBatch, setConfirmDeleteBatch] = useState<{ isOpen: boolean; batch: Batch | null }>({
    isOpen: false,
    batch: null,
  });
  const [deleteBatchLoading, setDeleteBatchLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [confirmRemoveSubject, setConfirmRemoveSubject] = useState<{ isOpen: boolean; subjectId: string; subjectName: string }>({
    isOpen: false,
    subjectId: '',
    subjectName: '',
  });

  // Batch Form State
  const [batchForm, setBatchForm] = useState({
    name: '',
    code: '',
    academicYear: '2026-2027',
    startDate: new Date().toISOString().split('T')[0],
    endDate: '',
    description: '',
    schedule: '',
    isActive: true,
    courseId: '',
    staffProfileIds: [] as string[],
  });

  // Subject Inside Batch Form State
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    code: '',
    description: '',
    staffProfileId: '',
    schedule: '',
    isActive: true,
  });

  // Fetch initial batch list and helper options (supports silent background sync)
  const fetchData = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      setIsSyncing(true);
      setNoBranchContext(false);
      const [batchesRes, staffRes, studentsRes] = await Promise.all([
        apiFetch(`/academics/batches?refresh=true&_t=${Date.now()}`, { skipCache: true }),
        apiFetch(`/academics/staff?_t=${Date.now()}`, { skipCache: true }).catch(() => ({ data: { staff: [] } })),
        apiFetch(`/students?status=ACTIVE&_t=${Date.now()}`, { skipCache: true }).catch(() => ({ data: { students: [] } })),
      ]);

      setBatches(batchesRes.data?.batches || []);
      setAvailableStaff(staffRes.data?.staff || []);
      setInstituteStudents(studentsRes.data?.students || []);

      // Load ONLY courses assigned to this franchise (strict franchise boundary)
      try {
        let frCourses: any[] = [];
        const ctxRes = await apiFetch('/courses/my-franchise-context').catch(() => null);
        const fr = ctxRes?.data?.franchise || null;
        if (fr?.id) {
          const fcRes = await apiFetch(`/courses/franchise/${fr.id}`).catch(() => null);
          const allCourses = fcRes?.data || [];
          frCourses = Array.from(
            new Map(allCourses.filter((c: any) => c.isSelected || c.isPermitted).map((c: any) => [c.id, c])).values()
          );
        }
        setFranchiseCourses(frCourses);
      } catch (e) {
        console.warn('Could not load franchise courses for academics:', e);
        setFranchiseCourses([]);
      }
    } catch (err: any) {
      if (err.message && err.message.toLowerCase().includes('no campus branches currently assigned')) {
        setNoBranchContext(true);
        setBatches([]);
      } else {
        if (!silent) error(err.message || 'Failed to load academics data');
      }
    } finally {
      if (!silent) setLoading(false);
      setIsSyncing(false);
    }
  }, [error]);

  useEffect(() => {
    setSelectedBatchDetails(null);
    fetchData();

    // Auto-sync whenever user focuses the window (e.g. returning from DB editor/tool)
    const handleFocus = () => fetchData(true);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchData(true);
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchData, activeInstitute?.id]);

  const [openingBatchId, setOpeningBatchId] = useState<string | null>(null);

  // Load detailed batch with subjects, roster, allocations and faculty
  const loadBatchDetails = async (batchId: string, fallbackBatch?: Batch) => {
    setOpeningBatchId(batchId);
    setBatchDetailLoading(true);
    if (fallbackBatch) {
      setSelectedBatchDetails(fallbackBatch);
    }
    try {
      const res = await apiFetch(`/academics/batches/${batchId}?_t=${Date.now()}`, {
        skipCache: true,
      });
      if (res.success && res.data?.batch) {
        setSelectedBatchDetails(res.data.batch);
      }
    } catch (err: any) {
      console.error('[loadBatchDetails error]', err);
      if (!fallbackBatch) {
        error(err.message || 'Failed to load batch details');
      }
    } finally {
      setBatchDetailLoading(false);
      setOpeningBatchId(null);
    }
  };

  // Open Edit Batch
  const handleOpenEditBatch = (b: Batch) => {
    setEditingBatch(b);
    setBatchStep(1);
    setBatchModalError(null);
    setBatchForm({
      name: b.name,
      code: b.code || '',
      academicYear: b.academicYear,
      startDate: b.startDate ? new Date(b.startDate).toISOString().split('T')[0] : '',
      endDate: b.endDate ? new Date(b.endDate).toISOString().split('T')[0] : '',
      description: b.description || '',
      schedule: b.schedule || '',
      isActive: b.isActive,
      courseId: b.courseId || '',
      staffProfileIds: b.staffAssignments?.map((sa: any) => sa.staffProfileId) || [],
    });
    setShowBatchModal(true);
  };

  // Save Batch (Create or Edit)
  const handleSaveBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBatch && batchStep !== 3) {
      // Must not create batch until step 3 is reached and user explicitly confirms
      return;
    }
    try {
      if (editingBatch) {
        const res = await apiFetch(`/academics/batches/${editingBatch.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: batchForm.name,
            code: batchForm.code || undefined,
            academicYear: batchForm.academicYear,
            startDate: batchForm.startDate || undefined,
            endDate: batchForm.endDate || null,
            description: batchForm.description || null,
            schedule: batchForm.schedule || null,
            isActive: batchForm.isActive,
            courseId: batchForm.courseId || null,
          }),
        });
        if (res.success) {
          success(`Batch '${batchForm.name}' updated successfully`);
          setShowBatchModal(false);
          setEditingBatch(null);
          await fetchData();
          if (selectedBatchDetails?.id === editingBatch.id) {
            loadBatchDetails(editingBatch.id);
          }
        }
      } else {
        const res = await apiFetch('/academics/batches', {
          method: 'POST',
          body: JSON.stringify({
            name: batchForm.name,
            code: batchForm.code || undefined,
            academicYear: batchForm.academicYear,
            startDate: batchForm.startDate || undefined,
            endDate: batchForm.endDate || undefined,
            description: batchForm.description || undefined,
            schedule: batchForm.schedule || undefined,
            isActive: batchForm.isActive,
            courseId: batchForm.courseId || undefined,
            staffProfileIds: batchForm.staffProfileIds.length > 0 ? batchForm.staffProfileIds : undefined,
          }),
        });
        if (res.success && res.data?.batch) {
          success(`Batch '${batchForm.name}' created successfully`);
          setShowBatchModal(false);
          setBatchForm({
            name: '',
            code: '',
            academicYear: '2026-2027',
            startDate: new Date().toISOString().split('T')[0],
            endDate: '',
            description: '',
            schedule: '',
            isActive: true,
            courseId: '',
            staffProfileIds: [] as string[],
          });
          await fetchData();
          // Prompt requirement 1.2: "After saving, navigate to the batch details page."
          loadBatchDetails(res.data.batch.id);
        }
      }
    } catch (err: any) {
      error(err.message || 'Failed to save batch');
    }
  };

  // Toggle Batch Active/Inactive Status
  const handleToggleBatchStatus = async (b: Batch) => {
    try {
      const nextStatus = !b.isActive;
      const res = await apiFetch(`/academics/batches/${b.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextStatus }),
      });
      if (res.success) {
        success(`Batch '${b.name}' ${nextStatus ? 'activated' : 'deactivated'} successfully`);
        setConfirmDeactivate({ isOpen: false, batch: null });
        fetchData();
        if (selectedBatchDetails?.id === b.id) {
          loadBatchDetails(b.id);
        }
      }
    } catch (err: any) {
      error(err.message || 'Failed to change batch status');
    }
  };

  // Manual Trigger to Synchronize directly with Database
  const handleManualSync = async () => {
    await fetchData();
    info('Synchronized with database');
  };

  // Delete Batch Permanently from Database
  const handleDeleteBatch = async () => {
    if (!confirmDeleteBatch.batch) return;
    setDeleteBatchLoading(true);
    try {
      const res = await apiFetch(`/academics/batches/${confirmDeleteBatch.batch.id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        success(res.message || 'Batch deleted from database');
        setConfirmDeleteBatch({ isOpen: false, batch: null });
        fetchData();
        if (selectedBatchDetails?.id === confirmDeleteBatch.batch.id) {
          setSelectedBatchDetails(null);
        }
      } else {
        error(res.error || 'Failed to delete batch');
      }
    } catch (err: any) {
      error(err.message || 'Failed to delete batch');
    } finally {
      setDeleteBatchLoading(false);
    }
  };

  // Add or Edit Subject inside Batch
  const handleSaveBatchSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchDetails) return;
    try {
      if (editingBatchSubject) {
        const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/subjects/${editingBatchSubject.subjectId || editingBatchSubject.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: subjectForm.name,
            code: subjectForm.code && subjectForm.code.trim() ? subjectForm.code.trim() : null,
            description: subjectForm.description || undefined,
            staffProfileId: subjectForm.staffProfileId || null,
            schedule: subjectForm.schedule || undefined,
            isActive: subjectForm.isActive,
          }),
        });
        if (res.success) {
          success(`Subject '${subjectForm.name}' updated inside batch`);
          setShowAddSubjectModal(false);
          setEditingBatchSubject(null);
          await loadBatchDetails(selectedBatchDetails.id);
          fetchData(true);
        }
      } else {
        const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/subjects`, {
          method: 'POST',
          body: JSON.stringify({
            name: subjectForm.name,
            code: subjectForm.code && subjectForm.code.trim() ? subjectForm.code.trim() : null,
            description: subjectForm.description || undefined,
            staffProfileId: subjectForm.staffProfileId || undefined,
            schedule: subjectForm.schedule || undefined,
            isActive: subjectForm.isActive,
          }),
        });
        if (res.success) {
          success(`Subject '${subjectForm.name}' added to batch successfully`);
          setShowAddSubjectModal(false);
          setSubjectForm({
            name: '',
            code: '',
            description: '',
            staffProfileId: '',
            schedule: '',
            isActive: true,
          });
          await loadBatchDetails(selectedBatchDetails.id);
          fetchData(true);
        }
      }
    } catch (err: any) {
      error(err.message || 'Failed to save subject inside batch');
    }
  };

  // Remove Subject from Batch
  const handleRemoveSubject = async () => {
    if (!selectedBatchDetails || !confirmRemoveSubject.subjectId) return;
    try {
      const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/subjects/${confirmRemoveSubject.subjectId}`, {
        method: 'DELETE',
      });
      if (res.success) {
        success(`Subject '${confirmRemoveSubject.subjectName}' removed from batch`);
        setConfirmRemoveSubject({ isOpen: false, subjectId: '', subjectName: '' });
        await loadBatchDetails(selectedBatchDetails.id);
        fetchData(true);
      }
    } catch (err: any) {
      error(err.message || 'Failed to remove subject from batch');
    }
  };

  // Enroll Student in Batch
  const handleEnrollStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchDetails || !selectedStudentToEnroll) return;
    try {
      const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/enroll`, {
        method: 'POST',
        body: JSON.stringify({ studentId: selectedStudentToEnroll }),
      });
      if (res.success) {
        success(res.message || 'Student enrolled in batch');
        setShowEnrollModal(false);
        setSelectedStudentToEnroll('');
        setStudentSearchQuery('');
        await loadBatchDetails(selectedBatchDetails.id);
        fetchData(true);
      }
    } catch (err: any) {
      error(err.message || 'Failed to enroll student');
    }
  };

  // Unenroll Student from Batch
  const handleUnenrollStudent = async (studentId: string, studentName: string) => {
    if (!selectedBatchDetails) return;
    try {
      const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/enroll/${studentId}`, {
        method: 'DELETE',
      });
      if (res.success) {
        success(`${studentName} removed from batch roster`);
        await loadBatchDetails(selectedBatchDetails.id);
        fetchData(true);
      }
    } catch (err: any) {
      error(err.message || 'Failed to unenroll student');
    }
  };

  // Open Student Subject Allocations Modal
  const handleOpenAllocationModal = (student: any) => {
    setAllocatingStudent(student);
    const existingAllocated = student.allocatedSubjects?.map((s: any) => s.id) || [];
    setSelectedAllocationSubjectIds(existingAllocated);
  };

  // Save Student Subject Allocations
  const handleSaveStudentAllocations = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchDetails || !allocatingStudent) return;
    try {
      setAllocationLoading(true);
      const res = await apiFetch(`/academics/batches/${selectedBatchDetails.id}/students/${allocatingStudent.id}/subjects`, {
        method: 'POST',
        body: JSON.stringify({ subjectIds: selectedAllocationSubjectIds }),
      });
      if (res.success) {
        success(`Subject allocations updated for ${allocatingStudent.firstName} ${allocatingStudent.lastName}`);
        setAllocatingStudent(null);
        await loadBatchDetails(selectedBatchDetails.id);
      }
    } catch (err: any) {
      error(err.message || 'Failed to save subject allocations');
    } finally {
      setAllocationLoading(false);
    }
  };

  // Assign Staff to Batch
  const handleAssignStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchDetails || !selectedStaffToAssign || isAssigningStaff) return;
    const batchId = selectedBatchDetails.id;
    const staffId = selectedStaffToAssign;
    setIsAssigningStaff(true);
    try {
      const res = await apiFetch(`/academics/batches/${batchId}/staff`, {
        method: 'POST',
        body: JSON.stringify({ staffProfileId: staffId }),
      });
      if (res.success) {
        success('Trainer assigned to batch faculty');
        setShowAssignStaffModal(false);
        setSelectedStaffToAssign('');
        // 1. Optimistic state update: update selectedBatchDetails immediately so tab count & list update instantly
        if (res.data?.batch?.staffAssignments && Array.isArray(res.data.batch.staffAssignments)) {
          setSelectedBatchDetails((prev) =>
            prev && prev.id === batchId
              ? {
                ...prev,
                staffAssignments: res.data.batch.staffAssignments,
              }
              : prev
          );
        } else {
          const staffObj = availableStaff.find((s) => s.staffProfileId === staffId);
          if (staffObj) {
            setSelectedBatchDetails((prev) => {
              if (!prev || prev.id !== batchId) return prev;
              const existing = prev.staffAssignments || [];
              if (existing.some((item: any) => item.staffProfileId === staffId)) return prev;
              return {
                ...prev,
                staffAssignments: [
                  ...existing,
                  {
                    id: `temp-${Date.now()}`,
                    staffProfileId: staffId,
                    batchId,
                    staffProfile: {
                      id: staffId,
                      user: {
                        id: staffObj.userId,
                        fullName: staffObj.fullName,
                        email: staffObj.email,
                        phone: staffObj.phone,
                      },
                    },
                  },
                ],
              };
            });
          }
        }

        // 2. Fetch fresh detailed batch from server to ensure complete consistency
        loadBatchDetails(batchId).catch(console.error);
        fetchData(true).catch(console.error);
      }
    } catch (err: any) {
      error(err.message || 'Failed to assign trainer to batch');
    } finally {
      setIsAssigningStaff(false);
    }
  };

  // Remove Staff from Batch
  const handleRemoveStaff = async (staffProfileId: string, staffName: string) => {
    if (!selectedBatchDetails) return;
    const batchId = selectedBatchDetails.id;
    try {
      // 1. Optimistic state update: remove staff member immediately from UI
      setSelectedBatchDetails((prev) =>
        prev && prev.id === batchId
          ? {
            ...prev,
            staffAssignments: (prev.staffAssignments || []).filter(
              (item: any) => item.staffProfileId !== staffProfileId
            ),
          }
          : prev
      );

      const res = await apiFetch(`/academics/batches/${batchId}/staff/${staffProfileId}`, {
        method: 'DELETE',
      });
      if (res.success) {
        success(`${staffName} removed from batch faculty`);
        setSelectedBatchDetails((prev) =>
          prev
            ? {
              ...prev,
              staffAssignments: (prev.staffAssignments || []).filter(
                (fa: any) => fa.staffProfileId !== staffProfileId && fa.id !== staffProfileId
              ),
            }
            : prev
        );
        await loadBatchDetails(batchId);
        fetchData(true);
      } else {
        await loadBatchDetails(batchId);
      }
    } catch (err: any) {
      error(err.message || 'Failed to remove staff');
      await loadBatchDetails(batchId);
    }
  };

  // Filtered Batches List
  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      const matchesSearch =
        b.name.toLowerCase().includes(batchSearch.toLowerCase()) ||
        (b.code && b.code.toLowerCase().includes(batchSearch.toLowerCase())) ||
        b.academicYear.toLowerCase().includes(batchSearch.toLowerCase());
      const matchesStatus =
        statusFilter === 'ALL' ? true : statusFilter === 'ACTIVE' ? b.isActive : !b.isActive;
      const matchesYear = yearFilter === 'ALL' ? true : b.academicYear === yearFilter;
      return matchesSearch && matchesStatus && matchesYear;
    });
  }, [batches, batchSearch, statusFilter, yearFilter]);

  // Unique Academic Years for filtering
  const academicYears = useMemo(() => {
    const set = new Set(batches.map((b) => b.academicYear));
    return Array.from(set);
  }, [batches]);

  // Keyboard navigation & modal dismiss
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showAddTrainerModal) {
          setShowAddTrainerModal(false);
        } else if (showEnrollModal) {
          setShowEnrollModal(false);
        } else if (showAssignStaffModal) {
          setShowAssignStaffModal(false);
        } else if (showAddSubjectModal) {
          setShowAddSubjectModal(false);
        } else if (showBatchModal) {
          setShowBatchModal(false);
        } else if (selectedBatchDetails) {
          setSelectedBatchDetails(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showAddTrainerModal, showEnrollModal, showAssignStaffModal, showAddSubjectModal, showBatchModal, selectedBatchDetails]);

  // Eligible students for enrollment
  const enrolledStudentIds = useMemo(() => {
    return new Set(selectedBatchDetails?.enrolledStudents?.map((s) => s.id) || []);
  }, [selectedBatchDetails]);

  const availableStudentsForEnroll = useMemo(() => {
    return instituteStudents.filter(
      (s) =>
        !enrolledStudentIds.has(s.id) &&
        (s.firstName.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
          s.lastName.toLowerCase().includes(studentSearchQuery.toLowerCase()) ||
          s.admissionNumber.toLowerCase().includes(studentSearchQuery.toLowerCase()))
    );
  }, [instituteStudents, enrolledStudentIds, studentSearchQuery]);

  // -------------------------------------------------------------
  // RENDER: BATCH DETAILS VIEW
  // -------------------------------------------------------------
  if (selectedBatchDetails) {
    const subjectsInBatch = selectedBatchDetails.batchSubjects || [];
    const enrolledStudents = selectedBatchDetails.enrolledStudents || [];
    const facultyAssigned = selectedBatchDetails.staffAssignments || [];

    return (
      <div className="space-y-6 animate-fadeIn">
        {/* Detail Top Header */}
        <div className="bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#F5F0EB]">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSelectedBatchDetails(null)}
                className="p-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#006FFF] transition"
                title="Back to Batches"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                    {selectedBatchDetails.name}
                  </h1>
                  {selectedBatchDetails.code && (
                    <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-lg bg-[#F1F5F9] text-[#006FFF] border border-[#E2E8F0]">
                      {selectedBatchDetails.code}
                    </span>
                  )}
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${selectedBatchDetails.isActive
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${selectedBatchDetails.isActive ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                    {selectedBatchDetails.isActive ? 'Active Batch' : 'Inactive'}
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8] mt-1 flex items-center gap-2 flex-wrap">
                  {selectedBatchDetails.course && (
                    <>
                      <span className="inline-flex items-center gap-1 font-bold text-[#006FFF] bg-blue-50 px-2 py-0.5 rounded-lg border border-blue-100">
                        <BookOpen className="w-3.5 h-3.5 text-[#006FFF]" /> Course: {selectedBatchDetails.course.title}
                      </span>
                      <span>•</span>
                    </>
                  )}
                  <span>Academic Year: <strong className="text-[#006FFF]">{selectedBatchDetails.academicYear}</strong></span>
                  {selectedBatchDetails.schedule && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#94A3B8]" /> {selectedBatchDetails.schedule}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              {user?.role === 'STAFF' && (
                <button
                  onClick={() => {
                    if (onNavigateTab) {
                      onNavigateTab('attendance');
                    } else {
                      info('Navigate to Attendance Management to record attendance for this batch');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-bold text-[#006FFF] shadow-sm transition"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#64748B]" />
                  <span>View Attendance</span>
                </button>
              )}
              <button
                onClick={() => handleOpenEditBatch(selectedBatchDetails)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-xs font-bold text-[#006FFF] shadow-sm transition"
              >
                <Edit2 className="w-3.5 h-3.5 text-[#64748B]" />
                <span>Edit Batch</span>
              </button>
              <button
                onClick={() => {
                  setEditingBatchSubject(null);
                  setSubjectForm({
                    name: '',
                    code: '',
                    description: '',
                    staffProfileId: '',
                    schedule: '',
                    isActive: true,
                  });
                  setShowAddSubjectModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-xs font-bold text-white shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Curriculum Unit</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs inside Batch */}
          <div className="flex items-center gap-2 pt-4 overflow-x-auto">
            <button
              onClick={() => setBatchDetailTab('overview')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${batchDetailTab === 'overview'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
            >
              <Info className="w-3.5 h-3.5" />
              <span>Overview</span>
            </button>
            <button
              onClick={() => setBatchDetailTab('subjects')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${batchDetailTab === 'subjects'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Curriculum ({subjectsInBatch.length})</span>
            </button>
            <button
              onClick={() => setBatchDetailTab('students')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${batchDetailTab === 'students'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Enrolled Students ({enrolledStudents.length})</span>
            </button>
            <button
              onClick={() => setBatchDetailTab('allocations')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${batchDetailTab === 'allocations'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
            >
              <BookMarked className="w-3.5 h-3.5" />
              <span>Subject Allocations</span>
            </button>
            <button
              onClick={() => setBatchDetailTab('staff')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${batchDetailTab === 'staff'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Assigned Trainers ({facultyAssigned.length})</span>
            </button>
          </div>
        </div>

        {/* TAB 1: OVERVIEW */}
        {batchDetailTab === 'overview' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="md:col-span-2 bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm space-y-4">
              <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider border-b border-[#F5F0EB] pb-2 flex items-center gap-2">
                <Info className="w-4 h-4 text-[#64748B]" />
                <span>Batch Information</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">Batch Name</span>
                  <span className="text-sm font-bold text-[#0F172A]">{selectedBatchDetails.name}</span>
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">Batch Code</span>
                  <span className="font-mono text-sm font-bold text-[#006FFF]">{selectedBatchDetails.code || 'None'}</span>
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">Academic Year</span>
                  <span className="text-sm font-bold text-[#0F172A]">{selectedBatchDetails.academicYear}</span>
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">Schedule & Timings</span>
                  <span className="text-sm font-semibold text-[#0F172A]">{selectedBatchDetails.schedule || 'Not scheduled'}</span>
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">Start Date</span>
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {selectedBatchDetails.startDate ? new Date(selectedBatchDetails.startDate).toLocaleDateString() : 'N/A'}
                  </span>
                </div>
                <div className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9]">
                  <span className="text-[#94A3B8] block mb-0.5 font-medium">End Date</span>
                  <span className="text-sm font-semibold text-[#0F172A]">
                    {selectedBatchDetails.endDate ? new Date(selectedBatchDetails.endDate).toLocaleDateString() : 'Ongoing'}
                  </span>
                </div>
              </div>
              {selectedBatchDetails.description && (
                <div className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9] text-xs">
                  <span className="text-[#94A3B8] block mb-1 font-medium">Description</span>
                  <p className="text-[#0F172A] leading-relaxed">{selectedBatchDetails.description}</p>
                </div>
              )}
            </div>

            {/* Quick Metrics */}
            <div className="space-y-4">
              <div className="bg-white rounded-3xl p-5 border border-[#E8DFD8] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#94A3B8]">Curriculum Subjects</span>
                  <div className="text-2xl font-black text-[#0F172A] mt-1">{subjectsInBatch.length}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] text-[#006FFF] flex items-center justify-center">
                  <BookOpen className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-[#E8DFD8] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#94A3B8]">Enrolled Students</span>
                  <div className="text-2xl font-black text-[#0F172A] mt-1">{enrolledStudents.length}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] text-[#006FFF] flex items-center justify-center">
                  <GraduationCap className="w-6 h-6" />
                </div>
              </div>

              <div className="bg-white rounded-3xl p-5 border border-[#E8DFD8] shadow-sm flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#94A3B8]">Assigned Trainers</span>
                  <div className="text-2xl font-black text-[#0F172A] mt-1">{facultyAssigned.length}</div>
                </div>
                <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] text-[#006FFF] flex items-center justify-center">
                  <Users className="w-6 h-6" />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SUBJECTS IN THIS BATCH */}
        {batchDetailTab === 'subjects' && (
          <div className="bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5F0EB]">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Curriculum Subjects</h3>
                <p className="text-xs text-[#94A3B8]">
                  Subjects configured directly inside this batch with designated trainers and schedule.
                </p>
              </div>
              <button
                onClick={() => {
                  setEditingBatchSubject(null);
                  setSubjectForm({
                    name: '',
                    code: '',
                    description: '',
                    staffProfileId: '',
                    schedule: '',
                    isActive: true,
                  });
                  setShowAddSubjectModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-xs font-bold text-white shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Subject</span>
              </button>
            </div>

            {subjectsInBatch.length === 0 ? (
              <div className="p-10 text-center bg-[#FAF8F5] border border-dashed border-[#E2E8F0] rounded-2xl">
                <BookOpen className="w-10 h-10 text-[#94A3B8] mx-auto mb-2" />
                <h4 className="text-sm font-bold text-[#006FFF]">No subjects assigned yet</h4>
                <p className="text-xs text-[#94A3B8] max-w-sm mx-auto mt-1 mb-4">
                  Add modules or curriculum subjects like AI Fundamentals, Web Development, or Python directly into this batch.
                </p>
                <button
                  onClick={() => setShowAddSubjectModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006FFF] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" /> Add First Subject
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {subjectsInBatch.map((bs: any) => (
                  <div
                    key={bs.id || bs.subjectId}
                    className="p-4 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9] hover:border-[#E2E8F0] transition space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-[#0F172A]">{bs.subject.name}</h4>
                          {bs.subject.code && (
                            <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-white text-[#006FFF] border border-[#E2E8F0]">
                              {bs.subject.code}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${bs.isActive !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-stone-200 text-stone-600'
                              }`}
                          >
                            {bs.isActive !== false ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                        {bs.schedule && (
                          <span className="text-[11px] text-[#94A3B8] flex items-center gap-1 mt-1">
                            <Clock className="w-3 h-3 text-[#94A3B8]" /> {bs.schedule}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingBatchSubject(bs);
                            setSubjectForm({
                              name: bs.subject.name,
                              code: bs.subject.code || '',
                              description: bs.description || bs.subject.description || '',
                              staffProfileId: bs.staffProfileId || '',
                              schedule: bs.schedule || '',
                              isActive: bs.isActive !== false,
                            });
                            setShowAddSubjectModal(true);
                          }}
                          className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-white rounded-lg transition"
                          title="Edit Subject"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() =>
                            setConfirmRemoveSubject({
                              isOpen: true,
                              subjectId: bs.subjectId || bs.subject.id,
                              subjectName: bs.subject.name,
                            })
                          }
                          className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition"
                          title="Remove Subject"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-[#F1F5F9]">
                      <span className="text-[#94A3B8]">Trainer:</span>
                      <span className="font-semibold text-[#006FFF] flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-[#94A3B8]" />
                        {bs.staffProfile?.user?.fullName || 'Batch Trainer'}
                      </span>
                    </div>

                    {bs.description && (
                      <p className="text-[11px] text-[#94A3B8] line-clamp-2">{bs.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ENROLLED STUDENTS */}
        {batchDetailTab === 'students' && (
          <div className="bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F5F0EB]">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Enrolled Student Roster</h3>
                <p className="text-xs text-[#94A3B8]">Students actively admitted and enrolled in this batch.</p>
              </div>
              <button
                onClick={() => {
                  setSelectedStudentToEnroll('');
                  setStudentSearchQuery('');
                  setShowEnrollModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-xs font-bold text-white shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Enroll Student</span>
              </button>
            </div>

            {enrolledStudents.length === 0 ? (
              <div className="p-10 text-center bg-[#FAF8F5] border border-dashed border-[#E2E8F0] rounded-2xl">
                <GraduationCap className="w-10 h-10 text-[#94A3B8] mx-auto mb-2" />
                <h4 className="text-sm font-bold text-[#006FFF]">No students enrolled in this batch</h4>
                <p className="text-xs text-[#94A3B8] max-w-sm mx-auto mt-1 mb-4">
                  Enroll students to build the class roster and allocate them to batch subjects.
                </p>
                <button
                  onClick={() => setShowEnrollModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006FFF] text-white text-xs font-bold"
                >
                  <Plus className="w-4 h-4" /> Enroll Student
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F1F5F9] text-[#94A3B8] font-semibold">
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Admission No</th>
                      <th className="py-2.5 px-3">Contact</th>
                      <th className="py-2.5 px-3">Allocated Subjects</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F0EB]">
                    {enrolledStudents.map((st: any) => (
                      <tr key={st.id} className="hover:bg-[#F8FAFC] transition">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <StudentAvatar
                              studentId={st.id}
                              photoUrl={st.photoUrl}
                              name={`${st.firstName} ${st.lastName}`}
                              size="sm"
                            />
                            <div>
                              <span className="font-bold text-[#0F172A] block">
                                {st.firstName} {st.lastName}
                              </span>
                              <span className="text-[10px] text-[#94A3B8]">
                                Enrolled: {st.enrolledAt ? new Date(st.enrolledAt).toLocaleDateString() : 'Active'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-[#006FFF]">{st.admissionNumber}</td>
                        <td className="py-3 px-3 text-[#64748B]">{st.phone || '—'}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {st.allocatedSubjects && st.allocatedSubjects.length > 0 ? (
                              st.allocatedSubjects.map((sub: any) => (
                                <span
                                  key={sub.id}
                                  className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#FAF0E6] text-[#006FFF] border border-[#E0D5C9]"
                                >
                                  {sub.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-[#94A3B8] italic">None (attend all batch)</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenAllocationModal(st)}
                              className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#F1F5F9] hover:bg-[#D7CCC8] text-[#006FFF] transition"
                            >
                              Allocate Subjects
                            </button>
                            <button
                              onClick={() => handleUnenrollStudent(st.id, `${st.firstName} ${st.lastName}`)}
                              className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition"
                              title="Unenroll student"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: STUDENT SUBJECT ALLOCATIONS MATRIX */}
        {batchDetailTab === 'allocations' && (
          <div className="bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#F5F0EB]">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Student Subject Allocations</h3>
                <p className="text-xs text-[#94A3B8]">
                  Configure which curriculum subjects each enrolled student attends in this batch.
                </p>
              </div>
            </div>

            {enrolledStudents.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No students enrolled in this batch yet.</p>
            ) : subjectsInBatch.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">Please add curriculum subjects to this batch first.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F1F5F9] text-[#94A3B8] font-semibold">
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">Admission No</th>
                      <th className="py-2.5 px-3">Allocated Subjects</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F5F0EB]">
                    {enrolledStudents.map((st: any) => (
                      <tr key={st.id} className="hover:bg-[#F8FAFC] transition">
                        <td className="py-3 px-3 font-bold text-[#0F172A]">
                          {st.firstName} {st.lastName}
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-[#006FFF]">{st.admissionNumber}</td>
                        <td className="py-3 px-3">
                          <div className="flex flex-wrap gap-1.5">
                            {st.allocatedSubjects && st.allocatedSubjects.length > 0 ? (
                              st.allocatedSubjects.map((s: any) => (
                                <span
                                  key={s.id}
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200"
                                >
                                  ✓ {s.name}
                                </span>
                              ))
                            ) : (
                              <span className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                No subjects allocated
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            onClick={() => handleOpenAllocationModal(st)}
                            className="inline-flex items-center gap-1 text-xs font-bold text-[#006FFF] hover:underline"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Manage</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 5: FACULTY ASSIGNED */}
        {batchDetailTab === 'staff' && (
          <div className="bg-white rounded-3xl p-6 border border-[#E8DFD8] shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#F5F0EB]">
              <div>
                <h3 className="text-base font-bold text-[#0F172A]">Assigned Trainers</h3>
                <p className="text-xs text-[#94A3B8]">
                  Trainers authorized to teach and view students in this batch.
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedStaffToAssign('');
                  setShowAssignStaffModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-xs font-bold text-white shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Assign Trainer</span>
              </button>
            </div>

            {facultyAssigned.length === 0 ? (
              <div className="p-8 text-center bg-[#FAF8F5] border border-dashed border-[#E2E8F0] rounded-2xl">
                <Users className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                <p className="text-xs text-[#94A3B8]">No trainers assigned to this batch yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {facultyAssigned.map((fa: any) => (
                  <div
                    key={fa.id || fa.staffProfileId}
                    className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#F1F5F9] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-[#F1F5F9] text-[#006FFF] font-bold text-xs flex items-center justify-center">
                        {fa.staffProfile?.user?.fullName?.[0] || 'T'}
                      </div>
                      <div>
                        <span className="text-xs font-bold text-[#0F172A] block">
                          {fa.staffProfile?.user?.fullName}
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">
                          {fa.staffProfile?.user?.email || fa.staffProfile?.user?.phone || 'Authorized Staff'}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleRemoveStaff(fa.staffProfileId, fa.staffProfile?.user?.fullName)}
                      className="p-1 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-lg transition"
                      title="Remove Trainer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ------------------ MODALS FOR BATCH DETAIL VIEW ------------------ */}

        {/* Add/Edit Subject inside Batch Modal */}
        {showAddSubjectModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
            <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-5 animate-scaleUp">
              {/* Modal Header */}
              <div className="flex items-start justify-between pb-4 border-b border-[#F1F5F9]">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E2E8F0] text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-1.5">
                    <BookOpen className="w-3 h-3 text-[#006FFF]" /> Curriculum Subject
                  </div>
                  <h2 className="text-xl font-extrabold text-[#0F172A]">
                    {editingBatchSubject ? 'Edit Subject in Batch' : `Add Subject to ${selectedBatchDetails.name}`}
                  </h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Define subject curriculum details and weekly class schedule
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddSubjectModal(false)}
                  className="text-[#94A3B8] hover:text-[#0F172A] p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveBatchSubject} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Subject Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. AI Fundamentals, Frontend Development, Python"
                      value={subjectForm.name}
                      onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Subject Code <span className="font-normal text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. MATH101, PHY-01"
                      value={subjectForm.code}
                      onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                    />
                  </div>
                </div>

                <SchedulePicker
                  value={subjectForm.schedule}
                  onChange={(val) => setSubjectForm({ ...subjectForm, schedule: val })}
                  label="Schedule & Timings"
                  helperText="Select weekly days and class timings for this subject."
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Description <span className="font-normal text-[#94A3B8]">(Optional)</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Brief syllabus overview or notes"
                      value={subjectForm.description}
                      onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                    />
                  </div>
                  <div className="pt-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={subjectForm.isActive}
                        onChange={(e) => setSubjectForm({ ...subjectForm, isActive: e.target.checked })}
                        className="rounded border-[#E2E8F0] text-[#006FFF] focus:ring-[#006FFF]/20"
                      />
                      <span className="text-xs font-semibold text-[#0F172A]">Active in Batch</span>
                    </label>
                  </div>
                </div>

                {/* Footer Buttons */}
                <div className="flex items-center justify-between pt-4 border-t border-[#F1F5F9] mt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddSubjectModal(false)}
                    className="px-4 py-2 border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold rounded-xl shadow-md shadow-[#006FFF]/20 transition-all"
                  >
                    <span>{editingBatchSubject ? 'Save Subject Changes' : 'Add Subject to Batch'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Enroll Student Modal */}
        {showEnrollModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl max-w-md w-full border border-[#E2E8F0] shadow-2xl p-6 space-y-4 animate-scaleUp">
              <div className="flex items-center justify-between border-b border-[#F5F0EB] pb-3">
                <h3 className="text-base font-black text-[#0F172A]">
                  Enroll Student into {selectedBatchDetails.name}
                </h3>
                <button
                  onClick={() => setShowEnrollModal(false)}
                  className="p-1.5 rounded-xl hover:bg-[#F8FAFC] text-[#64748B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleEnrollStudent} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-[#006FFF] mb-1">Search Student</label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Search by student name or admission number..."
                      value={studentSearchQuery}
                      onChange={(e) => setStudentSearchQuery(e.target.value)}
                      className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl pl-8 pr-3 py-2 text-xs focus:ring-2 focus:ring-[#006FFF]/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-[#006FFF] mb-1">Select Student *</label>
                  <select
                    required
                    value={selectedStudentToEnroll}
                    onChange={(e) => setSelectedStudentToEnroll(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-[#006FFF]/20 focus:outline-none"
                  >
                    <option value="">-- Choose Student --</option>
                    {availableStudentsForEnroll.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.firstName} {st.lastName} ({st.admissionNumber})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F5F0EB]">
                  <button
                    type="button"
                    onClick={() => setShowEnrollModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedStudentToEnroll}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006FFF] hover:bg-[#0058D4] shadow-md transition disabled:opacity-50"
                  >
                    Enroll Student
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Assign Staff Modal */}
        {showAssignStaffModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
            <div className="bg-white rounded-3xl max-w-md w-full border border-[#E2E8F0] shadow-2xl p-6 space-y-4 animate-scaleUp">
              <div className="flex items-center justify-between border-b border-[#F5F0EB] pb-3">
                <h3 className="text-base font-black text-[#0F172A]">
                  Assign Trainer to {selectedBatchDetails.name}
                </h3>
                <button
                  onClick={() => setShowAssignStaffModal(false)}
                  className="p-1.5 rounded-xl hover:bg-[#F8FAFC] text-[#64748B]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleAssignStaff} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-bold text-[#006FFF] mb-1">Select Trainer *</label>
                  <select
                    required
                    value={selectedStaffToAssign}
                    onChange={(e) => setSelectedStaffToAssign(e.target.value)}
                    className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs focus:ring-2 focus:ring-[#006FFF]/20 focus:outline-none"
                  >
                    <option value="">-- Choose Trainer --</option>
                    {availableStaff.map((st) => (
                      <option key={st.staffProfileId} value={st.staffProfileId}>
                        {st.fullName} ({st.designation || 'Trainer'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F5F0EB]">
                  <button
                    type="button"
                    onClick={() => setShowAssignStaffModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-[#64748B] hover:bg-[#F8FAFC] transition"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedStaffToAssign || isAssigningStaff}
                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-[#006FFF] hover:bg-[#0058D4] shadow-md transition disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {isAssigningStaff ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Assigning Trainer...</span>
                      </>
                    ) : (
                      'Assign Trainer'
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Confirmation Modal for Removing Subject */}
        <ConfirmationModal
          isOpen={confirmRemoveSubject.isOpen}
          title="Remove Subject from Batch"
          message={`Are you sure you want to remove '${confirmRemoveSubject.subjectName}' from this batch? Student allocations to this subject will be removed.`}
          confirmLabel="Remove Subject"
          variant="danger"
          onConfirm={handleRemoveSubject}
          onCancel={() => setConfirmRemoveSubject({ isOpen: false, subjectId: '', subjectName: '' })}
        />
      </div>
    );
  }

  // -------------------------------------------------------------
  // RENDER: BATCHES LIST VIEW (MAIN VIEW)
  // -------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#F1F5F9]">
        <div>
          <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Academic Batches & Curriculum</h1>
          <p className="text-xs text-[#64748B] mt-1">
            Batch-centric academic management: configure classes, add subjects directly inside batches, assign trainers, and allocate students.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Create Batch Action */}
          <button
            disabled={noBranchContext}
            onClick={() => {
              setEditingBatch(null);
              setBatchStep(1);
              setBatchModalError(null);
              setBatchForm({
                name: '',
                code: '',
                academicYear: '2026-2027',
                startDate: new Date().toISOString().split('T')[0],
                endDate: '',
                description: '',
                schedule: '',
                isActive: true,
                courseId: '',
                staffProfileIds: [] as string[],
              });
              setShowBatchModal(true);
            }}
            className={`inline-flex items-center gap-1.5 text-xs font-bold px-4 py-2.5 rounded-xl shadow-md transition ${noBranchContext
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-[#006FFF] hover:bg-[#0058D4] text-white cursor-pointer'
              }`}
          >
            <Plus className="w-4 h-4" />
            <span>Create New Batch</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 border border-[#E8DFD8] shadow-sm flex flex-col md:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search batches by name, code (e.g. B-10A), or year..."
            value={batchSearch}
            onChange={(e) => setBatchSearch(e.target.value)}
            className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl pl-9 pr-3 py-2 text-xs text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-semibold text-[#006FFF] focus:outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>

          {/* Academic Year Filter */}
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs font-semibold text-[#006FFF] focus:outline-none"
          >
            <option value="ALL">All Academic Years</option>
            {academicYears.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Batches Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[#94A3B8]">
          <div className="w-5 h-5 rounded-full bg-[#006FFF] animate-ping mx-auto mb-3" />
          Loading batches and curriculum...
        </div>
      ) : noBranchContext ? (
        <div className="p-12 text-center bg-white border border-amber-200 rounded-3xl space-y-4 shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto">
            <Layers className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-slate-900">Campus Branch Required</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            No campus branches are currently assigned to your franchise center. Academic batches, courses, and trainers require at least one operational campus branch.
          </p>
          <div className="pt-2 flex items-center justify-center gap-3">
            <button
              onClick={() => onNavigateTab?.('franchise_management')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold transition shadow-sm cursor-pointer"
            >
              Open Franchise Management &rarr;
            </button>
          </div>
        </div>
      ) : filteredBatches.length === 0 ? (
        <div className="p-12 text-center bg-white border border-dashed border-[#E2E8F0] rounded-3xl space-y-3">
          <Layers className="w-12 h-12 text-[#94A3B8] mx-auto mb-2" />
          <h3 className="text-base font-bold text-[#006FFF]">No Academic Batches Found</h3>
          <p className="text-xs text-[#94A3B8] max-w-sm mx-auto">
            Get started by creating your first batch, adding subjects directly inside it, and assigning students.
          </p>
          <button
            onClick={() => setShowBatchModal(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold transition shadow-sm"
          >
            <Plus className="w-4 h-4" /> Create First Batch
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredBatches.map((b) => {
            const subjectCount = b._count?.batchSubjects ?? (b.batchSubjects?.length || 0);
            const studentCount = b._count?.enrollments ?? (b.enrollments?.length || 0);
            const facultyCount = b._count?.staffAssignments ?? (b.staffAssignments?.length || 0);

            return (
              <div
                key={b.id}
                className="bg-white rounded-3xl border border-[#E8DFD8] hover:border-[#CBD5E1] p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 group"
              >
                <div className="space-y-3">
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-black text-[#0F172A] tracking-tight group-hover:text-[#006FFF] transition">
                          {b.name}
                        </h3>
                        {b.code && (
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-[#FAF8F5] text-[#006FFF] border border-[#E0D5C9]">
                            {b.code}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-[#94A3B8] font-medium block mt-0.5">
                        Year: <strong className="text-[#006FFF]">{b.academicYear}</strong>
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border shrink-0 ${b.isActive
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-stone-100 text-stone-600 border-stone-200'
                        }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${b.isActive ? 'bg-emerald-500' : 'bg-stone-400'}`} />
                      {b.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {/* Schedule if present */}
                  {b.schedule && (
                    <div className="flex items-center gap-1.5 text-xs text-[#64748B] bg-[#FAF8F5] p-2 rounded-xl border border-[#F1F5F9]">
                      <Clock className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span className="truncate">{b.schedule}</span>
                    </div>
                  )}

                  {/* Course & Curriculum Binding */}
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-blue-50/70 border border-blue-100 text-xs">
                    <BookOpen className="w-4 h-4 text-[#006FFF] shrink-0" />
                    <div className="flex-1 min-w-0">
                      <span className="text-[10px] font-bold text-[#006FFF] uppercase tracking-wider block">Course</span>
                      <span className="font-bold text-[#0F172A] truncate block">{b.course?.title || b.name}</span>
                    </div>
                    {b.course?.format && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-[#006FFF] border border-blue-200 shrink-0">
                        {b.course.format}
                      </span>
                    )}
                  </div>

                  {/* Assigned Trainer */}
                  {b.staffAssignments && b.staffAssignments.length > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-[#475569] bg-[#FAF8F5] px-2.5 py-1.5 rounded-xl border border-[#F1F5F9]">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">
                        Trainer:{' '}
                        <strong className="text-[#0F172A]">
                          {b.staffAssignments
                            .map((sa: any) => sa.staffProfile?.user?.fullName || 'Assigned Trainer')
                            .join(', ')}
                        </strong>
                      </span>
                    </div>
                  )}

                  {/* Metrics Row */}
                  <div className="grid grid-cols-2 gap-2 text-center text-xs pt-2 border-t border-[#F5F0EB]">
                    <div className="p-2 rounded-xl bg-[#FAF8F5]">
                      <span className="text-[10px] text-[#94A3B8] block">Students</span>
                      <span className="font-bold text-[#0F172A]">{studentCount}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-[#FAF8F5]">
                      <span className="text-[10px] text-[#94A3B8] block">Trainers</span>
                      <span className="font-bold text-[#0F172A]">{facultyCount}</span>
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#F5F0EB]">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleOpenEditBatch(b)}
                      className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] rounded-xl transition"
                      title="Edit Batch"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDeactivate({ isOpen: true, batch: b })}
                      className="p-1.5 text-[#64748B] hover:text-[#0F172A] hover:bg-[#F8FAFC] rounded-xl transition"
                      title={b.isActive ? 'Deactivate Batch' : 'Activate Batch'}
                    >
                      <Power className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setConfirmDeleteBatch({ isOpen: true, batch: b })}
                      className="p-1.5 text-rose-600 hover:text-rose-800 hover:bg-rose-50 rounded-xl transition"
                      title="Delete Batch from Database"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => loadBatchDetails(b.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold transition shadow-sm"
                  >
                    <span>Open Batch</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ------------------ MODALS FOR BATCH LIST VIEW ------------------ */}

      {/* Create or Edit Batch Modal */}
      {showBatchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-2xl w-full p-6 sm:p-8 space-y-6 animate-scaleUp">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-[#F1F5F9]">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FAF8F5] border border-[#E2E8F0] text-[#64748B] text-[10px] font-bold uppercase tracking-wider mb-1.5">
                  <Layers className="w-3 h-3 text-[#006FFF]" /> {editingBatch ? 'Batch Settings' : `Step ${batchStep} of 3`}
                </div>
                <h2 className="text-xl font-extrabold text-[#0F172A]">
                  {editingBatch ? 'Edit Academic Batch' : 'Create New Academic Batch'}
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {editingBatch
                    ? 'Update batch details and schedule configuration'
                    : 'Step-by-step batch configuration, weekly schedule, and trainer setup'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowBatchModal(false);
                  setEditingBatch(null);
                }}
                className="text-[#94A3B8] hover:text-[#0F172A] p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Stepper Progress Bar (Only shown when creating new batch) */}
            {!editingBatch && (
              <div className="py-2">
                <div className="flex items-center justify-between">
                  {[
                    { num: 1, label: 'Batch Info' },
                    { num: 2, label: 'Schedule' },
                    { num: 3, label: 'Trainers' },
                  ].map((s, idx) => (
                    <React.Fragment key={s.num}>
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${batchStep === s.num
                            ? 'bg-[#006FFF] text-white ring-4 ring-[#8D6E63]/20 shadow-md'
                            : batchStep > s.num
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#F8FAFC] text-[#94A3B8] border border-[#E2E8F0]'
                            }`}
                        >
                          {batchStep > s.num ? <Check className="w-4 h-4" /> : s.num}
                        </div>
                        <span
                          className={`text-[10px] font-semibold mt-1.5 hidden sm:block ${batchStep === s.num ? 'text-[#006FFF]' : 'text-[#94A3B8]'
                            }`}
                        >
                          {s.label}
                        </span>
                      </div>
                      {idx < 2 && (
                        <div
                          className={`flex-1 h-0.5 mx-2 transition-colors ${batchStep > s.num ? 'bg-emerald-600' : 'bg-[#F1F5F9]'
                            }`}
                        />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}

            {batchModalError && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{batchModalError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (editingBatch || batchStep === 3) {
                  handleSaveBatch(e);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (!editingBatch && batchStep === 1) {
                    if (!batchForm.courseId) {
                      setBatchModalError(
                        franchiseCourses.length === 0
                          ? 'No courses assigned to your franchise yet. Please enable courses in Course Offerings first.'
                          : 'Please select an assigned course for this batch'
                      );
                      return;
                    }
                    if (!batchForm.name.trim()) {
                      setBatchModalError('Batch name is required');
                      return;
                    }
                    if (!batchForm.academicYear.trim()) {
                      setBatchModalError('Academic year is required');
                      return;
                    }
                    setBatchModalError(null);
                    setBatchStep(2);
                  } else if (!editingBatch && batchStep === 2) {
                    setBatchModalError(null);
                    setBatchStep(3);
                  } else if (editingBatch || batchStep === 3) {
                    handleSaveBatch(e);
                  }
                }
              }}
              className="space-y-4 text-xs"
            >
              {/* STEP 1: BATCH DETAILS (or when editing) */}
              {(batchStep === 1 || editingBatch) && (
                <div className="space-y-4">
                  {/* Franchise Course Selection */}
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Assigned Course * <span className="font-normal text-[#94A3B8]">(Select from courses assigned to your franchise)</span>
                    </label>
                    {franchiseCourses.length > 0 ? (
                      <select
                        value={batchForm.courseId}
                        onChange={(e) => {
                          const selectedId = e.target.value;
                          const selectedCourse = franchiseCourses.find((c) => c.id === selectedId);
                          setBatchForm((prev) => ({
                            ...prev,
                            courseId: selectedId,
                            name: !prev.name || franchiseCourses.some((fc) => prev.name.startsWith(fc.title))
                              ? selectedCourse ? `${selectedCourse.title} - Batch 1` : ''
                              : prev.name,
                          }));
                        }}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20 font-medium"
                      >
                        <option value="">-- Select Course for this Batch --</option>
                        {franchiseCourses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} {c.format ? `(${c.format})` : ''} {c.duration ? `• ${c.duration}` : ''}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center justify-between">
                        <span>No courses assigned to your franchise yet in Course Offerings.</span>
                        {onNavigateTab && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowBatchModal(false);
                              onNavigateTab('courses');
                            }}
                            className="text-xs font-bold text-[#006FFF] underline ml-2 cursor-pointer"
                          >
                            Go to Offerings
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Batch Name *
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        placeholder="e.g. Class 10 - Science Batch A"
                        value={batchForm.name}
                        onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Batch Code <span className="font-normal text-[#94A3B8]">(Unique)</span>
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. B-10A"
                        value={batchForm.code}
                        onChange={(e) => setBatchForm({ ...batchForm, code: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Academic Year *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="e.g. 2026-2027"
                        value={batchForm.academicYear}
                        onChange={(e) => setBatchForm({ ...batchForm, academicYear: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Batch Status
                      </label>
                      <div className="pt-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={batchForm.isActive}
                            onChange={(e) => setBatchForm({ ...batchForm, isActive: e.target.checked })}
                            className="rounded border-[#E2E8F0] text-[#006FFF] focus:ring-[#006FFF]/20"
                          />
                          <span className="text-xs font-semibold text-[#0F172A]">Batch is Active & Enrolling</span>
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={batchForm.startDate}
                        onChange={(e) => setBatchForm({ ...batchForm, startDate: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                        End Date <span className="font-normal text-[#94A3B8]">(Optional)</span>
                      </label>
                      <input
                        type="date"
                        value={batchForm.endDate}
                        onChange={(e) => setBatchForm({ ...batchForm, endDate: e.target.value })}
                        className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2.5 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1">
                      Description / Notes <span className="font-normal text-[#94A3B8]">(Optional)</span>
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Notes regarding curriculum, target examinations, or batch eligibility"
                      value={batchForm.description}
                      onChange={(e) => setBatchForm({ ...batchForm, description: e.target.value })}
                      className="w-full bg-[#FAF8F5] border border-[#E2E8F0] rounded-xl px-3.5 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                    />
                  </div>

                  {editingBatch && (
                    <div className="pt-2">
                      <SchedulePicker
                        value={batchForm.schedule}
                        onChange={(val) => setBatchForm({ ...batchForm, schedule: val })}
                        label="Schedule & Timings"
                        helperText="Default class timings for this batch."
                      />
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: SCHEDULE & TIMINGS (When creating) */}
              {!editingBatch && batchStep === 2 && (
                <div className="space-y-4">
                  <SchedulePicker
                    value={batchForm.schedule}
                    onChange={(val) => setBatchForm({ ...batchForm, schedule: val })}
                    label="Default Batch Schedule & Timings"
                    helperText="Select the standard days and time slots for classes in this batch."
                  />
                  <div className="p-3.5 bg-[#FAF8F5] border border-[#E2E8F0] rounded-2xl text-[11px] text-[#94A3B8] flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#94A3B8] shrink-0" />
                    <span>
                      Individual subjects added to this batch can follow this default schedule or define their own custom class hours anytime.
                    </span>
                  </div>
                </div>
              )}

              {/* STEP 3: FACULTY ALLOCATION & SUMMARY (When creating) */}
              {!editingBatch && batchStep === 3 && (
                <div className="space-y-4">
                  {/* Batch Summary */}
                  <div className="p-4 bg-[#FAF8F5] border border-[#E2E8F0] rounded-2xl space-y-2.5">
                    <span className="text-xs font-bold text-[#006FFF] uppercase tracking-wider block">
                      Batch Summary
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {batchForm.courseId && (
                        <div>
                          <span className="text-[#94A3B8]">Course:</span>{' '}
                          <span className="font-bold text-[#006FFF]">
                            {franchiseCourses.find((c) => c.id === batchForm.courseId)?.title || 'Assigned Course'}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="text-[#94A3B8]">Batch:</span>{' '}
                        <span className="font-semibold text-[#0F172A]">{batchForm.name}</span>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">Code:</span>{' '}
                        <span className="font-mono font-bold text-[#0F172A]">{batchForm.code || 'Auto'}</span>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">Academic Year:</span>{' '}
                        <span className="font-semibold text-[#0F172A]">{batchForm.academicYear}</span>
                      </div>
                      <div>
                        <span className="text-[#94A3B8]">Schedule:</span>{' '}
                        <span className="font-semibold text-[#0F172A]">{batchForm.schedule || 'Flexible'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Faculty Selection */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-semibold text-[#0F172A] block">
                          Assign Trainer to Course Batch
                        </span>
                        <span className="text-[11px] text-[#94A3B8]">
                          {batchForm.staffProfileIds.length} trainer(s) selected
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAddTrainerModal(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold rounded-xl transition shadow-xs cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>+ Add New Trainer</span>
                      </button>
                    </div>

                    {availableStaff.length === 0 ? (
                      <div className="text-center py-6 text-xs text-[#94A3B8] bg-[#FAF8F5] rounded-xl border border-dashed border-[#E2E8F0]">
                        No trainers added yet. You can assign trainers anytime inside the batch details.
                      </div>
                    ) : (
                      <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                        {availableStaff.map((st) => {
                          const isChecked = batchForm.staffProfileIds.includes(st.staffProfileId);
                          return (
                            <label
                              key={st.staffProfileId}
                              className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition text-xs ${isChecked
                                ? 'border-[#006FFF] bg-[#FAF8F5] shadow-xs'
                                : 'border-[#F1F5F9] hover:border-[#E2E8F0] bg-white'
                                }`}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setBatchForm({
                                      ...batchForm,
                                      staffProfileIds: [...batchForm.staffProfileIds, st.staffProfileId],
                                    });
                                  } else {
                                    setBatchForm({
                                      ...batchForm,
                                      staffProfileIds: batchForm.staffProfileIds.filter(
                                        (id) => id !== st.staffProfileId
                                      ),
                                    });
                                  }
                                }}
                                className="rounded border-[#E2E8F0] text-[#006FFF] focus:ring-[#006FFF]/20"
                              />
                              <div className="flex-1 flex items-center justify-between">
                                <div>
                                  <span className="font-bold text-[#0F172A] block">{st.fullName}</span>
                                  <span className="text-[10px] text-[#94A3B8]">{st.designation || 'Trainer'}</span>
                                </div>
                                <span className="text-[10px] text-[#94A3B8] font-mono">{st.email || ''}</span>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Footer Navigation Buttons */}
              <div className="flex items-center justify-between pt-5 border-t border-[#F1F5F9] mt-6">
                {editingBatch ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setShowBatchModal(false);
                        setEditingBatch(null);
                      }}
                      className="px-4 py-2 border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC] transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold rounded-xl shadow-md shadow-[#006FFF]/20 transition-all"
                    >
                      Save Changes
                    </button>
                  </>
                ) : (
                  <>
                    {batchStep > 1 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setBatchModalError(null);
                          setBatchStep((prev) => (prev - 1) as any);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC]"
                      >
                        <ChevronLeft className="w-4 h-4" /> Back
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setShowBatchModal(false);
                          setEditingBatch(null);
                        }}
                        className="px-4 py-2 border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#64748B] hover:bg-[#F8FAFC]"
                      >
                        Cancel
                      </button>
                    )}

                    {batchStep < 3 ? (
                      <button
                        type="button"
                        onClick={() => {
                          if (batchStep === 1) {
                            if (!batchForm.courseId) {
                              setBatchModalError(
                                franchiseCourses.length === 0
                                  ? 'No courses assigned to your franchise yet. Please enable courses in Course Offerings first.'
                                  : 'Please select an assigned course for this batch'
                              );
                              return;
                            }
                            if (!batchForm.name.trim()) {
                              setBatchModalError('Batch name is required');
                              return;
                            }
                            if (!batchForm.academicYear.trim()) {
                              setBatchModalError('Academic year is required');
                              return;
                            }
                            setBatchModalError(null);
                            setBatchStep(2);
                          } else if (batchStep === 2) {
                            setBatchModalError(null);
                            setBatchStep(3);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold rounded-xl shadow-md shadow-[#006FFF]/20 transition-all"
                      >
                        <span>Continue</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 px-6 py-2.5 bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold rounded-xl shadow-md shadow-[#006FFF]/20 transition-all"
                      >
                        <span>Create Batch & Open</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Trainer Modal */}
      {showAddTrainerModal && (
        <AddStaffModal
          isOpen={showAddTrainerModal}
          onClose={() => setShowAddTrainerModal(false)}
          onSuccess={async (newStaff, credentials) => {
            setShowAddTrainerModal(false);
            success(`Trainer '${credentials.fullName}' created successfully!`);
            try {
              const staffRes = await apiFetch('/academics/staff');
              const updatedStaff = staffRes.data?.staff || [];
              setAvailableStaff(updatedStaff);
              const newStaffId = (newStaff as any).staffProfileId || newStaff.id;
              if (newStaffId) {
                setBatchForm((prev) => ({
                  ...prev,
                  staffProfileIds: prev.staffProfileIds.includes(newStaffId)
                    ? prev.staffProfileIds
                    : [...prev.staffProfileIds, newStaffId],
                }));
              }
            } catch (e) {
              console.warn('Failed to refresh staff after trainer creation', e);
            }
          }}
          batches={batches}
          activeInstituteCode={activeInstitute?.code}
        />
      )}

      {/* Confirmation Modal for Batch Status Toggle */}
      <ConfirmationModal
        isOpen={confirmDeactivate.isOpen}
        title={confirmDeactivate.batch?.isActive ? 'Deactivate Batch' : 'Activate Batch'}
        message={`Are you sure you want to ${confirmDeactivate.batch?.isActive ? 'deactivate' : 'activate'
          } batch '${confirmDeactivate.batch?.name}'?`}
        confirmLabel={confirmDeactivate.batch?.isActive ? 'Deactivate' : 'Activate'}
        variant={confirmDeactivate.batch?.isActive ? 'danger' : 'primary'}
        onConfirm={() => confirmDeactivate.batch && handleToggleBatchStatus(confirmDeactivate.batch)}
        onCancel={() => setConfirmDeactivate({ isOpen: false, batch: null })}
      />

      {/* Confirmation Modal for Permanent Batch Deletion from Database */}
      <ConfirmationModal
        isOpen={confirmDeleteBatch.isOpen}
        title="Delete Batch Permanently"
        message={`Are you sure you want to permanently delete batch '${confirmDeleteBatch.batch?.name}' from the database? This will remove the batch and its curriculum associations. This action cannot be undone.`}
        confirmLabel={deleteBatchLoading ? 'Deleting...' : 'Delete Permanently'}
        variant="danger"
        loading={deleteBatchLoading}
        onConfirm={handleDeleteBatch}
        onCancel={() => setConfirmDeleteBatch({ isOpen: false, batch: null })}
      />
    </div>
  );
};
export default AcademicsManagement;
