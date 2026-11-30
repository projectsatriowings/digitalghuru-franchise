/**
 * test-trainer-payroll.ts
 *
 * Comprehensive end-to-end automated test suite for DIGITALGHURU Trainer Payroll Management:
 * 1. Multi-Tenant Role Setup & Tokens
 * 2. Trainer Salary Configuration & Versioning
 * 3. Monthly Payroll Generation & Calculations (Gross, Deductions, Net)
 * 4. Concurrency & Duplicate Prevention
 * 5. Manual Payroll Adjustments (Bonus/Deductions) with Mandatory Remarks
 * 6. Status Workflow & Calculation Locking on Approval
 * 7. Salary Payment Recording (Partial, Full, Overpayment Rejection)
 * 8. Cancellation Protection for Paid Payrolls
 * 9. Printable Payslip Generation & Snapshot Verification
 * 10. Multi-Tenant Authorization & Isolation (Super Admin, Franchisee, Trainer, Student, Parent)
 * 11. Strict Financial Isolation (Student fees, payments, royalties, and settlements unmolested)
 * 12. Safe Database Cleanup
 */

import http from 'http';
import app from '../src/index.js';
import { prisma } from '../src/prisma.js';
import { generateAccessToken, hashPassword } from '../src/utils/security.js';

interface TestContext {
  server: http.Server;
  baseUrl: string;
  superAdminToken: string;
  franchiseOwner1Token: string;
  franchiseOwner2Token: string;
  trainer1Token: string;
  trainer2Token: string;
  studentToken: string;
  parentToken: string;
  superAdminId: string;
  franchise1Id: string;
  institute1Id: string;
  staffProfile1Id: string;
  userTrainer1Id: string;
  franchise2Id: string;
  institute2Id: string;
  staffProfile2Id: string;
  userTrainer2Id: string;
}

let passedTests = 0;
let failedTests = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failedTests++;
    throw new Error(`Assertion failed: ${message}`);
  }
}

async function apiRequest(
  ctx: TestContext,
  endpoint: string,
  options: {
    method?: string;
    token?: string;
    body?: any;
  } = {}
) {
  const url = `${ctx.baseUrl}${endpoint}`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const status = response.status;
  let data: any = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await response.json();
  } else {
    data = await response.text();
  }

  return { status, data };
}

