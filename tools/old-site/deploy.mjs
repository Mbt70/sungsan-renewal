import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync, statSync, rmSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 옛 홈페이지(그누보드4 열람 전용 보관본)를 /old 에 배포한다.
//
// 서버 SSH 명령 실행이 막혀 있어(2026-09~) FTP + 일회용 웹 도우미로 처리한다:
//   - 큰 묶음(코드·첨부)은 tar.gz 로 홈(웹루트 밖) old_site_import/ 에 올리고, 도우미가 PharData 로 푼다.
//   - DB(SQL)도 같은 폴더에 조각으로 올려 도우미가 latin1 접속으로 실행한다.
//   - 도우미 파일명은 32자리 난수, 고정된 동작만 하며 토큰이 맞아야 응답한다. 끝나면 항상 지운다.
//
// 사용법: node tools/old-site/deploy.mjs <prod|staging> <단계...>
//   info          서버 PHP 확장·디스크·기존 g4 테이블 확인(읽기 전용)
//   archive-move  기존 정적 아카이브(/old/*.html …)를 /old/2002/ 로 옮김
//   code          output/old-site/www 업로드(첨부 제외)
//   data          옛 첨부(data/file, data/cheditor) 업로드 — 약 2.2GB, 운영(prod)에만
//   db            output/old-site/db/old-site.sql 을 같은 DB 의 g4_* 테이블로 가져오기
//   public        누구나 열람(비밀번호 없음, 현재 운영 방식) — 회원전용 글은 옛 권한대로 제목만
//   auth          /old 전체 공용 비밀번호 잠금(.htaccess + 웹루트 밖 .htpasswd-old)
//   verify        공개/잠금 상태와 첫 화면 확인

const [target, ...steps] = process.argv.slice(2);
if (!['prod', 'staging'].includes(target) || !steps.length) {
  console.error('사용법: node tools/old-site/deploy.mjs <prod|staging> <info|archive-move|code|data|db|public|auth|verify ...>');
  process.exit(1);
}

const HOME = '/home/hosting_users/iesungsan';
const BASE = target === 'staging' ? '/www/staging' : '/www';
const SITE = target === 'staging' ? 'https://iesungsan.or.kr/staging' : 'https://iesungsan.or.kr';
const REMOTE_OLD = `${BASE}/old`;
const WORK = '/old_site_import';          // FTP 경로(홈 기준) = ${HOME}/old_site_import
const LOCAL = 'output/old-site';
const LOCAL_TMP = `${LOCAL}/deploy-tmp`;
const ACCESS_FILE = `${LOCAL}/ACCESS.txt`; // 공용 아이디/비밀번호(로컬 전용, gitignore)
const HTPASSWD = '/.htpasswd-old';        // FTP 경로(홈 기준), 웹루트 밖
const BUNDLE_MAX = 40 << 20;
const LONG_NAME = 90; // 이보다 긴 파일명은 tar 대신 FTP 로 (data-long)
const TAR = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';

const token = crypto.randomBytes(16).toString('hex');
const helperName = `_oldsite_${token}.php`;

