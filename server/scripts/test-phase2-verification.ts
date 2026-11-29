import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';
import { createStaff, listStaff, getStaffById } from '../src/modules/staff/staff.controller.js';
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

async function runPhase2Verification() {
  console.log('====================================================');
  console.log('   PHASE 2 SUPER ADMIN TRAINER CREATION TESTS');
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

  // Ensure we have at least 2 franchises with branches for security tests
  const franchiseWithBranches = franchises.filter((f) => f.branches.length > 0);
  if (franchiseWithBranches.length < 1) {
    throw new Error('Need at least 1 franchise with a branch in the database to test');
  }

  const primaryFranchise = franchiseWithBranches[0];
  const primaryBranch = primaryFranchise.branches[0];

  // Find real Super Admin and Franchisee users
  const realSuperAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
  const realFranchisee = await prisma.user.findFirst({ where: { role: 'FRANCHISE_OWNER' } });

  const adminUserId = realSuperAdmin?.id || '8a695372-2fba-4461-bec7-547f0219db4f';
  const franchiseeUserId = realFranchisee?.id || adminUserId;

  const createdUserIds: string[] = [];

  try {
    // -------------------------------------------------------------
    // TEST 1: Super Admin Successfully Creates a Trainer Centrally
    // -------------------------------------------------------------
    console.log('\n--- TEST 1: Super Admin Centrally Creates a Trainer ---');
    const testEmail1 = `superadmin.trainer.${Date.now()}@testqa.edu`;
    const randomPhone1 = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    const superAdminCreateReq: any = {
      user: {
        userId: adminUserId,
        email: realSuperAdmin?.email || 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      body: {
        franchiseId: primaryFranchise.id,
        instituteId: primaryBranch.id,
        fullName: 'Prof. Ramesh Anand',
        email: testEmail1,
        phone: randomPhone1,
        designation: 'Senior Machine Learning Specialist',
        department: 'Data Science & AI',
        employmentType: 'FULL_TIME',
        password: 'Password@2026',
      },
    };

    const res1 = createMockRes();
    await createStaff(superAdminCreateReq, res1 as any);

    console.log(`Create Status: ${res1.statusCode}`);
    if (res1.statusCode === 201) {
      const createdData = res1.data?.data;
      console.log(`SUCCESS! Created Trainer:`);
      console.log(`  - Staff ID: ${createdData?.staffId}`);
      console.log(`  - Employee Code: ${createdData?.employeeCode}`);
      console.log(`  - Login Email: ${createdData?.user?.email}`);
      console.log(`  - Target Branch: ${createdData?.institute?.name} (${createdData?.institute?.code})`);

      if (createdData?.user?.id) {
        createdUserIds.push(createdData.user.id);
      }

      // Verify appearance in Central Directory
      console.log('\n--- TEST 1b: Verify New Trainer Appears in Central Directory ---');
      const listReq: any = {
        user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
        query: { search: 'Ramesh Anand' },
      };
      const listRes = createMockRes();
      await listStaff(listReq, listRes as any);

      const staffMatches = listRes.data?.data?.staff || [];
      const foundTrainer = staffMatches.find((s: any) => s.user?.email === testEmail1);
      console.log(`Search matched: ${staffMatches.length} record(s)`);
      console.log(`Found trainer in directory: ${Boolean(foundTrainer)}`);
      if (foundTrainer) {
        console.log(`  - Institute: ${foundTrainer.institute?.name}`);
        console.log(`  - Franchise: ${foundTrainer.institute?.franchise?.name} (${foundTrainer.institute?.franchise?.code})`);
      }

      // Verify Franchise Filter
      console.log('\n--- TEST 1c: Verify Franchise Filter Returns the New Trainer ---');
      const filterReq: any = {
        user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
        query: { franchiseId: primaryFranchise.id },
      };
      const filterRes = createMockRes();
      await listStaff(filterReq, filterRes as any);
      const filterMatches = filterRes.data?.data?.staff || [];
      const inFilter = filterMatches.some((s: any) => s.user?.email === testEmail1);
      console.log(`Franchise filter returned: ${filterMatches.length} trainers`);
      console.log(`New trainer present in filtered list: ${inFilter}`);

      // Verify Profile Drawer Inspection
      console.log('\n--- TEST 1d: Verify Profile Drawer Inspection (getStaffById) ---');
      const profReq: any = {
        user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
        params: { id: createdData?.staffId },
      };
      const profRes = createMockRes();
      await getStaffById(profReq, profRes as any);
      console.log(`Profile Drawer status: ${profRes.statusCode}`);
      const profile = profRes.data?.data?.staff || profRes.data?.data;
      console.log(`Profile Name: ${profile?.user?.fullName}`);
      console.log(`Profile Franchise: ${profile?.institute?.franchise?.name}`);
      console.log(`Profile Branch: ${profile?.institute?.name}`);
    } else {
      console.error('TEST 1 Failed:', res1.data);
    }

    // -------------------------------------------------------------
    // TEST 2: Security — Rejection of Mismatched Franchise & Branch
    // -------------------------------------------------------------
    console.log('\n--- TEST 2: Security Validation — Mismatched Franchise & Branch ---');
    if (franchiseWithBranches.length >= 2) {
      const secondFranchise = franchiseWithBranches[1];
      const mismatchReq: any = {
        user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
        body: {
          franchiseId: secondFranchise.id, // Franchise B
          instituteId: primaryBranch.id,   // Branch belongs to Franchise A!
          fullName: 'Malicious Allocation Attempt',
          email: `mismatch.${Date.now()}@testqa.edu`,
          designation: 'Mismatched Trainer',
          password: 'Password@2026',
        },
      };
      const mismatchRes = createMockRes();
      await createStaff(mismatchReq, mismatchRes as any);
      console.log(`Status: ${mismatchRes.statusCode}`);
      console.log(`Error Message: ${mismatchRes.data?.error}`);
      console.log(`Mismatched branch correctly rejected (400): ${mismatchRes.statusCode === 400}`);
    } else {
      console.log('Skipping 2-franchise mismatch test (only 1 franchise with branches found)');
    }

    // -------------------------------------------------------------
    // TEST 3: Validation — Missing Franchise or Branch for Super Admin
    // -------------------------------------------------------------
    console.log('\n--- TEST 3: Missing Mandatory Franchise or Branch ---');
    const missingFrReq: any = {
      user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
      body: {
        instituteId: primaryBranch.id,
        fullName: 'Missing Franchise',
        email: `missingfr.${Date.now()}@testqa.edu`,
        designation: 'Trainer',
        password: 'Password@2026',
      },
    };
    const missingFrRes = createMockRes();
    await createStaff(missingFrReq, missingFrRes as any);
    console.log(`Missing Franchise Status: ${missingFrRes.statusCode} (${missingFrRes.data?.error})`);
    console.log(`Rejected with 400: ${missingFrRes.statusCode === 400}`);

    const missingBrReq: any = {
      user: { role: 'SUPER_ADMIN', userId: 'admin-super-id' },
      body: {
        franchiseId: primaryFranchise.id,
        fullName: 'Missing Branch',
        email: `missingbr.${Date.now()}@testqa.edu`,
        designation: 'Trainer',
        password: 'Password@2026',
      },
    };
    const missingBrRes = createMockRes();
    await createStaff(missingBrReq, missingBrRes as any);
    console.log(`Missing Branch Status: ${missingBrRes.statusCode} (${missingBrRes.data?.error})`);
    console.log(`Rejected with 400: ${missingBrRes.statusCode === 400}`);

    // -------------------------------------------------------------
    // TEST 4: Security — Non-Super Admin Cross-Franchise Intrusion
    // -------------------------------------------------------------
    console.log('\n--- TEST 4: Security — Franchisee Cross-Tenant Creation Blocked ---');
    const fakeBranchId = '00000000-0000-0000-0000-000000000001';
    const unauthorizedReq: any = {
      user: {
        role: 'FRANCHISE_OWNER',
        userId: 'franchisee-user-id',
        assignedBranchIds: [primaryBranch.id],
      },
      instituteId: primaryBranch.id,
      franchiseId: primaryFranchise.id,
      body: {
        instituteId: fakeBranchId, // Franchisee attempting to create trainer in another institute!
        fullName: 'Hacker Trainer',
        email: `hacker.${Date.now()}@testqa.edu`,
        designation: 'Unauthorized Trainer',
        password: 'Password@2026',
      },
    };
    const unauthorizedRes = createMockRes();
    await createStaff(unauthorizedReq, unauthorizedRes as any);
    console.log(`Unauthorized creation attempt status: ${unauthorizedRes.statusCode}`);
    console.log(`Response message: ${unauthorizedRes.data?.error}`);
    console.log(`Blocked with 403 Forbidden: ${unauthorizedRes.statusCode === 403}`);

    // -------------------------------------------------------------
    // TEST 5: Franchisee Regression — Standard Franchisee Creation Intact
    // -------------------------------------------------------------
    console.log('\n--- TEST 5: Franchisee Regression — Standard Workflow Preserved ---');
    const franchiseeEmail = `franchisee.trainer.${Date.now()}@testqa.edu`;
    const randomPhone2 = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
    const franchiseeReq: any = {
      user: {
        role: 'FRANCHISE_OWNER',
        userId: franchiseeUserId,
        assignedBranchIds: [primaryBranch.id],
      },
      instituteId: primaryBranch.id,
      franchiseId: primaryFranchise.id,
      body: {
        // Standard Franchisee request: no franchiseId/instituteId specified in body
        fullName: 'Priya Sundaram',
        email: franchiseeEmail,
        phone: randomPhone2,
        designation: 'Frontend React Faculty',
        department: 'Web Technologies',
        employmentType: 'FULL_TIME',
        password: 'Password@2026',
      },
    };
    const franchiseeRes = createMockRes();
    await createStaff(franchiseeReq, franchiseeRes as any);
    console.log(`Franchisee creation status: ${franchiseeRes.statusCode}`);
    if (franchiseeRes.statusCode === 201) {
      const fData = franchiseeRes.data?.data;
      console.log(`SUCCESS! Created Franchisee Trainer:`);
      console.log(`  - Staff ID: ${fData?.staffId}`);
      console.log(`  - Employee Code: ${fData?.employeeCode}`);
      console.log(`  - Belonging to Branch: ${fData?.institute?.name} (${fData?.institute?.id})`);
      if (fData?.user?.id) {
        createdUserIds.push(fData.user.id);
      }
    } else {
      console.error('Franchisee Creation Failed:', franchiseeRes.data);
    }
  } finally {
    // Clean up test records
    if (createdUserIds.length > 0) {
      console.log(`\n[Cleanup] Removing ${createdUserIds.length} test user and staff records...`);
      for (const uid of createdUserIds) {
        await prisma.auditLog.deleteMany({ where: { userId: uid } });
        await prisma.instituteMembership.deleteMany({ where: { userId: uid } });
        const staff = await prisma.staffProfile.findFirst({ where: { userId: uid } });
        if (staff) {
          await prisma.staffBatchAssignment.deleteMany({ where: { staffProfileId: staff.id } });
          await prisma.staffQualification.deleteMany({ where: { staffProfileId: staff.id } });
          await prisma.staffExperience.deleteMany({ where: { staffProfileId: staff.id } });
          await prisma.staffDocument.deleteMany({ where: { staffProfileId: staff.id } });
          await prisma.staffProfile.delete({ where: { id: staff.id } });
        }
        await prisma.user.delete({ where: { id: uid } });
      }
      console.log('[Cleanup] Test database cleanup completed successfully.');
    }
  }

  console.log('\n====================================================');
  console.log('   ALL PHASE 2 VERIFICATION TESTS COMPLETED');
  console.log('====================================================');

  await prisma.$disconnect();
}

runPhase2Verification().catch((err) => {
  console.error('Phase 2 verification test error:', err);
  process.exit(1);
});
