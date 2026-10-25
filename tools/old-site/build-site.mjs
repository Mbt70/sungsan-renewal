import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, copyFileSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

// 옛 그누보드4 홈페이지(/renewal, 2026-06-09 백업 = 새 홈페이지 전환 이전 기록)를
// /old 에 올릴 수 있는 '열람 전용' 사이트로 만든다.
//
//   output/old-site/src/   백업에서 꺼낸 원본(renewal 폴더). 없으면 백업 tar.gz 에서 꺼낸다.
//   output/old-site/www/   결과물(코드·이미지). 첨부(data/file, data/cheditor)는 용량이 커서
//                          복사하지 않고 deploy.mjs 가 src 에서 바로 올린다.
//
// 처리: PHP 8 호환 변환(transform.php) + 호환 계층(_g4compat.php) 연결 + DB 접속정보는 새 사이트
// data/dbconfig.php 재사용(이 폴더에 비밀번호를 두지 않음) + 관리/설치/DB백업/세션 등 제외.
//
// 사용법: OLD_SITE_PHP=<php.exe> node tools/old-site/build-site.mjs [백업.tar.gz]

const PHP = process.env.OLD_SITE_PHP || 'php';
const BACKUP = process.argv[2] || path.join(process.env.USERPROFILE || process.env.HOME || '', '20260609_iesungsan_Data_Backup.tar.gz');
const SRC = 'output/old-site/src';
const OUT = 'output/old-site/www';
const HERE = 'tools/old-site';
const TAR_PREFIX = '20260609_iesungsan_Data_Backup/iesungsan/www/renewal';

// 올리지 않는 것: 관리자·설치·DB 백업(개인정보)·세션/로그·옛 접속정보·백업 사본·테스트 스크립트.
const EXCLUDE = [
  /^(adm|install|convert)\//,
  /^data\/(dbbackup|session|log|file|cheditor|geditor)\//,
  /^data\/[^/]+\.(sql|gz|zip|txt)$/i,
  /^(dbbackup|test|utf8con|dbconfig|perms)\.(php|sh)$/i,
  /\.(bak\d*|php\d+|old|orig|sh|sql)$/i,
  /\.(bak|old)\.[a-z]+$/i,
  /(^|\/)\.htaccess$/,
  /[^\x20-\x7e]/, // 파일명이 깨진(EUC-KR) 메모 파일 등
];
const PHP_LIKE = /\.(php|inc)$/i;

// [파일, 찾을 문구, 바꿀 문구] — 크롤러(crawl.mjs)로 찾은 PHP 8 치명 오류를 개별로 고친다. ASCII 만 쓴다.
const PATCHES = [
  // 사진 게시판 본문: 줄당 이미지 수(wr_2)가 빈 글이 많다 → 1장씩
  ['skin/board/photo_thumb_new/view.skin.php', "$n = $view['wr_2'];", "$n = max(1, (int)$view['wr_2']);"],
  // 방명록 등 배너 그룹이 없는 화면: 빈 게시판 이름으로 최신글을 부르면 SQL 오류 화면이 뜬다 → 빈 결과
  ['lib/latest.lib.php', '    $list = array();', '    $list = array();\n    if (!$bo_table) return "";'],
  // 첫 화면 달력: 연도 그림은 2006~2011년치만 있다 → 없으면 숫자로 표시
  ['skin/latest/calendar/latest.skin.php', '<img src="<?=$latest_skin_path?>/image/cal/y_<?=$year?>.gif">',
    '<?php if (is_file("$latest_skin_path/image/cal/y_$year.gif")) { ?><img src="<?=$latest_skin_path?>/image/cal/y_<?=$year?>.gif"><?php } else { echo "<b>$year</b>"; } ?>'],
];

function walk(dir, base = '') {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...walk(path.join(dir, e.name), rel));
    else out.push(rel);
  }
  return out;
}

function extract() {
  if (existsSync(path.join(SRC, 'common.php'))) return;
  if (!existsSync(BACKUP)) throw new Error(`백업 파일이 없습니다: ${BACKUP}`);
  mkdirSync(SRC, { recursive: true });
  console.log(`백업에서 renewal 폴더를 꺼냅니다(첨부 포함 약 2.2GB, 몇 분 걸림): ${BACKUP}`);
  // Windows 에서는 내장 bsdtar 를 쓴다(Git Bash 의 GNU tar 는 'C:' 를 원격 호스트로 해석한다)
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  execFileSync(tar, ['-xzf', BACKUP, '-C', SRC, '--strip-components=4', TAR_PREFIX], { stdio: 'inherit' });
}

