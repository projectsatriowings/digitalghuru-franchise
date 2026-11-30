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
} from './payroll.controller.js';

const router = Router();

// All payroll routes require authenticated users
router.use(authenticateToken);

// -------------------------------------------------------------
// TRAINER SELF-SERVICE
// -------------------------------------------------------------
router.get('/my-payslips', requireRole('STAFF', 'SUPER_ADMIN'), getMySalaryAndPayslipsHandler);

// -------------------------------------------------------------
// DASHBOARD & SUMMARY
// -------------------------------------------------------------
router.get('/dashboard-summary', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), getPayrollDashboardSummaryHandler);

// -------------------------------------------------------------
// REPORTS & EXPORT
// -------------------------------------------------------------
router.get('/export/csv', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), exportPayrollRegisterCsvHandler);

// -------------------------------------------------------------
// SALARY CONFIGURATION
// -------------------------------------------------------------
router.post('/assignments', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), createOrUpdateSalaryAssignmentHandler);
router.get('/assignments', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN', 'STAFF'), listSalaryAssignmentsHandler);
router.get('/assignments/trainer/:staffProfileId', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN', 'STAFF'), getTrainerSalaryDetailsHandler);

// -------------------------------------------------------------
// MONTHLY PAYROLL GENERATION & MANAGEMENT
// -------------------------------------------------------------
router.post('/generate', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), generateMonthlyPayrollHandler);
router.get('/records', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN', 'STAFF'), listPayrollRecordsHandler);
router.get('/records/:id', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN', 'STAFF'), getPayrollRecordByIdHandler);
router.get('/records/:id/payslip', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN', 'STAFF'), getPayslipDataHandler);

// -------------------------------------------------------------
// ADJUSTMENTS
// -------------------------------------------------------------
router.post('/records/:id/adjustments', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), addPayrollAdjustmentHandler);
router.delete('/adjustments/:adjustmentId', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), deletePayrollAdjustmentHandler);

// -------------------------------------------------------------
// WORKFLOW ACTIONS: APPROVALS & CANCELLATIONS
// -------------------------------------------------------------
router.post('/records/bulk-approve', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER'), bulkApprovePayrollHandler);
router.post('/records/:id/submit-approval', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), submitPayrollForApprovalHandler);
router.post('/records/:id/submit', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER', 'ACADEMIC_ADMIN'), submitPayrollForApprovalHandler);
router.post('/records/:id/approve', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER'), approvePayrollHandler);
router.post('/records/:id/reject', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER'), rejectPayrollHandler);
router.post('/records/:id/cancel', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER'), cancelPayrollHandler);

// -------------------------------------------------------------
// SALARY PAYMENT RECORDING
// -------------------------------------------------------------
router.post('/records/:id/payments', requireRole('SUPER_ADMIN', 'FRANCHISE_OWNER'), recordSalaryPaymentHandler);

export default router;
