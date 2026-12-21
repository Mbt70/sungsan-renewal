import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const SQL_HEADER = `SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';
`;

const MAX_CHUNK_BYTES = 9 * 1024 * 1024; // 9MB per chunk (safe for 10MB phpMyAdmin limit)

export function splitSqlStatements(sql) {
  const statements = [];
  let start = 0;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const char = sql[i];

    if (char === "'" && inSingleQuote && sql[i + 1] === "'") {
      i++;
      continue;
    }

    if (char === "\\" && inSingleQuote && i + 1 < sql.length) {
      i++;
      continue;
    }

    if (char === "'") {
      inSingleQuote = !inSingleQuote;
      continue;
    }

    if (char === ';' && !inSingleQuote) {
      const statement = sql.slice(start, i + 1).trim();
      if (statement) {
        statements.push(statement);
      }
      start = i + 1;
    }
  }

  const trailing = sql.slice(start).trim();
  if (trailing) {
    statements.push(trailing);
  }

  return statements;
}

async function splitIfNeeded(sql, baseName, outDir) {
  const buf = Buffer.from(sql, 'utf8');
  if (buf.length <= MAX_CHUNK_BYTES) {
    const outPath = join(outDir, `${baseName}.sql`);
    await writeFile(outPath, SQL_HEADER + sql, 'utf8');
    console.log(`  ${baseName}.sql (${(buf.length / 1e6).toFixed(1)}MB)`);
    return [outPath];
  }

  const statements = splitSqlStatements(sql);
  const paths = [];
  let chunk = '';
  let chunkNum = 1;

  for (const statement of statements) {
    const statementSql = statement + '\n';
    const statementBytes = Buffer.byteLength(statementSql, 'utf8');
    if (statementBytes > MAX_CHUNK_BYTES) {
      throw new Error(`${baseName} contains a single SQL statement larger than ${MAX_CHUNK_BYTES} bytes`);
    }

    const newChunk = chunk + statementSql;
    if (Buffer.byteLength(newChunk, 'utf8') > MAX_CHUNK_BYTES && chunk.trim().length > 0) {
      const outPath = join(outDir, `${baseName}-part${chunkNum}.sql`);
      await writeFile(outPath, SQL_HEADER + chunk, 'utf8');
      console.log(`  ${baseName}-part${chunkNum}.sql (${(Buffer.byteLength(chunk, 'utf8') / 1e6).toFixed(1)}MB)`);
      paths.push(outPath);
      chunk = statementSql;
      chunkNum++;
    } else {
      chunk = newChunk;
    }
  }

  if (chunk.trim()) {
    const outPath = join(outDir, `${baseName}-part${chunkNum}.sql`);
    await writeFile(outPath, SQL_HEADER + chunk, 'utf8');
    console.log(`  ${baseName}-part${chunkNum}.sql (${(Buffer.byteLength(chunk, 'utf8') / 1e6).toFixed(1)}MB)`);
    paths.push(outPath);
  }

  return paths;
}

async function main() {
  const dataDir = process.argv[2] || join(__dirname, '../../migration-data');
  const srcDir = join(dataDir, 'output');
  const outDir = join(dataDir, 'import');
  await rm(outDir, { recursive: true, force: true });
  await mkdir(outDir, { recursive: true });

  console.log('=== Preparing Import Files ===\n');

  // 1. Members
  console.log('[1/5] Members...');
  const membersSql = await readFile(join(srcDir, 'members-import.sql'), 'utf8');
  await splitIfNeeded(membersSql, '01-members', outDir);

  // 2. News posts
  console.log('[2/5] News posts...');
  const newsSql = await readFile(join(srcDir, 'posts-news-import.sql'), 'utf8');
  await splitIfNeeded(newsSql, '02-posts-news', outDir);

  // 3. Free posts
  console.log('[3/5] Free posts...');
  const freeSql = await readFile(join(srcDir, 'posts-free-import.sql'), 'utf8');
  await splitIfNeeded(freeSql, '03-posts-free', outDir);

  // 4. Board files
  console.log('[4/5] Board files...');
  const fileSql = await readFile(join(srcDir, 'board-file-import.sql'), 'utf8');
  await splitIfNeeded(fileSql, '04-board-files', outDir);

  // 5. Finalize — auto_increment & board counts
  console.log('[5/5] Finalize script...');

  const summary = JSON.parse(await readFile(join(srcDir, 'rehearsal-summary.json'), 'utf8'));
  const newsCount = summary.posts.news;
  const freeCount = summary.posts.free;

  const finalizeSql = `SET NAMES utf8mb4;

-- Auto-increment를 최대 wr_id + 100 여유로 설정
ALTER TABLE \`g5_write_news\` AUTO_INCREMENT = ${newsCount + 100};
ALTER TABLE \`g5_write_free\` AUTO_INCREMENT = ${freeCount + 100};

-- 게시판 글/댓글 수 갱신
UPDATE \`g5_board\` SET
  \`bo_count_write\` = (SELECT COUNT(*) FROM \`g5_write_news\` WHERE \`wr_is_comment\` = 0),
  \`bo_count_comment\` = (SELECT COUNT(*) FROM \`g5_write_news\` WHERE \`wr_is_comment\` > 0)
WHERE \`bo_table\` = 'news';

UPDATE \`g5_board\` SET
  \`bo_count_write\` = (SELECT COUNT(*) FROM \`g5_write_free\` WHERE \`wr_is_comment\` = 0),
  \`bo_count_comment\` = (SELECT COUNT(*) FROM \`g5_write_free\` WHERE \`wr_is_comment\` > 0)
WHERE \`bo_table\` = 'free';

-- 포인트 테이블 정리 (레거시 회원 포인트 초기화)
UPDATE \`g5_member\` SET \`mb_point\` = 0 WHERE \`mb_1\` = 'legacy_member';

SET FOREIGN_KEY_CHECKS = 1;

SELECT 'Migration import complete!' AS status;
`;

  await writeFile(join(outDir, '05-finalize.sql'), finalizeSql, 'utf8');
  console.log(`  05-finalize.sql`);

  console.log('\n=== Import Order ===');
  console.log('phpMyAdmin에서 아래 순서로 임포트하세요:');
  console.log('  1. 01-members*.sql');
  console.log('  2. 02-posts-news*.sql');
  console.log('  3. 03-posts-free*.sql (분할된 경우 part1, part2 순서로)');
  console.log('  4. 04-board-files*.sql');
  console.log('  5. 05-finalize.sql');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(e => { console.error(e); process.exit(1); });
}
