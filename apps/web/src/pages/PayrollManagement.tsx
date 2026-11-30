import React, { useState, useEffect, useMemo } from 'react';
import { apiFetch } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '@tuition/shared';
import {
  PayrollRecord,
  TrainerSalaryAssignment,
  PayrollDashboardSummary,
  PayslipData,
  SalaryPayer,
  PayrollStatus,
  PayrollPaymentStatus,
} from '../types';
import { PayslipModal } from '../components/payroll/PayslipModal';
import { SalaryConfigModal } from '../components/payroll/SalaryConfigModal';
import { RecordPaymentModal } from '../components/payroll/RecordPaymentModal';
import { AddAdjustmentModal } from '../components/payroll/AddAdjustmentModal';
import { PayrollDetailsModal } from '../components/payroll/PayrollDetailsModal';
import { GeneratePayrollModal } from '../components/payroll/GeneratePayrollModal';
import {
  Wallet,
  DollarSign,
  TrendingUp,
  CreditCard,
  Users,
  Calendar,
  Building2,
  Search,
  Filter,
  Plus,
  Play,
  Download,
  Printer,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  PlusCircle,
  MoreVertical,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  FileText,
  UserCheck,
  Ban,
  RefreshCw,
} from 'lucide-react';

export const PayrollManagement: React.FC = () => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isFranchiseOwner = user?.role === 'FRANCHISE_OWNER';
  const toast = useToast();

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number>(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState<number>(now.getFullYear());
  const [selectedFranchiseId, setSelectedFranchiseId] = useState<string>('ALL');
  const [selectedSalaryPayer, setSelectedSalaryPayer] = useState<string>('ALL');
  const [selectedPaymentStatus, setSelectedPaymentStatus] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'register' | 'assignments'>('register');

  // Data states
  const [summary, setSummary] = useState<PayrollDashboardSummary | null>(null);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [salaryAssignments, setSalaryAssignments] = useState<TrainerSalaryAssignment[]>([]);
  const [franchises, setFranchises] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [trainers, setTrainers] = useState<any[]>([]);

  // Pagination & Loading
  const [loading, setLoading] = useState(true);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modals state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [selectedStaffForConfig, setSelectedStaffForConfig] = useState<string | undefined>(undefined);
  const [selectedPayrollForDetails, setSelectedPayrollForDetails] = useState<string | null>(null);
  const [selectedPayrollForAdjustment, setSelectedPayrollForAdjustment] = useState<PayrollRecord | null>(null);
  const [selectedPayrollForPayment, setSelectedPayrollForPayment] = useState<PayrollRecord | null>(null);
  const [payslipData, setPayslipData] = useState<PayslipData | null>(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);

  // Month names
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];

  // Load franchises (for Super Admin selector)
  useEffect(() => {
    if (isSuperAdmin) {
      apiFetch('/franchises')
        .then((r) => r.json())
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            setFranchises(res.data.map((f: any) => ({ id: f.id, name: f.name, code: f.code })));
          }
        })
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  // Load trainers for salary assignment modal
  const loadTrainers = async () => {
    try {
      const res = await apiFetch('/staff');
      if (res.ok) {
        const data = await res.json();
        setTrainers(data.data || []);
      }
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    loadTrainers();
  }, []);

  // Fetch Dashboard Summary
  const fetchSummary = async () => {
    try {
      setSummaryLoading(true);
      const params = new URLSearchParams();
      if (selectedMonth) params.append('salaryMonth', String(selectedMonth));
      if (selectedYear) params.append('salaryYear', String(selectedYear));
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') params.append('franchiseId', selectedFranchiseId);
      if (selectedSalaryPayer !== 'ALL') params.append('salaryPayer', selectedSalaryPayer);

      const res = await apiFetch(`/payroll/dashboard-summary?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSummary(json.data);
      }
    } catch (err: any) {
      console.error('Error fetching payroll summary:', err);
    } finally {
      setSummaryLoading(false);
    }
  };

  // Fetch Payroll Records
  const fetchPayrollRecords = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('salaryMonth', String(selectedMonth));
      params.append('salaryYear', String(selectedYear));
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') params.append('franchiseId', selectedFranchiseId);
      if (selectedSalaryPayer !== 'ALL') params.append('salaryPayer', selectedSalaryPayer);
      if (selectedPaymentStatus !== 'ALL') params.append('paymentStatus', selectedPaymentStatus);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      params.append('page', String(currentPage));
      params.append('limit', '15');

      const res = await apiFetch(`/payroll/records?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPayrollRecords(json.records || []);
        setTotalPages(json.totalPages || 1);
        setTotalCount(json.total || 0);
      }
    } catch (err: any) {
      toast.show('Failed to load payroll records', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Fetch Salary Assignments
  const fetchSalaryAssignments = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') params.append('franchiseId', selectedFranchiseId);
      if (selectedSalaryPayer !== 'ALL') params.append('salaryPayer', selectedSalaryPayer);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await apiFetch(`/payroll/assignments?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setSalaryAssignments(json.data || []);
      }
    } catch (err: any) {
      toast.show('Failed to load salary configurations', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Trigger data fetches on filter changes
  useEffect(() => {
    fetchSummary();
    if (activeTab === 'register') {
      fetchPayrollRecords();
    } else {
      fetchSalaryAssignments();
    }
  }, [
    selectedMonth,
    selectedYear,
    selectedFranchiseId,
    selectedSalaryPayer,
    selectedPaymentStatus,
    activeTab,
    currentPage,
  ]);

  // Search debounce
  useEffect(() => {
    const handler = setTimeout(() => {
      if (activeTab === 'register') {
        fetchPayrollRecords();
      } else {
        fetchSalaryAssignments();
      }
    }, 350);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // View Payslip Handler
  const handleOpenPayslip = async (recordId: string) => {
    try {
      const res = await apiFetch(`/payroll/records/${recordId}/payslip`);
      if (!res.ok) throw new Error('Could not retrieve payslip');
      const json = await res.json();
      setPayslipData(json.data);
      setShowPayslipModal(true);
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  // Export CSV Handler
  const handleExportCsv = async () => {
    try {
      const params = new URLSearchParams();
      if (selectedMonth) params.append('salaryMonth', String(selectedMonth));
      if (selectedYear) params.append('salaryYear', String(selectedYear));
      if (isSuperAdmin && selectedFranchiseId !== 'ALL') params.append('franchiseId', selectedFranchiseId);
      if (selectedSalaryPayer !== 'ALL') params.append('salaryPayer', selectedSalaryPayer);

      const res = await apiFetch(`/payroll/export/csv?${params.toString()}`);
      if (!res.ok) throw new Error('CSV Export failed');

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Payroll_Register_${selectedYear}_${String(selectedMonth).padStart(2, '0')}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      toast.show('Payroll Register CSV exported.', 'success');
    } catch (err: any) {
      toast.show(err.message || 'Export error', 'error');
    }
  };

  // Inline Approve Quick Action
  const handleQuickApprove = async (recordId: string) => {
    try {
      const res = await apiFetch(`/payroll/records/${recordId}/approve`, { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Approval failed');
      }
      toast.show('Payroll record approved and calculations locked.', 'success');
      fetchPayrollRecords();
      fetchSummary();
    } catch (err: any) {
      toast.show(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Top Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#006FFF]/10 text-[#006FFF]">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-slate-900 font-display tracking-tight">
                Trainer Payroll Management
              </h1>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                Centralized salary configuration, monthly payroll processing, approvals & disbursements
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setSelectedStaffForConfig(undefined);
              setShowConfigModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs transition-colors"
          >
            <Plus className="w-4 h-4 text-[#006FFF]" /> Configure Salary
          </button>

          <button
            onClick={() => setShowGenerateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#006FFF] hover:bg-[#005cd4] shadow-md shadow-[#006FFF]/30 transition-all"
          >
            <Play className="w-4 h-4" /> Generate Monthly Payroll
          </button>

          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 shadow-xs transition-colors"
            title="Export Monthly Register to CSV"
          >
            <Download className="w-4 h-4 text-slate-600" /> Export CSV
          </button>
        </div>
      </div>

      {/* Primary Month, Year & Multi-Tenant Filters */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
          {/* Month */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Salary Month
            </label>
            <select
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/50"
            >
              {monthNames.map((name, i) => (
                <option key={i + 1} value={i + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Salary Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/50"
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          {/* Franchise Selector (Super Admin Only) */}
          {isSuperAdmin && (
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                Franchise Center
              </label>
              <select
                value={selectedFranchiseId}
                onChange={(e) => {
                  setSelectedFranchiseId(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/50"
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

          {/* Salary Payer */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Salary Payer
            </label>
            <select
              value={selectedSalaryPayer}
              onChange={(e) => {
                setSelectedSalaryPayer(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/50"
            >
              <option value="ALL">All Payers</option>
              <option value="DIGITALGHURU">DigitalGhuru Central HQ</option>
              <option value="FRANCHISE">Franchise Partner</option>
            </select>
          </div>

          {/* Payment Status Filter */}
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
              Payment Status
            </label>
            <select
              value={selectedPaymentStatus}
              onChange={(e) => {
                setSelectedPaymentStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/50"
            >
              <option value="ALL">All Statuses</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIALLY_PAID">Partially Paid</option>
              <option value="PAID">Fully Paid</option>
            </select>
          </div>
        </div>

        {/* Search Input Bar */}
        <div className="relative pt-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
          <input
            type="text"
            placeholder="Search by trainer name, employee code, payslip number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#006FFF] bg-slate-50/30"
          />
        </div>
      </div>

      {/* Summary KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Gross */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold uppercase tracking-wider">
            <span>Gross Salary</span>
            <DollarSign className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-2 text-xl font-black text-slate-900 font-display">
            {formatCurrency(summary?.totalGrossSalary || 0)}
          </div>
          <span className="text-[10px] text-slate-600 mt-0.5 block">Basic + Allowances</span>
        </div>

        {/* Total Deductions */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold uppercase tracking-wider">
            <span>Deductions</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-xl font-black text-rose-600 font-display">
            {formatCurrency(summary?.totalDeductions || 0)}
          </div>
          <span className="text-[10px] text-slate-600 mt-0.5 block">Fixed + Adjustments</span>
        </div>

        {/* Total Net Payable */}
        <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold uppercase tracking-wider">
            <span>Net Payable</span>
            <TrendingUp className="w-4 h-4 text-[#FEDC32]" />
          </div>
          <div className="mt-2 text-xl font-black text-[#FEDC32] font-display">
            {formatCurrency(summary?.totalNetPayable || 0)}
          </div>
          <span className="text-[10px] text-slate-400 mt-0.5 block">Approved Net Obligation</span>
        </div>

        {/* Total Paid */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold uppercase tracking-wider">
            <span>Total Paid</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-xl font-black text-emerald-600 font-display">
            {formatCurrency(summary?.totalPaid || 0)}
          </div>
          <span className="text-[10px] text-slate-600 mt-0.5 block">Disbursed to date</span>
        </div>

        {/* Pending Balance */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold uppercase tracking-wider">
            <span>Pending Balance</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-xl font-black text-amber-600 font-display">
            {formatCurrency(summary?.pendingPayment || 0)}
          </div>
          <span className="text-[10px] text-slate-600 mt-0.5 block">Outstanding to pay</span>
        </div>

        {/* Trainer Count */}
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between text-slate-600 text-xs font-bold uppercase tracking-wider">
            <span>Trainers</span>
            <Users className="w-4 h-4 text-[#006FFF]" />
          </div>
          <div className="mt-2 text-xl font-black text-slate-900 font-display">
            {summary?.trainerCount || 0}
          </div>
          <span className="text-[10px] text-slate-600 mt-0.5 block">
            {summary?.recordCount || 0} payroll entries
          </span>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-1">
        <button
          onClick={() => {
            setActiveTab('register');
            setCurrentPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${
            activeTab === 'register'
              ? 'bg-[#006FFF] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <FileText className="w-4 h-4" />
          Monthly Payroll Register ({monthNames[selectedMonth - 1]} {selectedYear})
        </button>

        <button
          onClick={() => {
            setActiveTab('assignments');
            setCurrentPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center gap-2 ${
            activeTab === 'assignments'
              ? 'bg-[#006FFF] text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          Trainer Salary Configurations & History
        </button>
      </div>

      {/* TAB 1: PAYROLL REGISTER TABLE */}
      {activeTab === 'register' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3.5">Payslip / Trainer</th>
                  <th className="px-4 py-3.5">Franchise & Branch</th>
                  <th className="px-4 py-3.5">Payer</th>
                  <th className="px-4 py-3.5 text-right">Basic</th>
                  <th className="px-4 py-3.5 text-right">Gross</th>
                  <th className="px-4 py-3.5 text-right">Deductions</th>
                  <th className="px-4 py-3.5 text-right">Net Payable</th>
                  <th className="px-4 py-3.5 text-right">Paid</th>
                  <th className="px-4 py-3.5 text-right">Balance</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-center">Payment</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-[#006FFF]/20 border-t-[#006FFF] rounded-full animate-spin mx-auto mb-2" />
                      Loading monthly payroll entries...
                    </td>
                  </tr>
                ) : payrollRecords.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-12 text-center text-slate-400">
                      <FileText className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                      No payroll records generated for {monthNames[selectedMonth - 1]} {selectedYear}.
                      <div className="mt-2">
                        <button
                          onClick={() => setShowGenerateModal(true)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#006FFF] hover:bg-[#005cd4]"
                        >
                          Generate Payroll for {monthNames[selectedMonth - 1]}
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  payrollRecords.map((r) => {
                    const gross = Number(r.grossSalary) + Number(r.bonusAdditions);
                    const net = Number(r.netPayable);
                    const paid = Number(r.amountPaid);
                    const bal = Number(r.remainingBalance);

                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                        {/* Trainer & Payslip Number */}
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-900 block text-xs">
                            {r.staffProfile?.user.fullName}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {r.payslipNumber} &bull; {r.staffProfile?.employeeCode || 'No Code'}
                          </span>
                        </td>

                        {/* Franchise & Campus Branch */}
                        <td className="px-4 py-3">
                          <span className="text-slate-800 font-medium block">
                            {r.franchise?.name || 'Central DigitalGhuru'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {r.institute?.name}
                          </span>
                        </td>

                        {/* Salary Payer */}
                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              r.salaryPayer === 'DIGITALGHURU'
                                ? 'bg-[#006FFF]/10 text-[#006FFF]'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {r.salaryPayer === 'DIGITALGHURU' ? 'Central' : 'Franchise'}
                          </span>
                        </td>

                        {/* Basic */}
                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          {formatCurrency(r.basicSalary)}
                        </td>

                        {/* Gross Salary */}
                        <td className="px-4 py-3 text-right font-mono font-medium text-slate-900">
                          {formatCurrency(gross)}
                        </td>

                        {/* Deductions */}
                        <td className="px-4 py-3 text-right font-mono text-rose-600">
                          -{formatCurrency(r.totalDeductions)}
                        </td>

                        {/* Net Payable */}
                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(net)}
                        </td>

                        {/* Amount Paid */}
                        <td className="px-4 py-3 text-right font-mono font-semibold text-emerald-600">
                          {formatCurrency(paid)}
                        </td>

                        {/* Remaining Balance */}
                        <td
                          className={`px-4 py-3 text-right font-mono font-bold ${
                            bal > 0 ? 'text-amber-600' : 'text-slate-400'
                          }`}
                        >
                          {formatCurrency(bal)}
                        </td>

                        {/* Workflow Status */}
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              r.status === 'APPROVED' || r.status === 'PAID'
                                ? 'bg-emerald-100 text-emerald-800'
                                : r.status === 'PENDING_APPROVAL'
                                ? 'bg-amber-100 text-amber-800'
                                : r.status === 'CANCELLED'
                                ? 'bg-slate-200 text-slate-600'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {r.status}
                          </span>
                        </td>

                        {/* Payment Status */}
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              r.paymentStatus === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : r.paymentStatus === 'PARTIALLY_PAID'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {r.paymentStatus}
                          </span>
                        </td>

                        {/* Row Action Buttons */}
                        <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                          {/* View details */}
                          <button
                            onClick={() => setSelectedPayrollForDetails(r.id)}
                            className="p-1 rounded text-slate-500 hover:text-[#006FFF] hover:bg-slate-100"
                            title="View Calculation Breakdown & Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          {/* Add manual adjustment if draft */}
                          {r.status === 'DRAFT' && (
                            <button
                              onClick={() => setSelectedPayrollForAdjustment(r)}
                              className="p-1 rounded text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                              title="Add Bonus or Deduction"
                            >
                              <PlusCircle className="w-4 h-4" />
                            </button>
                          )}

                          {/* Quick approve if draft or pending */}
                          {(r.status === 'DRAFT' || r.status === 'PENDING_APPROVAL') && (
                            <button
                              onClick={() => handleQuickApprove(r.id)}
                              className="p-1 rounded text-slate-500 hover:text-emerald-700 hover:bg-emerald-50"
                              title="Approve Payroll"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}

                          {/* Record payment if approved and balance remains */}
                          {(r.status === 'APPROVED' || r.status === 'PARTIALLY_PAID') && bal > 0 && (
                            <button
                              onClick={() => setSelectedPayrollForPayment(r)}
                              className="p-1 rounded text-slate-500 hover:text-emerald-600 hover:bg-emerald-50"
                              title="Record Salary Payment"
                            >
                              <CreditCard className="w-4 h-4" />
                            </button>
                          )}

                          {/* View / Print payslip */}
                          <button
                            onClick={() => handleOpenPayslip(r.id)}
                            className="p-1 rounded text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                            title="View / Print Official Payslip"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Footer with Pagination */}
          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span>
              Showing {payrollRecords.length} of {totalCount} records
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
                className="p-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-700">
                Page {currentPage} of {totalPages}
              </span>
              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
                className="p-1.5 rounded-lg border border-slate-300 text-slate-600 hover:bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALARY ASSIGNMENTS TABLE */}
      {activeTab === 'assignments' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs divide-y divide-slate-200">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="px-4 py-3.5">Trainer Name & Code</th>
                  <th className="px-4 py-3.5">Franchise & Campus</th>
                  <th className="px-4 py-3.5">Payer</th>
                  <th className="px-4 py-3.5 text-right">Basic Monthly</th>
                  <th className="px-4 py-3.5 text-right">Allowances</th>
                  <th className="px-4 py-3.5 text-right">Fixed Deductions</th>
                  <th className="px-4 py-3.5 text-right">Net Monthly</th>
                  <th className="px-4 py-3.5">Effective Range</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      <div className="w-6 h-6 border-2 border-[#006FFF]/20 border-t-[#006FFF] rounded-full animate-spin mx-auto mb-2" />
                      Loading salary configurations...
                    </td>
                  </tr>
                ) : salaryAssignments.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      No salary assignments configured yet.
                      <div className="mt-2">
                        <button
                          onClick={() => setShowConfigModal(true)}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-bold text-white bg-[#006FFF] hover:bg-[#005cd4]"
                        >
                          Configure Trainer Salary
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  salaryAssignments.map((a) => {
                    const basic = Number(a.basicSalary);
                    const allow = Number(a.allowances);
                    const deduct = Number(a.fixedDeductions);
                    const net = basic + allow - deduct;

                    return (
                      <tr key={a.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3">
                          <span className="font-bold text-slate-900 block text-xs">
                            {a.staffProfile?.user.fullName}
                          </span>
                          <span className="text-[11px] text-slate-500 font-mono">
                            {a.employeeCode || a.staffProfile?.employeeCode || 'No Code'} &bull; {a.staffProfile?.designation || 'Trainer'}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <span className="text-slate-800 font-medium block">
                            {a.franchise?.name || 'Central Head Office'}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {a.institute?.name}
                          </span>
                        </td>

                        <td className="px-4 py-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              a.salaryPayer === 'DIGITALGHURU'
                                ? 'bg-[#006FFF]/10 text-[#006FFF]'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {a.salaryPayer === 'DIGITALGHURU' ? 'Central HQ' : 'Franchise Partner'}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          {formatCurrency(basic)}
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-slate-700">
                          +{formatCurrency(allow)}
                        </td>

                        <td className="px-4 py-3 text-right font-mono text-rose-600">
                          -{formatCurrency(deduct)}
                        </td>

                        <td className="px-4 py-3 text-right font-mono font-bold text-slate-900">
                          {formatCurrency(net)}
                        </td>

                        <td className="px-4 py-3 text-slate-600 text-[11px]">
                          <div>From: {new Date(a.effectiveFrom).toLocaleDateString('en-IN')}</div>
                          {a.effectiveUntil && (
                            <div className="text-slate-400">
                              Until: {new Date(a.effectiveUntil).toLocaleDateString('en-IN')}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              a.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {a.isActive ? 'Active' : 'Archived'}
                          </span>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => {
                              setSelectedStaffForConfig(a.staffProfileId);
                              setShowConfigModal(true);
                            }}
                            className="text-xs font-bold text-[#006FFF] hover:underline"
                          >
                            Update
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
      )}

      {/* ALL MODALS */}
      <GeneratePayrollModal
        isOpen={showGenerateModal}
        onClose={() => setShowGenerateModal(false)}
        onSuccess={() => {
          fetchPayrollRecords();
          fetchSummary();
        }}
        franchises={franchises}
      />

      <SalaryConfigModal
        isOpen={showConfigModal}
        onClose={() => {
          setShowConfigModal(false);
          setSelectedStaffForConfig(undefined);
        }}
        onSuccess={() => {
          fetchSalaryAssignments();
          fetchSummary();
        }}
        staffList={trainers}
        preSelectedStaffId={selectedStaffForConfig}
      />

      <PayrollDetailsModal
        isOpen={!!selectedPayrollForDetails}
        onClose={() => setSelectedPayrollForDetails(null)}
        recordId={selectedPayrollForDetails}
        onOpenAddAdjustment={(r) => {
          setSelectedPayrollForDetails(null);
          setSelectedPayrollForAdjustment(r);
        }}
        onOpenRecordPayment={(r) => {
          setSelectedPayrollForDetails(null);
          setSelectedPayrollForPayment(r);
        }}
        onOpenPayslip={(id) => {
          setSelectedPayrollForDetails(null);
          handleOpenPayslip(id);
        }}
        onRefreshList={() => {
          fetchPayrollRecords();
          fetchSummary();
        }}
      />

      <AddAdjustmentModal
        isOpen={!!selectedPayrollForAdjustment}
        onClose={() => setSelectedPayrollForAdjustment(null)}
        onSuccess={() => {
          fetchPayrollRecords();
          fetchSummary();
        }}
        record={selectedPayrollForAdjustment}
      />

      <RecordPaymentModal
        isOpen={!!selectedPayrollForPayment}
        onClose={() => setSelectedPayrollForPayment(null)}
        onSuccess={() => {
          fetchPayrollRecords();
          fetchSummary();
        }}
        record={selectedPayrollForPayment}
      />

      <PayslipModal
        isOpen={showPayslipModal}
        onClose={() => setShowPayslipModal(false)}
        payslip={payslipData}
      />
    </div>
  );
};
