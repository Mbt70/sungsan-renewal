import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// One-shot data fix: recompute g5_write_{board}.wr_file (the attachment counter) to match the actual
// number of g5_board_file rows for each post. Migrated posts kept wr_file = 0 while real attachments
// existed, so the GnuBoard core hid attachments in the post view (get_list only fills $view['file']
// when wr_file > 0). The theme already recovers these via get_file(), but fixing wr_file makes the
// core itself correct (download icon, file counts, etc.). Visibility/permissions are untouched.
//
// Runs server-side over SSH reusing GnuBoard's dbconfig.php (Cafe24 blocks remote MySQL). Idempotent,
// reports before/after, removes its temp helper. Credentials are read from .env and never printed.
//
// Modes:  check (report only, default) | apply (perform the update)

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const REMOTE_DIR = 'sql_migrate';

const PHP_CLI = `<?php
if ($argc < 3) { fwrite(STDERR, "usage: php _ss_wf.php <check|apply> <gnuboard_path>\\n"); exit(2); }
$apply = ($argv[1] === 'apply');
$base = rtrim($argv[2], '/');
if (function_exists('mysqli_report')) { mysqli_report(MYSQLI_REPORT_OFF); }
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
$cfg = $base.'/data/dbconfig.php';
if (!is_file($cfg)) { echo json_encode(array('error'=>'no dbconfig at '.$cfg)); exit(1); }
include $cfg;
$link = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
if (!$link) { echo json_encode(array('error'=>'connect: '.mysqli_connect_error())); exit(1); }
mysqli_set_charset($link, 'utf8mb4');

$boards = array('news', 'free');
$report = array();

function scalar($link, $sql) {
  $r = mysqli_query($link, $sql);
  if (!$r) return null;
  $row = mysqli_fetch_row($r);
  return $row ? (int)$row[0] : 0;
}

foreach ($boards as $bo) {
  $wt = 'g5_write_'.$bo;
  $ft = 'g5_board_file';
  // posts whose stored wr_file disagrees with the real attachment count
  $mismatch_sql = "SELECT COUNT(*) FROM {$wt} w
    LEFT JOIN (SELECT wr_id, COUNT(*) cnt FROM {$ft} WHERE bo_table='{$bo}' AND bf_file<>'' GROUP BY wr_id) f
      ON f.wr_id = w.wr_id
    WHERE w.wr_file <> COALESCE(f.cnt,0)";
  // the specific bug: real attachments present but counter is 0 (hidden in view)
  $hidden_sql = "SELECT COUNT(*) FROM {$wt} w
    JOIN (SELECT wr_id, COUNT(*) cnt FROM {$ft} WHERE bo_table='{$bo}' AND bf_file<>'' GROUP BY wr_id) f
      ON f.wr_id = w.wr_id
    WHERE w.wr_file = 0 AND f.cnt > 0";

  $entry = array(
    'board' => $bo,
    'total_posts' => scalar($link, "SELECT COUNT(*) FROM {$wt} WHERE wr_is_comment = 0"),
    'mismatched_before' => scalar($link, $mismatch_sql),
    'hidden_before' => scalar($link, $hidden_sql),
  );

  if ($apply) {
    $update = "UPDATE {$wt} w
      LEFT JOIN (SELECT wr_id, COUNT(*) cnt FROM {$ft} WHERE bo_table='{$bo}' AND bf_file<>'' GROUP BY wr_id) f
        ON f.wr_id = w.wr_id
      SET w.wr_file = COALESCE(f.cnt,0)
      WHERE w.wr_file <> COALESCE(f.cnt,0)";
    mysqli_query($link, $update);
    $entry['affected'] = mysqli_affected_rows($link);
    $entry['mismatched_after'] = scalar($link, $mismatch_sql);
    $entry['hidden_after'] = scalar($link, $hidden_sql);
  }

  $report[] = $entry;
}

echo json_encode(array('apply'=>$apply, 'boards'=>$report));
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
  const mode = process.argv[2] === 'apply' ? 'apply' : 'check';
  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await sftpMkdir(s, REMOTE_DIR);
    await fs.mkdir('migration-data', { recursive: true });
    const localCli = 'migration-data/_ss_wf.php';
    await fs.writeFile(localCli, PHP_CLI, 'utf8');
    await sftpPut(s, localCli, `${REMOTE_DIR}/_ss_wf.php`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_wf.php ${mode} "${GNUBOARD_PATH}"`);
    const stdout = (r.out || '').trim();
    try {
      console.log(JSON.stringify(JSON.parse(stdout), null, 2));
    } catch {
      console.log('exit', r.code);
      if (stdout) console.log('stdout:', stdout);
      if (r.errout) console.log('stderr:', r.errout.trim());
    }
    await exec(conn, `rm -f "$HOME/${REMOTE_DIR}/_ss_wf.php"`);
    await fs.unlink(localCli).catch(() => {});
  } finally {
    conn.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