function main() {
  extract();
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });

  const files = walk(SRC).filter((f) => !EXCLUDE.some((re) => re.test(f)));
  const pairs = [];
  let copied = 0;
  for (const rel of files) {
    const dest = path.join(OUT, rel);
    mkdirSync(path.dirname(dest), { recursive: true });
    if (PHP_LIKE.test(rel)) pairs.push([path.resolve(SRC, rel), path.resolve(dest)]);
    else { copyFileSync(path.join(SRC, rel), dest); copied++; }
  }

  const list = path.resolve('output/old-site/transform-list.json');
  writeFileSync(list, JSON.stringify(pairs));
  const res = JSON.parse(execFileSync(PHP, ['-d', 'short_open_tag=On', '-d', 'memory_limit=1024M', path.join(HERE, 'transform.php'), list], { encoding: 'utf8' }));
  console.log(`PHP 변환 ${res.files}개 (단축태그 ${res.open_tag}, 배열키 ${res.bare_key}, 맨단어 ${res.bare_word}, 문자열오프셋 ${res.curly_offset}, 함수래퍼 ${res.wrapped}), 기타 ${copied}개 복사`);
  if (res.parse_errors.length) {
    console.log(`⚠ PHP 8 파싱 오류 ${res.parse_errors.length}건:`);
    for (const e of res.parse_errors) console.log(`  ${path.relative(OUT, e.split(':').slice(0, 2).join(':'))} ${e.split(':').slice(2).join(':')}`);
  }

  // 옛 코드의 gzip 출력(ob_gzhandler)은 _g4compat.php 의 주소 교정 필터와 겹치면 압축본을 깨뜨린다 → 끈다
  for (const [, out] of pairs) {
    const code = readFileSync(out, 'latin1');
    if (code.includes('ob_gzhandler')) {
      writeFileSync(out, code.replace(/ob_start\(\s*["']ob_gzhandler["']\s*\);/g, '/* ob_gzhandler disabled (archive) */'), 'latin1');
    }
  }

  // 개별 파일 보정: PHP 4 는 빈 문자열 연산을 0 으로 넘겼지만 PHP 8 은 TypeError 로 멈춘다
  for (const [rel, search, replace] of PATCHES) {
    const file = path.join(OUT, rel);
    const code = readFileSync(file, 'latin1');
    if (!code.includes(search)) throw new Error(`보정 대상 문구를 찾지 못함: ${rel}`);
    writeFileSync(file, code.split(search).join(replace), 'latin1');
  }

  // 호환 계층 + common.php 연결
  copyFileSync(path.join(HERE, '_g4compat.php'), path.join(OUT, '_g4compat.php'));
  const commonPath = path.join(OUT, 'common.php');
  let common = readFileSync(commonPath, 'latin1');
  common = common.replace(/^<\?php/, "<?php include_once(dirname(__FILE__).'/_g4compat.php');");
  // https 로 접속하면 https 주소를 만들도록(옛 코드는 http:// 고정)
  common = common.replace("$g4['url'] = 'http://' . $_SERVER['HTTP_HOST'];",
    "$g4['url'] = ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://') . $_SERVER['HTTP_HOST'];");
  // 오류 수준은 _g4compat.php 가 정한다(옛 코드가 경고까지 켜면 서버 로그가 경고로 가득 찬다)
  common = common.replace(/^\s*error_reporting\([^;]*\);/m, '// error_reporting: set in _g4compat.php');
  // 열람 전용: 방문자 기록(g4_visit INSERT)을 하지 않는다
  common = common.replace(/^(\s*)(include_once\([^)]*visit_insert\.inc\.php["']\);)/m, '$1// $2 (read-only archive: no visit logging)');
  // 위 치환 문자열은 ASCII 만 쓴다(latin1 로 쓰면 한글이 깨진 바이트가 된다)
  writeFileSync(commonPath, common, 'latin1');

  // DB 접속: 새 사이트 dbconfig 재사용 (운영 /www/data, 스테이징 /www/staging/data)
  writeFileSync(path.join(OUT, 'dbconfig.php'), `<?php
// 옛 홈페이지 열람용: 접속정보는 같은 계정의 새 사이트 설정을 그대로 쓴다(이 폴더에 비밀번호를 두지 않음).
// 옛 테이블은 같은 DB 의 g4_* 테이블이다.
if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
include dirname(__DIR__) . '/data/dbconfig.php';
$mysql_host = G5_MYSQL_HOST;
$mysql_user = G5_MYSQL_USER;
$mysql_password = G5_MYSQL_PASSWORD;
$mysql_db = G5_MYSQL_DB;
`);

  // 세션·로그 폴더(웹 접근 차단)
  for (const d of ['data/session', 'data/log']) {
    mkdirSync(path.join(OUT, d), { recursive: true });
    writeFileSync(path.join(OUT, d, '.htaccess'), 'Require all denied\n');
  }
  writeFileSync(path.join(OUT, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

  const missing = ['index.php', 'bbs/board.php', '_g4compat.php'].filter((f) => !existsSync(path.join(OUT, f)));
  if (missing.length) throw new Error(`필수 파일 누락: ${missing.join(', ')}`);
  const size = walk(OUT).reduce((s, f) => s + statSync(path.join(OUT, f)).size, 0);
  console.log(`→ ${OUT} (${(size / 1048576).toFixed(1)} MB, 첨부 제외)`);
}

main();