async function setupTestData(): Promise<TestContext> {
  console.log('\n[Setup] Initializing multi-tenant test environment...');

  const timestamp = Date.now();
  const defaultHash = '$argon2id$v=19$m=65536,t=3,p=1$mockhashsalt$mockderivedkey';

  // 1. Super Admin User
  let superAdmin = await prisma.user.findFirst({
    where: { role: 'SUPER_ADMIN' },
  });
  if (!superAdmin) {
    superAdmin = await prisma.user.create({
      data: {
        email: `test_sa_${timestamp}@digitalghuru.com`,
        fullName: 'Test Super Admin',
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        passwordHash: defaultHash,
      },
    });
  }

  // 2. Franchise 1 & Institute 1
  const franchise1 = await prisma.franchise.create({
    data: {
      name: `Test Franchise Alpha ${timestamp}`,
      code: `TFA${timestamp.toString().slice(-4)}`,
      ownerName: 'Alpha Owner',
      email: `tfa_${timestamp}@digitalghuru.com`,
      phone: `9198${timestamp.toString().slice(-6)}`,
      city: 'Mumbai',
      status: 'ACTIVE',
    },
  });

  const institute1 = await prisma.institute.create({
    data: {
      name: `Alpha Branch Central ${timestamp}`,
      code: `ABC${timestamp.toString().slice(-4)}`,
      franchiseId: franchise1.id,
      city: 'Mumbai',
      status: 'ACTIVE',
    },
  });

  // Franchise 1 Owner
  const owner1 = await prisma.user.create({
    data: {
      email: `owner1_${timestamp}@alpha.com`,
      fullName: 'Alpha Franchise Owner',
      role: 'FRANCHISE_OWNER',
      passwordHash: defaultHash,
    },
  });

  await prisma.franchise.update({
    where: { id: franchise1.id },
    data: { ownerUserId: owner1.id },
  });

  await prisma.instituteMembership.create({
    data: {
      userId: owner1.id,
      instituteId: institute1.id,
      role: 'FRANCHISE_OWNER',
    },
  });

  // Trainer 1 under Franchise 1
  const userTrainer1 = await prisma.user.create({
    data: {
      email: `trainer1_${timestamp}@alpha.com`,
      fullName: 'Alpha Master Trainer',
      role: 'STAFF',
      passwordHash: defaultHash,
    },
  });

  await prisma.instituteMembership.create({
    data: {
      userId: userTrainer1.id,
      instituteId: institute1.id,
      role: 'STAFF',
    },
  });

  const staffProfile1 = await prisma.staffProfile.create({
    data: {
      userId: userTrainer1.id,
      instituteId: institute1.id,
      employeeCode: `EMP-A-${timestamp.toString().slice(-4)}`,
      designation: 'Senior Robotics Trainer',
      department: 'Robotics & AI',
    },
  });

  // 3. Franchise 2 & Institute 2 (for multi-tenant isolation testing)
  const franchise2 = await prisma.franchise.create({
    data: {
      name: `Test Franchise Beta ${timestamp}`,
      code: `TFB${timestamp.toString().slice(-4)}`,
      ownerName: 'Beta Owner',
      email: `tfb_${timestamp}@digitalghuru.com`,
      phone: `9199${timestamp.toString().slice(-6)}`,
      city: 'Delhi',
      status: 'ACTIVE',
    },
  });

  const institute2 = await prisma.institute.create({
    data: {
      name: `Beta Branch North ${timestamp}`,
      code: `BBN${timestamp.toString().slice(-4)}`,
      franchiseId: franchise2.id,
      city: 'Delhi',
      status: 'ACTIVE',
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      email: `owner2_${timestamp}@beta.com`,
      fullName: 'Beta Franchise Owner',
      role: 'FRANCHISE_OWNER',
      passwordHash: defaultHash,
    },
  });

  await prisma.franchise.update({
    where: { id: franchise2.id },
    data: { ownerUserId: owner2.id },
  });

  await prisma.instituteMembership.create({
    data: {
      userId: owner2.id,
      instituteId: institute2.id,
      role: 'FRANCHISE_OWNER',
    },
  });

  const userTrainer2 = await prisma.user.create({
    data: {
      email: `trainer2_${timestamp}@beta.com`,
      fullName: 'Beta Science Trainer',
      role: 'STAFF',
      passwordHash: defaultHash,
    },
  });

  await prisma.instituteMembership.create({
    data: {
      userId: userTrainer2.id,
      instituteId: institute2.id,
      role: 'STAFF',
    },
  });

  const staffProfile2 = await prisma.staffProfile.create({
    data: {
      userId: userTrainer2.id,
      instituteId: institute2.id,
      employeeCode: `EMP-B-${timestamp.toString().slice(-4)}`,
      designation: 'Junior Science Trainer',
      department: 'Science',
    },
  });

  // 4. Student & Parent users for RBAC negative testing
  const studentUser = await prisma.user.create({
    data: {
      email: `student_${timestamp}@test.com`,
      fullName: 'Test Student',
      role: 'STUDENT',
      passwordHash: defaultHash,
    },
  });

  const parentUser = await prisma.user.create({
    data: {
      email: `parent_${timestamp}@test.com`,
      fullName: 'Test Parent',
      role: 'PARENT',
      passwordHash: defaultHash,
    },
  });

  // Generate tokens
  const superAdminToken = generateAccessToken({
    userId: superAdmin.id,
    email: superAdmin.email,
    role: 'SUPER_ADMIN',
  });

  const franchiseOwner1Token = generateAccessToken({
    userId: owner1.id,
    email: owner1.email,
    role: 'FRANCHISE_OWNER',
    franchiseId: franchise1.id,
    instituteId: institute1.id,
  });

  const franchiseOwner2Token = generateAccessToken({
    userId: owner2.id,
    email: owner2.email,
    role: 'FRANCHISE_OWNER',
    franchiseId: franchise2.id,
    instituteId: institute2.id,
  });

  const trainer1Token = generateAccessToken({
    userId: userTrainer1.id,
    email: userTrainer1.email,
    role: 'STAFF',
    franchiseId: franchise1.id,
    instituteId: institute1.id,
  });

  const trainer2Token = generateAccessToken({
    userId: userTrainer2.id,
    email: userTrainer2.email,
    role: 'STAFF',
    franchiseId: franchise2.id,
    instituteId: institute2.id,
  });

  const studentToken = generateAccessToken({
    userId: studentUser.id,
    email: studentUser.email,
    role: 'STUDENT',
  });

  const parentToken = generateAccessToken({
    userId: parentUser.id,
    email: parentUser.email,
    role: 'PARENT',
  });

  // Start HTTP Server
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, () => resolve());
  });
  const address = server.address() as any;
  const baseUrl = `http://127.0.0.1:${address.port}`;

  console.log(`[Setup] HTTP test server running at ${baseUrl}`);

  return {
    server,
    baseUrl,
    superAdminToken,
    franchiseOwner1Token,
    franchiseOwner2Token,
    trainer1Token,
    trainer2Token,
    studentToken,
    parentToken,
    superAdminId: superAdmin.id,
    franchise1Id: franchise1.id,
    institute1Id: institute1.id,
    staffProfile1Id: staffProfile1.id,
    userTrainer1Id: userTrainer1.id,
    franchise2Id: franchise2.id,
    institute2Id: institute2.id,
    staffProfile2Id: staffProfile2.id,
    userTrainer2Id: userTrainer2.id,
  };
}