const HELPER = `<?php
// 옛 홈페이지 배포용 일회용 도우미 — tools/old-site/deploy.mjs 가 올리고 끝나면 지운다.
if (!isset($_GET['t']) || !hash_equals('${token}', (string)$_GET['t'])) { http_response_code(404); exit; }
@set_time_limit(0);
ignore_user_abort(true);
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');
mysqli_report(MYSQLI_REPORT_OFF);
$work = '${HOME}/old_site_import';
$target = __DIR__ . '/old';
$name = isset($_GET['f']) ? basename((string)$_GET['f']) : '';
function db() {
  if (!defined('_GNUBOARD_')) define('_GNUBOARD_', true);
  include_once __DIR__ . '/data/dbconfig.php';
  $l = @mysqli_connect(G5_MYSQL_HOST, G5_MYSQL_USER, G5_MYSQL_PASSWORD, G5_MYSQL_DB);
  if (!$l) { echo json_encode(array('error' => 'db connect')); exit; }
  mysqli_set_charset($l, 'latin1');
  mysqli_query($l, "SET SESSION sql_mode=''");
  return $l;
}
$a = isset($_GET['a']) ? $_GET['a'] : '';
if ($a === 'info') {
  $l = db();
  $t = array();
  $r = mysqli_query($l, "SHOW TABLES");
  while ($x = mysqli_fetch_row($r)) { if (preg_match('/^(g4_|ZOTTA)/i', $x[0])) $t[] = $x[0]; }
  echo json_encode(array('php' => PHP_VERSION, 'phar' => class_exists('PharData'), 'zlib' => extension_loaded('zlib'),
    'mbstring' => extension_loaded('mbstring'), 'iconv' => extension_loaded('iconv'), 'short_open_tag' => ini_get('short_open_tag'),
    'max_execution_time' => ini_get('max_execution_time'), 'disk_free_mb' => round(@disk_free_space('${HOME}') / 1048576),
    'old_tables' => $t, 'old_dir_exists' => is_dir($target)));
  exit;
}
if ($a === 'extract') {
  $file = $work . '/' . $name;
  if (!preg_match('/\\.tar\\.gz$/', $name) || !is_file($file)) { echo json_encode(array('error' => 'no archive ' . $name)); exit; }
  if (!is_dir($target)) mkdir($target, 0755, true);
  try {
    $p = new PharData($file);
    $p->extractTo($target, null, true);
    $n = $p->count();
  } catch (Exception $e) { echo json_encode(array('error' => $e->getMessage())); exit; }
  echo json_encode(array('extracted' => $name, 'entries' => $n));
  exit;
}
if ($a === 'import') {
  $file = $work . '/' . $name;
  if (!preg_match('/^sql-\\d+\\.sql$/', $name) || !is_file($file)) { echo json_encode(array('error' => 'no sql ' . $name)); exit; }
  $l = db();
  $fh = fopen($file, 'rb');
  $buf = ''; $ok = 0; $err = array();
  while (($line = fgets($fh)) !== false) {
    if (strncmp($line, '/*M!999999', 10) === 0) continue; // mariadb-dump 의 샌드박스 표시 줄(문장 아님)
    $buf .= $line;
    if (substr(rtrim($line, "\\r\\n"), -1) !== ';') continue;
    $q = trim($buf); $buf = '';
    if ($q === '' || strncmp($q, '--', 2) === 0) continue;
    // 안전장치: 옛 테이블(g4_*, ZOTTA_POPUP)만 건드린다
    // (허용 목록: 옛 테이블 대상 DROP/CREATE/INSERT/ALTER, 덤프의 /*! SET … */ 주석 문장만)
    if (!preg_match('/^(DROP TABLE IF EXISTS|CREATE TABLE|INSERT INTO|ALTER TABLE)\\s+\`?(g4_[a-z0-9_]+|ZOTTA_POPUP)\`?/i', $q)
      && !preg_match('/^\\/\\*!\\d+ (SET [^;]*|ALTER TABLE \`?(g4_[a-z0-9_]+|ZOTTA_POPUP)\`? (DISABLE|ENABLE) KEYS) \\*\\/;?$/i', $q)) {
      $err[] = 'blocked: ' . substr($q, 0, 60); continue;
    }
    if (mysqli_query($l, $q)) $ok++; else if (count($err) < 5) $err[] = mysqli_error($l) . ' :: ' . substr($q, 0, 80);
  }
  fclose($fh);
  echo json_encode(array('file' => $name, 'ok' => $ok, 'errors' => $err));
  exit;
}
if ($a === 'counts') {
  $l = db();
  $o = array();
  foreach (array('g4_member', 'g4_board', 'g4_board_file', 'g4_write_z6_1', 'g4_write_z1_1', 'g4_write_z5_2') as $tb) {
    $r = mysqli_query($l, "SELECT COUNT(*) FROM \`$tb\`");
    $o[$tb] = $r ? (int)mysqli_fetch_row($r)[0] : null;
  }
  $r = mysqli_query($l, "SELECT COUNT(*) FROM g4_member WHERE mb_password<>'' OR mb_jumin<>'' OR mb_hp<>'' OR mb_tel<>'' OR mb_addr1<>''");
  $o['member_pii_rows'] = $r ? (int)mysqli_fetch_row($r)[0] : null;
  echo json_encode($o);
  exit;
}
echo json_encode(array('error' => 'unknown action'));
`;

let client;
async function connect() {
  client = new ftp.Client(0);
  client.ftp.verbose = false;
  await client.access({
    host: process.env.CAFE24_HOST,
    user: process.env.CAFE24_USER,
    password: process.env.CAFE24_PASSWORD,
    port: parseInt(process.env.CAFE24_FTP_PORT || '21', 10),
    secure: false,
  });
}

