import { Router } from 'express';
import { authenticateToken, requireRole } from '../../middleware/auth.js';
import {
  createOrUpdateSalaryAssignmentHandler,
  listSalaryAssignmentsHandler,
  getTrainerSalaryDetailsHandler,
  generateMonthlyPayrollHandler,
  listPayrollRecordsHandler,
  getPayrollRecordByIdHandler,
  addPayrollAdjustmentHandler,
  deletePayrollAdjustmentHandler,
  submitPayrollForApprovalHandler,
  approvePayrollHandler,
  bulkApprovePayrollHandler,
  rejectPayrollHandler,
  cancelPayrollHandler,
  recordSalaryPaymentHandler,
  getPayrollDashboardSummaryHandler,
  getPayslipDataHandler,
  getMySalaryAndPayslipsHandler,
  exportPayrollRegisterCsvHandler,
  exportPayrollRegisterExcelHandler,
  getFranchisePayrollStatusHandler,
} from './payroll.controller.js';

const router = Router();

// All payroll routes require authenticated users
router.use(authenticateToken);

// -------------------------------------------------------------
// TRAINER SELF-SERVICE
// -------------------------------------------------------------
router.get('/my-payslips', requireRole('STAFF', 'SUPER_ADMIN'), getMySalaryAndPayslipsHandler);

// -------------------------------------------------------------
// FRANCHISEE READ-ONLY TRAINER PAYROLL STATUS
// -------------------------------------------------------------
router.get('/franchise-status', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), getFranchisePayrollStatusHandler);

// -------------------------------------------------------------
// SUPER ADMIN DASHBOARD & SUMMARY
// -------------------------------------------------------------
router.get('/dashboard-summary', requireRole('SUPER_ADMIN'), getPayrollDashboardSummaryHandler);

// -------------------------------------------------------------
// SUPER ADMIN REPORTS & EXPORT
// -------------------------------------------------------------
router.get('/export/csv', requireRole('SUPER_ADMIN'), exportPayrollRegisterCsvHandler);
router.get('/export/excel', requireRole('SUPER_ADMIN'), exportPayrollRegisterExcelHandler);

// -------------------------------------------------------------
// SALARY CONFIGURATION (SUPER ADMIN ONLY)
// -------------------------------------------------------------
router.post('/assignments', requireRole('SUPER_ADMIN'), createOrUpdateSalaryAssignmentHandler);
router.get('/assignments', requireRole('SUPER_ADMIN', 'STAFF'), listSalaryAssignmentsHandler);
router.get('/assignments/trainer/:staffProfileId', requireRole('SUPER_ADMIN', 'STAFF'), getTrainerSalaryDetailsHandler);

// -------------------------------------------------------------
// MONTHLY PAYROLL GENERATION & MANAGEMENT (SUPER ADMIN ONLY)
// -------------------------------------------------------------
router.post('/generate', requireRole('SUPER_ADMIN'), generateMonthlyPayrollHandler);
router.get('/records', requireRole('SUPER_ADMIN', 'STAFF'), listPayrollRecordsHandler);
router.get('/records/:id', requireRole('SUPER_ADMIN', 'STAFF'), getPayrollRecordByIdHandler);
router.get('/records/:id/payslip', requireRole('SUPER_ADMIN', 'STAFF'), getPayslipDataHandler);

// -------------------------------------------------------------
// ADJUSTMENTS (SUPER ADMIN ONLY)
// -------------------------------------------------------------
router.post('/records/:id/adjustments', requireRole('SUPER_ADMIN'), addPayrollAdjustmentHandler);
router.delete('/adjustments/:adjustmentId', requireRole('SUPER_ADMIN'), deletePayrollAdjustmentHandler);

// -------------------------------------------------------------
// WORKFLOW ACTIONS: APPROVALS & CANCELLATIONS (SUPER ADMIN ONLY)
// -------------------------------------------------------------
router.post('/records/bulk-approve', requireRole('SUPER_ADMIN'), bulkApprovePayrollHandler);
router.post('/records/:id/submit-approval', requireRole('SUPER_ADMIN'), submitPayrollForApprovalHandler);
router.post('/records/:id/submit', requireRole('SUPER_ADMIN'), submitPayrollForApprovalHandler);
router.post('/records/:id/approve', requireRole('SUPER_ADMIN'), approvePayrollHandler);
router.post('/records/:id/reject', requireRole('SUPER_ADMIN'), rejectPayrollHandler);
router.post('/records/:id/cancel', requireRole('SUPER_ADMIN'), cancelPayrollHandler);

// -------------------------------------------------------------
// SALARY PAYMENT RECORDING (SUPER ADMIN ONLY)
// -------------------------------------------------------------
router.post('/records/:id/payments', requireRole('SUPER_ADMIN'), recordSalaryPaymentHandler);

export default router;
