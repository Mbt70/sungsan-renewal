import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import process from 'node:process';

const headed = process.argv.includes('--headed');
const browserFilter = process.argv
  .find((arg) => arg.startsWith('--browser='))
  ?.slice('--browser='.length);
const root = process.cwd();
const userProfile = process.env.USERPROFILE || process.env.HOME || '';

function resolvePlaywrightRequire() {
  const candidates = [
    path.join(root, 'node_modules', 'playwright', 'package.json'),
    path.join(userProfile, '.codex', 'gstack', 'node_modules', 'playwright', 'package.json'),
    path.join(userProfile, '.cache', 'codex-runtimes', 'codex-primary-runtime', 'dependencies', 'node', 'node_modules', 'playwright', 'package.json'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      return createRequire(candidate);
    }
  }

  throw new Error('Playwright is not installed. Run `npm install --save-dev @playwright/test` or install the Codex/GStack Playwright bundle.');
}

const require = resolvePlaywrightRequire();
const { chromium, firefox, webkit } = require('playwright');

const siteBase = process.env.SUNGSAN_SITE_URL || 'https://iesungsan.mycafe24.com/gnuboard5';
const adminId = process.env.SUNGSAN_ADMIN_ID || '';
const adminPassword = process.env.SUNGSAN_ADMIN_PASSWORD || '';
const pages = [
  { name: 'home', url: `${siteBase}/`, kind: 'content' },
  { name: 'news', url: `${siteBase}/bbs/board.php?bo_table=news`, kind: 'content' },
  { name: 'free', url: `${siteBase}/bbs/board.php?bo_table=free`, kind: 'content' },
  { name: 'login', url: `${siteBase}/bbs/login.php`, kind: 'login' },
  { name: 'free-write-blocked', url: `${siteBase}/bbs/write.php?bo_table=free`, kind: 'blocked-write' },
];
const adminPages = [
  { name: 'admin-ops', url: `${siteBase}/sungsan/ops.php`, heading: '운영 관리 허브' },
  { name: 'admin-review-queue', url: `${siteBase}/sungsan/review-queue.php`, heading: '검토 대기 글' },
  { name: 'admin-site-settings', url: `${siteBase}/sungsan/site-settings.php`, heading: '사이트 정보 설정' },
];
// Logged-in member screens to capture for QA (mypage reorg, board write forms).
// Captured after login so the reviewer can inspect screens guests cannot reach.
const authedPages = [
  { name: 'mypage', url: `${siteBase}/sungsan/mypage.php`, kind: 'mypage' },
  { name: 'free-write', url: `${siteBase}/bbs/write.php?bo_table=free`, kind: 'write' },
  { name: 'news-write', url: `${siteBase}/bbs/write.php?bo_table=news`, kind: 'write' },
];
const viewports = [
  { name: 'desktop', width: 1440, height: 1000 },
  { name: 'mobile', width: 390, height: 844 },
];
const browsers = [
  { name: 'chromium', launcher: chromium },
  { name: 'firefox', launcher: firefox },
  { name: 'webkit', launcher: webkit },
].filter((browser) => !browserFilter || browser.name === browserFilter);

if (browsers.length === 0) {
  throw new Error(`Unknown browser filter: ${browserFilter}`);
}

const screenshotDir = path.join(root, 'output', 'playwright');
await mkdir(screenshotDir, { recursive: true });

