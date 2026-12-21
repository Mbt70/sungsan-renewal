import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 옛 홈페이지 보존 아카이브(src/old)를 /old 경로로 업로드한다.
// 운영: https://iesungsan.or.kr/old/   스테이징: https://iesungsan.or.kr/staging/old/
// 정적 파일(html/이미지)만 올리므로 현재 사이트 동작에 영향을 주지 않는다.

const REMOTE_BASE = process.argv[2] === 'staging' ? '/www/staging' : '/www';
const REMOTE_DIR = `${REMOTE_BASE}/old`;
const LOCAL_DIR = 'src/old';

// 안전장치: 개인정보가 들어갈 수 있는 파일 형식은 업로드하지 않는다.
const BLOCKED = /\.(sql|sql\.gz|gz|zip|jsonl|csv|env|log|bak)$/i;
const ALLOWED = /\.(html?|gif|jpe?g|png|css|ico)$/i;

async function collect(dir, base = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const local = path.join(dir, entry.name);
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push(...await collect(local, rel));
    } else {
      if (BLOCKED.test(entry.name) || !ALLOWED.test(entry.name)) {
        console.log(`  건너뜀(허용 형식 아님): ${rel}`);
        continue;
      }
      out.push([local, rel]);
    }
  }
  return out;
}

async function main() {
  try {
    await stat(LOCAL_DIR);
  } catch {
    console.error(`${LOCAL_DIR} 가 없습니다. 먼저 'node tools/build-old-archive.mjs' 를 실행하세요.`);
    process.exit(1);
  }

  const files = await collect(LOCAL_DIR);
  console.log(`업로드 대상 ${files.length}개 → ${REMOTE_DIR}`);

  const client = new ftp.Client(0);
  client.ftp.verbose = false;
  try {
    await client.access({
      host: process.env.CAFE24_HOST,
      user: process.env.CAFE24_USER,
      password: process.env.CAFE24_PASSWORD,
      port: parseInt(process.env.CAFE24_FTP_PORT || '21', 10),
      secure: false,
    });
    console.log('Connected.');
    for (const [local, rel] of files) {
      const remote = `${REMOTE_DIR}/${rel}`;
      await client.ensureDir(remote.slice(0, remote.lastIndexOf('/')));
      await client.uploadFrom(local, remote);
      console.log(`  uploaded ${rel}`);
    }
    console.log('Old archive deploy complete.');
  } catch (e) {
    console.error('Deploy failed:', e.message);
    process.exit(1);
  } finally {
    client.close();
  }
}

main();
