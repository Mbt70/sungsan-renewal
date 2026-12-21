import { readFile, writeFile, mkdir, readdir, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

// 옛 홈페이지(2002~2000년대 정적 페이지) 보존 아카이브를 만든다 → /old 로 서비스.
//
// 왜 '아카이브'인가: 옛 사이트는 그누보드4 + PHP 단축태그(`<?`) + EUC-KR 로 만들어져 현재 PHP 8.2에서
// 그대로는 동작하지 않는다(게시판·회원·역사자료 목록은 옛 DB가 있어야 하고 그 DB는 새 사이트로 이관됨).
// 그래서 정적으로 되살릴 수 있는 소개·헌장·회가·조직도·사이트맵을 UTF-8 정적 HTML로 변환해 보존한다.
//
// 안전: 원본 백업에는 회원 개인정보·DB덤프가 없다(소개/연혁 정적 페이지와 이미지뿐). 회원정보가 담긴
// migration-data/members.jsonl 등은 이 아카이브에 절대 포함하지 않는다.

const SRC = 'output/backup-inspect/20260609_iesungsan_Data_Backup/iesungsan/www';
const OUT = 'src/old';
const LIVE = 'https://iesungsan.or.kr/';

// 살릴 페이지: [원본, 출력명, 제목]. 내용이 남아있는 것만 고른다.
const PAGES = [
  ['www2/intro.php', 'charter.html', '성산헌장 전문'],
  ['intro1.php', 'song.html', '성산회가'],
  ['intro4.php', 'organization.html', '조직도'],
  ['intro2.php', 'honorary-message.html', '명예회장 인사말'],
  ['intro3.htm', 'chairman-message.html', '회장 인사말'],
  ['contact.htm', 'sitemap.html', '옛 사이트 메뉴 구성'],
  ['www2/history.php', 'history-2002.html', '역사자료 (2002년 화면)'],
  ['history1.htm', 'history-bulletin.html', '회보·월보 (목록 화면)'],
  ['history2.htm', 'history-photo.html', '사진자료 (목록 화면)'],
  ['history3.htm', 'history-video.html', '동영상자료 (목록 화면)'],
  ['www2/intro2.php', 'song-2002.html', '성산회가 (2002년 화면)'],
  ['www2/intro5.php', 'organization-2002.html', '조직도 (2002년 화면)'],
];

// 이미지 등 정적 자산은 경로 유지해서 그대로 복사한다.
const ASSET_DIRS = ['image', 'img', 'www2/img', 'renewal/img', 'renewal/image', 'testVer/images'];
// 백업에서 빠진 디자인 이미지를 Wayback 에서 복구해 둔 폴더(tools/fetch-old-assets.mjs).
// 원본 자산보다 뒤에 색인해 원본이 있으면 원본을 쓰고, 없을 때만 복구본을 쓴다.
const RECOVERED_SRC = 'src/old-assets';
const RECOVERED_DIR = 'recovered';

const decoder = new TextDecoder('euc-kr');

function stripBrokenPhp(html) {
  // 옛 PHP 단축태그는 PHP 8에서 실행되지 않아 화면에 새거나 깨진다. 아카이브는 정적이므로 전부 제거.
  // (로그인 폼·회원인증 include 는 옛 DB가 없어 의미도 없다)
  return html
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<\?[\s\S]*$/g, ''); // 닫히지 않은 잔재
}

// 잃어버린 페이지 중 내용이 이미지로 남아있는 것은 그 이미지로 바로 연결한다.
// (예: 성산회가 '악보보기' 팝업 intro1-1.htm 은 없지만 악보 이미지가 남아있다)
const LOST_PAGE_TO_ASSET = new Map([
  ['intro1-1', 'image/song.gif'],
]);

