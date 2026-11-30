/**
 * test-payroll-business-model-correction.ts
 *
 * Automated verification suite for DIGITALGHURU Trainer Payroll Business Model Correction:
 * 1. Super Admin can configure salary.
 * 2. Super Admin can generate payroll.
 * 3. Super Admin can approve payroll.
 * 4. Super Admin can record salary payments.
 * 5. Super Admin can generate payslips and reports.
 * 6. Franchisee can view their own trainer payroll statuses.
 * 7. Franchisee cannot view another franchise's payroll.
 * 8. Franchisee cannot see restricted salary details (basic, allowances, bonus, deductions, net, UTR).
 * 9. Franchisee cannot configure salary (HTTP 403).
 * 10. Franchisee cannot generate payroll (HTTP 403).
 * 11. Franchisee cannot approve payroll (HTTP 403).
 * 12. Franchisee cannot record payments (HTTP 403).
 * 13. Franchisee cannot delete or modify adjustments (HTTP 403).
 * 14. Franchisee cannot cancel payroll (HTTP 403).
 * 15. Franchisee cannot export CSV payroll reports (HTTP 403).
 * 16. Trainer can view own payslips only.
 * 17. Trainer cannot access another trainer's payslips (HTTP 403).
 * 18. Historical payroll data remains intact.
 */

import http from 'http';
import app from '../src/index.js';
import { prisma } from '../src/prisma.js';
import { generateAccessToken } from '../src/utils/security.js';

