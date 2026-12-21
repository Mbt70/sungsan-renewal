import process from 'node:process';

// 공개 URL 스모크 체크. 사용: node tools/cutover-smoke.mjs <baseUrl>
// 예: node tools/cutover-smoke.mjs https://iesungsan.or.kr
//     node tools/cutover-smoke.mjs https://iesungsan.or.kr/staging
// 상태코드 + 핵심 마커 + PHP 에러/기본페이지 감지.

const base = (process.argv[2] || 'https://iesungsan.or.kr').replace(/\/$/, '');

const PATHS = [
  { path: '/index.php', name: '홈(index.php)' },
  { path: '/', name: '루트(/)' },
  { path: '/bbs/board.php?bo_table=news', name: '공지(news)' },
  { path: '/bbs/board.php?bo_table=free', name: '자유게시판(free)' },
  { path: '/bbs/login.php', name: '로그인' },
  { path: '/bbs/register.php', name: '회원가입' },
];

const ERROR_MARKERS = [
  'Fatal error', 'Parse error', 'syntax error',
  'mysqli_', 'mysql_', 'Uncaught', 'Stack trace',
  "doesn't exist", 'Table ', 'Access denied for user',
];
const DEFAULT_PAGE = ['호스팅 기본', 'cafe24', 'Cafe24', '준비중', 'hosting_index'];

async function check(p) {
  const url = base + p.path;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 20000);
    const res = await fetch(url, {
      redirect: 'manual',
      signal: ctrl.signal,
      headers: { 'User-Agent': 'sungsan-cutover-smoke/1.0' },
    });
    clearTimeout(t);
    const body = await res.text().catch(() => '');
    const lower = body;
    const errs = ERROR_MARKERS.filter(m => lower.includes(m));
    const isDefault = DEFAULT_PAGE.some(m => lower.includes(m));
    const hasSungsan = body.includes('성산회');
    const hasTheme = body.includes('theme/sungsan') || body.includes('ss-') || body.includes('sungsan.css');
    return {
      name: p.name, url, status: res.status,
      loc: res.headers.get('location') || '',
      bytes: body.length,
      sungsan: hasSungsan, theme: hasTheme,
      default: isDefault,
      errors: errs,
    };
  } catch (e) {
    return { name: p.name, url, status: 'ERR', error: e.message };
  }
}

const results = [];
for (const p of PATHS) {
  results.push(await check(p));
}

console.log(`\n=== 스모크: ${base} ===`);
for (const r of results) {
  if (r.status === 'ERR') { console.log(`✖ ${r.name}: ${r.error}`); continue; }
  const flags = [];
  if (r.sungsan) flags.push('성산회✓');
  if (r.theme) flags.push('테마✓');
  if (r.default) flags.push('⚠기본페이지');
  if (r.errors.length) flags.push('🔴에러:' + r.errors.join(','));
  if (r.loc) flags.push('→' + r.loc);
  console.log(`${r.status === 200 || (r.status >= 300 && r.status < 400) ? '✔' : '✖'} ${r.name} [${r.status}] ${r.bytes}b ${flags.join(' ')}`);
}
