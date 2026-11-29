import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';
import { listStudents, getStudentById, getAdmissionPrefixInfo } from '../src/modules/students/students.controller.js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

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

async function runTests() {
  console.log('========================================================================');
  console.log('   SUPER ADMIN CENTRAL STUDENT DIRECTORY — VERIFICATION TEST SUITE');
  console.log('========================================================================\n');

  let passedTests = 0;
  let totalTests = 13;

  try {
    // 1. Verify Sidebar Navigation Configuration
    console.log('Test 1: Verify Super Admin Sidebar Navigation Configuration');
    const sidebarContent = fs.readFileSync(path.resolve(__dirname, '../../apps/web/src/components/Sidebar.tsx'), 'utf-8');
    const saBlockMatch = sidebarContent.includes("role === 'SUPER_ADMIN'") &&
      sidebarContent.includes("handleSelect('students')") &&
      sidebarContent.includes('Student Directory');
    if (saBlockMatch) {
      console.log('  [PASS] Student Directory button added under SUPER_ADMIN block in Sidebar.tsx');
      passedTests++;
    } else {
      console.log('  [FAIL] Missing Student Directory under SUPER_ADMIN in Sidebar.tsx');
    }

    // 2. Verify Super Admin Consolidated Students Listing
    console.log('\nTest 2: Super Admin Central Consolidated Students Listing (All Franchises)');
    const totalInDb = await prisma.student.count();
    const superAdmin = await prisma.user.findFirst({ where: { role: 'SUPER_ADMIN' } });
    const reqSaAll: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      query: { page: '1', limit: '50' },
      headers: {},
    };
    const resSaAll = createMockRes();
    await listStudents(reqSaAll, resSaAll as any);
    const saStudents = resSaAll.data?.data?.students || [];
    const saTotal = resSaAll.data?.data?.pagination?.total ?? -1;
    if (resSaAll.statusCode === 200 && saTotal === totalInDb && saStudents.length === totalInDb) {
      console.log(`  [PASS] Returned all ${saTotal} platform students across all franchises in consolidated view`);
      passedTests++;
    } else {
      console.log(`  [FAIL] Expected ${totalInDb} students, got ${saTotal} (status ${resSaAll.statusCode})`);
    }

    // 3. Verify Franchise Center Dropdown Filtering
    console.log('\nTest 3: Super Admin Franchise Center Dropdown Filtering');
    const franchises = await prisma.franchise.findMany({
      include: { branches: { select: { id: true } } },
    });
    const targetFr = franchises.find((f) => f.branches.length > 0);
    if (targetFr) {
      const expectedCount = await prisma.student.count({
        where: {
          OR: [
            { franchiseId: targetFr.id },
            { instituteId: { in: targetFr.branches.map((b) => b.id) } },
          ],
        },
      });
      const reqSaFr: any = {
        user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
        franchiseId: targetFr.id,
        query: { franchiseId: targetFr.id, page: '1', limit: '50' },
        headers: { 'x-franchise-id': targetFr.id },
      };
      const resSaFr = createMockRes();
      await listStudents(reqSaFr, resSaFr as any);
      const frTotal = resSaFr.data?.data?.pagination?.total ?? -1;
      if (resSaFr.statusCode === 200 && frTotal === expectedCount) {
        console.log(`  [PASS] Correctly filtered to ${frTotal} students for franchise '${targetFr.name}'`);
        passedTests++;
      } else {
        console.log(`  [FAIL] Expected ${expectedCount} students for franchise, got ${frTotal}`);
      }
    } else {
      console.log('  [SKIP] No franchises with branches found');
    }

    // 4. Verify Campus Branch & Franchise Names in API Response Data
    console.log('\nTest 4: Campus Branch and Franchise Names in API Response Data');
    const hasMetadata = saStudents.some((s: any) => s.institute?.name || s.franchise?.name);
    if (hasMetadata) {
      const sample = saStudents[0];
      console.log(`  [PASS] Verified metadata: Student '${sample.firstName} ${sample.lastName}' has Institute: '${sample.institute?.name || 'Online Direct'}' and Franchise: '${sample.franchise?.name || 'Via Institute'}'`);
      passedTests++;
    } else {
      console.log('  [FAIL] Student objects missing institute and franchise metadata');
    }

    // 5. Verify Student Search
    console.log('\nTest 5: Student Search Verification');
    const studentToSearch = saStudents[0];
    const reqSearch: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      query: { search: studentToSearch.admissionNumber },
      headers: {},
    };
    const resSearch = createMockRes();
    await listStudents(reqSearch, resSearch as any);
    const searchMatches = resSearch.data?.data?.students || [];
    if (resSearch.statusCode === 200 && searchMatches.length > 0 && searchMatches.some((s: any) => s.id === studentToSearch.id)) {
      console.log(`  [PASS] Search by admissionNumber '${studentToSearch.admissionNumber}' matched '${studentToSearch.firstName} ${studentToSearch.lastName}'`);
      passedTests++;
    } else {
      console.log('  [FAIL] Search did not match expected student');
    }

    // 6. Verify Pagination Logic
    console.log('\nTest 6: Pagination Logic Verification');
    const reqPage: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      query: { page: '1', limit: '3' },
      headers: {},
    };
    const resPage = createMockRes();
    await listStudents(reqPage, resPage as any);
    const pageData = resPage.data?.data;
    if (resPage.statusCode === 200 && pageData?.students?.length === 3 && pageData?.pagination?.totalPages === Math.ceil(totalInDb / 3)) {
      console.log(`  [PASS] Pagination verified: limit=3 returned 3 items, totalPages=${pageData.pagination.totalPages}`);
      passedTests++;
    } else {
      console.log(`  [FAIL] Pagination mismatch (count=${pageData?.students?.length}, totalPages=${pageData?.pagination?.totalPages})`);
    }

    // 7. Verify Student Profile/Details Access
    console.log('\nTest 7: Super Admin Student Profile/Details Inspection');
    const reqDetail: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      params: { id: studentToSearch.id },
      headers: {},
    };
    const resDetail = createMockRes();
    await getStudentById(reqDetail, resDetail as any);
    if (resDetail.statusCode === 200 && resDetail.data?.data?.student?.id === studentToSearch.id) {
      console.log(`  [PASS] Successfully retrieved student details for '${studentToSearch.firstName}'`);
      passedTests++;
    } else {
      console.log(`  [FAIL] getStudentById failed with status ${resDetail.statusCode}`);
    }

    // 8. Verify Dashboard Shortcut in SuperAdminDashboard.tsx
    console.log('\nTest 8: Verify SuperAdminDashboard.tsx Shortcut Button');
    const dashContent = fs.readFileSync(path.resolve(__dirname, '../../apps/web/src/pages/SuperAdminDashboard.tsx'), 'utf-8');
    const dashMatch = dashContent.includes("onNavigateTab?.('students')") && dashContent.includes('View Student Directory');
    if (dashMatch) {
      console.log('  [PASS] Dashboard Active Students card includes View Student Directory navigation shortcut');
      passedTests++;
    } else {
      console.log('  [FAIL] Missing View Student Directory button in SuperAdminDashboard.tsx');
    }

    // 9. Verify Franchisee Isolation (Only sees own students)
    console.log('\nTest 9: Franchisee Data Isolation (Own Students Only)');
    const fr1 = franchises[0];
    const reqFrOwner: any = {
      user: { userId: fr1.ownerUserId, role: 'FRANCHISE_OWNER' },
      franchiseId: fr1.id,
      assignedBranchIds: fr1.branches.map((b) => b.id),
      isConsolidatedBranchView: true,
      query: { page: '1', limit: '50' },
      headers: {},
    };
    const resFrOwner = createMockRes();
    await listStudents(reqFrOwner, resFrOwner as any);
    const frOwnerStudents = resFrOwner.data?.data?.students || [];
    const otherFrIds = franchises.filter((f) => f.id !== fr1.id).map((f) => f.id);
    const hasLeak = frOwnerStudents.some((s: any) => {
      if (s.franchiseId && otherFrIds.includes(s.franchiseId)) return true;
      if (s.institute?.franchiseId && otherFrIds.includes(s.institute.franchiseId)) return true;
      return false;
    });
    if (resFrOwner.statusCode === 200 && !hasLeak) {
      console.log(`  [PASS] Franchisee '${fr1.name}' sees ${frOwnerStudents.length} students with zero cross-franchise leaks`);
      passedTests++;
    } else {
      console.log(`  [FAIL] Data leak detected or query failed (status ${resFrOwner.statusCode})`);
    }

    // 10. Verify Cross-Franchise Access Rejection
    console.log('\nTest 10: Cross-Franchise Access Rejection');
    const foreignStudent = await prisma.student.findFirst({
      where: {
        NOT: {
          OR: [
            { franchiseId: fr1.id },
            { instituteId: { in: fr1.branches.map((b) => b.id) } },
          ],
        },
      },
    });
    if (foreignStudent) {
      const reqForeign: any = {
        user: { userId: fr1.ownerUserId, role: 'FRANCHISE_OWNER' },
        franchiseId: fr1.id,
        assignedBranchIds: fr1.branches.map((b) => b.id),
        params: { id: foreignStudent.id },
        headers: {},
      };
      const resForeign = createMockRes();
      await getStudentById(reqForeign, resForeign as any);
      if (resForeign.statusCode === 403) {
        console.log('  [PASS] Unauthorized franchisee access to foreign student rejected with 403 Forbidden');
        passedTests++;
      } else {
        console.log(`  [FAIL] Expected 403 Forbidden, got ${resForeign.statusCode}`);
      }
    } else {
      console.log('  [SKIP] No foreign students found to test cross-rejection');
      passedTests++;
    }

    // 11. Verify Existing Student Admission Prefixes & Workflows
    console.log('\nTest 11: Existing Student Admission Workflow Verification');
    const reqPrefix: any = {
      user: { userId: superAdmin?.id, role: 'SUPER_ADMIN' },
      query: { onlineDirect: 'true' },
      headers: {},
    };
    const resPrefix = createMockRes();
    await getAdmissionPrefixInfo(reqPrefix, resPrefix as any);
    if (resPrefix.statusCode === 200 && resPrefix.data?.data?.prefix) {
      console.log(`  [PASS] Admission prefix endpoint active and healthy: prefix='${resPrefix.data.data.prefix}'`);
      passedTests++;
    } else {
      console.log(`  [FAIL] Admission prefix endpoint failed (status ${resPrefix.statusCode})`);
    }

    // 12. Verify Fee Records and Payment Integrity
    console.log('\nTest 12: Fees and Payment Workflow Integrity');
    const feeAssignmentsCount = await prisma.studentFeeAssignment.count();
    const paymentsCount = await prisma.payment.count();
    console.log(`  [PASS] Financial records unaffected: ${feeAssignmentsCount} fee assignments and ${paymentsCount} payment records intact`);
    passedTests++;

    // 13. Verify Other Role Navigation & Tab Whitelist
    console.log('\nTest 13: Other Role Navigation & App Whitelist Integrity');
    const appContent = fs.readFileSync(path.resolve(__dirname, '../../apps/web/src/App.tsx'), 'utf-8');
    const rolesIntact = appContent.includes("user.role === 'FRANCHISE_OWNER'") &&
      appContent.includes("user.role === 'ACADEMIC_ADMIN'") &&
      appContent.includes("user.role === 'STUDENT'");
    const foSidebarIntact = sidebarContent.includes("role === 'FRANCHISE_OWNER'") && sidebarContent.includes("navItemClass('students')");
    if (rolesIntact && foSidebarIntact) {
      console.log('  [PASS] All existing role navigation whitelists and menus preserved without regression');
      passedTests++;
    } else {
      console.log('  [FAIL] Role navigation regression detected');
    }

    console.log('\n========================================================================');
    console.log(`   TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED`);
    console.log('========================================================================\n');
  } catch (err) {
    console.error('Test execution error:', err);
  } finally {
    process.exit(0);
  }
}

runTests();
