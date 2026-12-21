import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Uploads the changed sungsan theme files from src/ to the live GnuBoard5 theme dir.
// Run via PowerShell (not Git Bash) so absolute paths are not mangled.

// 2026-06-18 운영 전환 후 경로 변경: 운영=/www(루트), 스테이징=/www/staging.
// (이전 /www/gnuboard5 는 전환 시 /www 로 이동·/www/staging 로 개명되어 더 이상 없음)
const REMOTE_BASE = process.argv[2] === 'staging' ? '/www/staging' : '/www';
const REMOTE_THEME = `${REMOTE_BASE}/theme/sungsan`;
// Board skins are overlaid to both desktop and mobile trees (see scripts/overlay.ps1).
const BOARD_SKINS = [
  'skin/board/sungsan_news/list.skin.php',
  'skin/board/sungsan_news/view.skin.php',
  'skin/board/sungsan_news/write.skin.php',
  'skin/board/sungsan_news/write_update.head.skin.php',
  'skin/board/sungsan_free/list.skin.php',
  'skin/board/sungsan_free/view.skin.php',
  'skin/board/sungsan_free/write.skin.php',
  'skin/board/sungsan_free/write_update.head.skin.php',
  'skin/search/sungsan/search.skin.php',
  'skin/new/sungsan/new.skin.php',
];
// Member skins are overlaid to both desktop and mobile trees (see scripts/overlay.ps1).
const MEMBER_SKINS = [
  'skin/member/sungsan/login.skin.php',
  'skin/member/sungsan/style.css',
];
// Custom pages under src/pages map to the /sungsan directory in the install.
const PAGES = [
  'mypage.php',
  'ops.php',
  'review-queue.php',
  'site-settings.php',
  'group-settings.php',
  'member-admin.php',
];
const FILES = [
  ['src/theme/sungsan/css/sungsan.css', `${REMOTE_THEME}/css/sungsan.css`],
  ['src/theme/sungsan/img/logo.png', `${REMOTE_THEME}/img/logo.png`],
  ['src/theme/sungsan/head.php', `${REMOTE_THEME}/head.php`],
  ['src/theme/sungsan/tail.php', `${REMOTE_THEME}/tail.php`],
  ['src/theme/sungsan/index.php', `${REMOTE_THEME}/index.php`],
  ['src/theme/sungsan/theme.config.php', `${REMOTE_THEME}/theme.config.php`],
  ['src/theme/sungsan/page/intro.php', `${REMOTE_THEME}/page/intro.php`],
  ['src/extend/sungsan.php', `${REMOTE_BASE}/extend/sungsan.php`],
  ['src/extend/sungsan-smtp.php', `${REMOTE_BASE}/extend/sungsan-smtp.php`],
  ...BOARD_SKINS.flatMap((rel) => [
    [`src/${rel}`, `${REMOTE_BASE}/${rel}`],
    [`src/${rel}`, `${REMOTE_BASE}/mobile/${rel}`],
  ]),
  ...MEMBER_SKINS.flatMap((rel) => [
    [`src/${rel}`, `${REMOTE_BASE}/${rel}`],
    [`src/${rel}`, `${REMOTE_BASE}/mobile/${rel}`],
  ]),
  ...PAGES.map((rel) => [`src/pages/${rel}`, `${REMOTE_BASE}/sungsan/${rel}`]),
];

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
  for (const [local, remote] of FILES) {
    await client.ensureDir(remote.slice(0, remote.lastIndexOf('/')));
    await client.uploadFrom(local, remote);
    console.log(`  uploaded ${local} -> ${remote}`);
  }
  console.log('Theme deploy complete.');
} catch (e) {
  console.error('Deploy failed:', e.message);
  process.exit(1);
} finally {
  client.close();
}
