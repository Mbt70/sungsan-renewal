import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { mapLegacyMemberRow, buildMemberInsertSql } from './member-transform.mjs';
import { mapLegacyPostRow, buildPostInsertSql } from './post-transform.mjs';
import { buildAttachmentCopyPlan, buildBoardFileInsertSql } from './file-plan.mjs';
import { buildRedirectRecords, formatRedirectCsv, formatApacheRedirects } from './redirect-map.mjs';
import { buildRehearsalSummary } from './rehearsal-summary.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));

function parseJsonl(text) {
  return text.trim().split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l));
}

async function main() {
  const dataDir = process.argv[2] || join(__dirname, '../../migration-data');
  const outDir = process.argv[3] || join(dataDir, 'output');
  const tablePrefix = 'g5_';

  await mkdir(outDir, { recursive: true });

  console.log('=== Migration Pipeline ===\n');

  // 1. Members
  console.log('[1/6] Transforming members...');
  const memberRows = parseJsonl(await readFile(join(dataDir, 'members.jsonl'), 'utf8'));
  const mappedMembers = memberRows.map(mapLegacyMemberRow);
  const memberSql = mappedMembers.map(m => buildMemberInsertSql(m, { tablePrefix })).join('\n');
  await writeFile(join(outDir, 'members-import.sql'), memberSql + '\n', 'utf8');
  console.log(`  ${mappedMembers.length} members → members-import.sql`);

  // 2. Posts (assign explicit wr_id per target table)
  console.log('[2/6] Transforming posts...');
  const postRows = parseJsonl(await readFile(join(dataDir, 'posts.jsonl'), 'utf8'));
  const mappedPosts = postRows.map(row => {
    const legacyBoard = row._legacy_board || '';
    return mapLegacyPostRow(legacyBoard, row);
  });

  const newsCounter = { next: 1 };
  const freeCounter = { next: 1 };
  const postIdMap = new Map();

  const newsPosts = [];
  const freePosts = [];
  const excludedPosts = [];
  const introPosts = [];

  for (const p of mappedPosts) {
    if (p.targetBoard === 'news' && p.fields) {
      p.targetPostId = newsCounter.next++;
      newsPosts.push(p);
      postIdMap.set(`${p.legacyBoard}:${p.legacyPostId}`, { board: 'news', id: p.targetPostId });
    } else if (p.targetBoard === 'free' && p.fields) {
      p.targetPostId = freeCounter.next++;
      freePosts.push(p);
      postIdMap.set(`${p.legacyBoard}:${p.legacyPostId}`, { board: 'free', id: p.targetPostId });
    } else if (p.targetBoard === 'exclude') {
      excludedPosts.push(p);
    } else if (p.targetBoard === 'intro') {
      introPosts.push(p);
    }
  }

  // 2b. 댓글/최상위 글의 wr_parent·wr_num을 새 wr_id 기준으로 보정(검수 blocker). 그누보드는 댓글을
  // wr_parent = 부모글 wr_id 로 묶으므로, 레거시 부모 ID를 새로 부여한 wr_id로 재매핑해야 한다.
  // 최상위 글은 wr_parent = 자기 새 wr_id (그누보드 규약).
  const orphanComments = [];
  for (const p of [...newsPosts, ...freePosts]) {
    const isComment = String(p.fields.wr_is_comment ?? '0') !== '0';
    if (isComment) {
      const newParent = postIdMap.get(`${p.legacyBoard}:${p.fields.wr_parent}`);
      if (newParent && newParent.board === p.targetBoard) {
        p.fields.wr_parent = String(newParent.id);
        p.fields.wr_num = `-${newParent.id}`;
      } else {
        orphanComments.push({
          legacyBoard: p.legacyBoard,
          legacyPostId: p.legacyPostId,
          legacyParent: p.fields.wr_parent,
          targetBoard: p.targetBoard,
          targetPostId: p.targetPostId,
        });
      }
    } else {
      p.fields.wr_parent = String(p.targetPostId);
      p.fields.wr_num = `-${p.targetPostId}`;
    }
  }
  if (orphanComments.length) {
    await writeFile(join(outDir, 'orphan-comments.json'), JSON.stringify(orphanComments, null, 2) + '\n', 'utf8');
    console.log(`  ⚠ 부모를 못 찾은 댓글 ${orphanComments.length}건 → orphan-comments.json (수동 검토)`);
  }

  function postToSqlWithId(p) {
    const cols = Object.keys(p.fields);
    const colsSql = ['`wr_id`', ...cols.map(c => `\`${c}\``)].join(', ');
    const esc = (v) => String(v ?? '').replaceAll('\\', '\\\\').replaceAll("'", "''");
    const valsSql = [
      `'${p.targetPostId}'`,
      ...cols.map(c => `'${esc(p.fields[c])}'`),
    ].join(', ');
    // Idempotent: re-running reconciles an existing/partial import — each wr_id row is updated
    // to the current pipeline values, and missing rows are inserted. No duplicate-key failures.
    const updates = cols.map(c => `\`${c}\` = VALUES(\`${c}\`)`).join(', ');
    return `INSERT INTO \`${tablePrefix}write_${p.targetBoard}\` (${colsSql}) VALUES (${valsSql}) ON DUPLICATE KEY UPDATE ${updates};`;
  }

  const newsSql = newsPosts.map(postToSqlWithId).join('\n');
  const freeSql = freePosts.map(postToSqlWithId).join('\n');
  await writeFile(join(outDir, 'posts-news-import.sql'), newsSql + '\n', 'utf8');
  await writeFile(join(outDir, 'posts-free-import.sql'), freeSql + '\n', 'utf8');
  console.log(`  news: ${newsPosts.length}, free: ${freePosts.length}, excluded: ${excludedPosts.length}, intro: ${introPosts.length}`);

  // 3. File plan
  console.log('[3/6] Building attachment plan...');
  const fileRows = parseJsonl(await readFile(join(dataDir, 'attachments.jsonl'), 'utf8'));
  const filesByPost = new Map();
  for (const f of fileRows) {
    const key = `${f.bo_table}:${f.wr_id}`;
    if (!filesByPost.has(key)) filesByPost.set(key, []);
    filesByPost.get(key).push(f);
  }

  const filePlanInputs = [];
  for (const [key, files] of filesByPost) {
    const [legacyBoard, legacyPostId] = key.split(':');
    const target = postIdMap.get(key);
    filePlanInputs.push({
      legacyBoard,
      legacyPostId,
      targetBoard: target?.board || 'exclude',
      targetPostId: target?.id || null,
      files,
    });
  }

  const mergedPlan = filePlanInputs
    .map(row => buildAttachmentCopyPlan(row))
    .reduce((acc, plan) => ({
      copyRecords: [...acc.copyRecords, ...plan.copyRecords],
      fileRows: [...acc.fileRows, ...plan.fileRows],
      blockedRecords: [...acc.blockedRecords, ...plan.blockedRecords],
    }), { copyRecords: [], fileRows: [], blockedRecords: [] });

  const fileSql = mergedPlan.fileRows.map(fr => buildBoardFileInsertSql(fr, { tablePrefix })).join('\n');
  await writeFile(join(outDir, 'attachment-copy-plan.json'), JSON.stringify(mergedPlan, null, 2) + '\n', 'utf8');
  await writeFile(join(outDir, 'board-file-import.sql'), fileSql + '\n', 'utf8');
  console.log(`  copy: ${mergedPlan.copyRecords.length}, file rows: ${mergedPlan.fileRows.length}, blocked: ${mergedPlan.blockedRecords.length}`);

  // 3b. 이관 후 카운터 보정 SQL. 글·첨부·댓글 import 뒤 마지막에 실행한다(검수). wr_file=실제 첨부 수,
  // wr_comment=실제 댓글 수로 재계산해 목록 '댓글 N'·첨부 표시가 데이터와 일치하게 한다.
  const finalizeSql = ['news', 'free'].flatMap((bo) => [
    `UPDATE \`${tablePrefix}write_${bo}\` p LEFT JOIN (SELECT wr_id, COUNT(*) cnt FROM \`${tablePrefix}board_file\` WHERE bo_table='${bo}' AND bf_file<>'' GROUP BY wr_id) f ON f.wr_id=p.wr_id SET p.wr_file=COALESCE(f.cnt,0) WHERE p.wr_is_comment=0;`,
    `UPDATE \`${tablePrefix}write_${bo}\` p LEFT JOIN (SELECT wr_parent pid, COUNT(*) cnt FROM \`${tablePrefix}write_${bo}\` WHERE wr_is_comment>0 GROUP BY wr_parent) c ON c.pid=p.wr_id SET p.wr_comment=COALESCE(c.cnt,0) WHERE p.wr_is_comment=0;`,
  ]).join('\n');
  await writeFile(join(outDir, 'post-import-finalize.sql'), finalizeSql + '\n', 'utf8');

  // 4. Redirects
  console.log('[4/6] Building redirect map...');
  const allMappedWithId = [...newsPosts, ...freePosts].map(p => ({
    legacyBoard: p.legacyBoard,
    legacyPostId: p.legacyPostId,
    targetBoard: p.targetBoard,
    targetPostId: String(p.targetPostId),
    fields: p.fields,
  }));
  const redirectRecords = buildRedirectRecords(allMappedWithId);
  const csvOutput = formatRedirectCsv(redirectRecords);
  const apacheOutput = formatApacheRedirects(redirectRecords);
  await writeFile(join(outDir, 'redirects.csv'), csvOutput + '\n', 'utf8');
  await writeFile(join(outDir, 'redirects-apache.txt'), apacheOutput + '\n', 'utf8');
  console.log(`  ${redirectRecords.length} redirects`);

  // 5. Rehearsal summary
  console.log('[5/6] Building rehearsal summary...');
  const bundle = {
    posts: mappedPosts,
    members: mappedMembers,
    attachmentPlan: mergedPlan,
    redirectRecords,
  };
  const summary = buildRehearsalSummary(bundle);
  await writeFile(join(outDir, 'rehearsal-summary.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log(`  Summary written`);

  // 6. Print summary
  console.log('\n=== Rehearsal Summary ===');
  console.log(JSON.stringify(summary, null, 2));

  console.log('\n=== Output Files ===');
  console.log(`  ${outDir}/members-import.sql`);
  console.log(`  ${outDir}/posts-news-import.sql`);
  console.log(`  ${outDir}/posts-free-import.sql`);
  console.log(`  ${outDir}/board-file-import.sql`);
  console.log(`  ${outDir}/attachment-copy-plan.json`);
  console.log(`  ${outDir}/redirects.csv`);
  console.log(`  ${outDir}/redirects-apache.txt`);
  console.log(`  ${outDir}/rehearsal-summary.json`);
}

main().catch(e => { console.error(e); process.exit(1); });