// 링크 대상 해석: 옛 메뉴는 같은 페이지를 .htm/.php 로 섞어 부르고, www2/ 판과 루트 판에 같은 파일명이
// 다른 내용으로 존재한다(www2/intro2=회가, 루트 intro2=인사말). 그래서 확장자를 뗀 이름으로 찾고,
// 페이지의 원래 폴더(origin) 쪽 매핑을 먼저 적용한다.
function buildLinkMaps() {
  const rootMap = new Map();
  const www2Map = new Map();
  for (const [src, out] of PAGES) {
    const key = path.basename(src).replace(/\.[^.]+$/, '').toLowerCase();
    (src.startsWith('www2/') ? www2Map : rootMap).set(key, out);
  }
  // 옛 메뉴가 쓰는 별칭
  rootMap.set('sitemap', 'sitemap.html');
  www2Map.set('sitemap', 'sitemap.html');
  rootMap.set('index', 'index.html');
  www2Map.set('index', 'index.html');
  return { rootMap, www2Map };
}

function resolveTarget(url, primary, secondary, assetIndex) {
  const clean = url.split('?')[0].split('#')[0];
  const base = path.basename(clean).toLowerCase();
  const stem = base.replace(/\.[^.]+$/, '');
  // 이미지·문서 등 자산 링크는 그대로 살린다
  if (/\.(gif|jpe?g|png|pdf|zip|hwp|doc|xls)$/i.test(base)) {
    const asset = assetIndex.get(base);
    if (asset) return asset;
  }
  if (LOST_PAGE_TO_ASSET.has(stem)) {
    const asset = LOST_PAGE_TO_ASSET.get(stem);
    if (assetIndex.has(path.basename(asset).toLowerCase())) return assetIndex.get(path.basename(asset).toLowerCase());
  }
  return primary.get(stem) || secondary.get(stem) || null;
}

