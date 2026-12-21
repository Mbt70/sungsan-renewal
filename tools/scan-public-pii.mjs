import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// READ-ONLY operator audit (검수 운영 항목): scan guest-readable (wr_2='public') posts in the
// news/free boards for plaintext phone numbers and email addresses, and locate any '회비' posts
// for the "move to 공지" review. Runs server-side over SSH reusing GnuBoard's dbconfig.php
// (Cafe24 blocks remote MySQL). SELECT-only — performs no writes. Matched PII is MASKED before
// it ever leaves the server, so no identifiable value is printed or logged. Credentials are read
// from .env and never printed. Temp helper is removed after the run.

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const REMOTE_DIR = 'sql_migrate';

const PHP_CLI = `<?php
if ($argc < 2) { fwrite(STDERR, "usage: php _ss_pii.php <gnuboard_path>\\n"); exit(2); }
$base = rtrim($argv[1], '/');
if (function_exists('mysqli_report')) { mysqli_report(MYSQLI_REPORT_OFF); }
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
$cfg = $base.'/data/dbconfig.php';
if (!is_file($cfg)) { echo json_encode(array('error'=>'no dbconfig at '.$cfg)); exit(1); }
include $cfg;
$link = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
if (!$link) { echo json_encode(array('error'=>'connect: '.mysqli_connect_error())); exit(1); }
mysqli_set_charset($link, 'utf8mb4');

function mask_phone($m) {
  $d = preg_replace('/[^0-9]/', '', $m);
  $pre = (substr($d, 0, 1) === '0' && strlen($d) >= 10) ? substr($d, 0, 3) : substr($d, 0, 2);
  return $pre.'-****-****';
}
function mask_email($m) {
  $p = explode('@', $m);
  return '***@'.(isset($p[1]) ? $p[1] : '***');
}

$phone_re = '/(01[016789][-\\s.]?\\d{3,4}[-\\s.]?\\d{4})|(0\\d{1,2}[-\\s.]?\\d{3,4}[-\\s.]?\\d{4})/';
$email_re = '/[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}/';

$boards = array('news', 'free');
$pii = array();
$dues = array();
$counts = array();

foreach ($boards as $bo) {
  $tbl = 'g5_write_'.$bo;
  $r = mysqli_query($link, "SELECT wr_id, wr_subject, wr_2, wr_content FROM {$tbl} WHERE wr_is_comment = 0");
  $scanned = 0; $public_n = 0;
  if ($r) {
    while ($x = mysqli_fetch_assoc($r)) {
      $scanned++;
      $vis = isset($x['wr_2']) ? trim($x['wr_2']) : '';
      $subj = (string) $x['wr_subject'];
      if (mb_strpos($subj, '회비') !== false) {
        $dues[] = array('board'=>$bo, 'wr_id'=>(int)$x['wr_id'], 'subject'=>$subj, 'wr_2'=>($vis === '' ? '(member)' : $vis));
      }
      if ($vis !== 'public') { continue; }
      $public_n++;
      $hay = html_entity_decode($subj."\\n".strip_tags((string) $x['wr_content']), ENT_QUOTES, 'UTF-8');
      $types = array(); $samples = array();
      if (preg_match_all($phone_re, $hay, $pm)) {
        $types[] = 'phone';
        $u = array(); foreach (array_slice(array_unique($pm[0]), 0, 3) as $v) { $u[] = mask_phone($v); }
        $samples['phone'] = array_values(array_unique($u));
      }
      if (preg_match_all($email_re, $hay, $em)) {
        $types[] = 'email';
        $u = array(); foreach (array_slice(array_unique($em[0]), 0, 3) as $v) { $u[] = mask_email($v); }
        $samples['email'] = array_values(array_unique($u));
      }
      if (!empty($types)) {
        $pii[] = array('board'=>$bo, 'wr_id'=>(int)$x['wr_id'], 'subject'=>$subj, 'types'=>$types, 'samples'=>$samples);
      }
    }
  }
  $counts[$bo] = array('scanned'=>$scanned, 'public'=>$public_n);
}

echo json_encode(array('counts'=>$counts, 'pii'=>$pii, 'dues'=>$dues), JSON_UNESCAPED_UNICODE);
`;

function sshConnect() {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    conn
      .on('ready', () => resolve(conn))
      .on('error', reject)
      .connect({
        host: process.env.CAFE24_HOST,
        port: parseInt(process.env.CAFE24_SSH_PORT || '22', 10),
        username: process.env.CAFE24_USER,
        password: process.env.CAFE24_PASSWORD,
        readyTimeout: 25000,
      });
  });
}

function exec(conn, cmd) {
  return new Promise((resolve, reject) => {
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let out = '', errout = '';
      stream
        .on('close', (code) => resolve({ code, out, errout }))
        .on('data', (d) => { out += d; })
        .stderr.on('data', (d) => { errout += d; });
    });
  });
}

function sftp(conn) {
  return new Promise((resolve, reject) => conn.sftp((err, s) => (err ? reject(err) : resolve(s))));
}
function sftpMkdir(s, dir) {
  return new Promise((resolve) => s.mkdir(dir, () => resolve()));
}
function sftpPut(s, local, remote) {
  return new Promise((resolve, reject) => s.fastPut(local, remote, (e) => (e ? reject(e) : resolve())));
}

async function main() {
  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await sftpMkdir(s, REMOTE_DIR);
    const localCli = 'output/_ss_pii.php';
    await fs.writeFile(localCli, PHP_CLI, 'utf8');
    await sftpPut(s, localCli, `${REMOTE_DIR}/_ss_pii.php`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_pii.php "${GNUBOARD_PATH}"`);
    const stdout = (r.out || '').trim();
    let data = null;
    try { data = JSON.parse(stdout); } catch { /* fall through */ }
    await exec(conn, `rm -f "$HOME/${REMOTE_DIR}/_ss_pii.php"`);
    await fs.unlink(localCli).catch(() => {});

    if (!data) {
      console.log('exit', r.code);
      if (stdout) console.log('stdout:', stdout);
      if (r.errout) console.log('stderr:', r.errout.trim());
      return;
    }
    if (data.error) { console.log('DB error:', data.error); return; }

    console.log('=== 공개 게시글 개인정보(PII) 점검 — 읽기 전용 ===');
    for (const bo of ['news', 'free']) {
      const c = data.counts[bo] || { scanned: 0, public: 0 };
      console.log(`  ${bo}: 전체 ${c.scanned}건 중 공개(public) ${c.public}건 스캔`);
    }
    console.log('');
    if (data.pii.length === 0) {
      console.log('PII 노출 의심 게시글: 없음 ✅');
    } else {
      console.log(`PII 노출 의심 게시글: ${data.pii.length}건 (값은 마스킹됨)`);
      for (const p of data.pii) {
        const samp = Object.entries(p.samples).map(([k, v]) => `${k}=${v.join(', ')}`).join(' / ');
        console.log(`  - [${p.board} #${p.wr_id}] ${p.subject}  →  ${p.types.join(', ')}  (${samp})`);
      }
    }
    console.log('');
    console.log('=== \'회비\' 포함 게시글 (공지 이동 검토용) ===');
    if (data.dues.length === 0) {
      console.log('해당 없음');
    } else {
      for (const d of data.dues) {
        console.log(`  - [${d.board} #${d.wr_id}] ${d.subject}  (공개범위: ${d.wr_2})`);
      }
    }
  } finally {
    conn.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