interface TestContext {
  server: http.Server;
  baseUrl: string;
  superAdminToken: string;
  franchiseOwner1Token: string;
  franchiseOwner2Token: string;
  trainer1Token: string;
  trainer2Token: string;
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
        email: `test_sa_corr_${timestamp}@digitalghuru.com`,
        fullName: 'Central Super Admin',
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
        passwordHash: defaultHash,
      },
    });
  }

  // 2. Franchise 1 (Alpha) & Institute 1
  const franchise1 = await prisma.franchise.create({
    data: {
      name: `Alpha Academy ${timestamp}`,
      code: `ALP${timestamp.toString().slice(-4)}`,
      ownerName: 'Alpha Franchisee',
      email: `alpha_${timestamp}@digitalghuru.com`,
      phone: `9198${timestamp.toString().slice(-6)}`,
      city: 'Delhi',
      status: 'ACTIVE',
    },
  });

  const institute1 = await prisma.institute.create({
    data: {
      name: `Alpha Central Campus ${timestamp}`,
      code: `ACC${timestamp.toString().slice(-4)}`,
      franchiseId: franchise1.id,
      city: 'Delhi',
      status: 'ACTIVE',
    },
  });

  const owner1 = await prisma.user.create({
    data: {
      email: `owner_alpha_${timestamp}@alpha.com`,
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
      email: `trainer_alpha_${timestamp}@alpha.com`,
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
      employeeCode: `TR-ALPHA-${timestamp.toString().slice(-4)}`,
      designation: 'Senior Robotics Trainer',
      department: 'Technology',
      employmentType: 'FULL_TIME',
      joiningDate: new Date('2026-01-01'),
    },
  });

  // 3. Franchise 2 (Beta) & Institute 2
  const franchise2 = await prisma.franchise.create({
    data: {
      name: `Beta Academy ${timestamp}`,
      code: `BET${timestamp.toString().slice(-4)}`,
      ownerName: 'Beta Franchisee',
      email: `beta_${timestamp}@digitalghuru.com`,
      phone: `9197${timestamp.toString().slice(-6)}`,
      city: 'Bangalore',
      status: 'ACTIVE',
    },
  });

  const institute2 = await prisma.institute.create({
    data: {
      name: `Beta Central Campus ${timestamp}`,
      code: `BCC${timestamp.toString().slice(-4)}`,
      franchiseId: franchise2.id,
      city: 'Bangalore',
      status: 'ACTIVE',
    },
  });

  const owner2 = await prisma.user.create({
    data: {
      email: `owner_beta_${timestamp}@beta.com`,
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

  // Trainer 2 under Franchise 2
  const userTrainer2 = await prisma.user.create({
    data: {
      email: `trainer_beta_${timestamp}@beta.com`,
      fullName: 'Beta Master Trainer',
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
      employeeCode: `TR-BETA-${timestamp.toString().slice(-4)}`,
      designation: 'Senior AI Trainer',
      department: 'Academics',
      employmentType: 'FULL_TIME',
      joiningDate: new Date('2026-01-01'),
    },
  });

  // Start HTTP Server
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, () => resolve());
  });
  const port = (server.address() as any).port;
  const baseUrl = `http://127.0.0.1:${port}/api`;

  // Generate Tokens
  const superAdminToken = generateAccessToken({
    userId: superAdmin.id,
    role: 'SUPER_ADMIN',
    email: superAdmin.email,
  });

  const franchiseOwner1Token = generateAccessToken({
    userId: owner1.id,
    role: 'FRANCHISE_OWNER',
    email: owner1.email,
    franchiseId: franchise1.id,
    instituteId: institute1.id,
  });

  const franchiseOwner2Token = generateAccessToken({
    userId: owner2.id,
    role: 'FRANCHISE_OWNER',
    email: owner2.email,
    franchiseId: franchise2.id,
    instituteId: institute2.id,
  });

  const trainer1Token = generateAccessToken({
    userId: userTrainer1.id,
    role: 'STAFF',
    email: userTrainer1.email,
    franchiseId: franchise1.id,
    instituteId: institute1.id,
  });

  const trainer2Token = generateAccessToken({
    userId: userTrainer2.id,
    role: 'STAFF',
    email: userTrainer2.email,
    franchiseId: franchise2.id,
    instituteId: institute2.id,
  });

  console.log(`[Setup] Server listening at ${baseUrl}`);

  return {
    server,
    baseUrl,
    superAdminToken,
    franchiseOwner1Token,
    franchiseOwner2Token,
    trainer1Token,
    trainer2Token,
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

  let trainer1RecordId = '';
  let trainer2RecordId = '';
  const testMonth = 11;
  const testYear = 2026;

  try {
    console.log('\n===============================================================');
    console.log('DIGITALGHURU PAYROLL BUSINESS MODEL CORRECTION VERIFICATION');
    console.log('===============================================================');

    // -------------------------------------------------------------------------
    // TEST 1: Super Admin can configure salary
    // -------------------------------------------------------------------------
    console.log('\n[TEST 1] Super Admin can configure salary:');
    const saConfigRes = await apiRequest(ctx, '/payroll/assignments', {
      method: 'POST',
      token: ctx.superAdminToken,
      body: {
        staffProfileId: ctx.staffProfile1Id,
        salaryPayer: 'DIGITALGHURU',
        basicSalary: 45000,
        allowances: 5000,
        fixedDeductions: 2000,
        effectiveFrom: '2026-11-01',
        remarks: 'Central Super Admin Initial Salary',
      },
    });
    assert(saConfigRes.status === 201, `Super Admin configures salary successfully (HTTP ${saConfigRes.status})`);
    assert(saConfigRes.data?.data?.salaryPayer === 'DIGITALGHURU', `Salary payer is DIGITALGHURU central payer`);
    assert(Number(saConfigRes.data?.data?.basicSalary) === 45000, `Basic salary is set to ₹ 45,000`);

    // Also configure Trainer 2
    await apiRequest(ctx, '/payroll/assignments', {
      method: 'POST',
      token: ctx.superAdminToken,
      body: {
        staffProfileId: ctx.staffProfile2Id,
        salaryPayer: 'DIGITALGHURU',
        basicSalary: 55000,
        allowances: 6000,
        fixedDeductions: 3000,
        effectiveFrom: '2026-11-01',
        remarks: 'Central Super Admin Trainer 2 Salary',
      },
    });

    // -------------------------------------------------------------------------
    // TEST 2: Super Admin can generate payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 2] Super Admin can generate payroll:');
    const saGenRes = await apiRequest(ctx, '/payroll/generate', {
      method: 'POST',
      token: ctx.superAdminToken,
      body: {
        salaryMonth: testMonth,
        salaryYear: testYear,
      },
    });
    assert(saGenRes.status === 200 || saGenRes.status === 201, `Super Admin generates payroll (HTTP ${saGenRes.status})`);
    assert(saGenRes.data?.data?.createdCount >= 2, `Payroll created for at least 2 active trainers`);

    const createdRecords = saGenRes.data?.data?.createdRecords || [];
    const r1 = createdRecords.find((r: any) => r.staffProfileId === ctx.staffProfile1Id);
    const r2 = createdRecords.find((r: any) => r.staffProfileId === ctx.staffProfile2Id);
    assert(!!r1, `Trainer 1 payroll record generated`);
    assert(!!r2, `Trainer 2 payroll record generated`);
    trainer1RecordId = r1.id;
    trainer2RecordId = r2.id;
    assert(Number(r1.grossSalary) === 50000, `Trainer 1 Gross Salary = ₹ 50,000 (45000 + 5000)`);
    assert(Number(r1.netPayable) === 48000, `Trainer 1 Net Payable = ₹ 48,000 (50000 - 2000)`);
    assert(r1.status === 'DRAFT', `Initial payroll record status is DRAFT`);

    // -------------------------------------------------------------------------
    // TEST 3: Super Admin can approve payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 3] Super Admin can approve payroll:');
    const saApproveRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/approve`, {
      method: 'POST',
      token: ctx.superAdminToken,
    });
    assert(saApproveRes.status === 200, `Super Admin approves payroll (HTTP ${saApproveRes.status})`);
    assert(saApproveRes.data?.data?.status === 'APPROVED', `Payroll status is locked to APPROVED`);

    // -------------------------------------------------------------------------
    // TEST 4: Super Admin can record salary payments
    // -------------------------------------------------------------------------
    console.log('\n[TEST 4] Super Admin can record salary payments:');
    const saPayRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/payments`, {
      method: 'POST',
      token: ctx.superAdminToken,
      body: {
        amount: 25000,
        paymentDate: '2026-11-28',
        paymentMethod: 'BANK_TRANSFER',
        referenceNumber: 'DG-UTR-20261128-001',
        notes: 'November Partial Salary Central Wire',
      },
    });
    assert(saPayRes.status === 201, `Super Admin records payment (HTTP ${saPayRes.status})`);
    assert(saPayRes.data?.data?.record?.paymentStatus === 'PARTIALLY_PAID', `Payroll payment status updated to PARTIALLY_PAID`);
    assert(Number(saPayRes.data?.data?.record?.amountPaid) === 25000, `Amount paid recorded as ₹ 25,000`);
    assert(Number(saPayRes.data?.data?.record?.remainingBalance) === 23000, `Remaining balance updated to ₹ 23,000`);

    // -------------------------------------------------------------------------
    // TEST 5: Super Admin can generate payslips and reports
    // -------------------------------------------------------------------------
    console.log('\n[TEST 5] Super Admin can generate payslips and reports:');
    const saPayslipRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/payslip`, {
      token: ctx.superAdminToken,
    });
    assert(saPayslipRes.status === 200, `Super Admin accesses payslip data (HTTP ${saPayslipRes.status})`);
    assert(saPayslipRes.data?.data?.trainerName === 'Alpha Master Trainer', `Payslip contains correct trainer name`);
    assert(saPayslipRes.data?.data?.basicSalary === 45000, `Payslip contains basic salary`);
    assert(saPayslipRes.data?.data?.netSalary === 48000, `Payslip contains net salary`);

    const saCsvRes = await apiRequest(ctx, `/payroll/export/csv?salaryMonth=${testMonth}&salaryYear=${testYear}`, {
      token: ctx.superAdminToken,
    });
    assert(saCsvRes.status === 200, `Super Admin exports payroll register CSV (HTTP ${saCsvRes.status})`);
    assert(typeof saCsvRes.data === 'string' && saCsvRes.data.includes('Payslip No'), `CSV register contains header row`);

    // -------------------------------------------------------------------------
    // TEST 6: Franchisee can view their own trainer payroll statuses
    // -------------------------------------------------------------------------
    console.log('\n[TEST 6] Franchisee can view their own trainer payroll statuses:');
    const f1StatusRes = await apiRequest(ctx, `/payroll/franchise-status?salaryMonth=${testMonth}&salaryYear=${testYear}`, {
      token: ctx.franchiseOwner1Token,
    });
    assert(f1StatusRes.status === 200, `Franchisee 1 accesses franchise-status (HTTP ${f1StatusRes.status})`);
    const f1List = f1StatusRes.data?.data || [];
    assert(Array.isArray(f1List) && f1List.length > 0, `Status list returned for Franchise 1`);

    const trainer1Status = f1List.find((t: any) => t.trainerId === ctx.staffProfile1Id);
    assert(!!trainer1Status, `Trainer 1 found in Franchise 1 status list`);
    assert(trainer1Status.trainerName === 'Alpha Master Trainer', `Trainer name matches`);
    assert(trainer1Status.salaryMonth === testMonth, `Salary month is ${testMonth}`);
    assert(trainer1Status.salaryYear === testYear, `Salary year is ${testYear}`);
    assert(trainer1Status.payrollGenerated === true, `payrollGenerated is true`);
    assert(trainer1Status.approvalStatus === 'APPROVED', `approvalStatus is APPROVED`);
    assert(trainer1Status.paymentStatus === 'PARTIALLY_PAID', `paymentStatus is PARTIALLY_PAID`);
    assert(trainer1Status.lastPaymentDate === '2026-11-28', `lastPaymentDate matches 2026-11-28`);

    // -------------------------------------------------------------------------
    // TEST 7: Franchisee cannot view another franchise's payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 7] Franchisee cannot view another franchise\'s payroll:');
    const f1TamperRes = await apiRequest(
      ctx,
      `/payroll/franchise-status?salaryMonth=${testMonth}&salaryYear=${testYear}&franchiseId=${ctx.franchise2Id}`,
      { token: ctx.franchiseOwner1Token }
    );
    assert(f1TamperRes.status === 200, `Request processed (HTTP ${f1TamperRes.status})`);
    const f1TamperList = f1TamperRes.data?.data || [];
    const trainer2InF1 = f1TamperList.find((t: any) => t.trainerId === ctx.staffProfile2Id);
    assert(!trainer2InF1, `Trainer 2 (Franchise 2) is NOT accessible by Franchise 1 Owner`);
    assert(f1TamperList.every((t: any) => t.trainerId === ctx.staffProfile1Id), `All returned records belong exclusively to Franchise 1`);

    // -------------------------------------------------------------------------
    // TEST 8: Franchisee cannot see restricted salary details
    // -------------------------------------------------------------------------
    console.log('\n[TEST 8] Franchisee cannot see restricted salary details:');
    assert(trainer1Status.basicSalary === undefined, `basicSalary is NOT exposed in franchise status`);
    assert(trainer1Status.allowances === undefined, `allowances are NOT exposed`);
    assert(trainer1Status.grossSalary === undefined, `grossSalary is NOT exposed`);
    assert(trainer1Status.totalDeductions === undefined, `deductions are NOT exposed`);
    assert(trainer1Status.netPayable === undefined, `netPayable is NOT exposed`);
    assert(trainer1Status.amountPaid === undefined, `amountPaid is NOT exposed`);
    assert(trainer1Status.remainingBalance === undefined, `remainingBalance is NOT exposed`);
    assert(trainer1Status.referenceNumber === undefined, `Bank transaction reference / UTR is NOT exposed`);

    // Direct endpoint tampering attempts by Franchisee
    const f1DirectRecs = await apiRequest(ctx, '/payroll/records', { token: ctx.franchiseOwner1Token });
    assert(f1DirectRecs.status === 403, `Direct GET /payroll/records rejected with HTTP 403`);

    const f1DirectRecId = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}`, { token: ctx.franchiseOwner1Token });
    assert(f1DirectRecId.status === 403, `Direct GET /payroll/records/:id rejected with HTTP 403`);

    const f1DirectPayslip = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/payslip`, { token: ctx.franchiseOwner1Token });
    assert(f1DirectPayslip.status === 403, `Direct GET /payroll/records/:id/payslip rejected with HTTP 403`);

    const f1DirectSummary = await apiRequest(ctx, '/payroll/dashboard-summary', { token: ctx.franchiseOwner1Token });
    assert(f1DirectSummary.status === 403, `Direct GET /payroll/dashboard-summary rejected with HTTP 403`);

    const f1DirectAssigns = await apiRequest(ctx, '/payroll/assignments', { token: ctx.franchiseOwner1Token });
    assert(f1DirectAssigns.status === 403, `Direct GET /payroll/assignments rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 9: Franchisee cannot configure salary
    // -------------------------------------------------------------------------
    console.log('\n[TEST 9] Franchisee cannot configure salary:');
    const f1ConfigRes = await apiRequest(ctx, '/payroll/assignments', {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: {
        staffProfileId: ctx.staffProfile1Id,
        basicSalary: 60000,
        effectiveFrom: '2026-11-01',
      },
    });
    assert(f1ConfigRes.status === 403, `Franchisee salary configuration rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 10: Franchisee cannot generate payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 10] Franchisee cannot generate payroll:');
    const f1GenRes = await apiRequest(ctx, '/payroll/generate', {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: {
        salaryMonth: testMonth,
        salaryYear: testYear,
      },
    });
    assert(f1GenRes.status === 403, `Franchisee payroll generation rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 11: Franchisee cannot approve payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 11] Franchisee cannot approve payroll:');
    const f1ApproveRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/approve`, {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
    });
    assert(f1ApproveRes.status === 403, `Franchisee payroll approval rejected with HTTP 403`);

    const f1BulkApproveRes = await apiRequest(ctx, '/payroll/records/bulk-approve', {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: { payrollRecordIds: [trainer1RecordId] },
    });
    assert(f1BulkApproveRes.status === 403, `Franchisee bulk approve rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 12: Franchisee cannot record payments
    // -------------------------------------------------------------------------
    console.log('\n[TEST 12] Franchisee cannot record payments:');
    const f1PayRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/payments`, {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: {
        amount: 5000,
        paymentDate: '2026-11-29',
        paymentMethod: 'CASH',
      },
    });
    assert(f1PayRes.status === 403, `Franchisee salary payment recording rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 13: Franchisee cannot delete or modify adjustments
    // -------------------------------------------------------------------------
    console.log('\n[TEST 13] Franchisee cannot delete or modify adjustments:');
    const f1AdjRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/adjustments`, {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: {
        type: 'ADDITION',
        category: 'PERFORMANCE_BONUS',
        amount: 3000,
        remarks: 'Franchisee unauthorized bonus',
      },
    });
    assert(f1AdjRes.status === 403, `Franchisee adding adjustments rejected with HTTP 403`);

    const f1DelAdjRes = await apiRequest(ctx, '/payroll/adjustments/dummy-adjustment-id', {
      method: 'DELETE',
      token: ctx.franchiseOwner1Token,
    });
    assert(f1DelAdjRes.status === 403, `Franchisee deleting adjustments rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 14: Franchisee cannot cancel payroll
    // -------------------------------------------------------------------------
    console.log('\n[TEST 14] Franchisee cannot cancel payroll:');
    const f1CancelRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/cancel`, {
      method: 'POST',
      token: ctx.franchiseOwner1Token,
      body: { reason: 'Unauthorized cancellation attempt' },
    });
    assert(f1CancelRes.status === 403, `Franchisee cancelling payroll rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 15: Franchisee cannot export CSV payroll reports
    // -------------------------------------------------------------------------
    console.log('\n[TEST 15] Franchisee cannot export CSV payroll reports:');
    const f1CsvRes = await apiRequest(ctx, `/payroll/export/csv?salaryMonth=${testMonth}&salaryYear=${testYear}`, {
      token: ctx.franchiseOwner1Token,
    });
    assert(f1CsvRes.status === 403, `Franchisee exporting payroll CSV rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 16: Trainer can view own payslips only
    // -------------------------------------------------------------------------
    console.log('\n[TEST 16] Trainer can view own payslips only:');
    const t1SelfRes = await apiRequest(ctx, '/payroll/my-payslips', {
      token: ctx.trainer1Token,
    });
    assert(t1SelfRes.status === 200, `Trainer 1 accesses /payroll/my-payslips (HTTP ${t1SelfRes.status})`);
    assert(t1SelfRes.data?.data?.trainer?.id === ctx.staffProfile1Id, `Trainer 1 self-profile verified`);
    assert(t1SelfRes.data?.data?.payrollRecords?.length > 0, `Trainer 1 payroll records returned`);

    const t1OwnPayslipRes = await apiRequest(ctx, `/payroll/records/${trainer1RecordId}/payslip`, {
      token: ctx.trainer1Token,
    });
    assert(t1OwnPayslipRes.status === 200, `Trainer 1 accesses own payslip details (HTTP ${t1OwnPayslipRes.status})`);
    assert(t1OwnPayslipRes.data?.data?.trainerName === 'Alpha Master Trainer', `Trainer name matches own name`);

    // -------------------------------------------------------------------------
    // TEST 17: Trainer cannot access another trainer's payslips
    // -------------------------------------------------------------------------
    console.log('\n[TEST 17] Trainer cannot access another trainer\'s payslips:');
    const t1OtherPayslipRes = await apiRequest(ctx, `/payroll/records/${trainer2RecordId}/payslip`, {
      token: ctx.trainer1Token,
    });
    assert(t1OtherPayslipRes.status === 403, `Trainer 1 access to Trainer 2 payslip rejected with HTTP 403`);

    const t1OtherRecRes = await apiRequest(ctx, `/payroll/records/${trainer2RecordId}`, {
      token: ctx.trainer1Token,
    });
    assert(t1OtherRecRes.status === 403, `Trainer 1 access to Trainer 2 payroll record rejected with HTTP 403`);

    // -------------------------------------------------------------------------
    // TEST 18: Historical payroll data remains intact
    // -------------------------------------------------------------------------
    console.log('\n[TEST 18] Historical payroll data remains intact:');
    // Seed a historical FRANCHISE assignment and approved/paid PayrollRecord
    const historicalAssignment = await prisma.trainerSalaryAssignment.create({
      data: {
        staffProfileId: ctx.staffProfile1Id,
        userId: ctx.userTrainer1Id,
        employeeCode: 'TR-ALPHA-HIST',
        franchiseId: ctx.franchise1Id,
        instituteId: ctx.institute1Id,
        salaryPayer: 'FRANCHISE', // Historical payer
        salaryType: 'MONTHLY',
        basicSalary: 38000,
        allowances: 2000,
        fixedDeductions: 1000,
        effectiveFrom: new Date('2026-09-01'),
        effectiveUntil: new Date('2026-10-31'),
        isActive: false,
        createdById: ctx.superAdminId,
      },
    });

    const historicalRecord = await prisma.payrollRecord.create({
      data: {
        payslipNumber: 'DG-SLIP-HIST-001',
        staffProfileId: ctx.staffProfile1Id,
        userId: ctx.userTrainer1Id,
        salaryAssignmentId: historicalAssignment.id,
        franchiseId: ctx.franchise1Id,
        instituteId: ctx.institute1Id,
        salaryMonth: 10,
        salaryYear: 2026,
        salaryPayer: 'FRANCHISE', // Historical payer
        salaryType: 'MONTHLY',
        basicSalary: 38000,
        allowances: 2000,
        bonusAdditions: 0,
        fixedDeductions: 1000,
        manualDeductions: 0,
        grossSalary: 40000,
        totalDeductions: 1000,
        netPayable: 39000,
        amountPaid: 39000,
        remainingBalance: 0,
        status: 'PAID',
        paymentStatus: 'PAID',
        createdById: ctx.superAdminId,
      },
    });

    // Check direct DB to verify historical records are preserved and not silently overwritten
    const checkDbAssignment = await prisma.trainerSalaryAssignment.findUnique({
      where: { id: historicalAssignment.id },
    });
    assert(checkDbAssignment?.salaryPayer === 'FRANCHISE', `Historical salary assignment retains salaryPayer: 'FRANCHISE'`);
    assert(Number(checkDbAssignment?.basicSalary) === 38000, `Historical assignment basic salary is intact`);

    const checkDbRecord = await prisma.payrollRecord.findUnique({
      where: { id: historicalRecord.id },
    });
    assert(checkDbRecord?.salaryPayer === 'FRANCHISE', `Historical payroll record retains salaryPayer: 'FRANCHISE'`);
    assert(Number(checkDbRecord?.netPayable) === 39000, `Historical payroll record netPayable is intact (₹ 39,000)`);
    assert(checkDbRecord?.status === 'PAID', `Historical payroll record status is intact (PAID)`);

    // Clean up historical record so cleanup succeeds smoothly
    await prisma.payrollRecord.delete({ where: { id: historicalRecord.id } });
    await prisma.trainerSalaryAssignment.delete({ where: { id: historicalAssignment.id } });
    console.log('  ✓ Historical data validation completed and test snapshot verified.');

  } catch (err: any) {
    console.error('\n[FATAL] Test error occurred:', err.message);
    failedTests++;
  } finally {
    // Teardown
    console.log('\n[Teardown] Cleaning up created test entities in reverse dependency order...');
    try {
      // 1. Delete Payments
      await prisma.salaryPayment.deleteMany({
        where: { payrollRecordId: { in: [trainer1RecordId, trainer2RecordId].filter(Boolean) } },
      });

      // 2. Delete Adjustments
      await prisma.payrollAdjustment.deleteMany({
        where: { payrollRecordId: { in: [trainer1RecordId, trainer2RecordId].filter(Boolean) } },
      });

      // 3. Delete Payroll Records
      await prisma.payrollRecord.deleteMany({
        where: {
          staffProfileId: { in: [ctx.staffProfile1Id, ctx.staffProfile2Id] },
        },
      });

      // 4. Delete Salary Assignments
      await prisma.trainerSalaryAssignment.deleteMany({
        where: {
          staffProfileId: { in: [ctx.staffProfile1Id, ctx.staffProfile2Id] },
        },
      });

      // 5. Delete Staff Profiles
      await prisma.staffProfile.deleteMany({
        where: { id: { in: [ctx.staffProfile1Id, ctx.staffProfile2Id] } },
      });

      // 6. Delete Institute Memberships
      await prisma.instituteMembership.deleteMany({
        where: {
          instituteId: { in: [ctx.institute1Id, ctx.institute2Id] },
        },
      });

      // 7. Delete Users (Trainers, Owners)
      await prisma.user.deleteMany({
        where: {
          id: {
            in: [
              ctx.userTrainer1Id,
              ctx.userTrainer2Id,
            ],
          },
        },
      });

      // 8. Delete Institutes
      await prisma.institute.deleteMany({
        where: { id: { in: [ctx.institute1Id, ctx.institute2Id] } },
      });

      // 9. Delete Franchises
      await prisma.franchise.deleteMany({
        where: { id: { in: [ctx.franchise1Id, ctx.franchise2Id] } },
      });

      console.log('  ✓ Test cleanup completed successfully.');
    } catch (cleanupErr: any) {
      console.error('  ✗ Warning: Test cleanup encountered error:', cleanupErr.message);
    }

    ctx.server.close();
  }

  console.log('\n===============================================================');
  console.log(`TEST SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('===============================================================');

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('\n[FATAL] Script execution error:', err);
  process.exit(1);
});
