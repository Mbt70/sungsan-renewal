import process from 'node:process';
import { readFileSync } from 'node:fs';

// 옛 홈페이지(/old) 점검 크롤러: 같은 폴더 아래 링크를 따라가며
// HTTP 오류, PHP 치명 오류, 옛 그누보드 SQL 오류 화면, 깨진 이미지를 찾는다. 읽기(GET)만 한다.
//
// 사용법: node tools/old-site/crawl.mjs <시작URL> [최대페이지=400]
//         node tools/old-site/crawl.mjs --urls <목록파일>   (목록의 페이지만 확인, 링크는 따라가지 않음)
//   공용 비밀번호가 걸린 서버에서는 OLD_SITE_AUTH="아이디:비밀번호" 환경변수를 쓴다(출력하지 않음).

const listMode = process.argv[2] === '--urls';
const listed = listMode ? readFileSync(process.argv[3], 'utf8').split('\n').map((s) => s.trim()).filter(Boolean) : [];
const start = new URL(listMode ? listed[0] : (process.argv[2] || 'http://localhost:8090/old/'));
const limit = listMode ? listed.length : parseInt(process.argv[3] || '400', 10);
const prefix = start.pathname.replace(/[^/]*$/, '');
const auth = process.env.OLD_SITE_AUTH ? { Authorization: `Basic ${Buffer.from(process.env.OLD_SITE_AUTH).toString('base64')}` } : {};
const decoder = new TextDecoder('euc-kr');

// 쓰기·로그인 계열은 따라가지 않는다(어차피 차단되지만 점검 대상이 아님)
const SKIP = /(write|delete|login|logout|register|password|member_|memo|scrap|good\.php|formmail|poll_|zip|profile|\/adm\/|javascript:|mailto:)/i;
const BAD = [/Fatal error/i, /Uncaught/i, /error file :/i, /DB 접속 오류/, /Parse error/i, /DB 설정 파일이 존재하지/];

const seen = new Set();
const queue = listMode ? [...listed] : [start.href];
const assets = new Map();
const problems = [];
let pages = 0;

function norm(href, base) {
  try {
    const u = new URL(href.replace(/&amp;/g, '&'), base);
    u.hash = '';
    return u;
  } catch { return null; }
}

while (queue.length && pages < limit) {
  const url = queue.shift();
  if (seen.has(url)) continue;
  seen.add(url);
  let res;
  const t0 = Date.now();
  try { res = await fetch(url, { headers: auth, redirect: 'manual', signal: AbortSignal.timeout(30000) }); } catch (e) { problems.push(`ERR ${url} ${e.message}`); continue; }
  pages++;
  if (Date.now() - t0 > 8000) problems.push(`느림 ${((Date.now() - t0) / 1000).toFixed(1)}s ${url}`);
  if (res.status >= 300 && res.status < 400) {
    const loc = res.headers.get('location');
    const next = loc && norm(loc, url);
    if (next && next.pathname.startsWith(prefix)) queue.push(next.href);
    continue;
  }
  let buf;
  try { buf = Buffer.from(await res.arrayBuffer()); } catch (e) { problems.push(`본문 깨짐 ${url} ${e.cause ? e.cause.message : e.message}`); continue; }
  const type = res.headers.get('content-type') || '';
  if (res.status !== 200) { problems.push(`${res.status} ${url}`); continue; }
  if (!/html/i.test(type)) continue;
  const html = decoder.decode(buf);
  for (const re of BAD) if (re.test(html)) { problems.push(`PHP/SQL 오류 ${url} :: ${html.match(re)[0]}`); break; }
  const alert = html.match(/alert\(['"]([^'"]{0,80})/);
  if (alert && html.length < 2000) problems.push(`경고창만 뜨는 페이지 ${url} :: ${alert[1]}`);

  for (const m of html.matchAll(/(?:href|src|background)\s*=\s*["']?([^"'\s>]+)/gi)) {
    const u = norm(m[1], url);
    if (!u || !/^https?:$/.test(u.protocol) || u.host !== start.host || !u.pathname.startsWith(prefix)) continue;
    if (SKIP.test(u.href)) continue;
    if (/\.(gif|jpe?g|png|swf|css|js|bmp|ico)$/i.test(u.pathname)) { if (!assets.has(u.href)) assets.set(u.href, url); continue; }
    if (!listMode && /\.(php|html?)$|\/$/i.test(u.pathname) && !seen.has(u.href)) queue.push(u.href);
  }
}

let brokenAssets = 0;
for (const [a, from] of assets) {
  const r = await fetch(a, { method: 'HEAD', headers: auth, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!r || r.status !== 200) { brokenAssets++; if (brokenAssets <= 40) problems.push(`깨진 자산 ${r ? r.status : 'ERR'} ${a} (from ${from})`); }
}

console.log(`페이지 ${pages}개, 자산 ${assets.size}개 확인, 깨진 자산 ${brokenAssets}개, 남은 대기열 ${queue.length}`);
for (const p of problems) console.log(p);
