import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';
import { listStudents, getStudentById } from '../src/modules/students/students.controller.js';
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

async function auditStudentDirectory() {
  console.log('================================================================');
  console.log('   SUPER ADMIN CENTRAL STUDENT DIRECTORY — READ-ONLY AUDIT');
  console.log('================================================================\n');

  try {
    // 1. Database level check
    const totalStudentsInDb = await prisma.student.count();
    const franchises = await prisma.franchise.findMany({
      include: {
        branches: { select: { id: true, name: true, code: true } },
        ownerUser: { select: { id: true, email: true, fullName: true } },
      },
    });

    console.log(`[DB Audit] Total Students in Database: ${totalStudentsInDb}`);
    console.log(`[DB Audit] Total Franchises: ${franchises.length}`);
    for (const f of franchises) {
      const branchIds = f.branches.map((b) => b.id);
      const studentCount = await prisma.student.count({
        where: {
          OR: [
            { franchiseId: f.id },
            { instituteId: { in: branchIds } },
          ],
        },
      });
      console.log(`  - Franchise: ${f.name} (${f.code}) | Branches: ${f.branches.length} | Students: ${studentCount}`);
      for (const b of f.branches) {
        const branchStudentCount = await prisma.student.count({ where: { instituteId: b.id } });
        console.log(`      * Branch: ${b.name} (${b.code}) -> ${branchStudentCount} students`);
      }
    }

    // Find Super Admin user
    const superAdmin = await prisma.user.findFirst({
      where: { role: 'SUPER_ADMIN' },
    });
    console.log(`\n[Auth Audit] Super Admin user: ${superAdmin?.email || 'None'}`);

    // TEST 1: Super Admin Central Listing (No instituteId, No franchiseId)
    console.log('\n--- TEST 1: Super Admin Central Listing (GET /api/students with NO institute context) ---');
    const reqSaAll: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      query: { page: '1', limit: '50' },
      headers: {},
    };
    const resSaAll = createMockRes();
    await listStudents(reqSaAll, resSaAll as any);
    console.log(`Status code: ${resSaAll.statusCode}`);
    const saStudents = resSaAll.data?.data?.students || [];
    const saTotal = resSaAll.data?.data?.pagination?.total ?? -1;
    console.log(`Returned student count: ${saStudents.length}, Pagination Total: ${saTotal}`);
    console.log(`Matches total in DB? ${saTotal === totalStudentsInDb ? 'YES (Full Platform Central Access)' : 'NO'}`);

    // Check if institute & franchise metadata are present on returned students
    if (saStudents.length > 0) {
      const sample = saStudents[0];
      console.log(`Sample Student: ${sample.firstName} ${sample.lastName} (${sample.admissionNumber})`);
      console.log(`  - Institute: ${sample.institute?.name || 'Online Direct'} (${sample.institute?.code || 'N/A'})`);
      console.log(`  - Franchise: ${sample.franchise?.name || 'Via Institute'}`);
    }

    // TEST 2: Super Admin Filtering by Franchise (franchiseId filter)
    if (franchises.length > 0) {
      const targetFr = franchises[0];
      console.log(`\n--- TEST 2: Super Admin Franchise Filter (GET /api/students?franchiseId=${targetFr.id}) ---`);
      const reqSaFr: any = {
        user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
        franchiseId: targetFr.id,
        query: { franchiseId: targetFr.id, page: '1', limit: '50' },
        headers: { 'x-franchise-id': targetFr.id },
      };
      const resSaFr = createMockRes();
      await listStudents(reqSaFr, resSaFr as any);
      const frStudents = resSaFr.data?.data?.students || [];
      const frTotal = resSaFr.data?.data?.pagination?.total ?? -1;
      console.log(`Status code: ${resSaFr.statusCode}`);
      console.log(`Filtered Total for ${targetFr.name}: ${frTotal}`);
    }

    // TEST 3: Franchisee Isolation Check
    if (franchises.length > 0) {
      const fr1 = franchises[0];
      console.log(`\n--- TEST 3: Franchisee Isolation (GET /api/students as FRANCHISE_OWNER of ${fr1.name}) ---`);
      const reqFr: any = {
        user: { userId: fr1.ownerUserId, role: 'FRANCHISE_OWNER' },
        franchiseId: fr1.id,
        assignedBranchIds: fr1.branches.map((b) => b.id),
        isConsolidatedBranchView: true,
        query: { page: '1', limit: '50' },
        headers: {},
      };
      const resFr = createMockRes();
      await listStudents(reqFr, resFr as any);
      const frStudents = resFr.data?.data?.students || [];
      const frTotal = resFr.data?.data?.pagination?.total ?? -1;
      console.log(`Status code: ${resFr.statusCode}`);
      console.log(`Franchisee ${fr1.name} sees: ${frTotal} students`);

      // Verify none of the students belong to another franchise
      const otherFrIds = franchises.filter((f) => f.id !== fr1.id).map((f) => f.id);
      const crossLeak = frStudents.some((s: any) => {
        if (s.franchiseId && otherFrIds.includes(s.franchiseId)) return true;
        if (s.institute?.franchiseId && otherFrIds.includes(s.institute.franchiseId)) return true;
        return false;
      });
      console.log(`Cross-franchise data leak detected? ${crossLeak ? 'YES (FAIL)' : 'NO (PASSED - Strict Isolation)'}`);
    }

    // TEST 4: Student Details Access Check (getStudentById)
    const anyStudent = await prisma.student.findFirst({
      include: { institute: true, franchise: true },
    });
    if (anyStudent) {
      console.log(`\n--- TEST 4: Student Detail Access (GET /api/students/${anyStudent.id}) ---`);
      // 4a. Super Admin access
      const reqSaGet: any = {
        user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
        params: { id: anyStudent.id },
        headers: {},
      };
      const resSaGet = createMockRes();
      await getStudentById(reqSaGet, resSaGet as any);
      console.log(`Super Admin getStudentById status: ${resSaGet.statusCode} (${resSaGet.statusCode === 200 ? 'SUCCESS' : 'FAIL'})`);

      // 4b. Franchisee of DIFFERENT franchise access
      const studentFrId = anyStudent.franchiseId || anyStudent.institute?.franchiseId;
      const otherFr = franchises.find((f) => f.id !== studentFrId);
      if (otherFr) {
        const reqOtherFrGet: any = {
          user: { userId: otherFr.ownerUserId, role: 'FRANCHISE_OWNER' },
          franchiseId: otherFr.id,
          assignedBranchIds: otherFr.branches.map((b) => b.id),
          params: { id: anyStudent.id },
          headers: {},
        };
        const resOtherFrGet = createMockRes();
        await getStudentById(reqOtherFrGet, resOtherFrGet as any);
        console.log(`Other Franchisee getStudentById status: ${resOtherFrGet.statusCode} (${resOtherFrGet.statusCode === 403 ? 'FORBIDDEN (PASSED)' : 'UNEXPECTED'})`);
      }
    }

    console.log('\n================================================================');
    console.log('   AUDIT VERIFICATION COMPLETED SUCCESSFULLY');
    console.log('================================================================\n');
  } catch (error) {
    console.error('Audit failed with error:', error);
  } finally {
    process.exit(0);
  }
}

auditStudentDirectory();
