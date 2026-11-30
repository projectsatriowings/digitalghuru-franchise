import { Response } from 'express';
import { AuthenticatedRequest } from '../../middleware/auth.js';
import { payrollService, AuthContextUser } from './payroll.service.js';
import { prisma } from '../../prisma.js';
import { PaymentMethod, PayrollAdjustmentCategory, PayrollAdjustmentType, PayrollPaymentStatus, PayrollStatus, SalaryPayer } from '@prisma/client';

/**
 * Extracts a normalized AuthContextUser from the request
 */
async function resolveAuthUser(req: AuthenticatedRequest): Promise<AuthContextUser> {
  const user = req.user!;
  let franchiseId = req.franchiseId;

  if (user.role === 'FRANCHISE_OWNER' && !franchiseId) {
    const fr = await prisma.franchise.findFirst({
      where: { ownerUserId: user.userId },
      select: { id: true },
    });
    franchiseId = fr?.id;
  }

  return {
    userId: user.userId,
    role: user.role,
    email: user.email || undefined,
    franchiseId: franchiseId || undefined,
    instituteId: req.instituteId,
  };
}

export async function createOrUpdateSalaryAssignmentHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { staffProfileId, salaryPayer, basicSalary, allowances, fixedDeductions, effectiveFrom, effectiveUntil, remarks } = req.body;

    if (!staffProfileId) {
      return res.status(400).json({ success: false, error: 'Trainer profile ID (staffProfileId) is required.' });
    }
    const resolvedPayer = salaryPayer || 'DIGITALGHURU';
    if (resolvedPayer !== 'DIGITALGHURU' && resolvedPayer !== 'FRANCHISE') {
      return res.status(400).json({ success: false, error: 'Salary payer must be DIGITALGHURU or FRANCHISE.' });
    }
    if (basicSalary === undefined || basicSalary === null || isNaN(Number(basicSalary))) {
      return res.status(400).json({ success: false, error: 'Valid basic monthly salary is required.' });
    }
    if (!effectiveFrom) {
      return res.status(400).json({ success: false, error: 'Effective from date is required.' });
    }

    const assignment = await payrollService.createOrUpdateSalaryAssignment({
      staffProfileId,
      salaryPayer: resolvedPayer,
      basicSalary,
      allowances,
      fixedDeductions,
      effectiveFrom,
      effectiveUntil,
      remarks,
      currentUser: authUser,
    });

    return res.status(201).json({
      success: true,
      message: 'Trainer salary configuration saved successfully.',
      data: assignment,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to save salary configuration.' });
  }
}

export async function listSalaryAssignmentsHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { franchiseId, instituteId, staffProfileId, salaryPayer, isActive, search } = req.query;

    const assignments = await payrollService.listSalaryAssignments({
      franchiseId: franchiseId as string,
      instituteId: instituteId as string,
      staffProfileId: staffProfileId as string,
      salaryPayer: salaryPayer as SalaryPayer,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      search: search as string,
      currentUser: authUser,
    });

    return res.status(200).json({
      success: true,
      data: assignments,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to list salary assignments.' });
  }
}

export async function getTrainerSalaryDetailsHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { staffProfileId } = req.params;

    const details = await payrollService.getTrainerSalaryDetails(staffProfileId, authUser);

    return res.status(200).json({
      success: true,
      data: details,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 404;
    return res.status(status).json({ success: false, error: err.message || 'Trainer salary details not found.' });
  }
}

export async function generateMonthlyPayrollHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { salaryMonth, salaryYear, franchiseId, instituteId, salaryPayer } = req.body;

    if (!salaryMonth || isNaN(Number(salaryMonth))) {
      return res.status(400).json({ success: false, error: 'Valid salary month (1-12) is required.' });
    }
    if (!salaryYear || isNaN(Number(salaryYear))) {
      return res.status(400).json({ success: false, error: 'Valid salary year is required.' });
    }

    const result = await payrollService.generateMonthlyPayroll({
      salaryMonth: Number(salaryMonth),
      salaryYear: Number(salaryYear),
      franchiseId: franchiseId || undefined,
      instituteId,
      salaryPayer,
      currentUser: authUser,
    });

    return res.status(200).json({
      success: true,
      message: `Generated ${result.createdCount} payroll records (${result.skippedCount} already existed/skipped).`,
      data: result,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to generate monthly payroll.' });
  }
}

export async function listPayrollRecordsHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const {
      salaryMonth,
      salaryYear,
      franchiseId,
      instituteId,
      salaryPayer,
      status,
      paymentStatus,
      search,
      page,
      limit,
    } = req.query;

    const result = await payrollService.listPayrollRecords({
      salaryMonth: salaryMonth ? Number(salaryMonth) : undefined,
      salaryYear: salaryYear ? Number(salaryYear) : undefined,
      franchiseId: franchiseId as string,
      instituteId: instituteId as string,
      salaryPayer: salaryPayer as SalaryPayer,
      status: status as PayrollStatus,
      paymentStatus: paymentStatus as PayrollPaymentStatus,
      search: search as string,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
      currentUser: authUser,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to list payroll records.' });
  }
}

