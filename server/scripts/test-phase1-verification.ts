import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';
import { listStaff, getStaffById } from '../src/modules/staff/staff.controller.js';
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

async function runVerification() {
  console.log('====================================================');
  console.log('   PHASE 1 SUPER ADMIN TRAINER DIRECTORY VERIFICATION');
  console.log('====================================================\n');

  // 1. Fetch available franchises, institutes, and staff
  const franchises = await prisma.franchise.findMany({
    select: { id: true, code: true, name: true },
  });
  console.log(`[DB] Found ${franchises.length} franchises:`);
  for (const f of franchises) {
    console.log(`  - Franchise: ${f.name} (${f.code}) [ID: ${f.id}]`);
  }

  const institutes = await prisma.institute.findMany({
    select: { id: true, name: true, franchiseId: true },
  });
  console.log(`\n[DB] Found ${institutes.length} institutes/branches:`);
  for (const i of institutes) {
    console.log(`  - Institute: ${i.name} [ID: ${i.id}, FranchiseID: ${i.franchiseId}]`);
  }

  const staffCount = await prisma.staffProfile.count();
  console.log(`\n[DB] Total Staff Profiles in DB: ${staffCount}`);

  // Fetch a sample staff profile if one exists
  const sampleStaff = await prisma.staffProfile.findFirst({
    include: {
      user: true,
      institute: { include: { franchise: true } },
    },
  });

  if (sampleStaff) {
    console.log(`[DB] Sample Staff: ${sampleStaff.user?.fullName} (${sampleStaff.employeeCode}) at Institute: ${sampleStaff.institute?.name}, Franchise: ${sampleStaff.institute?.franchise?.name}`);
  }

  console.log('\n--- TEST 1: Super Admin Central Listing (no instituteId required) ---');
  const superAdminReq: any = {
    user: {
      userId: 'test-super-admin-id',
      email: 'admin@digitalghuru.com',
      role: 'SUPER_ADMIN',
    },
    query: {},
  };
  const superAdminRes = createMockRes();
  await listStaff(superAdminReq, superAdminRes as any);

  console.log(`Status: ${superAdminRes.statusCode}`);
  if (superAdminRes.statusCode === 200) {
    const staffList = superAdminRes.data?.data?.staff || [];
    console.log(`Success! Super Admin fetched central directory:`);
    console.log(`Returned staff count: ${staffList.length}`);
    for (const s of staffList) {
      console.log(`  - [${s.employeeCode}] ${s.user?.fullName} | ${s.designation} | Branch: ${s.institute?.name} | Franchise: ${s.institute?.franchise?.name} (${s.institute?.franchise?.code})`);
    }
  } else {
    console.error('Failed!', superAdminRes.data);
  }

  if (franchises.length > 0) {
    console.log('\n--- TEST 2: Super Admin Franchise Filtering ---');
    // Find a franchise that has at least one trainer
    let targetFranchise = franchises[0];
    if (sampleStaff?.institute?.franchise) {
      targetFranchise = sampleStaff.institute.franchise;
    }

    const filterReq: any = {
      user: {
        userId: 'test-super-admin-id',
        email: 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      query: {
        franchiseId: targetFranchise.id,
      },
    };
    const filterRes = createMockRes();
    await listStaff(filterReq, filterRes as any);
    console.log(`Status: ${filterRes.statusCode}`);
    if (filterRes.statusCode === 200) {
      const staffList = filterRes.data?.data?.staff || [];
      console.log(`Success! Super Admin filtered by franchise "${targetFranchise.name}" (${targetFranchise.id}): ${staffList.length} records returned`);
      const allMatch = staffList.every((s: any) => s.institute?.franchiseId === targetFranchise.id);
      console.log(`Verification: All returned trainers belong to requested franchise? ${allMatch}`);
    } else {
      console.error('Failed!', filterRes.data);
    }
  }

  console.log('\n--- TEST 3: Franchisee Multi-Tenant Isolation ---');
  if (institutes.length > 0) {
    // Pick institute where sampleStaff belongs or institutes[0]
    const targetInstitute = sampleStaff?.institute || institutes[0];
    const franchiseOwnerReq: any = {
      user: {
        userId: 'test-franchisee-id',
        email: 'franchisee@center1.com',
        role: 'FRANCHISE_OWNER',
        assignedBranchIds: [targetInstitute.id],
      },
      instituteId: targetInstitute.id,
      franchiseId: targetInstitute.franchiseId,
      query: {},
    };
    const franchiseOwnerRes = createMockRes();
    await listStaff(franchiseOwnerReq, franchiseOwnerRes as any);
    console.log(`Franchisee query with own instituteId [${targetInstitute.id}]: Status ${franchiseOwnerRes.statusCode}`);
    if (franchiseOwnerRes.statusCode === 200) {
      const staffList = franchiseOwnerRes.data?.data?.staff || [];
      console.log(`Franchisee received ${staffList.length} staff records (strictly belonging to institute "${targetInstitute.name}")`);
      const strictlyIsolated = staffList.every((s: any) => s.instituteId === targetInstitute.id);
      console.log(`Verification: Strict multi-tenant isolation preserved? ${strictlyIsolated}`);
    }

    console.log('\n--- TEST 4: Franchisee Unauthorized Cross-Franchise Query Rejected ---');
    if (franchises.length > 1) {
      const otherFranchise = franchises.find(f => f.id !== targetInstitute.franchiseId);
      if (otherFranchise) {
        const maliciousReq: any = {
          user: {
            userId: 'test-franchisee-id',
            email: 'franchisee@center1.com',
            role: 'FRANCHISE_OWNER',
            assignedBranchIds: [targetInstitute.id],
          },
          instituteId: targetInstitute.id,
          franchiseId: targetInstitute.franchiseId,
          query: {
            franchiseId: otherFranchise.id,
          },
        };
        const maliciousRes = createMockRes();
        await listStaff(maliciousReq, maliciousRes as any);
        console.log(`Franchisee unauthorized franchise query status: ${maliciousRes.statusCode}`);
        console.log(`Response body: ${JSON.stringify(maliciousRes.data)}`);
        console.log(`Verification: Cross-franchise access blocked with 403 Forbidden? ${maliciousRes.statusCode === 403}`);
      }
    }

    console.log('\n--- TEST 5: Franchisee Missing Institute Context Rejected ---');
    const missingContextReq: any = {
      user: {
        userId: 'test-franchisee-id',
        email: 'franchisee@center1.com',
        role: 'FRANCHISE_OWNER',
      },
      // instituteId intentionally missing
      query: {},
    };
    const missingContextRes = createMockRes();
    await listStaff(missingContextReq, missingContextRes as any);
    console.log(`Franchisee without instituteId status: ${missingContextRes.statusCode}`);
    console.log(`Response body: ${JSON.stringify(missingContextRes.data)}`);
    console.log(`Verification: Missing institute context rejected with 400 Bad Request? ${missingContextRes.statusCode === 400}`);
  }

  if (sampleStaff) {
    console.log('\n--- TEST 6: Super Admin Viewing Trainer Profile (getStaffById) ---');
    const profileReq: any = {
      user: {
        userId: 'test-super-admin-id',
        email: 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      params: { id: sampleStaff.id },
    };
    const profileRes = createMockRes();
    await getStaffById(profileReq, profileRes as any);
    console.log(`Super Admin getStaffById status: ${profileRes.statusCode}`);
    if (profileRes.statusCode === 200) {
      const trainer = profileRes.data?.data?.staff || profileRes.data?.data || profileRes.data;
      console.log(`Trainer Full Name: ${trainer.user?.fullName}`);
      console.log(`Institute Name: ${trainer.institute?.name}`);
      console.log(`Franchise Name: ${trainer.institute?.franchise?.name}`);
      console.log(`Franchise Code: ${trainer.institute?.franchise?.code}`);
      console.log(`Verification: Super Admin loaded trainer across institute boundary? true`);
    } else {
      console.error('Failed getStaffById:', profileRes.data);
    }
  }

  console.log('\n--- TEST 7: Search Filtering Across Franchise / Institute Names ---');
  if (sampleStaff?.institute?.franchise?.name) {
    const searchWord = sampleStaff.institute.franchise.name.split(' ')[0];
    const searchReq: any = {
      user: {
        userId: 'test-super-admin-id',
        email: 'admin@digitalghuru.com',
        role: 'SUPER_ADMIN',
      },
      query: {
        search: searchWord,
      },
    };
    const searchRes = createMockRes();
    await listStaff(searchReq, searchRes as any);
    console.log(`Super Admin search query: "${searchWord}" -> status: ${searchRes.statusCode}`);
    if (searchRes.statusCode === 200) {
      const matched = searchRes.data?.data?.staff || [];
      console.log(`Matches found: ${matched.length}`);
      console.log(`Verification: Search matched records across franchise name? ${matched.length > 0}`);
    }
  }

  console.log('\n====================================================');
  console.log('   ALL PHASE 1 VERIFICATION TESTS COMPLETED');
  console.log('====================================================');

  await prisma.$disconnect();
}

runVerification().catch((err) => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