function withTimeout(promise, label, timeoutMs) {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms`)), timeoutMs);
  });

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

async function assertThemeShell(page, label) {
  const result = await withTimeout(page.evaluate(() => {
    const html = document.documentElement;
    const body = document.body;
    const cssLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map((link) => link.href);
    const titleTexts = Array.from(document.querySelectorAll('.ss-post-title, .ss-home-priority strong, .ss-media-tile strong'))
      .map((element) => element.textContent || '');
    const bodyText = document.body.innerText;

    return {
      title: document.title,
      hasViewport: Boolean(document.querySelector('meta#meta_viewport')),
      hasSungsanCss: cssLinks.some((href) => href.includes('/theme/sungsan/css/sungsan.css')),
      scrollWidth: Math.max(html.scrollWidth, body ? body.scrollWidth : 0),
      clientWidth: html.clientWidth,
      navCount: document.querySelectorAll('.ss-primary-nav a').length,
      hasFooterLogo: Boolean(document.querySelector('.ss-site-footer .ss-brand-logo')),
      hasLoginForm: Boolean(document.querySelector('#login_id, input[name="mb_id"]')),
      hasWriteForm: Boolean(document.querySelector('textarea[name="wr_content"], input[name="wr_subject"]')),
      hasDuplicateNotice: bodyText.includes('공지 공지'),
      hasOldGuestCopy: bodyText.includes('회원 전용 글입니다'),
      hasDoubleEscapedHref: document.documentElement.outerHTML.includes('&amp;amp;'),
      hasEncodedTitleEntity: titleTexts.some((text) => /&(?:lt|gt);/.test(text)),
      heroVisible: Boolean(document.querySelector('.ss-site-header')) && Boolean(document.querySelector('#container')),
    };
  }), `${label} evaluation`, 15000);

  assert.ok(result.title, `${label} should have a document title`);
  assert.equal(result.hasViewport, true, `${label} should include viewport meta`);
  assert.equal(result.hasSungsanCss, true, `${label} should load Sungsan CSS`);
  assert.equal(result.navCount, 4, `${label} should keep the four primary navigation links`);
  assert.equal(result.hasFooterLogo, true, `${label} should render the branded footer`);
  assert.equal(result.hasDuplicateNotice, false, `${label} should not show duplicate notice labels`);
  assert.equal(result.hasOldGuestCopy, false, `${label} should not show the old long guest copy`);
  assert.equal(result.hasDoubleEscapedHref, false, `${label} should not contain double-escaped hrefs`);
  assert.equal(result.hasEncodedTitleEntity, false, `${label} should not show encoded angle brackets in post titles`);
  assert.equal(result.heroVisible, true, `${label} should render the theme shell`);
  assert.ok(
    result.scrollWidth <= result.clientWidth + 2,
    `${label} overflows horizontally: ${result.scrollWidth}px > ${result.clientWidth}px`,
  );

  return result;
}

async function capture(page, browserName, viewportName, targetName, clientWidth) {
  const screenshotPath = path.join(screenshotDir, `${browserName}-${viewportName}-${targetName}.png`);
  try {
    await page.screenshot({ path: screenshotPath, fullPage: true, timeout: 10000 });
    console.log(`ok ${browserName}/${viewportName}/${targetName} ${clientWidth}px screenshot=${screenshotPath}`);
  } catch (error) {
    console.log(`ok ${browserName}/${viewportName}/${targetName} ${clientWidth}px screenshot=skipped reason="${error.message.split('\n')[0]}"`);
  }
}

async function loginAsAdmin(page, label) {
  const loginUrl = new URL(`${siteBase}/bbs/login.php`);
  loginUrl.searchParams.set('qa', String(Date.now()));
  const response = await withTimeout(
    page.goto(loginUrl.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 }),
    `${label} login navigation`,
    50000,
  );
  assert.ok(response?.ok(), `${label} login returned HTTP ${response?.status()}`);
  await page.fill('#login_id, input[name="mb_id"]', adminId);
  await page.fill('#login_pw, input[name="mb_password"]', adminPassword);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null),
    page.click('.btn_submit, button[type="submit"], input[type="submit"]'),
  ]);
}

for (const browserSpec of browsers) {
  const browser = await withTimeout(browserSpec.launcher.launch({ headless: !headed }), `${browserSpec.name} launch`, 30000);
  try {
    for (const viewport of viewports) {
      const context = await withTimeout(browser.newContext({ viewport }), `${browserSpec.name}/${viewport.name} context`, 30000);
      const page = await withTimeout(context.newPage(), `${browserSpec.name}/${viewport.name} page`, 30000);

      for (const target of pages) {
        const url = new URL(target.url);
        url.searchParams.set('qa', String(Date.now()));
        const response = await withTimeout(
          page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 }),
          `${browserSpec.name}/${viewport.name}/${target.name} navigation`,
          50000,
        );
        await page.waitForTimeout(750);

        assert.ok(response, `${browserSpec.name}/${viewport.name}/${target.name} should return a response`);
        assert.ok(response.ok(), `${browserSpec.name}/${viewport.name}/${target.name} returned HTTP ${response.status()}`);

        const label = `${browserSpec.name}/${viewport.name}/${target.name}`;
        const result = await assertThemeShell(page, label);
        if (target.kind === 'login') {
          assert.equal(result.hasLoginForm, true, `${label} should render the login form`);
        }
        if (target.kind === 'blocked-write') {
          assert.equal(result.hasLoginForm, true, `${label} should send guests to login`);
          assert.equal(result.hasWriteForm, false, `${label} should not expose the write form to guests`);
        }

        await capture(page, browserSpec.name, viewport.name, target.name, result.clientWidth);
      }

      if (adminId && adminPassword) {
        await loginAsAdmin(page, `${browserSpec.name}/${viewport.name}`);

        for (const target of authedPages) {
          const url = new URL(target.url);
          url.searchParams.set('qa', String(Date.now()));
          const response = await withTimeout(
            page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 }),
            `${browserSpec.name}/${viewport.name}/${target.name} navigation`,
            50000,
          );
          await page.waitForTimeout(750);

          assert.ok(response, `${browserSpec.name}/${viewport.name}/${target.name} should return a response`);
          assert.ok(response.ok(), `${browserSpec.name}/${viewport.name}/${target.name} returned HTTP ${response.status()}`);

          const label = `${browserSpec.name}/${viewport.name}/${target.name}`;
          const result = await assertThemeShell(page, label);
          assert.equal(result.hasLoginForm, false, `${label} should not redirect the logged-in member to login`);
          if (target.kind === 'write') {
            assert.equal(result.hasWriteForm, true, `${label} should render the board write form for the member`);
          }
          if (target.kind === 'mypage') {
            const bodyText = await page.locator('body').innerText({ timeout: 10000 });
            assert.match(bodyText, /마이페이지/, `${label} should render the mypage shell`);
          }
          await capture(page, browserSpec.name, viewport.name, target.name, result.clientWidth);
        }

        for (const target of adminPages) {
          const url = new URL(target.url);
          url.searchParams.set('qa', String(Date.now()));
          const response = await withTimeout(
            page.goto(url.toString(), { waitUntil: 'domcontentloaded', timeout: 45000 }),
            `${browserSpec.name}/${viewport.name}/${target.name} navigation`,
            50000,
          );
          await page.waitForTimeout(750);

          assert.ok(response, `${browserSpec.name}/${viewport.name}/${target.name} should return a response`);
          assert.ok(response.ok(), `${browserSpec.name}/${viewport.name}/${target.name} returned HTTP ${response.status()}`);

          const label = `${browserSpec.name}/${viewport.name}/${target.name}`;
          const result = await assertThemeShell(page, label);
          const bodyText = await page.locator('body').innerText({ timeout: 10000 });
          assert.match(bodyText, new RegExp(target.heading), `${label} should show ${target.heading}`);
          assert.equal(result.hasLoginForm, false, `${label} should not redirect the configured admin to login`);
          await capture(page, browserSpec.name, viewport.name, target.name, result.clientWidth);
        }
      } else if (viewport.name === 'desktop') {
        console.log(`Skipping admin operation page QA for ${browserSpec.name}: set SUNGSAN_ADMIN_ID and SUNGSAN_ADMIN_PASSWORD to enable it.`);
      }

      await withTimeout(context.close(), `${browserSpec.name}/${viewport.name} context close`, 15000);
    }
  } finally {
    await withTimeout(browser.close(), `${browserSpec.name} close`, 15000).catch(() => {});
  }
}
