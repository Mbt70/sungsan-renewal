import process from 'node:process';

// 라이브 콘텐츠 심층 검증: 홈 이미지 로드 + 게시글 상세 렌더 확인.
const base = (process.argv[2] || 'https://iesungsan.or.kr').replace(/\/$/, '');

async function get(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'sungsan-livecheck/1.0' } });
    const body = await res.text().catch(() => '');
    return { status: res.status, body, ct: res.headers.get('content-type') || '' };
  } catch (e) { return { status: 'ERR', error: e.message, body: '' }; } finally { clearTimeout(t); }
}
async function head(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { method: 'GET', redirect: 'follow', signal: ctrl.signal, headers: { 'User-Agent': 'sungsan-livecheck/1.0', Range: 'bytes=0-0' } });
    return { status: res.status, ct: res.headers.get('content-type') || '', len: res.headers.get('content-length') || '?' };
  } catch (e) { return { status: 'ERR', error: e.message }; } finally { clearTimeout(t); }
}

console.log(`=== 라이브 콘텐츠 검증: ${base} ===\n`);

// 1. 홈 이미지 추출 + 로드 테스트
const home = await get(base + '/');
console.log(`[홈] status=${home.status} bytes=${home.body.length}`);
const imgs = [...home.body.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map(m => m[1])
  .filter(u => !u.startsWith('data:'))
  .map(u => u.startsWith('http') ? u : (u.startsWith('/') ? base + u : base + '/' + u));
const uniqImgs = [...new Set(imgs)].slice(0, 12);
console.log(`[홈 이미지] ${uniqImgs.length}개 테스트:`);
let imgOk = 0, imgBad = 0;
for (const u of uniqImgs) {
  const r = await head(u);
  const ok = r.status === 200 || r.status === 206;
  if (ok) imgOk++; else imgBad++;
  console.log(`  ${ok ? '✔' : '✖'} [${r.status}] ${r.ct} ${u.replace(base, '')}`);
}
console.log(`  → 이미지 OK ${imgOk} / 실패 ${imgBad}`);

// 2. 공지 게시글 상세 (news wr_id 몇 개)
console.log(`\n[공지 게시글 상세]`);
for (const id of [1, 2, 5]) {
  const r = await get(`${base}/bbs/board.php?bo_table=news&wr_id=${id}`);
  const hasErr = /Fatal error|mysqli_|doesn't exist|Parse error/.test(r.body);
  const hasContent = r.body.includes('성산회') && (r.body.includes('ss-') || r.body.includes('sungsan'));
  const blocked = /로그인|권한이 없|접근할 수 없/.test(r.body);
  console.log(`  news#${id}: status=${r.status} ${hasContent ? '렌더✓' : '렌더?'} ${hasErr ? '🔴에러' : ''} ${blocked ? '(로그인/권한 안내 포함)' : ''} ${r.body.length}b`);
}

// 3. 자유게시판 목록 (비회원은 제목만)
console.log(`\n[자유게시판 목록(비회원)]`);
const free = await get(`${base}/bbs/board.php?bo_table=free`);
console.log(`  status=${free.status} ${free.body.includes('성산회') ? '렌더✓' : '렌더?'} ${/Fatal error|mysqli_/.test(free.body) ? '🔴에러' : '에러없음'} ${free.body.length}b`);
