import React, { useState } from 'react';
import { apiFetch } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '@tuition/shared';
import { PayrollRecord } from '../../types';
import {
  X,
  CreditCard,
  Building,
  Calendar,
  AlertCircle,
  FileCheck,
  CheckCircle2,
} from 'lucide-react';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  record: PayrollRecord | null;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  record,
}) => {
  const toast = useToast();
  const [amount, setAmount] = useState(record ? String(record.remainingBalance) : '');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().slice(0, 10));
  const [paymentMethod, setPaymentMethod] = useState<'BANK_TRANSFER' | 'UPI' | 'CASH' | 'CHEQUE'>('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !record) return null;

  const remBal = Number(record.remainingBalance);
  const inputAmt = parseFloat(amount) || 0;
  const isOverpaying = inputAmt > remBal;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (inputAmt <= 0) {
      toast.error('Payment amount must be greater than zero.');
      return;
    }
    if (isOverpaying) {
      toast.error(
        `Payment exceeds remaining balance (${formatCurrency(remBal)}). Overpayments are not permitted.`
      );
      return;
    }

    try {
      setLoading(true);
      await apiFetch(`/payroll/records/${record.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: inputAmt,
          paymentDate,
          paymentMethod,
          referenceNumber: referenceNumber.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      toast.success('Salary payment recorded successfully.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Error recording payment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-800 text-base font-display">
                Record Salary Disbursement
              </h3>
              <p className="text-xs text-slate-500">
                Payslip: {record.payslipNumber} &bull; {record.staffProfile?.user.fullName}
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

        {/* Balance Status Card */}
        <div className="px-6 pt-5 pb-2">
          <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <span className="text-slate-600 font-semibold block text-[10px] uppercase">
                Net Salary
              </span>
              <span className="font-bold text-slate-800 font-mono text-sm">
                {formatCurrency(record.netPayable)}
              </span>
            </div>
            <div>
              <span className="text-slate-600 font-semibold block text-[10px] uppercase">
                Paid Amount
              </span>
              <span className="font-bold text-emerald-600 font-mono text-sm">
                {formatCurrency(record.amountPaid)}
              </span>
            </div>
            <div>
              <span className="text-slate-600 font-semibold block text-[10px] uppercase">
                Remaining
              </span>
              <span className="font-bold text-amber-600 font-mono text-sm">
                {formatCurrency(record.remainingBalance)}
              </span>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Payment Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-2.5 text-slate-400 font-bold">₹</span>
              <input
                type="number"
                min="1"
                max={remBal}
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className={`w-full pl-8 pr-4 py-2.5 rounded-xl border text-sm font-mono font-bold focus:outline-hidden focus:ring-2 ${
                  isOverpaying
                    ? 'border-rose-300 focus:ring-rose-500 bg-rose-50/30 text-rose-700'
                    : 'border-slate-300 focus:ring-[#006FFF] text-slate-900'
                }`}
              />
            </div>
            {isOverpaying && (
              <span className="text-xs text-rose-600 flex items-center gap-1 mt-1 font-semibold">
                <AlertCircle className="w-3.5 h-3.5" /> Amount exceeds remaining balance of {formatCurrency(remBal)}.
              </span>
            )}
            <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => setAmount(String(remBal))}
                className="text-xs px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
              >
                Pay Full Balance ({formatCurrency(remBal)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Payment Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Payment Method <span className="text-rose-500">*</span>
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-white font-medium"
              >
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/RTGS/IMPS)</option>
                <option value="UPI">UPI / QR Payment</option>
                <option value="CHEQUE">Cheque</option>
                <option value="CASH">Cash</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Transaction / Reference Number
            </label>
            <input
              type="text"
              placeholder="e.g. UTR / Transaction ID / Cheque # (Optional)"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Payment Notes
            </label>
            <textarea
              rows={2}
              placeholder="Optional notes or disbursement remarks..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
            />
          </div>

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
              disabled={loading || isOverpaying}
              className="px-5 py-2 rounded-xl text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/30 transition-all flex items-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Recording...
                </>
              ) : (
                'Confirm & Record Payment'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
