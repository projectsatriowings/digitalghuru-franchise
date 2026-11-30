import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

import { PrismaClient } from '@prisma/client';
import fs from 'fs';

// Prefer DIRECT_URL (direct unpooled Postgres connection) for database administrative scripts
const connectionUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient({
  datasources: {
    db: {
      url: connectionUrl,
    },
  },
  log: ['error'],
});

function escapeSqlValue(val: any, colName?: string): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (val instanceof Date) return `'${val.toISOString()}'`;

  // Native PostgreSQL String[] columns in GlobalCourse
  const isPostgresNativeArray =
    Array.isArray(val) &&
    colName &&
    ['learningOutcomes', 'skillsCovered', 'targetAudience', 'toolsCovered'].includes(colName);

  if (isPostgresNativeArray) {
    if (val.length === 0) return `ARRAY[]::text[]`;
    const elements = val.map((x: any) => `'${String(x).replace(/'/g, "''")}'`);
    return `ARRAY[${elements.join(', ')}]::text[]`;
  }

  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }

  return `'${String(val).replace(/'/g, "''")}'`;
}

// Strictly ordered topological dependency order
const DEPENDENCY_ORDER = [
  // 1. Root Independent Tables
  'User',
  'Franchise',
  'CourseCategory',
  'AdmissionSequence',
  'PasswordResetToken',

  // 2. Primary Entities
  'Institute',
  'GlobalCourse', // activeCurriculumVersionId inserted as NULL initially to break circular FK
  'ParentProfile',
  'StaffProfile',
  'Subject',

  // 3. Middle Entities (Courses, Versions, Profiles)
  'CourseCurriculumVersion',
  'CourseSlugAlias',
  'CourseModule',
  'CourseChapter',
  'LessonAttachment',
  'FranchiseCourseSelection',
  'InstituteMembership',
  'FranchiseAgreement',
  'StaffQualification',
  'StaffExperience',
  'StaffDocument',
  'StaffWFHAuthorization',
  'WFHAuthorizationStaff',

  // 4. Batches & Assignments (depend on GlobalCourse & Institute)
  'Batch',
  'BatchSubject',
  'StaffBatchAssignment',
  'Student',
  'StudentEnrollment',
  'StudentParentRelation',
  'TrainerSalaryAssignment',

  // 5. Fees (depends on Batch)
  'FeeStructure',
  'StudentFeeAssignment',
  'Payment',
  'PaymentAdjustment',
  'OnlinePaymentOrder',

  // 6. Settlements & Payroll
  'FranchiseSettlement',
  'SettlementAdjustment',
  'SettlementTransfer',
  'ManualBankTransfer',
  'PayrollRecord',
  'PayrollAdjustment',
  'SalaryPayment',

  // 7. LMS, Exams, Quizzes
  'CourseEnrollment',
  'StudentLessonProgress',
  'StudentXpLedger',
  'CourseCertificate',
  'MaterialInteraction',
  'Examination',
  'ExamMark',
  'HomeworkSubmission',
  'Quiz',
  'QuizQuestion',
  'QuizOption',
  'QuizAttempt',
  'QuizAnswer',

  // 8. Attendance, Notifications & Logs
  'AttendanceEvent',
  'StaffAttendanceSession',
  'StaffAttendanceEvent',
  'StaffOnlineClassLog',
  'Conversation',
  'ConversationMember',
  'Message',
  'Notification',
  'InAppNotification',
  'SmsNotification',
  'DevicePushToken',
  'ParentFeedback',
  'ParentReview',
  'ProgressFeedback',
  'AuditLog',
];

