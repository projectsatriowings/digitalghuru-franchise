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

async function restoreDatabase() {
  console.log('================================================================');
  console.log(' DIGITAL GHURU - DATABASE RESTORE UTILITY');
  console.log('================================================================');

  const args = process.argv.slice(2);
  const backupDir = path.join(__dirname, '..', 'backups');

  let backupFilePath = args[0];

  // If no path specified, find the newest JSON backup file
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

  console.log(`Found ${tableNames.length} tables to restore.`);

  // Temporarily disable foreign key constraints
  console.log('Disabling foreign key constraints...');
  await prisma.$executeRawUnsafe(`SET session_replication_role = 'replica';`);

  let totalRestored = 0;

  for (const table of tableNames) {
    const rows = data[table];
    if (!rows || rows.length === 0) continue;

    console.log(`Restoring table "${table}" (${rows.length} rows)...`);

    // Clean existing table records in target
    await prisma.$executeRawUnsafe(`DELETE FROM "${table}";`);

    const columns = Object.keys(rows[0]);
    const colList = columns.map((c) => `"${c}"`).join(', ');

    // Batch insert in chunks of 100
    const CHUNK_SIZE = 100;
    for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
      const chunk = rows.slice(i, i + CHUNK_SIZE);
      const valuesList = chunk
        .map((r) => `(${columns.map((c) => escapeSqlValue(r[c])).join(', ')})`)
        .join(',\n');

      await prisma.$executeRawUnsafe(
        `INSERT INTO "${table}" (${colList}) VALUES ${valuesList};`
      );
    }

    totalRestored += rows.length;
  }

  // Re-enable foreign key constraints
  console.log('Re-enabling foreign key constraints...');
  await prisma.$executeRawUnsafe(`SET session_replication_role = 'DEFAULT';`);

  console.log('================================================================');
  console.log(' DATABASE RESTORE COMPLETED SUCCESSFULLY');
  console.log('================================================================');
  console.log(` Total Tables Restored: ${tableNames.length}`);
  console.log(` Total Records Restored: ${totalRestored}`);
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
