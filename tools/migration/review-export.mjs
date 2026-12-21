import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Read-only: exports the review-flagged posts (wr_7 in review_required/review_hidden) from the
// staging DB to a local JSON, over SSH (reusing GnuBoard's dbconfig). No writes.

const GNUBOARD_PATH = process.env.CAFE24_REMOTE_PATH || '/home/hosting_users/iesungsan/www/gnuboard5';
const PHP_BIN = '/usr/local/php/bin/php';
const REMOTE_DIR = 'sql_migrate';
const OUT = 'migration-data/review-flagged.json';

const PHP = `<?php
if (function_exists('mysqli_report')) mysqli_report(MYSQLI_REPORT_OFF);
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
include $argv[1].'/data/dbconfig.php';
$l = mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
mysqli_set_charset($l, 'utf8mb4');
$rows = array();
foreach (array('news','free') as $b) {
  $t = 'g5_write_'.$b;
  $q = mysqli_query($l, "SELECT wr_id,wr_subject,wr_5,wr_6,wr_datetime,wr_7,wr_8,wr_name,wr_content FROM \`$t\` WHERE wr_is_comment=0 AND wr_7 IN('review_required','review_hidden')");
  if ($q) { while ($x = mysqli_fetch_assoc($q)) { $x['bo_table'] = $b; $rows[] = $x; } }
}
echo json_encode($rows);
`;

function sshConnect() {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    conn.on('ready', () => resolve(conn)).on('error', reject).connect({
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
      stream.on('close', (code) => resolve({ code, out, errout })).on('data', (d) => { out += d; }).stderr.on('data', (d) => { errout += d; });
    });
  });
}
function sftp(conn) { return new Promise((res, rej) => conn.sftp((e, s) => (e ? rej(e) : res(s)))); }
function put(s, local, remote) { return new Promise((res, rej) => s.fastPut(local, remote, (e) => (e ? rej(e) : res()))); }
function mkdir(s, d) { return new Promise((res) => s.mkdir(d, () => res())); }

async function main() {
  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await mkdir(s, REMOTE_DIR);
    await fs.writeFile('migration-data/_review.php', PHP, 'utf8');
    await put(s, 'migration-data/_review.php', `${REMOTE_DIR}/_review.php`);
    const r = await exec(conn, `cd "$HOME/${REMOTE_DIR}" && ${PHP_BIN} -d display_errors=0 _review.php "${GNUBOARD_PATH}"`);
    const json = (r.out || '').trim();
    JSON.parse(json); // validate
    await fs.writeFile(OUT, json, 'utf8');
    const arr = JSON.parse(json);
    console.log(`Exported ${arr.length} flagged posts to ${OUT}`);
    await exec(conn, `rm -rf "$HOME/${REMOTE_DIR}"`);
  } finally {
    conn.end();
    await fs.rm('migration-data/_review.php', { force: true });
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