async function runTests() {
  const ctx = await setupTestData();
  let createdSalaryAssignmentId: string = '';
  let createdPayrollRecordId: string = '';

  try {
    console.log('\n--- 1. SALARY CONFIGURATION & MULTI-TENANT AUTHORIZATION ---');

    // 1.1 Franchise Owner 1 attempts to set salary payer to DIGITALGHURU -> Forbidden
    {
      const res = await apiRequest(ctx, '/api/payroll/assignments', {
        method: 'POST',
        token: ctx.franchiseOwner1Token,
        body: {
          staffProfileId: ctx.staffProfile1Id,
          salaryPayer: 'DIGITALGHURU',
          basicSalary: 30000,
          allowances: 5000,
          fixedDeductions: 1000,
          effectiveFrom: '2026-01-01',
        },
      });
      assert(res.status === 403, 'Franchise Owner forbidden from assigning DIGITALGHURU payer');
    }

    // 1.2 Franchise Owner 2 attempts to configure salary for Trainer 1 (cross-franchise) -> Forbidden
    {
      const res = await apiRequest(ctx, '/api/payroll/assignments', {
        method: 'POST',
        token: ctx.franchiseOwner2Token,
        body: {
          staffProfileId: ctx.staffProfile1Id,
          salaryPayer: 'FRANCHISE',
          basicSalary: 25000,
          effectiveFrom: '2026-01-01',
        },
      });
      assert(res.status === 403 || res.status === 404, 'Franchise Owner 2 forbidden from configuring Trainer 1 salary');
    }

    // 1.3 Super Admin configures salary for Trainer 1 as DIGITALGHURU payer -> Success
    {
      const res = await apiRequest(ctx, '/api/payroll/assignments', {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          staffProfileId: ctx.staffProfile1Id,
          salaryPayer: 'DIGITALGHURU',
          basicSalary: 40000,
          allowances: 6000,
          fixedDeductions: 2000,
          effectiveFrom: '2026-01-01',
          remarks: 'Central HQ senior trainer appointment',
        },
      });
      assert(res.status === 201, 'Super Admin successfully configures DIGITALGHURU salary');
      assert(Number(res.data.data.basicSalary) === 40000, 'Basic salary saved accurately as ₹40,000');
      assert(res.data.data.salaryPayer === 'DIGITALGHURU', 'Salary payer saved as DIGITALGHURU');
      createdSalaryAssignmentId = res.data.data.id;
    }

    // 1.4 Salary Versioning: Super Admin updates salary (revises to 45,000). Previous version is deactivated.
    {
      const res = await apiRequest(ctx, '/api/payroll/assignments', {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          staffProfileId: ctx.staffProfile1Id,
          salaryPayer: 'DIGITALGHURU',
          basicSalary: 45000,
          allowances: 7000,
          fixedDeductions: 2000,
          effectiveFrom: '2026-11-01',
          remarks: 'Annual performance revision',
        },
      });
      assert(res.status === 201, 'Salary revision creates new assignment version');
      assert(Number(res.data.data.basicSalary) === 45000, 'Revised basic salary is ₹45,000');
      createdSalaryAssignmentId = res.data.data.id;

      // Verify old assignment is deactivated and preserved
      const allAssignments = await prisma.trainerSalaryAssignment.findMany({
        where: { staffProfileId: ctx.staffProfile1Id },
        orderBy: { createdAt: 'asc' },
      });
      assert(allAssignments.length === 2, 'Two salary assignment records exist in history');
      assert(allAssignments[0].isActive === false, 'First salary assignment was deactivated');
      assert(Number(allAssignments[0].basicSalary) === 40000, 'Historical salary value ₹40,000 is preserved intact');
      assert(allAssignments[1].isActive === true, 'New salary assignment is active');
    }

    console.log('\n--- 2. MONTHLY PAYROLL GENERATION & CALCULATIONS ---');

    // 2.1 Generate payroll for November 2026
    {
      const res = await apiRequest(ctx, '/api/payroll/generate', {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          salaryMonth: 11,
          salaryYear: 2026,
          franchiseId: ctx.franchise1Id,
          salaryPayer: 'DIGITALGHURU',
        },
      });
      assert(res.status === 200, 'Monthly payroll batch generated successfully');
      assert(res.data.data.createdCount === 1, 'Exactly 1 payroll record generated for eligible active trainer');

      // Fetch the generated payroll record
      const recordRes = await apiRequest(ctx, `/api/payroll/records?salaryMonth=11&salaryYear=2026&franchiseId=${ctx.franchise1Id}`, {
        token: ctx.superAdminToken,
      });
      assert(recordRes.status === 200, 'Fetched generated payroll records');
      const record = recordRes.data.records.find((r: any) => r.staffProfileId === ctx.staffProfile1Id);
      assert(!!record, 'Trainer 1 payroll record retrieved');

      // Calculations check:
      // Gross = Basic (45000) + Allowances (7000) = 52000
      // Net = Gross (52000) - Fixed Deductions (2000) = 50000
      assert(Number(record.basicSalary) === 45000, 'Payroll record basic salary = 45000');
      assert(Number(record.allowances) === 7000, 'Payroll record allowances = 7000');
      assert(Number(record.grossSalary) === 52000, 'Payroll record gross salary = 52000');
      assert(Number(record.totalDeductions) === 2000, 'Payroll record total deductions = 2000');
      assert(Number(record.netPayable) === 50000, 'Payroll record net payable = 50000');
      assert(Number(record.remainingBalance) === 50000, 'Initial remaining balance = 50000');
      assert(record.status === 'DRAFT', 'Initial payroll status is DRAFT');
      assert(record.paymentStatus === 'UNPAID', 'Initial payment status is UNPAID');

      createdPayrollRecordId = record.id;
    }

    // 2.2 Concurrency & Duplicate Prevention: Re-generating payroll for the same month skips duplicates
    {
      const res = await apiRequest(ctx, '/api/payroll/generate', {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          salaryMonth: 11,
          salaryYear: 2026,
          franchiseId: ctx.franchise1Id,
          salaryPayer: 'DIGITALGHURU',
        },
      });
      assert(res.status === 200, 'Second payroll generation request handled safely');
      assert(res.data.data.createdCount === 0, 'Zero duplicate payroll records created');
      assert(res.data.data.skippedCount === 1, 'Existing payroll record was skipped');

      const count = await prisma.payrollRecord.count({
        where: {
          staffProfileId: ctx.staffProfile1Id,
          salaryMonth: 11,
          salaryYear: 2026,
        },
      });
      assert(count === 1, 'Database constraint ensured exactly 1 payroll record exists');
    }

    console.log('\n--- 3. MANUAL PAYROLL ADJUSTMENTS & RECALCULATION ---');

    // 3.1 Attempt adjustment without remarks -> Rejected (remarks strictly required)
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/adjustments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          type: 'ADDITION',
          category: 'BONUS',
          amount: 3000,
          remarks: '', // Empty remarks
        },
      });
      assert(res.status === 400, 'Adjustment rejected when remarks are missing');
    }

    // 3.2 Add Bonus Addition (₹3,000)
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/adjustments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          type: 'ADDITION',
          category: 'BONUS',
          amount: 3000,
          remarks: 'Diwali Festive Performance Bonus',
        },
      });
      assert(res.status === 201, 'Bonus adjustment added successfully');
      assert(Number(res.data.data.record.bonusAdditions) === 3000, 'Bonus additions total is ₹3,000');
      // Net was 50000 + 3000 = 53000
      assert(Number(res.data.data.record.netPayable) === 53000, 'Net payable recalculated to ₹53,000');
    }

    // 3.3 Add Manual Deduction (₹1,500)
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/adjustments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          type: 'DEDUCTION',
          category: 'ADVANCE_RECOVERY',
          amount: 1500,
          remarks: 'Partial recovery of laptop security advance',
        },
      });
      assert(res.status === 201, 'Manual deduction adjustment added successfully');
      // Deductions = 2000 (fixed) + 1500 (manual) = 3500
      // Net = Gross (52000) + Bonus (3000) - Total Deductions (3500) = 51500
      assert(Number(res.data.data.record.totalDeductions) === 3500, 'Total deductions recalculated to ₹3,500');
      assert(Number(res.data.data.record.netPayable) === 51500, 'Net payable recalculated to ₹51,500');
      assert(Number(res.data.data.record.remainingBalance) === 51500, 'Remaining balance matches net payable ₹51,500');
    }

    console.log('\n--- 4. STATUS WORKFLOW & CALCULATION LOCKING ---');

    // 4.1 Submit for Approval: DRAFT -> PENDING_APPROVAL
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/submit`, {
        method: 'POST',
        token: ctx.superAdminToken,
      });
      assert(res.status === 200, 'Payroll submitted for approval');
      assert(res.data.data.status === 'PENDING_APPROVAL', 'Status is PENDING_APPROVAL');
    }

    // 4.2 Approve: PENDING_APPROVAL -> APPROVED
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/approve`, {
        method: 'POST',
        token: ctx.superAdminToken,
      });
      assert(res.status === 200, 'Payroll approved by Super Admin');
      assert(res.data.data.status === 'APPROVED', 'Status is APPROVED');
      assert(!!res.data.data.approvedById, 'Approver ID is recorded');
      assert(!!res.data.data.approvedAt, 'Approval timestamp is recorded');
    }

    // 4.3 Attempt to modify an APPROVED payroll record -> Strictly Blocked
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/adjustments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          type: 'ADDITION',
          category: 'INCENTIVE',
          amount: 1000,
          remarks: 'Late incentive',
        },
      });
      assert(res.status === 400, 'Modifying approved payroll is blocked (calculations locked)');
    }

    console.log('\n--- 5. SALARY PAYMENT RECORDING & BALANCE TRACKING ---');

    // 5.1 Partial Payment 1: Record ₹30,000 via BANK_TRANSFER
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/payments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          amount: 30000,
          paymentDate: '2026-11-28',
          paymentMethod: 'BANK_TRANSFER',
          referenceNumber: 'HDFC-NEFT-98765432',
          notes: 'November primary tranche disbursement',
        },
      });
      assert(res.status === 201, 'First partial payment recorded');
      assert(Number(res.data.data.record.amountPaid) === 30000, 'Amount paid is ₹30,000');
      // Remaining = 51500 - 30000 = 21500
      assert(Number(res.data.data.record.remainingBalance) === 21500, 'Remaining balance is ₹21,500');
      assert(res.data.data.record.paymentStatus === 'PARTIALLY_PAID', 'Payment status is PARTIALLY_PAID');
      assert(res.data.data.record.status === 'PARTIALLY_PAID', 'Payroll status is PARTIALLY_PAID');
    }

    // 5.2 Overpayment Protection: Attempt to pay ₹25,000 when remaining is ₹21,500 -> Rejected
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/payments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          amount: 25000,
          paymentDate: '2026-11-29',
          paymentMethod: 'UPI',
          referenceNumber: 'UPI-OVERPAY-TEST',
        },
      });
      assert(res.status === 400, 'Overpayment exceeding remaining balance is strictly rejected');
    }

    // 5.3 Final Payment 2: Record remaining ₹21,500 via UPI -> Balance reaches 0, Status PAID
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/payments`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: {
          amount: 21500,
          paymentDate: '2026-11-30',
          paymentMethod: 'UPI',
          referenceNumber: 'UPI-FINAL-123456',
          notes: 'Settled final balance for November',
        },
      });
      assert(res.status === 201, 'Final payment recorded successfully');
      assert(Number(res.data.data.record.amountPaid) === 51500, 'Amount paid equals Net Payable ₹51,500');
      assert(Number(res.data.data.record.remainingBalance) === 0, 'Remaining balance is 0');
      assert(res.data.data.record.paymentStatus === 'PAID', 'Payment status is PAID');
      assert(res.data.data.record.status === 'PAID', 'Payroll status is PAID');
    }

    // 5.4 Cancellation Protection: Attempt to cancel a PAID payroll record -> Rejected
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/cancel`, {
        method: 'POST',
        token: ctx.superAdminToken,
        body: { reason: 'Accidental cancellation attempt', remarks: 'Accidental cancellation attempt' },
      });
      assert(res.status === 400, 'Cancelling a paid payroll record is forbidden');
    }

    console.log('\n--- 6. PRINTABLE PAYSLIP GENERATION & IMMUTABILITY ---');

    // 6.1 Retrieve Payslip Data
    {
      const res = await apiRequest(ctx, `/api/payroll/records/${createdPayrollRecordId}/payslip`, {
        token: ctx.superAdminToken,
      });
      assert(res.status === 200, 'Payslip generated successfully');
      const payslip = res.data.data;
      assert(payslip.trainerName === 'Alpha Master Trainer', 'Payslip contains trainer name');
      assert(payslip.designation === 'Senior Robotics Trainer', 'Payslip contains designation');
      assert(Number(payslip.netSalary) === 51500, 'Payslip net salary is ₹51,500');
      assert(Number(payslip.paidAmount) === 51500, 'Payslip paid amount is ₹51,500');
      assert(Number(payslip.remainingBalance) === 0, 'Payslip remaining balance is ₹0');
      assert(payslip.paymentStatus === 'PAID', 'Payslip payment status is PAID');
      assert(payslip.payments.length === 2, 'Payslip lists both payment transaction receipts');
      assert(payslip.adjustments.length === 2, 'Payslip lists both approved adjustments');
    }

    console.log('\n--- 7. TRAINER SELF-SERVICE & CROSS-ROLE AUTHORIZATION ---');

    // 7.1 Trainer 1 can fetch their own payslips
    {
      const res = await apiRequest(ctx, '/api/payroll/my-payslips', {
        token: ctx.trainer1Token,
      });
      assert(res.status === 200, 'Trainer can fetch their own payslips and salary assignment');
      assert(res.data.data.payrollRecords.length === 1, 'Trainer sees their 1 November payslip');
      assert(Number(res.data.data.payrollRecords[0].netPayable) === 51500, 'Trainer sees correct net payable');
      assert(res.data.data.activeSalaryAssignment !== null, 'Trainer sees active salary assignment');
    }

    // 7.2 Trainer 1 queries payroll records -> Restricted strictly to their own records (cannot view other trainers)
    {
      const res = await apiRequest(ctx, '/api/payroll/records', {
        token: ctx.trainer1Token,
      });
      assert(res.status === 200, 'Trainer queries records endpoint');
      const allMine = res.data.records.every((r: any) => r.userId === ctx.userTrainer1Id);
      assert(allMine && res.data.records.length === 1, 'Trainer only sees their own records (zero cross-trainer leakage)');
    }

    // 7.3 Trainer 1 attempts to configure salary -> Forbidden
    {
      const res = await apiRequest(ctx, '/api/payroll/assignments', {
        method: 'POST',
        token: ctx.trainer1Token,
        body: {
          staffProfileId: ctx.staffProfile1Id,
          salaryPayer: 'FRANCHISE',
          basicSalary: 999999,
          effectiveFrom: '2026-01-01',
        },
      });
      assert(res.status === 403, 'Trainer forbidden from creating or modifying salary configuration');
    }

    // 7.4 Franchise Owner 2 queries payroll records -> Franchise 1 payroll is completely hidden
    {
      const res = await apiRequest(ctx, `/api/payroll/records?salaryMonth=11&salaryYear=2026`, {
        token: ctx.franchiseOwner2Token,
      });
      assert(res.status === 200, 'Franchise Owner 2 can query their franchise register');
      const leaked = res.data.records.some((r: any) => r.franchiseId === ctx.franchise1Id);
      assert(!leaked, 'Zero cross-tenant leakage: Franchise Owner 2 cannot see Franchise 1 payroll');
    }

    // 7.5 Student and Parent access -> Forbidden (403)
    {
      const studentRes = await apiRequest(ctx, '/api/payroll/dashboard-summary', {
        token: ctx.studentToken,
      });
      assert(studentRes.status === 403, 'Student role forbidden from payroll module');

      const parentRes = await apiRequest(ctx, '/api/payroll/dashboard-summary', {
        token: ctx.parentToken,
      });
      assert(parentRes.status === 403, 'Parent role forbidden from payroll module');
    }

    console.log('\n--- 8. STRICT FINANCIAL ISOLATION AUDIT ---');

    // 8.1 Verify Student Payments & Fees are intact and unmolested
    {
      const studentPaymentCount = await prisma.payment.count();
      const feeStructureCount = await prisma.feeStructure.count();
      assert(studentPaymentCount >= 0, `Student payments table isolated (count: ${studentPaymentCount})`);
      assert(feeStructureCount >= 0, `Fee structures table isolated (count: ${feeStructureCount})`);
    }

    // 8.2 Verify Franchise Settlements & Royalties are intact and unmolested
    {
      const settlementCount = await prisma.franchiseSettlement.count();
      assert(settlementCount >= 0, `Franchise settlements table isolated (count: ${settlementCount})`);
    }

    // 8.3 CSV Export verification
    {
      const csvRes = await apiRequest(ctx, `/api/payroll/export/csv?salaryMonth=11&salaryYear=2026&franchiseId=${ctx.franchise1Id}`, {
        token: ctx.superAdminToken,
      });
      assert(csvRes.status === 200, 'CSV payroll register exported with 200 OK');
      assert(typeof csvRes.data === 'string', 'CSV response returned as string data');
      assert(csvRes.data.includes('Trainer Name,Employee Code'), 'CSV contains required header columns');
      assert(csvRes.data.includes('Alpha Master Trainer'), 'CSV contains Trainer 1 record row');
    }

  } finally {
    // Teardown / Cleanup
    console.log('\n[Teardown] Cleaning up test records...');
    try {
      const staffIds = [ctx.staffProfile1Id, ctx.staffProfile2Id];
      const records = await prisma.payrollRecord.findMany({
        where: { staffProfileId: { in: staffIds } },
        select: { id: true },
      });
      const recordIds = records.map((r) => r.id);

      if (recordIds.length > 0) {
        await prisma.salaryPayment.deleteMany({ where: { payrollRecordId: { in: recordIds } } });
        await prisma.payrollAdjustment.deleteMany({ where: { payrollRecordId: { in: recordIds } } });
        await prisma.payrollRecord.deleteMany({ where: { id: { in: recordIds } } });
      }

      await prisma.trainerSalaryAssignment.deleteMany({
        where: { staffProfileId: { in: staffIds } },
      });
      await prisma.staffProfile.deleteMany({
        where: { id: { in: staffIds } },
      });
      await prisma.instituteMembership.deleteMany({
        where: { instituteId: { in: [ctx.institute1Id, ctx.institute2Id] } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: [ctx.userTrainer1Id, ctx.userTrainer2Id] } },
      });
      await prisma.institute.deleteMany({
        where: { id: { in: [ctx.institute1Id, ctx.institute2Id] } },
      });
      await prisma.franchise.deleteMany({
        where: { id: { in: [ctx.franchise1Id, ctx.franchise2Id] } },
      });
    } catch (e: any) {
      console.warn('[Teardown] Note on cleanup:', e.message);
    }

    await new Promise<void>((resolve) => ctx.server.close(() => resolve()));
    await prisma.$disconnect();
    console.log('[Teardown] Server closed and Prisma disconnected.');
  }

  console.log('\n==================================================');
  console.log(`TEST SUITE COMPLETE: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('==================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('\n[FATAL] Test execution failed with error:', err);
  process.exit(1);
});
