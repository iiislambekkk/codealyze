/* eslint-disable @typescript-eslint/no-require-imports */
require('dotenv').config({ quiet: true });
const Database = require('better-sqlite3');
const { Client, types } = require('pg');

const quote = name => '"' + name.replaceAll('"', '""') + '"';

function convert(value, type) {
  if (value === null) return null;
  if (type === 'JSONB') return JSON.stringify(value);
  if (type === 'DATETIME') return value.toISOString();
  if (type === 'BOOLEAN') return Number(value);
  return value;
}

async function main() {
  const sourceUrl = process.env.POSTGRES_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!sourceUrl || !/^postgres(?:ql)?:\/\//.test(sourceUrl)) {
    throw new Error('Set POSTGRES_DATABASE_URL to the source PostgreSQL connection URL.');
  }
  const targetUrl = process.env.SQLITE_DATABASE_URL ?? 'file:./prisma/codegrade.sqlite';
  const source = new Client({
    connectionString: sourceUrl,
    connectionTimeoutMillis: 10000,
    types: {
      getTypeParser(oid, format) {
        // Prisma's PostgreSQL timestamp without time zone columns store UTC.
        return oid === 1114 ? value => new Date(value.replace(' ', 'T') + 'Z') : types.getTypeParser(oid, format);
      },
    },
  });
  const target = new Database(targetUrl.replace(/^file:/, ''), { fileMustExist: true });
  try {
    const tables = target.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name <> '_prisma_migrations' ORDER BY name").pluck().all();
    if (!tables.includes('user')) throw new Error('Run pnpm db:migrate on the target first.');
    await source.connect();
    await source.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    target.exec('BEGIN IMMEDIATE');
    target.pragma('defer_foreign_keys = ON');
    let total = 0;
    for (const table of tables) {
      const name = quote(table);
      if (target.prepare(`SELECT 1 FROM ${name} LIMIT 1`).get()) {
        throw new Error('The target database must be empty.');
      }
      const columns = target.pragma(`table_info(${name})`)
        .filter(column => !(['Assignment', 'AssignmentVersion'].includes(table) && column.name === 'rubric'));
      const fields = columns.map(column => quote(column.name)).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const insert = target.prepare(`INSERT INTO ${name} (${fields}) VALUES (${placeholders})`);
      await source.query(`DECLARE import_rows NO SCROLL CURSOR FOR SELECT ${fields} FROM public.${name}`);
      while (true) {
        const { rows } = await source.query('FETCH FORWARD 500 FROM import_rows');
        for (const row of rows) insert.run(columns.map(column => convert(row[column.name], column.type)));
        total += rows.length;
        if (rows.length < 500) break;
      }
      await source.query('CLOSE import_rows');
    }
    if (target.pragma('foreign_key_check').length) throw new Error('Imported rows contain invalid foreign keys.');
    await source.query('COMMIT');
    target.exec('COMMIT');
    console.log(`Imported ${total} rows across ${tables.length} tables.`);
  } finally {
    if (target.inTransaction) target.exec('ROLLBACK');
    target.close();
    await source.end();
  }
}

main().catch(error => {
  console.error('Import failed:', error.code ?? error.message);
  process.exitCode = 1;
});
