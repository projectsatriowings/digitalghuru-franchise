import React, { useState, useEffect } from 'react';
import { apiFetch } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { useAuth } from '../../context/AuthContext';
import { formatCurrency } from '@tuition/shared';
import {
  X,
  DollarSign,
  Calculator,
  Calendar,
  Building2,
  User,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';

interface SalaryConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  staffList: Array<{
    id: string;
    employeeCode?: string | null;
    designation?: string | null;
    user: { fullName: string; email?: string | null };
    institute?: { id: string; name: string };
  }>;
  preSelectedStaffId?: string;
  initialData?: {
    salaryPayer?: 'DIGITALGHURU' | 'FRANCHISE';
    basicSalary?: number | string;
    allowances?: number | string;
    fixedDeductions?: number | string;
    effectiveFrom?: string;
    effectiveUntil?: string | null;
    remarks?: string | null;
  };
}

export const SalaryConfigModal: React.FC<SalaryConfigModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  staffList,
  preSelectedStaffId,
  initialData,
}) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const toast = useToast();

  const [staffProfileId, setStaffProfileId] = useState(preSelectedStaffId || '');
  const [salaryPayer, setSalaryPayer] = useState<'DIGITALGHURU' | 'FRANCHISE'>(
    initialData?.salaryPayer || (isSuperAdmin ? 'DIGITALGHURU' : 'FRANCHISE')
  );
  const [basicSalary, setBasicSalary] = useState(
    initialData?.basicSalary ? String(initialData.basicSalary) : ''
  );
  const [allowances, setAllowances] = useState(
    initialData?.allowances ? String(initialData.allowances) : '0'
  );
  const [fixedDeductions, setFixedDeductions] = useState(
    initialData?.fixedDeductions ? String(initialData.fixedDeductions) : '0'
  );

  // Default effectiveFrom to first of current month
  const today = new Date();
  const defaultEffectiveFrom = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
  const [effectiveFrom, setEffectiveFrom] = useState(
    initialData?.effectiveFrom ? initialData.effectiveFrom.slice(0, 10) : defaultEffectiveFrom
  );
  const [effectiveUntil, setEffectiveUntil] = useState(
    initialData?.effectiveUntil ? initialData.effectiveUntil.slice(0, 10) : ''
  );
  const [remarks, setRemarks] = useState(initialData?.remarks || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (preSelectedStaffId) {
      setStaffProfileId(preSelectedStaffId);
    }
  }, [preSelectedStaffId]);

  useEffect(() => {
    if (initialData) {
      if (initialData.salaryPayer) setSalaryPayer(initialData.salaryPayer);
      if (initialData.basicSalary !== undefined) setBasicSalary(String(initialData.basicSalary));
      if (initialData.allowances !== undefined) setAllowances(String(initialData.allowances));
      if (initialData.fixedDeductions !== undefined) setFixedDeductions(String(initialData.fixedDeductions));
      if (initialData.effectiveFrom) setEffectiveFrom(initialData.effectiveFrom.slice(0, 10));
      if (initialData.effectiveUntil) setEffectiveUntil(initialData.effectiveUntil.slice(0, 10));
      if (initialData.remarks) setRemarks(initialData.remarks);
    }
  }, [initialData]);

  if (!isOpen) return null;

  // Live Calculations
  const basicNum = parseFloat(basicSalary) || 0;
  const allowancesNum = parseFloat(allowances) || 0;
  const deductionsNum = parseFloat(fixedDeductions) || 0;

  const grossSalary = basicNum + allowancesNum;
  const netPayable = Math.max(grossSalary - deductionsNum, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!staffProfileId) {
      toast.error('Please select a trainer.');
      return;
    }
    if (basicNum < 0) {
      toast.error('Basic salary cannot be negative.');
      return;
    }
    if (!effectiveFrom) {
      toast.error('Effective from date is required.');
      return;
    }

    try {
      setLoading(true);
      await apiFetch('/payroll/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          staffProfileId,
          salaryPayer,
          basicSalary: basicNum,
          allowances: allowancesNum,
          fixedDeductions: deductionsNum,
          effectiveFrom,
          effectiveUntil: effectiveUntil || null,
          remarks: remarks.trim() || undefined,
        }),
      });

      toast.success('Trainer salary configuration saved successfully.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Error configuring salary.');
    } finally {
      setLoading(false);
    }
  };

  const selectedTrainer = staffList.find((s) => s.id === staffProfileId);

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-xl w-full border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-[#006FFF]/10 text-[#006FFF]">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base font-display">
                Configure Trainer Salary
              </h3>
              <p className="text-xs text-slate-500">
                Set monthly basic pay, recurring allowances, and deductions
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Trainer Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Trainer / Staff Member <span className="text-rose-500">*</span>
            </label>
            {preSelectedStaffId && selectedTrainer ? (
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900 text-sm block">
                    {selectedTrainer.user.fullName}
                  </span>
                  <span className="text-xs text-slate-500">
                    Code: {selectedTrainer.employeeCode || 'N/A'} &bull; {selectedTrainer.designation || 'Trainer'}
                  </span>
                </div>
                {selectedTrainer.institute && (
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-md bg-slate-200 text-slate-700">
                    {selectedTrainer.institute.name}
                  </span>
                )}
              </div>
            ) : (
              <select
                value={staffProfileId}
                onChange={(e) => setStaffProfileId(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-white"
              >
                <option value="">Select Trainer...</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.user.fullName} ({s.employeeCode || 'No Code'}) &bull; {s.institute?.name || 'Main Campus'}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Salary Payer & Salary Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Salary Payer <span className="text-rose-500">*</span>
              </label>
              {isSuperAdmin ? (
                <select
                  value={salaryPayer}
                  onChange={(e) => setSalaryPayer(e.target.value as 'DIGITALGHURU' | 'FRANCHISE')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-white font-medium"
                >
                  <option value="DIGITALGHURU">DigitalGhuru Central</option>
                  <option value="FRANCHISE">Franchise Partner</option>
                </select>
              ) : (
                <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700 font-semibold flex items-center justify-between">
                  <span>Franchise Partner</span>
                  <span className="text-[10px] uppercase font-bold text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded">
                    Assigned
                  </span>
                </div>
              )}
              <span className="text-[11px] text-slate-600 block mt-1">
                {salaryPayer === 'DIGITALGHURU'
                  ? 'Centrally funded by DigitalGhuru HQ.'
                  : 'Funded locally by Franchise partner.'}
              </span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Salary Type
              </label>
              <div className="px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-700 font-semibold">
                Fixed Monthly Salary
              </div>
            </div>
          </div>

          {/* Salary Breakdown Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Basic Monthly (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                placeholder="e.g. 25000"
                value={basicSalary}
                onChange={(e) => setBasicSalary(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Allowances (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 3000"
                value={allowances}
                onChange={(e) => setAllowances(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Fixed Deduct. (₹)
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 1000"
                value={fixedDeductions}
                onChange={(e) => setFixedDeductions(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>
          </div>

          {/* Live Preview Card */}
          <div className="bg-slate-900 text-white rounded-xl p-4 flex items-center justify-between shadow-xs">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-0.5">
                Monthly Net Payable Preview
              </span>
              <div className="text-xl font-black font-display text-[#FEDC32]">
                {formatCurrency(netPayable)}
              </div>
            </div>
            <div className="text-right text-xs text-slate-300 font-mono space-y-0.5">
              <div>Gross: {formatCurrency(grossSalary)}</div>
              <div className="text-rose-400">Deductions: -{formatCurrency(deductionsNum)}</div>
            </div>
          </div>

          {/* Effective Dates */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Effective From Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Effective Until Date <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="date"
                value={effectiveUntil}
                onChange={(e) => setEffectiveUntil(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>
          </div>

          {/* Remarks */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Remarks / Revision Notes
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Annual appraisal revision, probation confirmation, or special trainer allowance"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
            />
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-[#006FFF] hover:bg-[#005cd4] shadow-md shadow-[#006FFF]/30 transition-all flex items-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Salary Configuration'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
