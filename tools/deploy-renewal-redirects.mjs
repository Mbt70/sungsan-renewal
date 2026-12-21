import { Client } from 'ssh2';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 레거시 /renewal/bbs/board.php?bo_table=X&wr_id=Y → 새 /bbs/board.php?bo_table=news|free&wr_id=Z 301 리다이렉트.
// 매핑 5,955건이라 .htaccess 직접 삽입은 매 요청 파싱부담 → PHP 핸들러 + 맵배열(opcache) 방식.
//   - data/renewal-redirect-map.php : array('schedule:1'=>'news:1', ...)
//   - renewal-redirect.php          : $_GET 읽어 맵 조회 후 301
//   - .htaccess 한 줄: ^renewal/bbs/board.php$ → renewal-redirect.php

const CSV = 'migration-data/output/redirects.csv';
const HOME = '/home/hosting_users/iesungsan';
const WWW = `${HOME}/www`;
const DIR = 'sql_migrate';
const apply = process.argv[2] === 'apply';

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  lines.shift(); // header
  const map = {};
  for (const line of lines) {
    // legacyPath(quoted), targetPath(quoted), legacyBoard, legacyPostId, targetBoard, targetPostId
    const cols = line.split(',');
    if (cols.length < 6) continue;
    const legacyBoard = cols[cols.length - 4];
    const legacyPostId = cols[cols.length - 3];
    const targetBoard = cols[cols.length - 2];
    const targetPostId = cols[cols.length - 1];
    if (!/^[a-z0-9_]+$/i.test(legacyBoard) || !/^\d+$/.test(legacyPostId)) continue;
    if (!/^(news|free)$/.test(targetBoard) || !/^\d+$/.test(targetPostId)) continue;
    map[`${legacyBoard}:${legacyPostId}`] = `${targetBoard}:${targetPostId}`;
  }
  return map;
}

const HANDLER_PHP = `<?php
// 레거시 게시판 URL → 새 URL 301 리다이렉트 핸들러 (성산회 이관)
$mapfile = __DIR__ . '/data/renewal-redirect-map.php';
$bo = isset($_GET['bo_table']) ? preg_replace('/[^A-Za-z0-9_]/', '', $_GET['bo_table']) : '';
$wr = isset($_GET['wr_id']) ? preg_replace('/[^0-9]/', '', $_GET['wr_id']) : '';
if ($bo !== '' && $wr !== '' && is_file($mapfile)) {
    $map = require $mapfile;
    $key = $bo . ':' . $wr;
    if (isset($map[$key])) {
        list($tb, $tid) = explode(':', $map[$key]);
        header('Location: /bbs/board.php?bo_table=' . rawurlencode($tb) . '&wr_id=' . rawurlencode($tid), true, 301);
        exit;
    }
}
// 매핑이 없으면 홈으로 (404 대신 부드럽게)
header('Location: /', true, 301);
exit;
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
function sftpPut(s, l, r) { return new Promise((resolve, reject) => s.fastPut(l, r, (e) => (e ? reject(e) : resolve()))); }

async function main() {
  const csv = await fs.readFile(CSV, 'utf8');
  const map = parseCsv(csv);
  const keys = Object.keys(map);
  console.log(`매핑 ${keys.length}건 파싱 (예: ${keys.slice(0, 3).map(k => `${k}→${map[k]}`).join(', ')})`);

  // 로컬 PHP 맵 생성
  const php = '<?php return array(\n' +
    keys.map(k => `'${k}'=>'${map[k]}',`).join('\n') +
    '\n);\n';
  await fs.mkdir('migration-data/output', { recursive: true });
  await fs.writeFile('migration-data/output/renewal-redirect-map.php', php, 'utf8');
  await fs.writeFile('migration-data/output/renewal-redirect.php', HANDLER_PHP, 'utf8');
  console.log(`맵 PHP 생성 (${(php.length / 1024).toFixed(0)}KB)`);

  if (!apply) { console.log('\n(check 모드 — 배포하려면 apply 인자 추가)'); return; }

  const conn = await sshConnect();
  try {
    const s = await sftp(conn);
    await sftpPut(s, 'migration-data/output/renewal-redirect-map.php', `${WWW}/data/renewal-redirect-map.php`);
    await sftpPut(s, 'migration-data/output/renewal-redirect.php', `${WWW}/renewal-redirect.php`);
    console.log('업로드 완료: renewal-redirect.php + data/renewal-redirect-map.php');

    // .htaccess 패치 (idempotent): https RewriteRule 다음 줄에 renewal 규칙 삽입
    const patch = await exec(conn, `
      HT="${WWW}/.htaccess"
      if grep -q 'renewal-redirect.php' "$HT"; then
        echo '.htaccess 규칙 이미 존재'
      else
        cp "$HT" "$HT.bak.$(date +%Y%m%d%H%M)"
        sed -i '/RewriteRule \\^ https:/a\\    RewriteRule ^renewal/bbs/board\\\\.php$ /renewal-redirect.php [QSA,L]' "$HT"
        echo '.htaccess 규칙 추가 (백업 .bak 생성)'
      fi
      echo '--- 현재 mod_rewrite 블록 ---'
      sed -n '/<IfModule mod_rewrite/,/<\\/IfModule>/p' "$HT"
    `);
    console.log(patch.out.trim());

    // 안전장치: 패치 후 홈페이지가 살아있는지 확인. 깨졌으면(500 등) 즉시 백업 복원.
    const health = await exec(conn, `curl -skS -o /dev/null -w '%{http_code}' https://iesungsan.or.kr/index.php`);
    const code = (health.out || '').trim();
    console.log(`\n[홈페이지 상태] ${code}`);
    if (!/^(200|30\d)$/.test(code)) {
      const restore = await exec(conn, `HT="${WWW}/.htaccess"; LAST=$(ls -t "$HT".bak.* 2>/dev/null | head -1); if [ -n "$LAST" ]; then cp "$LAST" "$HT" && echo "복원: $LAST → .htaccess"; fi; curl -skS -o /dev/null -w '복원후 홈=%{http_code}\\n' https://iesungsan.or.kr/index.php`);
      console.log('🔴 홈페이지 비정상 → 백업 복원함\n' + restore.out.trim());
      return;
    }

    // 실제 서버 인증서(노턴 무관) + 리다이렉트 동작 샘플 테스트
    const firstKey = keys[0]; // 예: schedule:1
    const [fb, fw] = firstKey.split(':');
    const test = await exec(conn, `
      echo '[실제 서버 인증서]'
      echo | openssl s_client -servername iesungsan.or.kr -connect 127.0.0.1:443 2>/dev/null | openssl x509 -noout -issuer -dates 2>/dev/null || echo '  조회 실패'
      echo
      echo '[리다이렉트 테스트]'
      curl -skS -o /dev/null -w '  /renewal(${fb}:${fw}) → code=%{http_code} loc=%{redirect_url}\\n' "https://iesungsan.or.kr/renewal/bbs/board.php?bo_table=${fb}&wr_id=${fw}"
      curl -skS -o /dev/null -w '  미존재키 → code=%{http_code} loc=%{redirect_url}\\n' "https://iesungsan.or.kr/renewal/bbs/board.php?bo_table=zzz&wr_id=999999"
    `);
    console.log(test.out.trim());
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
