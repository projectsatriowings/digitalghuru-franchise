import React, { useRef } from 'react';
import { PayslipData } from '../../types';
import { formatCurrency } from '@tuition/shared';
import BRANDING from '../../config/branding';
import {
  X,
  Printer,
  Download,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  User,
  ShieldCheck,
} from 'lucide-react';

interface PayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  payslip: PayslipData | null;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({ isOpen, onClose, payslip }) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !payslip) return null;

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthName = monthNames[payslip.salaryMonth - 1] || `Month ${payslip.salaryMonth}`;

  const handlePrint = () => {
    window.print();
  };

  const statusBadge = () => {
    if (payslip.paymentStatus === 'PAID') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/30">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> FULLY PAID
        </span>
      );
    }
    if (payslip.paymentStatus === 'PARTIALLY_PAID') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 border border-amber-500/30">
          <Clock className="w-3.5 h-3.5 text-amber-600" /> PARTIALLY PAID
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-700 border border-rose-500/30">
        <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> UNPAID
      </span>
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-[#006FFF]" />
            <h3 className="font-bold text-slate-800 text-base font-display">
              Trainer Payslip &bull; {payslip.payslipNumber}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4 text-slate-600" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Payslip Body */}
        <div ref={printRef} className="p-6 sm:p-8 overflow-y-auto print:p-0 print:overflow-visible">
          {/* Header */}
          <div className="border-b-2 border-slate-800 pb-5 mb-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1.5">
                <img
                  src={BRANDING.logo.navbar}
                  alt={BRANDING.companyName}
                  className="h-10 sm:h-12 w-auto object-contain shrink-0"
                  onError={(e) => {
                    const img = e.currentTarget as HTMLImageElement;
                    if (!img.src.includes('logo-final')) {
                      img.src = BRANDING.logo.full;
                    }
                  }}
                />
                <div>
                  <h1 className="text-xl font-black text-slate-900 tracking-tight font-display">
                    {payslip.companyName || 'DIGITALGHURU ACADEMY'}
                  </h1>
                  <p className="text-xs text-slate-500 font-medium">
                    {payslip.franchiseName} &bull; {payslip.branchName}
                  </p>
                </div>
              </div>
              <p className="text-xs text-slate-600 max-w-sm mt-1">
                {payslip.branchAddress || 'Multi-Franchise Education Network'}
              </p>
            </div>

            <div className="sm:text-right flex flex-col sm:items-end">
              <span className="text-xs font-bold tracking-wider uppercase text-slate-600">
                Official Salary Payslip
              </span>
              <span className="text-base font-black text-slate-900 font-display mt-0.5">
                {monthName} {payslip.salaryYear}
              </span>
              <span className="text-xs text-slate-500 font-mono mt-0.5">
                Ref: {payslip.payslipNumber}
              </span>
              <div className="mt-2">{statusBadge()}</div>
            </div>
          </div>

          {/* Employee & Pay Details Grid */}
          <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 mb-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
            <div>
              <span className="block text-slate-600 uppercase font-bold text-[10px] tracking-wider mb-0.5">
                Trainer Name
              </span>
              <span className="font-bold text-slate-900 text-sm">
                {payslip.trainerName}
              </span>
            </div>
            <div>
              <span className="block text-slate-600 uppercase font-bold text-[10px] tracking-wider mb-0.5">
                Employee Code
              </span>
              <span className="font-semibold text-slate-800 font-mono">
                {payslip.employeeCode}
              </span>
            </div>
            <div>
              <span className="block text-slate-600 uppercase font-bold text-[10px] tracking-wider mb-0.5">
                Designation / Dept
              </span>
              <span className="font-semibold text-slate-800">
                {payslip.designation} ({payslip.department})
              </span>
            </div>
            <div>
              <span className="block text-slate-600 uppercase font-bold text-[10px] tracking-wider mb-0.5">
                Campus Branch
              </span>
              <span className="font-semibold text-slate-800">
                {payslip.branchName || 'Main Campus'}
              </span>
            </div>
          </div>

          {/* Earnings & Deductions Breakdown Tables */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
            {/* Earnings Column */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-emerald-50/80 px-4 py-2.5 border-b border-emerald-100 flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900 uppercase tracking-wider">
                  Earnings
                </span>
                <span className="text-xs font-bold text-emerald-900">Amount (₹)</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                <div className="px-4 py-2.5 flex justify-between">
                  <span className="text-slate-600">Basic Monthly Salary</span>
                  <span className="font-semibold text-slate-900 font-mono">
                    {formatCurrency(payslip.basicSalary)}
                  </span>
                </div>
                {payslip.allowances > 0 && (
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-slate-600">Monthly Allowances</span>
                    <span className="font-semibold text-slate-900 font-mono">
                      {formatCurrency(payslip.allowances)}
                    </span>
                  </div>
                )}
                {payslip.adjustments?.filter((a) => a.type === 'ADDITION').map((adj) => (
                  <div key={adj.id} className="px-4 py-2.5 flex justify-between bg-emerald-50/30">
                    <span className="text-emerald-800 font-medium">
                      + {adj.category.replace('_', ' ')}: <span className="text-slate-500 italic">({adj.remarks})</span>
                    </span>
                    <span className="font-semibold text-emerald-700 font-mono">
                      +{formatCurrency(adj.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 flex justify-between font-bold text-xs">
                <span className="text-slate-800">Total Gross Salary</span>
                <span className="text-slate-900 font-mono text-sm">
                  {formatCurrency(payslip.grossSalary + payslip.bonusAdditions)}
                </span>
              </div>
            </div>

            {/* Deductions Column */}
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <div className="bg-rose-50/80 px-4 py-2.5 border-b border-rose-100 flex items-center justify-between">
                <span className="text-xs font-bold text-rose-900 uppercase tracking-wider">
                  Deductions
                </span>
                <span className="text-xs font-bold text-rose-900">Amount (₹)</span>
              </div>
              <div className="divide-y divide-slate-100 text-xs">
                {payslip.fixedDeductions > 0 ? (
                  <div className="px-4 py-2.5 flex justify-between">
                    <span className="text-slate-600">Fixed Deductions</span>
                    <span className="font-semibold text-rose-700 font-mono">
                      -{formatCurrency(payslip.fixedDeductions)}
                    </span>
                  </div>
                ) : (
                  <div className="px-4 py-2.5 flex justify-between text-slate-400">
                    <span>No Fixed Deductions</span>
                    <span>₹ 0</span>
                  </div>
                )}
                {payslip.adjustments?.filter((a) => a.type === 'DEDUCTION').map((adj) => (
                  <div key={adj.id} className="px-4 py-2.5 flex justify-between bg-rose-50/30">
                    <span className="text-rose-800 font-medium">
                      - {adj.category.replace('_', ' ')}: <span className="text-slate-500 italic">({adj.remarks})</span>
                    </span>
                    <span className="font-semibold text-rose-700 font-mono">
                      -{formatCurrency(adj.amount)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 flex justify-between font-bold text-xs">
                <span className="text-slate-800">Total Deductions</span>
                <span className="text-rose-700 font-mono text-sm">
                  -{formatCurrency(payslip.totalDeductions)}
                </span>
              </div>
            </div>
          </div>

          {/* Net Salary Highlight Box */}
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white rounded-xl p-5 mb-6 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase font-bold tracking-wider text-slate-400 block mb-0.5">
                Net Salary Payable
              </span>
              <div className="text-2xl sm:text-3xl font-black font-display tracking-tight text-[#FEDC32]">
                {formatCurrency(payslip.netSalary)}
              </div>
              <span className="text-[11px] text-slate-400 mt-1 block">
                Gross ({formatCurrency(payslip.grossSalary + payslip.bonusAdditions)}) &minus; Deductions ({formatCurrency(payslip.totalDeductions)})
              </span>
            </div>

            <div className="sm:text-right border-t sm:border-t-0 sm:border-l border-slate-700 pt-3 sm:pt-0 sm:pl-6 text-xs">
              <div className="flex justify-between sm:justify-end gap-3 mb-1">
                <span className="text-slate-400">Amount Paid:</span>
                <span className="font-bold text-emerald-400 font-mono">
                  {formatCurrency(payslip.paidAmount)}
                </span>
              </div>
              <div className="flex justify-between sm:justify-end gap-3">
                <span className="text-slate-400">Remaining Balance:</span>
                <span className={`font-bold font-mono ${payslip.remainingBalance > 0 ? 'text-amber-400' : 'text-slate-300'}`}>
                  {formatCurrency(payslip.remainingBalance)}
                </span>
              </div>
            </div>
          </div>

          {/* Payment History Record */}
          {payslip.payments && payslip.payments.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden mb-6">
              <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase tracking-wider">
                Recorded Payment Disbursements
              </div>
              <table className="w-full text-left text-xs divide-y divide-slate-100">
                <thead className="bg-slate-100/60 text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-2">Receipt #</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Method</th>
                    <th className="px-4 py-2">Reference</th>
                    <th className="px-4 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payslip.payments.map((p, i) => (
                    <tr key={i} className="hover:bg-slate-50/50">
                      <td className="px-4 py-2 font-mono text-slate-600">{p.paymentNumber}</td>
                      <td className="px-4 py-2 text-slate-700">
                        {new Date(p.paymentDate).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="px-4 py-2">
                        <span className="font-medium text-slate-800">{p.paymentMethod}</span>
                      </td>
                      <td className="px-4 py-2 font-mono text-slate-500">{p.referenceNumber || '—'}</td>
                      <td className="px-4 py-2 text-right font-bold text-emerald-700 font-mono">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer & Signature Stamps */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-6 text-xs text-slate-500">
            <div>
              <div className="flex items-center gap-1.5 font-bold text-slate-700 mb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600" /> System Verified Snapshot
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                This payslip is a tamper-evident record representing approved payroll calculations.
                Generated on {new Date(payslip.generatedDate).toLocaleDateString('en-IN')}.
                {payslip.approvedBy && ` Approved by: ${payslip.approvedBy}.`}
              </p>
            </div>
            <div className="text-right flex flex-col justify-end">
              <div className="h-10"></div>
              <div className="border-t border-slate-300 pt-1 font-semibold text-slate-800 text-[11px]">
                Authorized Signatory / Finance Office
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
