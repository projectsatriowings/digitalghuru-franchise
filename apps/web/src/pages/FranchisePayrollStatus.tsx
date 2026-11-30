import React, { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../services/api';
import { useToast } from '../context/ToastContext';
import {
  Wallet,
  Calendar,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertCircle,
  Building2,
  User,
  ShieldCheck,
  Info,
} from 'lucide-react';

interface FranchiseTrainerStatus {
  trainerId: string;
  trainerName: string;
  employeeCode: string;
  campusBranch: string;
  franchiseId?: string;
  salaryMonth: number;
  salaryYear: number;
  payrollGenerated: boolean;
  payrollStatus: string;
  approvalStatus: string;
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | string;
  lastPaymentDate: string | null;
}

export const FranchisePayrollStatus: React.FC = () => {
  const toast = useToast();
  const now = new Date();

  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPaymentFilter, setSelectedPaymentFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [trainersStatus, setTrainersStatus] = useState<FranchiseTrainerStatus[]>([]);

  const months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  const years = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedMonth) params.append('salaryMonth', String(selectedMonth));
      if (selectedYear) params.append('salaryYear', String(selectedYear));
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await apiFetch(`/payroll/franchise-status?${params.toString()}`);
      if (!res.ok) {
        throw new Error('Failed to load trainer payroll statuses.');
      }
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTrainersStatus(json.data);
      } else {
        setTrainersStatus([]);
      }
    } catch (err: any) {
      toast.error(err.message || 'Error fetching trainer payroll status.');
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, searchQuery, toast]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  // Filter by payment status in-memory
  const filteredList = trainersStatus.filter((t) => {
    if (selectedPaymentFilter === 'ALL') return true;
    return t.paymentStatus === selectedPaymentFilter;
  });

  // Aggregated status counts for badges
  const summaryCounts = {
    total: trainersStatus.length,
    generated: trainersStatus.filter((t) => t.payrollGenerated).length,
    approved: trainersStatus.filter((t) => t.approvalStatus === 'APPROVED').length,
    paid: trainersStatus.filter((t) => t.paymentStatus === 'PAID').length,
    unpaid: trainersStatus.filter((t) => t.paymentStatus === 'UNPAID').length,
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 py-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
              <Wallet className="w-6 h-6" />
            </span>
            <h1 className="text-2xl font-bold text-slate-900 font-display">
              Trainer Payroll Status
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Centrally funded and disbursed by DigitalGhuru Super Admin. Read-only monthly operational status for your franchise trainers.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => fetchStatus()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors shadow-xs"
            title="Refresh Status"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#006FFF]' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Central Operating Model Info Banner */}
      <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 flex items-start gap-3 text-xs leading-relaxed">
        <Info className="w-5 h-5 text-[#006FFF] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold block text-sm text-[#006FFF] mb-0.5">
            Centralized DigitalGhuru Operating Expense
          </span>
          All academic trainers are centrally provisioned, compensated, and managed by DigitalGhuru Headquarters.
          Franchisees maintain real-time operational visibility into payroll generation, approval, and payment settlement without managing payroll disbursement or sensitive financial accounts.
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
            Assigned Trainers
          </span>
          <span className="text-xl font-bold text-slate-900">{summaryCounts.total}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
            Payroll Generated
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xl font-bold text-slate-900">{summaryCounts.generated}</span>
            <span className="text-xs text-slate-600">of {summaryCounts.total}</span>
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
            Approved by HQ
          </span>
          <span className="text-xl font-bold text-emerald-600">{summaryCounts.approved}</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block mb-1">
            Payment Settled
          </span>
          <span className="text-xl font-bold text-emerald-700">{summaryCounts.paid}</span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Month Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <Calendar className="w-4 h-4 text-slate-600" />
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-hidden cursor-pointer"
            >
              {months.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Year Selector */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-hidden cursor-pointer"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Status Filter */}
          <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className="text-[11px] font-bold text-slate-600 uppercase">Payment:</span>
            <select
              value={selectedPaymentFilter}
              onChange={(e) => setSelectedPaymentFilter(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="PAID">Paid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="UNPAID">Unpaid</option>
            </select>
          </div>
        </div>

        {/* Search Input */}
        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search trainer or code..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/50 focus:outline-hidden focus:ring-2 focus:ring-[#006FFF]"
          />
        </div>
      </div>

      {/* Trainer Payroll Status Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="px-4 py-3.5">Trainer</th>
                <th className="px-4 py-3.5">Employee Code</th>
                <th className="px-4 py-3.5">Campus Branch</th>
                <th className="px-4 py-3.5">Salary Period</th>
                <th className="px-4 py-3.5">Payroll Generated</th>
                <th className="px-4 py-3.5">Approval Status</th>
                <th className="px-4 py-3.5">Payment Status</th>
                <th className="px-4 py-3.5">Last Payment Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-600">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto text-[#006FFF] mb-2" />
                    <span>Loading trainer payroll status...</span>
                  </td>
                </tr>
              ) : filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-600">
                    <AlertCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <span className="font-semibold block text-slate-700 text-sm">
                      No trainers found
                    </span>
                    <span className="text-xs text-slate-600">
                      No assigned trainers matched the selected period or search criteria.
                    </span>
                  </td>
                </tr>
              ) : (
                filteredList.map((t) => {
                  return (
                    <tr key={t.trainerId} className="hover:bg-slate-50/70 transition-colors">
                      {/* Trainer Name */}
                      <td className="px-4 py-3.5 font-bold text-slate-900">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 font-bold text-xs shrink-0">
                            {t.trainerName.charAt(0).toUpperCase()}
                          </div>
                          <span>{t.trainerName}</span>
                        </div>
                      </td>

                      {/* Employee Code */}
                      <td className="px-4 py-3.5 font-mono text-slate-600 font-medium">
                        {t.employeeCode || 'N/A'}
                      </td>

                      {/* Campus Branch */}
                      <td className="px-4 py-3.5 text-slate-700">
                        <div className="flex items-center gap-1.5">
                          <Building2 className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                          <span>{t.campusBranch}</span>
                        </div>
                      </td>

                      {/* Salary Period */}
                      <td className="px-4 py-3.5 text-slate-700 font-medium">
                        {months.find((m) => m.value === t.salaryMonth)?.label} {t.salaryYear}
                      </td>

                      {/* Payroll Generated */}
                      <td className="px-4 py-3.5">
                        {t.payrollGenerated ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Generated
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <Clock className="w-3 h-3 text-slate-600" />
                            Not Generated
                          </span>
                        )}
                      </td>

                      {/* Approval Status */}
                      <td className="px-4 py-3.5">
                        {t.approvalStatus === 'APPROVED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3 text-emerald-600" />
                            Approved
                          </span>
                        ) : t.approvalStatus === 'PENDING_APPROVAL' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 text-amber-600" />
                            Pending HQ Approval
                          </span>
                        ) : t.approvalStatus === 'CANCELLED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Cancelled
                          </span>
                        ) : t.payrollGenerated ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            Draft
                          </span>
                        ) : (
                          <span className="text-slate-600 italic">—</span>
                        )}
                      </td>

                      {/* Payment Status */}
                      <td className="px-4 py-3.5">
                        {t.paymentStatus === 'PAID' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-700" />
                            PAID
                          </span>
                        ) : t.paymentStatus === 'PARTIALLY_PAID' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                            PARTIALLY PAID
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            UNPAID
                          </span>
                        )}
                      </td>

                      {/* Last Payment Date */}
                      <td className="px-4 py-3.5 text-slate-700 font-mono">
                        {t.lastPaymentDate || '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default FranchisePayrollStatus;
