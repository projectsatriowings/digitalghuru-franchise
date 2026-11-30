import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '@tuition/shared';
import { PayrollRecord, PayrollAdjustment, SalaryPayment } from '../../types';
import {
  X,
  FileText,
  DollarSign,
  PlusCircle,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Clock,
  Printer,
  Calendar,
  Trash2,
  UserCheck,
  Ban,
  TrendingUp,
} from 'lucide-react';

interface PayrollDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  recordId: string | null;
  onOpenAddAdjustment: (record: PayrollRecord) => void;
  onOpenRecordPayment: (record: PayrollRecord) => void;
  onOpenPayslip: (recordId: string) => void;
  onRefreshList: () => void;
}

export const PayrollDetailsModal: React.FC<PayrollDetailsModalProps> = ({
  isOpen,
  onClose,
  recordId,
  onOpenAddAdjustment,
  onOpenRecordPayment,
  onOpenPayslip,
  onRefreshList,
}) => {
  const { user } = useAuth();
  const toast = useToast();
  const [record, setRecord] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchRecord = async () => {
    if (!recordId) return;
    try {
      setLoading(true);
      const res = await apiFetch<any>(`/payroll/records/${recordId}`);
      setRecord(res.data);
    } catch (err: any) {
      toast.error(err.message || 'Error loading details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && recordId) {
      fetchRecord();
    }
  }, [isOpen, recordId]);

  if (!isOpen) return null;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const handleSubmitApproval = async () => {
    if (!record) return;
    try {
      setActionLoading(true);
      await apiFetch(`/payroll/records/${record.id}/submit-approval`, {
        method: 'POST',
      });
      toast.success('Payroll submitted for approval.');
      fetchRecord();
      onRefreshList();
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit payroll');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async () => {
    if (!record) return;
    try {
      setActionLoading(true);
      await apiFetch(`/payroll/records/${record.id}/approve`, {
        method: 'POST',
      });
      toast.success('Payroll approved and locked.');
      fetchRecord();
      onRefreshList();
    } catch (err: any) {
      toast.error(err.message || 'Failed to approve payroll');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!record) return;
    const reason = window.prompt('Enter reason for cancelling this payroll record:');
    if (reason === null) return;

    try {
      setActionLoading(true);
      await apiFetch(`/payroll/records/${record.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      toast.success('Payroll cancelled successfully.');
      fetchRecord();
      onRefreshList();
    } catch (err: any) {
      toast.error(err.message || 'Failed to cancel payroll');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteAdjustment = async (adjId: string) => {
    if (!window.confirm('Are you sure you want to remove this adjustment?')) return;
    try {
      setActionLoading(true);
      await apiFetch(`/payroll/adjustments/${adjId}`, {
        method: 'DELETE',
      });
      toast.success('Adjustment removed and payroll recalculated.');
      fetchRecord();
      onRefreshList();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete adjustment');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#006FFF]/10 text-[#006FFF]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base font-display">
                Trainer Payroll Breakdown
              </h3>
              <p className="text-xs text-slate-500">
                {record?.payslipNumber} &bull; {record ? `${monthNames[record.salaryMonth - 1]} ${record.salaryYear}` : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {loading || !record ? (
            <div className="py-12 text-center text-slate-400">
              <div className="w-8 h-8 border-3 border-[#006FFF]/20 border-t-[#006FFF] rounded-full animate-spin mx-auto mb-2" />
              Loading payroll details...
            </div>
          ) : (
            <>
              {/* Trainer Meta Card */}
              <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="font-bold text-slate-900 text-base">
                    {record.staffProfile?.user?.fullName}
                  </h4>
                  <div className="text-xs text-slate-500 mt-0.5 space-x-2">
                    <span>Code: {record.staffProfile?.employeeCode || 'N/A'}</span>
                    <span>&bull;</span>
                    <span>{record.franchise?.name || 'Central DigitalGhuru'}</span>
                    <span>&bull;</span>
                    <span>{record.institute?.name}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      record.status === 'APPROVED' || record.status === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : record.status === 'PENDING_APPROVAL'
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : record.status === 'CANCELLED'
                        ? 'bg-slate-200 text-slate-600'
                        : 'bg-blue-100 text-blue-800 border border-blue-300'
                    }`}
                  >
                    {record.status}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      record.paymentStatus === 'PAID'
                        ? 'bg-emerald-100 text-emerald-800'
                        : record.paymentStatus === 'PARTIALLY_PAID'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-rose-100 text-rose-800'
                    }`}
                  >
                    {record.paymentStatus}
                  </span>
                </div>
              </div>

              {/* Financial Calculation Breakdown Grid */}
              <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                <div className="bg-slate-100/70 px-4 py-2.5 font-bold text-slate-700 uppercase tracking-wider border-b border-slate-200">
                  Salary Calculation Breakdown
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-slate-600">Basic Monthly Salary</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      {formatCurrency(record.basicSalary)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-slate-600">Monthly Allowances</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      +{formatCurrency(record.allowances)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-emerald-50/40">
                    <span className="text-emerald-800 font-medium">Manual Additional Earnings (Bonuses/Incentives)</span>
                    <span className="font-bold text-emerald-700 font-mono">
                      +{formatCurrency(record.bonusAdditions)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-slate-50 font-bold">
                    <span className="text-slate-800">Gross Salary</span>
                    <span className="text-slate-900 font-mono text-sm">
                      {formatCurrency(Number(record.grossSalary) + Number(record.bonusAdditions))}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-slate-600">Fixed Deductions</span>
                    <span className="font-semibold text-rose-700 font-mono">
                      -{formatCurrency(record.fixedDeductions)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-rose-50/40">
                    <span className="text-rose-800 font-medium">Manual Adjustments & Leave Deductions</span>
                    <span className="font-bold text-rose-700 font-mono">
                      -{formatCurrency(record.manualDeductions)}
                    </span>
                  </div>
                  <div className="px-4 py-3 flex justify-between bg-slate-900 text-white font-bold text-sm">
                    <span className="text-[#FEDC32]">Net Salary Payable</span>
                    <span className="text-[#FEDC32] font-mono text-base">
                      {formatCurrency(record.netPayable)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-slate-50 text-slate-700">
                    <span>Disbursed Amount Paid</span>
                    <span className="font-bold text-emerald-700 font-mono">
                      {formatCurrency(record.amountPaid)}
                    </span>
                  </div>
                  <div className="px-4 py-2.5 flex justify-between bg-slate-50 text-slate-700">
                    <span>Remaining Balance</span>
                    <span className="font-bold text-amber-700 font-mono">
                      {formatCurrency(record.remainingBalance)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Informational Attendance Metrics Card */}
              {record.attendanceSummary && (
                <div className="bg-sky-50/60 rounded-xl p-4 border border-sky-100 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-sky-900 mb-2">
                    <Calendar className="w-4 h-4 text-sky-600" /> Attendance Context (Month Log)
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-white p-2 rounded-lg border border-sky-200/50">
                      <span className="text-[10px] uppercase font-bold text-slate-600 block">Logged</span>
                      <span className="font-bold text-slate-800 text-sm">{record.attendanceSummary.totalLoggedSessions}</span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-sky-200/50">
                      <span className="text-[10px] uppercase font-bold text-slate-600 block">Present</span>
                      <span className="font-bold text-emerald-700 text-sm">{record.attendanceSummary.presentDays}</span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-sky-200/50">
                      <span className="text-[10px] uppercase font-bold text-slate-600 block">Late</span>
                      <span className="font-bold text-amber-700 text-sm">{record.attendanceSummary.lateDays}</span>
                    </div>
                    <div className="bg-white p-2 rounded-lg border border-sky-200/50">
                      <span className="text-[10px] uppercase font-bold text-slate-600 block">Leaves</span>
                      <span className="font-bold text-rose-700 text-sm">{record.attendanceSummary.leaveDays}</span>
                    </div>
                  </div>
                  <p className="text-[10px] text-slate-600 mt-2 italic">
                    Note: Salary is not deducted automatically based on attendance. Authorized coordinators may add manual adjustments if required.
                  </p>
                </div>
              )}

              {/* Manual Adjustments Table */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Manual Adjustments & Bonuses
                  </span>
                  {record.status === 'DRAFT' && (
                    <button
                      type="button"
                      onClick={() => onOpenAddAdjustment(record)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#006FFF] hover:underline"
                    >
                      <PlusCircle className="w-3.5 h-3.5" /> Add Adjustment
                    </button>
                  )}
                </div>
                {record.adjustments && record.adjustments.length > 0 ? (
                  <table className="w-full text-left text-xs divide-y divide-slate-100">
                    <thead className="bg-slate-100/60 text-slate-500 font-semibold">
                      <tr>
                        <th className="px-4 py-2">Category</th>
                        <th className="px-4 py-2">Remarks</th>
                        <th className="px-4 py-2 text-right">Amount</th>
                        {record.status === 'DRAFT' && <th className="px-4 py-2 text-right">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {record.adjustments.map((adj: any) => (
                        <tr key={adj.id}>
                          <td className="px-4 py-2 font-medium">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                adj.type === 'ADDITION'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {adj.category.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="px-4 py-2 text-slate-600 italic">{adj.remarks}</td>
                          <td
                            className={`px-4 py-2 text-right font-mono font-bold ${
                              adj.type === 'ADDITION' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {adj.type === 'ADDITION' ? '+' : '-'}
                            {formatCurrency(adj.amount)}
                          </td>
                          {record.status === 'DRAFT' && (
                            <td className="px-4 py-2 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteAdjustment(adj.id)}
                                disabled={actionLoading}
                                className="text-slate-400 hover:text-rose-600 transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="p-4 text-center text-slate-400 text-xs italic">
                    No manual adjustments or deductions added.
                  </div>
                )}
              </div>

              {/* Payment Records */}
              {record.payments && record.payments.length > 0 && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-bold text-slate-800 uppercase tracking-wider">
                    Payment Disbursements
                  </div>
                  <table className="w-full text-left text-xs divide-y divide-slate-100">
                    <thead className="bg-slate-100/60 text-slate-500 font-semibold">
                      <tr>
                        <th className="px-4 py-2">Receipt #</th>
                        <th className="px-4 py-2">Date</th>
                        <th className="px-4 py-2">Method</th>
                        <th className="px-4 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {record.payments.map((p: any) => (
                        <tr key={p.id}>
                          <td className="px-4 py-2 font-mono text-slate-600">{p.paymentNumber}</td>
                          <td className="px-4 py-2 text-slate-700">
                            {new Date(p.paymentDate).toLocaleDateString('en-IN')}
                          </td>
                          <td className="px-4 py-2 font-medium text-slate-800">{p.paymentMethod}</td>
                          <td className="px-4 py-2 text-right font-bold text-emerald-700 font-mono">
                            {formatCurrency(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Action Footer */}
        {record && (
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenPayslip(record.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors shadow-xs"
              >
                <Printer className="w-3.5 h-3.5" /> View / Print Payslip
              </button>

              {Number(record.amountPaid) === 0 && record.status !== 'CANCELLED' && (
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={actionLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors"
                >
                  <Ban className="w-3.5 h-3.5" /> Cancel Payroll
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              {record.status === 'DRAFT' && (
                <>
                  <button
                    type="button"
                    onClick={handleSubmitApproval}
                    disabled={actionLoading}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 transition-colors"
                  >
                    Submit for Approval
                  </button>
                  <button
                    type="button"
                    onClick={handleApprove}
                    disabled={actionLoading}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Approve Payroll
                  </button>
                </>
              )}

              {record.status === 'PENDING_APPROVAL' && (
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={actionLoading}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" /> Approve Payroll
                </button>
              )}

              {(record.status === 'APPROVED' || record.status === 'PARTIALLY_PAID') &&
                Number(record.remainingBalance) > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenRecordPayment(record)}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/30 transition-colors flex items-center gap-1.5"
                  >
                    <CreditCard className="w-3.5 h-3.5" /> Record Payment
                  </button>
                )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
