import { Client } from 'ssh2';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 읽기 전용 점검: 옛 그누보드4 사이트를 /old 에 되살리기 전에 서버 여건을 확인한다.
// 쓰기·삭제 없음. 자격증명·DB 비번 출력 안 함.
//   - 디스크 사용량/쿼터 (옛 첨부 ~2.2GB 를 올릴 수 있는지)
//   - PHP 설정(short_open_tag, mbstring/iconv, mysqli)
//   - MariaDB 버전과 euckr 문자셋 지원 여부, 기존 g4_ 테이블 존재 여부
//   - 현재 /www/old 내용

const HOME = '/home/hosting_users/iesungsan';
const WWW = `${HOME}/www`;
const PHP = '/usr/local/php/bin/php -d error_reporting=0 -d display_errors=0';

const PHP_DB_PROBE = `if (function_exists('mysqli_report')) mysqli_report(MYSQLI_REPORT_OFF);
define('_GNUBOARD_', true); include '${WWW}/data/dbconfig.php';
$l = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
if (!$l) { echo json_encode(array('db_error' => mysqli_connect_error())); exit; }
$o = array();
$r = mysqli_query($l, 'SELECT VERSION()'); $o['version'] = mysqli_fetch_row($r)[0];
$r = mysqli_query($l, "SHOW CHARACTER SET LIKE 'euckr'"); $o['euckr'] = mysqli_num_rows($r) > 0;
$r = mysqli_query($l, "SHOW TABLES LIKE 'g4\\\\_%'"); $o['g4_tables'] = mysqli_num_rows($r);
$r = mysqli_query($l, 'SELECT ROUND(SUM(data_length+index_length)/1048576,1) FROM information_schema.tables WHERE table_schema=DATABASE()');
$o['db_mb'] = mysqli_fetch_row($r)[0];
echo json_encode($o);`;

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
        .on('data', (d) => { out += d; })
        .stderr.on('data', (d) => { errout += d; });
    });
  });
}

async function main() {
  const conn = await sshConnect();
  try {
    const sections = [
      ['디스크', `du -sh "${WWW}" "${HOME}" 2>/dev/null; du -sh "${WWW}/data" "${WWW}/staging" "${HOME}/backups" 2>/dev/null; df -h "${HOME}" 2>/dev/null | tail -2; quota -s 2>/dev/null | tail -3`],
      ['PHP', `${PHP} -r 'echo PHP_VERSION, "\\n"; foreach (array("short_open_tag","default_charset","memory_limit","upload_max_filesize","max_execution_time") as $k) echo $k, "=", ini_get($k), "\\n"; foreach (array("mysqli","mbstring","iconv","gd") as $e) echo $e, "=", extension_loaded($e) ? "yes" : "no", "\\n";'`],
      ['웹 PHP 설정 파일', `ls -la "${WWW}"/.user.ini "${WWW}"/php.ini 2>/dev/null; grep -iE "php_(flag|value)|AddDefaultCharset" "${WWW}/.htaccess" 2>/dev/null | head`],
      ['DB', `${PHP} -r '${PHP_DB_PROBE.replace(/'/g, "'\\''")}'`],
      ['현재 /www/old', `ls -la "${WWW}/old" 2>/dev/null | head -30; du -sh "${WWW}/old" 2>/dev/null`],
    ];
    for (const [title, cmd] of sections) {
      const r = await exec(conn, cmd);
      console.log(`\n=== ${title} ===\n${(r.out + r.errout).trim()}`);
    }
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
