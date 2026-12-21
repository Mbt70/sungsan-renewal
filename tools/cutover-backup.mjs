import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 도메인 전환 전 DB 전체 백업(롤백용). 비파괴 — 읽기 후 덤프만 생성.
// 자격증명은 서버에서 PHP가 dbconfig.php를 읽어 임시 defaults-file(600)에 직접 기록, 출력 안 함.
// mysqldump → home(웹루트 밖) gzip 보관. 끝나면 임시 cnf/php 삭제.

const HOME = process.env.CAFE24_REMOTE_PATH
  ? process.env.CAFE24_REMOTE_PATH.replace(/\/www\/gnuboard5$/, '')
  : '/home/hosting_users/iesungsan';
const STAGING = `${HOME}/www/gnuboard5`;
const PHP_BIN = '/usr/local/php/bin/php';
const PHP = `${PHP_BIN} -d error_reporting=0 -d display_errors=0`;
const DIR = 'sql_migrate';

const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');

// dbconfig를 읽어 defaults-extra-file을 만들고 DB명만 출력(비번 출력 안 함)
const PHP_CNF = `<?php
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
$cfg = '${STAGING}/data/dbconfig.php';
if (!is_file($cfg)) { fwrite(STDERR, 'no dbconfig'); exit(1); }
include $cfg;
$cnf = "[client]\\nhost=".G5_MYSQL_HOST."\\nuser=".G5_MYSQL_USER."\\npassword=\\"".G5_MYSQL_PASSWORD."\\"\\n[mysqldump]\\nhost=".G5_MYSQL_HOST."\\nuser=".G5_MYSQL_USER."\\npassword=\\"".G5_MYSQL_PASSWORD."\\"\\n";
$path = getenv('HOME').'/${DIR}/.ssdump.cnf';
file_put_contents($path, $cnf);
chmod($path, 0600);
echo G5_MYSQL_DB;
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
      stream.on('close', (code) => resolve({ code, out, errout }))
        .on('data', (d) => { out += d; }).stderr.on('data', (d) => { errout += d; });
    });
  });
}
function sftp(conn) { return new Promise((resolve, reject) => conn.sftp((err, s) => (err ? reject(err) : resolve(s)))); }
function sftpMkdir(s, dir) { return new Promise((resolve) => s.mkdir(dir, () => resolve())); }
function sftpPut(s, local, remote) { return new Promise((resolve, reject) => s.fastPut(local, remote, (e) => (e ? reject(e) : resolve()))); }

async function main() {
  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await sftpMkdir(s, DIR);
    await fs.mkdir('migration-data', { recursive: true });
    const localPhp = 'migration-data/_ss_cnf.php';
    await fs.writeFile(localPhp, PHP_CNF, 'utf8');
    await sftpPut(s, localPhp, `${DIR}/_ss_cnf.php`);

    // 1. defaults-file 생성 + DB명 취득
    const cnf = await exec(conn, `cd "$HOME/${DIR}" && ${PHP} _ss_cnf.php`);
    const db = cnf.out.trim();
    if (!db) { console.error('DB 이름 취득 실패:', cnf.errout.trim()); process.exit(1); }
    console.log('대상 DB:', db);

    // 2. mysqldump 위치 탐색
    const which = await exec(conn, `command -v mysqldump 2>/dev/null || ls /usr/bin/mysqldump /usr/local/bin/mysqldump /usr/local/mysql/bin/mysqldump 2>/dev/null | head -1`);
    const dump = which.out.trim().split(/\r?\n/)[0];
    if (!dump) { console.error('mysqldump 없음 — PHP 덤프로 대체 필요'); await exec(conn, `rm -f "$HOME/${DIR}/.ssdump.cnf" "$HOME/${DIR}/_ss_cnf.php"`); process.exit(2); }
    console.log('mysqldump:', dump);

    // 3. 전체 DB 덤프 → home/backups (웹루트 밖), gzip
    const outFile = `$HOME/backups/sungsan-db-${stamp}.sql.gz`;
    const cmd = `mkdir -p "$HOME/backups" && ${dump} --defaults-extra-file="$HOME/${DIR}/.ssdump.cnf" --single-transaction --quick --routines --triggers "${db}" 2>"$HOME/${DIR}/.dumperr" | gzip > "${outFile}"; echo "EXIT:$?"; echo '--- err ---'; cat "$HOME/${DIR}/.dumperr" 2>/dev/null | head -5; echo '--- file ---'; ls -la "${outFile}" 2>/dev/null`;
    const r = await exec(conn, cmd);
    console.log(r.out.trim());

    // 4. 정합성: gzip 해제 후 테이블 수
    const verify = await exec(conn, `zcat "${outFile}" 2>/dev/null | grep -c 'CREATE TABLE'`);
    console.log('덤프된 테이블 수(CREATE TABLE):', verify.out.trim());

    // 5. 임시파일 정리
    await exec(conn, `rm -f "$HOME/${DIR}/.ssdump.cnf" "$HOME/${DIR}/_ss_cnf.php" "$HOME/${DIR}/.dumperr"`);
    await fs.unlink(localPhp).catch(() => {});
    console.log('\n백업 완료 →', outFile.replace('$HOME', HOME));
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
