import { writeFile, mkdir, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

// 옛 홈페이지 디자인 이미지 복구.
// 백업에는 페이지 HTML만 남고 디자인 이미지(상단·좌측 메뉴, 제목, 로그인 패널 등 94개)가 빠져 있어
// 화면이 옛 모습과 다르게 보인다. 이 스크립트는 Internet Archive(Wayback Machine)에 남아있는
// 2005년 전후 스냅샷에서 그 이미지들을 원본 바이트로 내려받아 src/old-assets/ 에 보존한다.
// (빌드가 이 폴더를 아카이브로 복사하고 파일명으로 경로를 이어붙인다)

const OUT = 'src/old-assets';
const SRC = 'output/backup-inspect/20260609_iesungsan_Data_Backup/iesungsan/www';
const CDX = 'http://web.archive.org/cdx/search/cdx?url=iesungsan.or.kr&matchType=domain&fl=timestamp,original&collapse=urlkey&filter=mimetype:image/.*&limit=5000';

const decoder = new TextDecoder('euc-kr');
const PAGES = ['intro.htm', 'intro1.php', 'intro2.php', 'intro3.htm', 'intro4.php', 'contact.htm',
  'history1.htm', 'history2.htm', 'history3.htm', 'www2/intro.php', 'www2/intro2.php',
  'www2/intro5.php', 'www2/history.php'];

async function walkNames(dir) {
  const names = new Set();
  async function rec(d) {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) await rec(p);
      else if (/\.(gif|jpe?g|png)$/i.test(e.name)) names.add(e.name.toLowerCase());
    }
  }
  await rec(dir);
  return names;
}

async function neededImages(have) {
  const need = new Set();
  for (const f of PAGES) {
    let buf;
    try { buf = await readFile(path.join(SRC, f)); } catch { continue; }
    const html = decoder.decode(buf);
    for (const m of html.matchAll(/(?:src|background)\s*=\s*["']?([^"'>\s]+\.(?:gif|jpe?g|png))/gi)) {
      const base = path.basename(m[1].split('?')[0]).toLowerCase();
      if (!have.has(base)) need.add(base);
    }
  }
  return need;
}

async function main() {
  const have = await walkNames(SRC);
  const need = await neededImages(have);
  console.log(`백업에 없는 디자인 이미지: ${need.size}개`);

  console.log('Wayback 목록 조회...');
  const res = await fetch(CDX);
  if (!res.ok) { console.error('CDX 조회 실패:', res.status); process.exit(1); }
  const lines = (await res.text()).split('\n').filter(Boolean);

  // 파일명 → 가장 이른 스냅샷(원본에 가까움)
  const byName = new Map();
  for (const line of lines) {
    const [ts, original] = line.split(' ');
    if (!ts || !original) continue;
    const base = path.basename(original.split('?')[0]).toLowerCase();
    if (!byName.has(base)) byName.set(base, { ts, original });
  }

  const targets = [...need].filter((n) => byName.has(n));
  console.log(`복구 가능: ${targets.length}개 / 불가: ${need.size - targets.length}개\n`);

  await mkdir(OUT, { recursive: true });
  let ok = 0, fail = 0;
  for (const name of targets) {
    const { ts, original } = byName.get(name);
    // id_ 를 붙이면 Wayback 툴바 없이 원본 바이트를 그대로 준다.
    const url = `http://web.archive.org/web/${ts}id_/${original}`;
    try {
      const r = await fetch(url, { redirect: 'follow' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 40) throw new Error('too small');
      await writeFile(path.join(OUT, name), buf);
      console.log(`  받음 ${name} (${buf.length}B)`);
      ok++;
    } catch (e) {
      console.log(`  실패 ${name}: ${e.message}`);
      fail++;
    }
  }
  console.log(`\n완료: 성공 ${ok}, 실패 ${fail} → ${OUT}`);
}

main().catch((e) => { console.error('오류:', e.message); process.exit(1); });
