import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Publishes ONLY the vetted safe-candidate review posts (LOW risk, no attachment, no PII keyword
// in subject/body) by clearing their review flags (wr_7/wr_8). HIGH/MEDIUM stay hidden.
// Pass --apply to actually run the UPDATEs over SSH; default is a dry-run that just lists them.

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const REMOTE_DIR = 'sql_migrate';

const RISKY_SUBJECT = /개인정보|주소|명부|명단|연락처|전화|이메일|메일|디비|\bdb\b|주민|회원정보|회원\s*이력|이력서/i;

function strip(s) {
  return String(s || '').replace(/<br\s*\/?\s*>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&[a-z]+;/gi, ' ');
}
function bodyHasPII(text) {
  return /01[016-9][-)\s.]?\d{3,4}[-\s.]?\d{4}|0\d{1,2}[-)\s.]?\d{3,4}[-\s.]?\d{4}|[\w.+-]+@[\w-]+\.[\w.-]+|\b\d{6}[-\s]?[1-4]\d{6}\b/.test(text);
}

async function attachmentSet() {
  const set = new Set();
  try {
    const plan = JSON.parse(await fs.readFile('migration-data/output/attachment-copy-plan.json', 'utf8'));
    for (const r of [...(plan.copyRecords || []), ...(plan.blockedRecords || [])]) set.add(`${r.targetBoard}:${r.targetPostId}`);
  } catch { /* optional */ }
  return set;
}

async function computeSafe() {
  const posts = JSON.parse(await fs.readFile('migration-data/review-flagged.json', 'utf8'));
  const att = await attachmentSet();
  return posts.filter((p) => {
    if (att.has(`${p.bo_table}:${p.wr_id}`)) return false;
    if (RISKY_SUBJECT.test(p.wr_subject || '')) return false;
    if (bodyHasPII(strip(p.wr_content))) return false;
    return true;
  }).map((p) => ({ bo_table: p.bo_table, wr_id: Number(p.wr_id), subject: p.wr_subject }));
}

const PHP = `<?php
if (function_exists('mysqli_report')) mysqli_report(MYSQLI_REPORT_OFF);
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
include $argv[1].'/data/dbconfig.php';
$l = mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
mysqli_set_charset($l, 'utf8mb4');
$targets = json_decode(file_get_contents($argv[2]), true);
$done = 0; $errs = array();
foreach ($targets as $t) {
  $b = preg_replace('/[^a-z]/', '', $t['bo_table']); $id = (int)$t['wr_id'];
  if (!in_array($b, array('news','free'), true) || $id <= 0) continue;
  $ok = mysqli_query($l, "UPDATE \`g5_write_$b\` SET wr_7='', wr_8='' WHERE wr_id=$id AND wr_is_comment=0 AND wr_7 IN('review_required','review_hidden')");
  if ($ok) $done += mysqli_affected_rows($l); else $errs[] = mysqli_error($l);
}
$rem = 0;
foreach (array('news','free') as $b) { $r = mysqli_query($l, "SELECT COUNT(*) c FROM \`g5_write_$b\` WHERE wr_is_comment=0 AND wr_7 IN('review_required','review_hidden')"); $rem += (int)mysqli_fetch_assoc($r)['c']; }
echo json_encode(array('published'=>$done, 'errors'=>$errs, 'remaining_flagged'=>$rem));
`;

function ssh() { return new Promise((res, rej) => { const c = new Client(); c.on('ready', () => res(c)).on('error', rej).connect({ host: process.env.CAFE24_HOST, port: parseInt(process.env.CAFE24_SSH_PORT || '22', 10), username: process.env.CAFE24_USER, password: process.env.CAFE24_PASSWORD, readyTimeout: 25000 }); }); }
function exec(c, cmd) { return new Promise((res, rej) => c.exec(cmd, (e, s) => { if (e) return rej(e); let o = '', er = ''; s.on('close', (code) => res({ code, out: o, errout: er })).on('data', (d) => o += d).stderr.on('data', (d) => er += d); })); }
function sftp(c) { return new Promise((res, rej) => c.sftp((e, s) => (e ? rej(e) : res(s)))); }
function put(s, l, r) { return new Promise((res, rej) => s.fastPut(l, r, (e) => (e ? rej(e) : res()))); }
function mkdir(s, d) { return new Promise((res) => s.mkdir(d, () => res())); }

async function main() {
  const apply = process.argv.includes('--apply');
  const safe = await computeSafe();

  console.log(`안전 공개 후보: ${safe.length}건\n`);
  for (const t of safe) console.log(`  [${t.bo_table} #${t.wr_id}] ${String(t.subject).slice(0, 50)}`);

  if (!apply) {
    console.log('\n(dry-run) --apply 를 붙이면 실제 공개합니다.');
    return;
  }

  await fs.writeFile('migration-data/_publish_targets.json', JSON.stringify(safe), 'utf8');
  await fs.writeFile('migration-data/_publish.php', PHP, 'utf8');
  const conn = await ssh();
  try {
    const s = await sftp(conn);
    await mkdir(s, REMOTE_DIR);
    await put(s, 'migration-data/_publish.php', `${REMOTE_DIR}/_publish.php`);
    await put(s, 'migration-data/_publish_targets.json', `${REMOTE_DIR}/_publish_targets.json`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP_BIN} -d display_errors=0 _publish.php "${GNUBOARD_PATH}" _publish_targets.json`);
    console.log('\n결과:', (r.out || r.errout).trim());
    await exec(conn, `rm -rf "$HOME/${REMOTE_DIR}"`);
  } finally {
    conn.end();
    await fs.rm('migration-data/_publish.php', { force: true });
    await fs.rm('migration-data/_publish_targets.json', { force: true });
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
