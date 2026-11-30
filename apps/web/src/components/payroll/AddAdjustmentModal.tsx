import React, { useState } from 'react';
import { apiFetch } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PayrollRecord, PayrollAdjustmentType, PayrollAdjustmentCategory } from '../../types';
import { X, PlusCircle, MinusCircle, AlertCircle, FileText } from 'lucide-react';

interface AddAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  record: PayrollRecord | null;
}

export const AddAdjustmentModal: React.FC<AddAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  record,
}) => {
  const toast = useToast();
  const [type, setType] = useState<PayrollAdjustmentType>('ADDITION');
  const [category, setCategory] = useState<PayrollAdjustmentCategory>('BONUS');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !record) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const amtNum = parseFloat(amount) || 0;
    if (amtNum <= 0) {
      toast.error('Adjustment amount must be greater than zero.');
      return;
    }
    if (!remarks.trim()) {
      toast.error('Remarks are strictly required for all manual payroll adjustments.');
      return;
    }

    try {
      setLoading(true);
      await apiFetch(`/payroll/records/${record.id}/adjustments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          category,
          amount: amtNum,
          remarks: remarks.trim(),
        }),
      });

      toast.success('Payroll adjustment recorded and salary recalculated.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Error recording adjustment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg ${type === 'ADDITION' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-rose-500/10 text-rose-600'}`}>
              {type === 'ADDITION' ? <PlusCircle className="w-5 h-5" /> : <MinusCircle className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base font-display">
                Add Salary Adjustment
              </h3>
              <p className="text-xs text-slate-500">
                {record.staffProfile?.user.fullName} &bull; {record.payslipNumber}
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Type Selector (Tabs) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Adjustment Type <span className="text-rose-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setType('ADDITION');
                  setCategory('BONUS');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  type === 'ADDITION'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5 text-emerald-600" /> Additional Earning
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('DEDUCTION');
                  setCategory('ATTENDANCE_ADJUSTMENT');
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                  type === 'DEDUCTION'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MinusCircle className="w-3.5 h-3.5 text-rose-600" /> Deduction
              </button>
            </div>
          </div>

          {/* Category Dropdown */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as PayrollAdjustmentCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-white font-medium"
            >
              {type === 'ADDITION' ? (
                <>
                  <option value="BONUS">Performance Bonus</option>
                  <option value="INCENTIVE">Enrollment / Batch Incentive</option>
                  <option value="OVERTIME">Overtime Hours / Extra Sessions</option>
                  <option value="OTHER">Other Additional Earning</option>
                </>
              ) : (
                <>
                  <option value="ATTENDANCE_ADJUSTMENT">Attendance-Related Adjustment</option>
                  <option value="UNPAID_LEAVE">Unpaid Leave Adjustment</option>
                  <option value="ADVANCE_RECOVERY">Salary Advance Recovery</option>
                  <option value="OTHER">Other Manual Deduction</option>
                </>
              )}
            </select>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              min="0.01"
              step="0.01"
              required
              placeholder="e.g. 1500"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
            />
          </div>

          {/* Remarks (Mandatory) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Reason / Remarks <span className="text-rose-500">* (Mandatory)</span>
            </label>
            <textarea
              rows={3}
              required
              placeholder="Specify the reason for this adjustment (e.g. Approved incentive for Sunday workshop, or 2 days unpaid absence agreed with coordinator)..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
            />
          </div>

          {/* Action buttons */}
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
              className={`px-5 py-2 rounded-xl text-sm font-bold text-white shadow-md transition-all flex items-center gap-2 ${
                type === 'ADDITION'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30'
                  : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/30'
              }`}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </>
              ) : (
                `Record ${type === 'ADDITION' ? 'Earning' : 'Deduction'}`
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