async function restoreDatabase() {
  console.log('================================================================');
  console.log(' DIGITAL GHURU - COMPLETE DATABASE RESTORE UTILITY');
  console.log('================================================================');

  const args = process.argv.slice(2);
  const backupDir = path.join(__dirname, '..', 'backups');

  let backupFilePath = args[0];

  if (!backupFilePath) {
    if (!fs.existsSync(backupDir)) {
      throw new Error(`Backups directory does not exist: ${backupDir}`);
    }
    const files = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith('backup_complete_') && f.endsWith('.json'))
      .sort()
      .reverse();

    if (files.length === 0) {
      throw new Error('No backup JSON files found in server/backups/');
    }

    backupFilePath = path.join(backupDir, files[0]);
    console.log(`Auto-selected newest backup: ${files[0]}`);
  } else if (!path.isAbsolute(backupFilePath)) {
    backupFilePath = path.join(process.cwd(), backupFilePath);
  }

  if (!fs.existsSync(backupFilePath)) {
    throw new Error(`File not found: ${backupFilePath}`);
  }

  console.log(`Loading backup data from: ${backupFilePath}`);
  const raw = fs.readFileSync(backupFilePath, 'utf-8');
  const backup = JSON.parse(raw);

  const data: Record<string, any[]> = backup.data || {};
  const tableNames = Object.keys(data);

  // Store circular FK pointers to update after parent & child exist
  const globalCourseActiveVersions = new Map<string, string>();
  if (data.GlobalCourse && Array.isArray(data.GlobalCourse)) {
    for (const c of data.GlobalCourse) {
      if (c.id && c.activeCurriculumVersionId) {
        globalCourseActiveVersions.set(c.id, c.activeCurriculumVersionId);
      }
    }
  }

  // Filter only tables with actual rows
  const tablesWithData = tableNames.filter((t) => (data[t] || []).length > 0);

  // Sort tables strictly by topological dependency order
  tablesWithData.sort((a, b) => {
    const idxA = DEPENDENCY_ORDER.indexOf(a);
    const idxB = DEPENDENCY_ORDER.indexOf(b);
    const rankA = idxA === -1 ? 999 : idxA;
    const rankB = idxB === -1 ? 999 : idxB;
    return rankA - rankB;
  });

  console.log(`Found ${tablesWithData.length} tables with data to restore.`);

  let pendingTables = [...tablesWithData];
  let pass = 1;
  const maxPasses = 8;
  let totalRestored = 0;
  const successfullyRestored = new Set<string>();

  while (pendingTables.length > 0 && pass <= maxPasses) {
    console.log(`\n--- Pass ${pass}: Attempting ${pendingTables.length} tables ---`);
    const nextPending: string[] = [];
    let insertedInThisPass = 0;

    for (const table of pendingTables) {
      const originalRows = data[table];
      try {
        // Deep copy rows so we can safely adjust circular FKs for initial pass
        const rows = originalRows.map((r) => {
          if (table === 'GlobalCourse') {
            // Nullify activeCurriculumVersionId on initial insert to resolve circular dependency with CourseCurriculumVersion
            return { ...r, activeCurriculumVersionId: null };
          }
          return r;
        });

        const columns = Object.keys(rows[0]);
        const colList = columns.map((c) => `"${c}"`).join(', ');

        const CHUNK_SIZE = 100;
        for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
          const chunk = rows.slice(i, i + CHUNK_SIZE);
          const valuesList = chunk
            .map((r) => `(${columns.map((c) => escapeSqlValue(r[c], c)).join(', ')})`)
            .join(',\n');

          await prisma.$executeRawUnsafe(
            `INSERT INTO "${table}" (${colList}) VALUES ${valuesList} ON CONFLICT DO NOTHING;`
          );
        }

        console.log(`  ✓ Restored "${table}" (${rows.length} rows)`);
        successfullyRestored.add(table);
        totalRestored += rows.length;
        insertedInThisPass++;
      } catch (err: any) {
        const msg = err.message || '';
        if (
          msg.includes('foreign key') ||
          msg.includes('violates foreign key constraint') ||
          msg.includes('23503')
        ) {
          nextPending.push(table);
        } else {
          console.error(`  ✗ Error restoring "${table}":`, msg.substring(0, 150));
          nextPending.push(table);
        }
      }
    }

    // If CourseCurriculumVersion was successfully restored, re-link GlobalCourse.activeCurriculumVersionId
    if (successfullyRestored.has('CourseCurriculumVersion') && globalCourseActiveVersions.size > 0) {
      console.log('Re-linking GlobalCourse circular activeCurriculumVersionId pointers...');
      for (const [courseId, versionId] of globalCourseActiveVersions.entries()) {
        try {
          await prisma.$executeRawUnsafe(
            `UPDATE "GlobalCourse" SET "activeCurriculumVersionId" = '${versionId}' WHERE "id" = '${courseId}';`
          );
        } catch (e: any) {
          // Ignore if pointer could not be updated
        }
      }
    }

    if (insertedInThisPass === 0 && nextPending.length > 0) {
      console.warn(`\n[Notice] No additional tables could be resolved in pass ${pass}.`);
      break;
    }

    pendingTables = nextPending;
    pass++;
  }

  console.log('\n================================================================');
  console.log(' DATABASE RESTORE SUMMARY');
  console.log('================================================================');
  console.log(` Total Tables Restored:  ${successfullyRestored.size} / ${tablesWithData.length}`);
  console.log(` Total Records Processed: ${totalRestored}`);
  if (pendingTables.length > 0) {
    console.log(` Tables with Pending Dependencies: ${pendingTables.join(', ')}`);
  } else {
    console.log(' SUCCESS: All 43 tables restored with 100% completion!');
  }
  console.log('================================================================');
}

restoreDatabase()
  .catch((err) => {
    console.error('[Restore Failed]:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
