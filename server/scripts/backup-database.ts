import { prisma } from '../src/prisma';
import fs from 'fs';
import path from 'path';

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
  console.log('[1/3] Discovering database tables...');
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

  // 2. Extract data for each table
  console.log('[2/3] Extracting table records...');
  for (const { tablename } of tables) {
    try {
      const rows: any[] = await prisma.$queryRawUnsafe(`SELECT * FROM "${tablename}"`);
      backupData[tablename] = rows;
      summary[tablename] = rows.length;
      totalRows += rows.length;
      console.log(`  ✓ Table "${tablename}": ${rows.length} rows`);
    } catch (err: any) {
      console.error(`  ✗ Error dumping "${tablename}":`, err.message);
      backupData[tablename] = [];
      summary[tablename] = 0;
    }
  }

  // 3. Write output file
  console.log('[3/3] Writing backup file...');
  const backupFilePath = path.join(backupDir, `backup_complete_${timestamp}.json`);
  const manifest = {
    generatedAt: new Date().toISOString(),
    totalTables: tables.length,
    totalRows,
    tableSummary: summary,
    data: backupData,
  };

  fs.writeFileSync(backupFilePath, JSON.stringify(manifest, null, 2), 'utf-8');

  const durationSec = ((Date.now() - startTime) / 1000).toFixed(2);
  const fileSizeMb = (fs.statSync(backupFilePath).size / (1024 * 1024)).toFixed(2);

  console.log('================================================================');
  console.log(' DATABASE BACKUP COMPLETED SUCCESSFULLY');
  console.log('================================================================');
  console.log(` File Saved: ${backupFilePath}`);
  console.log(` File Size:  ${fileSizeMb} MB`);
  console.log(` Total Tables: ${tables.length}`);
  console.log(` Total Records: ${totalRows}`);
  console.log(` Duration:   ${durationSec}s`);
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
