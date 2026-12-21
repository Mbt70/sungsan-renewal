import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Toggle the rich DHTML editor (SmartEditor2) for the news/free boards on the live server.
// The sungsan write skin renders the editor when the board's bo_use_dhtml_editor is on, and a
// plain textarea when it is off — so this one switch cleanly enables OR removes rich editing.
// Runs server-side over SSH reusing GnuBoard's dbconfig.php. Reports before/after, removes its
// temp helper. Credentials are read from .env and never printed.
//
// Modes:  check (report only, default) | on (enable) | off (disable / remove)

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const REMOTE_DIR = 'sql_migrate';

const PHP_CLI = `<?php
if ($argc < 3) { fwrite(STDERR, "usage: php _ss_editor.php <check|on|off> <gnuboard_path>\\n"); exit(2); }
$mode = $argv[1];
$base = rtrim($argv[2], '/');
if (function_exists('mysqli_report')) { mysqli_report(MYSQLI_REPORT_OFF); }
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
$cfg = $base.'/data/dbconfig.php';
if (!is_file($cfg)) { echo json_encode(array('error'=>'no dbconfig at '.$cfg)); exit(1); }
include $cfg;
$link = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
if (!$link) { echo json_encode(array('error'=>'connect: '.mysqli_connect_error())); exit(1); }
mysqli_set_charset($link, 'utf8mb4');

function state($link) {
  $cf = null;
  $r = mysqli_query($link, "SELECT cf_editor FROM g5_config LIMIT 1");
  if ($r && ($x = mysqli_fetch_assoc($r))) { $cf = $x['cf_editor']; }
  $boards = array();
  $r2 = mysqli_query($link, "SELECT bo_table, bo_use_dhtml_editor FROM g5_board WHERE bo_table IN ('news','free') ORDER BY bo_table");
  if ($r2) { while ($y = mysqli_fetch_assoc($r2)) { $boards[] = $y; } }
  return array('cf_editor'=>$cf, 'boards'=>$boards);
}

$before = state($link);
$changed = array();
if ($mode === 'on') {
  if ($before['cf_editor'] === null || $before['cf_editor'] === '') {
    mysqli_query($link, "UPDATE g5_config SET cf_editor = 'smarteditor2'");
    $changed[] = "cf_editor -> smarteditor2";
  }
  mysqli_query($link, "UPDATE g5_board SET bo_use_dhtml_editor = 1 WHERE bo_table IN ('news','free') AND bo_use_dhtml_editor <> 1");
  $changed[] = "news/free bo_use_dhtml_editor -> 1 (affected ".mysqli_affected_rows($link).")";
} elseif ($mode === 'off') {
  mysqli_query($link, "UPDATE g5_board SET bo_use_dhtml_editor = 0 WHERE bo_table IN ('news','free') AND bo_use_dhtml_editor <> 0");
  $changed[] = "news/free bo_use_dhtml_editor -> 0 (affected ".mysqli_affected_rows($link).")";
}
$after = state($link);
echo json_encode(array('mode'=>$mode, 'changed'=>$changed, 'before'=>$before, 'after'=>$after), JSON_UNESCAPED_UNICODE);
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
  const mode = ['on', 'off'].includes(process.argv[2]) ? process.argv[2] : 'check';
  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await sftpMkdir(s, REMOTE_DIR);
    const localCli = 'output/_ss_editor.php';
    await fs.writeFile(localCli, PHP_CLI, 'utf8');
    await sftpPut(s, localCli, `${REMOTE_DIR}/_ss_editor.php`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_editor.php ${mode} "${GNUBOARD_PATH}"`);
    const stdout = (r.out || '').trim();
    await exec(conn, `rm -f "$HOME/${REMOTE_DIR}/_ss_editor.php"`);
    await fs.unlink(localCli).catch(() => {});
    try {
      console.log(JSON.stringify(JSON.parse(stdout), null, 2));
    } catch {
      console.log('exit', r.code);
      if (stdout) console.log('stdout:', stdout);
      if (r.errout) console.log('stderr:', r.errout.trim());
    }
  } finally {
    conn.end();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