function normalizeLinks(html, available, isWww2, assetIndex) {
  const { rootMap, www2Map } = buildLinkMaps();
  const primary = isWww2 ? www2Map : rootMap;
  const secondary = isWww2 ? rootMap : www2Map;

  // 옛 드림위버 팝업(MM_openBrWindow) 도 살릴 수 있으면 살리고, 없으면 제거한다.
  html = html.replace(/\sONCLICK\s*=\s*(["'])MM_openBrWindow\(\s*'([^']+)'[^)]*\)\1/gi, (m, q, target) => {
    const resolved = resolveTarget(target, primary, secondary, assetIndex);
    return resolved ? ` onclick="window.open('${resolved}','_blank');return false;"` : '';
  });

  return html.replace(/(href\s*=\s*)(["']?)([^"'>\s]+)\2/gi, (m, pre, q, url) => {
    if (/^(https?:|mailto:|javascript:)/i.test(url)) return m;
    if (url === '#') return m;
    const target = resolveTarget(url, primary, secondary, assetIndex);
    if (target && (available.has(target) || /\.(gif|jpe?g|png|pdf)$/i.test(target) || target === 'index.html')) {
      return `${pre}"${target}"`;
    }
    // 백업에 없는 옛 페이지(게시판·회원 등) → 안내용으로 죽은 링크 처리
    return `${pre}"#" data-old-missing="${url.replace(/"/g, '')}" title="이 페이지는 보존되지 않았습니다"`;
  });
}

// 옛 페이지는 서로 다른 폴더(www2/, 루트)에 있던 것을 한 곳으로 모았기 때문에 이미지 상대경로가 어긋난다.
// 같은 파일명을 아카이브 안에서 찾아 경로를 고치고, 백업에 아예 없는 장식 이미지는 깨진 아이콘이
// 보이지 않게 태그를 제거한다(아카이브 가독성).
function fixAssets(html, assetIndex) {
  html = html.replace(/<img\b[^>]*>/gi, (tag) => {
    const m = tag.match(/src\s*=\s*["']?([^"'>\s]+)["']?/i);
    if (!m) return tag;
    const url = m[1];
    if (/^(https?:|data:)/i.test(url)) return tag;
    const base = path.basename(url.split('?')[0]).toLowerCase();
    const found = assetIndex.get(base);
    if (found) return tag.replace(m[0], `src="${found}"`);
    return ''; // 복구 불가능한 옛 장식/메뉴 이미지 → 제거
  });
  // 표 배경 등에 쓰인 background="..." 도 같은 규칙으로 정리
  html = html.replace(/\sbackground\s*=\s*["']?([^"'>\s]+)["']?/gi, (m, url) => {
    const base = path.basename(url.split('?')[0]).toLowerCase();
    const found = assetIndex.get(base);
    return found ? ` background="${found}"` : '';
  });
  return html;
}

// 옛 로그인 폼은 처리 스크립트(pass_check.php)와 옛 DB가 없어 동작하지 않고 빈 입력칸만 남아
// 오해를 주므로 제거한다. 다만 '바로가기' 같은 메뉴 폼은 내용(옛 메뉴 구성)이 자료이므로
// 지우지 않고 동작만 막는다.
function removeDeadForms(html) {
  return html.replace(/<FORM\b[^>]*>[\s\S]*?<\/FORM>/gi, (block) => {
    const isLogin = /type\s*=\s*["']?password/i.test(block) || /pass_check\.php/i.test(block);
    if (isLogin) return '';
    return block
      .replace(/<FORM\b([^>]*)>/i, (m, attrs) => `<form${attrs.replace(/\saction\s*=\s*(["'])[^"']*\1/i, '').replace(/\saction\s*=\s*[^\s>]+/i, '')} onsubmit="return false;">`)
      .replace(/\sonchange\s*=\s*(["'])[^"']*\1/gi, '');
  });
}

function fixMeta(html) {
  // charset 을 utf-8 로 바꾸고, 검색엔진이 옛 페이지를 새 사이트 대신 노출하지 않도록 noindex 를 넣는다.
  let out = html.replace(/<meta[^>]*charset\s*=\s*["']?euc-kr["']?[^>]*>/gi, '<meta http-equiv="Content-Type" content="text/html; charset=utf-8">');
  if (!/charset\s*=\s*["']?utf-8/i.test(out)) {
    out = out.replace(/<head([^>]*)>/i, `<head$1>\n<meta http-equiv="Content-Type" content="text/html; charset=utf-8">`);
  }
  out = out.replace(/<head([^>]*)>/i, `<head$1>\n<meta name="robots" content="noindex, nofollow">`);
  return out;
}

function banner(title) {
  return `
<div style="position:sticky;top:0;z-index:9999;background:#1f2b45;color:#fff;font:14px/1.5 'Malgun Gothic',AppleGothic,sans-serif;padding:10px 14px;text-align:center">
  <strong style="color:#f0d9a8">옛 홈페이지 보존 자료</strong>
  <span style="opacity:.85"> · ${title} · 지금은 사용하지 않는 화면입니다</span>
  <a href="index.html" style="color:#fff;margin-left:10px;text-decoration:underline">아카이브 목록</a>
  <a href="${LIVE}" style="color:#f0d9a8;margin-left:8px;text-decoration:underline">현재 성산회 홈페이지로</a>
</div>`;
}

function injectBanner(html, title) {
  const b = banner(title);
  if (/<body[^>]*>/i.test(html)) return html.replace(/<body([^>]*)>/i, (m) => m + b);
  return b + html;
}

async function exists(p) {
  try { await stat(p); return true; } catch { return false; }
}

async function copyDir(from, to) {
  if (!(await exists(from))) return 0;
  await mkdir(to, { recursive: true });
  let n = 0;
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const f = path.join(from, entry.name);
    const t = path.join(to, entry.name);
    if (entry.isDirectory()) n += await copyDir(f, t);
    else { await writeFile(t, await readFile(f)); n++; }
  }
  return n;
}

async function main() {
  if (!(await exists(SRC))) {
    console.error(`원본 백업을 찾을 수 없습니다: ${SRC}`);
    process.exit(1);
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  // 자산을 먼저 복사하고 파일명 → 실제경로 색인을 만든다(페이지 변환 때 이미지 경로 교정에 사용).
  let assets = 0;
  for (const dir of ASSET_DIRS) {
    assets += await copyDir(path.join(SRC, dir), path.join(OUT, dir));
  }
  // 복구 이미지도 아카이브 안으로 복사(원본 다음 순위로 색인)
  let recovered = 0;
  if (await exists(RECOVERED_SRC)) {
    recovered = await copyDir(RECOVERED_SRC, path.join(OUT, RECOVERED_DIR));
  }

  const assetIndex = new Map();
  for (const dir of [...ASSET_DIRS, RECOVERED_DIR]) {
    const abs = path.join(OUT, dir);
    if (!(await exists(abs))) continue;
    for (const name of await readdir(abs)) {
      const rel = `${dir}/${name}`;
      const key = name.toLowerCase();
      // 먼저 등록된 경로를 유지(ASSET_DIRS 순서가 우선순위: image, img, www2/img ... 마지막이 recovered)
      if (!assetIndex.has(key) && await exists(path.join(OUT, rel))) assetIndex.set(key, rel);
    }
  }

  const available = new Set(PAGES.map(([, out]) => out));
  const built = [];

  for (const [src, out, title] of PAGES) {
    const full = path.join(SRC, src);
    if (!(await exists(full))) { console.log(`  건너뜀(없음): ${src}`); continue; }
    let html = decoder.decode(await readFile(full));
    html = stripBrokenPhp(html);
    html = removeDeadForms(html);
    html = fixMeta(html);
    html = fixAssets(html, assetIndex);
    html = normalizeLinks(html, available, src.startsWith('www2/'), assetIndex);
    html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${title} · 성산회 옛 홈페이지 보존</title>`);
    if (!/<title>/i.test(html)) html = html.replace(/<head([^>]*)>/i, `<head$1>\n<title>${title} · 성산회 옛 홈페이지 보존</title>`);
    html = injectBanner(html, title);
    await writeFile(path.join(OUT, out), html, 'utf8');
    built.push([out, title]);
    console.log(`  변환: ${src} → ${out}`);
  }

  // 아카이브 표지
  const items = built.map(([out, title]) => `      <li><a href="${out}">${title}</a></li>`).join('\n');
  const index = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>성산회 옛 홈페이지 보존 자료</title>
<style>
  body { margin:0; background:#f4f5f7; color:#202633; font:16px/1.7 'Malgun Gothic',AppleGothic,sans-serif; }
  .wrap { max-width:760px; margin:0 auto; padding:40px 20px 60px; }
  h1 { font-size:1.7rem; margin:0 0 6px; }
  .lead { color:#667085; margin:0 0 28px; }
  .card { background:#fff; border:1px solid #e3e6ec; border-radius:10px; padding:22px 24px; margin-bottom:18px; }
  ul { margin:0; padding-left:20px; }
  li { margin:8px 0; }
  a { color:#1f4e9c; }
  .note { background:#fbf7ee; border:1px solid #e5dfd4; border-radius:10px; padding:16px 20px; color:#4b4335; font-size:0.94rem; }
  .back { display:inline-block; margin-top:22px; background:#1f2b45; color:#fff; text-decoration:none; padding:11px 18px; border-radius:8px; }
</style>
</head>
<body>
  <div class="wrap">
    <h1>성산회 옛 홈페이지 보존 자료</h1>
    <p class="lead">2002년~2000년대 성산회 홈페이지 화면을 그대로 보존한 자료입니다.</p>

    <div class="card">
      <ul>
${items}
      </ul>
    </div>

    <div class="note">
      <p style="margin:0 0 8px"><strong>안내</strong></p>
      <p style="margin:0 0 6px">· 옛 화면을 보존한 <strong>읽기 전용 자료</strong>입니다. 로그인·글쓰기·검색은 동작하지 않습니다.</p>
      <p style="margin:0 0 6px">· 게시판 글과 사진은 <strong>현재 홈페이지로 모두 옮겨졌습니다</strong>. 목록 화면은 겉모습만 남아 비어 있습니다.</p>
      <p style="margin:0">· 회원 개인정보는 이 자료에 <strong>포함되어 있지 않습니다</strong>.</p>
    </div>

    <a class="back" href="${LIVE}">현재 성산회 홈페이지로 이동</a>
  </div>
</body>
</html>
`;
  await writeFile(path.join(OUT, 'index.html'), index, 'utf8');

  console.log(`\n완료: 페이지 ${built.length}개 + 원본자산 ${assets}개 + 복구자산 ${recovered}개 → ${OUT}`);
}

main().catch((e) => { console.error('실패:', e.message); process.exit(1); });
