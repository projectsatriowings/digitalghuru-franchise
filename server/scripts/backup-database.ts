import { prisma } from '../src/prisma';
import fs from 'fs';
import path from 'path';

function escapeSqlValue(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  if (val instanceof Date) return `'${val.toISOString()}'`;
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

async function backupDatabase() {
  console.log('================================================================');
  console.log(' DIGITAL GHURU - COMPLETE DATABASE BACKUP UTILITY');
  console.log('================================================================');

  const startTime = Date.now();
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupDir = path.join(__dirname, '..', 'backups');

  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  // 1. Fetch all public tables from Postgres catalog
  console.log('[1/4] Discovering database tables...');
  const tables = await prisma.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename 
    FROM pg_tables 
    WHERE schemaname = 'public' 
      AND tablename NOT LIKE '_prisma%'
    ORDER BY tablename ASC;
  `;

  console.log(`Found ${tables.length} tables in database.`);

  const backupData: Record<string, any[]> = {};
  const summary: Record<string, number> = {};
  let totalRows = 0;

  // SQL file stream
  const sqlFilePath = path.join(backupDir, `backup_complete_${timestamp}.sql`);
  const sqlStream = fs.createWriteStream(sqlFilePath, { encoding: 'utf-8' });

  sqlStream.write(`-- ========================================================\n`);
  sqlStream.write(`-- DIGITAL GHURU COMPLETE DATABASE BACKUP\n`);
  sqlStream.write(`-- Timestamp: ${new Date().toISOString()}\n`);
  sqlStream.write(`-- ========================================================\n\n`);
  sqlStream.write(`SET statement_timeout = 0;\n`);
  sqlStream.write(`SET client_encoding = 'UTF8';\n`);
  sqlStream.write(`SET session_replication_role = 'replica'; -- Temporarily disable FK constraints\n\n`);

  // 2. Extract data for each table
  console.log('[2/4] Extracting table records and generating SQL + JSON...');
  for (const { tablename } of tables) {
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM "${tablename}"`);
      backupData[tablename] = rows;
      summary[tablename] = rows.length;
      totalRows += rows.length;

      if (rows.length > 0) {
        sqlStream.write(`-- Data for table: "${tablename}" (${rows.length} rows)\n`);
        const columns = Object.keys(rows[0]);
        const colList = columns.map((c) => `"${c}"`).join(', ');

        for (const row of rows) {
          const valList = columns.map((c) => escapeSqlValue(row[c])).join(', ');
          sqlStream.write(`INSERT INTO "${tablename}" (${colList}) VALUES (${valList});\n`);
        }
        sqlStream.write(`\n`);
      }

      console.log(`  ✓ Table "${tablename}": ${rows.length} rows`);
    } catch (err: any) {
      console.error(`  ✗ Error dumping "${tablename}":`, err.message);
      backupData[tablename] = [];
      summary[tablename] = 0;
    }
  }

  sqlStream.write(`SET session_replication_role = 'DEFAULT'; -- Re-enable FK constraints\n`);
  sqlStream.write(`-- Backup Completed Successfully\n`);
  sqlStream.end();

  // 3. Write JSON file
  console.log('[3/4] Writing JSON backup file...');
  const jsonFilePath = path.join(backupDir, `backup_complete_${timestamp}.json`);
  const manifest = {
    generatedAt: new Date().toISOString(),
    totalTables: tables.length,
    totalRows,
    tableSummary: summary,
    data: backupData,
  };
  fs.writeFileSync(jsonFilePath, JSON.stringify(manifest, null, 2), 'utf-8');

  // 4. Output Summary
  const durationSec = ((Date.now() - startTime) / 1000).toFixed(2);
  const jsonSizeMb = (fs.statSync(jsonFilePath).size / (1024 * 1024)).toFixed(2);
  const sqlSizeMb = (fs.statSync(sqlFilePath).size / (1024 * 1024)).toFixed(2);

  console.log('================================================================');
  console.log(' DATABASE BACKUP COMPLETED SUCCESSFULLY');
  console.log('================================================================');
  console.log(` SQL Dump File:  ${sqlFilePath} (${sqlSizeMb} MB)`);
  console.log(` JSON Data File: ${jsonFilePath} (${jsonSizeMb} MB)`);
  console.log(` Total Tables:   ${tables.length}`);
  console.log(` Total Records:  ${totalRows}`);
  console.log(` Duration:       ${durationSec}s`);
  console.log('================================================================');
}

backupDatabase()
  .catch((err) => {
    console.error('[Backup Failed]:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
