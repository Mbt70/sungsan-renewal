import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// One-shot DB import over SSH (Cafe24 blocks remote MySQL, so the import must run on the server).
// Uploads the prepared SQL + a CLI-only PHP importer to a temp dir OUTSIDE the web root, runs it
// with PHP-CLI reusing GnuBoard's dbconfig.php, then deletes the temp dir. No web-exposed endpoint,
// no token. Credentials are read from .env.local.env and never printed.
//
// Modes:  inspect | import | cleanup

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const REMOTE_DIR = 'sql_migrate'; // relative to SSH home, outside web root
const LOCAL_IMPORT_DIR = 'migration-data/import';

async function importFiles() {
  const all = await fs.readdir(LOCAL_IMPORT_DIR);
  return all.filter((f) => f.endsWith('.sql')).sort();
}

const PHP_CLI = `<?php
if ($argc < 3) { fwrite(STDERR, "usage: php _ss_cli.php <inspect|import> <gnuboard_path>\\n"); exit(2); }
$action = $argv[1];
$base = rtrim($argv[2], '/');
if (function_exists('mysqli_report')) { mysqli_report(MYSQLI_REPORT_OFF); } // PHP 8.1 throws by default
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
$cfg = $base.'/data/dbconfig.php';
if (!is_file($cfg)) { echo json_encode(array('error'=>'no dbconfig at '.$cfg)); exit(1); }
include $cfg;
$link = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
if (!$link) { echo json_encode(array('error'=>'connect: '.mysqli_connect_error())); exit(1); }
mysqli_set_charset($link, 'utf8mb4');
$dir = __DIR__;
$maxpkt = null; $r0 = mysqli_query($link, "SHOW VARIABLES LIKE 'max_allowed_packet'"); if ($r0) { $row0 = mysqli_fetch_assoc($r0); $maxpkt = $row0['Value']; }

function counts($link) {
  $o = array();
  foreach (array('g5_member','g5_write_news','g5_write_free','g5_board_file') as $t) {
    $r = mysqli_query($link, "SELECT COUNT(*) c FROM \`$t\`");
    $o[$t] = $r ? (int)mysqli_fetch_assoc($r)['c'] : ('ERR:'.mysqli_error($link));
  }
  foreach (array('g5_write_news','g5_write_free') as $t) {
    $r = mysqli_query($link, "SELECT MAX(wr_id) m FROM \`$t\`");
    $o['max_'.$t] = $r ? mysqli_fetch_assoc($r)['m'] : 'ERR';
  }
  $r = mysqli_query($link, "SELECT mb_id,mb_level,(mb_password<>'') hp FROM g5_member WHERE mb_level>=10");
  $a = array(); if ($r) { while ($x = mysqli_fetch_assoc($r)) $a[] = $x; }
  $o['admins'] = $a;
  return $o;
}

if ($action === 'inspect') { echo json_encode(array('max_allowed_packet'=>$maxpkt, 'state'=>counts($link))); exit(0); }

if ($action === 'import') {
  $files = glob($dir.'/*.sql');
  sort($files);
  $report = array();
  foreach ($files as $p) {
    $f = basename($p);
    if (!is_file($p)) { $report[] = array('file'=>$f,'error'=>'missing'); break; }
    $sql = file_get_contents($p);
    $n = 0; $err = null;
    if (mysqli_multi_query($link, $sql)) {
      do { $n++; if ($res = mysqli_store_result($link)) mysqli_free_result($res); } while (mysqli_more_results($link) && mysqli_next_result($link));
    }
    if (mysqli_errno($link)) $err = mysqli_error($link);
    $report[] = array('file'=>$f,'statements'=>$n,'error'=>$err);
    if ($err) break;
  }
  echo json_encode(array('max_allowed_packet'=>$maxpkt,'report'=>$report,'state'=>counts($link)));
  exit(0);
}
echo json_encode(array('error'=>'unknown action'));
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
  return new Promise((resolve) => s.mkdir(dir, () => resolve())); // ignore "exists"
}
function sftpPut(s, local, remote) {
  return new Promise((resolve, reject) => s.fastPut(local, remote, (e) => (e ? reject(e) : resolve())));
}

async function withConn(fn) {
  const conn = await sshConnect();
  try {
    return await fn(conn);
  } finally {
    conn.end();
  }
}

async function uploadAll(conn, { withSql }) {
  const s = await sftp(conn);
  await sftpMkdir(s, REMOTE_DIR);
  const localCli = 'migration-data/_ss_cli.php';
  await fs.writeFile(localCli, PHP_CLI, 'utf8');
  await sftpPut(s, localCli, `${REMOTE_DIR}/_ss_cli.php`);
  if (withSql) {
    const files = await importFiles();
    for (const f of files) {
      process.stdout.write(`  upload ${f} ... `);
      await sftpPut(s, path.join(LOCAL_IMPORT_DIR, f), `${REMOTE_DIR}/${f}`);
      console.log('ok');
    }
  }
}

function printResult(r) {
  const stdout = (r.out || '').trim();
  try {
    console.log(JSON.stringify(JSON.parse(stdout), null, 2));
  } catch {
    console.log('exit', r.code);
    if (stdout) console.log('stdout:', stdout);
    if (r.errout) console.log('stderr:', r.errout.trim());
  }
}

async function main() {
  const mode = process.argv[2];

  if (mode === 'inspect') {
    await withConn(async (conn) => {
      await uploadAll(conn, { withSql: false });
      const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_cli.php inspect "${GNUBOARD_PATH}"`);
      printResult(r);
    });
  } else if (mode === 'import') {
    await withConn(async (conn) => {
      await uploadAll(conn, { withSql: true });
      console.log('  running import (server-side)...');
      const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP} _ss_cli.php import "${GNUBOARD_PATH}"`);
      printResult(r);
      console.log('  cleaning up temp dir...');
      const c = await exec(conn, `rm -rf "$HOME/${REMOTE_DIR}"`);
      console.log('  cleanup exit', c.code);
    });
  } else if (mode === 'cleanup') {
    await withConn(async (conn) => {
      const c = await exec(conn, `rm -rf "$HOME/${REMOTE_DIR}"`);
      console.log('cleanup exit', c.code, c.errout || '');
    });
  } else {
    console.error('Usage: node tools/migration/ssh-import.mjs <inspect|import|cleanup>');
    process.exit(1);
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