export async function getPayrollRecordByIdHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;

    const record = await payrollService.getPayrollRecordById(id, authUser);

    return res.status(200).json({
      success: true,
      data: record,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 404;
    return res.status(status).json({ success: false, error: err.message || 'Payroll record not found.' });
  }
}

export async function addPayrollAdjustmentHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;
    const { type, category, amount, remarks } = req.body;

    if (!type || (type !== 'ADDITION' && type !== 'DEDUCTION')) {
      return res.status(400).json({ success: false, error: 'Adjustment type must be ADDITION or DEDUCTION.' });
    }
    if (!category) {
      return res.status(400).json({ success: false, error: 'Adjustment category is required.' });
    }
    if (amount === undefined || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Adjustment amount must be a positive number.' });
    }
    if (!remarks || !remarks.trim()) {
      return res.status(400).json({ success: false, error: 'Remarks are mandatory for all manual adjustments.' });
    }

    const result = await payrollService.addPayrollAdjustment({
      payrollRecordId: id,
      type: type as PayrollAdjustmentType,
      category: category as PayrollAdjustmentCategory,
      amount,
      remarks,
      currentUser: authUser,
    });

    return res.status(201).json({
      success: true,
      message: 'Adjustment recorded and payroll recalculated successfully.',
      data: result,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to add adjustment.' });
  }
}

export async function deletePayrollAdjustmentHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { adjustmentId } = req.params;

    const result = await payrollService.deletePayrollAdjustment(adjustmentId, authUser);

    return res.status(200).json({
      success: true,
      message: 'Adjustment removed and payroll recalculated successfully.',
      data: result,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to remove adjustment.' });
  }
}

export async function submitPayrollForApprovalHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;

    const updated = await payrollService.submitForApproval(id, authUser);

    return res.status(200).json({
      success: true,
      message: 'Payroll submitted for approval successfully.',
      data: updated,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to submit payroll.' });
  }
}

export async function approvePayrollHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;

    const approved = await payrollService.approvePayroll(id, authUser);

    return res.status(200).json({
      success: true,
      message: 'Payroll approved successfully and calculations locked.',
      data: approved,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to approve payroll.' });
  }
}

export async function bulkApprovePayrollHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { payrollRecordIds } = req.body;

    if (!Array.isArray(payrollRecordIds) || payrollRecordIds.length === 0) {
      return res.status(400).json({ success: false, error: 'Array of payrollRecordIds is required.' });
    }

    const approvedList = [];
    for (const pid of payrollRecordIds) {
      const app = await payrollService.approvePayroll(pid, authUser);
      approvedList.push(app);
    }

    return res.status(200).json({
      success: true,
      message: `Successfully approved ${approvedList.length} payroll records.`,
      data: approvedList,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to bulk approve payroll.' });
  }
}

export async function rejectPayrollHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;
    const { remarks } = req.body;

    const rejected = await payrollService.rejectPayroll(id, remarks || '', authUser);

    return res.status(200).json({
      success: true,
      message: 'Payroll record rejected and reverted to Draft.',
      data: rejected,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to reject payroll.' });
  }
}

export async function cancelPayrollHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;
    const { reason } = req.body;

    const cancelled = await payrollService.cancelPayroll(id, reason || '', authUser);

    return res.status(200).json({
      success: true,
      message: 'Payroll record cancelled successfully.',
      data: cancelled,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to cancel payroll.' });
  }
}

export async function recordSalaryPaymentHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;
    const { amount, paymentDate, paymentMethod, referenceNumber, notes } = req.body;

    if (amount === undefined || isNaN(Number(amount)) || Number(amount) <= 0) {
      return res.status(400).json({ success: false, error: 'Payment amount must be greater than zero.' });
    }
    if (!paymentDate) {
      return res.status(400).json({ success: false, error: 'Payment date is required.' });
    }
    if (!paymentMethod || !['BANK_TRANSFER', 'UPI', 'CASH', 'CHEQUE'].includes(paymentMethod)) {
      return res.status(400).json({
        success: false,
        error: 'Valid payment method (BANK_TRANSFER, UPI, CASH, CHEQUE) is required.',
      });
    }

    const result = await payrollService.recordSalaryPayment({
      payrollRecordId: id,
      amount,
      paymentDate,
      paymentMethod: paymentMethod as PaymentMethod,
      referenceNumber,
      notes,
      currentUser: authUser,
    });

    return res.status(201).json({
      success: true,
      message: 'Salary payment recorded successfully.',
      data: result,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to record payment.' });
  }
}

export async function getPayrollDashboardSummaryHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { salaryMonth, salaryYear, franchiseId, instituteId, salaryPayer } = req.query;

    const summary = await payrollService.getPayrollDashboardSummary({
      salaryMonth: salaryMonth ? Number(salaryMonth) : undefined,
      salaryYear: salaryYear ? Number(salaryYear) : undefined,
      franchiseId: franchiseId as string,
      instituteId: instituteId as string,
      salaryPayer: salaryPayer as SalaryPayer,
      currentUser: authUser,
    });

    return res.status(200).json({
      success: true,
      data: summary,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to get dashboard summary.' });
  }
}

export async function getPayslipDataHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { id } = req.params;

    const payslip = await payrollService.getPayslipData(id, authUser);

    return res.status(200).json({
      success: true,
      data: payslip,
    });
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 404;
    return res.status(status).json({ success: false, error: err.message || 'Failed to get payslip data.' });
  }
}

export async function getMySalaryAndPayslipsHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const user = req.user!;
    if (user.role !== 'STAFF' && user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ success: false, error: 'Only staff/trainers can view their own payslips.' });
    }

    const staffProfile = await prisma.staffProfile.findFirst({
      where: { userId: user.userId },
      include: {
        institute: { select: { name: true, code: true } },
      },
    });

    if (!staffProfile) {
      return res.status(404).json({ success: false, error: 'Trainer profile not found.' });
    }

    // Active salary assignment
    const activeSalaryAssignment = await prisma.trainerSalaryAssignment.findFirst({
      where: { staffProfileId: staffProfile.id, isActive: true },
      include: {
        institute: { select: { name: true, code: true } },
        franchise: { select: { name: true, code: true } },
      },
    });

    // All payroll records for this trainer
    const payrollRecords = await prisma.payrollRecord.findMany({
      where: { staffProfileId: staffProfile.id },
      include: {
        franchise: { select: { name: true } },
        institute: { select: { name: true } },
        payments: { orderBy: { paymentDate: 'desc' } },
        adjustments: true,
      },
      orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }],
    });

    return res.status(200).json({
      success: true,
      data: {
        trainer: {
          id: staffProfile.id,
          employeeCode: staffProfile.employeeCode,
          designation: staffProfile.designation,
          department: staffProfile.department,
          joiningDate: staffProfile.joiningDate,
          instituteName: staffProfile.institute.name,
        },
        activeSalaryAssignment,
        payrollRecords,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err.message || 'Failed to fetch trainer salary details.' });
  }
}

export async function exportPayrollRegisterCsvHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { salaryMonth, salaryYear, franchiseId, salaryPayer } = req.query;

    const csvData = await payrollService.exportPayrollRegisterCsv({
      salaryMonth: salaryMonth ? Number(salaryMonth) : undefined,
      salaryYear: salaryYear ? Number(salaryYear) : undefined,
      franchiseId: franchiseId as string,
      salaryPayer: salaryPayer as SalaryPayer,
      currentUser: authUser,
    });

    const monthStr = salaryMonth ? `_${salaryMonth}` : '';
    const yearStr = salaryYear ? `_${salaryYear}` : '';
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="Payroll_Register${yearStr}${monthStr}.csv"`);
    return res.status(200).send(csvData);
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 500;
    return res.status(status).json({ success: false, error: err.message || 'Failed to export CSV.' });
  }
}

export async function exportPayrollRegisterExcelHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { salaryMonth, salaryYear, franchiseId } = req.query;

    const excelBuffer = await payrollService.exportPayrollRegisterExcel({
      salaryMonth: salaryMonth ? Number(salaryMonth) : undefined,
      salaryYear: salaryYear ? Number(salaryYear) : undefined,
      franchiseId: franchiseId as string,
      currentUser: authUser,
    });

    const monthStr = salaryMonth ? `_${String(salaryMonth).padStart(2, '0')}` : '';
    const yearStr = salaryYear ? `_${salaryYear}` : '';
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="Payroll_Register${yearStr}${monthStr}.xlsx"`
    );
    return res.status(200).send(excelBuffer);
  } catch (err: any) {
    const status = err.message.startsWith('Forbidden') ? 403 : 500;
    return res.status(status).json({ success: false, error: err.message || 'Failed to export Excel spreadsheet.' });
  }
}

export async function getFranchisePayrollStatusHandler(req: AuthenticatedRequest, res: Response) {
  try {
    const authUser = await resolveAuthUser(req);
    const { salaryMonth, salaryYear, franchiseId, search } = req.query;

    const data = await payrollService.getFranchisePayrollStatus({
      salaryMonth: salaryMonth ? Number(salaryMonth) : undefined,
      salaryYear: salaryYear ? Number(salaryYear) : undefined,
      franchiseId: franchiseId as string,
      search: search as string,
      currentUser: authUser,
    });

    return res.status(200).json({
      success: true,
      data,
    });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return res.status(status).json({ success: false, error: err.message || 'Failed to fetch franchise payroll status.' });
  }
}

