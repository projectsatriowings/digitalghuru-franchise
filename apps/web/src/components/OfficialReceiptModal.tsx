import React from 'react';
import { formatCurrency } from '@tuition/shared';
import BRANDING from '../config/branding';
import {
  Printer,
  X,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Calendar,
  CreditCard,
  User,
  RotateCw,
  QrCode,
  FileCheck2,
} from 'lucide-react';

export interface OfficialReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  receiptData: any;
  loading?: boolean;
}

export const OfficialReceiptModal: React.FC<OfficialReceiptModalProps> = ({
  isOpen,
  onClose,
  receiptData,
  loading = false,
}) => {
  if (!isOpen) return null;

  // Normalize receipt data across different backend sources (admin, parent, student)
  const data = receiptData?.receipt || receiptData || {};

  const receiptNumber =
    data.receiptNumber ||
    data.payment?.receiptNumber ||
    receiptData?.receiptNumber ||
    'REC-OFFICIAL';

  const rawDate =
    data.receiptDate ||
    data.paidAt ||
    data.payment?.paidAt ||
    data.createdAt ||
    receiptData?.receiptDate ||
    receiptData?.paidAt;

  let formattedDate = 'Current';
  if (rawDate) {
    const d = new Date(rawDate);
    if (!isNaN(d.getTime())) {
      formattedDate = d.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    }
  }

  // Student details
  const studentName =
    data.student?.fullName ||
    (data.student?.firstName
      ? `${data.student.firstName} ${data.student.lastName || ''}`.trim()
      : '') ||
    receiptData?.studentName ||
    'Student';

  const admissionNo =
    data.student?.admissionNumber ||
    data.admissionNumber ||
    receiptData?.student?.admissionNumber ||
    'N/A';

  const batchName =
    data.student?.batchName ||
    data.feeAssignment?.batch?.name ||
    data.batchName ||
    'AI & Tech Track';

  const academicYear =
    data.student?.academicYear ||
    data.feeAssignment?.academicYear ||
    data.academicYear ||
    '2026-2027';

  // Institute / Campus details
  const instituteName =
    data.institute?.name ||
    receiptData?.institute?.name ||
    'digitalghuru koratur - Main Campus';

  const instituteAddress =
    data.institute?.address ||
    receiptData?.institute?.address ||
    'ambedkar nagar, koratur, Chennai, Tamil Nadu, 600015';

  const institutePhone =
    data.institute?.phone ||
    receiptData?.institute?.phone ||
    BRANDING.contact?.phone ||
    '+91 8825948859';

  const instituteEmail =
    data.institute?.email ||
    receiptData?.institute?.email ||
    BRANDING.contact?.email ||
    'contact@digitalghuru.com';

  // Fee Details
  const feeName =
    data.feeDetails?.feeName ||
    data.feeAssignment?.feeStructure?.name ||
    data.feeName ||
    'Tuition Fee & Course Offerings';

  const termLabel =
    data.feeDetails?.termLabel ||
    data.feeAssignment?.termLabel ||
    data.termLabel ||
    'Standard Installment';

  const totalPayable = Number(
    data.feeDetails?.totalPayable ??
      data.feeAssignment?.finalAmount ??
      receiptData?.totalPayable ??
      0
  );

  const priorPaid = Number(
    data.feeDetails?.priorPaid ?? receiptData?.priorPaid ?? 0
  );

  const currentPaid = Number(
    data.feeDetails?.amountPaid ??
      data.amountPaid ??
      data.payment?.amountPaid ??
      receiptData?.amountPaid ??
      0
  );

  const remainingDue = Number(
    data.feeDetails?.remainingBalanceAfter ??
      data.remainingDue ??
      receiptData?.remainingDue ??
      Math.max(0, totalPayable - (priorPaid + currentPaid))
  );

  // Payment Metadata
  const paymentMethod = (
    data.payment?.method ||
    data.method ||
    receiptData?.method ||
    'CASH'
  ).toUpperCase();

  const transactionReference =
    data.payment?.transactionReference ||
    data.transactionReference ||
    receiptData?.transactionReference ||
    '';

  const recordedBy =
    data.payment?.recordedBy ||
    data.recordedBy ||
    receiptData?.recordedBy ||
    'Digital Ghuru Accounts';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 print:p-0 print:static print:bg-white print:overflow-visible">
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl sm:max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col my-4 print:my-0 print:border-none print:shadow-none print:max-w-none print:w-full print:rounded-none">
        
        {/* TOP BAR / CONTROLS (Hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#006FFF]/10 text-[#006FFF] flex items-center justify-center font-bold">
              <FileCheck2 className="w-4 h-4" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-800 tracking-tight font-display">
                Official Fee Receipt
              </span>
              <span className="hidden sm:inline-block ml-2 text-[11px] font-mono text-slate-500 font-medium">
                {receiptNumber}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* LOADING SPINNER */}
        {loading ? (
          <div className="py-20 text-center text-slate-400">
            <RotateCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#006FFF]" />
            <p className="font-medium text-sm text-slate-600">Generating official fee receipt...</p>
          </div>
        ) : (
          /* PRINTABLE RECEIPT DOCUMENT */
          <div
            id="tuition-receipt"
            className="p-6 sm:p-9 space-y-6 text-slate-900 bg-white print:p-4 print:space-y-5"
          >
            {/* BRAND HEADER & INSTITUTION DETAILS */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-5 border-b-2 border-slate-900 gap-4">
              <div className="flex items-start gap-3.5">
                <img
                  src={BRANDING.logo.navbar}
                  alt="Digital Ghuru"
                  className="h-12 w-auto max-w-[120px] object-contain shrink-0 mt-0.5"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/logo-navbar.webp';
                  }}
                />
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-display">
                      DIGITAL GHURU
                    </h1>
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-700 border border-amber-200">
                      HQ Enterprise
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-slate-700">
                    {instituteName}
                  </h2>
                  <p className="text-xs text-slate-500 max-w-sm leading-relaxed">
                    {instituteAddress}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Phone: <span className="text-slate-700 font-semibold">{institutePhone}</span> &bull; Email: <span className="text-slate-700 font-semibold">{instituteEmail}</span>
                  </p>
                </div>
              </div>

              {/* RECEIPT NUMBER & METADATA */}
              <div className="sm:text-right flex flex-col sm:items-end justify-between self-stretch">
                <div>
                  <span className="inline-block px-3 py-1 bg-slate-900 text-white font-mono font-bold text-xs rounded-lg tracking-wider">
                    {receiptNumber}
                  </span>
                  <div className="text-xs text-slate-500 mt-1.5">
                    <span className="text-slate-400">Date:</span>{' '}
                    <span className="font-semibold text-slate-800">{formattedDate}</span>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mt-2 sm:mt-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Payment Verified
                </div>
              </div>
            </div>

            {/* STUDENT & ENROLLMENT PROFILE CARD */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/80 p-4 rounded-2xl border border-slate-200 text-xs">
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Student Name
                </span>
                <span className="font-extrabold text-sm text-slate-900 block truncate">
                  {studentName}
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Admission No
                </span>
                <span className="font-mono font-bold text-sm text-[#006FFF] block">
                  {admissionNo}
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Batch / Section
                </span>
                <span className="font-semibold text-slate-800 block truncate">
                  {batchName}
                </span>
              </div>
              <div className="space-y-0.5">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Academic Year
                </span>
                <span className="font-semibold text-slate-800 block">
                  {academicYear}
                </span>
              </div>
            </div>

            {/* FEE PARTICULAR LEDGER TABLE */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-2xs">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100/90 text-slate-600 uppercase text-[10px] font-extrabold border-b border-slate-200 tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Description / Particulars</th>
                    <th className="py-3 px-4 text-right">Total Payable</th>
                    <th className="py-3 px-4 text-right">Prior Paid</th>
                    <th className="py-3 px-4 text-right">Current Paid</th>
                    <th className="py-3 px-4 text-right">Remaining Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  <tr>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900 block text-xs">
                        {feeName}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium">
                        {termLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-700">
                      {formatCurrency(totalPayable)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-medium text-slate-500">
                      {formatCurrency(priorPaid)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-emerald-700 text-sm">
                      {formatCurrency(currentPaid)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-slate-800">
                      {formatCurrency(remainingDue)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* TOTAL HIGHLIGHT STRIP */}
              <div className="bg-slate-50 px-4 py-3 border-t border-slate-200 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Total Amount Received (INR)
                </span>
                <span className="text-base font-black text-emerald-700 font-display">
                  {formatCurrency(currentPaid)}
                </span>
              </div>
            </div>

            {/* PAYMENT METHOD & VERIFICATION SUMMARY */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Payment Method
                </span>
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <CreditCard className="w-3.5 h-3.5 text-slate-500" />
                  <span>{paymentMethod}</span>
                </div>
                {transactionReference && (
                  <span className="text-[11px] font-mono text-slate-500 block">
                    Ref: {transactionReference}
                  </span>
                )}
              </div>

              <div className="space-y-1 sm:text-center">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Issued / Verified By
                </span>
                <span className="font-bold text-slate-800 block">
                  {recordedBy}
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold flex items-center justify-start sm:justify-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> System Verified
                </span>
              </div>

              <div className="sm:text-right space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Security Authenticity
                </span>
                <span className="font-mono text-[11px] text-slate-500 block">
                  DIGITAL GHURU CORE
                </span>
                <span className="text-[10px] text-slate-400 block">
                  e-Signed & Recorded
                </span>
              </div>
            </div>

            {/* OFFICIAL DISCLAIMER FOOTER */}
            <div className="pt-4 border-t border-slate-200 text-center space-y-1 text-slate-400 text-[10px]">
              <p>
                This is an official computer-generated receipt issued by{' '}
                <strong className="text-slate-600">Digital Ghuru Education & Franchise Platform</strong>. Valid without physical signature.
              </p>
              <p className="text-[9px] text-slate-400">
                Support: {institutePhone} &bull; {instituteEmail} &bull; www.digitalghuru.com
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default OfficialReceiptModal;
