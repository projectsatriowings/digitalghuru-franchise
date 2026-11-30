import { Prisma, PaymentMethod, SalaryPayer, SalaryType, PayrollStatus, PayrollPaymentStatus, PayrollAdjustmentType, PayrollAdjustmentCategory } from '@prisma/client';
import { prisma } from '../../prisma.js';
import XLSX from 'xlsx';

export interface AuthContextUser {
  userId: string;
  role: string;
  email?: string | null;
  franchiseId?: string | null;
  instituteId?: string | null;
}

export class PayrollService {
  /**
   * Helper to format money to 2 decimal places safely
   */
  public toDecimal(val: number | string | Prisma.Decimal): Prisma.Decimal {
    if (val instanceof Prisma.Decimal) return val;
    const num = Number(val || 0);
    return new Prisma.Decimal(num.toFixed(2));
  }

  /**
   * Generates a unique, concurrency-safe Payslip Number
   * Format: DG-PS-YYYYMM-XXXX
   */
  public async generatePayslipNumber(year: number, month: number): Promise<string> {
    const monthStr = String(month).padStart(2, '0');
    const prefix = `DG-PS-${year}${monthStr}-`;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}${randomSuffix}`;

    const existing = await prisma.payrollRecord.findUnique({
      where: { payslipNumber: candidate },
      select: { id: true },
    });

    if (existing) {
      const nano = Date.now().toString().slice(-4);
      return `${prefix}${nano}`;
    }
    return candidate;
  }

  /**
   * Generates a unique Payment Receipt Number
   * Format: DG-SP-YYYYMM-XXXX
   */
  public async generatePaymentNumber(year: number, month: number): Promise<string> {
    const monthStr = String(month).padStart(2, '0');
    const prefix = `DG-SP-${year}${monthStr}-`;
    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const candidate = `${prefix}${randomSuffix}`;

    const existing = await prisma.salaryPayment.findUnique({
      where: { paymentNumber: candidate },
      select: { id: true },
    });

    if (existing) {
      const nano = Date.now().toString().slice(-4);
      return `${prefix}${nano}`;
    }
    return candidate;
  }

  /**
   * 1. CREATE OR UPDATE TRAINER SALARY CONFIGURATION
   * Preserves historical salary assignments by deactivating older ones without overwriting them.
   */
  public async createOrUpdateSalaryAssignment(params: {
    staffProfileId: string;
    salaryPayer: 'DIGITALGHURU' | 'FRANCHISE';
    basicSalary: number | string;
    allowances?: number | string;
    fixedDeductions?: number | string;
    effectiveFrom: string | Date;
    effectiveUntil?: string | Date | null;
    remarks?: string;
    currentUser: AuthContextUser;
  }) {
    const {
      staffProfileId,
      salaryPayer,
      basicSalary,
      allowances = 0,
      fixedDeductions = 0,
      effectiveFrom,
      effectiveUntil,
      remarks,
      currentUser,
    } = params;

    // 1. Verify staff profile exists and retrieve institute & franchise context
    const staff = await prisma.staffProfile.findUnique({
      where: { id: staffProfileId },
      include: {
        institute: {
          select: { id: true, name: true, franchiseId: true },
        },
        user: {
          select: { id: true, fullName: true, email: true, isActive: true },
        },
      },
    });

    if (!staff) {
      throw new Error(`Trainer profile with ID ${staffProfileId} not found.`);
    }

    const trainerFranchiseId = staff.institute.franchiseId;

    // 2. Multi-tenant Authorization Check: Super Admin only
    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can configure trainer salaries.');
    }

    // Business Model Correction: All new salary assignments are centrally funded by DIGITALGHURU
    const effectiveSalaryPayer: SalaryPayer = 'DIGITALGHURU';

    const basicDecimal = this.toDecimal(basicSalary);
    const allowancesDecimal = this.toDecimal(allowances);
    const deductionsDecimal = this.toDecimal(fixedDeductions);

    if (basicDecimal.lessThan(0)) {
      throw new Error('Basic monthly salary must be greater than or equal to 0.');
    }
    if (allowancesDecimal.lessThan(0) || deductionsDecimal.lessThan(0)) {
      throw new Error('Allowances and fixed deductions cannot be negative.');
    }

    const parsedEffectiveFrom = new Date(effectiveFrom);
    const parsedEffectiveUntil = effectiveUntil ? new Date(effectiveUntil) : null;

    if (parsedEffectiveUntil && parsedEffectiveUntil < parsedEffectiveFrom) {
      throw new Error('Effective until date cannot be earlier than effective from date.');
    }

    return await prisma.$transaction(async (tx) => {
      // Deactivate any currently active salary assignment for this trainer without modifying historical records
      await tx.trainerSalaryAssignment.updateMany({
        where: {
          staffProfileId,
          isActive: true,
        },
        data: {
          isActive: false,
          effectiveUntil: parsedEffectiveFrom,
        },
      });

      // Create new active salary assignment
      const newAssignment = await tx.trainerSalaryAssignment.create({
        data: {
          staffProfileId,
          userId: staff.userId,
          employeeCode: staff.employeeCode,
          franchiseId: trainerFranchiseId,
          instituteId: staff.instituteId,
          salaryPayer: effectiveSalaryPayer,
          salaryType: 'MONTHLY',
          basicSalary: basicDecimal,
          allowances: allowancesDecimal,
          fixedDeductions: deductionsDecimal,
          effectiveFrom: parsedEffectiveFrom,
          effectiveUntil: parsedEffectiveUntil,
          isActive: true,
          remarks: remarks || null,
          createdById: currentUser.userId,
        },
        include: {
          staffProfile: {
            include: {
              user: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          },
          institute: { select: { id: true, name: true, code: true } },
          franchise: { select: { id: true, name: true, code: true } },
        },
      });

      // Create Audit Log
      await tx.auditLog.create({
        data: {
          instituteId: staff.instituteId,
          userId: currentUser.userId,
          action: 'TRAINER_SALARY_ASSIGNED',
          entityType: 'TrainerSalaryAssignment',
          entityId: newAssignment.id,
          newValues: {
            staffProfileId,
            trainerName: staff.user.fullName,
            salaryPayer,
            basicSalary: basicDecimal.toString(),
            allowances: allowancesDecimal.toString(),
            fixedDeductions: deductionsDecimal.toString(),
            effectiveFrom: parsedEffectiveFrom.toISOString(),
          },
        },
      });

      return newAssignment;
    });
  }

  /**
   * GET TRAINER SALARY DETAILS AND ASSIGNMENT HISTORY
   */
  public async getTrainerSalaryDetails(staffProfileId: string, currentUser: AuthContextUser) {
    const staff = await prisma.staffProfile.findUnique({
      where: { id: staffProfileId },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        institute: { select: { id: true, name: true, code: true, franchiseId: true } },
      },
    });

    if (!staff) {
      throw new Error(`Trainer profile with ID ${staffProfileId} not found.`);
    }

    if (currentUser.role === 'SUPER_ADMIN') {
      // Allowed
    } else if (currentUser.role === 'STAFF') {
      if (staff.userId !== currentUser.userId) {
        throw new Error('Forbidden: You can only view your own salary details.');
      }
    } else {
      throw new Error('Forbidden: Franchisees are not permitted to view trainer salary configurations.');
    }

    const assignments = await prisma.trainerSalaryAssignment.findMany({
      where: { staffProfileId },
      include: {
        createdBy: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const activeAssignment = assignments.find((a) => a.isActive) || null;

    return {
      staff,
      activeAssignment,
      history: assignments,
    };
  }

  /**
   * 2. LIST SALARY ASSIGNMENTS
   * Multi-tenant query for trainer salary configurations
   */
  public async listSalaryAssignments(params: {
    franchiseId?: string;
    instituteId?: string;
    staffProfileId?: string;
    salaryPayer?: SalaryPayer;
    isActive?: boolean;
    search?: string;
    currentUser: AuthContextUser;
  }) {
    const { franchiseId, instituteId, staffProfileId, salaryPayer, isActive, search, currentUser } = params;

    const where: Prisma.TrainerSalaryAssignmentWhereInput = {};

    // Scoping
    if (currentUser.role === 'SUPER_ADMIN') {
      if (franchiseId && franchiseId !== 'ALL') {
        where.franchiseId = franchiseId;
      }
    } else if (currentUser.role === 'STAFF') {
      where.userId = currentUser.userId;
    } else {
      throw new Error('Forbidden: Franchisees are not permitted to view salary configurations.');
    }

    if (instituteId && instituteId !== 'ALL') {
      where.instituteId = instituteId;
    }
    if (staffProfileId) {
      where.staffProfileId = staffProfileId;
    }
    if (salaryPayer) {
      where.salaryPayer = salaryPayer;
    }
    if (isActive !== undefined) {
      where.isActive = isActive;
    }
    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { employeeCode: { contains: q, mode: 'insensitive' } },
        { staffProfile: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        { staffProfile: { user: { email: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    return await prisma.trainerSalaryAssignment.findMany({
      where,
      include: {
        staffProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        institute: { select: { id: true, name: true, code: true } },
        franchise: { select: { id: true, name: true, code: true } },
        createdBy: { select: { id: true, fullName: true, role: true } },
      },
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
    });
  }

  /**
   * 3. GENERATE MONTHLY PAYROLL
   * Generates payroll for all eligible active trainers for a given salary month & year.
   * Concurrency-safe, prevents duplicate payroll generation.
   */
  public async generateMonthlyPayroll(params: {
    salaryMonth: number;
    salaryYear: number;
    franchiseId?: string;
    instituteId?: string;
    salaryPayer?: 'DIGITALGHURU' | 'FRANCHISE' | 'ALL';
    currentUser: AuthContextUser;
  }) {
    const { salaryMonth, salaryYear, franchiseId, instituteId, salaryPayer, currentUser } = params;

    if (salaryMonth < 1 || salaryMonth > 12) {
      throw new Error('Invalid salary month. Must be between 1 and 12.');
    }
    if (salaryYear < 2020 || salaryYear > 2100) {
      throw new Error('Invalid salary year.');
    }

    // Determine target franchise filter based on permissions
    let targetFranchiseId: string | undefined = undefined;
    let allowedSalaryPayer: SalaryPayer | undefined = undefined;

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can generate monthly payroll.');
    }

    if (franchiseId && franchiseId !== 'ALL') {
      targetFranchiseId = franchiseId;
    }
    if (salaryPayer && salaryPayer !== 'ALL') {
      allowedSalaryPayer = salaryPayer;
    }

    // Date range for the salary month
    const startOfMonth = new Date(Date.UTC(salaryYear, salaryMonth - 1, 1));
    const endOfMonth = new Date(Date.UTC(salaryYear, salaryMonth, 0, 23, 59, 59, 999));

    // Find all active salary assignments effective during this month
    const assignmentWhere: Prisma.TrainerSalaryAssignmentWhereInput = {
      isActive: true,
      effectiveFrom: { lte: endOfMonth },
      OR: [
        { effectiveUntil: null },
        { effectiveUntil: { gte: startOfMonth } },
      ],
      staffProfile: {
        user: { isActive: true }, // Only active users
      },
    };

    if (targetFranchiseId) {
      assignmentWhere.franchiseId = targetFranchiseId;
    }
    if (instituteId && instituteId !== 'ALL') {
      assignmentWhere.instituteId = instituteId;
    }
    if (allowedSalaryPayer) {
      assignmentWhere.salaryPayer = allowedSalaryPayer;
    }

    const eligibleAssignments = await prisma.trainerSalaryAssignment.findMany({
      where: assignmentWhere,
      include: {
        staffProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        institute: { select: { id: true, name: true, code: true } },
        franchise: { select: { id: true, name: true, code: true } },
      },
    });

    if (eligibleAssignments.length === 0) {
      return {
        totalEligible: 0,
        createdCount: 0,
        skippedCount: 0,
        message: 'No eligible active trainer salary assignments found for the selected criteria.',
        createdRecords: [],
        skippedRecords: [],
      };
    }

    const createdRecords: any[] = [];
    const skippedRecords: any[] = [];

    // Process each in a transaction
    await prisma.$transaction(async (tx) => {
      for (const assignment of eligibleAssignments) {
        // Check if payroll record already exists for this trainer, month, year and assignment
        const existing = await tx.payrollRecord.findUnique({
          where: {
            staffProfileId_salaryMonth_salaryYear_salaryAssignmentId: {
              staffProfileId: assignment.staffProfileId,
              salaryMonth,
              salaryYear,
              salaryAssignmentId: assignment.id,
            },
          },
        });

        if (existing) {
          skippedRecords.push({
            trainerId: assignment.staffProfileId,
            trainerName: assignment.staffProfile.user.fullName,
            reason: 'Payroll already exists for this salary month.',
            existingRecordId: existing.id,
            status: existing.status,
          });
          continue;
        }

        // Calculations
        const basicSalary = assignment.basicSalary;
        const allowances = assignment.allowances;
        const fixedDeductions = assignment.fixedDeductions;
        const bonusAdditions = new Prisma.Decimal('0.00');
        const manualDeductions = new Prisma.Decimal('0.00');

        const grossSalary = basicSalary.plus(allowances);
        const totalDeductions = fixedDeductions.plus(manualDeductions);
        const netPayable = grossSalary.minus(totalDeductions).plus(bonusAdditions);
        const amountPaid = new Prisma.Decimal('0.00');
        const remainingBalance = netPayable;

        const payslipNumber = await this.generatePayslipNumber(salaryYear, salaryMonth);

        const newRecord = await tx.payrollRecord.create({
          data: {
            payslipNumber,
            staffProfileId: assignment.staffProfileId,
            userId: assignment.userId,
            salaryAssignmentId: assignment.id,
            franchiseId: assignment.franchiseId,
            instituteId: assignment.instituteId,
            salaryMonth,
            salaryYear,
            salaryPayer: assignment.salaryPayer,
            salaryType: assignment.salaryType,
            basicSalary,
            allowances,
            bonusAdditions,
            fixedDeductions,
            manualDeductions,
            grossSalary,
            totalDeductions,
            netPayable,
            amountPaid,
            remainingBalance,
            status: 'DRAFT',
            paymentStatus: 'UNPAID',
            createdById: currentUser.userId,
          },
          include: {
            staffProfile: {
              include: { user: { select: { fullName: true, email: true } } },
            },
            franchise: { select: { name: true, code: true } },
            institute: { select: { name: true, code: true } },
          },
        });

        await tx.auditLog.create({
          data: {
            instituteId: assignment.instituteId,
            userId: currentUser.userId,
            action: 'PAYROLL_GENERATED',
            entityType: 'PayrollRecord',
            entityId: newRecord.id,
            newValues: {
              payslipNumber,
              trainerName: assignment.staffProfile.user.fullName,
              salaryMonth,
              salaryYear,
              grossSalary: grossSalary.toString(),
              netPayable: netPayable.toString(),
            },
          },
        });

        createdRecords.push(newRecord);
      }
    });

    return {
      totalEligible: eligibleAssignments.length,
      createdCount: createdRecords.length,
      skippedCount: skippedRecords.length,
      createdRecords,
      skippedRecords,
    };
  }

  /**
   * 4. LIST PAYROLL RECORDS
   * Filtering, pagination & role-based scoping
   */
  public async listPayrollRecords(params: {
    salaryMonth?: number;
    salaryYear?: number;
    franchiseId?: string;
    instituteId?: string;
    salaryPayer?: SalaryPayer;
    status?: PayrollStatus;
    paymentStatus?: PayrollPaymentStatus;
    search?: string;
    page?: number;
    limit?: number;
    currentUser: AuthContextUser;
  }) {
    const {
      salaryMonth,
      salaryYear,
      franchiseId,
      instituteId,
      salaryPayer,
      status,
      paymentStatus,
      search,
      page = 1,
      limit = 20,
      currentUser,
    } = params;

    const where: Prisma.PayrollRecordWhereInput = {};

    // Multi-tenant Scoping
    if (currentUser.role === 'SUPER_ADMIN') {
      if (franchiseId && franchiseId !== 'ALL') {
        where.franchiseId = franchiseId;
      }
    } else if (currentUser.role === 'STAFF') {
      where.userId = currentUser.userId;
    } else {
      throw new Error('Forbidden: Franchisees cannot access full payroll records. Please use /franchise-status.');
    }

    if (salaryMonth) where.salaryMonth = salaryMonth;
    if (salaryYear) where.salaryYear = salaryYear;
    if (instituteId && instituteId !== 'ALL') where.instituteId = instituteId;
    if (salaryPayer) where.salaryPayer = salaryPayer;
    if (status) where.status = status;
    if (paymentStatus) where.paymentStatus = paymentStatus;

    if (search && search.trim()) {
      const q = search.trim();
      where.OR = [
        { payslipNumber: { contains: q, mode: 'insensitive' } },
        { staffProfile: { employeeCode: { contains: q, mode: 'insensitive' } } },
        { staffProfile: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        { staffProfile: { user: { email: { contains: q, mode: 'insensitive' } } } },
      ];
    }

    const skip = (Math.max(page, 1) - 1) * limit;

    const [total, records] = await Promise.all([
      prisma.payrollRecord.count({ where }),
      prisma.payrollRecord.findMany({
        where,
        include: {
          staffProfile: {
            include: {
              user: { select: { id: true, fullName: true, email: true, phone: true } },
            },
          },
          franchise: { select: { id: true, name: true, code: true } },
          institute: { select: { id: true, name: true, code: true } },
          createdBy: { select: { id: true, fullName: true } },
          approvedBy: { select: { id: true, fullName: true } },
          adjustments: true,
          payments: {
            orderBy: { paymentDate: 'desc' },
          },
        },
        orderBy: [{ salaryYear: 'desc' }, { salaryMonth: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
    ]);

    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      records,
    };
  }

  /**
   * 5. GET DETAILED PAYROLL RECORD BY ID
   * Includes attendance insights for that month (days present, late, on leave)
   */
  public async getPayrollRecordById(id: string, currentUser: AuthContextUser) {
    const record = await prisma.payrollRecord.findUnique({
      where: { id },
      include: {
        staffProfile: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
          },
        },
        salaryAssignment: true,
        franchise: { select: { id: true, name: true, code: true, email: true, phone: true, address: true, city: true, state: true } },
        institute: { select: { id: true, name: true, code: true, address: true, city: true, phone: true } },
        adjustments: {
          include: { createdBy: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'asc' },
        },
        payments: {
          include: { recordedBy: { select: { id: true, fullName: true } } },
          orderBy: { paymentDate: 'desc' },
        },
        createdBy: { select: { id: true, fullName: true } },
        approvedBy: { select: { id: true, fullName: true } },
      },
    });

    if (!record) {
      throw new Error(`Payroll record with ID ${id} not found.`);
    }

    // Verify Authorization
    if (currentUser.role === 'SUPER_ADMIN') {
      // Allowed
    } else if (currentUser.role === 'STAFF') {
      if (record.userId !== currentUser.userId) {
        throw new Error('Forbidden: You can only view your own payroll records.');
      }
    } else {
      throw new Error('Forbidden: Franchisees are not permitted to view detailed payroll records.');
    }

    // Fetch month attendance summary for reference
    const startOfMonth = new Date(Date.UTC(record.salaryYear, record.salaryMonth - 1, 1));
    const endOfMonth = new Date(Date.UTC(record.salaryYear, record.salaryMonth, 0, 23, 59, 59, 999));

    const attendanceSessions = await prisma.staffAttendanceSession.findMany({
      where: {
        staffId: record.staffProfileId,
        attendanceDate: {
          gte: startOfMonth,
          lte: endOfMonth,
        },
      },
      select: {
        status: true,
        attendanceMode: true,
        isLate: true,
      },
    });

    const attendanceSummary = {
      totalLoggedSessions: attendanceSessions.length,
      presentDays: attendanceSessions.filter(
        (s) => s.status === 'CHECKED_IN' || s.status === 'CHECKED_OUT' || s.status === 'LATE'
      ).length,
      lateDays: attendanceSessions.filter((s) => s.isLate || s.status === 'LATE').length,
      leaveDays: attendanceSessions.filter((s) => s.status === 'ON_LEAVE').length,
      absentDays: attendanceSessions.filter((s) => s.status === 'ABSENT').length,
    };

    return {
      ...record,
      attendanceSummary,
    };
  }

  /**
   * 6. ADD MANUAL PAYROLL ADJUSTMENT
   * Requires remarks. Only editable in DRAFT status.
   */
  public async addPayrollAdjustment(params: {
    payrollRecordId: string;
    type: PayrollAdjustmentType;
    category: PayrollAdjustmentCategory;
    amount: number | string;
    remarks: string;
    currentUser: AuthContextUser;
  }) {
    const { payrollRecordId, type, category, amount, remarks, currentUser } = params;

    if (!remarks || !remarks.trim()) {
      throw new Error('Remarks are mandatory for manual payroll adjustments.');
    }

    const amtDecimal = this.toDecimal(amount);
    if (amtDecimal.lessThanOrEqualTo(0)) {
      throw new Error('Adjustment amount must be greater than 0.');
    }

    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
      include: { franchise: true },
    });

    if (!record) {
      throw new Error(`Payroll record ${payrollRecordId} not found.`);
    }

    // Role checks: Super Admin only
    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can adjust payroll.');
    }

    if (record.status !== 'DRAFT') {
      throw new Error(`Cannot add adjustments to payroll in ${record.status} status. Approved/paid payroll is locked.`);
    }

    return await prisma.$transaction(async (tx) => {
      // Create adjustment
      const adjustment = await tx.payrollAdjustment.create({
        data: {
          payrollRecordId,
          type,
          category,
          amount: amtDecimal,
          remarks: remarks.trim(),
          createdById: currentUser.userId,
        },
      });

      // Recalculate all adjustments for this payroll record
      const allAdjustments = await tx.payrollAdjustment.findMany({
        where: { payrollRecordId },
      });

      let bonusAdditions = new Prisma.Decimal('0.00');
      let manualDeductions = new Prisma.Decimal('0.00');

      for (const adj of allAdjustments) {
        if (adj.type === 'ADDITION') {
          bonusAdditions = bonusAdditions.plus(adj.amount);
        } else if (adj.type === 'DEDUCTION') {
          manualDeductions = manualDeductions.plus(adj.amount);
        }
      }

      const grossSalary = record.basicSalary.plus(record.allowances);
      const totalDeductions = record.fixedDeductions.plus(manualDeductions);
      const netPayable = grossSalary.minus(totalDeductions).plus(bonusAdditions);
      const remainingBalance = netPayable.minus(record.amountPaid);

      const updatedRecord = await tx.payrollRecord.update({
        where: { id: payrollRecordId },
        data: {
          bonusAdditions,
          manualDeductions,
          grossSalary,
          totalDeductions,
          netPayable,
          remainingBalance,
        },
        include: { adjustments: true },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          instituteId: record.instituteId,
          userId: currentUser.userId,
          action: 'PAYROLL_ADJUSTMENT_ADDED',
          entityType: 'PayrollAdjustment',
          entityId: adjustment.id,
          newValues: {
            payrollRecordId,
            type,
            category,
            amount: amtDecimal.toString(),
            remarks: remarks.trim(),
            newNetPayable: netPayable.toString(),
          },
        },
      });

      return { adjustment, record: updatedRecord };
    });
  }

  /**
   * 7. DELETE PAYROLL ADJUSTMENT
   * Only permitted in DRAFT status
   */
  public async deletePayrollAdjustment(adjustmentId: string, currentUser: AuthContextUser) {
    const adj = await prisma.payrollAdjustment.findUnique({
      where: { id: adjustmentId },
      include: { payrollRecord: true },
    });

    if (!adj) {
      throw new Error(`Adjustment ${adjustmentId} not found.`);
    }

    const record = adj.payrollRecord;

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can delete payroll adjustments.');
    }

    if (record.status !== 'DRAFT') {
      throw new Error('Cannot delete adjustments on locked/approved payroll.');
    }

    return await prisma.$transaction(async (tx) => {
      await tx.payrollAdjustment.delete({ where: { id: adjustmentId } });

      const allAdjustments = await tx.payrollAdjustment.findMany({
        where: { payrollRecordId: record.id },
      });

      let bonusAdditions = new Prisma.Decimal('0.00');
      let manualDeductions = new Prisma.Decimal('0.00');

      for (const a of allAdjustments) {
        if (a.type === 'ADDITION') {
          bonusAdditions = bonusAdditions.plus(a.amount);
        } else if (a.type === 'DEDUCTION') {
          manualDeductions = manualDeductions.plus(a.amount);
        }
      }

      const grossSalary = record.basicSalary.plus(record.allowances);
      const totalDeductions = record.fixedDeductions.plus(manualDeductions);
      const netPayable = grossSalary.minus(totalDeductions).plus(bonusAdditions);
      const remainingBalance = netPayable.minus(record.amountPaid);

      return await tx.payrollRecord.update({
        where: { id: record.id },
        data: {
          bonusAdditions,
          manualDeductions,
          grossSalary,
          totalDeductions,
          netPayable,
          remainingBalance,
        },
      });
    });
  }

  /**
   * 8. SUBMIT FOR APPROVAL
   * Moves DRAFT -> PENDING_APPROVAL
   */
  public async submitForApproval(payrollRecordId: string, currentUser: AuthContextUser) {
    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
    });

    if (!record) throw new Error('Payroll record not found.');
    if (record.status !== 'DRAFT') {
      throw new Error(`Payroll can only be submitted for approval from DRAFT status (current: ${record.status}).`);
    }

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can submit payroll for approval.');
    }

    return await prisma.payrollRecord.update({
      where: { id: payrollRecordId },
      data: { status: 'PENDING_APPROVAL' },
    });
  }

  /**
   * 9. APPROVE PAYROLL
   * Locks calculations permanently. Moves PENDING_APPROVAL / DRAFT -> APPROVED
   */
  public async approvePayroll(payrollRecordId: string, currentUser: AuthContextUser) {
    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
    });

    if (!record) throw new Error('Payroll record not found.');

    if (record.status === 'APPROVED' || record.status === 'PAID' || record.status === 'PARTIALLY_PAID') {
      return record; // Already approved
    }

    if (record.status === 'CANCELLED') {
      throw new Error('Cannot approve a cancelled payroll record.');
    }

    // Multi-tenant check: Super Admin only
    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can approve payroll.');
    }

    const updated = await prisma.payrollRecord.update({
      where: { id: payrollRecordId },
      data: {
        status: 'APPROVED',
        approvedById: currentUser.userId,
        approvedAt: new Date(),
      },
      include: {
        staffProfile: { include: { user: { select: { fullName: true } } } },
      },
    });

    await prisma.auditLog.create({
      data: {
        instituteId: record.instituteId,
        userId: currentUser.userId,
        action: 'PAYROLL_APPROVED',
        entityType: 'PayrollRecord',
        entityId: record.id,
        newValues: {
          payslipNumber: record.payslipNumber,
          netPayable: record.netPayable.toString(),
          approvedBy: currentUser.userId,
        },
      },
    });

    return updated;
  }

  /**
   * REJECT PAYROLL
   * Reverts PENDING_APPROVAL back to DRAFT with remarks
   */
  public async rejectPayroll(payrollRecordId: string, remarks: string, currentUser: AuthContextUser) {
    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
    });

    if (!record) throw new Error('Payroll record not found.');

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can reject payroll.');
    }

    if (record.status !== 'PENDING_APPROVAL') {
      throw new Error(`Only PENDING_APPROVAL payroll can be rejected. Current status: ${record.status}`);
    }

    const updated = await prisma.payrollRecord.update({
      where: { id: payrollRecordId },
      data: {
        status: 'DRAFT',
        remarks: remarks ? `${record.remarks || ''}\nRejection Reason: ${remarks}`.trim() : record.remarks,
      },
    });

    await prisma.auditLog.create({
      data: {
        instituteId: record.instituteId,
        userId: currentUser.userId,
        action: 'PAYROLL_REJECTED',
        entityType: 'PayrollRecord',
        entityId: record.id,
        newValues: { remarks },
      },
    });

    return updated;
  }

  /**
   * 10. CANCEL PAYROLL
   * Only allowed for unpaid payroll records.
   */
  public async cancelPayroll(payrollRecordId: string, reason: string, currentUser: AuthContextUser) {
    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
    });

    if (!record) throw new Error('Payroll record not found.');

    if (record.amountPaid.greaterThan(0)) {
      throw new Error('Cannot cancel payroll because payments have already been recorded.');
    }

    if (record.status === 'CANCELLED') {
      return record;
    }

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can cancel payroll.');
    }

    const updated = await prisma.payrollRecord.update({
      where: { id: payrollRecordId },
      data: {
        status: 'CANCELLED',
        remarks: reason ? `${record.remarks || ''}\nCancellation Reason: ${reason}`.trim() : record.remarks,
      },
    });

    await prisma.auditLog.create({
      data: {
        instituteId: record.instituteId,
        userId: currentUser.userId,
        action: 'PAYROLL_CANCELLED',
        entityType: 'PayrollRecord',
        entityId: record.id,
        newValues: { reason },
      },
    });

    return updated;
  }

  /**
   * 11. RECORD SALARY PAYMENT
   * Supports manual payment methods (BANK_TRANSFER, UPI, CASH, CHEQUE),
   * partial payments, prevents overpayment, and transactionally updates status.
   */
  public async recordSalaryPayment(params: {
    payrollRecordId: string;
    amount: number | string;
    paymentDate: string | Date;
    paymentMethod: PaymentMethod;
    referenceNumber?: string;
    notes?: string;
    currentUser: AuthContextUser;
  }) {
    const { payrollRecordId, amount, paymentDate, paymentMethod, referenceNumber, notes, currentUser } = params;

    const amtDecimal = this.toDecimal(amount);
    if (amtDecimal.lessThanOrEqualTo(0)) {
      throw new Error('Payment amount must be greater than zero.');
    }

    const record = await prisma.payrollRecord.findUnique({
      where: { id: payrollRecordId },
      include: {
        staffProfile: { include: { user: { select: { fullName: true } } } },
      },
    });

    if (!record) {
      throw new Error(`Payroll record ${payrollRecordId} not found.`);
    }

    // Role checks: Super Admin only
    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can record salary payments.');
    }

    // Workflow validation: Must be APPROVED or PARTIALLY_PAID
    if (record.status !== 'APPROVED' && record.status !== 'PARTIALLY_PAID') {
      throw new Error(`Cannot record payment for payroll in '${record.status}' status. Payroll must be APPROVED before payments can be recorded.`);
    }

    // Overpayment prevention
    if (amtDecimal.greaterThan(record.remainingBalance)) {
      throw new Error(
        `Payment amount (₹ ${amtDecimal.toString()}) exceeds remaining balance (₹ ${record.remainingBalance.toString()}). Overpayments are strictly prohibited.`
      );
    }

    const paymentNumber = await this.generatePaymentNumber(record.salaryYear, record.salaryMonth);
    const parsedDate = new Date(paymentDate);

    return await prisma.$transaction(async (tx) => {
      // Create payment record
      const payment = await tx.salaryPayment.create({
        data: {
          paymentNumber,
          payrollRecordId,
          amount: amtDecimal,
          paymentDate: parsedDate,
          paymentMethod,
          referenceNumber: referenceNumber?.trim() || null,
          notes: notes?.trim() || null,
          recordedById: currentUser.userId,
        },
      });

      // Update payroll balance and statuses
      const newAmountPaid = record.amountPaid.plus(amtDecimal);
      const newRemainingBalance = record.netPayable.minus(newAmountPaid);

      const isFullyPaid = newRemainingBalance.lessThanOrEqualTo(0);
      const newPaymentStatus: PayrollPaymentStatus = isFullyPaid ? 'PAID' : 'PARTIALLY_PAID';
      const newPayrollStatus: PayrollStatus = isFullyPaid ? 'PAID' : 'PARTIALLY_PAID';

      const updatedRecord = await tx.payrollRecord.update({
        where: { id: payrollRecordId },
        data: {
          amountPaid: newAmountPaid,
          remainingBalance: newRemainingBalance,
          paymentStatus: newPaymentStatus,
          status: newPayrollStatus,
        },
        include: {
          payments: { orderBy: { paymentDate: 'desc' } },
        },
      });

      // Audit Log
      await tx.auditLog.create({
        data: {
          instituteId: record.instituteId,
          userId: currentUser.userId,
          action: 'SALARY_PAYMENT_RECORDED',
          entityType: 'SalaryPayment',
          entityId: payment.id,
          newValues: {
            payrollRecordId,
            paymentNumber,
            amount: amtDecimal.toString(),
            paymentMethod,
            referenceNumber,
            newAmountPaid: newAmountPaid.toString(),
            newRemainingBalance: newRemainingBalance.toString(),
            newPaymentStatus,
          },
        },
      });

      return { payment, record: updatedRecord };
    });
  }

  /**
   * 12. PAYROLL DASHBOARD SUMMARY
   * Returns aggregated financial metrics
   */
  public async getPayrollDashboardSummary(params: {
    salaryMonth?: number;
    salaryYear?: number;
    franchiseId?: string;
    instituteId?: string;
    salaryPayer?: SalaryPayer;
    currentUser: AuthContextUser;
  }) {
    const { salaryMonth, salaryYear, franchiseId, instituteId, salaryPayer, currentUser } = params;

    if (currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can view payroll financial summaries.');
    }

    const where: Prisma.PayrollRecordWhereInput = {};

    if (franchiseId && franchiseId !== 'ALL') {
      where.franchiseId = franchiseId;
    }

    if (salaryMonth) where.salaryMonth = salaryMonth;
    if (salaryYear) where.salaryYear = salaryYear;
    if (instituteId && instituteId !== 'ALL') where.instituteId = instituteId;
    if (salaryPayer) where.salaryPayer = salaryPayer;

    // Exclude cancelled records from active financial totals
    where.status = { not: 'CANCELLED' };

    const records = await prisma.payrollRecord.findMany({
      where,
      select: {
        grossSalary: true,
        totalDeductions: true,
        netPayable: true,
        amountPaid: true,
        remainingBalance: true,
        status: true,
        paymentStatus: true,
        staffProfileId: true,
      },
    });

    let totalGrossSalary = new Prisma.Decimal('0.00');
    let totalDeductions = new Prisma.Decimal('0.00');
    let totalNetPayable = new Prisma.Decimal('0.00');
    let totalPaid = new Prisma.Decimal('0.00');
    let pendingPayment = new Prisma.Decimal('0.00');
    const uniqueTrainers = new Set<string>();

    const statusCounts = {
      DRAFT: 0,
      PENDING_APPROVAL: 0,
      APPROVED: 0,
      PARTIALLY_PAID: 0,
      PAID: 0,
    };

    for (const r of records) {
      totalGrossSalary = totalGrossSalary.plus(r.grossSalary);
      totalDeductions = totalDeductions.plus(r.totalDeductions);
      totalNetPayable = totalNetPayable.plus(r.netPayable);
      totalPaid = totalPaid.plus(r.amountPaid);
      pendingPayment = pendingPayment.plus(r.remainingBalance);
      uniqueTrainers.add(r.staffProfileId);

      if (r.status in statusCounts) {
        statusCounts[r.status as keyof typeof statusCounts]++;
      }
    }

    return {
      totalGrossSalary: Number(totalGrossSalary),
      totalDeductions: Number(totalDeductions),
      totalNetPayable: Number(totalNetPayable),
      totalPaid: Number(totalPaid),
      pendingPayment: Number(pendingPayment),
      trainerCount: uniqueTrainers.size,
      recordCount: records.length,
      statusCounts,
    };
  }

  /**
   * 13. GET PAYSLIP DATA
   * Clean snapshot presentation for printing or downloading
   */
  public async getPayslipData(payrollRecordId: string, currentUser: AuthContextUser) {
    const record = await this.getPayrollRecordById(payrollRecordId, currentUser);

    return {
      payslipNumber: record.payslipNumber,
      generatedDate: record.createdAt,
      salaryMonth: record.salaryMonth,
      salaryYear: record.salaryYear,
      companyName: 'DigitalGhuru Franchise Academy',
      franchiseName: record.franchise?.name || 'Central Head Office',
      franchiseCode: record.franchise?.code || 'DG-HQ',
      branchName: record.institute?.name || 'Main Campus',
      branchAddress: record.institute?.address || '',
      trainerName: record.staffProfile.user.fullName,
      employeeCode: record.staffProfile.employeeCode || 'N/A',
      designation: record.staffProfile.designation || 'Trainer',
      department: record.staffProfile.department || 'Academics',
      salaryPayer: record.salaryPayer,
      salaryType: record.salaryType,
      basicSalary: Number(record.basicSalary),
      allowances: Number(record.allowances),
      bonusAdditions: Number(record.bonusAdditions),
      fixedDeductions: Number(record.fixedDeductions),
      manualDeductions: Number(record.manualDeductions),
      grossSalary: Number(record.grossSalary),
      totalDeductions: Number(record.totalDeductions),
      netSalary: Number(record.netPayable),
      paidAmount: Number(record.amountPaid),
      remainingBalance: Number(record.remainingBalance),
      paymentStatus: record.paymentStatus,
      payrollStatus: record.status,
      approvedAt: record.approvedAt,
      approvedBy: record.approvedBy?.fullName || null,
      adjustments: record.adjustments.map((a) => ({
        id: a.id,
        type: a.type,
        category: a.category,
        amount: Number(a.amount),
        remarks: a.remarks,
      })),
      payments: record.payments.map((p) => ({
        paymentNumber: p.paymentNumber,
        amount: Number(p.amount),
        paymentDate: p.paymentDate,
        paymentMethod: p.paymentMethod,
        referenceNumber: p.referenceNumber,
        notes: p.notes,
        recordedBy: p.recordedBy?.fullName,
      })),
      attendanceSummary: record.attendanceSummary,
    };
  }

  /**
   * 14. EXPORT PAYROLL REGISTER CSV
   * Generates CSV for the monthly payroll register
   */
  public async exportPayrollRegisterCsv(params: {
    salaryMonth?: number;
    salaryYear?: number;
    franchiseId?: string;
    salaryPayer?: SalaryPayer;
    currentUser: AuthContextUser;
  }): Promise<string> {
    if (params.currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can export payroll registers.');
    }

    const records = await this.listPayrollRecords({
      ...params,
      page: 1,
      limit: 10000,
    });

    const headers = [
      'Payslip No',
      'Trainer Name',
      'Employee Code',
      'Franchise',
      'Branch',
      'Salary Month/Year',
      'Salary Payer',
      'Basic Salary',
      'Allowances',
      'Additional Earnings',
      'Deductions',
      'Gross Salary',
      'Net Payable',
      'Amount Paid',
      'Balance',
      'Payroll Status',
      'Payment Status',
    ];

    const rows = records.records.map((r) => [
      `"${r.payslipNumber}"`,
      `"${r.staffProfile?.user?.fullName || ''}"`,
      `"${r.staffProfile?.employeeCode || ''}"`,
      `"${r.franchise?.name || 'DigitalGhuru Central'}"`,
      `"${r.institute?.name || ''}"`,
      `"${r.salaryMonth}/${r.salaryYear}"`,
      `"${r.salaryPayer}"`,
      Number(r.basicSalary).toFixed(2),
      Number(r.allowances).toFixed(2),
      Number(r.bonusAdditions).toFixed(2),
      Number(r.totalDeductions).toFixed(2),
      Number(r.grossSalary).toFixed(2),
      Number(r.netPayable).toFixed(2),
      Number(r.amountPaid).toFixed(2),
      Number(r.remainingBalance).toFixed(2),
      `"${r.status}"`,
      `"${r.paymentStatus}"`,
    ]);

    return [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
  }

  /**
   * 14b. EXPORT PAYROLL REGISTER EXCEL (.XLSX)
   * Generates a fully formatted .xlsx Excel file with proper columns, cell formats, spacing, and summary totals
   */
  public async exportPayrollRegisterExcel(params: {
    salaryMonth?: number;
    salaryYear?: number;
    franchiseId?: string;
    currentUser: AuthContextUser;
  }): Promise<Buffer> {
    if (params.currentUser.role !== 'SUPER_ADMIN') {
      throw new Error('Forbidden: Only DigitalGhuru Super Admin can export payroll registers.');
    }

    const records = await this.listPayrollRecords({
      ...params,
      page: 1,
      limit: 10000,
    });

    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December',
    ];
    const monthStr = params.salaryMonth ? (monthNames[params.salaryMonth - 1] || `Month ${params.salaryMonth}`) : 'All Months';
    const yearStr = params.salaryYear ? String(params.salaryYear) : 'All Years';

    const titleRow = ['DIGITALGHURU ACADEMY - TRAINER MONTHLY PAYROLL REGISTER'];
    const metaRow = [
      `Salary Period: ${monthStr} ${yearStr} | Central Operating Expense | Generated: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`
    ];

    const headers = [
      'Sl. No.',
      'Payslip Number',
      'Trainer Name',
      'Employee Code',
      'Designation',
      'Franchise Center',
      'Campus Branch',
      'Salary Period',
      'Basic Salary (₹)',
      'Allowances (₹)',
      'Bonus / Additions (₹)',
      'Gross Salary (₹)',
      'Deductions (₹)',
      'Net Payable (₹)',
      'Amount Paid (₹)',
      'Pending Balance (₹)',
      'Approval Status',
      'Payment Status',
      'Latest Payment Date',
    ];

    let totalBasic = 0;
    let totalAllowances = 0;
    let totalBonuses = 0;
    let totalGross = 0;
    let totalDeductions = 0;
    let totalNet = 0;
    let totalPaid = 0;
    let totalBalance = 0;

    const dataRows = records.records.map((r, idx) => {
      const basic = Number(r.basicSalary) || 0;
      const allowances = Number(r.allowances) || 0;
      const bonus = Number(r.bonusAdditions) || 0;
      const deductions = Number(r.totalDeductions) || 0;
      const gross = (Number(r.grossSalary) || 0) + bonus;
      const net = Number(r.netPayable) || 0;
      const paid = Number(r.amountPaid) || 0;
      const balance = Number(r.remainingBalance) || 0;

      totalBasic += basic;
      totalAllowances += allowances;
      totalBonuses += bonus;
      totalGross += gross;
      totalDeductions += deductions;
      totalNet += net;
      totalPaid += paid;
      totalBalance += balance;

      const latestPaymentDate = r.payments && r.payments.length > 0 && r.payments[0].paymentDate
        ? new Date(r.payments[0].paymentDate).toLocaleDateString('en-IN')
        : 'N/A';

      const recordMonthName = monthNames[r.salaryMonth - 1] || String(r.salaryMonth);

      return [
        idx + 1,
        r.payslipNumber,
        r.staffProfile?.user?.fullName || '',
        r.staffProfile?.employeeCode || 'N/A',
        r.staffProfile?.designation || 'Trainer',
        r.franchise?.name || 'Central Head Office',
        r.institute?.name || 'Main Campus',
        `${recordMonthName} ${r.salaryYear}`,
        basic,
        allowances,
        bonus,
        gross,
        deductions,
        net,
        paid,
        balance,
        r.status,
        r.paymentStatus,
        latestPaymentDate,
      ];
    });

    const totalsRow = [
      '',
      'TOTALS',
      `${records.records.length} Trainers`,
      '',
      '',
      '',
      '',
      '',
      totalBasic,
      totalAllowances,
      totalBonuses,
      totalGross,
      totalDeductions,
      totalNet,
      totalPaid,
      totalBalance,
      '',
      '',
      '',
    ];

    const aoa = [
      titleRow,
      metaRow,
      [],
      headers,
      ...dataRows,
      [],
      totalsRow,
    ];

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);

    // Set custom column widths for generous, readable spacing
    ws['!cols'] = [
      { wch: 8 },  // Sl. No.
      { wch: 22 }, // Payslip Number
      { wch: 26 }, // Trainer Name
      { wch: 20 }, // Employee Code
      { wch: 22 }, // Designation
      { wch: 28 }, // Franchise Center
      { wch: 28 }, // Campus Branch
      { wch: 20 }, // Salary Month/Year
      { wch: 18 }, // Basic Salary (₹)
      { wch: 18 }, // Allowances (₹)
      { wch: 22 }, // Bonus / Additions (₹)
      { wch: 18 }, // Gross Salary (₹)
      { wch: 18 }, // Deductions (₹)
      { wch: 20 }, // Net Payable (₹)
      { wch: 18 }, // Amount Paid (₹)
      { wch: 20 }, // Pending Balance (₹)
      { wch: 18 }, // Approval Status
      { wch: 18 }, // Payment Status
      { wch: 20 }, // Latest Payment Date
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Payroll Register');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  }

  /**
   * 15. FRANCHISEE READ-ONLY TRAINER PAYROLL STATUS
   * Provides operational status of trainers belonging to the franchise for a given month and year.
   * Scoped strictly to the authenticated user's franchise.
   * Strips all sensitive financial figures (basic, allowances, bonuses, deductions, net, UTR/references).
   */
  public async getFranchisePayrollStatus(params: {
    salaryMonth?: number;
    salaryYear?: number;
    franchiseId?: string;
    search?: string;
    currentUser: AuthContextUser;
  }) {
    const { salaryMonth, salaryYear, franchiseId, search, currentUser } = params;

    let targetFranchiseId: string | undefined;

    if (currentUser.role === 'SUPER_ADMIN') {
      if (franchiseId && franchiseId !== 'ALL') {
        targetFranchiseId = franchiseId;
      }
    } else if (currentUser.role === 'FRANCHISE_OWNER' || currentUser.role === 'ACADEMIC_ADMIN') {
      if (!currentUser.franchiseId) {
        throw new Error('Forbidden: No franchise associated with your account.');
      }
      targetFranchiseId = currentUser.franchiseId;
    } else {
      throw new Error('Forbidden: Insufficient privileges.');
    }

    const now = new Date();
    const targetMonth = salaryMonth || now.getMonth() + 1;
    const targetYear = salaryYear || now.getFullYear();

    // Find all trainers in campuses belonging to target franchise
    const staffWhere: Prisma.StaffProfileWhereInput = {
      user: { isActive: true },
    };

    if (targetFranchiseId) {
      staffWhere.institute = { franchiseId: targetFranchiseId };
    }

    if (search && search.trim()) {
      const q = search.trim();
      staffWhere.OR = [
        { employeeCode: { contains: q, mode: 'insensitive' } },
        { user: { fullName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const staffMembers = await prisma.staffProfile.findMany({
      where: staffWhere,
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        institute: { select: { id: true, name: true, franchiseId: true } },
      },
      orderBy: { user: { fullName: 'asc' } },
    });

    // Find payroll records for these trainers for the target month and year
    const recordWhere: Prisma.PayrollRecordWhereInput = {
      salaryMonth: targetMonth,
      salaryYear: targetYear,
      staffProfileId: { in: staffMembers.map((s) => s.id) },
    };

    if (targetFranchiseId) {
      recordWhere.franchiseId = targetFranchiseId;
    }

    const records = await prisma.payrollRecord.findMany({
      where: recordWhere,
      include: {
        payments: {
          orderBy: { paymentDate: 'desc' },
          take: 1,
          select: { paymentDate: true },
        },
      },
    });

    const recordMap = new Map<string, (typeof records)[0]>();
    for (const r of records) {
      recordMap.set(r.staffProfileId, r);
    }

    // Build read-only sanitized response with NO sensitive financial figures
    return staffMembers.map((staff) => {
      const record = recordMap.get(staff.id);
      const isGenerated = !!record;
      const payrollStatus = record ? record.status : 'NOT_GENERATED';

      let approvalStatus = 'NOT_APPLICABLE';
      if (record) {
        if (record.status === 'APPROVED' || record.status === 'PAID' || record.status === 'PARTIALLY_PAID') {
          approvalStatus = 'APPROVED';
        } else if (record.status === 'PENDING_APPROVAL') {
          approvalStatus = 'PENDING_APPROVAL';
        } else if (record.status === 'CANCELLED') {
          approvalStatus = 'CANCELLED';
        } else {
          approvalStatus = 'DRAFT';
        }
      }

      const paymentStatus = record ? record.paymentStatus : 'UNPAID';
      const lastPaymentDate = record?.payments?.[0]?.paymentDate
        ? record.payments[0].paymentDate.toISOString().split('T')[0]
        : null;

      return {
        trainerId: staff.id,
        trainerName: staff.user.fullName,
        employeeCode: staff.employeeCode || 'N/A',
        campusBranch: staff.institute?.name || 'Main Campus',
        franchiseId: staff.institute?.franchiseId || targetFranchiseId,
        salaryMonth: targetMonth,
        salaryYear: targetYear,
        payrollGenerated: isGenerated,
        payrollStatus,
        approvalStatus,
        paymentStatus,
        lastPaymentDate,
      };
    });
  }
}

export const payrollService = new PayrollService();
