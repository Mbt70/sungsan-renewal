import { execFileSync } from 'node:child_process';
import { mkdirSync, statSync, createWriteStream } from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import process from 'node:process';

// 옛 그누보드4 DB(2026-06-09 Cafe24 백업 덤프)에서 /old 열람용 DB 를 만든다.
//
// 전제: 로컬 MariaDB 에 원본 덤프를 바이트 그대로(latin1) 올려둔 `old_raw` DB 가 있어야 한다.
//   sed -E -e 's/^\) TYPE=(MyISAM|HEAP|InnoDB)/) ENGINE=\1 DEFAULT CHARSET=latin1/' \
//          -e 's/timestamp\(1[0-9]\)/timestamp/g' 20260609_iesungsan_DB_Backup.sql \
//     | mariadb -uroot -P3307 --default-character-set=latin1 --binary-mode old_raw
//
// 왜 latin1 인가: 옛 MySQL 4.0 은 EUC-KR(CP949) 바이트를 latin1 컬럼에 그대로 담았다. 같은 방식으로
// 옮기고 접속도 latin1 로 하면 한글 바이트가 한 글자도 바뀌지 않는다(euckr 문자셋은 CP949 확장
// 한글을 '?'로 깨뜨릴 수 있다).
//
// 안전: 회원 테이블의 주민번호·연락처·주소·비밀번호·비번질문답 등은 비우고, 방문/포인트/쪽지/로그인
// 기록은 구조만 만든다(옛 코드가 테이블을 찾다 오류 나지 않도록). 결과 SQL 은 output/(gitignore)에만 쓴다.
//
// 사용법: OLD_SITE_MARIADB_BIN=<mariadb bin 폴더> node tools/old-site/build-db.mjs [port]

const BIN = process.env.OLD_SITE_MARIADB_BIN;
const PORT = process.argv[2] || '3307';
const OUT_DIR = 'output/old-site/db';
const OUT_FILE = path.join(OUT_DIR, 'old-site.sql');

if (!BIN) {
  console.error('OLD_SITE_MARIADB_BIN 환경변수에 mariadb.exe/mariadb-dump.exe 가 있는 폴더를 지정하세요.');
  process.exit(1);
}

const client = path.join(BIN, process.platform === 'win32' ? 'mariadb.exe' : 'mariadb');
const dumper = path.join(BIN, process.platform === 'win32' ? 'mariadb-dump.exe' : 'mariadb-dump');
const conn = ['-uroot', `-P${PORT}`, '-h127.0.0.1', '--default-character-set=latin1'];

function sql(query, db = '') {
  return execFileSync(client, [...conn, '-N', '-B', ...(db ? [db] : []), '-e', query], { encoding: 'latin1', maxBuffer: 64 << 20 });
}

// 옛 사이트가 실제로 읽는 데이터는 그대로 옮긴다.
const KEEP_EXTRA = ['ZOTTA_POPUP'];
// 개인 기록·로그·대용량 보조 테이블은 구조만(빈 테이블).
const EMPTY = ['g4_visit', 'g4_visit_sum', 'g4_popular', 'g4_point', 'g4_login', 'g4_memo', 'g4_scrap',
  'g4_zip', 'g4_mail', 'g4_token', 'g4_auth', 'g4_poll_check'];

// 공개하지 않는 게시판: 회원정보(명부)·회원이력(이력서)
const CLOSED_BOARDS = ['z6_2', 'z6_3'];

const MEMBER_BLANK = ['mb_password', 'mb_email', 'mb_homepage', 'mb_password_q', 'mb_password_a', 'mb_jumin',
  'mb_sex', 'mb_birth', 'mb_tel', 'mb_hp', 'mb_zip1', 'mb_zip2', 'mb_addr1', 'mb_addr2', 'mb_signature',
  'mb_recommend', 'mb_login_ip', 'mb_ip', 'mb_memo', 'mb_profile',
  ...Array.from({ length: 10 }, (_, i) => `mb_${i + 1}`)];

function main() {
  const tables = sql("SHOW TABLES LIKE 'g4\\_%'", 'old_raw').split('\n').filter(Boolean).concat(KEEP_EXTRA);
  console.log(`원본 테이블 ${tables.length}개`);

  const steps = ['DROP DATABASE IF EXISTS old_site', 'CREATE DATABASE old_site DEFAULT CHARSET latin1', 'USE old_site', "SET SESSION sql_mode=''"];
  for (const t of tables) {
    // 엔진은 원본(MyISAM) 유지: g4_config 등은 컬럼이 많아 InnoDB 행 크기 제한(8126B)에 걸린다.
    steps.push(`CREATE TABLE \`${t}\` LIKE old_raw.\`${t}\``);
    if (!EMPTY.includes(t)) steps.push(`INSERT INTO \`${t}\` SELECT * FROM old_raw.\`${t}\``);
  }

  // 회원: 이름·닉네임·등급·가입일만 남긴다(글쓴이 표시용). 로그인은 불가(빈 비밀번호).
  steps.push(`UPDATE g4_member SET ${MEMBER_BLANK.map((c) => `${c}=''`).join(', ')}`);
  // 글: 비밀번호 해시·IP·이메일 제거.
  for (const t of tables.filter((x) => x.startsWith('g4_write_'))) {
    steps.push(`UPDATE \`${t}\` SET wr_password='', wr_ip='', wr_email=''`);
  }
  // 자료 열람·다운로드만(선배님 요청, 2026-10-28): 누구나 모든 글을 읽고 첨부를 받는다. 쓰기는 모두 닫는다.
  // 회원정보(z6_2)·회원이력(z6_3)은 명부·이력서라 목록부터 닫는다. 화면 속 휴대폰·주민번호는 _g4compat.php 가 가린다.
  steps.push('UPDATE g4_board SET bo_list_level=1, bo_read_level=1, bo_download_level=1, bo_write_level=10, bo_reply_level=10, bo_comment_level=10, bo_upload_level=10');
  steps.push(`UPDATE g4_board SET bo_list_level=10, bo_read_level=10, bo_download_level=10 WHERE bo_table IN (${CLOSED_BOARDS.map((b) => `'${b}'`).join(', ')})`);
  steps.push('UPDATE g4_group SET gr_use_access=0');
  steps.push("UPDATE g4_config SET cf_email_use=0, cf_use_point=0, cf_possible_ip='', cf_intercept_ip=''");

  execFileSync(client, [...conn], { input: steps.map((s) => `${s};`).join('\n'), encoding: 'latin1', maxBuffer: 64 << 20 });

  const leftover = sql(`SELECT COUNT(*) FROM g4_member WHERE ${MEMBER_BLANK.map((c) => `${c}<>''`).join(' OR ')}`, 'old_site').trim();
  if (leftover !== '0') throw new Error(`회원 개인정보가 남아있습니다: ${leftover}행`);
  console.log('회원 개인정보 비움 확인(0행 남음)');

  mkdirSync(OUT_DIR, { recursive: true });
  return new Promise((resolve, reject) => {
    const out = createWriteStream(OUT_FILE);
    const p = spawn(dumper, [...conn, '--skip-comments', '--skip-lock-tables', '--skip-add-locks', '--no-tablespaces',
      '--skip-set-charset', '--skip-tz-utc', '--net-buffer-length=512000', 'old_site']);
    p.stdout.pipe(out);
    p.stderr.on('data', (d) => process.stderr.write(d));
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error(`mariadb-dump exit ${code}`));
      out.on('finish', () => {
        console.log(`→ ${OUT_FILE} (${(statSync(OUT_FILE).size / 1048576).toFixed(1)} MB)`);
        resolve();
      });
    });
  });
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