async function helper(params) {
  const qs = new URLSearchParams({ t: token, ...params }).toString();
  const res = await fetch(`${SITE}/${helperName}?${qs}`, { cache: 'no-store' });
  const text = await res.text();
  try { return JSON.parse(text); } catch { throw new Error(`도우미 응답 오류 HTTP ${res.status}: ${text.slice(0, 200)}`); }
}

async function exists(p) {
  try { await client.size(p); return true; } catch { /* 파일 아님 */ }
  try { await client.list(p); return true; } catch { return false; }
}

function makeTarGz(srcDir, entries, outFile) {
  // entries: srcDir 기준 상대경로(폴더/파일). bsdtar 로 '/' 경로 tar.gz 생성
  execFileSync(TAR, ['-czf', outFile, '-C', srcDir, ...entries], { stdio: 'inherit' });
  return statSync(outFile).size;
}

async function uploadAndExtract(localFile) {
  const name = path.basename(localFile);
  await client.ensureDir(WORK);
  await client.cd('/');
  console.log(`  업로드 ${name} (${(statSync(localFile).size / 1048576).toFixed(1)} MB)`);
  await client.uploadFrom(localFile, `${WORK}/${name}`);
  let r;
  try {
    r = await helper({ a: 'extract', f: name });
  } finally {
    await client.remove(`${WORK}/${name}`).catch(() => {});
  }
  if (r.error) throw new Error(`압축 풀기 실패 ${name}: ${r.error}`);
  console.log(`  풀기 완료 ${name}: ${r.entries}개`);
}

async function uploadHtaccess(locked) {
  const ht = `${LOCAL_TMP}/htaccess-old`;
  writeFileSync(ht, [
    '# 옛 성산회 홈페이지 보관본(2026-06 전환 이전 기록, 열람 전용) — tools/old-site/deploy.mjs',
    ...(locked ? ['AuthType Basic', 'AuthName "Sungsan old homepage"', `AuthUserFile ${HOME}${HTPASSWD}`, 'Require valid-user'] : []),
    'AddDefaultCharset EUC-KR',
    'DirectoryIndex index.php index.html',
    '<IfModule mod_headers.c>',
    '  Header set X-Robots-Tag "noindex, nofollow"',
    '</IfModule>',
    '<FilesMatch "\\.(bak|inc|sql|sh|log|tar|gz)$">',
    '  Require all denied',
    '</FilesMatch>',
    '',
  ].join('\n'));
  await client.uploadFrom(ht, `${REMOTE_OLD}/.htaccess`);
}

