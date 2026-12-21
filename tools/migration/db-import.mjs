import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Direct MySQL migration helper for the Cafe24 staging database.
// Credentials are read from .env.local.env and never printed.
//
// Usage:
//   node tools/migration/db-import.mjs inspect
//   node tools/migration/db-import.mjs backup <out.sql> [table ...]
//   node tools/migration/db-import.mjs import <file.sql> [file.sql ...]

const DB_NAME = process.env.CAFE24_DB_NAME || process.env.CAFE24_USER;
const TARGET_TABLES = ['g5_member', 'g5_write_news', 'g5_write_free', 'g5_board_file'];

async function connect({ multipleStatements = false } = {}) {
  return mysql.createConnection({
    host: process.env.CAFE24_HOST,
    user: process.env.CAFE24_USER,
    password: process.env.CAFE24_PASSWORD,
    database: DB_NAME,
    port: parseInt(process.env.CAFE24_DB_PORT || '3306', 10),
    multipleStatements,
    charset: 'utf8mb4',
    connectTimeout: 20000,
  });
}

async function safeCount(conn, table, where = '') {
  try {
    const [rows] = await conn.query(`SELECT COUNT(*) AS n FROM \`${table}\` ${where}`);
    return rows[0].n;
  } catch (e) {
    return `ERR(${e.code || e.message})`;
  }
}

async function safeScalar(conn, sql) {
  try {
    const [rows] = await conn.query(sql);
    const row = rows[0] || {};
    return row[Object.keys(row)[0]];
  } catch (e) {
    return `ERR(${e.code || e.message})`;
  }
}

async function inspect() {
  const conn = await connect();
  try {
    console.log('connected:', await safeScalar(conn, 'SELECT VERSION() AS v'));
    console.log('database :', DB_NAME);
    console.log('');
    console.log('Target table state:');
    for (const t of TARGET_TABLES) {
      console.log(`  ${t}: ${await safeCount(conn, t)} rows`);
    }
    console.log('');
    console.log('Post tables (conflict check):');
    for (const t of ['g5_write_news', 'g5_write_free']) {
      const max = await safeScalar(conn, `SELECT MAX(wr_id) AS m FROM \`${t}\``);
      const cnt = await safeCount(conn, t);
      console.log(`  ${t}: count=${cnt}, max(wr_id)=${max ?? 'NULL'}`);
    }
    console.log('');
    console.log('Existing admin-level accounts (mb_level=10):');
    try {
      const [rows] = await conn.query("SELECT mb_id, mb_level, (mb_password<>'') AS has_pw FROM g5_member WHERE mb_level >= 10");
      if (!rows.length) console.log('  (none)');
      for (const r of rows) console.log(`  ${r.mb_id} (level ${r.mb_level}, password set: ${r.has_pw ? 'yes' : 'NO'})`);
    } catch (e) {
      console.log('  ERR', e.code || e.message);
    }
    console.log('');
    console.log('Boards present:');
    try {
      const [rows] = await conn.query("SELECT bo_table FROM g5_board WHERE bo_table IN ('news','free') ORDER BY bo_table");
      console.log('  ', rows.map(r => r.bo_table).join(', ') || '(news/free missing!)');
    } catch (e) {
      console.log('  ERR', e.code || e.message);
    }
  } finally {
    await conn.end();
  }
}

function sqlValue(v) {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  if (Buffer.isBuffer(v)) return `0x${v.toString('hex')}`;
  return `'${String(v).replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
}

async function backup(outPath, tables) {
  const conn = await connect();
  const list = tables.length ? tables : TARGET_TABLES;
  try {
    let out = 'SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n\n';
    for (const t of list) {
      const [rows] = await conn.query(`SELECT * FROM \`${t}\``);
      out += `-- ${t}: ${rows.length} rows\n`;
      if (rows.length) {
        const cols = Object.keys(rows[0]);
        const colSql = cols.map((c) => `\`${c}\``).join(', ');
        for (const r of rows) {
          const vals = cols.map((c) => sqlValue(r[c])).join(', ');
          out += `INSERT INTO \`${t}\` (${colSql}) VALUES (${vals});\n`;
        }
      }
      out += '\n';
      console.log(`  backed up ${t}: ${rows.length} rows`);
    }
    out += 'SET FOREIGN_KEY_CHECKS = 1;\n';
    await fs.writeFile(outPath, out, 'utf8');
    console.log(`Backup written: ${outPath}`);
  } finally {
    await conn.end();
  }
}

async function importFiles(files) {
  const conn = await connect({ multipleStatements: true });
  try {
    for (const f of files) {
      const sql = await fs.readFile(f, 'utf8');
      const label = path.basename(f);
      process.stdout.write(`importing ${label} ... `);
      const start = Date.now ? null : null; // Date.now unavailable in some sandboxes; ignore timing
      try {
        const [results] = await conn.query(sql);
        const arr = Array.isArray(results) ? results : [results];
        let affected = 0;
        for (const r of arr) {
          if (r && typeof r.affectedRows === 'number') affected += r.affectedRows;
        }
        console.log(`OK (statements: ${arr.length}, affectedRows: ${affected})`);
      } catch (e) {
        console.log(`FAILED: ${e.code || ''} ${e.sqlMessage || e.message}`);
        throw e;
      }
    }
    console.log('All files imported.');
  } finally {
    await conn.end();
  }
}

async function main() {
  const [, , cmd, ...rest] = process.argv;
  if (cmd === 'inspect') {
    await inspect();
  } else if (cmd === 'backup') {
    const [outPath, ...tables] = rest;
    if (!outPath) throw new Error('Usage: db-import.mjs backup <out.sql> [table ...]');
    await backup(outPath, tables);
  } else if (cmd === 'import') {
    if (!rest.length) throw new Error('Usage: db-import.mjs import <file.sql> [file.sql ...]');
    await importFiles(rest);
  } else {
    console.error('Usage: node tools/migration/db-import.mjs <inspect|backup|import> ...');
    process.exit(1);
  }
}

main().catch((e) => {
  console.error('ERROR:', e.code || '', e.sqlMessage || e.message);
  process.exit(1);
});
