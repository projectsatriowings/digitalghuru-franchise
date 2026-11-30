import React, { useState, useEffect } from 'react';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '@tuition/shared';
import { PayslipData, PayrollRecord, TrainerSalaryAssignment } from '../types';
import { PayslipModal } from '../components/payroll/PayslipModal';
import {
  Wallet,
  Calendar,
  DollarSign,
  Printer,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  ShieldCheck,
  FileText,
} from 'lucide-react';

export const TrainerPayslips: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [trainerData, setTrainerData] = useState<{
    trainer: {
      id: string;
      employeeCode?: string;
      designation?: string;
      department?: string;
      joiningDate?: string;
      instituteName: string;
    };
    activeSalaryAssignment?: TrainerSalaryAssignment | null;
    payrollRecords: PayrollRecord[];
  } | null>(null);

  const [selectedPayslip, setSelectedPayslip] = useState<PayslipData | null>(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  const fetchMyPayslips = async () => {
    try {
      setLoading(true);
      const res = await apiFetch('/payroll/my-payslips');
      if (!res.ok) {
        throw new Error('Failed to load salary & payslips');
      }
      const json = await res.json();
      setTrainerData(json.data);
    } catch (err: any) {
      toast.show(err.message || 'Error fetching payslips', 'error');
      toast.error(err.message || 'Error fetching payslips');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyPayslips();
  }, []);

  const handleOpenPayslip = async (recordId: string) => {
    try {
      const res = await apiFetch(`/payroll/records/${recordId}/payslip`);
      if (!res.ok) throw new Error('Could not retrieve payslip details');
      const json = await res.json();
      setSelectedPayslip(json.data);
      setShowPayslipModal(true);
    } catch (err: any) {
      toast.show(err.message, 'error');
      toast.error(err.message);
    }
  };

  const activeAssignment = trainerData?.activeSalaryAssignment;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-[#006FFF]/10 text-[#006FFF]">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-slate-900 font-display tracking-tight">
              My Salary & Payslips
            </h1>
            <p className="text-xs text-slate-500 font-medium mt-0.5">
              Review your monthly remuneration structure, historical payment disbursements & payslips
            </p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="py-20 text-center text-slate-400">
          <div className="w-8 h-8 border-3 border-[#006FFF]/20 border-t-[#006FFF] rounded-full animate-spin mx-auto mb-2" />
          Loading salary profile...
        </div>
      ) : (
        <>
          {/* Active Salary Structure Card */}
          {activeAssignment ? (
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-2xl p-6 shadow-md border border-slate-800">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4 mb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Active Monthly Compensation Structure
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-2xl sm:text-3xl font-black font-display text-[#FEDC32]">
                      {formatCurrency(
                        Number(activeAssignment.basicSalary) +
                        Number(activeAssignment.allowances) -
                        Number(activeAssignment.fixedDeductions)
                      )}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">/ month (Net Regular Pay)</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#006FFF]/20 text-sky-300 border border-sky-400/30">
                    Payer: {activeAssignment.salaryPayer === 'DIGITALGHURU' ? 'Central DigitalGhuru' : 'Franchise Partner'}
                  </span>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    Active
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase block font-sans font-bold">
                    Basic Monthly
                  </span>
                  <span className="text-slate-100 font-semibold text-sm">
                    {formatCurrency(activeAssignment.basicSalary)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase block font-sans font-bold">
                    Monthly Allowances
                  </span>
                  <span className="text-slate-100 font-semibold text-sm">
                    +{formatCurrency(activeAssignment.allowances)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase block font-sans font-bold">
                    Fixed Deductions
                  </span>
                  <span className="text-rose-400 font-semibold text-sm">
                    -{formatCurrency(activeAssignment.fixedDeductions)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase block font-sans font-bold">
                    Effective Since
                  </span>
                  <span className="text-slate-300 font-sans font-medium text-xs">
                    {new Date(activeAssignment.effectiveFrom).toLocaleDateString('en-IN', {
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 rounded-2xl p-6 border border-amber-200 text-amber-900 text-xs">
              <div className="flex items-center gap-2 font-bold text-sm mb-1">
                <AlertCircle className="w-5 h-5 text-amber-600" /> Salary Structure Pending Configuration
              </div>
              <p className="text-amber-800">
                Your salary structure is currently being updated by the administration. You will see your breakdown once configured.
              </p>
            </div>
          )}

          {/* Monthly Payslips History Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#006FFF]" />
                <h2 className="font-bold text-slate-800 text-sm font-display">
                  Monthly Payslips & Disbursement History
                </h2>
              </div>
              <span className="text-xs text-slate-500">
                {trainerData?.payrollRecords?.length || 0} Records
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs divide-y divide-slate-200">
                <thead className="bg-slate-100/60 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="px-6 py-3.5">Salary Month</th>
                    <th className="px-4 py-3.5">Payslip Number</th>
                    <th className="px-4 py-3.5 text-right">Gross Salary</th>
                    <th className="px-4 py-3.5 text-right">Deductions</th>
                    <th className="px-4 py-3.5 text-right">Net Payable</th>
                    <th className="px-4 py-3.5 text-right">Amount Paid</th>
                    <th className="px-4 py-3.5 text-right">Balance</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trainerData?.payrollRecords?.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        No monthly payslips processed yet.
                      </td>
                    </tr>
                  ) : (
                    trainerData?.payrollRecords?.map((r) => {
                      const gross = Number(r.grossSalary) + Number(r.bonusAdditions);
                      const net = Number(r.netPayable);
                      const paid = Number(r.amountPaid);
                      const bal = Number(r.remainingBalance);

                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3.5 font-bold text-slate-900">
                            {monthNames[r.salaryMonth - 1]} {r.salaryYear}
                          </td>
                          <td className="px-4 py-3.5 font-mono text-slate-500">
                            {r.payslipNumber}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-slate-700">
                            {formatCurrency(gross)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-rose-600">
                            -{formatCurrency(r.totalDeductions)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900">
                            {formatCurrency(net)}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-600">
                            {formatCurrency(paid)}
                          </td>
                          <td
                            className={`px-4 py-3.5 text-right font-mono font-bold ${bal > 0 ? 'text-amber-600' : 'text-slate-400'
                              }`}
                          >
                            {formatCurrency(bal)}
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${r.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : r.paymentStatus === 'PARTIALLY_PAID'
                                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200'
                                }`}
                            >
                              {r.paymentStatus}
                            </span>
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <button
                              onClick={() => handleOpenPayslip(r.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#006FFF] bg-[#006FFF]/10 hover:bg-[#006FFF]/20 transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" /> View / Print
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Payslip Modal */}
      <PayslipModal
        isOpen={showPayslipModal}
        onClose={() => setShowPayslipModal(false)}
        payslip={selectedPayslip}
      />
    </div>
  );
};
