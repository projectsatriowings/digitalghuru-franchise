import '../src/db-bridge.js';
import { prisma } from '../src/prisma.js';

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, email: true, phone: true, fullName: true, role: true, isActive: true },
    orderBy: { role: 'asc' },
  });
  console.log('Total Users in DB:', users.length);
  const byRole: Record<string, any[]> = {};
  for (const u of users) {
    byRole[u.role] = byRole[u.role] || [];
    byRole[u.role].push(u);
  }
  for (const [r, list] of Object.entries(byRole)) {
    console.log(`Role: ${r} (Count: ${list.length})`);
    for (const item of list.slice(0, 5)) {
      console.log(`  - ${item.fullName} | Email: ${item.email} | Phone: ${item.phone} | Active: ${item.isActive} [ID: ${item.id}]`);
    }
  }

  const franchises = await prisma.franchise.findMany({
    select: {
      id: true,
      name: true,
      code: true,
      status: true,
      ownerUserId: true,
      branches: { select: { id: true, name: true, code: true } },
    },
  });
  console.log('\nFranchises:', franchises.length);
  for (const f of franchises) {
    console.log(`  - ${f.name} (${f.code}) | Status: ${f.status} | Owner User ID: ${f.ownerUserId} | Branches: ${f.branches.length}`);
    for (const b of f.branches) {
      console.log(`      * Branch: ${b.name} (${b.code}) [ID: ${b.id}]`);
    }
  }

  const students = await prisma.student.count();
  const staff = await prisma.staffProfile.count();
  const parents = await prisma.parentProfile.count();
  const parentRelations = await prisma.studentParentRelation.count();
  const payments = await prisma.payment.count();
  const settlements = await prisma.franchiseSettlement.count();
  const batches = await prisma.batch.count();
  const globalCourses = await prisma.globalCourse.count();
  const franchiseCourses = await prisma.franchiseCourseSelection.count();
  const attendanceEvents = await prisma.attendanceEvent.count();
  const exams = await prisma.examination.count();
  const materials = await prisma.learningMaterial.count();
  const lessons = await prisma.courseChapter.count();
  const agreements = await prisma.franchiseAgreement.count();

  console.log(`\nEntity Counts in Database:`);
  console.log(`  - Students: ${students}`);
  console.log(`  - Staff Profiles (Trainers): ${staff}`);
  console.log(`  - Parent Profiles: ${parents}`);
  console.log(`  - Student-Parent Relations: ${parentRelations}`);
  console.log(`  - Batches: ${batches}`);
  console.log(`  - Global Courses: ${globalCourses}`);
  console.log(`  - Franchise Course Selections: ${franchiseCourses}`);
  console.log(`  - Course Chapters / Lessons: ${lessons}`);
  console.log(`  - Attendance Events: ${attendanceEvents}`);
  console.log(`  - Examinations: ${exams}`);
  console.log(`  - Learning Materials: ${materials}`);
  console.log(`  - Payments: ${payments}`);
  console.log(`  - Franchise Agreements: ${agreements}`);
  console.log(`  - Franchise Settlements: ${settlements}`);

  await prisma.$disconnect();
}

main().catch(console.error);
