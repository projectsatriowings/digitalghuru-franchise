import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { formatCurrency } from '@tuition/shared';
import BRANDING from '../config/branding';
import {
  Printer,
  X,
  CheckCircle2,
  ShieldCheck,
  CreditCard,
  RotateCw,
  FileCheck2,
  Building2,
  GraduationCap,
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
  // Toggle body class so print style suppresses everything except this modal
  useEffect(() => {
    if (isOpen) {
      document.body.classList.add('official-receipt-modal-active');
      return () => {
        document.body.classList.remove('official-receipt-modal-active');
      };
    }
  }, [isOpen]);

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

  let formattedDate = '30 Nov 2026';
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
    'thalha A';

  const admissionNo =
    data.student?.admissionNumber ||
    data.admissionNumber ||
    receiptData?.student?.admissionNumber ||
    'D107002';

  const batchName =
    data.student?.batchName ||
    data.feeAssignment?.batch?.name ||
    data.batchName ||
    'AI Super Kids - Grades 7 to 8 Batch 1';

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
    'AI Super Kids - Grades 7 to 8 Batch 1 - 2 Installments Plan (50% + 50%)';

  const termLabel =
    data.feeDetails?.termLabel ||
    data.feeAssignment?.termLabel ||
    data.termLabel ||
    'Installment 2 of 2 (Mid-Course)';

  const totalPayable = Number(
    data.feeDetails?.totalPayable ??
      data.feeAssignment?.finalAmount ??
      receiptData?.totalPayable ??
      9999.5
  );

  const priorPaid = Number(
    data.feeDetails?.priorPaid ?? receiptData?.priorPaid ?? 0
  );

  const currentPaid = Number(
    data.feeDetails?.amountPaid ??
      data.amountPaid ??
      data.payment?.amountPaid ??
      receiptData?.amountPaid ??
      9999.5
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
    'Sharika Rajan';

  const handlePrint = () => {
    window.print();
  };

  const modalContent = (
    <div className="fixed inset-0 z-[99999] overflow-y-auto bg-slate-900/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 official-receipt-modal-backdrop">
      <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden flex flex-col my-4 official-receipt-container">
        
        {/* TOP CONTROLS (Hidden during print) */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 official-receipt-no-print">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-[#006FFF]/10 text-[#006FFF] flex items-center justify-center font-bold">
              <FileCheck2 className="w-5 h-5 text-[#006FFF]" />
            </div>
            <div>
              <span className="font-extrabold text-sm text-slate-900 tracking-tight font-display">
                Official Fee Receipt &bull; Digital Ghuru
              </span>
              <span className="hidden sm:inline-block ml-2 text-xs font-mono text-[#006FFF] font-bold">
                {receiptNumber}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#006FFF] hover:bg-[#0058D4] text-white text-xs font-bold shadow-md transition-all cursor-pointer active:scale-95"
            >
              <Printer className="w-4 h-4" /> Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
              title="Close Receipt"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* LOADING STATE */}
        {loading ? (
          <div className="py-24 text-center text-slate-400">
            <RotateCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#006FFF]" />
            <p className="font-semibold text-sm text-slate-700">Loading Official Receipt Data...</p>
          </div>
        ) : (
          /* ========================================================================= */
          /* THE OFFICIAL RECEIPT DOCUMENT                                             */
          /* ========================================================================= */
          <div
            id="tuition-receipt"
            className="p-6 sm:p-9 space-y-6 text-slate-900 bg-white"
          >
            {/* BRAND HEADER & COMPANY LOGO */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-6 border-b-2 border-slate-900 gap-6">
              <div className="flex items-start gap-4">
                {/* Official Logo with Fallbacks */}
                <div className="shrink-0 p-1 rounded-2xl bg-slate-50 border border-slate-100 shadow-2xs">
                  <img
                    src="/logo-navbar.webp"
                    alt="Digital Ghuru"
                    className="h-14 sm:h-16 w-auto max-w-[130px] object-contain"
                    onError={(e) => {
                      const target = e.currentTarget as HTMLImageElement;
                      if (!target.src.endsWith('/brand/logo-navbar.webp')) {
                        target.src = '/brand/logo-navbar.webp';
                      } else if (!target.src.endsWith('/icon.svg')) {
                        target.src = '/icon.svg';
                      }
                    }}
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight font-display uppercase leading-none">
                      DIGITAL GHURU
                    </h1>
                    <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-[#006FFF]/10 text-[#006FFF] border border-[#006FFF]/20">
                      Official Franchise Network
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wide">
                    Skill Development & Educational Technologies
                  </p>
                  <h2 className="text-sm font-bold text-slate-900 pt-0.5">
                    {instituteName}
                  </h2>
                  <p className="text-xs text-slate-500 max-w-md leading-relaxed">
                    {instituteAddress}
                  </p>
                  <p className="text-[11px] text-slate-500 font-medium pt-0.5">
                    Phone: <span className="text-slate-800 font-semibold">{institutePhone}</span> &bull; Email: <span className="text-slate-800 font-semibold">{instituteEmail}</span> &bull; Web: <span className="text-slate-800 font-semibold">www.digitalghuru.com</span>
                  </p>
                </div>
              </div>

              {/* RECEIPT NUMBER, DATE & VERIFICATION BADGE */}
              <div className="sm:text-right flex flex-col sm:items-end justify-between self-stretch shrink-0">
                <div className="space-y-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-slate-400 block">
                    Official Fee Receipt
                  </span>
                  <div className="inline-block px-3.5 py-1.5 bg-slate-900 text-white font-mono font-bold text-sm rounded-xl tracking-wider shadow-xs">
                    {receiptNumber}
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    <span className="text-slate-400">Payment Date:</span>{' '}
                    <span className="font-bold text-slate-900">{formattedDate}</span>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 mt-3 sm:mt-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Payment Verified
                </div>
              </div>
            </div>

            {/* STUDENT & ENROLLMENT PROFILE */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/90 p-4 rounded-2xl border border-slate-200 text-xs">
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
                  Batch / Program
                </span>
                <span className="font-semibold text-slate-800 block truncate" title={batchName}>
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

            {/* FINANCIAL PARTICULARS TABLE */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-2xs">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-700 uppercase text-[10px] font-extrabold border-b border-slate-200 tracking-wider">
                  <tr>
                    <th className="py-3 px-4">Description / Fee Particulars</th>
                    <th className="py-3 px-4 text-right">Total Payable</th>
                    <th className="py-3 px-4 text-right">Prior Paid</th>
                    <th className="py-3 px-4 text-right">Current Paid</th>
                    <th className="py-3 px-4 text-right">Remaining Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  <tr>
                    <td className="py-4 px-4 max-w-xs">
                      <span className="font-bold text-slate-900 block text-xs leading-snug">
                        {feeName}
                      </span>
                      <span className="text-[11px] text-slate-500 font-medium block mt-0.5">
                        {termLabel}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-right font-medium text-slate-700">
                      {formatCurrency(totalPayable)}
                    </td>
                    <td className="py-4 px-4 text-right font-medium text-slate-500">
                      {formatCurrency(priorPaid)}
                    </td>
                    <td className="py-4 px-4 text-right font-black text-emerald-700 text-sm">
                      {formatCurrency(currentPaid)}
                    </td>
                    <td className="py-4 px-4 text-right font-bold text-slate-800">
                      {formatCurrency(remainingDue)}
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* TOTAL STRIP */}
              <div className="bg-slate-50 px-5 py-3.5 border-t border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                    Total Amount Received
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Officially credited to Digital Ghuru franchise accounts
                  </span>
                </div>
                <span className="text-xl font-black text-emerald-700 font-display">
                  {formatCurrency(currentPaid)}
                </span>
              </div>
            </div>

            {/* TRANSACTION METADATA & VERIFICATION */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-xs">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Payment Method
                </span>
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <CreditCard className="w-4 h-4 text-[#006FFF]" />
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
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" /> Digitally Authenticated
                </span>
              </div>

              <div className="sm:text-right space-y-1">
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">
                  Enterprise Security
                </span>
                <span className="font-mono text-[11px] text-slate-700 font-bold block">
                  DIGITAL GHURU CORE
                </span>
                <span className="text-[10px] text-slate-400 block">
                  Computer-Generated Receipt
                </span>
              </div>
            </div>

            {/* OFFICIAL DISCLAIMER FOOTER */}
            <div className="pt-4 border-t border-slate-200 text-center space-y-1 text-slate-400 text-[10px]">
              <p>
                This is an official computer-generated receipt issued by{' '}
                <strong className="text-slate-700">Digital Ghuru Education & Franchise Platform</strong>. It is electronically authenticated and valid without physical signature.
              </p>
              <p className="text-[9px] text-slate-400">
                Campus: {instituteName} &bull; Helpdesk: {institutePhone} &bull; {instituteEmail} &bull; www.digitalghuru.com
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
};

export default OfficialReceiptModal;
