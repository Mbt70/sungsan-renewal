import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// One-shot config change: set g5_board.bo_read_level for the `free` board to 1 (was 2) on the live
// server, so non-members can reach PUBLIC free posts (member-only posts stay gated inside the skin).
// Runs server-side over SSH reusing GnuBoard's dbconfig.php (Cafe24 blocks remote MySQL). Idempotent,
// reports before/after, and removes its temp helper. Credentials are read from .env and never printed.
//
// Modes:  check (report only, default) | apply (perform the update)

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const REMOTE_DIR = 'sql_migrate';

const PHP_CLI = `<?php
if ($argc < 3) { fwrite(STDERR, "usage: php _ss_rl.php <check|apply> <gnuboard_path>\\n"); exit(2); }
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
function levels($link) {
  $r = mysqli_query($link, "SELECT bo_table, bo_read_level, bo_list_level, bo_write_level FROM g5_board WHERE bo_table IN ('news','free') ORDER BY bo_table");
  $o = array(); if ($r) { while ($x = mysqli_fetch_assoc($r)) $o[] = $x; }
  return $o;
}
$before = levels($link);
$affected = null;
if ($apply) {
  mysqli_query($link, "UPDATE g5_board SET bo_read_level = 1 WHERE bo_table = 'free' AND bo_read_level <> 1");
  $affected = mysqli_affected_rows($link);
}
$after = levels($link);
echo json_encode(array('apply'=>$apply, 'affected'=>$affected, 'before'=>$before, 'after'=>$after));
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
    const localCli = 'migration-data/_ss_rl.php';
    await fs.writeFile(localCli, PHP_CLI, 'utf8');
    await sftpPut(s, localCli, `${REMOTE_DIR}/_ss_rl.php`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_rl.php ${mode} "${GNUBOARD_PATH}"`);
    const stdout = (r.out || '').trim();
    try {
      console.log(JSON.stringify(JSON.parse(stdout), null, 2));
    } catch {
      console.log('exit', r.code);
      if (stdout) console.log('stdout:', stdout);
      if (r.errout) console.log('stderr:', r.errout.trim());
    }
    await exec(conn, `rm -f "$HOME/${REMOTE_DIR}/_ss_rl.php"`);
    await fs.unlink(localCli).catch(() => {});
  } finally {
    conn.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
