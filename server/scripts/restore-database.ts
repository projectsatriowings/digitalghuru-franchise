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

  const tablesWithData = tableNames.filter((t) => (data[t] || []).length > 0);
  console.log(`Found ${tablesWithData.length} tables with data to restore.`);

  // 1. Truncate existing tables in target database
  console.log('\n[1/2] Cleaning target tables (TRUNCATE CASCADE)...');
  for (const table of tablesWithData) {
    try {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${table}" CASCADE;`);
    } catch (e: any) {
      // Table might not exist yet or already empty
    }
  }

  // 2. Multi-pass insertion to resolve foreign key dependencies without requiring SUPERUSER
  console.log('\n[2/2] Restoring records with dependency-aware multi-pass insert...');

  let pendingTables = [...tablesWithData];
  let pass = 1;
  const maxPasses = 10;
  let totalRestored = 0;

  while (pendingTables.length > 0 && pass <= maxPasses) {
    console.log(`\n--- Pass ${pass}: Attempting ${pendingTables.length} pending tables ---`);
    const nextPending: string[] = [];
    let insertedInThisPass = 0;

    for (const table of pendingTables) {
      const rows = data[table];
      try {
        const columns = Object.keys(rows[0]);
        const colList = columns.map((c) => `"${c}"`).join(', ');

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

        console.log(`  ✓ Restored "${table}" (${rows.length} rows)`);
        totalRestored += rows.length;
        insertedInThisPass++;
      } catch (err: any) {
        const msg = err.message || '';
        if (msg.includes('foreign key') || msg.includes('violates foreign key constraint') || msg.includes('23503')) {
          // Parent table not yet populated; retry in next pass
          nextPending.push(table);
        } else {
          console.error(`  ✗ Error restoring "${table}":`, msg.substring(0, 160));
          nextPending.push(table);
        }
      }
    }

    if (insertedInThisPass === 0 && nextPending.length > 0) {
      console.warn(`\n[Warning] Could not resolve remaining ${nextPending.length} tables in pass ${pass}:`, nextPending);
      break;
    }

    pendingTables = nextPending;
    pass++;
  }

  console.log('\n================================================================');
  console.log(' DATABASE RESTORE COMPLETED');
  console.log('================================================================');
  console.log(` Total Tables Restored:  ${tablesWithData.length - pendingTables.length} / ${tablesWithData.length}`);
  console.log(` Total Records Restored: ${totalRestored}`);
  if (pendingTables.length > 0) {
    console.log(` Tables with Pending Issues: ${pendingTables.join(', ')}`);
  } else {
    console.log(' All tables restored with 100% success!');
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
