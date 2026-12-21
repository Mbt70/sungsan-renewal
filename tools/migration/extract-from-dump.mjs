import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const G4_MEMBER_COLS = [
  'mb_id','mb_password','mb_name','mb_nick','mb_nick_date','mb_email',
  'mb_homepage','mb_password_q','mb_password_a','mb_level','mb_jumin',
  'mb_sex','mb_birth','mb_tel','mb_hp','mb_zip1','mb_zip2','mb_addr1',
  'mb_addr2','mb_signature','mb_recommend','mb_point','mb_today_login',
  'mb_login_ip','mb_datetime','mb_ip','mb_leave_date','mb_intercept_date',
  'mb_email_certify','mb_memo','mb_mailling','mb_sms','mb_open',
  'mb_open_date','mb_profile','mb_memo_call',
  'mb_1','mb_2','mb_3','mb_4','mb_5','mb_6','mb_7','mb_8','mb_9','mb_10',
];

const G4_WRITE_COLS = [
  'wr_id','wr_num','wr_reply','wr_parent','wr_is_comment','wr_comment',
  'wr_comment_reply','ca_name','wr_option','wr_subject','wr_content',
  'wr_link1','wr_link2','wr_link1_hit','wr_link2_hit','wr_trackback',
  'wr_hit','wr_good','wr_nogood','mb_id','wr_password','wr_name',
  'wr_email','wr_homepage','wr_datetime','wr_last','wr_ip',
  'wr_1','wr_2','wr_3','wr_4','wr_5','wr_6','wr_7','wr_8','wr_9','wr_10',
];

const G4_BOARD_FILE_COLS = [
  'bo_table','wr_id','bf_no','bf_source','bf_file','bf_download',
  'bf_content','bf_filesize','bf_width','bf_height','bf_type','bf_datetime',
];

function parseValues(sql) {
  const rows = [];
  let i = 0;
  while (i < sql.length) {
    if (sql[i] === '(') {
      i++;
      const vals = [];
      while (i < sql.length && sql[i] !== ')') {
        while (i < sql.length && (sql[i] === ' ' || sql[i] === '\t')) i++;
        if (sql[i] === "'") {
          i++;
          let val = '';
          while (i < sql.length) {
            if (sql[i] === '\\' && i + 1 < sql.length) {
              const next = sql[i + 1];
              if (next === "'") { val += "'"; i += 2; }
              else if (next === '\\') { val += '\\'; i += 2; }
              else if (next === 'n') { val += '\n'; i += 2; }
              else if (next === 'r') { val += '\r'; i += 2; }
              else if (next === 't') { val += '\t'; i += 2; }
              else if (next === '0') { val += '\0'; i += 2; }
              else { val += next; i += 2; }
            } else if (sql[i] === "'") {
              i++;
              break;
            } else {
              val += sql[i];
              i++;
            }
          }
          vals.push(val);
        } else if (sql.slice(i, i + 4).toUpperCase() === 'NULL') {
          vals.push(null);
          i += 4;
        } else {
          let val = '';
          while (i < sql.length && sql[i] !== ',' && sql[i] !== ')') {
            val += sql[i];
            i++;
          }
          vals.push(val.trim());
        }
        if (i < sql.length && sql[i] === ',') i++;
      }
      if (i < sql.length && sql[i] === ')') i++;
      rows.push(vals);
    } else {
      i++;
    }
  }
  return rows;
}

function rowToObject(vals, cols) {
  const obj = {};
  for (let i = 0; i < cols.length && i < vals.length; i++) {
    obj[cols[i]] = vals[i] === null ? '' : String(vals[i]);
  }
  return obj;
}

async function main() {
  const dumpPath = process.argv[2];
  const outDir = process.argv[3] || join(__dirname, '../../migration-data');

  if (!dumpPath) {
    console.error('Usage: node tools/migration/extract-from-dump.mjs <dump.sql> [outDir]');
    process.exit(1);
  }

  console.log(`Reading ${dumpPath} (EUC-KR)...`);
  const buffer = await readFile(dumpPath);
  const sql = new TextDecoder('euc-kr').decode(buffer);
  console.log(`Decoded: ${(sql.length / 1e6).toFixed(1)}M chars`);

  await mkdir(outDir, { recursive: true });

  const members = [];
  const posts = [];
  const files = [];
  const stats = { tables: {} };

  const lines = sql.split('\n');
  let currentInsert = '';
  let currentTable = '';

  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];

    if (line.startsWith('INSERT INTO ')) {
      currentInsert = line;
      const m = line.match(/^INSERT INTO (\S+)/);
      currentTable = m ? m[1] : '';
      if (!line.trimEnd().endsWith(';')) continue;
    } else if (currentInsert) {
      currentInsert += '\n' + line;
      if (!line.trimEnd().endsWith(';')) continue;
    } else {
      continue;
    }

    const fullInsert = currentInsert;
    currentInsert = '';

    const tableMatch = fullInsert.match(/^INSERT INTO (\S+)\s+VALUES\s*/i);
    if (!tableMatch) continue;
    const table = tableMatch[1].replace(/`/g, '');

    const valuesStr = fullInsert.slice(tableMatch[0].length);
    const rows = parseValues(valuesStr);

    if (!stats.tables[table]) stats.tables[table] = 0;
    stats.tables[table] += rows.length;

    if (table === 'g4_member') {
      for (const vals of rows) {
        members.push(rowToObject(vals, G4_MEMBER_COLS));
      }
    } else if (table === 'g4_board_file') {
      for (const vals of rows) {
        files.push(rowToObject(vals, G4_BOARD_FILE_COLS));
      }
    } else if (table.startsWith('g4_write_z') || table === 'g4_write_schedule') {
      const boardId = table.replace('g4_write_', '');
      for (const vals of rows) {
        const obj = rowToObject(vals, G4_WRITE_COLS);
        obj._legacy_board = boardId;
        posts.push(obj);
      }
    }

    if (li % 50000 === 0 && li > 0) {
      console.log(`  ...processed ${li}/${lines.length} lines`);
    }
  }

  console.log(`\nExtracted:`);
  console.log(`  Members: ${members.length}`);
  console.log(`  Posts: ${posts.length}`);
  console.log(`  Files: ${files.length}`);

  const memberLines = members.map(m => JSON.stringify(m)).join('\n');
  const postLines = posts.map(p => JSON.stringify(p)).join('\n');
  const fileLines = files.map(f => JSON.stringify(f)).join('\n');

  await writeFile(join(outDir, 'members.jsonl'), memberLines, 'utf8');
  await writeFile(join(outDir, 'posts.jsonl'), postLines, 'utf8');
  await writeFile(join(outDir, 'attachments.jsonl'), fileLines, 'utf8');
  await writeFile(join(outDir, 'extract-stats.json'), JSON.stringify(stats, null, 2), 'utf8');

  console.log(`\nWritten to ${outDir}/`);
  console.log(`  members.jsonl`);
  console.log(`  posts.jsonl`);
  console.log(`  attachments.jsonl`);
  console.log(`  extract-stats.json`);

  const boardCounts = {};
  for (const p of posts) {
    const b = p._legacy_board;
    boardCounts[b] = (boardCounts[b] || 0) + 1;
  }
  console.log(`\nPosts by board:`);
  for (const [b, c] of Object.entries(boardCounts).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${b}: ${c}`);
  }
}

main().catch(e => { console.error(e); process.exit(1); });
