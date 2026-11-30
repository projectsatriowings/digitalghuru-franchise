import React, { useEffect, useState, useRef } from 'react';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '@tuition/shared';
import { getBatchFeeMilestoneDates, getDefaultFeeDueDates } from '../utils/feeDates';
import {
  CreditCard,
  Plus,
  Search,
  Filter,
  DollarSign,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  Printer,
  RotateCcw,
  Receipt,
  Users,
  Layers,
  ArrowRight,
  ShieldCheck,
  FileText,
  Calendar,
  X,
  RefreshCw,
  Building2,
  Edit2,
  Loader2,
} from 'lucide-react';

export const FeesManagement: React.FC = () => {
  const { user, activeInstitute } = useAuth();
  const { showToast } = useToast();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isAdmin =
    user?.role === 'ACADEMIC_ADMIN' ||
    user?.role === 'FRANCHISE_OWNER' ||
    user?.role === 'SUPER_ADMIN';

  const [franchises, setFranchises] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string>('ALL');

  useEffect(() => {
    if (isSuperAdmin) {
      apiFetch<any>('/franchises')
        .then((res) => {
          const list = res?.data?.franchises || res?.franchises || (Array.isArray(res?.data) ? res.data : []);
          setFranchises(list);
        })
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  const [activeTab, setActiveTab] = useState<'dashboard' | 'assignments' | 'structures' | 'payments' | 'adjustments'>('dashboard');

  // Dashboard state
  const [summary, setSummary] = useState<any>(null);
  const [collectionsReport, setCollectionsReport] = useState<any>(null);
  const [outstandingReport, setOutstandingReport] = useState<any>(null);
  const [loadingDashboard, setLoadingDashboard] = useState<boolean>(true);

  // Fee Structures state
  const [feeStructures, setFeeStructures] = useState<any[]>([]);
  const [loadingStructures, setLoadingStructures] = useState<boolean>(false);
  const [editingFeeStructure, setEditingFeeStructure] = useState<any | null>(null);
  const [editFeeAmount, setEditFeeAmount] = useState<number>(0);
  const [savingEditFee, setSavingEditFee] = useState<boolean>(false);

  // Assignment Modal Helper State
  const [selectedStudentBatchId, setSelectedStudentBatchId] = useState<string>('');
  const [selectedStudentPlanType, setSelectedStudentPlanType] = useState<'FULL_PAYMENT' | 'TWO_INSTALLMENTS'>('TWO_INSTALLMENTS');
  const [selectedBatchPlanType, setSelectedBatchPlanType] = useState<'FULL_PAYMENT' | 'TWO_INSTALLMENTS'>('TWO_INSTALLMENTS');

  // Assignments state
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState<boolean>(false);
  const [assignmentSearch, setAssignmentSearch] = useState<string>('');
  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<string>('');
  const [showAssignModal, setShowAssignModal] = useState<boolean>(false);
  const [showBatchAssignModal, setShowBatchAssignModal] = useState<boolean>(false);

  // Payments & Receipts state
  const [payments, setPayments] = useState<any[]>([]);
  const [loadingPayments, setLoadingPayments] = useState<boolean>(false);
  const [activeReceipt, setActiveReceipt] = useState<any>(null);
  const [showReceiptModal, setShowReceiptModal] = useState<boolean>(false);
  const [showRecordPaymentModal, setShowRecordPaymentModal] = useState<boolean>(false);
  const [selectedAssignmentForPayment, setSelectedAssignmentForPayment] = useState<any>(null);

  // Refunds state
  const [showRefundModal, setShowRefundModal] = useState<boolean>(false);
  const [selectedPaymentForRefund, setSelectedPaymentForRefund] = useState<any>(null);
  const [refundAmount, setRefundAmount] = useState<number>(0);
  const [refundReason, setRefundReason] = useState<string>('');
  const [processingRefund, setProcessingRefund] = useState<boolean>(false);

  // Adjustments state
  const [adjustments, setAdjustments] = useState<any[]>([]);
  const [loadingAdjustments, setLoadingAdjustments] = useState<boolean>(false);

  // Common metadata
  const [batches, setBatches] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);

  // Form states
  const initialDefaultDates = getDefaultFeeDueDates();
  const [newAssignment, setNewAssignment] = useState({
    studentId: '',
    feeStructureId: '',
    termLabel: '',
    academicYear: '2026-2027',
    discountAmount: 0,
    dueDate: initialDefaultDates.preCourseDate,
    midCourseDueDate: initialDefaultDates.midCourseDate,
  });

  const [newBatchAssignment, setNewBatchAssignment] = useState({
    batchId: '',
    feeStructureId: '',
    termLabel: '',
    academicYear: '2026-2027',
    dueDate: initialDefaultDates.preCourseDate,
    midCourseDueDate: initialDefaultDates.midCourseDate,
    defaultDiscount: 0,
  });

  const [newPayment, setNewPayment] = useState({
    amountPaid: 0,
    method: 'CASH',
    transactionReference: '',
    remarks: '',
  });
  const [recordingPayment, setRecordingPayment] = useState<boolean>(false);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [isAssigningFee, setIsAssigningFee] = useState<boolean>(false);
  const [isAssigningBatchFee, setIsAssigningBatchFee] = useState<boolean>(false);
  const assigningRef = useRef(false);
  const assigningBatchRef = useRef(false);

  // Keyboard navigation & modal dismiss
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRecordPaymentModal) {
          setShowRecordPaymentModal(false);
        } else if (showRefundModal) {
          setShowRefundModal(false);
        } else if (showAssignModal) {
          setShowAssignModal(false);
        } else if (showBatchAssignModal) {
          setShowBatchAssignModal(false);
        } else if (showReceiptModal) {
          setShowReceiptModal(false);
        } else if (editingFeeStructure) {
          setEditingFeeStructure(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showRecordPaymentModal, showRefundModal, showAssignModal, showBatchAssignModal, showReceiptModal, editingFeeStructure]);

  // Initial load
  useEffect(() => {
    if (!isAdmin) return;
    loadDashboardData();
    loadBatches();
    loadStudents();
    loadFeeStructures();
  }, [isAdmin, activeInstitute?.id, selectedFranchiseId]);

  useEffect(() => {
    if (!isAdmin) return;
    if (activeTab === 'structures') loadFeeStructures();
    if (activeTab === 'assignments') loadAssignments();
    if (activeTab === 'payments') loadPayments();
    if (activeTab === 'adjustments') loadAdjustments();
  }, [activeTab, isAdmin, activeInstitute?.id, selectedFranchiseId]);

  // Global Escape key handler to close active fee modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showReceiptModal) {
          setShowReceiptModal(false);
          setActiveReceipt(null);
        } else if (showRecordPaymentModal) {
          setShowRecordPaymentModal(false);
          setSelectedAssignmentForPayment(null);
        } else if (showRefundModal) {
          setShowRefundModal(false);
          setSelectedPaymentForRefund(null);
        } else if (showAssignModal) {
          setShowAssignModal(false);
        } else if (showBatchAssignModal) {
          setShowBatchAssignModal(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showReceiptModal, showRecordPaymentModal, showRefundModal, showAssignModal, showBatchAssignModal]);

  const loadDashboardData = async () => {
    try {
      setLoadingDashboard(true);
      const fQuery = isSuperAdmin && selectedFranchiseId !== 'ALL' ? `?franchiseId=${selectedFranchiseId}` : '';
      const [sumRes, colRes, outRes] = await Promise.all([
        apiFetch(`/fees/reports/summary${fQuery}`),
        apiFetch(`/fees/reports/collections${fQuery}`),
        apiFetch(`/fees/reports/outstanding${fQuery}`),
      ]);
      if (sumRes.success) setSummary(sumRes.data);
      if (colRes.success) setCollectionsReport(colRes.data);
      if (outRes.success) setOutstandingReport(outRes.data);
    } catch (err: any) {
      console.error('Failed to load dashboard data', err);
    } finally {
      setLoadingDashboard(false);
    }
  };

  const loadBatches = async () => {
    try {
      const fQuery = isSuperAdmin && selectedFranchiseId !== 'ALL' ? `?franchiseId=${selectedFranchiseId}` : '';
      const res = await apiFetch(`/academics/batches${fQuery}`);
      if (res.success && res.data?.batches) setBatches(res.data.batches);
    } catch (e) {
      console.error(e);
    }
  };

  const loadStudents = async () => {
    try {
      const fQuery = isSuperAdmin && selectedFranchiseId !== 'ALL' ? `?franchiseId=${selectedFranchiseId}` : '';
      const res = await apiFetch(`/students${fQuery}`);
      if (res.success && res.data?.students) setStudents(res.data.students);
    } catch (e) {
      console.error(e);
    }
  };

  const loadFeeStructures = async () => {
    try {
      setLoadingStructures(true);
      const fQuery = isSuperAdmin && selectedFranchiseId !== 'ALL' ? `?franchiseId=${selectedFranchiseId}` : '';
      const res = await apiFetch(`/fees/structures${fQuery}`);
      if (res.success && res.data?.feeStructures) setFeeStructures(res.data.feeStructures);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingStructures(false);
    }
  };

  const loadAssignments = async () => {
    try {
      setLoadingAssignments(true);
      let query = '/fees/assignments?limit=100';
      if (assignmentStatusFilter) query += `&status=${assignmentStatusFilter}`;
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') query += `&franchiseId=${selectedFranchiseId}`;
      const res = await apiFetch(query);
      if (res.success && res.data?.assignments) setAssignments(res.data.assignments);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAssignments(false);
    }
  };

  const loadPayments = async () => {
    try {
      setLoadingPayments(true);
      let query = '/fees/payments?limit=100';
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') query += `&franchiseId=${selectedFranchiseId}`;
      const res = await apiFetch(query);
      if (res.success && res.data?.payments) setPayments(res.data.payments);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingPayments(false);
    }
  };

  const loadAdjustments = async () => {
    try {
      setLoadingAdjustments(true);
      let query = '/fees/adjustments?limit=100';
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') query += `&franchiseId=${selectedFranchiseId}`;
      const res = await apiFetch(query);
      if (res.success && res.data?.adjustments) setAdjustments(res.data.adjustments);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingAdjustments(false);
    }
  };

  const openReceipt = async (paymentIdOrReceipt: string) => {
    try {
      const res = await apiFetch(`/fees/payments/${paymentIdOrReceipt}/receipt`);
      if (res.success && res.data?.receipt) {
        setActiveReceipt(res.data.receipt);
        setShowReceiptModal(true);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const getBatchMilestoneDates = (batchId: string, midCourseDueDays?: number | null) => {
    const b = batches.find((x) => x.id === batchId);
    return getBatchFeeMilestoneDates(b, { midCourseDueDays });
  };

  const handleUpdateFeeAmount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFeeStructure) return;
    setActionError(null);
    setSavingEditFee(true);
    try {
      const res = await apiFetch(`/fees/structures/${editingFeeStructure.id}`, {
        method: 'PUT',
        body: JSON.stringify({ amount: editFeeAmount }),
      });
      if (res.success) {
        setActionSuccess('Course fee amount updated successfully.');
        setEditingFeeStructure(null);
        loadFeeStructures();
        loadDashboardData();
      } else {
        setActionError(res.error || 'Failed to update course fee');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error updating course fee');
    } finally {
      setSavingEditFee(false);
    }
  };

  const handleAssignIndividual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAssigningFee) return;
    setActionError(null);
    try {
      if (!newAssignment.studentId) {
        setActionError('Please select a student');
        return;
      }

      let targetFsId = newAssignment.feeStructureId;
      if (!targetFsId) {
        const bId = selectedStudentBatchId || batches[0]?.id;
        const matchingFs = feeStructures.find(
          (f) => f.batchId === bId && f.frequency === selectedStudentPlanType
        ) || feeStructures.find((f) => f.batchId === bId);
        targetFsId = matchingFs?.id || '';
      }

      if (!targetFsId) {
        setActionError('No active fee plan found for the selected batch. Please verify batch selection.');
        return;
      }

      setIsAssigningFee(true);
      const payload: any = {
        studentId: newAssignment.studentId,
        feeStructureId: targetFsId,
        dueDate: newAssignment.dueDate,
        discountAmount: Number(newAssignment.discountAmount) || 0,
      };
      if (newAssignment.midCourseDueDate) payload.midCourseDueDate = newAssignment.midCourseDueDate;
      if (newAssignment.termLabel && newAssignment.termLabel.trim()) {
        payload.termLabel = newAssignment.termLabel.trim();
      }
      if (newAssignment.academicYear && newAssignment.academicYear.trim()) {
        payload.academicYear = newAssignment.academicYear.trim();
      }

      const res = await apiFetch('/fees/assignments', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        setActionSuccess(res.message || 'Fee assigned successfully to student.');
        setShowAssignModal(false);
        const resetDates = getDefaultFeeDueDates();
        setNewAssignment({
          studentId: '',
          feeStructureId: '',
          termLabel: '',
          academicYear: '2026-2027',
          discountAmount: 0,
          dueDate: resetDates.preCourseDate,
          midCourseDueDate: resetDates.midCourseDate,
        });
        loadAssignments();
        loadDashboardData();
      } else {
        setActionError(res.error || 'Failed to assign fee');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error assigning fee');
    } finally {
      setIsAssigningFee(false);
    }
  };

  const handleAssignBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAssigningBatchFee) return;
    setActionError(null);
    try {
      if (!newBatchAssignment.batchId) {
        setActionError('Please select a batch');
        return;
      }

      let targetFsId = newBatchAssignment.feeStructureId;
      if (!targetFsId) {
        const matchingFs = feeStructures.find(
          (f) => f.batchId === newBatchAssignment.batchId && f.frequency === selectedBatchPlanType
        ) || feeStructures.find((f) => f.batchId === newBatchAssignment.batchId);
        targetFsId = matchingFs?.id || '';
      }

      if (!targetFsId) {
        setActionError('No active fee plan found for the selected batch.');
        return;
      }

      setIsAssigningBatchFee(true);
      const payload: any = {
        batchId: newBatchAssignment.batchId,
        feeStructureId: targetFsId,
        dueDate: newBatchAssignment.dueDate,
        defaultDiscount: Number(newBatchAssignment.defaultDiscount) || 0,
      };
      if (newBatchAssignment.midCourseDueDate) payload.midCourseDueDate = newBatchAssignment.midCourseDueDate;
      if (newBatchAssignment.termLabel && newBatchAssignment.termLabel.trim()) {
        payload.termLabel = newBatchAssignment.termLabel.trim();
      }
      if (newBatchAssignment.academicYear && newBatchAssignment.academicYear.trim()) {
        payload.academicYear = newBatchAssignment.academicYear.trim();
      }

      const res = await apiFetch('/fees/assignments/batch', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success) {
        setActionSuccess(res.message || 'Batch fee assignment complete.');
        setShowBatchAssignModal(false);
        const resetDates = getDefaultFeeDueDates();
        setNewBatchAssignment({
          batchId: '',
          feeStructureId: '',
          termLabel: '',
          academicYear: '2026-2027',
          dueDate: resetDates.preCourseDate,
          midCourseDueDate: resetDates.midCourseDate,
          defaultDiscount: 0,
        });
        loadAssignments();
        loadDashboardData();
      } else {
        setActionError(res.error || 'Failed to assign batch fee');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error running batch assignment');
    } finally {
      setIsAssigningBatchFee(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAssignmentForPayment || recordingPayment) return;
    setActionError(null);
    setRecordingPayment(true);

    try {
      const payload = {
        ...newPayment,
        feeAssignmentId: selectedAssignmentForPayment.id,
      };
      const res = await apiFetch(`/fees/assignments/${selectedAssignmentForPayment.id}/payments`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.success) {
        setActionSuccess('Payment recorded and receipt generated.');
        setShowRecordPaymentModal(false);
        setSelectedAssignmentForPayment(null);
        loadAssignments();
        loadPayments();
        loadDashboardData();

        const paymentId = res.data?.payment?.id || res.data?.receiptNumber;
        if (paymentId) {
          openReceipt(paymentId);
        }
      } else {
        setActionError(res.error || 'Failed to record payment');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error recording payment');
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleProcessRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPaymentForRefund) return;
    setProcessingRefund(true);
    setActionError(null);

    try {
      const res = await apiFetch(`/fees/payments/${selectedPaymentForRefund.id}/refunds`, {
        method: 'POST',
        body: JSON.stringify({
          amount: Number(refundAmount),
          reason: refundReason,
        }),
      });

      if (res.success) {
        setActionSuccess(`Refund of ₹${refundAmount} recorded successfully.`);
        setShowRefundModal(false);
        setSelectedPaymentForRefund(null);
        setRefundAmount(0);
        setRefundReason('');
        loadPayments();
        loadAdjustments();
        loadDashboardData();
      } else {
        setActionError(res.error || 'Failed to process refund');
      }
    } catch (err: any) {
      setActionError(err.message || 'Error processing refund');
    } finally {
      setProcessingRefund(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PAID':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-300 flex items-center gap-1 w-fit">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Fully Paid
          </span>
        );
      case 'PARTIALLY_PAID':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-300 flex items-center gap-1 w-fit">
            <Clock className="w-3.5 h-3.5 text-amber-600" /> Partially Paid
          </span>
        );
      case 'OVERDUE':
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-300 flex items-center gap-1 w-fit">
            <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> Overdue
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0] flex items-center gap-1 w-fit">
            <Clock className="w-3.5 h-3.5 text-[#94A3B8]" /> Pending
          </span>
        );
    }
  };

  if (!isAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight flex items-center gap-2">
              <CreditCard className="w-6 h-6 text-[#006FFF]" /> Student Fee Collections & Payments
            </h1>
            {isSuperAdmin && (
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#006FFF]/10 text-[#006FFF] border border-[#006FFF]/20">
                HQ Platform View
              </span>
            )}
          </div>
          <p className="text-sm text-[#64748B] mt-1">
            {isSuperAdmin
              ? 'Centralized oversight of all student course fee payments, online Razorpay settlements, and receipts across franchise centers'
              : 'Exact-decimal financial tracking, safe receipt generation, refunds, and collections'}
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {isSuperAdmin && (
            <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-2xl border border-slate-200 shadow-sm">
              <Building2 className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-xs font-bold text-slate-600 shrink-0">Franchise:</span>
              <select
                value={selectedFranchiseId}
                onChange={(e) => setSelectedFranchiseId(e.target.value)}
                className="text-xs font-semibold bg-transparent text-slate-800 outline-none cursor-pointer pr-2 max-w-[220px] truncate"
              >
                <option value="ALL">All Franchise Centers</option>
                {franchises.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {isAdmin && (
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  setActionError(null);
                  loadFeeStructures();
                  const defaultBatch = batches[0];
                  const fs = defaultBatch
                    ? feeStructures.find((f) => f.batchId === defaultBatch.id && f.frequency === selectedStudentPlanType) ||
                      feeStructures.find((f) => f.batchId === defaultBatch.id)
                    : undefined;
                  if (defaultBatch) {
                    setSelectedStudentBatchId(defaultBatch.id);
                  }
                  const { preCourseDate, midCourseDate } = getBatchMilestoneDates(defaultBatch?.id || '', fs?.midCourseDueDays);
                  setNewAssignment((prev) => ({
                    ...prev,
                    feeStructureId: fs?.id || '',
                    dueDate: preCourseDate,
                    midCourseDueDate: midCourseDate,
                  }));
                  setShowAssignModal(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm flex items-center gap-1.5 transition-all"
              >
                <Plus className="w-4 h-4" /> Assign Fee to Student
              </button>
              <button
                onClick={() => {
                  setActionError(null);
                  loadFeeStructures();
                  const defaultBatch = batches[0];
                  const fs = defaultBatch
                    ? feeStructures.find((f) => f.batchId === defaultBatch.id && f.frequency === selectedBatchPlanType) ||
                      feeStructures.find((f) => f.batchId === defaultBatch.id)
                    : undefined;
                  const { preCourseDate, midCourseDate } = getBatchMilestoneDates(defaultBatch?.id || '', fs?.midCourseDueDays);
                  setNewBatchAssignment((prev) => ({
                    ...prev,
                    batchId: defaultBatch?.id || '',
                    feeStructureId: fs?.id || '',
                    dueDate: preCourseDate,
                    midCourseDueDate: midCourseDate,
                  }));
                  setShowBatchAssignModal(true);
                }}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white shadow-sm flex items-center gap-1.5 transition-all"
              >
                <Layers className="w-4 h-4" /> Assign to Batch
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Global Alerts */}
      {actionSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{actionSuccess}</span>
          </div>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-700 hover:text-emerald-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{actionError}</span>
          </div>
          <button onClick={() => setActionError(null)} className="text-rose-700 hover:text-rose-900">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 border-b border-[#E2E8F0] pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'dashboard'
              ? 'bg-[#006FFF] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#D7CCC8]/30'
          }`}
        >
          <TrendingUp className="w-4 h-4" /> Financial Dashboard
        </button>
        <button
          onClick={() => setActiveTab('assignments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'assignments'
              ? 'bg-[#006FFF] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#D7CCC8]/30'
          }`}
        >
          <FileText className="w-4 h-4" /> Student Fee Assignments
        </button>
        <button
          onClick={() => setActiveTab('payments')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'payments'
              ? 'bg-[#006FFF] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#D7CCC8]/30'
          }`}
        >
          <Receipt className="w-4 h-4" /> Payments & Receipts
        </button>
        <button
          onClick={() => setActiveTab('structures')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
            activeTab === 'structures'
              ? 'bg-[#006FFF] text-white shadow-sm'
              : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#D7CCC8]/30'
          }`}
        >
          <Layers className="w-4 h-4" /> Fee Structures
        </button>
        {isAdmin && (
          <button
            onClick={() => setActiveTab('adjustments')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'adjustments'
                ? 'bg-[#006FFF] text-white shadow-sm'
                : 'text-[#64748B] hover:text-[#0F172A] hover:bg-[#D7CCC8]/30'
            }`}
          >
            <RotateCcw className="w-4 h-4" /> Refunds & Adjustments
          </button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* SUB-VIEW 1: FINANCIAL DASHBOARD */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {loadingDashboard ? (
            <div className="p-12 text-center text-[#94A3B8] text-sm flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-[#64748B]" /> Loading financial reports...
            </div>
          ) : (
            <>
              {/* Primary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">Total Fees Assigned</div>
                  <div className="text-2xl font-black text-[#0F172A]">{formatCurrency(summary?.totalAssigned)}</div>
                  <div className="text-[11px] text-[#64748B]">All student terms in current scope</div>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-emerald-300 shadow-sm space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">Net Fees Collected</div>
                  <div className="text-2xl font-black text-emerald-800">{formatCurrency(summary?.totalCollected)}</div>
                  <div className="text-[11px] text-emerald-700">Realized collections (minus refunds)</div>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-amber-300 shadow-sm space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800">Total Outstanding</div>
                  <div className="text-2xl font-black text-amber-800">{formatCurrency(summary?.totalOutstanding)}</div>
                  <div className="text-[11px] text-amber-700">Pending & partial student dues</div>
                </div>

                <div className="p-5 rounded-3xl bg-white border border-rose-300 shadow-sm space-y-2">
                  <div className="text-xs font-bold uppercase tracking-wider text-rose-800">Overdue Dues</div>
                  <div className="text-2xl font-black text-rose-800">{formatCurrency(summary?.totalOverdue)}</div>
                  <div className="text-[11px] text-rose-700">{summary?.counts?.overdue || 0} overdue student accounts</div>
                </div>
              </div>

              {/* Status Breakdown & Payment Methods */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Account Status Counts */}
                <div className="p-6 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm space-y-4">
                  <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">Fee Account Status Breakdown</h3>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
                      <span className="text-xs text-emerald-800 font-semibold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Fully Paid Accounts
                      </span>
                      <span className="text-sm font-black text-emerald-900">{summary?.counts?.fullyPaid || 0}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-2xl bg-amber-50 border border-amber-200">
                      <span className="text-xs text-amber-800 font-semibold flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-600" /> Partially Paid Accounts
                      </span>
                      <span className="text-sm font-black text-amber-900">{summary?.counts?.partiallyPaid || 0}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <span className="text-xs text-[#64748B] font-semibold flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#94A3B8]" /> Pending Accounts
                      </span>
                      <span className="text-sm font-black text-[#0F172A]">{summary?.counts?.pending || 0}</span>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-2xl bg-rose-50 border border-rose-200">
                      <span className="text-xs text-rose-800 font-semibold flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-rose-600" /> Overdue Accounts
                      </span>
                      <span className="text-sm font-black text-rose-900">{summary?.counts?.overdue || 0}</span>
                    </div>
                  </div>
                </div>

                {/* Collections by Payment Method */}
                <div className="p-6 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm space-y-4 lg:col-span-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">Payment Method Distribution</h3>
                    <span className="text-xs text-[#64748B]">Total Transactions: {collectionsReport?.transactionCount || 0}</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'ONLINE'].map((method) => {
                      const data = collectionsReport?.methodBreakdown?.[method] || { count: 0, total: 0 };
                      return (
                        <div key={method} className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1">
                          <span className="text-[10px] uppercase font-bold text-[#94A3B8] block tracking-wider">{method.replace('_', ' ')}</span>
                          <span className="text-base font-black text-[#0F172A] block">{formatCurrency(data.total)}</span>
                          <span className="text-[10px] text-[#64748B] block">{data.count} receipts</span>
                        </div>
                      );
                    })}
                  </div>

                  {summary?.totalRefunds > 0 && (
                    <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center justify-between">
                      <span>Total Authorized Refunds Processed</span>
                      <span className="font-bold">{formatCurrency(summary.totalRefunds)}</span>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 2: STUDENT FEE ASSIGNMENTS */}
      {/* ========================================================================= */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-3" />
              <input
                type="text"
                placeholder="Search by student name or admission no..."
                value={assignmentSearch}
                onChange={(e) => setAssignmentSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs text-[#0F172A] placeholder-[#8D6E63] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={assignmentStatusFilter}
                onChange={(e) => setAssignmentStatusFilter(e.target.value)}
                className="bg-white border border-[#E2E8F0] rounded-xl px-3 py-2 text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
              >
                <option value="">All Statuses</option>
                <option value="PAID">Fully Paid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PENDING">Pending</option>
                <option value="OVERDUE">Overdue</option>
              </select>

              <button
                onClick={loadAssignments}
                className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#0F172A]"
                title="Refresh assignments"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {loadingAssignments ? (
            <div className="p-12 text-center text-[#94A3B8] text-sm">Loading fee assignments...</div>
          ) : assignments.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E2E8F0] text-[#94A3B8] text-sm shadow-sm">
              No student fee assignments found. Create a fee structure and assign to students.
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase text-[10px] tracking-wider font-bold">
                    <tr>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Fee Structure & Term</th>
                      <th className="py-3 px-4">Base Fee</th>
                      <th className="py-3 px-4">Discount</th>
                      <th className="py-3 px-4">Payable</th>
                      <th className="py-3 px-4">Paid</th>
                      <th className="py-3 px-4">Balance</th>
                      <th className="py-3 px-4">Due Date</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEBE9]">
                    {assignments
                      .filter((a) => {
                        if (!assignmentSearch) return true;
                        const s = a.student;
                        const fullName = `${s?.firstName} ${s?.lastName}`.toLowerCase();
                        const adm = (s?.admissionNumber || '').toLowerCase();
                        return fullName.includes(assignmentSearch.toLowerCase()) || adm.includes(assignmentSearch.toLowerCase());
                      })
                      .map((a) => {
                        return (
                          <tr key={a.id} className="hover:bg-[#F8FAFC]/50 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-bold text-[#0F172A]">
                                {a.student?.firstName} {a.student?.lastName}
                              </div>
                              <div className="text-[11px] text-[#64748B] font-mono">
                                Adm: {a.student?.admissionNumber}
                              </div>
                              {isSuperAdmin && (a.student?.franchise?.name || a.student?.institute?.name) && (
                                <div className="flex flex-wrap gap-1 mt-1">
                                  {a.student?.franchise?.name && (
                                    <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                      {a.student.franchise.name}
                                    </span>
                                  )}
                                  {a.student?.institute?.name && (
                                    <span className="text-[10px] text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                                      {a.student.institute.name}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-semibold text-[#0F172A]">{a.feeStructure?.name}</div>
                              <div className="text-[11px] text-[#64748B] font-medium">{a.termLabel} ({a.academicYear})</div>
                            </td>
                            <td className="py-3 px-4 text-[#64748B]">{formatCurrency(a.baseAmount)}</td>
                            <td className="py-3 px-4 text-emerald-800 font-medium">{formatCurrency(a.discountAmount)}</td>
                            <td className="py-3 px-4 font-bold text-[#0F172A]">{formatCurrency(a.finalAmount)}</td>
                            <td className="py-3 px-4 text-emerald-800 font-semibold">{formatCurrency(a.netPaid)}</td>
                            <td className="py-3 px-4 font-black text-amber-800">{formatCurrency(a.remainingBalance)}</td>
                            <td className="py-3 px-4 text-[#64748B]">
                              {new Date(a.dueDate).toLocaleDateString('en-IN', {
                                day: '2-digit',
                                month: 'short',
                                year: 'numeric',
                                timeZone: 'UTC',
                              })}
                            </td>
                            <td className="py-3 px-4">{getStatusBadge(a.calculatedStatus || a.status)}</td>
                            <td className="py-3 px-4 text-right">
                              {a.remainingBalance > 0 ? (
                                <button
                                  onClick={() => {
                                    setSelectedAssignmentForPayment(a);
                                    setNewPayment({
                                      amountPaid: a.remainingBalance,
                                      method: 'CASH',
                                      transactionReference: '',
                                      remarks: `Payment for ${a.termLabel}`,
                                    });
                                    setActionError(null);
                                    setShowRecordPaymentModal(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm transition-all"
                                >
                                  Collect
                                </button>
                              ) : (
                                <span className="text-[11px] font-semibold text-[#94A3B8]">Settled</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 3: PAYMENTS & RECEIPTS */}
      {/* ========================================================================= */}
      {activeTab === 'payments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">Authoritative Payment History</h3>
            <button
              onClick={loadPayments}
              className="px-3 py-1.5 rounded-xl bg-white border border-[#E2E8F0] text-[#006FFF] hover:bg-[#F8FAFC] text-xs flex items-center gap-1.5 shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {loadingPayments ? (
            <div className="p-12 text-center text-[#94A3B8] text-sm">Loading payments...</div>
          ) : payments.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E2E8F0] text-[#94A3B8] text-sm shadow-sm">
              No payments recorded yet.
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase text-[10px] tracking-wider font-bold">
                    <tr>
                      <th className="py-3 px-4">Receipt No</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Fee Period</th>
                      <th className="py-3 px-4">Amount Paid</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Recorded Date</th>
                      <th className="py-3 px-4">Recorded By</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEBE9]">
                    {payments.map((p) => {
                      const refundedTotal = (p.adjustments || [])
                        .filter((adj: any) => adj.adjustmentType === 'REFUND')
                        .reduce((acc: number, cur: any) => acc + Number(cur.amount), 0);
                      const netRetained = Number(p.amountPaid) - refundedTotal;

                      return (
                        <tr key={p.id} className="hover:bg-[#F8FAFC]/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-[#006FFF]">{p.receiptNumber}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-[#0F172A]">
                              {p.student?.firstName} {p.student?.lastName}
                            </div>
                            <div className="text-[11px] text-[#64748B] font-mono">
                              Adm: {p.student?.admissionNumber}
                            </div>
                            {isSuperAdmin && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {(p.franchise?.name || p.student?.franchise?.name) && (
                                  <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                    {p.franchise?.name || p.student?.franchise?.name}
                                  </span>
                                )}
                                {(p.institute?.name || p.student?.institute?.name) && (
                                  <span className="text-[10px] text-sky-700 bg-sky-50 border border-sky-200 px-1.5 py-0.5 rounded">
                                    {p.institute?.name || p.student?.institute?.name}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#64748B]">
                            {p.feeAssignment?.feeStructure?.name} ({p.feeAssignment?.termLabel})
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-bold text-emerald-800">{formatCurrency(p.amountPaid)}</span>
                            {refundedTotal > 0 && (
                              <span className="block text-[10px] text-rose-800">
                                Refunded: {formatCurrency(refundedTotal)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                              p.method === 'ONLINE'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-[#F8FAFC] text-[#006FFF] border-[#E2E8F0]'
                            }`}>
                              {p.method}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-[#64748B] text-[11px]">
                            <div className="font-mono font-medium">{p.transactionReference || p.gatewayPaymentId || 'N/A'}</div>
                            {p.gatewayPaymentId && p.gatewayPaymentId !== p.transactionReference && (
                              <div className="text-[10px] text-emerald-700 font-mono font-semibold">
                                Razorpay: {p.gatewayPaymentId}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-[#64748B]">
                            {new Date(p.paidAt).toLocaleDateString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="py-3 px-4 text-[#0F172A]">{p.recordedBy?.fullName}</td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => openReceipt(p.id)}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#006FFF]/10 hover:bg-[#006FFF] text-[#006FFF] hover:text-white border border-[#E2E8F0] transition-all flex items-center gap-1 shadow-sm"
                              >
                                <Printer className="w-3 h-3" /> Receipt
                              </button>

                              {isAdmin && netRetained > 0 && (
                                <button
                                  onClick={() => {
                                    setSelectedPaymentForRefund(p);
                                    setRefundAmount(netRetained);
                                    setRefundReason('');
                                    setShowRefundModal(true);
                                  }}
                                  className="px-2 py-1 rounded-lg text-xs font-semibold bg-rose-50 hover:bg-rose-600 text-rose-800 hover:text-white border border-rose-200 transition-all shadow-sm"
                                  title="Authorized Refund"
                                >
                                  Refund
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 4: FEE STRUCTURES */}
      {/* ========================================================================= */}
      {activeTab === 'structures' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">Active Course Fee Plans</h3>
              <p className="text-xs text-[#64748B] mt-0.5">Pre-configured 2 payment options (Full Payment & 2 Installments) automatically synced with institute courses.</p>
            </div>
            <button
              onClick={() => loadFeeStructures()}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1.5 transition-all shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh Plans
            </button>
          </div>

          {loadingStructures ? (
            <div className="p-12 text-center text-[#94A3B8] text-sm">Loading fee structures...</div>
          ) : feeStructures.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E2E8F0] text-[#94A3B8] text-sm shadow-sm">
              No active batches found for this campus. Create a batch in Academics to auto-generate course fee plans.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {feeStructures.map((fs) => {
                const isInstallments = fs.frequency === 'TWO_INSTALLMENTS';
                const isFullPayment = fs.frequency === 'FULL_PAYMENT' || fs.frequency === 'ONE_TIME';
                const halfAmount = Number(fs.amount) / 2;

                return (
                  <div key={fs.id} className="p-5 rounded-3xl bg-white border border-[#E2E8F0] shadow-sm space-y-3 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div>
                        {isInstallments ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase inline-flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span> 2 Installments (50% + 50%)
                          </span>
                        ) : isFullPayment ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase inline-flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> Full Course Payment (100%)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                            {fs.frequency}
                          </span>
                        )}
                        <h4 className="text-base font-bold text-[#0F172A] mt-2">{fs.name}</h4>
                        <p className="text-xs text-[#64748B]">{fs.batch?.name || 'All Batches'} &bull; {fs.academicYear}</p>
                      </div>

                      <div className="text-right">
                        <span className="text-lg font-black text-slate-900">{formatCurrency(fs.amount)}</span>
                        <span className="block text-[10px] font-semibold text-slate-500 uppercase tracking-wide">Total Course Fee</span>
                      </div>
                    </div>

                    {isInstallments ? (
                      <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100 text-[11px] space-y-1">
                        <div className="font-semibold text-indigo-900 flex items-center justify-between">
                          <span>Inst 1 (Initial / Pre-Course):</span>
                          <span className="font-bold text-slate-900">{formatCurrency(halfAmount)}</span>
                        </div>
                        <div className="font-semibold text-indigo-900 flex items-center justify-between">
                          <span>Inst 2 (Mid-Course ~{fs.midCourseDueDays || 45}d):</span>
                          <span className="font-bold text-slate-900">{formatCurrency(halfAmount)}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-2 rounded-xl bg-emerald-50/60 border border-emerald-100 text-[11px] text-emerald-800 font-medium">
                        100% full course fee collected prior to batch start.
                      </div>
                    )}

                    {fs.description && (
                      <p className="text-xs text-[#64748B] pt-2 border-t border-[#F1F5F9]">{fs.description}</p>
                    )}

                    <div className="pt-2 flex items-center justify-between text-[11px] text-[#64748B]">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFeeStructure(fs);
                          setEditFeeAmount(Number(fs.amount));
                        }}
                        className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-[#006FFF] text-slate-700 hover:text-white border border-slate-200 transition-all shadow-xs flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Edit Fee (₹)
                      </button>
                      <span className="text-emerald-700 font-semibold">{fs.isActive ? 'Active' : 'Archived'}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUB-VIEW 5: REFUNDS & ADJUSTMENTS AUDIT */}
      {/* ========================================================================= */}
      {activeTab === 'adjustments' && isAdmin && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A] uppercase tracking-wider">Financial Adjustments & Audit Trail</h3>
          </div>

          {loadingAdjustments ? (
            <div className="p-12 text-center text-[#94A3B8] text-sm">Loading adjustments...</div>
          ) : adjustments.length === 0 ? (
            <div className="p-12 text-center rounded-3xl bg-white border border-[#E2E8F0] text-[#94A3B8] text-sm shadow-sm">
              No adjustments or refunds recorded.
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#E2E8F0] shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#64748B] uppercase text-[10px] tracking-wider font-bold">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Type</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Reference / Receipt</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Reason</th>
                      <th className="py-3 px-4">Authorized By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEBE9]">
                    {adjustments.map((adj) => (
                      <tr key={adj.id} className="hover:bg-[#F8FAFC]/50 transition-colors">
                        <td className="py-3 px-4 text-[#64748B]">
                          {new Date(adj.createdAt).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              adj.adjustmentType === 'REFUND'
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : 'bg-[#D7CCC8]/40 text-[#006FFF] border border-[#CBD5E1]'
                            }`}
                          >
                            {adj.adjustmentType}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A]">
                          {adj.payment?.student
                            ? `${adj.payment.student.firstName} ${adj.payment.student.lastName}`
                            : adj.feeAssignment?.student
                            ? `${adj.feeAssignment.student.firstName} ${adj.feeAssignment.student.lastName}`
                            : 'N/A'}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#006FFF]">
                          {adj.payment?.receiptNumber || adj.feeAssignment?.termLabel || 'N/A'}
                        </td>
                        <td className="py-3 px-4 font-bold text-rose-800">{formatCurrency(adj.amount)}</td>
                        <td className="py-3 px-4 text-[#64748B]">{adj.reason}</td>
                        <td className="py-3 px-4 text-[#0F172A]">{adj.authorizedBy?.fullName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: RECORD PAYMENT */}
      {/* ========================================================================= */}
      {showRecordPaymentModal && selectedAssignmentForPayment && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-600" /> Record Offline / Manual Fee Payment
              </h3>
              <button
                onClick={() => setShowRecordPaymentModal(false)}
                className="text-[#94A3B8] hover:text-[#0F172A]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Student:</span>
                <span className="font-bold text-[#0F172A]">
                  {selectedAssignmentForPayment.student?.firstName} {selectedAssignmentForPayment.student?.lastName}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Fee Period:</span>
                <span className="text-[#006FFF] font-semibold">{selectedAssignmentForPayment.termLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Total Payable:</span>
                <span className="text-[#0F172A] font-bold">{formatCurrency(selectedAssignmentForPayment.finalAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E2E8F0] pt-2">
                <span className="text-amber-800 font-bold">Outstanding Balance:</span>
                <span className="text-amber-800 font-black text-sm">
                  {formatCurrency(selectedAssignmentForPayment.remainingBalance)}
                </span>
              </div>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{actionError}</span>
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#006FFF] font-medium mb-1">
                  Amount Received (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedAssignmentForPayment.remainingBalance}
                  required
                  value={newPayment.amountPaid}
                  onChange={(e) => setNewPayment({ ...newPayment, amountPaid: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] font-bold text-base focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                />
                <span className="text-[11px] text-[#64748B] mt-0.5 block">
                  Cannot exceed outstanding balance of {formatCurrency(selectedAssignmentForPayment.remainingBalance)}
                </span>
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Payment Method</label>
                <select
                  value={newPayment.method}
                  onChange={(e) => setNewPayment({ ...newPayment, method: e.target.value })}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI (PhonePe / GPay / Paytm)</option>
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / IMPS / RTGS)</option>
                  <option value="CHEQUE">Cheque / Demand Draft</option>
                </select>
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1">
                  Transaction / Cheque Reference (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., UPI Transaction ID or Bank Ref No"
                  value={newPayment.transactionReference}
                  onChange={(e) => setNewPayment({ ...newPayment, transactionReference: e.target.value })}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                />
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Remarks / Note</label>
                <input
                  type="text"
                  placeholder="Optional notes for receipt"
                  value={newPayment.remarks}
                  onChange={(e) => setNewPayment({ ...newPayment, remarks: e.target.value })}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#006FFF]/20"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setShowRecordPaymentModal(false)}
                  className="px-4 py-2 rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {recordingPayment ? 'Recording...' : 'Confirm & Generate Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: PRINT-FRIENDLY RECEIPT PREVIEW */}
      {/* ========================================================================= */}
      {showReceiptModal && activeReceipt && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-2xl p-6 sm:p-8 space-y-6 shadow-2xl relative my-8">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3 no-print">
              <span className="text-xs font-bold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5">
                <Receipt className="w-4 h-4 text-[#64748B]" /> Official Fee Receipt
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                >
                  <Printer className="w-4 h-4" /> Print / Save PDF
                </button>
                <button
                  onClick={() => setShowReceiptModal(false)}
                  className="text-[#94A3B8] hover:text-[#0F172A] p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Receipt Box */}
            <div id="tuition-receipt" className="p-6 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A] space-y-6">
              {/* Receipt Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between border-b border-[#E2E8F0] pb-4 gap-4">
                <div className="flex items-start gap-3">
                  <img
                    src="/logo-navbar.webp"
                    alt="DigitalGhuru"
                    className="h-10 w-auto object-contain mt-0.5"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = 'none';
                    }}
                  />
                  <div>
                    <h2 className="text-xl font-black text-[#0F172A]">{activeReceipt.institute?.name || 'DigitalGhuru Academy'}</h2>
                    <p className="text-xs text-[#64748B] mt-0.5">{activeReceipt.institute?.address || 'Course Center'}</p>
                    <p className="text-xs text-[#64748B]">
                      Phone: {activeReceipt.institute?.phone || 'N/A'} &bull; Email: {activeReceipt.institute?.email || 'N/A'}
                    </p>
                  </div>
                </div>
                <div className="sm:text-right">
                  <span className="text-xs font-mono uppercase tracking-widest text-[#006FFF] font-bold block">
                    {activeReceipt.receiptNumber}
                  </span>
                  <span className="text-xs text-[#94A3B8] mt-1 block">
                    Date: {new Date(activeReceipt.receiptDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>

              {/* Student Details */}
              <div className="grid grid-cols-2 gap-4 text-xs bg-white p-4 rounded-xl border border-[#E2E8F0]">
                <div>
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Student Name</span>
                  <span className="text-[#0F172A] font-bold text-sm">{activeReceipt.student?.fullName}</span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Admission No</span>
                  <span className="text-[#0F172A] font-mono font-bold text-sm">{activeReceipt.student?.admissionNumber}</span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Batch / Section</span>
                  <span className="text-[#0F172A] font-medium">{activeReceipt.student?.batchName}</span>
                </div>
                <div>
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Academic Year</span>
                  <span className="text-[#0F172A] font-medium">{activeReceipt.student?.academicYear}</span>
                </div>
              </div>

              {/* Fee Transaction Ledger */}
              <div className="space-y-3">
                <table className="w-full text-xs text-left bg-white rounded-xl overflow-hidden border border-[#E2E8F0]">
                  <thead className="bg-[#F8FAFC] text-[#64748B] uppercase text-[10px] font-bold border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-3">Description</th>
                      <th className="py-2.5 px-3 text-right">Total Payable</th>
                      <th className="py-2.5 px-3 text-right">Prior Paid</th>
                      <th className="py-2.5 px-3 text-right">Current Paid</th>
                      <th className="py-2.5 px-3 text-right">Remaining Due</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEBE9]">
                    <tr>
                      <td className="py-3 px-3">
                        <span className="font-bold text-[#0F172A] block">{activeReceipt.feeDetails?.feeName}</span>
                        <span className="text-[11px] text-[#64748B]">{activeReceipt.feeDetails?.termLabel}</span>
                      </td>
                      <td className="py-3 px-3 text-right text-[#0F172A]">
                        {formatCurrency(activeReceipt.feeDetails?.totalPayable)}
                      </td>
                      <td className="py-3 px-3 text-right text-[#64748B]">
                        {formatCurrency(activeReceipt.feeDetails?.priorPaid)}
                      </td>
                      <td className="py-3 px-3 text-right font-black text-emerald-800 text-sm">
                        {formatCurrency(activeReceipt.feeDetails?.amountPaid)}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-amber-800">
                        {formatCurrency(activeReceipt.feeDetails?.remainingBalanceAfter)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Payment Details */}
              <div className="pt-3 border-t border-[#E2E8F0] grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Payment Method</span>
                  <span className="text-[#0F172A] font-semibold">{activeReceipt.payment?.method}</span>
                  {activeReceipt.payment?.transactionReference && (
                    <span className="text-[11px] font-mono text-[#64748B] block mt-0.5">
                      Ref: {activeReceipt.payment.transactionReference}
                    </span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-[#94A3B8] block text-[10px] uppercase font-bold tracking-wider">Issued By</span>
                  <span className="text-[#0F172A] font-semibold">{activeReceipt.payment?.recordedBy}</span>
                  <span className="text-[10px] text-emerald-800 font-medium block mt-0.5">Payment Verified</span>
                </div>
              </div>

              {/* Disclaimer */}
              <div className="text-[10px] text-[#94A3B8] text-center pt-3 border-t border-[#E2E8F0]">
                {activeReceipt.disclaimer}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: UPDATE COURSE FEE AMOUNT */}
      {/* ========================================================================= */}
      {editingFeeStructure && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <Edit2 className="w-5 h-5 text-[#006FFF]" /> Update Course Fee
              </h3>
              <button onClick={() => setEditingFeeStructure(null)} className="text-[#94A3B8] hover:text-[#0F172A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-blue-50 border border-blue-100 text-xs text-blue-900 space-y-1">
              <div>Batch: <strong>{editingFeeStructure.batch?.name || 'All Batches'}</strong></div>
              <div>Plan: <strong>{editingFeeStructure.name}</strong></div>
            </div>

            <form onSubmit={handleUpdateFeeAmount} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Total Course Fee (₹) *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={editFeeAmount}
                  onChange={(e) => setEditFeeAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] font-bold text-base focus:ring-2 focus:ring-[#006FFF]/20"
                />
                <span className="block text-[11px] text-slate-500 mt-1">
                  {editingFeeStructure.frequency === 'TWO_INSTALLMENTS'
                    ? `Each installment will automatically be ${formatCurrency(Math.round(editFeeAmount / 2))}`
                    : 'Full 100% upfront course payment'}
                </span>
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setEditingFeeStructure(null)}
                  className="px-4 py-2 rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditFee}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm flex items-center gap-1.5"
                >
                  {savingEditFee ? 'Updating...' : 'Save Updated Fee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: ASSIGN FEE TO INDIVIDUAL STUDENT */}
      {/* ========================================================================= */}
      {showAssignModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#64748B]" /> Assign Fee to Student
              </h3>
              <button onClick={() => setShowAssignModal(false)} className="text-[#94A3B8] hover:text-[#0F172A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{actionError}</span>
                </div>
                <button type="button" onClick={() => setActionError(null)} className="text-rose-700 hover:text-rose-900">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <form onSubmit={handleAssignIndividual} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Select Student *</label>
                <select
                  required
                  value={newAssignment.studentId}
                  onChange={(e) => {
                    const sId = e.target.value;
                    const student = students.find((s) => s.id === sId);
                    const studentBatchId =
                      student?.batchId ||
                      student?.enrollments?.[0]?.batchId ||
                      student?.enrollments?.[0]?.batch?.id;
                    const bId = studentBatchId || selectedStudentBatchId || (batches[0]?.id || '');
                    setSelectedStudentBatchId(bId);
                    const matchingFs = feeStructures.find(
                      (f) => f.batchId === bId && f.frequency === selectedStudentPlanType
                    ) || feeStructures.find((f) => f.batchId === bId);
                    const { preCourseDate, midCourseDate } = getBatchMilestoneDates(bId, matchingFs?.midCourseDueDays);
                    setNewAssignment({
                      ...newAssignment,
                      studentId: sId,
                      feeStructureId: matchingFs?.id || '',
                      dueDate: preCourseDate,
                      midCourseDueDate: midCourseDate,
                    });
                  }}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                >
                  <option value="">Select Student...</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} (Adm: {s.admissionNumber})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Target Course Batch *</label>
                <select
                  required
                  value={selectedStudentBatchId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    setSelectedStudentBatchId(bId);
                    const matchingFs = feeStructures.find(
                      (f) => f.batchId === bId && f.frequency === selectedStudentPlanType
                    ) || feeStructures.find((f) => f.batchId === bId);
                    const { preCourseDate, midCourseDate } = getBatchMilestoneDates(bId, matchingFs?.midCourseDueDays);
                    setNewAssignment({
                      ...newAssignment,
                      feeStructureId: matchingFs?.id || '',
                      dueDate: preCourseDate,
                      midCourseDueDate: midCourseDate,
                    });
                  }}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                >
                  <option value="">Select Batch...</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.academicYear})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1.5">Payment Option (Strictly 2 Types)</label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      setSelectedStudentPlanType('FULL_PAYMENT');
                      const bId = selectedStudentBatchId || batches[0]?.id;
                      const fs = feeStructures.find(
                        (f) => f.batchId === bId && (f.frequency === 'FULL_PAYMENT' || f.frequency === 'ONE_TIME')
                      );
                      if (fs) setNewAssignment({ ...newAssignment, feeStructureId: fs.id });
                    }}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                      selectedStudentPlanType === 'FULL_PAYMENT'
                        ? 'border-[#006FFF] bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">1. Full Course Payment</span>
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${selectedStudentPlanType === 'FULL_PAYMENT' ? 'border-[#006FFF] bg-[#006FFF]' : 'border-slate-300'}`}>
                        {selectedStudentPlanType === 'FULL_PAYMENT' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">100% upfront before course starts</p>
                  </div>

                  <div
                    onClick={() => {
                      setSelectedStudentPlanType('TWO_INSTALLMENTS');
                      const bId = selectedStudentBatchId || batches[0]?.id;
                      const fs = feeStructures.find(
                        (f) => f.batchId === bId && f.frequency === 'TWO_INSTALLMENTS'
                      );
                      if (fs) setNewAssignment({ ...newAssignment, feeStructureId: fs.id });
                    }}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                      selectedStudentPlanType === 'TWO_INSTALLMENTS'
                        ? 'border-[#006FFF] bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">2. Two Installments</span>
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${selectedStudentPlanType === 'TWO_INSTALLMENTS' ? 'border-[#006FFF] bg-[#006FFF]' : 'border-slate-300'}`}>
                        {selectedStudentPlanType === 'TWO_INSTALLMENTS' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">50% upfront + 50% mid-course</p>
                  </div>
                </div>
              </div>

              {(() => {
                const selectedFs = feeStructures.find((fs) => fs.id === newAssignment.feeStructureId);
                const isInstallments = selectedFs?.frequency === 'TWO_INSTALLMENTS';
                const totalBase = selectedFs ? Number(selectedFs.amount) : 0;
                const discount = Number(newAssignment.discountAmount) || 0;
                const netTotal = Math.max(0, totalBase - discount);
                const halfNet = netTotal / 2;

                return (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#006FFF] font-medium mb-1">Concession / Discount (₹)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={newAssignment.discountAmount || ''}
                          placeholder="0"
                          onChange={(e) => setNewAssignment({ ...newAssignment, discountAmount: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[#006FFF] font-medium mb-1">Custom Label (Optional)</label>
                        <input
                          type="text"
                          placeholder={isInstallments ? 'Auto: Installment 1 & 2' : 'Auto: Full Course Payment'}
                          value={newAssignment.termLabel}
                          onChange={(e) => setNewAssignment({ ...newAssignment, termLabel: e.target.value })}
                          className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                        />
                      </div>
                    </div>

                    {selectedFs && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>{isInstallments ? '2-Installment Plan Schedule' : 'Full Payment Schedule'}</span>
                          <span className="text-emerald-700 font-extrabold">{formatCurrency(netTotal)} Net Payable</span>
                        </div>

                        {isInstallments ? (
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                              <div className="text-[10px] font-bold text-[#006FFF] uppercase">Inst 1 (Initial / Pre-Course)</div>
                              <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(halfNet)}</div>
                              <div className="mt-1.5">
                                <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date</label>
                                <input
                                  type="date"
                                  required
                                  value={newAssignment.dueDate}
                                  onChange={(e) => setNewAssignment({ ...newAssignment, dueDate: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                                />
                              </div>
                            </div>

                            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                              <div className="text-[10px] font-bold text-amber-600 uppercase">Inst 2 (Mid-Course)</div>
                              <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(halfNet)}</div>
                              <div className="mt-1.5">
                                <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date</label>
                                <input
                                  type="date"
                                  required
                                  value={newAssignment.midCourseDueDate}
                                  onChange={(e) => setNewAssignment({ ...newAssignment, midCourseDueDate: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px]">
                            <div className="text-[10px] font-bold text-emerald-700 uppercase">Full Course Payment (100%)</div>
                            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(netTotal)}</div>
                            <div className="mt-1.5 max-w-xs">
                              <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date (Before Course Starts)</label>
                              <input
                                type="date"
                                required
                                value={newAssignment.dueDate}
                                onChange={(e) => setNewAssignment({ ...newAssignment, dueDate: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigningFee}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm disabled:opacity-50 flex items-center gap-2"
                >
                  {isAssigningFee ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Assigning Fee...</span>
                    </>
                  ) : (
                    'Assign Fee'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 5: BATCH FEE ASSIGNMENT */}
      {/* ========================================================================= */}
      {showBatchAssignModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#64748B]" /> Assign Fee to Entire Batch
              </h3>
              <button onClick={() => setShowBatchAssignModal(false)} className="text-[#94A3B8] hover:text-[#0F172A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            {actionError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{actionError}</span>
                </div>
                <button type="button" onClick={() => setActionError(null)} className="text-rose-700 hover:text-rose-900">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#006FFF]">
              Safe Transactional Operation: Automatically skips students already assigned for the specified term label.
            </div>

            <form onSubmit={handleAssignBatch} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#006FFF] font-medium mb-1">Target Batch *</label>
                <select
                  required
                  value={newBatchAssignment.batchId}
                  onChange={(e) => {
                    const bId = e.target.value;
                    const matchingFs = feeStructures.find(
                      (f) => f.batchId === bId && f.frequency === selectedBatchPlanType
                    ) || feeStructures.find((f) => f.batchId === bId);
                    const { preCourseDate, midCourseDate } = getBatchMilestoneDates(bId, matchingFs?.midCourseDueDays);
                    setNewBatchAssignment({
                      ...newBatchAssignment,
                      batchId: bId,
                      feeStructureId: matchingFs?.id || '',
                      dueDate: preCourseDate,
                      midCourseDueDate: midCourseDate,
                    });
                  }}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                >
                  <option value="">Select Batch...</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.academicYear})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1.5">Payment Option (Strictly 2 Types)</label>
                <div className="grid grid-cols-2 gap-3">
                  <div
                    onClick={() => {
                      setSelectedBatchPlanType('FULL_PAYMENT');
                      const fs = feeStructures.find(
                        (f) => f.batchId === newBatchAssignment.batchId && (f.frequency === 'FULL_PAYMENT' || f.frequency === 'ONE_TIME')
                      );
                      if (fs) setNewBatchAssignment({ ...newBatchAssignment, feeStructureId: fs.id });
                    }}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                      selectedBatchPlanType === 'FULL_PAYMENT'
                        ? 'border-[#006FFF] bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">1. Full Course Payment</span>
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${selectedBatchPlanType === 'FULL_PAYMENT' ? 'border-[#006FFF] bg-[#006FFF]' : 'border-slate-300'}`}>
                        {selectedBatchPlanType === 'FULL_PAYMENT' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">100% upfront before course starts</p>
                  </div>

                  <div
                    onClick={() => {
                      setSelectedBatchPlanType('TWO_INSTALLMENTS');
                      const fs = feeStructures.find(
                        (f) => f.batchId === newBatchAssignment.batchId && f.frequency === 'TWO_INSTALLMENTS'
                      );
                      if (fs) setNewBatchAssignment({ ...newBatchAssignment, feeStructureId: fs.id });
                    }}
                    className={`p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                      selectedBatchPlanType === 'TWO_INSTALLMENTS'
                        ? 'border-[#006FFF] bg-blue-50/50 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-900">2. Two Installments</span>
                      <span className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${selectedBatchPlanType === 'TWO_INSTALLMENTS' ? 'border-[#006FFF] bg-[#006FFF]' : 'border-slate-300'}`}>
                        {selectedBatchPlanType === 'TWO_INSTALLMENTS' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">50% upfront + 50% mid-course</p>
                  </div>
                </div>
              </div>

              {(() => {
                const selectedFs = feeStructures.find((fs) => fs.id === newBatchAssignment.feeStructureId);
                const isInstallments = selectedFs?.frequency === 'TWO_INSTALLMENTS';
                const totalBase = selectedFs ? Number(selectedFs.amount) : 0;
                const defaultDiscount = Number(newBatchAssignment.defaultDiscount) || 0;
                const netTotal = Math.max(0, totalBase - defaultDiscount);
                const halfNet = netTotal / 2;

                return (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#006FFF] font-medium mb-1">Default Concession / Student (₹)</label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0"
                          value={newBatchAssignment.defaultDiscount || ''}
                          onChange={(e) => setNewBatchAssignment({ ...newBatchAssignment, defaultDiscount: parseFloat(e.target.value) || 0 })}
                          className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[#006FFF] font-medium mb-1">Custom Label (Optional)</label>
                        <input
                          type="text"
                          placeholder={isInstallments ? 'Auto: Installment 1 & 2' : 'Auto: Full Course Payment'}
                          value={newBatchAssignment.termLabel}
                          onChange={(e) => setNewBatchAssignment({ ...newBatchAssignment, termLabel: e.target.value })}
                          className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                        />
                      </div>
                    </div>

                    {selectedFs && (
                      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>{isInstallments ? 'Batch 2-Installment Plan Schedule' : 'Batch Full Payment Schedule'}</span>
                          <span className="text-emerald-700 font-extrabold">{formatCurrency(netTotal)} Net / Student</span>
                        </div>

                        {isInstallments ? (
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                              <div className="text-[10px] font-bold text-[#006FFF] uppercase">Inst 1 (Initial / Pre-Course)</div>
                              <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(halfNet)}</div>
                              <div className="mt-1.5">
                                <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date</label>
                                <input
                                  type="date"
                                  required
                                  value={newBatchAssignment.dueDate}
                                  onChange={(e) => setNewBatchAssignment({ ...newBatchAssignment, dueDate: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                                />
                              </div>
                            </div>

                            <div className="p-2.5 rounded-xl bg-white border border-slate-200">
                              <div className="text-[10px] font-bold text-amber-600 uppercase">Inst 2 (Mid-Course)</div>
                              <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(halfNet)}</div>
                              <div className="mt-1.5">
                                <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date</label>
                                <input
                                  type="date"
                                  required
                                  value={newBatchAssignment.midCourseDueDate}
                                  onChange={(e) => setNewBatchAssignment({ ...newBatchAssignment, midCourseDueDate: e.target.value })}
                                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                                />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-[11px]">
                            <div className="text-[10px] font-bold text-emerald-700 uppercase">Full Course Payment (100%)</div>
                            <div className="text-sm font-extrabold text-slate-900 mt-0.5">{formatCurrency(netTotal)}</div>
                            <div className="mt-1.5 max-w-xs">
                              <label className="block text-[10px] text-slate-500 font-medium mb-0.5">Due Date (Before Course Starts)</label>
                              <input
                                type="date"
                                required
                                value={newBatchAssignment.dueDate}
                                onChange={(e) => setNewBatchAssignment({ ...newBatchAssignment, dueDate: e.target.value })}
                                className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 text-[11px]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setShowBatchAssignModal(false)}
                  className="px-4 py-2 rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isAssigningBatchFee}
                  className="px-5 py-2.5 rounded-xl font-bold bg-[#006FFF] hover:bg-[#0058D4] text-white shadow-sm disabled:opacity-50 flex items-center gap-2"
                >
                  {isAssigningBatchFee ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Assigning Batch Fee...</span>
                    </>
                  ) : (
                    'Execute Batch Assignment'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 6: REFUND PAYMENT CONFIRMATION */}
      {/* ========================================================================= */}
      {showRefundModal && selectedPaymentForRefund && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#F1F5F9] pb-3">
              <h3 className="text-lg font-bold text-[#0F172A] flex items-center gap-2">
                <RotateCcw className="w-5 h-5 text-rose-600" /> Process Authorized Refund
              </h3>
              <button onClick={() => setShowRefundModal(false)} className="text-[#94A3B8] hover:text-[#0F172A]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-1">
              <div>Receipt: <strong className="font-mono text-rose-900">{selectedPaymentForRefund.receiptNumber}</strong></div>
              <div>Student: <strong>{selectedPaymentForRefund.student?.firstName} {selectedPaymentForRefund.student?.lastName}</strong></div>
              <div>Original Amount Paid: <strong>{formatCurrency(selectedPaymentForRefund.amountPaid)}</strong></div>
            </div>

            <form onSubmit={handleProcessRefund} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#006FFF] font-medium mb-1">
                  Refund Amount (₹) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedPaymentForRefund.amountPaid}
                  required
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(parseFloat(e.target.value) || 0)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] font-bold text-base focus:ring-2 focus:ring-[#006FFF]/20"
                />
              </div>

              <div>
                <label className="block text-[#006FFF] font-medium mb-1">
                  Reason for Refund (Mandatory & Audited) <span className="text-rose-600">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="State the clear administrative or financial reason for this refund..."
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="w-full bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[#0F172A] focus:ring-2 focus:ring-[#006FFF]/20"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#F1F5F9]">
                <button
                  type="button"
                  onClick={() => setShowRefundModal(false)}
                  className="px-4 py-2 rounded-xl text-[#64748B] hover:bg-[#F8FAFC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processingRefund}
                  className="px-5 py-2.5 rounded-xl font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-sm flex items-center gap-1.5"
                >
                  {processingRefund ? 'Processing...' : 'Confirm & Process Refund'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
