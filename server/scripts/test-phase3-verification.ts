import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';
import {
  createStaff,
  getStaffById,
  updateStaff,
  updateStaffStatus,
} from '../src/modules/staff/staff.controller.js';
import { login } from '../src/modules/auth/auth.controller.js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

interface MockResponse {
  statusCode: number;
  data: any;
  status: (code: number) => MockResponse;
  json: (data: any) => MockResponse;
}

function createMockRes(): MockResponse {
  const res: MockResponse = {
    statusCode: 200,
    data: null,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(data: any) {
      this.data = data;
      return this;
    },
  };
  return res;
}

async function runPhase3Verification() {
  console.log('====================================================');
  console.log('   PHASE 3 SUPER ADMIN TRAINER MANAGEMENT TESTS');
  console.log('====================================================\n');

  // Load franchises and their branches
  const franchises = await prisma.franchise.findMany({
    include: {
      branches: true,
    },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`[DB Setup] Found ${franchises.length} franchises:`);
  for (const f of franchises) {
    console.log(`  - Franchise: "${f.name}" (${f.code}) [ID: ${f.id}] -> Branches: ${f.branches.length}`);
    for (const b of f.branches) {
      console.log(`      * Branch: "${b.name}" (${b.code}) [ID: ${b.id}]`);
    }
  }

  const franchiseWithBranches = franchises.filter((f) => f.branches.length > 0);
  if (franchiseWithBranches.length < 1) {
    throw new Error('Need at least 1 franchise with a branch in the database to test');
  }

  const franchiseA = franchiseWithBranches[0];
  const branchA = franchiseA.branches[0];

  // Secondary franchise for cross-tenant isolation testing
  let franchiseB = franchiseWithBranches.length > 1 ? franchiseWithBranches[1] : null;
  let branchB = franchiseB ? franchiseB.branches[0] : null;

  // Real Super Admin user
  const realSuperAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  const adminUserId = realSuperAdmin?.id || '8a695372-2fba-4461-bec7-547f0219db4f';

  // Real Franchisee user
  const realFranchisee = await prisma.user.findFirst({ where: { role: 'FRANCHISE_OWNER' } });
  const franchiseeUserId = realFranchisee?.id || adminUserId;

  const createdUserIds: string[] = [];

  try {
    // -------------------------------------------------------------
    // SETUP: Create a test trainer in Franchise A / Branch A
    // -------------------------------------------------------------
    console.log('\n--- SETUP: Create Test Trainer in Branch A ---');
    const testEmail1 = `phase3.trainer1.${Date.now()}@testqa.edu`;
    const randomPhone1 = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    const plainPassword = 'Password@Phase3Test';

    const createReqA: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      body: {
        franchiseId: franchiseA.id,
        instituteId: branchA.id,
        fullName: 'Prof. Ananya Sen',
        email: testEmail1,
        phone: randomPhone1,
        designation: 'Assistant Professor of Computer Science',
        department: 'Computer Applications',
        employmentType: 'FULL_TIME',
        password: plainPassword,
      },
    };

    const createResA = createMockRes();
    await createStaff(createReqA, createResA as any);

    if (createResA.statusCode !== 201) {
      throw new Error(`Failed to create test trainer: ${JSON.stringify(createResA.data)}`);
    }

    const trainerA = createResA.data.data.staff;
    createdUserIds.push(trainerA.userId);
    console.log(`[PASS] Setup Trainer A created: ID=${trainerA.id}, Name="${trainerA.user.fullName}", Email="${trainerA.user.email}"`);

    // -------------------------------------------------------------
    // TEST 1: Super Admin Edits Trainer Profile Details
    // -------------------------------------------------------------
    console.log('\n--- TEST 1: Super Admin Edits Trainer Profile Details ---');
    const updateReq1: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: trainerA.id },
      body: {
        fullName: 'Dr. Ananya Sen Ph.D.',
        designation: 'Lead Professor & Researcher',
        department: 'Artificial Intelligence & Robotics',
        workLocation: 'Main Campus - Lab 402',
        employmentNotes: 'Promoted based on Phase 3 evaluation',
      },
    };

    const updateRes1 = createMockRes();
    await updateStaff(updateReq1, updateRes1 as any);

    console.log(`Update Status: ${updateRes1.statusCode}`);
    console.log(`Update Message: ${updateRes1.data?.message}`);

    if (updateRes1.statusCode !== 200 || !updateRes1.data?.success) {
      throw new Error(`TEST 1 FAILED: Expected 200 OK but got ${updateRes1.statusCode}`);
    }

    // Verify DB reflection
    const verifyUpdatedStaff = await prisma.staffProfile.findUnique({
      where: { id: trainerA.id },
      include: { user: true },
    });

    if (
      verifyUpdatedStaff?.user.fullName !== 'Dr. Ananya Sen Ph.D.' ||
      verifyUpdatedStaff?.designation !== 'Lead Professor & Researcher' ||
      verifyUpdatedStaff?.department !== 'Artificial Intelligence & Robotics' ||
      verifyUpdatedStaff?.workLocation !== 'Main Campus - Lab 402'
    ) {
      throw new Error(`TEST 1 FAILED: DB does not reflect updated profile fields`);
    }

    // Verify audit log
    const auditLogUpdate = await prisma.auditLog.findFirst({
      where: {
        entityId: trainerA.id,
        action: 'STAFF_UPDATED',
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!auditLogUpdate || auditLogUpdate.instituteId !== branchA.id) {
      throw new Error(`TEST 1 FAILED: Audit log for STAFF_UPDATED not properly recorded`);
    }

    console.log(`[PASS] TEST 1: Trainer profile details edited successfully by Super Admin without requiring instituteId header.`);

    // -------------------------------------------------------------
    // TEST 2: Super Admin Deactivates Trainer
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Super Admin Deactivates Trainer ---');
    const deactReq: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: trainerA.id },
      body: {
        isActive: false,
        reason: 'Temporary disciplinary inquiry',
      },
    };

    const deactRes = createMockRes();
    await updateStaffStatus(deactReq, deactRes as any);

    console.log(`Deactivate Status: ${deactRes.statusCode}`);
    console.log(`Deactivate Message: ${deactRes.data?.message}`);

    if (deactRes.statusCode !== 200 || !deactRes.data?.success) {
      throw new Error(`TEST 2 FAILED: Expected 200 OK, got ${deactRes.statusCode}`);
    }

    // Verify in DB that User and Membership are both inactive
    const userAfterDeact = await prisma.user.findUnique({ where: { id: trainerA.userId } });
    const membershipsAfterDeact = await prisma.instituteMembership.findMany({ where: { userId: trainerA.userId } });

    if (userAfterDeact?.isActive !== false) {
      throw new Error(`TEST 2 FAILED: User.isActive was not set to false in DB`);
    }
    for (const m of membershipsAfterDeact) {
      if (m.isActive !== false) {
        throw new Error(`TEST 2 FAILED: InstituteMembership was not set to false in DB`);
      }
    }

    console.log(`[PASS] TEST 2: Trainer successfully deactivated (user.isActive = false, membership.isActive = false).`);

    // -------------------------------------------------------------
    // TEST 3: Deactivated Trainer Cannot Access the System
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Deactivated Trainer Login Attempt Must Be Rejected ---');
    const loginReqDeact: any = {
      body: {
        identifier: testEmail1,
        password: plainPassword,
        role: 'STAFF',
      },
    };

    const loginResDeact = createMockRes();
    await login(loginReqDeact, loginResDeact as any);

    console.log(`Login Status for Deactivated User: ${loginResDeact.statusCode}`);
    console.log(`Login Error Message: ${loginResDeact.data?.error}`);

    if (loginResDeact.statusCode !== 403) {
      throw new Error(`TEST 3 FAILED: Expected 403 Forbidden for deactivated trainer, got ${loginResDeact.statusCode}`);
    }
    if (!loginResDeact.data?.error?.includes('deactivated')) {
      throw new Error(`TEST 3 FAILED: Error message should mention deactivation`);
    }

    console.log(`[PASS] TEST 3: Deactivated trainer is strictly prevented from logging into the system.`);

    // -------------------------------------------------------------
    // TEST 4: Super Admin Reactivates Trainer & Login Resumes
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Super Admin Reactivates Trainer & Verifies Restored Access ---');
    const reactReq: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: trainerA.id },
      body: {
        isActive: true,
      },
    };

    const reactRes = createMockRes();
    await updateStaffStatus(reactReq, reactRes as any);

    console.log(`Reactivate Status: ${reactRes.statusCode}`);
    console.log(`Reactivate Message: ${reactRes.data?.message}`);

    if (reactRes.statusCode !== 200 || !reactRes.data?.success) {
      throw new Error(`TEST 4 FAILED: Expected 200 OK for reactivation, got ${reactRes.statusCode}`);
    }

    // Verify DB
    const userAfterReact = await prisma.user.findUnique({ where: { id: trainerA.userId } });
    if (userAfterReact?.isActive !== true) {
      throw new Error(`TEST 4 FAILED: User.isActive was not restored to true in DB`);
    }

    // Attempt login now
    const loginReqReact: any = {
      body: {
        identifier: testEmail1,
        password: plainPassword,
        role: 'STAFF',
      },
    };

    const loginResReact = createMockRes();
    await login(loginReqReact, loginResReact as any);

    console.log(`Login Status after Reactivation: ${loginResReact.statusCode}`);
    if (loginResReact.statusCode !== 200 || !loginResReact.data?.data?.accessToken) {
      throw new Error(`TEST 4 FAILED: Trainer login should succeed after reactivation, got ${loginResReact.statusCode}`);
    }

    console.log(`[PASS] TEST 4: Trainer successfully reactivated and login authenticated.`);

    // -------------------------------------------------------------
    // TEST 5: Reject Attempts to Reassign Franchise or Campus Branch
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Reject Branch / Franchise Reassignment Attempts ---');
    const reassignmentReq: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: trainerA.id },
      body: {
        fullName: 'Dr. Ananya Sen',
        instituteId: 'b0000000-0000-0000-0000-000000000099', // attempt branch change
      },
    };

    const reassignmentRes = createMockRes();
    await updateStaff(reassignmentReq, reassignmentRes as any);

    console.log(`Branch Reassignment Status: ${reassignmentRes.statusCode}`);
    console.log(`Branch Reassignment Error: ${reassignmentRes.data?.error}`);

    if (reassignmentRes.statusCode !== 400 || !reassignmentRes.data?.error?.includes('Reassignment')) {
      throw new Error(`TEST 5 FAILED: Expected 400 rejection for branch reassignment`);
    }

    const franchiseReassignReq: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: trainerA.id },
      body: {
        fullName: 'Dr. Ananya Sen',
        franchiseId: 'f0000000-0000-0000-0000-000000000099', // attempt franchise change
      },
    };

    const franchiseReassignRes = createMockRes();
    await updateStaff(franchiseReassignReq, franchiseReassignRes as any);

    console.log(`Franchise Reassignment Status: ${franchiseReassignRes.statusCode}`);
    console.log(`Franchise Reassignment Error: ${franchiseReassignRes.data?.error}`);

    if (franchiseReassignRes.statusCode !== 400 || !franchiseReassignRes.data?.error?.includes('Reassignment')) {
      throw new Error(`TEST 5 FAILED: Expected 400 rejection for franchise reassignment`);
    }

    console.log(`[PASS] TEST 5: Trainer branch and franchise associations are strictly immutable.`);

    // -------------------------------------------------------------
    // TEST 6: Franchisee Cross-Tenant Isolation
    // -------------------------------------------------------------
    console.log('\n--- TEST 6: Franchisee Multi-Tenant Isolation ---');
    // If we only have 1 franchise, create a temporary dummy branch UUID to represent another franchise's branch
    const foreignBranchId = branchB ? branchB.id : 'b9999999-9999-9999-9999-999999999999';

    // A franchisee from another branch tries to edit Trainer A
    const rogueFranchiseeReq: any = {
      user: {
        userId: franchiseeUserId,
        email: 'franchisee.other@digitalghuru.com',
        role: 'FRANCHISE_OWNER',
      },
      instituteId: foreignBranchId,
      assignedBranchIds: [foreignBranchId],
      params: { id: trainerA.id },
      body: {
        fullName: 'Hacked Trainer Name',
      },
    };

    const rogueFranchiseeRes = createMockRes();
    await updateStaff(rogueFranchiseeReq, rogueFranchiseeRes as any);

    console.log(`Cross-Tenant Update Status: ${rogueFranchiseeRes.statusCode}`);
    console.log(`Cross-Tenant Update Error: ${rogueFranchiseeRes.data?.error}`);

    if (rogueFranchiseeRes.statusCode !== 404 && rogueFranchiseeRes.statusCode !== 403) {
      throw new Error(`TEST 6 FAILED: Expected 404/403 for unauthorized cross-franchise update, got ${rogueFranchiseeRes.statusCode}`);
    }

    // A franchisee from another branch tries to deactivate Trainer A
    const rogueDeactReq: any = {
      user: {
        userId: franchiseeUserId,
        email: 'franchisee.other@digitalghuru.com',
        role: 'FRANCHISE_OWNER',
      },
      instituteId: foreignBranchId,
      assignedBranchIds: [foreignBranchId],
      params: { id: trainerA.id },
      body: {
        isActive: false,
      },
    };

    const rogueDeactRes = createMockRes();
    await updateStaffStatus(rogueDeactReq, rogueDeactRes as any);

    console.log(`Cross-Tenant Deactivate Status: ${rogueDeactRes.statusCode}`);
    console.log(`Cross-Tenant Deactivate Error: ${rogueDeactRes.data?.error}`);

    if (rogueDeactRes.statusCode !== 404 && rogueDeactRes.statusCode !== 403) {
      throw new Error(`TEST 6 FAILED: Expected 404/403 for unauthorized cross-franchise deactivation, got ${rogueDeactRes.statusCode}`);
    }

    // Now test that the authorized franchisee CAN edit their own trainer
    const authorizedFranchiseeReq: any = {
      user: {
        userId: franchiseeUserId,
        email: 'franchisee.owner@digitalghuru.com',
        role: 'FRANCHISE_OWNER',
      },
      instituteId: branchA.id,
      assignedBranchIds: [branchA.id],
      params: { id: trainerA.id },
      body: {
        employmentNotes: 'Franchisee authorized note update',
      },
    };

    const authFranchiseeRes = createMockRes();
    await updateStaff(authorizedFranchiseeReq, authFranchiseeRes as any);

    console.log(`Authorized Franchisee Update Status: ${authFranchiseeRes.statusCode}`);
    if (authFranchiseeRes.statusCode !== 200 || !authFranchiseeRes.data?.success) {
      throw new Error(`TEST 6 FAILED: Authorized Franchisee failed to update own trainer: ${JSON.stringify(authFranchiseeRes.data)}`);
    }

    console.log(`[PASS] TEST 6: Franchisee data isolation verified. Cross-franchise modifications strictly rejected.`);

    console.log('\n====================================================');
    console.log('   ALL 6 PHASE 3 VERIFICATION TESTS PASSED!');
    console.log('====================================================\n');
  } finally {
    // Cleanup created test records
    console.log('[Cleanup] Cleaning up created test trainer accounts...');
    for (const uId of createdUserIds) {
      try {
        await prisma.staffDocument.deleteMany({ where: { staffProfile: { userId: uId } } });
        await prisma.staffExperience.deleteMany({ where: { staffProfile: { userId: uId } } });
        await prisma.staffQualification.deleteMany({ where: { staffProfile: { userId: uId } } });
        await prisma.staffBatchAssignment.deleteMany({ where: { staffProfile: { userId: uId } } });
        await prisma.auditLog.deleteMany({ where: { entityId: { in: (await prisma.staffProfile.findMany({ where: { userId: uId } })).map(s => s.id) } } });
        await prisma.staffProfile.deleteMany({ where: { userId: uId } });
        await prisma.instituteMembership.deleteMany({ where: { userId: uId } });
        await prisma.user.delete({ where: { id: uId } });
        console.log(`  - Cleaned up user ${uId}`);
      } catch (err: any) {
        console.warn(`  - Warning during cleanup of user ${uId}:`, err.message);
      }
    }
    await prisma.$disconnect();
  }
}

runPhase3Verification().catch((err) => {
  console.error('\n*** TEST RUN FAILED ***');
  console.error(err);
  process.exit(1);
});