// ---------------------------------------------------------------------------
const STEPS = {
  async info() {
    console.log(JSON.stringify(await helper({ a: 'info' }), null, 2));
  },

  async 'archive-move'() {
    if (!(await exists(`${REMOTE_OLD}/index.html`))) { console.log('  /old 에 정적 아카이브(index.html)가 없음 — 건너뜀'); return; }
    if (await exists(`${REMOTE_OLD}/2002`)) { console.log('  /old/2002 이미 있음 — 건너뜀'); return; }
    const tmp = `${BASE}/old-2002-moving`;
    await client.rename(REMOTE_OLD, tmp);
    await client.ensureDir(REMOTE_OLD);
    await client.cd('/');
    await client.rename(tmp, `${REMOTE_OLD}/2002`);
    // 정적 아카이브는 UTF-8 (옛 사이트는 EUC-KR 이라 상위 .htaccess 와 다르게 지정)
    const f = `${LOCAL_TMP}/htaccess-2002`;
    writeFileSync(f, 'AddDefaultCharset UTF-8\n');
    await client.uploadFrom(f, `${REMOTE_OLD}/2002/.htaccess`);
    console.log(`  정적 아카이브 → ${REMOTE_OLD}/2002/`);
  },

  async code() {
    const src = `${LOCAL}/www`;
    if (!existsSync(`${src}/_g4compat.php`)) throw new Error('먼저 build-site.mjs 를 실행하세요');
    const out = path.resolve(`${LOCAL_TMP}/code.tar.gz`);
    makeTarGz(src, readdirSync(src), out);
    await uploadAndExtract(out);
  },

  async data() {
    if (target !== 'prod') { console.log('  첨부(2.2GB)는 디스크 용량 때문에 운영(/www/old)에만 올립니다 — 건너뜀'); return; }
    const src = path.resolve(`${LOCAL}/src`);
    // 디스크 여유와 서버 PHP 메모리 때문에 40MB 안팎 묶음으로 나눠 올리고, 묶음마다 풀고 바로 지운다
    // (175MB 묶음은 PharData 풀기 중 HTTP 500 이 났다)
    const groups = [];
    for (const dir of ['data/file', 'data/cheditor']) {
      const full = path.join(src, dir);
      if (!existsSync(full)) continue;
      for (const sub of readdirSync(full, { withFileTypes: true })) {
        const rel = `${dir}/${sub.name}`;
        if (!sub.isDirectory()) { groups.push({ entries: [rel], size: statSync(path.join(src, rel)).size }); continue; }
        const files = readdirSync(path.join(src, rel)).map((f) => ({ rel: `${rel}/${f}`, size: statSync(path.join(src, rel, f)).size }));
        let cur = { entries: [], size: 0 };
        for (const f of files) {
          if (cur.size + f.size > BUNDLE_MAX && cur.entries.length) { groups.push(cur); cur = { entries: [], size: 0 }; }
          cur.entries.push(f.rel); cur.size += f.size;
        }
        if (cur.entries.length) groups.push(cur);
      }
    }
    // 작은 묶음은 합친다
    const merged = [];
    for (const g of groups) {
      const last = merged[merged.length - 1];
      if (last && last.size + g.size <= BUNDLE_MAX) { last.entries.push(...g.entries); last.size += g.size; } else merged.push({ ...g, entries: [...g.entries] });
    }
    console.log(`  첨부 묶음 ${merged.length}개`);
    for (let i = 0; i < merged.length; i++) {
      const out = path.resolve(`${LOCAL_TMP}/data-${String(i + 1).padStart(2, '0')}.tar.gz`);
      const list = path.resolve(`${LOCAL_TMP}/data-list.txt`);
      writeFileSync(list, merged[i].entries.join('\n') + '\n');
      execFileSync(TAR, ['-czf', out, '-C', src, '-T', list], { stdio: 'inherit' });
      await uploadAndExtract(out);
      rmSync(out, { force: true });
    }
    await STEPS['data-long']();
  },

  // PharData 는 100자 넘는 tar 파일명을 제대로 못 푼다 → 긴 이름 파일은 FTP 로 바로 올린다
  async 'data-long'() {
    if (target !== 'prod') return;
    const src = path.resolve(`${LOCAL}/src`);
    const long = [];
    for (const dir of ['data/file', 'data/cheditor']) {
      const full = path.join(src, dir);
      if (!existsSync(full)) continue;
      for (const sub of readdirSync(full, { withFileTypes: true })) {
        if (!sub.isDirectory()) continue;
        for (const f of readdirSync(path.join(full, sub.name))) if (f.length > LONG_NAME) long.push(`${dir}/${sub.name}/${f}`);
      }
    }
    for (const rel of long) await client.uploadFrom(path.join(src, rel), `${REMOTE_OLD}/${rel}`);
    console.log(`  긴 파일명 ${long.length}개 FTP 직접 업로드`);
  },

  async db() {
    const sqlFile = `${LOCAL}/db/old-site.sql`;
    if (!existsSync(sqlFile)) throw new Error('먼저 build-db.mjs 를 실행하세요');
    // 문장 경계(줄 끝 ;)에서 약 3MB 조각으로 나눈다
    const lines = readFileSync(sqlFile, 'latin1').split('\n');
    const chunks = [];
    let cur = [], size = 0;
    for (const line of lines) {
      cur.push(line); size += line.length + 1;
      if (line.endsWith(';') && size > 3 << 20) { chunks.push(cur.join('\n')); cur = []; size = 0; }
    }
    if (cur.join('').trim()) chunks.push(cur.join('\n'));
    await client.ensureDir(WORK);
    await client.cd('/');
    let total = 0;
    for (let i = 0; i < chunks.length; i++) {
      const name = `sql-${String(i + 1).padStart(3, '0')}.sql`;
      const local = `${LOCAL_TMP}/${name}`;
      writeFileSync(local, chunks[i] + '\n', 'latin1');
      await client.uploadFrom(local, `${WORK}/${name}`);
      const r = await helper({ a: 'import', f: name });
      await client.remove(`${WORK}/${name}`).catch(() => {});
      rmSync(local, { force: true });
      total += r.ok || 0;
      console.log(`  ${name}: ${r.ok}문장${r.errors && r.errors.length ? ` ⚠ ${JSON.stringify(r.errors)}` : ''}${r.error ? ` ⚠ ${r.error}` : ''}`);
    }
    console.log(`  DB 가져오기 ${total}문장 →`, JSON.stringify(await helper({ a: 'counts' })));
  },

  async auth() {
    let user = 'sungsan', pass;
    if (existsSync(ACCESS_FILE)) {
      const m = readFileSync(ACCESS_FILE, 'utf8').match(/아이디:\s*(\S+)\s+비밀번호:\s*(\S+)/);
      if (m) [, user, pass] = m;
    }
    if (!pass) {
      const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
      pass = Array.from(crypto.randomBytes(10), (b) => alphabet[b % alphabet.length]).join('');
      writeFileSync(ACCESS_FILE, `옛 성산회 홈페이지(/old) 공용 열람 계정\n아이디: ${user}\n비밀번호: ${pass}\n`, 'utf8');
      console.log(`  새 공용 비밀번호를 만들어 ${ACCESS_FILE} 에 저장했습니다(화면에는 출력하지 않음)`);
    }
    const hash = execFileSync('openssl', ['passwd', '-apr1', '-stdin'], { input: pass, encoding: 'utf8' }).trim();
    const pw = `${LOCAL_TMP}/htpasswd`;
    writeFileSync(pw, `${user}:${hash}\n`);
    await client.uploadFrom(pw, HTPASSWD);
    rmSync(pw, { force: true });
    await uploadHtaccess(true);
    console.log(`  ${REMOTE_OLD}/.htaccess 잠금 적용`);
  },

  // 비밀번호 없이 누구나 열람(2026-10-25 결정). 회원전용 글 보호는 옛 게시판 권한(build-db.mjs)이 맡는다.
  async public() {
    await uploadHtaccess(false);
    await client.remove(HTPASSWD).catch(() => {});
    console.log(`  ${REMOTE_OLD}/.htaccess 공개 적용(공용 비밀번호 해제)`);
  },

  async verify() {
    const m = existsSync(ACCESS_FILE) && readFileSync(ACCESS_FILE, 'utf8').match(/아이디:\s*(\S+)\s+비밀번호:\s*(\S+)/);
    const plain = await fetch(`${SITE}/old/`, { redirect: 'manual' });
    const headers = plain.status === 401 && m ? { Authorization: `Basic ${Buffer.from(`${m[1]}:${m[2]}`).toString('base64')}` } : {};
    console.log(`  ${SITE}/old/ → HTTP ${plain.status} (${plain.status === 401 ? '비밀번호 잠금' : '공개'})`);
    const res = await fetch(`${SITE}/old/`, { headers });
    const html = new TextDecoder('euc-kr').decode(await res.arrayBuffer());
    console.log(`  첫 화면 HTTP ${res.status}, 제목: ${(html.match(/<title>([^<]*)/i) || [])[1]}, 보관본 안내띠: ${html.includes('g4c-archive-bar') ? '있음' : '없음'}`);
    const r2 = await fetch(`${SITE}/old/2002/`, { headers });
    console.log(`  ${SITE}/old/2002/ → HTTP ${r2.status}`);
  },
};

async function main() {
  mkdirSync(LOCAL_TMP, { recursive: true });
  await connect();
  const needsHelper = steps.some((s) => ['info', 'code', 'data', 'db'].includes(s));
  const localHelper = `${LOCAL_TMP}/${helperName}`;
  try {
    if (needsHelper) {
      writeFileSync(localHelper, HELPER);
      await client.uploadFrom(localHelper, `${BASE}/${helperName}`);
    }
    for (const s of steps) {
      if (!STEPS[s]) throw new Error(`알 수 없는 단계: ${s}`);
      console.log(`\n[${target}] ${s}`);
      await STEPS[s]();
    }
  } finally {
    if (needsHelper) {
      await client.remove(`${BASE}/${helperName}`).then(() => console.log('\n(일회용 도우미 삭제 완료)'))
        .catch((e) => console.error(`⚠ 도우미 삭제 실패 — 수동 삭제 필요: ${BASE}/${helperName}`, e.message));
      rmSync(localHelper, { force: true });
    }
    client.close();
  }
}

main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
