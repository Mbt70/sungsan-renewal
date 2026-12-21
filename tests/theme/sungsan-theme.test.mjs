import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const repoRoot = process.cwd();
const gnuboardFormmailSendFixture = 'tests/fixtures/gnuboard/formmail_send.php';
const mojibakePattern = /(?:�|\?{2,}|泥|湲|蹂|濡|鍮|議|怨|寃|洹|臾|醫|珥|釉|誘|媛|遺|沅|뚯|꾩|먯|쒕|볤)/;

function read(relativePath) {
  return readFileSync(path.join(repoRoot, relativePath), 'utf8');
}

function phpFilesUnder(relativePath) {
  const root = path.join(repoRoot, relativePath);
  const files = [];

  for (const entry of readdirSync(root)) {
    const absolute = path.join(root, entry);
    const relative = path.join(relativePath, entry).replace(/\\/g, '/');

    if (statSync(absolute).isDirectory()) {
      files.push(...phpFilesUnder(relative));
    } else if (relative.endsWith('.php')) {
      files.push(relative);
    }
  }

  return files;
}

function textFilesUnder(relativePath, extensions) {
  const root = path.join(repoRoot, relativePath);
  const files = [];

  if (!existsSync(root)) {
    return files;
  }

  for (const entry of readdirSync(root)) {
    const absolute = path.join(root, entry);
    const relative = path.join(relativePath, entry).replace(/\\/g, '/');

    if (statSync(absolute).isDirectory()) {
      files.push(...textFilesUnder(relative, extensions));
    } else if (extensions.includes(path.extname(relative))) {
      files.push(relative);
    }
  }

  return files;
}

describe('sungsan theme static contract', () => {
  it('provides member-facing skins and a mypage entry point', () => {
    for (const file of [
      'src/skin/member/sungsan/login.skin.php',
      'src/skin/member/sungsan/register.skin.php',
      'src/skin/member/sungsan/register_form.skin.php',
      'src/skin/member/sungsan/register_form_update.head.skin.php',
      'src/skin/member/sungsan/member_confirm.skin.php',
      'src/skin/member/sungsan/password_lost.skin.php',
      'src/skin/member/sungsan/style.css',
      'src/pages/mypage.php',
    ]) {
      assert.equal(existsSync(path.join(repoRoot, file)), true, `${file} should exist`);
    }
  });

  it('keeps custom Korean source text free of mojibake', () => {
    const files = [
      'src/extend/sungsan.php',
      ...textFilesUnder('src/scss', ['.scss']),
      ...textFilesUnder('src/theme/sungsan', ['.php', '.css', '.js', '.md']),
      ...textFilesUnder('src/skin/board/sungsan_news', ['.php', '.css', '.js']),
      ...textFilesUnder('src/skin/board/sungsan_free', ['.php', '.css', '.js']),
      ...textFilesUnder('src/skin/latest/sungsan_list', ['.php', '.css', '.js']),
      ...textFilesUnder('src/skin/member/sungsan', ['.php', '.css', '.js']),
    ];

    for (const file of files) {
      assert.doesNotMatch(read(file), mojibakePattern, `${file} should not contain mojibake text`);
    }
  });

  it('keeps design contract tests free of no-op assertions', () => {
    const source = read('tests/theme/sungsan-theme.test.mjs');

    assert.doesNotMatch(source, /assert\.ok\([^;\n]*\.length\s*>=\s*0\)/);
  });

  it('documents component-level design system rules for future work', () => {
    const source = read('docs/design-system.md');

    for (const section of ['Header', 'Footer', 'Button', 'Form', 'Board Row', 'Chip/Badge', 'Card/Panel']) {
      assert.match(source, new RegExp(`### ${section.replace('/', '\\/')}`));
    }

    assert.match(source, /`src\/scss\/main\.scss`/);
    assert.match(source, /--ss-color-primary/);
    assert.match(source, /데스크톱 1440px, 모바일 390px/);
    assert.match(source, /assert\.ok\(source\.length >= 0\)/);
    assert.match(source, /페이지별로 따로 만든 헤더\/푸터\/버튼 스타일/);
  });

  it('keeps theme-applied member skins on the Sungsan skin for pc and mobile', () => {
    const source = read('src/theme/sungsan/theme.config.php');

    assert.match(source, /'cf_member_skin'\s*=>\s*'sungsan'/);
    assert.match(source, /'cf_mobile_member_skin'\s*=>\s*'sungsan'/);
    assert.doesNotMatch(source, /'cf_member_skin'\s*=>\s*'basic'/);
    assert.doesNotMatch(source, /'cf_mobile_member_skin'\s*=>\s*'basic'/);
  });

  it('escapes mypage action links before rendering member navigation', () => {
    const source = read('src/pages/mypage.php');

    for (const variable of ['edit_url', 'my_posts_url', 'logout_url', 'leave_url']) {
      assert.match(
        source,
        new RegExp(`href="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
        `mypage should escape ${variable}`,
      );
      assert.doesNotMatch(
        source,
        new RegExp(`href="<\\?php echo \\$${variable}; \\?>"`),
        `mypage should not render raw ${variable}`,
      );
    }
  });

  it('makes account and password management obvious on mypage', () => {
    const mypage = read('src/pages/mypage.php');
    const css = read('src/scss/main.scss');

    // 10-2: the edit action sits directly under the 내 정보 summary card.
    assert.match(
      mypage,
      /<article class="ss-panel ss-member-summary">[\s\S]*?<div class="ss-member-action-buttons">\s*<a class="ss-button" href="<\?php echo get_text\(\$edit_url\); \?>">[^<]+<\/a>\s*<\/div>\s*<\/article>/,
    );
    // 10-4: account actions are grouped, withdrawal weakened with the ghost button.
    assert.match(mypage, /<nav class="ss-panel ss-member-account" aria-label="[^"]+">/);
    assert.match(mypage, /<a class="ss-button ghost ss-member-leave" href="<\?php echo get_text\(\$leave_url\); \?>">회원 탈퇴<\/a>/);
    assert.match(mypage, /<p class="ss-action-help">[^<]+<\/p>/);
    assert.match(css, /\.ss-member-action-buttons\s*\{[\s\S]*?display:\s*flex/);
    assert.match(css, /\.ss-member-leave\s*\{[\s\S]*?margin-left:\s*auto/);
    assert.match(css, /\.ss-action-help\s*\{/);
  });

  it('reorganizes mypage along the 2nd-review priorities (검수 10)', () => {
    const mypage = read('src/pages/mypage.php');

    // 4-1: drop the "회원 공간" overline; the page title is just 마이페이지.
    assert.doesNotMatch(mypage, /회원 공간/);
    assert.match(mypage, /<section class="ss-page-header">\s*<div class="ss-container">\s*<h1>마이페이지<\/h1>/);

    // 10-1: remove the always-on "회원 이용 안내" notice box.
    assert.doesNotMatch(mypage, /ss-review-note/);
    assert.doesNotMatch(mypage, /회원 이용 안내/);

    // 10-3: 내가 쓴 글 is a primary section with a quiet "전체 보기" link, not a heavy button.
    assert.match(mypage, /<section class="ss-panel ss-member-posts">\s*<div class="ss-section-header">\s*<h2>내가 쓴 글<\/h2>\s*<a href="<\?php echo get_text\(\$my_posts_url\); \?>">전체 보기<\/a>/);

    // 10-4: operator tools live in their own admin-gated group, not the member action row.
    assert.match(mypage, /<\?php if \(!empty\(\$is_admin\)\) \{ \?>\s*<nav class="ss-panel ss-member-ops" aria-label="[^"]+">/);
    assert.match(mypage, /<a class="ss-button secondary" href="<\?php echo get_text\(\$ops_url\); \?>">운영 관리<\/a>/);
    assert.match(mypage, /<a class="ss-button secondary" href="<\?php echo get_text\(\$group_settings_url\); \?>">소속 목록 관리<\/a>/);
  });

  it('unifies page titles across mypage and board lists with one serif band (검수 4-1)', () => {
    const css = read('src/scss/main.scss');

    // The shared page-title treatment is the serif .ss-page-header band.
    assert.match(css, /\.ss-page-header h1\s*\{[\s\S]*?font-family:\s*var\(--ss-font-serif\)/);

    // Boards adopt the same band as 마이페이지 instead of the old gothic .ss-section-title heading.
    for (const file of [
      'src/skin/board/sungsan_news/list.skin.php',
      'src/skin/board/sungsan_free/list.skin.php',
      'src/pages/mypage.php',
    ]) {
      const source = read(file);
      assert.match(source, /<section class="ss-page-header">/, `${file} should use the shared page-header band`);
      assert.doesNotMatch(source, /<h1 class="ss-section-title">/, `${file} should drop the old gothic section-title heading`);
    }

    // 검수 4: on news, the category chips, search, and write button share one flex row.
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    assert.match(newsList, /<div class="ss-board-controls">\s*<nav class="ss-filter-bar"/);
    assert.match(css, /\.ss-board-controls\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;/);
    assert.match(css, /\.ss-board-controls \.ss-board-search\s*\{[\s\S]*?flex:\s*1 1 240px;/);
  });

  it('renders mypage last login as a semantic time when present', () => {
    const mypage = read('src/pages/mypage.php');

    assert.match(mypage, /\$sungsan_mypage_last_login = isset\(\$member\['mb_today_login'\]\) \? \$member\['mb_today_login'\] : '';/);
    assert.ok(mypage.includes("$sungsan_mypage_last_login_attr = ($sungsan_mypage_last_login !== '' && $sungsan_mypage_last_login !== '0000-00-00 00:00:00' && preg_match('/^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/', $sungsan_mypage_last_login)) ? str_replace(' ', 'T', $sungsan_mypage_last_login) : '';"));
    assert.match(mypage, /<\?php if \(\$sungsan_mypage_last_login_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_mypage_last_login_attr\); \?>"><\?php echo get_text\(\$sungsan_mypage_last_login\); \?><\/time>/);
    assert.match(mypage, /<\?php \} else \{ \?>\s*[^<]+\s*<\?php \} \?>/);
    assert.doesNotMatch(mypage, /<dd><\?php echo get_text\(isset\(\$member\['mb_today_login'\]\) \? \$member\['mb_today_login'\] : ''\); \?><\/dd>/);
  });

  it('exposes member withdrawal from mypage through password confirmation', () => {
    const mypage = read('src/pages/mypage.php');
    const confirm = read('src/skin/member/sungsan/member_confirm.skin.php');

    assert.match(mypage, /\$leave_url = G5_BBS_URL\.'\/member_confirm\.php\?url=member_leave\.php';/);
    assert.match(
      mypage,
      /[\s\S]/,
    );
    assert.match(confirm, /\$member_confirm_is_leave = \$member_confirm_action_url === 'member_leave\.php';/);
    assert.match(confirm, /<\?php if \(\$member_confirm_is_leave\) \{ \?>/);
  });

  it('shows a recent own-post list on mypage using news and free boards', () => {
    const mypage = read('src/pages/mypage.php');
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_member_recent_posts\(\$member_id,\s*\$limit = 5\)/);
    assert.match(extend, /mb_id/);
    assert.match(extend, /sql_escape_string\(\$member_id\)/);
    assert.match(extend, /usort\(\$posts,/);
    assert.match(extend, /array_slice\(\$posts,\s*0,\s*\$limit\)/);

    assert.match(mypage, /\$recent_posts = function_exists\('sungsan_member_recent_posts'\) \? sungsan_member_recent_posts\(\$member\['mb_id'\],\s*5\) : array\(\);/);
    assert.match(mypage, /<section class="ss-panel ss-member-posts">/);
    assert.match(mypage, /<h2>[^<]+<\/h2>/);
    assert.match(mypage, /for \(\$i = 0; \$i < count\(\$recent_posts\); \$i\+\+\)/);
    assert.match(mypage, /href="<\?php echo get_text\(\$recent_posts\[\$i\]\['href'\]\); \?>"/);
    assert.match(mypage, /get_text\(\$recent_posts\[\$i\]\['board_label'\]\)/);
    assert.match(mypage, /get_text\(\$recent_posts\[\$i\]\['subject'\]\)/);
    assert.match(mypage, /get_text\(\$recent_posts\[\$i\]\['date'\]\)/);
    assert.match(mypage, /<p class="ss-post-title">[^<]+<\/p>/);
  });

  it('keeps mypage recent news aligned with role-based visibility levels', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_member_recent_posts\(\$member_id,\s*\$limit = 5\)/);
    assert.match(extend, /\$level = isset\(\$member\['mb_level'\]\) \? \(int\) \$member\['mb_level'\] : 0;/);
    assert.match(extend, /if \(!\$is_admin && \$level < 2\) \{[\s\S]*?\(wr_2 = 'public' or wr_2 = ''\)/);
    assert.match(extend, /elseif \(!\$is_admin && \$level < 6\) \{[\s\S]*?\(wr_2 in \('public', 'member'\) or wr_2 = ''\)/);
    assert.match(extend, /elseif \(!\$is_admin && \$level < 10\) \{[\s\S]*?\(wr_2 in \('public', 'member', 'officer'\) or wr_2 = ''\)/);
  });

  it('keeps footer notices reachable without the retired Q&A link', () => {
    const source = read('src/theme/sungsan/tail.php');

    assert.match(source, /<footer class="ss-site-footer">/);
    assert.match(source, /href="#email-collection-refusal"/);
    assert.match(source, /class="ss-footer-policy-link" href="#email-collection-refusal"/);
    assert.match(source, /id="email-collection-refusal"/);
    assert.match(source, /id="email-collection-refusal"/);
    for (const variable of [
      'ss_footer_home_url',
      'ss_footer_intro_url',
      'ss_footer_news_url',
      'ss_footer_free_url',
    ]) {
      assert.match(source, new RegExp(`\\$${variable} = `), `footer should define ${variable}`);
      assert.match(
        source,
        new RegExp(`href="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
        `footer should escape ${variable}`,
      );
    }
    assert.doesNotMatch(source, /href="<\?php echo G5_URL; \?>/);
    assert.doesNotMatch(source, /href="<\?php echo G5_BBS_URL; \?>/);
    assert.doesNotMatch(source, /qalist\.php/);
    assert.doesNotMatch(source, /관리 문의/);
    assert.match(source, /sungsan_get_footer_contact/);
    assert.match(source, /\$ss_footer_logo_url = isset\(\$GLOBALS\['ss_theme_logo_url'\]\) \? \$GLOBALS\['ss_theme_logo_url'\] : '';/);
    assert.match(source, /if \(\$ss_footer_logo_url === '' && function_exists\('sungsan_theme_logo_url'\)\) \{/);
    // 로고 파일이 실제로 있을 때만 경로를 지정한다(없으면 '성' 마크 폴백, 깨진 이미지 방지).
    assert.match(source, /if \(\$ss_footer_logo_url === '' && defined\('G5_THEME_URL'\) && defined\('G5_THEME_PATH'\) && is_file\(G5_THEME_PATH\.'\/img\/logo\.png'\)\) \{/);
    assert.doesNotMatch(source, /\$ss_footer_logo_url = G5_URL\.'\/theme\/sungsan\/img\/logo\.png';/);
    assert.match(source, /\$ss_footer_email !== ''/);
    assert.match(source, /href="mailto:<\?php echo get_text\(\$ss_footer_email\); \?>"/);
    assert.doesNotMatch(source, /02-000-0000/);
    assert.doesNotMatch(source, /info@iesungsan\.or\.kr/);
  });

  it('opens integrated total search from a header overlay (검수 2-2)', () => {
    const head = read('src/theme/sungsan/head.php');
    const css = read('src/scss/main.scss');

    // 2-2: the header search is a trigger only; the form lives in an overlay layer.
    assert.match(head, /<button type="button" class="ss-search-trigger" id="ss-search-trigger" aria-haspopup="dialog" aria-controls="ss-search-overlay" aria-expanded="false">/);
    assert.match(head, /<div class="ss-search-overlay" id="ss-search-overlay" hidden>/);
    assert.match(head, /<div class="ss-search-overlay-panel" role="dialog" aria-modal="true" aria-label="통합검색">/);
    assert.match(head, /<form class="ss-search-overlay-form" method="get" action="<\?php echo get_text\(\$ss_search_action_url\); \?>">/);
    assert.match(head, /\$ss_search_action_url = G5_BBS_URL\.'\/search\.php';/);
    assert.doesNotMatch(head, /<input type="hidden" name="bo_table" value="news">/);
    assert.doesNotMatch(head, /소식 검색/);
    // The separate header "검색" submit is gone; search runs from inside the overlay.
    assert.doesNotMatch(head, /class="ss-search-submit"/);
    assert.match(head, /<input id="ss_overlay_stx" name="stx" type="search"/);
    assert.match(head, /<button type="submit" class="ss-button ss-search-overlay-submit">검색<\/button>/);
    // 검수 8: header icons are KRDS-style inline SVGs from the shared helper, not CSS-drawn spans.
    assert.match(head, /sungsan_krds_icon\('search', 'ss-search-icon'\)/);
    assert.doesNotMatch(head, /<span class="ss-search-icon"/);
    // 검수 8 회귀: 자체 헤더/검색폼을 렌더하는 스킨 사본도 같은 KRDS 아이콘을 써야 한다(빈 span 드리프트 방지).
    const loginSkinIcons = read('src/skin/member/sungsan/login.skin.php');
    assert.match(loginSkinIcons, /sungsan_krds_icon\('search', 'ss-search-icon'\)/);
    assert.doesNotMatch(loginSkinIcons, /<span class="ss-search-icon"/);
    const searchSkinIcons = read('src/skin/search/sungsan/search.skin.php');
    assert.match(searchSkinIcons, /sungsan_krds_icon\('search', 'ss-search-icon'\)/);
    assert.doesNotMatch(searchSkinIcons, /<span class="ss-search-icon"/);
    // Overlay opens on the trigger, autofocuses the input, and persists the query.
    assert.match(head, /var STORAGE_KEY = 'ss-search-query';/);
    assert.match(head, /input\.focus\(\);/);
    assert.match(head, /sungsan_theme_logo_url/);
    assert.match(head, /\$GLOBALS\['ss_theme_logo_url'\] = \$ss_logo_url;/);
    assert.match(head, /<img class="ss-brand-logo" src="<\?php echo get_text\(\$ss_logo_url\); \?>"/);

    assert.match(css, /\.ss-search-icon\s*\{/);
    assert.match(css, /\.ss-brand-logo\s*\{/);
    assert.match(css, /\.sound_only\s*\{[\s\S]*?clip:\s*rect\(0,\s*0,\s*0,\s*0\)\s*!important;[\s\S]*?white-space:\s*nowrap\s*!important;/);
    assert.match(css, /\.ss-search-trigger\s*\{[\s\S]*?min-height:\s*44px/);
    assert.match(css, /\.ss-search-overlay\s*\{[\s\S]*?position:\s*fixed/);
    assert.match(css, /\.ss-search-overlay-panel\s*\{/);
    assert.match(css, /\.ss-search-overlay-row\s*\{[\s\S]*?grid-template-columns:\s*auto minmax\(0,\s*1fr\) auto;/);
    assert.match(css, /body\.ss-search-open\s*\{[\s\S]*?overflow:\s*hidden/);
  });

  it('connects the skip link to a keyboard-focusable main landmark', () => {
    const head = read('src/theme/sungsan/head.php');
    const css = read('src/scss/main.scss');

    assert.match(head, /<a href="#container" class="ss-skip-link">/);
    assert.match(head, /<main id="container" tabindex="-1">/);
    assert.doesNotMatch(head, /<main id="container">/);
    assert.match(css, /\.ss-skip-link\s*\{/);
    assert.match(css, /\.ss-skip-link:focus,\s*\n\.ss-skip-link:focus-visible\s*\{/);
  });

  it('uses the shared responsive Sungsan header on mobile', () => {
    const head = read('src/theme/sungsan/head.php');

    assert.doesNotMatch(head, /G5_THEME_MOBILE_PATH/);
    assert.doesNotMatch(head, /G5_IS_MOBILE[\s\S]*?return;/);
    assert.match(head, /<header class="ss-site-header" id="ss-site-header">/);
    assert.match(head, /<main id="container" tabindex="-1">/);
  });

  it('renames the news navigation item to notice and supports compact sticky header state', () => {
    const head = read('src/theme/sungsan/head.php');
    const tail = read('src/theme/sungsan/tail.php');
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const css = read('src/scss/main.scss');

    assert.match(head, /<header class="ss-site-header" id="ss-site-header">/);
    assert.match(head, /<a href="<\?php echo get_text\(\$ss_news_url\); \?>"<\?php echo \$ss_current === 'news' \? ' aria-current="page"' : ''; \?>>공지<\/a>/);
    assert.doesNotMatch(head, />소식<\/a>/);
    assert.match(tail, /<a href="<\?php echo get_text\(\$ss_footer_news_url\); \?>">공지<\/a>/);
    assert.doesNotMatch(tail, />소식<\/a>/);
    assert.match(newsList, /\$sungsan_news_board_subject = \$sungsan_news_board_subject_raw === '소식' \? '공지' : \$sungsan_news_board_subject_raw;/);
    assert.match(head, /var isNewsBoard = <\?php echo \$ss_current === 'news' \? 'true' : 'false'; \?>;/);
    assert.match(head, /document\.title = document\.title\.replace\('소식 페이지', '공지'\)\.replace\('소식 \|', '공지 \|'\);/);
    assert.match(head, /classList\.toggle\('is-compact', shouldCompact\)/);
    assert.match(css, /\.ss-site-header\.is-compact\s+\.ss-header-inner/);
    assert.match(css, /@media \(max-width: 430px\)[\s\S]*?\.ss-site-header\.is-compact\s+\.ss-brand/);
    assert.match(css, /@media \(max-width: 430px\)[\s\S]*?\.ss-site-header\.is-compact\s+\.ss-primary-nav/);
  });

  it('removes intro breadcrumb and top shortcut navigation', () => {
    const intro = read('src/theme/sungsan/page/intro.php');

    assert.doesNotMatch(intro, /ss-breadcrumb/);
    assert.doesNotMatch(intro, /ss-hero-summary/);
    assert.doesNotMatch(intro, /소개 바로가기/);
  });

  it('keeps home title motion limited to the first display and respects reduced-motion preferences', () => {
    const scss = read('src/scss/main.scss');
    const head = read('src/theme/sungsan/head.php');
    const tail = read('src/theme/sungsan/tail.php');

    assert.match(scss, /@keyframes ss-rise\s*\{/);
    assert.match(scss, /@keyframes ss-seal-in\s*\{/);
    assert.match(head, /prefers-reduced-motion: reduce/);
    assert.match(head, /classList\.add\('ss-motion'\)/);
    assert.match(head, /classList\.add\('ss-font-large'\)/);
    assert.match(
      scss,
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.ss-motion \.ss-home-copy[^{]*\{\s*animation:\s*none\s*!important;/,
    );

    // The fragile scroll-reveal (opacity:0 default + JS IntersectionObserver) is REMOVED: it left
    // below-fold cards invisible on browsers/conditions where the reveal never fired. Content must
    // be visible by default, so guard against any reintroduction.
    assert.doesNotMatch(scss, /\.ss-motion \.ss-reveal\s*\{[\s\S]*?opacity:\s*0/);
    assert.doesNotMatch(tail, /new IntersectionObserver/);
    assert.doesNotMatch(tail, /classList\.add\('ss-reveal'\)/);
    assert.doesNotMatch(tail, /classList\.add\('is-visible'\)/);
  });

  it('shows the introduction sections in the original single-column cards without a placeholder greeting', () => {
    const scss = read('src/scss/main.scss');
    const intro = read('src/theme/sungsan/page/intro.php');

    assert.match(intro, /class="ss-container ss-intro-grid"/);
    assert.equal(intro.match(/class="ss-panel ss-content ss-intro-card"/g)?.length, 4);
    assert.match(scss, /\.ss-intro-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\);[^}]*max-width:\s*920px;/);
    assert.doesNotMatch(intro, /<h2[^>]*>인사말<\/h2>|운영자가 최신 내용|ss-review-note/);
  });

  it('eases post reading with comfortable content rhythm and attachment hover feedback', () => {
    const scss = read('src/scss/main.scss');

    assert.match(scss, /\.ss-content\s*\{\s*line-height:\s*1\.85;\s*\}/);
    assert.match(scss, /\.ss-attachment-row:hover\s*\{[\s\S]*?transform:\s*translateY\(-1px\)/);
  });

  it('offers a persistent large-text toggle for older members', () => {
    const head = read('src/theme/sungsan/head.php');
    const scss = read('src/scss/main.scss');

    // Header button with proper toggle semantics, applied before paint from localStorage.
    assert.match(head, /class="ss-font-toggle" id="ss-font-toggle" aria-pressed="false"/);
    assert.match(head, /localStorage\.getItem\('ss-font-scale'\)==='large'/);
    assert.match(head, /classList\.add\('ss-font-large'\)/);
    assert.match(head, /localStorage\.setItem\('ss-font-scale', 'large'\)/);
    // Scaling covers both rem-based components (html %) and the px body base.
    assert.match(scss, /html\.ss-font-large\s*\{\s*font-size:\s*112\.5%;\s*\}/);
    assert.match(scss, /html\.ss-font-large body\s*\{\s*font-size:\s*19px;\s*\}/);
    // Touch target stays at 44px+.
    assert.match(scss, /\.ss-font-toggle\s*\{[\s\S]*?min-width:\s*44px;[\s\S]*?min-height:\s*44px;/);
  });

  it('lets readers move between adjacent posts without returning to the list', () => {
    const extend = read('src/extend/sungsan.php');
    const newsView = read('src/skin/board/sungsan_news/view.skin.php');
    const freeView = read('src/skin/board/sungsan_free/view.skin.php');
    const scss = read('src/scss/main.scss');

    // Helper skips comments and (for non-admins) review-hidden posts.
    assert.match(extend, /function sungsan_get_adjacent_posts\(\$bo_table, \$wr_id\)/);
    assert.match(extend, /wr_is_comment = 0/);
    assert.match(extend, /sungsan_review_visibility_sql\(\)/);
    // Both boards render the nav with escaped hrefs and subjects.
    for (const view of [newsView, freeView]) {
      assert.match(view, /class="ss-post-adjacent" aria-label="이전 글과 다음 글"/);
      assert.match(view, /sungsan_esc_href\(\$sungsan_view_adjacent\['next'\]\['href'\]\)/);
      assert.match(view, /get_text\(\$sungsan_view_adjacent\['prev'\]\['subject'\]\)/);
    }
    // Free board only shows it to members (guests see the login note instead).
    assert.match(freeView, /\$sungsan_view_is_member && \(!empty\(\$sungsan_view_adjacent\['prev'\]\)/);
    assert.match(scss, /\.ss-adjacent-link\s*\{[\s\S]*?min-height:\s*52px;/);
  });

  it('adds a back-to-top control and honors reduced-motion for smooth scrolling', () => {
    const tail = read('src/theme/sungsan/tail.php');
    const scss = read('src/scss/main.scss');

    assert.match(tail, /class="ss-top-button" id="ss-top-button" hidden/);
    assert.match(tail, /window\.scrollY < 600/);
    assert.match(tail, /container\.focus\(\{ preventScroll: true \}\)/);
    assert.match(scss, /\.ss-top-button\s*\{[\s\S]*?position:\s*fixed;[\s\S]*?min-height:\s*48px;/);
    // The pre-existing smooth scroll must turn off under prefers-reduced-motion.
    assert.match(scss, /@media \(prefers-reduced-motion: reduce\)\s*\{[\s\S]*?html\s*\{\s*scroll-behavior:\s*auto;\s*\}/);
  });

  it('shows comment counts on board list rows', () => {
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');
    const scss = read('src/scss/main.scss');

    for (const list of [newsList, freeList]) {
      assert.match(list, /\(int\) \$sungsan_(news|free)_row\['wr_comment'\]/);
      assert.match(list, /ss-comment-count/);
    }
    assert.match(scss, /\.ss-comment-count\s*\{[\s\S]*?background:\s*var\(--ss-color-gold-soft\);/);
  });

  it('uses the existing warm surface for the home heading and a gold rule for the charter', () => {
    const scss = read('src/scss/main.scss');

    assert.match(scss, /--ss-color-primary:\s*#1a4682;/);
    assert.match(scss, /\.ss-hero\s*\{[^}]*background:\s*var\(--ss-color-warm-surface\);/);
    assert.match(scss, /\.ss-quote\s*\{[^}]*border-inline-start:\s*3px solid var\(--ss-color-gold\);/);
  });

  it('keeps viewport meta available for responsive layouts on every route', () => {
    const headSub = read('src/head.sub.php');
    const overlay = read('scripts/overlay.ps1');

    assert.match(
      headSub,
      /<meta name="viewport" id="meta_viewport" content="width=device-width,initial-scale=1\.0,minimum-scale=0,maximum-scale=10">/,
    );
    assert.doesNotMatch(headSub, /if \(G5_IS_MOBILE\) \{\s*echo '<meta name="viewport"/);
    assert.match(overlay, /\$rootFiles = @\([\s\S]*?"head\.sub\.php"/);
  });

  it('preserves and escapes the header search term in the overlay', () => {
    const head = read('src/theme/sungsan/head.php');
    const inputLine = head.split('\n').find((line) => line.includes('id="ss_overlay_stx"'));

    assert.match(head, /\$ss_header_search_value = isset\(\$stx\) \? stripslashes\(\$stx\) : '';/);
    assert.match(head, /<input id="ss_overlay_stx" name="stx" type="search" value="<\?php echo get_text\(\$ss_header_search_value\); \?>"/);
    assert.ok(inputLine, 'header overlay should render the search input');
    assert.doesNotMatch(inputLine, /placeholder=/);
    assert.doesNotMatch(head, /value="<\?php echo \$stx; \?>"/);
  });

  it('requests the search action on mobile keyboards for the header overlay', () => {
    const head = read('src/theme/sungsan/head.php');
    const inputLine = head.split('\n').find((line) => line.includes('id="ss_overlay_stx"'));

    assert.ok(inputLine, 'header overlay should render the search input');
    assert.match(inputLine, /name="stx"/);
    assert.match(inputLine, /type="search"/);
    assert.match(inputLine, /enterkeyhint="search"/);
  });

  it('escapes shared header navigation and search URLs before rendering attributes', () => {
    const head = read('src/theme/sungsan/head.php');

    assert.match(head, /aria-label="<\?php echo get_text\(\$ss_site_title\); \?> 홈"/);
    assert.doesNotMatch(head, /\$config\['cf_title'\] \? \$config\['cf_title'\]/);

    for (const variable of [
      'ss_home_url',
      'ss_intro_url',
      'ss_news_url',
      'ss_free_url',
      'ss_search_action_url',
      'ss_mypage_url',
    ]) {
      assert.match(head, new RegExp(`\\$${variable} = `), `header should define ${variable}`);
      assert.match(
        head,
        new RegExp(`(?:href|action)="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
        `header should escape ${variable}`,
      );
    }

    assert.doesNotMatch(head, /href="<\?php echo G5_URL; \?>/);
    assert.doesNotMatch(head, /href="<\?php echo G5_BBS_URL; \?>/);
    assert.doesNotMatch(head, /action="<\?php echo G5_BBS_URL; \?>/);
  });

  it('shows a member account icon for the logged-in mypage entry', () => {
    const head = read('src/theme/sungsan/head.php');
    const css = read('src/scss/main.scss');

    assert.match(head, /\$ss_is_member = !empty\(\$is_member\);/);
    assert.match(head, /<\?php if \(\$ss_is_member\) \{ \?>/);
    assert.doesNotMatch(head, /<\?php if \(\$is_member\) \{ \?>/);
    assert.match(
      head,
      /<a class="ss-account-link ss-account-link-member" href="<\?php echo get_text\(\$ss_mypage_url\); \?>"<\?php echo \$ss_is_mypage \? ' aria-current="page"' : ''; \?>>/,
    );
    // 검수 8: the account/user icon is a KRDS-style inline SVG (no CSS-drawn pseudo-element head/body).
    assert.match(head, /sungsan_krds_icon\('user', 'ss-account-icon'\)/);
    assert.doesNotMatch(head, /<span class="ss-account-icon"/);
    assert.match(css, /\.ss-icon\s*\{[\s\S]*?stroke:\s*currentColor;/);
    assert.match(css, /\.ss-account-icon\s*\{[\s\S]*?width:\s*22px;[\s\S]*?height:\s*22px;/);
    assert.doesNotMatch(css, /\.ss-account-icon::before/);
    assert.doesNotMatch(css, /\.ss-search-icon::before/);

    // 검수 8: helper emits faithful KRDS line icons (magnifier + person) drawn with currentColor.
    const extend = read('src/extend/sungsan.php');
    assert.match(extend, /function sungsan_krds_icon\(\$name, \$extra_class = ''\)/);
    assert.match(extend, /<circle cx="11" cy="11" r="7"><\/circle><line x1="16.6" y1="16.6" x2="21" y2="21"><\/line>/);
    assert.match(extend, /<circle cx="12" cy="8" r="4"><\/circle><path d="M4.5 20.5c0-3.7 3.4-6 7.5-6 4.1 0 7.5 2.3 7.5 6"><\/path>/);
  });

  it('returns guests to the current page after header login', () => {
    const head = read('src/theme/sungsan/head.php');

    assert.match(head, /\$ss_request_uri = isset\(\$_SERVER\['REQUEST_URI'\]\) \? \$_SERVER\['REQUEST_URI'\] : '';/);
    assert.match(head, /\$ss_login_url = sungsan_login_url\(\$ss_request_uri\);/);
    assert.doesNotMatch(head, /urlencode\(\$_SERVER\['REQUEST_URI'\]\)/);
  });

  it('centralizes member login return URLs through the Sungsan helper', () => {
    const extend = read('src/extend/sungsan.php');
    const head = read('src/theme/sungsan/head.php');
    const index = read('src/theme/sungsan/index.php');
    const mypage = read('src/pages/mypage.php');
    const newsDownload = read('src/skin/board/sungsan_news/download.head.skin.php');
    const newsView = read('src/skin/board/sungsan_news/view.skin.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');
    const freeView = read('src/skin/board/sungsan_free/view.skin.php');
    const freeDownload = read('src/skin/board/sungsan_free/download.head.skin.php');

    assert.match(extend, /function sungsan_login_url\(\$return_url = ''\)/);
    assert.match(extend, /htmlspecialchars_decode\(\$return_url, ENT_QUOTES\)/);
    assert.match(extend, /G5_BBS_URL\.'\/login\.php\?url='\.urlencode\(\$return_url\)/);

    assert.match(head, /\$ss_login_url = sungsan_login_url\(\$ss_request_uri\);/);
    assert.match(index, /\$sungsan_home_post_href = \$sungsan_home_requires_login \? sungsan_login_url\(\$sungsan_home_post_raw_href\) : \$sungsan_home_post_raw_href;/);
    assert.match(mypage, /\$sungsan_mypage_login_url = sungsan_login_url\(G5_URL\.'\/sungsan\/mypage\.php'\);/);
    assert.match(newsDownload, /\$sungsan_news_download_login_url = sungsan_login_url\(\$sungsan_news_download_return_url\);/);
    assert.match(newsView, /\$sungsan_login_url = sungsan_login_url\(\$sungsan_request_uri\);/);
    assert.match(freeList, /\$sungsan_post_href = \(!\$sungsan_free_is_member && !\$sungsan_free_can_read\) \? sungsan_login_url\(\$sungsan_free_post_href\) : \$sungsan_free_post_href;/);
    assert.match(freeView, /\$sungsan_free_login_url = sungsan_login_url\(\$sungsan_free_request_uri\);/);
    assert.match(freeDownload, /\$sungsan_free_download_login_url = sungsan_login_url\(\$sungsan_free_download_return_url\);/);

    for (const source of [head, index, mypage, newsDownload, newsView, freeList, freeView, freeDownload]) {
      assert.doesNotMatch(source, /G5_BBS_URL\.'\/login\.php\?url='\.urlencode/);
    }
  });

  it('prevents external login return URLs from becoming open redirects', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_url_origin\(\$url\)/);
    assert.match(extend, /parse_url\(\$url\)/);
    assert.match(extend, /function sungsan_sanitize_return_url\(\$return_url\)/);
    assert.match(extend, /htmlspecialchars_decode\(\$return_url, ENT_QUOTES\)/);
    assert.match(extend, /strpos\(\$decoded_return_url, '\/\/'\) === 0/);
    assert.match(extend, /preg_match\('\/\^\[a-z\]\[a-z0-9\+\.\-\]\*:\/i', \$return_url_to_check\)/);
    assert.match(extend, /\$allowed_origins = array_filter\(array\(sungsan_url_origin\(G5_URL\), sungsan_url_origin\(G5_BBS_URL\)\)\);/);
    assert.match(extend, /in_array\(\$return_origin, \$allowed_origins, true\)/);
    assert.match(extend, /return G5_URL;/);
    assert.match(extend, /\$return_url = sungsan_sanitize_return_url\(\$return_url\);/);
    assert.match(extend, /G5_BBS_URL\.'\/login\.php\?url='\.urlencode\(\$return_url\)/);
  });

  it('rejects encoded or backslash-prefixed login return URLs before redirecting', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /\$decoded_return_url = rawurldecode\(\$return_url\);/);
    assert.match(extend, /strpos\(\$decoded_return_url, '\\\\'\) !== false/);
    assert.match(extend, /strpos\(\$decoded_return_url, '\/\/'\) === 0/);
    assert.doesNotMatch(extend, /strpos\(\$return_url, '\/\/'\) === 0/);
  });

  it('checks decoded login return URLs for external schemes and nested encoding', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /for \(\$i = 0; \$i < 2; \$i\+\+\) \{/);
    assert.match(extend, /\$next_decoded_return_url = rawurldecode\(\$decoded_return_url\);/);
    assert.match(extend, /\$return_url_to_check = preg_match\('\/\^\[a-z\]\[a-z0-9\+\.\-\]\*:\/i', \$decoded_return_url\) \? \$decoded_return_url : \$return_url;/);
    assert.match(extend, /if \(preg_match\('\/\^\[a-z\]\[a-z0-9\+\.\-\]\*:\/i', \$return_url_to_check\)\) \{/);
    assert.match(extend, /\$return_origin = sungsan_url_origin\(\$return_url_to_check\);/);
    assert.match(extend, /return \$return_url_to_check;/);
    assert.doesNotMatch(extend, /if \(preg_match\('\/\^\[a-z\]\[a-z0-9\+\.\-\]\*:\/i', \$return_url\)\) \{/);
  });

  it('keeps board detail URLs raw until the render layer escapes them', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const mypage = read('src/pages/mypage.php');

    assert.match(extend, /function sungsan_board_href\(\$bo_table, \$wr_id = 0\)/);
    assert.match(extend, /\$href = G5_BBS_URL\.'\/board\.php\?bo_table='\.urlencode\(\$bo_table\);/);
    assert.match(extend, /\$href \.= '&wr_id='\.\(int\) \$wr_id;/);
    assert.doesNotMatch(extend, /\$href \.= '&amp;wr_id='/);
    assert.match(extend, /function sungsan_esc_href\(\$href\)/);
    assert.match(extend, /return get_text\(htmlspecialchars_decode\(\(string\) \$href, ENT_QUOTES\)\);/);

    assert.match(index, /href="<\?php echo sungsan_esc_href\(\$sungsan_home_post_href\); \?>"/);
    assert.match(index, /href="<\?php echo sungsan_esc_href\(\$sungsan_home_media_href\); \?>"/);
    assert.match(mypage, /href="<\?php echo get_text\(\$recent_posts\[\$i\]\['href'\]\); \?>"/);
  });

  it('decodes migrated subject entities before the final escaped render pass', () => {
    const extend = read('src/extend/sungsan.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');
    const freeView = read('src/skin/board/sungsan_free/view.skin.php');
    const newsView = read('src/skin/board/sungsan_news/view.skin.php');

    assert.match(extend, /function sungsan_sanitize_display_text\(\$text\)/);
    assert.match(extend, /preg_replace\('\/\\x\{FFFD\}\+\/u', '', \$text\)/);
    assert.match(extend, /preg_replace\('\/\[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F\\x\{0080\}-\\x\{009F\}\]\+\/u', '', \$text\)/);
    assert.match(extend, /function sungsan_decode_display_entities\(\$text\)/);
    assert.match(extend, /\$decoded = html_entity_decode\(\(string\) \$text, ENT_QUOTES, 'UTF-8'\);/);
    assert.match(extend, /return sungsan_sanitize_display_text\(\$decoded\);/);
    assert.match(extend, /\$subject = sungsan_decode_display_entities\(\$subject\);/);
    assert.match(extend, /\$row\['subject'\] = sungsan_decode_display_entities\(\$row\['wr_subject'\]\);/);
    assert.doesNotMatch(extend, /\$row\['subject'\] = get_text\(\$row\['wr_subject'\]\);/);
    assert.match(extend, /'subject' => sungsan_decode_display_entities\(\$row\['wr_subject'\]\),/);
    assert.doesNotMatch(extend, /'subject' => get_text\(\$row\['wr_subject'\]\),/);
    assert.match(freeList, /\$sungsan_free_post_subject = function_exists\('sungsan_decode_display_entities'\) \? sungsan_decode_display_entities/);
    assert.match(freeView, /\$sungsan_view_subject = function_exists\('sungsan_decode_display_entities'\) \? sungsan_decode_display_entities/);
    assert.match(extend, /function sungsan_sanitize_rendered_html\(\$html\)/);
    assert.match(extend, /return str_replace\('워크렝 진행', '워크숍을 진행', \$html\);/);
    assert.match(newsView, /\$sungsan_view_content = isset\(\$view\['content'\]\) \? sungsan_sanitize_rendered_html\(\$view\['content'\]\) : '';/);
    assert.match(freeView, /\$sungsan_view_content = isset\(\$view\['content'\]\) \? sungsan_sanitize_rendered_html\(\$view\['content'\]\) : '';/);
  });

  it('loads operator-managed Sungsan group labels from the data directory', () => {
    const source = read('src/extend/sungsan.php');

    assert.match(source, /\$sungsan_non_organization_group_slugs = array\(/);
    assert.match(source, /'general-meeting' => true,/);
    assert.match(source, /function sungsan_get_organization_group_label\(\$slug\)/);
    assert.match(source, /isset\(\$sungsan_non_organization_group_slugs\[\$slug\]\)/);
    assert.match(source, /function sungsan_load_group_overrides\(\$defaults\)/);
    assert.match(source, /defined\('G5_DATA_PATH'\)/);
    assert.match(source, /\$override_path = G5_DATA_PATH\.'\/sungsan\.groups\.php';/);
    assert.match(source, /is_file\(\$override_path\)/);
    assert.match(source, /\$overrides = include \$override_path;/);
    assert.match(source, /is_array\(\$overrides\)/);
    assert.match(source, /preg_match\('\/\^\[a-z0-9-\]\+\$\/',\s*\$slug\)/);
    assert.match(source, /array_replace\(\$defaults,\s*\$valid_overrides\)/);
    assert.match(source, /\$sungsan_groups = sungsan_load_group_overrides\(\$sungsan_groups\);/);
  });

  it('uses operator-managed news categories from board settings in list and write screens', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_get_news_categories\(\$board\)/);
    assert.match(extend, /isset\(\$board\['bo_category_list'\]\)/);
    assert.match(extend, /explode\('\|', \$category_list\)/);
    assert.match(extend, /array_unique\(\$categories\)/);

    for (const file of [
      'src/skin/board/sungsan_news/list.skin.php',
      'src/skin/board/sungsan_news/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /\$sungsan_news_category_options = sungsan_get_news_categories\(isset\(\$board\) \? \$board : array\(\)\);/);
      assert.match(source, /foreach \(\$sungsan_news_category_options as \$category\)/);
      assert.doesNotMatch(source, /foreach \(\$sungsan_news_categories as \$category\)/);
    }
  });

  it('renders news visibility write options from the centralized visibility labels', () => {
    const source = read('src/skin/board/sungsan_news/write.skin.php');

    assert.match(source, /\$sungsan_visibility_options = array\('public', 'member', 'officer'\);/);
    assert.match(source, /foreach \(\$sungsan_visibility_options as \$sungsan_visibility\)/);
    assert.match(source, /<option value="<\?php echo get_text\(\$sungsan_visibility\); \?>"<\?php echo sungsan_selected\(\$visibility, \$sungsan_visibility\); \?>><\?php echo get_text\(sungsan_get_visibility_label\(\$sungsan_visibility\)\); \?><\/option>/);
    assert.doesNotMatch(source, /<option value="public"<\?php echo sungsan_selected\(\$visibility, 'public'\); \?>>/);
    assert.doesNotMatch(source, /<option value="member"<\?php echo sungsan_selected\(\$visibility, 'member'\); \?>>/);
    assert.doesNotMatch(source, /<option value="officer"<\?php echo sungsan_selected\(\$visibility, 'officer'\); \?>>/);
  });

  it('connects news write metadata fields to concise guidance', () => {
    const source = read('src/skin/board/sungsan_news/write.skin.php');

    assert.match(source, /<p id="ss-news-meta-help" class="ss-form-help">/);
    for (const field of ['wr_1', 'wr_2', 'wr_3', 'wr_4']) {
      assert.match(source, new RegExp(`id="${field}"[\\s\\S]*?aria-describedby="ss-news-meta-help"`), `news write should connect ${field} to metadata guidance`);
    }
  });

  it('URL-encodes news board ids before building category filter links', () => {
    const source = read('src/skin/board/sungsan_news/list.skin.php');

    assert.match(source, /\$sungsan_news_board_param = urlencode\(\$sungsan_news_board_id\);/);
    assert.match(source, /\$sungsan_news_list_url = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param.\$sungsan_news_search_query;/);
    assert.match(source, /\$sungsan_category_href = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param\.'&sca='\.urlencode\(\$category\).\$sungsan_news_search_query;/);
    assert.doesNotMatch(source, /\$sungsan_news_board_param = urlencode\(\$bo_table\);/);
    assert.doesNotMatch(source, /\$sungsan_news_list_url = G5_BBS_URL\.'\/board\.php\?bo_table='\.\$bo_table;/);
    assert.doesNotMatch(source, /\$sungsan_category_href = G5_BBS_URL\.'\/board\.php\?bo_table='\.\$bo_table/);
  });

  it('keeps active news search terms when switching category filters', () => {
    const source = read('src/skin/board/sungsan_news/list.skin.php');

    assert.match(source, /\$sungsan_news_search_query = '';/);
    assert.match(source, /if \(\$sungsan_news_search_term !== ''\) \{/);
    assert.match(source, /\$sungsan_news_search_query = '&sfl=wr_subject%7C%7Cwr_content&sop=and&stx='\.urlencode\(\$sungsan_news_search_term\);/);
    assert.match(source, /\$sungsan_news_list_url = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param.\$sungsan_news_search_query;/);
    assert.match(source, /\$sungsan_category_href = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param\.'&sca='\.urlencode\(\$category\).\$sungsan_news_search_query;/);
  });

  it('uses board-managed news categories for home summary queries and filter links', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');

    assert.match(extend, /function sungsan_get_current_news_categories\(\)/);
    assert.match(extend, /select bo_category_list from \{\$g5\['board_table'\]\}/);
    assert.match(extend, /sungsan_get_news_categories\(\$board_row\)/);
    assert.match(extend, /function sungsan_get_news_category_at\(\$categories, \$preferred, \$index\)/);
    assert.match(extend, /function sungsan_get_news_categories_at\(\$categories, \$preferred, \$indexes\)/);

    // The news board still derives its category filter chips from the board-managed list.
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    assert.match(newsList, /\$sungsan_news_category_options = sungsan_get_news_categories\(isset\(\$board\) \? \$board : array\(\)\);/);
    // 검수 2: the home gallery no longer narrows by a single category — it gathers all media.
    assert.doesNotMatch(index, /'category' => \$sungsan_home_activity_category/);
    assert.doesNotMatch(index, /\$resource_posts/);
    assert.doesNotMatch(index, /\$sungsan_home_resource_category/);
  });

  it('marks active news category filters for assistive technology', () => {
    const extend = read('src/extend/sungsan.php');
    const list = read('src/skin/board/sungsan_news/list.skin.php');

    assert.match(extend, /function sungsan_aria_current\(\$current, \$value\)/);
    assert.match(extend, /return \$current === \$value \? ' aria-current="page"' : '';/);
    assert.match(list, /class="ss-chip<\?php echo sungsan_active_class\(\$current_category, ''\); \?>"<\?php echo sungsan_aria_current\(\$current_category, ''\); \?>/);
    assert.match(list, /class="ss-chip<\?php echo sungsan_active_class\(\$current_category, \$category\); \?>"<\?php echo sungsan_aria_current\(\$current_category, \$category\); \?>/);
  });

  it('keeps the login skin focused on Sungsan membership, not commerce flows', () => {
    const source = read('src/skin/member/sungsan/login.skin.php');

    for (const forbidden of ['orderform.php', 'orderinquiry.php', 'shop']) {
      assert.doesNotMatch(source, new RegExp(forbidden), `registration consent should not include ${forbidden}`);
    }

    assert.match(source, /flogin_submit/);
  });

  it('renders login inside the shared site shell', () => {
    const source = read('src/skin/member/sungsan/login.skin.php');

    assert.match(source, /G5_THEME_URL\.'\/css\/sungsan\.css/);
    assert.match(source, /class="ss-site-header ss-auth-site-header" id="ss-site-header"/);
    assert.match(source, /class="ss-primary-nav" aria-label=/);
    assert.match(source, /<button type="button" class="ss-search-trigger" id="ss-search-trigger"/);
    assert.match(source, /class="ss-search-overlay-form" method="get" action="<\?php echo \$ss_auth_escape_href\(\$ss_auth_search_action_url\); \?>"/);
    assert.match(source, /<main id="container" class="ss-auth-main" tabindex="-1">/);
    assert.match(source, /<footer class="ss-site-footer ss-auth-footer">/);
    assert.match(source, /\$ss_auth_logo_url = function_exists\('sungsan_theme_logo_url'\) \? sungsan_theme_logo_url\(\) : '';/);
    assert.match(source, /if \(\$ss_auth_logo_url === '' && defined\('G5_URL'\)\) \{/);
    assert.match(source, /<\?php if \(\$ss_auth_logo_url !== ''\) \{ \?>[\s\S]*?<img class="ss-brand-logo" src="<\?php echo get_text\(\$ss_auth_logo_url\); \?>"/);
    assert.match(source, /syncHeaderCompact/);
    assert.match(source, /var STORAGE_KEY = 'ss-search-query';/);
  });

  it('shows visible required markers on login fields', () => {
    const source = read('src/skin/member/sungsan/login.skin.php');

    assert.doesNotMatch(source, /id="login_id"[^>]*placeholder=/);
    assert.doesNotMatch(source, /id="login_pw"[^>]*placeholder=/);
  });

  it('keeps password recovery but replaces self-registration with office guidance', () => {
    const source = read('src/skin/member/sungsan/login.skin.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(source, /\$password_lost_url = G5_BBS_URL\.'\/password_lost\.php';/);
    assert.match(source, /href="<\?php echo get_text\(\$password_lost_url\); \?>"/);
    assert.match(source, /가입 문의: 사무국 연락처로 요청해 주세요\./);
    assert.doesNotMatch(source, /\$register_url = G5_BBS_URL\.'\/register\.php';/);
    assert.doesNotMatch(source, /href="<\?php echo get_text\(\$register_url\); \?>"/);
    assert.doesNotMatch(source, /class="join"/);
    assert.doesNotMatch(source, /href="<\?php echo G5_BBS_URL; \?>\/password_lost\.php"/);
    assert.doesNotMatch(source, /href="<\?php echo G5_BBS_URL; \?>\/register\.php"/);
    assert.match(source, /<div class="ss-password-field">[\s\S]*?<input type="password" name="mb_password" id="login_pw"/);
    assert.match(source, /class="ss-password-toggle" aria-controls="login_pw" aria-pressed="false" aria-label="비밀번호 표시"/);
    // 검수 B4: 비밀번호 보기 토글은 우리 CSS 드로잉 대신 KRDS 눈/눈-가림 아이콘(SVG)을 쓴다.
    assert.match(source, /sungsan_krds_icon\('eye', 'ss-password-eye ss-password-eye-show'\)/);
    assert.match(source, /sungsan_krds_icon\('eye-off', 'ss-password-eye ss-password-eye-hide'\)/);
    assert.doesNotMatch(source, /ss-password-toggle-icon/);
    assert.match(source, /loginPassword\.type = loginPassword\.type === 'password' \? 'text' : 'password';/);
    assert.match(source, /toggle\.setAttribute\("aria-label", labelText\);/);
    assert.match(css, /\.ss-login\s*\{[\s\S]*?width:\s*min\(100% - 32px,\s*400px\);/);
    assert.match(css, /\.ss-password-field\s*\{/);
    assert.match(css, /\.ss-password-toggle\s*\{/);
    assert.match(css, /\.ss-password-eye\s*\{/);
    assert.match(css, /\.ss-password-toggle\[aria-pressed="true"\] \.ss-password-eye-hide\s*\{/);
  });

  it('blocks direct self-registration routes while keeping profile edit skins available', () => {
    const register = read('src/skin/member/sungsan/register.skin.php');
    const registerForm = read('src/skin/member/sungsan/register_form.skin.php');
    const registerUpdateHead = read('src/skin/member/sungsan/register_form_update.head.skin.php');

    assert.match(register, /ss-register-closed/);
    assert.match(register, /가입은 사무국 등록으로 진행됩니다/);
    assert.doesNotMatch(register, /alert\(/);
    assert.doesNotMatch(register, /name="fregister"/);
    assert.doesNotMatch(register, /register_action_url/);

    for (const source of [registerForm, registerUpdateHead]) {
      assert.match(source, /회원 가입은 사무국을 통해 등록됩니다\. 가입이 필요하면 사무국에 문의해 주세요\./);
      assert.match(source, /alert\(/);
      assert.match(source, /G5_URL/);
    }

    assert.match(registerForm, /if \(\$w == ''\) \{/);
    assert.match(registerForm, /\$sungsan_form_title = \$w == 'u' \? '내 정보 수정' : '가입 정보 입력';/);
    assert.match(registerUpdateHead, /if \(!isset\(\$w\) \|\| \$w === ''\) \{/);
  });

  it('escapes registration navigation URLs before rendering attributes', () => {
    const consent = read('src/skin/member/sungsan/register.skin.php');
    const result = read('src/skin/member/sungsan/register_result.skin.php');

    assert.match(consent, /\$sungsan_register_home_url = G5_URL;/);
    assert.match(consent, /\$sungsan_register_login_url = G5_BBS_URL\.'\/login\.php';/);
    assert.match(consent, /\$sungsan_register_password_lost_url = G5_BBS_URL\.'\/password_lost\.php';/);
    assert.match(result, /\$sungsan_register_home_url = G5_URL;/);
    assert.match(consent, /href="<\?php echo sungsan_esc_href\(\$sungsan_register_home_url\); \?>"/);
    assert.match(consent, /href="<\?php echo sungsan_esc_href\(\$sungsan_register_login_url\); \?>"/);
    assert.match(consent, /href="<\?php echo sungsan_esc_href\(\$sungsan_register_password_lost_url\); \?>"/);
    assert.match(result, /href="<\?php echo get_text\(\$sungsan_register_home_url\); \?>" class="btn_submit"/);
    assert.doesNotMatch(consent, /href="<\?php echo G5_URL/);
    assert.doesNotMatch(result, /href="<\?php echo G5_URL/);
  });

  it('renders a clear office-registration guidance screen instead of consent collection', () => {
    const source = read('src/skin/member/sungsan/register.skin.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(source, /<section class="ss-register-closed-card" aria-labelledby="ss-register-title">/);
    assert.match(source, /<ol class="ss-register-steps" aria-label="가입 절차">/);
    assert.match(source, /아이디\/비밀번호 찾기/);
    assert.match(source, /sungsan_get_footer_contact/);
    assert.match(css, /\.ss-register-closed\s*\{/);
    assert.match(css, /\.ss-register-steps\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/);
    assert.match(css, /@media \(max-width: 430px\) \{[\s\S]*?\.ss-register-closed-card\s*\{[\s\S]*?padding: 28px 18px 18px;/);
    assert.doesNotMatch(source, /<textarea readonly>/);
    assert.doesNotMatch(source, /get_text\(\$config\['cf_stipulation'\]\)/);
    assert.doesNotMatch(source, /name="agree"/);
  });

  it('uses scoped column headers on member privacy consent tables', () => {
    for (const file of [
      'src/skin/member/sungsan/member_cert_refresh.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /<th scope="col">/);
      assert.doesNotMatch(source, /<th>[^<]+<\/th>/);
    }
  });

  it('shows visible text on required registration consent checkboxes', () => {
    const certRefresh = read('src/skin/member/sungsan/member_cert_refresh.skin.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.doesNotMatch(certRefresh, /<label for="agree21"><span><\/span><b class="sound_only">/);
    assert.match(css, /\.member_cert_refresh_agree/);
    assert.match(css, /\.member_cert_refresh_agree input/);
  });

  it('shows visible text on optional registration consent checkbox labels', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    for (const id of [
      'reg_mb_marketing_agree',
      'reg_mb_promotion_agree',
      'reg_mb_mailling',
      'reg_mb_sms',
      'reg_mb_thirdparty_agree',
    ]) {
      assert.match(source, new RegExp(`<label for="${id}"><span></span>[^<]+</label>`), `register form should show the ${id} consent label`);
      assert.doesNotMatch(source, new RegExp(`<label for="${id}"><span></span><b class="sound_only">`), `register form should not hide the ${id} consent label`);
    }

    assert.doesNotMatch(source, /<span class="chk_li">/);
  });

  it('keeps registration consent modal readable and stylesheet-driven', () => {
    const modal = read('src/skin/member/sungsan/consent_modal.inc.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(modal, /<dialog id="consentDialog" aria-labelledby="consentDialogTitle" aria-describedby="consentDialogBody">/);
    assert.doesNotMatch(modal, /<style>[\s\S]*?<\/style>/);
    assert.match(css, /#consentDialog\s*\{/);
    assert.match(css, /\.cd-body\s*\{[\s\S]*?font-size:\s*1rem;/);
    assert.doesNotMatch(css, /\.cd-body\s*\{[^}]*font-size:\s*14px/);
    assert.match(css, /\.cd-actions button\s*\{[\s\S]*?min-height:\s*44px;/);
  });

  it('constrains registration consent modal selectors before DOM lookup', () => {
    const modal = read('src/skin/member/sungsan/consent_modal.inc.php');

    assert.match(modal, /const isSafeSelector = \(selector, prefix\) =>/);
    assert.match(modal, /isSafeSelector\(tplSel, '#tpl_'\)\s*\?\s*document\.querySelector\(tplSel\)\s*:\s*null/);
    assert.match(modal, /const checkSel\s*=\s*isSafeSelector\(dlg\.dataset\.check, '#reg_'\)\s*\?\s*dlg\.dataset\.check\s*:\s*'';/);
    assert.match(modal, /const groupSel\s*=\s*isSafeSelector\(dlg\.dataset\.checkGroup, '\.'\)\s*\?\s*dlg\.dataset\.checkGroup\s*:\s*'';/);
    assert.doesNotMatch(modal, /tplSel\s*\?\s*document\.querySelector\(tplSel\)\s*:\s*null/);
    assert.doesNotMatch(modal, /const sel\s*=\s*dlg\.dataset\.check;/);
    assert.doesNotMatch(modal, /const groupSel\s*=\s*dlg\.dataset\.checkGroup;/);
  });

  it('starts registration membership screens with visible page headings', () => {
    const register = read('src/skin/member/sungsan/register.skin.php');
    const registerForm = read('src/skin/member/sungsan/register_form.skin.php');
    const certRefresh = read('src/skin/member/sungsan/member_cert_refresh.skin.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(register, /<h1 id="ss-register-title">/);
    assert.match(registerForm, /<h1><\?php echo get_text\(\$sungsan_form_title\); \?><\/h1>/);
    assert.match(css, /\.member_cert_refresh,\s*\n\.mbskin,\s*\n\.register,\s*\n\.new_win_con/);
    assert.match(css, /\.member_cert_refresh h1,\s*\n\.member_cert_refresh h2/);
    assert.match(css, /\.member_cert_refresh form/);
  });

  it('keeps registration consent copy aligned with Sungsan communications', () => {
    const source = [
      read('src/skin/member/sungsan/register.skin.php'),
      read('src/skin/member/sungsan/register_form.skin.php'),
    ].join('\n');

    for (const forbidden of ['orderform.php', 'orderinquiry.php', 'shop']) {
      assert.doesNotMatch(source, new RegExp(forbidden), `registration consent should not include ${forbidden}`);
    }

  });

  it('escapes third-party provider labels before rendering registration consent copy', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    assert.match(source, /get_text\(implode\(', ', \$usedCompanies\)\)/);
    assert.doesNotMatch(source, /echo implode\(', ', \$usedCompanies\)/);
  });

  it('explains that registration is pending operator approval before member use', () => {
    const source = read('src/skin/member/sungsan/register_result.skin.php');

  });

  it('escapes account details shown on the registration result screen', () => {
    const source = read('src/skin/member/sungsan/register_result.skin.php');

    assert.match(source, /\$register_result_mb_name = isset\(\$mb\['mb_name'\]\) \? \$mb\['mb_name'\] : '';/);
    assert.match(source, /\$register_result_mb_id = isset\(\$mb\['mb_id'\]\) \? \$mb\['mb_id'\] : '';/);
    assert.match(source, /\$register_result_mb_email = isset\(\$mb\['mb_email'\]\) \? \$mb\['mb_email'\] : '';/);
    assert.match(source, /get_text\(\$register_result_mb_name\)/);
    assert.match(source, /get_text\(\$register_result_mb_id\)/);
    assert.match(source, /get_text\(\$register_result_mb_email\)/);
    assert.doesNotMatch(source, /get_text\(\$mb\['mb_name'\]\)/);
    assert.doesNotMatch(source, /get_text\(\$mb\['mb_id'\]\)/);
    assert.doesNotMatch(source, /get_text\(\$mb\['mb_email'\]\)/);
    assert.doesNotMatch(source, /echo \$mb\['mb_id'\]/);
    assert.doesNotMatch(source, /echo \$mb\['mb_email'\]/);
  });

  it('preserves hidden member compatibility fields before rendering the registration form', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    for (const variable of ['w', 'urlencode', 'agree', 'agree2']) {
      assert.match(
        source,
        new RegExp(`name="${variable === 'urlencode' ? 'url' : variable}" value="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
        `register form should escape ${variable}`,
      );
    }

    assert.match(source, /<div class="ss-register-compat-fields" hidden>/);
    assert.match(source, /\$sungsan_member_raw = function \(\$field, \$default = ''\) use \(\$member\)/);
    assert.match(source, /\$sungsan_member_value = function \(\$field, \$default = ''\) use \(\$sungsan_member_raw\)/);
    assert.match(source, /isset\(\$member\[\$field\]\) \? \$member\[\$field\] : \$default/);
    assert.match(source, /\$sungsan_member_zip = \$sungsan_member_value\('mb_zip1'\)\.\$sungsan_member_value\('mb_zip2'\);/);
    for (const field of ['mb_certify', 'mb_sex', 'mb_id', 'mb_name', 'mb_email', 'mb_hp', 'mb_nick']) {
      assert.match(
        source,
        new RegExp(`\\$sungsan_member_value\\('${field}'\\)`),
        `registration form should render ${field} through the member value helper`,
      );
      assert.doesNotMatch(
        source,
        new RegExp(`get_text\\(\\$member\\['${field}'\\]\\)`),
        `registration form should not read ${field} directly while rendering`,
      );
    }
    assert.match(source, /name="cert_type" value="<\?php echo \$sungsan_member_value\('mb_certify'\); \?>"/);
    assert.match(source, /name="mb_sex" value="<\?php echo \$sungsan_member_value\('mb_sex'\); \?>"/);
    assert.match(source, /name="mb_id" value="<\?php echo \$sungsan_member_value\('mb_id'\); \?>"/);
    assert.match(source, /name="old_email" value="<\?php echo \$sungsan_member_value\('mb_email'\); \?>"/);
    assert.match(source, /name="mb_email" value="<\?php echo \$sungsan_member_value\('mb_email'\); \?>"/);
    assert.match(source, /name="mb_homepage" value="<\?php echo \$sungsan_member_value\('mb_homepage'\); \?>"/);
    assert.match(source, /name="mb_tel" value="<\?php echo \$sungsan_member_value\('mb_tel'\); \?>"/);
    assert.match(source, /name="mb_zip" value="<\?php echo \$sungsan_member_zip; \?>"/);
    assert.match(source, /name="mb_addr1" value="<\?php echo \$sungsan_member_value\('mb_addr1'\); \?>"/);
    assert.match(source, /name="mb_addr2" value="<\?php echo \$sungsan_member_value\('mb_addr2'\); \?>"/);
    assert.match(source, /name="mb_addr3" value="<\?php echo \$sungsan_member_value\('mb_addr3'\); \?>"/);
    assert.match(source, /name="mb_addr_jibeon" value="<\?php echo \$sungsan_member_value\('mb_addr_jibeon'\); \?>"/);
    assert.match(source, /\$sungsan_member_value\('mb_signature'\)/);
    assert.match(source, /\$sungsan_member_value\('mb_profile'\)/);
    assert.match(source, /name="mb_open_default" value="<\?php echo \$sungsan_member_value\('mb_open'\); \?>"/);
    assert.match(source, /name="mb_open" value="<\?php echo \$sungsan_member_value\('mb_open'\); \?>"/);
    assert.match(source, /name="mb_recommend" value=""/);
    for (const field of ['mb_marketing_agree', 'mb_mailling', 'mb_sms', 'mb_thirdparty_agree']) {
      assert.match(
        source,
        new RegExp(`name="${field}_default" value="<\\?php echo \\$sungsan_member_value\\('${field}'\\); \\?>"`),
        `register form should escape ${field} defaults`,
      );
      assert.doesNotMatch(
        source,
        new RegExp(`name="${field}_default" value="<\\?php echo \\$member\\['${field}'\\]`),
        `register form should not echo raw ${field} defaults`,
      );
    }
    for (const field of ['mb_marketing_date', 'mb_mailling_date', 'mb_sms_date', 'mb_thirdparty_date']) {
      assert.match(
        source,
        new RegExp(`\\$sungsan_member_value\\('${field}'\\)`),
        `register form should escape ${field}`,
      );
      assert.doesNotMatch(
        source,
        new RegExp(`\\.\\$member\\['${field}'\\]`),
        `register form should not concatenate raw ${field}`,
      );
    }
    assert.doesNotMatch(source, /echo \$member\['mb_id'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_certify'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_sex'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_email'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_zip1'\]\.\$member\['mb_zip2'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_signature'\]/);
    assert.doesNotMatch(source, /echo \$member\['mb_profile'\]/);
  });

  it('skips captcha only for authenticated member profile edits', () => {
    const registerForm = read('src/skin/member/sungsan/register_form.skin.php');
    const extend = read('src/extend/sungsan.php');

    assert.match(registerForm, /\$sungsan_register_requires_captcha = \$w === '';/);
    assert.match(registerForm, /<\?php if \(\$sungsan_register_requires_captcha\) \{ \?>\s*<div class="tbl_frm01 tbl_wrap register_form_inner">[\s\S]*?<\?php echo captcha_html\(\); \?>[\s\S]*?<\?php \} \?>/);
    assert.match(registerForm, /<\?php if \(\$sungsan_register_requires_captcha\) \{ echo chk_captcha_js\(\); \} \?>/);

    assert.match(extend, /function sungsan_skip_profile_edit_captcha\(\$captcha_failed, \$w\)/);
    assert.match(extend, /return \$w === 'u' \? false : \$captcha_failed;/);
    assert.match(extend, /add_replace\('register_member_chk_captcha', 'sungsan_skip_profile_edit_captcha', 10, 2\);/);
    assert.match(extend, /function sungsan_update_profile_password_after_member_edit\(\$mb_id, \$w\)/);
    assert.match(extend, /global \$g5, \$mb_password, \$mb_password_re;/);
    assert.match(extend, /get_session\('ss_mb_id'\)/);
    assert.match(extend, /hash_equals\(\$session_member_id, \$mb_id\)/);
    assert.match(extend, /\$password !== \$password_re \|\| strlen\(\$password\) < 3 \|\| strlen\(\$password\) > 20/);
    assert.match(extend, /set mb_password = '\{\$safe_password_hash\}' where mb_id = '\{\$safe_member_id\}'/);
    assert.match(extend, /add_event\('register_form_update_after', 'sungsan_update_profile_password_after_member_edit', 10, 2\);/);
  });

  it('normalizes optional registration consent values before rendering promotion controls', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    assert.match(source, /\$sungsan_member_raw = function \(\$field, \$default = ''\) use \(\$member\)/);
    assert.match(source, /\$sungsan_member_value = function \(\$field, \$default = ''\) use \(\$sungsan_member_raw\)/);

    for (const field of ['mb_marketing_agree', 'mb_mailling', 'mb_sms', 'mb_thirdparty_agree']) {
      assert.match(
        source,
        new RegExp(`name="${field}_default" value="<\\?php echo \\$sungsan_member_value\\('${field}'\\); \\?>"`),
        `register form should render ${field} defaults through the normalized member helper`,
      );
      assert.doesNotMatch(source, new RegExp(`\\$member\\['${field}'\\]`));
    }

    for (const field of ['mb_marketing_date', 'mb_mailling_date', 'mb_sms_date', 'mb_thirdparty_date']) {
      assert.match(source, new RegExp(`\\$sungsan_member_value\\('${field}'`));
      assert.doesNotMatch(source, new RegExp(`\\$member\\['${field}'\\]`));
    }
  });

  it('renders registration consent dates as semantic time values when present', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    assert.match(source, /\$sungsan_member_datetime_attr = function \(\$field\) use \(\$sungsan_member_raw\)/);
    assert.ok(source.includes("preg_match('/^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/', $value)"));

    const cases = [
      { variable: 'sungsan_marketing_date_attr', field: 'mb_marketing_date' },
      { variable: 'sungsan_mailling_date_attr', field: 'mb_mailling_date' },
      { variable: 'sungsan_sms_date_attr', field: 'mb_sms_date' },
      { variable: 'sungsan_thirdparty_date_attr', field: 'mb_thirdparty_date' },
    ];

    for (const { variable, field } of cases) {
      assert.match(source, new RegExp(`\\$${variable} = \\$sungsan_member_datetime_attr\\('${field}'\\);`));
      assert.match(
        source,
        new RegExp(`<time datetime="<\\?php echo get_text\\(\\$${variable}\\); \\?>"><\\?php echo \\$sungsan_member_value\\('${field}'\\); \\?><\\/time>`),
      );
    }

    assert.doesNotMatch(source, /echo "\([^"]*"\.\$sungsan_member_value\('mb_marketing_date'\)\."\)"/);
    assert.doesNotMatch(source, /echo "\([^"]*"\.\$sungsan_member_value\('mb_mailling_date'\)\."\)"/);
    assert.doesNotMatch(source, /echo "\([^"]*"\.\$sungsan_member_value\('mb_sms_date'\)\."\)"/);
    assert.doesNotMatch(source, /echo "\([^"]*"\.\$sungsan_member_value\('mb_thirdparty_date'\)\."\)"/);
  });

  it('escapes public member profile fields before rendering the profile popup', () => {
    const source = read('src/skin/member/sungsan/profile.skin.php');

    assert.match(source, /get_text\(\$profile_member_nick_text\)/);
    assert.match(source, /get_text\(\$profile_homepage_text\)/);
    assert.match(source, /get_text\(\$profile_homepage_url\)/);
    assert.match(source, /get_text\(\$profile_member_intro_text\)/);
    assert.match(source, /\$profile_member_id = isset\(\$mb\['mb_id'\]\) \? \$mb\['mb_id'\] : '';/);
    assert.match(source, /\$profile_member_level = isset\(\$mb\['mb_level'\]\) \? \(int\) \$mb\['mb_level'\] : 0;/);
    assert.match(source, /\$profile_member_point = isset\(\$mb\['mb_point'\]\) \? \(int\) \$mb\['mb_point'\] : 0;/);
    assert.match(source, /\$profile_viewer_level = isset\(\$member\['mb_level'\]\) \? \(int\) \$member\['mb_level'\] : 0;/);
    assert.match(source, /\$profile_member_join_date = isset\(\$mb\['mb_datetime'\]\) \? substr\(\$mb\['mb_datetime'\], 0, 10\) : '';/);
    assert.ok(source.includes("$profile_member_join_date_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}$/', $profile_member_join_date) ? $profile_member_join_date : '';"));
    assert.match(source, /\$profile_member_today_login = isset\(\$mb\['mb_today_login'\]\) \? \$mb\['mb_today_login'\] : '';/);
    assert.ok(source.includes("$profile_member_today_login_attr = ($profile_member_today_login !== '0000-00-00 00:00:00' && preg_match('/^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}$/', $profile_member_today_login)) ? str_replace(' ', 'T', $profile_member_today_login) : '';"));
    assert.match(source, /get_member_profile_img\(\$profile_member_id\)/);
    assert.match(source, /<td><\?php echo number_format\(\$profile_member_level\); \?><\/td>/);
    assert.match(source, /number_format\(\$profile_member_point\)/);
    assert.match(source, /<\?php if \(\$profile_can_view_activity_dates && \$profile_member_join_date_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$profile_member_join_date_attr\); \?>"><\?php echo get_text\(\$profile_member_join_date\); \?><\/time>/);
    assert.match(source, /<\?php if \(\$profile_can_view_activity_dates && \$profile_member_today_login_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$profile_member_today_login_attr\); \?>"><\?php echo get_text\(\$profile_member_today_login\); \?><\/time>/);
    assert.doesNotMatch(source, /\$profile_can_view_activity_dates \? get_text\(\$profile_member_join_date\)/);
    assert.doesNotMatch(source, /\$profile_can_view_activity_dates \? get_text\(\$profile_member_today_login\)/);
    assert.doesNotMatch(source, /echo \$mb_nick/);
    assert.doesNotMatch(source, /get_text\(\$mb_nick\)/);
    assert.doesNotMatch(source, /echo \$mb_homepage/);
    assert.doesNotMatch(source, /get_text\(\$mb_homepage\)/);
    assert.doesNotMatch(source, /echo \$mb_profile/);
    assert.doesNotMatch(source, /get_text\(\$mb_profile\)/);
    assert.doesNotMatch(source, /echo \$mb\['mb_level'\]/);
    assert.doesNotMatch(source, /<td><\?php echo \$profile_member_level; \?><\/td>/);
    assert.doesNotMatch(source, /get_member_profile_img\(\$mb\['mb_id'\]\)/);
  });

  it('normalizes profile nickname and intro text before rendering the profile popup', () => {
    const source = read('src/skin/member/sungsan/profile.skin.php');

    assert.match(source, /\$profile_member_nick_text = isset\(\$mb_nick\) \? \$mb_nick : \(isset\(\$mb\['mb_nick'\]\) \? \$mb\['mb_nick'\] : ''\);/);
    assert.match(source, /\$profile_member_intro_text = isset\(\$mb_profile\) \? \$mb_profile : \(isset\(\$mb\['mb_profile'\]\) \? \$mb\['mb_profile'\] : ''\);/);
    assert.match(source, /<\?php echo get_text\(\$profile_member_nick_text\); \?>\s*<\/div>/);
    assert.match(source, /<p><\?php echo get_text\(\$profile_member_intro_text\); \?><\/p>/);
    assert.doesNotMatch(source, /get_text\(\$mb_nick\)/);
    assert.doesNotMatch(source, /get_text\(\$mb_profile\)/);
  });

  it('limits profile homepage links to http and https URLs', () => {
    const source = read('src/skin/member/sungsan/profile.skin.php');

    assert.match(source, /\$profile_homepage_raw = isset\(\$mb\['mb_homepage'\]\) \? trim\(\$mb\['mb_homepage'\]\) : '';/);
    assert.match(source, /\$profile_homepage_scheme = parse_url\(\$profile_homepage_raw, PHP_URL_SCHEME\);/);
    assert.match(source, /in_array\(strtolower\(\(string\) \$profile_homepage_scheme\), array\('http', 'https'\), true\)/);
    assert.match(source, /\$profile_homepage_url = set_http\(\$profile_homepage_raw\);/);
    assert.match(source, /<\?php if \(\$profile_homepage_url !== ''\) \{/);
    assert.match(source, /href="<\?php echo get_text\(\$profile_homepage_url\); \?>"/);
    assert.doesNotMatch(source, /href="<\?php echo get_text\(set_http\(\$mb_homepage\)\); \?>"/);
  });

  it('renders profile homepage text from the normalized member homepage value', () => {
    const source = read('src/skin/member/sungsan/profile.skin.php');

    assert.match(source, /\$profile_homepage_text = \$profile_homepage_raw;/);
    assert.match(source, /<a href="<\?php echo get_text\(\$profile_homepage_url\); \?>" target="_blank" rel="noopener noreferrer"><\?php echo get_text\(\$profile_homepage_text\); \?><\/a>/);
    assert.doesNotMatch(source, /get_text\(\$mb_homepage\)/);
  });

  it('escapes form mail recipient details before rendering the popup', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');

    assert.match(source, /\$formmail_recipient_name = isset\(\$name\) \? \$name : '';/);
    assert.match(source, /\$formmail_recipient_email = isset\(\$email\) \? \$email : '';/);
    assert.match(source, /id="win_title"><\?php echo get_text\(\$formmail_recipient_name\); \?>/);
    assert.match(source, /name="to" value="<\?php echo get_text\(\$formmail_recipient_email\); \?>"/);
    assert.match(source, /\$formmail_member_nick = isset\(\$member\['mb_nick'\]\) \? \$member\['mb_nick'\] : '';/);
    assert.match(source, /\$formmail_member_email = isset\(\$member\['mb_email'\]\) \? \$member\['mb_email'\] : '';/);
    assert.match(source, /\$formmail_is_member = !empty\(\$is_member\);/);
    assert.match(source, /<\?php if \(\$formmail_is_member\) \{/);
    assert.match(source, /<\?php if \(!\$formmail_is_member\) \{/);
    assert.match(source, /name="fnick" value="<\?php echo get_text\(\$formmail_member_nick\); \?>"/);
    assert.match(source, /name="fmail" value="<\?php echo get_text\(\$formmail_member_email\); \?>"/);
    assert.doesNotMatch(source, /<\?php if \(\$is_member\) \{/);
    assert.doesNotMatch(source, /<\?php if \(!\$is_member\) \{/);
    assert.doesNotMatch(source, /echo\s+\$name(?:\s|\?>)/);
    assert.doesNotMatch(source, /echo\s+\$email(?:\s|\?>)/);
    assert.doesNotMatch(source, /get_text\(\$name\)/);
    assert.doesNotMatch(source, /get_text\(\$email\)/);
    assert.doesNotMatch(source, /get_text\(\$member\['mb_nick'\]\)/);
    assert.doesNotMatch(source, /get_text\(\$member\['mb_email'\]\)/);
    assert.doesNotMatch(source, /\sstyle=/);
  });

  it('focuses the visible guest sender name field before falling back to subject in the form mail popup', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');

    assert.match(source, /const senderNameField = document\.getElementById\('fnick'\);/);
    assert.match(source, /const subjectField = document\.fformmail\.subject;/);
    assert.match(source, /if \(senderNameField\) \{\s*senderNameField\.focus\(\);/);
    assert.match(source, /\} else if \(subjectField\) \{\s*subjectField\.focus\(\);/);
    assert.doesNotMatch(source, /with \(document\.fformmail\)/);
    assert.doesNotMatch(source, /typeof fname/);
    assert.doesNotMatch(source, /fname\.focus/);
  });

  it('escapes member confirmation form values before rendering the password confirmation screen', () => {
    const source = read('src/skin/member/sungsan/member_confirm.skin.php');

    assert.match(source, /\$member_confirm_raw_url = isset\(\$url\) \? trim\(\(string\) \$url\) : '';/);
    assert.ok(source.includes("$member_confirm_action_url = preg_match('/^\\/?\\w[\\w\\.\\/-]*$/', $member_confirm_raw_url) ? $member_confirm_raw_url : 'register_form.php';"));
    assert.match(source, /\$member_confirm_is_leave = \$member_confirm_action_url === 'member_leave\.php';/);
    assert.match(source, /<h1><\?php echo get_text\(\$g5\['title'\]\); \?><\/h1>/);
    assert.match(source, /action="<\?php echo get_text\(\$member_confirm_action_url\); \?>"/);
    assert.match(source, /\$member_confirm_mb_id = isset\(\$member\['mb_id'\]\) \? \$member\['mb_id'\] : '';/);
    assert.match(source, /name="mb_id" value="<\?php echo get_text\(\$member_confirm_mb_id\); \?>"/);
    assert.match(source, /id="mb_confirm_id"><\?php echo get_text\(\$member_confirm_mb_id\); \?><\/span>/);
    assert.doesNotMatch(source, /echo\s+\$g5\['title'\]/);
    assert.doesNotMatch(source, /echo\s+\$url(?:\s|\?>)/);
    assert.doesNotMatch(source, /action="<\?php echo get_text\(\$url\); \?>"/);
    assert.doesNotMatch(source, /\$url == 'member_leave\.php'/);
    assert.doesNotMatch(source, /get_text\(\$member\['mb_id'\]\)/);
  });

  it('escapes certification refresh hidden member values before rendering the form', () => {
    const source = read('src/skin/member/sungsan/member_cert_refresh.skin.php');

    assert.match(source, /action="<\?php echo get_text\(\$action_url\); \?>"/);
    assert.match(source, /name="w" value="<\?php echo get_text\(\$w\); \?>"/);
    assert.match(source, /name="url" value="<\?php echo get_text\(\$urlencode\); \?>"/);
    assert.match(source, /\$cert_refresh_member_value = function \(\$field, \$default = ''\) use \(\$member\)/);
    assert.match(source, /isset\(\$member\[\$field\]\) \? \$member\[\$field\] : \$default/);
    assert.match(source, /\$cert_refresh_member_dupinfo = isset\(\$member\['mb_dupinfo'\]\) \? \$member\['mb_dupinfo'\] : '';/);
    assert.match(source, /\$cert_refresh_requires_phone = empty\(\$cert_refresh_member_dupinfo\);/);
    assert.match(source, /<\?php echo \$cert_refresh_requires_phone \? ", [^"]+" : ""; \?>/);

    for (const field of ['mb_certify', 'mb_id', 'mb_hp', 'mb_name']) {
      assert.match(
        source,
        new RegExp(`name="${field === 'mb_certify' ? 'cert_type' : field}" value="<\\?php echo \\$cert_refresh_member_value\\('${field}'\\); \\?>"`),
        `certification refresh should escape ${field}`,
      );
      assert.doesNotMatch(
        source,
        new RegExp(`get_text\\(\\$member\\['${field}'\\]\\)`),
        `certification refresh should not read ${field} directly while rendering`,
      );
    }

    assert.doesNotMatch(source, /action="<\?php echo \$action_url/);
    assert.doesNotMatch(source, /name="w" value="<\?php echo \$w/);
    assert.doesNotMatch(source, /name="url" value="<\?php echo \$urlencode/);
    assert.doesNotMatch(source, /empty\(\$member\['mb_dupinfo'\]\)/);
  });

  it('renders certification refresh popup parameters as JSON string literals', () => {
    const source = read('src/skin/member/sungsan/member_cert_refresh.skin.php');

    assert.match(source, /\$cert_type_json = json_encode\(\$cert_type, JSON_UNESCAPED_SLASHES\);/);
    assert.match(source, /\$cert_url_json = json_encode\(\$cert_url, JSON_UNESCAPED_SLASHES\);/);
    assert.match(source, /certify_win_open\(<\?php echo \$cert_type_json; \?>, <\?php echo \$cert_url_json; \?> \+ params\);/);
    assert.doesNotMatch(source, /certify_win_open\("<\?php echo \$cert_type; \?>", "<\?php echo \$cert_url; \?>" \+ params\);/);
  });

  it('renders member account certification popup parameters as JSON string literals', () => {
    const files = [
      'src/skin/member/sungsan/password_lost.skin.php',
      'src/skin/member/sungsan/register_form.skin.php',
    ];

    for (const file of files) {
      const source = read(file);

      assert.match(source, /\$cert_type_json = json_encode\(\$cert_type, JSON_UNESCAPED_SLASHES\);/, `${file} should encode cert type`);
      assert.match(source, /\$cert_url_json = json_encode\(\$cert_url, JSON_UNESCAPED_SLASHES\);/, `${file} should encode cert URL`);
      assert.match(
        source,
        /certify_win_open\(<\?php echo \$cert_type_json; \?>, <\?php echo \$cert_url_json; \?> \+ params\);/,
        `${file} should render encoded popup parameters`,
      );
      assert.doesNotMatch(
        source,
        /certify_win_open\("<\?php echo \$cert_type; \?>", "<\?php echo \$cert_url; \?>"\s*\+\s*params\);/,
        `${file} should not echo raw popup parameters`,
      );
    }
  });

  it('initializes certification popup parameters before provider switches', () => {
    const files = [
      'src/skin/member/sungsan/member_cert_refresh.skin.php',
      'src/skin/member/sungsan/password_lost.skin.php',
      'src/skin/member/sungsan/register_form.skin.php',
    ];

    for (const file of files) {
      const source = read(file);

      assert.match(
        source,
        /\$cert_type = '';\s*\$cert_url = '';\s*switch\s*\(\$config\['cf_cert_hp'\]\)/,
        `${file} should define cert parameters before switch`,
      );
    }
  });

  it('escapes member input form actions and values before rendering account utility screens', () => {
    const cases = [
      {
        file: 'src/skin/member/sungsan/login.skin.php',
        expected: [/action="<\?php echo get_text\(\$login_action_url\); \?>"/],
        forbidden: [/action="<\?php echo \$login_action_url/],
      },
      {
        file: 'src/skin/member/sungsan/register_form.skin.php',
        expected: [/action="<\?php echo get_text\(\$register_action_url\); \?>"/],
        forbidden: [/action="<\?php echo \$register_action_url/],
      },
      {
        file: 'src/skin/member/sungsan/password_lost.skin.php',
        expected: [/action="<\?php echo get_text\(\$action_url\); \?>"/],
        forbidden: [/action="<\?php echo \$action_url/],
      },
      {
        file: 'src/skin/member/sungsan/password_reset.skin.php',
        expected: [/action="<\?php echo get_text\(\$action_url\); \?>"/],
        forbidden: [/action="<\?php echo \$action_url/],
      },
      {
        file: 'src/skin/member/sungsan/password.skin.php',
        expected: [
          /<h1><\?php echo get_text\(\$g5\['title'\]\); \?><\/h1>/,
          /action="<\?php echo get_text\(\$sungsan_password_action\); \?>"/,
        ],
        forbidden: [/<h1><\?php echo \$g5\['title'\]/, /action="<\?php echo \$action/, /action="<\?php echo get_text\(\$action\); \?>"/],
      },
      {
        file: 'src/skin/member/sungsan/memo_form.skin.php',
        expected: [
          /action="<\?php echo get_text\(\$memo_form_action_url\); \?>"/,
          /\$memo_send_point = isset\(\$config\['cf_memo_send_point'\]\) \? \(int\) \$config\['cf_memo_send_point'\] : 0;/,
          /name="me_recv_mb_id" value="<\?php echo get_text\(\$memo_form_recipient_id\); \?>"/,
          /if \(\$memo_send_point > 0\)/,
          /number_format\(\$memo_send_point\)/,
          /<textarea name="me_memo" id="me_memo" required class="required"><\?php echo get_text\(\$memo_form_content\); \?><\/textarea>/,
        ],
        forbidden: [
          /action="<\?php echo \$memo_action_url/,
          /get_text\(\$memo_action_url\)/,
          /if \(\$config\['cf_memo_send_point'\]\)/,
          /name="me_recv_mb_id" value="<\?php echo \$me_recv_mb_id/,
          /get_text\(\$me_recv_mb_id\)/,
          /number_format\(\$config\['cf_memo_send_point'\]\)/,
          /<textarea name="me_memo" id="me_memo" required class="required"><\?php echo \$content/,
          /get_text\(\$content\)/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/formmail.skin.php',
        expected: [
          /\$formmail_action_url = '\.\/formmail_send\.php';/,
          /action="<\?php echo get_text\(\$formmail_action_url\); \?>"/,
        ],
        forbidden: [/action="\.\/formmail_send\.php"/],
      },
      {
        file: 'src/skin/member/sungsan/scrap_popin.skin.php',
        expected: [
          /\$scrap_popin_action_url = '\.\/scrap_popin_update\.php';/,
          /action="<\?php echo get_text\(\$scrap_popin_action_url\); \?>"/,
          /name="bo_table" value="<\?php echo get_text\(\$scrap_popin_board_id\); \?>"/,
          /name="wr_id" value="<\?php echo \(int\) \$scrap_popin_wr_id; \?>"/,
          /\$scrap_popin_subject = isset\(\$write\['wr_subject'\]\) \? \$write\['wr_subject'\] : '';/,
          /<\?php echo get_text\(cut_str\(\$scrap_popin_subject, 255\)\) \?>/,
        ],
        forbidden: [
          /name="bo_table" value="<\?php echo \$bo_table/,
          /name="bo_table" value="<\?php echo get_text\(\$bo_table\); \?>"/,
          /name="wr_id" value="<\?php echo \$wr_id/,
          /name="wr_id" value="<\?php echo get_text\(\$wr_id\); \?>"/,
          /cut_str\(\$write\['wr_subject'\]/,
          /action="\.\/scrap_popin_update\.php"/,
        ],
      },
    ];

    for (const { file, expected, forbidden } of cases) {
      const source = read(file);

      for (const pattern of expected) {
        assert.match(source, pattern, `${file} should render escaped form values`);
      }

      for (const pattern of forbidden) {
        assert.doesNotMatch(source, pattern, `${file} should not render raw form values`);
      }
    }
  });

  it('normalizes memo compose action recipient and content before rendering', () => {
    const source = read('src/skin/member/sungsan/memo_form.skin.php');

    assert.match(source, /\$memo_form_action_url = isset\(\$memo_action_url\) \? \$memo_action_url : '\.\/memo_form_update\.php';/);
    assert.match(source, /\$memo_form_recipient_id = isset\(\$me_recv_mb_id\) \? \$me_recv_mb_id : '';/);
    assert.match(source, /\$memo_form_content = isset\(\$content\) \? \$content : '';/);
    assert.match(source, /action="<\?php echo get_text\(\$memo_form_action_url\); \?>"/);
    assert.match(source, /name="me_recv_mb_id" value="<\?php echo get_text\(\$memo_form_recipient_id\); \?>"/);
    assert.match(source, /<textarea name="me_memo" id="me_memo" required class="required"><\?php echo get_text\(\$memo_form_content\); \?><\/textarea>/);
    assert.doesNotMatch(source, /get_text\(\$memo_action_url\)/);
    assert.doesNotMatch(source, /get_text\(\$me_recv_mb_id\)/);
    assert.doesNotMatch(source, /get_text\(\$content\)/);
  });

  it('normalizes memo popup tab links before rendering', () => {
    const files = [
      'src/skin/member/sungsan/memo.skin.php',
      'src/skin/member/sungsan/memo_view.skin.php',
      'src/skin/member/sungsan/memo_form.skin.php',
    ];

    for (const file of files) {
      const source = read(file);

      assert.match(source, /\$memo_recv_href = '\.\/memo\.php\?kind=recv';/, `${file} should normalize the received memo tab URL`);
      assert.match(source, /\$memo_send_href = '\.\/memo\.php\?kind=send';/, `${file} should normalize the sent memo tab URL`);
      assert.match(source, /\$memo_write_href = '\.\/memo_form\.php';/, `${file} should normalize the compose memo tab URL`);
      assert.match(source, /href="<\?php echo get_text\(\$memo_recv_href\); \?>"/, `${file} should escape the received memo tab URL`);
      assert.match(source, /href="<\?php echo get_text\(\$memo_send_href\); \?>"/, `${file} should escape the sent memo tab URL`);
      assert.match(source, /href="<\?php echo get_text\(\$memo_write_href\); \?>"/, `${file} should escape the compose memo tab URL`);
      assert.doesNotMatch(source, /href="\.\/memo\.php\?kind=recv"/, `${file} should not render the received memo URL literally`);
      assert.doesNotMatch(source, /href="\.\/memo\.php\?kind=send"/, `${file} should not render the sent memo URL literally`);
      assert.doesNotMatch(source, /href="\.\/memo_form\.php"/, `${file} should not render the compose memo URL literally`);
    }
  });

  it('normalizes memo list kind count and pagination before rendering', () => {
    const source = read('src/skin/member/sungsan/memo.skin.php');

    assert.match(source, /\$memo_current_kind = \(isset\(\$kind\) && \$kind === 'send'\) \? 'send' : 'recv';/);
    assert.match(source, /\$memo_rows = \(isset\(\$list\) && is_array\(\$list\)\) \? \$list : array\(\);/);
    assert.match(source, /\$memo_total_count = isset\(\$total_count\) \? \(int\) \$total_count : 0;/);
    assert.match(source, /\$memo_write_pages = isset\(\$write_pages\) \? \$write_pages : '';/);
    assert.match(source, /<li class="<\?php if \(\$memo_current_kind == 'recv'\) \{  \?>selected<\?php \}  \?>"/);
    assert.match(source, /<li class="<\?php if \(\$memo_current_kind == 'send'\) \{  \?>selected<\?php \}  \?>"/);
    assert.match(source, /<\?php if \(\$memo_write_pages !== ''\) \{ echo \$memo_write_pages; \} \?>/);
    assert.match(source, /for \(\$i=0; \$i<count\(\$memo_rows\); \$i\+\+\)/);
    assert.match(source, /\$memo_row = \$memo_rows\[\$i\];/);
    assert.match(source, /if \(count\(\$memo_rows\) === 0\)/);
    assert.doesNotMatch(source, /get_text\(\$kind_title\)/);
    assert.doesNotMatch(source, /number_format\(\(int\) \$total_count\)/);
    assert.doesNotMatch(source, /if \(\$kind == 'recv'\)/);
    assert.doesNotMatch(source, /if \(\$kind == 'send'\)/);
    assert.doesNotMatch(source, /echo \$write_pages/);
    assert.doesNotMatch(source, /count\(\$list\)/);
    assert.doesNotMatch(source, /\$list\[\$i\]/);
  });

  it('normalizes memo detail navigation before rendering', () => {
    const source = read('src/skin/member/sungsan/memo_view.skin.php');

    assert.match(source, /\$memo_current_kind = \(isset\(\$kind\) && \$kind === 'send'\) \? 'send' : 'recv';/);
    assert.match(source, /\$memo_list_href = isset\(\$list_link\) \? \$list_link : '\.\/memo\.php\?kind='.\$memo_current_kind;/);
    assert.match(source, /\$memo_delete_href = isset\(\$del_link\) \? \$del_link : '';/);
    assert.match(source, /\$memo_prev_href = isset\(\$prev_link\) \? \$prev_link : '';/);
    assert.match(source, /\$memo_next_href = isset\(\$next_link\) \? \$next_link : '';/);
    assert.match(source, /\$memo_sender_sideview = get_sideview\(get_text\(\$memo_sender_id\), get_text\(\$memo_sender_nick\), get_text\(\$memo_sender_email\), get_text\(\$memo_sender_homepage\)\);/);
    assert.match(source, /<li class="memo_view_nick"><\?php echo \$memo_sender_sideview; \?><\/li>/);
    assert.match(source, /href="<\?php echo get_text\(\$memo_list_href\); \?>"/);
    assert.match(source, /href="<\?php echo get_text\(\$memo_delete_href\); \?>"/);
    assert.match(source, /<\?php if\(\$memo_prev_href !== ''\) \{  \?>/);
    assert.match(source, /href="<\?php echo get_text\(\$memo_prev_href\); \?>"/);
    assert.match(source, /<\?php if\(\$memo_next_href !== ''\) \{  \?>/);
    assert.match(source, /href="<\?php echo get_text\(\$memo_next_href\); \?>"/);
    assert.doesNotMatch(source, /\$nick = get_sideview/);
    assert.doesNotMatch(source, /echo \$nick/);
    assert.doesNotMatch(source, /get_text\(\$list_link\)/);
    assert.doesNotMatch(source, /get_text\(\$del_link\)/);
    assert.doesNotMatch(source, /get_text\(\$prev_link\)/);
    assert.doesNotMatch(source, /get_text\(\$next_link\)/);
  });

  it('normalizes password reset account identifiers before rendering the reset form', () => {
    const source = read('src/skin/member/sungsan/password_reset.skin.php');

    assert.match(source, /\$password_reset_mb_id = isset\(\$mb_id\) \? \$mb_id : \(isset\(\$mb\['mb_id'\]\) \? \$mb\['mb_id'\] : ''\);/);
    assert.doesNotMatch(source, /get_text\(\$_POST\['mb_id'\]\)/);
  });

  it('starts password recovery with a visible popup heading before recovery forms', () => {
    const source = read('src/skin/member/sungsan/password_lost.skin.php');
    const css = read('src/skin/member/sungsan/style.css');
    const headingIndex = source.indexOf('<h1 id="win_title">');
    const formIndex = source.indexOf('<form name="fpasswordlost"');

    assert.ok(headingIndex > -1, 'password recovery should render a visible popup heading');
    assert.ok(formIndex > -1, 'password recovery should render the email recovery form');
    assert.ok(headingIndex < formIndex, 'password recovery heading should appear before recovery forms');
    assert.match(css, /\.new_win_con h1,\s*\n\.new_win_con h3/);
    assert.match(css, /#find_info \.new_win_con\s*\{[\s\S]*?width: min\(100% - 32px, 420px\);/);
    assert.match(css, /#find_info \.new_win_con\s*\{[\s\S]*?margin: clamp\(32px, 7vh, 72px\) auto;/);
    assert.match(css, /#find_info #win_title\s*\{[\s\S]*?box-shadow: none;/);
    assert.match(css, /#find_info #captcha\s*\{[\s\S]*?flex-wrap: wrap;/);
    assert.match(css, /#find_info #captcha input\s*\{[\s\S]*?flex: 1 1 130px;/);
    assert.match(css, /#find_info \.win_btn \.btn_submit\s*\{[\s\S]*?width: 100%;/);
  });

  it('escapes member popup list and detail values before rendering community utilities', () => {
    const cases = [
      {
        file: 'src/skin/member/sungsan/memo.skin.php',
        expected: [
          /<\?php echo get_text\(\$g5\['title'\]\); \?>/,
          /\$memo_current_kind = \(isset\(\$kind\) && \$kind === 'send'\) \? 'send' : 'recv';/,
          /[\s\S]*/,
          /\$memo_total_count = isset\(\$total_count\) \? \(int\) \$total_count : 0;/,
          /\$memo_write_pages = isset\(\$write_pages\) \? \$write_pages : '';/,
          /<\?php echo get_text\(\$memo_kind_title\); \?>/,
          /<\?php echo number_format\(\$memo_total_count\); \?>/,
          /\$memo_row = \$memo_rows\[\$i\];/,
          /\$memo_read_datetime = isset\(\$memo_row\['me_read_datetime'\]\) \? \$memo_row\['me_read_datetime'\] : '';/,
          /\$memo_body = isset\(\$memo_row\['me_memo'\]\) \? \$memo_row\['me_memo'\] : '';/,
          /\$memo_member_id = isset\(\$memo_row\['mb_id'\]\) \? \$memo_row\['mb_id'\] : '';/,
          /\$memo_name = isset\(\$memo_row\['name'\]\) \? \$memo_row\['name'\] : '';/,
          /\$memo_send_datetime = isset\(\$memo_row\['send_datetime'\]\) \? \$memo_row\['send_datetime'\] : '';/,
          /\$memo_view_href = isset\(\$memo_row\['view_href'\]\) \? \$memo_row\['view_href'\] : '';/,
          /\$memo_del_href = isset\(\$memo_row\['del_href'\]\) \? \$memo_row\['del_href'\] : '';/,
          /get_member_profile_img\(\$memo_member_id\)/,
          /get_text\(strip_tags\(\$memo_name\)\)/,
          /get_text\(\$memo_send_datetime\)/,
          /href="<\?php echo get_text\(\$memo_view_href\); \?>"/,
          /<\?php echo get_text\(\$memo_preview\); \?>/,
          /href="<\?php echo get_text\(\$memo_del_href\); \?>"/,
          /\$memo_retention_days = isset\(\$config\['cf_memo_del'\]\) \? \(int\) \$config\['cf_memo_del'\] : 0;/,
          /number_format\(\$memo_retention_days\)/,
        ],
        forbidden: [
          /echo \$g5\['title'\]/,
          /echo \$kind_title/,
          /get_text\(\$kind_title\)/,
          /echo \$total_count/,
          /number_format\(\(int\) \$total_count\)/,
          /if \(\$kind == 'recv'\)/,
          /if \(\$kind == 'send'\)/,
          /echo \$write_pages/,
          /substr\(\$list\[\$i\]\['me_read_datetime'\]/,
          /strip_tags\(\$list\[\$i\]\['me_memo'\]\)/,
          /get_member_profile_img\(\$list\[\$i\]\['mb_id'\]\)/,
          /echo \$list\[\$i\]\['name'\]/,
          /get_text\(strip_tags\(\$list\[\$i\]\['name'\]\)\)/,
          /echo \$list\[\$i\]\['send_datetime'\]/,
          /get_text\(\$list\[\$i\]\['send_datetime'\]\)/,
          /href="<\?php echo \$list\[\$i\]\['view_href'\]/,
          /href="<\?php echo get_text\(\$list\[\$i\]\['view_href'\]\); \?>"/,
          /echo \$memo_preview/,
          /href="<\?php echo \$list\[\$i\]\['del_href'\]/,
          /href="<\?php echo get_text\(\$list\[\$i\]\['del_href'\]\); \?>"/,
          /echo \$config\['cf_memo_del'\]/,
          /number_format\(\(int\) \$config\['cf_memo_del'\]\)/,
          /\$memo_row = isset\(\$list\[\$i\]\) \? \$list\[\$i\] : array\(\);/,
          /count\(\$list\)/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/memo_view.skin.php',
        expected: [
          /<h1 id="win_title"><\?php echo get_text\(\$g5\['title'\]\); \?><\/h1>/,
          /<\?php echo get_text\(\$kind_date\); \?>/,
          /\$memo_sender_id = isset\(\$mb\['mb_id'\]\) \? \$mb\['mb_id'\] : '';/,
          /\$memo_sender_nick = isset\(\$mb\['mb_nick'\]\) \? \$mb\['mb_nick'\] : '';/,
          /\$memo_sender_email = isset\(\$mb\['mb_email'\]\) \? \$mb\['mb_email'\] : '';/,
          /\$memo_sender_homepage = isset\(\$mb\['mb_homepage'\]\) \? \$mb\['mb_homepage'\] : '';/,
          /\$memo_sent_at = isset\(\$memo\['me_send_datetime'\]\) \? \$memo\['me_send_datetime'\] : '';/,
          /\$memo_body = isset\(\$memo\['me_memo'\]\) \? \$memo\['me_memo'\] : '';/,
          /\$memo_id = isset\(\$memo\['me_id'\]\) \? \(int\) \$memo\['me_id'\] : 0;/,
          /\$memo_current_kind = \(isset\(\$kind\) && \$kind === 'send'\) \? 'send' : 'recv';/,
          /\$memo_list_href = isset\(\$list_link\) \? \$list_link : '\.\/memo\.php\?kind='.\$memo_current_kind;/,
          /\$memo_delete_href = isset\(\$del_link\) \? \$del_link : '';/,
          /\$memo_prev_href = isset\(\$prev_link\) \? \$prev_link : '';/,
          /\$memo_next_href = isset\(\$next_link\) \? \$next_link : '';/,
          /\$memo_reply_href = '\.\/memo_form\.php\?me_recv_mb_id='\.urlencode\(\$memo_sender_id\)\.'&amp;me_id='.\$memo_id;/,
          /\$memo_sender_sideview = get_sideview\(get_text\(\$memo_sender_id\), get_text\(\$memo_sender_nick\), get_text\(\$memo_sender_email\), get_text\(\$memo_sender_homepage\)\);/,
          /get_member_profile_img\(\$memo_sender_id\)/,
          /<li class="memo_view_nick"><\?php echo \$memo_sender_sideview; \?><\/li>/,
          /<\?php echo get_text\(\$memo_sent_at\); \?>/,
          /href="<\?php echo get_text\(\$memo_list_href\); \?>"/,
          /href="<\?php echo get_text\(\$memo_delete_href\); \?>"/,
          /href="<\?php echo get_text\(\$memo_prev_href\); \?>"/,
          /href="<\?php echo get_text\(\$memo_next_href\); \?>"/,
          /conv_content\(\$memo_body, 0\)/,
          /href="<\?php echo get_text\(\$memo_reply_href\); \?>"/,
        ],
        forbidden: [
          /echo \$g5\['title'\]/,
          /echo \$kind_date/,
          /echo \$memo\['me_send_datetime'\]/,
          /get_text\(\$memo\['me_send_datetime'\]\)/,
          /conv_content\(\$memo\['me_memo'\], 0\)/,
          /get_member_profile_img\(\$mb\['mb_id'\]\)/,
          /href="<\?php echo \$list_link/,
          /get_text\(\$list_link\)/,
          /href="<\?php echo \$del_link/,
          /get_text\(\$del_link\)/,
          /href="<\?php echo \$prev_link/,
          /get_text\(\$prev_link\)/,
          /href="<\?php echo \$next_link/,
          /get_text\(\$next_link\)/,
          /me_recv_mb_id=<\?php echo get_text\(\$memo_sender_id\); \?>&amp;me_id=<\?php echo \$memo_id; \?>/,
          /me_recv_mb_id=<\?php echo \$mb\['mb_id'\]/,
          /me_recv_mb_id=<\?php echo get_text\(\$mb\['mb_id'\]\); \?>&amp;me_id=<\?php echo \(int\) \$memo\['me_id'\]; \?>/,
          /\$nick = get_sideview/,
          /echo \$nick/,
          /get_sideview\(\$mb\['mb_id'\], \$mb\['mb_nick'\], \$mb\['mb_email'\], \$mb\['mb_homepage'\]\)/,
          /get_sideview\(get_text\(\$mb\['mb_id'\]\), get_text\(\$mb\['mb_nick'\]\), get_text\(\$mb\['mb_email'\]\), get_text\(\$mb\['mb_homepage'\]\)\)/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/point.skin.php',
        expected: [
          /<h1 id="win_title"><\?php echo get_text\(\$g5\['title'\]\); \?><\/h1>/,
          /<\?php echo get_text\(\$po_content\); \?>/,
          /<\?php echo get_text\(\$row_datetime\); \?>/,
          /[\s\S]*/,
          /: get_text\(\$row_expire_date\); \?><\/time>/,
        ],
        forbidden: [
          /echo \$g5\['title'\]/,
          /echo \$po_content/,
          /echo \$row\['po_datetime'\]/,
          /get_text\(\$row\['po_datetime'\]\)/,
          /echo substr\(str_replace\('-', '', \$row\['po_expire_date'\]\), 2\)/,
          /get_text\(substr\(str_replace\('-', '', \$row\['po_expire_date'\]\), 2\)\)/,
          /: \$row\['po_expire_date'\]/,
          /: get_text\(\$row\['po_expire_date'\]\)/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/scrap.skin.php',
        expected: [
          /<h1 id="win_title"><\?php echo get_text\(\$scrap_title\); \?><\/h1>/,
          /\$scrap_row = \$scrap_rows\[\$i\];/,
          /\$scrap_post_href = isset\(\$scrap_row\['opener_href_wr_id'\]\) \? \$scrap_row\['opener_href_wr_id'\] : '';/,
          /\$scrap_subject = isset\(\$scrap_row\['subject'\]\) \? \$scrap_row\['subject'\] : '';/,
          /\$scrap_board_href = isset\(\$scrap_row\['opener_href'\]\) \? \$scrap_row\['opener_href'\] : '';/,
          /\$scrap_board_subject = isset\(\$scrap_row\['bo_subject'\]\) \? \$scrap_row\['bo_subject'\] : '';/,
          /\$scrap_datetime = isset\(\$scrap_row\['ms_datetime'\]\) \? \$scrap_row\['ms_datetime'\] : '';/,
          /\$scrap_del_href = isset\(\$scrap_row\['del_href'\]\) \? \$scrap_row\['del_href'\] : '';/,
          /\$scrap_paging_pages = isset\(\$config\['cf_write_pages'\]\) \? \(int\) \$config\['cf_write_pages'\] : 0;/,
          /\$scrap_paging_page = isset\(\$page\) \? \(int\) \$page : 1;/,
          /\$scrap_paging_total = isset\(\$total_page\) \? \(int\) \$total_page : 1;/,
          /\$scrap_paging_qstr = isset\(\$qstr\) \? get_text\(\$qstr\) : '';/,
          /\$scrap_paging_url = '\?'\.\(\$scrap_paging_qstr !== '' \? \$scrap_paging_qstr\.'&amp;page=' : 'page='\);/,
          /href="<\?php echo get_text\(\$scrap_post_href\); \?>"/,
          /class="scrap_tit" target="_blank" rel="noopener noreferrer"/,
          /onclick="return sungsanOpenScrapLink\(this\);"/,
          /<\?php echo get_text\(\$scrap_subject\); \?>/,
          /href="<\?php echo get_text\(\$scrap_board_href\); \?>"/,
          /class="scrap_cate" target="_blank" rel="noopener noreferrer"/,
          /<\?php echo get_text\(\$scrap_board_subject\); \?>/,
          /<\?php echo get_text\(\$scrap_datetime\); \?>/,
          /href="<\?php echo get_text\(\$scrap_del_href\); \?>"/,
          /get_paging\(\$scrap_paging_pages, \$scrap_paging_page, \$scrap_paging_total, \$scrap_paging_url\)/,
        ],
        forbidden: [
          /echo \$g5\['title'\]/,
          /get_text\(\$g5\['title'\]\)/,
          /\$scrap_row = isset\(\$list\[\$i\]\) \? \$list\[\$i\] : array\(\);/,
          /href="<\?php echo \$list\[\$i\]\['opener_href_wr_id'\]/,
          /href="<\?php echo get_text\(\$list\[\$i\]\['opener_href_wr_id'\]\); \?>"/,
          /opener\.document\.location\.href='<\?php echo \$list\[\$i\]\['opener_href_wr_id'\]/,
          /onclick="opener\.document\.location\.href=this\.href; return false;"/,
          /echo \$list\[\$i\]\['subject'\]/,
          /get_text\(\$list\[\$i\]\['subject'\]\)/,
          /href="<\?php echo \$list\[\$i\]\['opener_href'\]/,
          /href="<\?php echo get_text\(\$list\[\$i\]\['opener_href'\]\); \?>"/,
          /echo \$list\[\$i\]\['bo_subject'\]/,
          /get_text\(\$list\[\$i\]\['bo_subject'\]\)/,
          /echo \$list\[\$i\]\['ms_datetime'\]/,
          /get_text\(\$list\[\$i\]\['ms_datetime'\]\)/,
          /href="<\?php echo \$list\[\$i\]\['del_href'\]/,
          /href="<\?php echo get_text\(\$list\[\$i\]\['del_href'\]\); \?>"/,
          /get_paging\(\$config\['cf_write_pages'\], \$page, \$total_page, "\?\$qstr&amp;page="\)/,
          /count\(\$list\)/,
        ],
      },
    ];

    for (const { file, expected, forbidden } of cases) {
      const source = read(file);

      for (const pattern of expected) {
        assert.match(source, pattern, `${file} should render escaped popup values`);
      }

      for (const pattern of forbidden) {
        assert.doesNotMatch(source, pattern, `${file} should not render raw popup values`);
      }
    }
  });

  it('normalizes point values before rendering the point popup', () => {
    const source = read('src/skin/member/sungsan/point.skin.php');

    assert.match(source, /\$member_point = isset\(\$member\['mb_point'\]\) \? \(int\) \$member\['mb_point'\] : 0;/);
    assert.match(source, /number_format\(\$member_point\)/);
    assert.match(source, /\$row_point = isset\(\$row\['po_point'\]\) \? \(int\) \$row\['po_point'\] : 0;/);
    assert.match(source, /\$row_content = isset\(\$row\['po_content'\]\) \? \$row\['po_content'\] : '';/);
    assert.match(source, /\$row_expired = isset\(\$row\['po_expired'\]\) \? \(int\) \$row\['po_expired'\] : 0;/);
    assert.match(source, /\$row_datetime = isset\(\$row\['po_datetime'\]\) \? \$row\['po_datetime'\] : '';/);
    assert.match(source, /\$row_expire_date = isset\(\$row\['po_expire_date'\]\) \? \$row\['po_expire_date'\] : '';/);
    assert.match(source, /if \(\$row_point > 0\)/);
    assert.match(source, /\$point1 = '\+' \.number_format\(\$row_point\);/);
    assert.match(source, /\$sum_point1 \+= \$row_point;/);
    assert.match(source, /\$point2 = number_format\(\$row_point\);/);
    assert.match(source, /\$sum_point2 \+= \$row_point;/);
    assert.match(source, /\$point_value = \$point1 \?: \$point2;/);
    assert.match(source, /\$po_content = \$row_content;/);
    assert.match(source, /if\(\$row_expired == 1\)/);
    assert.match(source, /get_text\(\$row_datetime\)/);
    assert.match(source, /get_text\(substr\(str_replace\('-', '', \$row_expire_date\), 2\)\)/);
    assert.match(source, /\$row_expire_date_attr = \(\$row_expire_date !== '' && \$row_expire_date !== '9999-12-31'\) \? \$row_expire_date : '';/);
    assert.match(source, /get_text\(\$row_expire_date\)/);
    assert.match(source, /<span class="point_num"><\?php echo get_text\(\$point_value\); \?><\/span>/);
    assert.match(source, /<span><\?php echo get_text\(\$sum_point1\); \?><\/span>/);
    assert.match(source, /<span><\?php echo get_text\(\$sum_point2\); \?><\/span>/);
    assert.match(source, /\$point_paging_pages = G5_IS_MOBILE \? \(int\) \$config\['cf_mobile_pages'\] : \(int\) \$config\['cf_write_pages'\];/);
    assert.match(source, /\$point_paging_page = isset\(\$page\) \? \(int\) \$page : 1;/);
    assert.match(source, /\$point_paging_total = isset\(\$total_page\) \? \(int\) \$total_page : 1;/);
    assert.match(source, /\$point_paging_script = G5_BBS_URL\.'\/point\.php';/);
    assert.match(source, /\$point_paging_qstr = isset\(\$qstr\) \? get_text\(\$qstr\) : '';/);
    assert.match(source, /\$point_paging_query = \$point_paging_qstr !== '' \? \$point_paging_qstr\.'&amp;page=' : 'page=';/);
    assert.match(source, /\$point_paging_url = \$point_paging_script\.'\?'\.\$point_paging_query;/);
    assert.match(source, /get_paging\(\$point_paging_pages, \$point_paging_page, \$point_paging_total, \$point_paging_url\)/);
    assert.doesNotMatch(source, /number_format\(\$member\['mb_point'\]\)/);
    assert.doesNotMatch(source, /\$member_point = \(int\) \$member\['mb_point'\];/);
    assert.doesNotMatch(source, /\$row_point = \(int\) \$row\['po_point'\];/);
    assert.doesNotMatch(source, /\$row\['po_point'\] > 0/);
    assert.doesNotMatch(source, /\$po_content = \$row\['po_content'\];/);
    assert.doesNotMatch(source, /get_text\(\$row\['po_datetime'\]\)/);
    assert.doesNotMatch(source, /\$row\['po_expire_date'\] == '9999-12-31'/);
    assert.doesNotMatch(source, /echo \$sum_point1/);
    assert.doesNotMatch(source, /echo \$sum_point2/);
    assert.doesNotMatch(source, /\$point_paging_query = isset\(\$qstr\) && \$qstr !== '' \? \$qstr\.'&amp;page=' : 'page=';/);
    assert.doesNotMatch(source, /\$_SERVER\['SCRIPT_NAME'\]/);
    assert.doesNotMatch(source, /get_paging\(G5_IS_MOBILE \? \$config\['cf_mobile_pages'\] : \$config\['cf_write_pages'\], \$page, \$total_page, \$_SERVER\['SCRIPT_NAME'\]\.'\?'\.\$qstr\.'&amp;page='\)/);
  });

  it('renders point popup transaction dates as semantic time elements', () => {
    const source = read('src/skin/member/sungsan/point.skin.php');

    assert.match(source, /\$row_datetime_attr = \$row_datetime !== '' \? str_replace\(' ', 'T', \$row_datetime\) : '';/);
    assert.match(source, /<time class="point_date1" datetime="<\?php echo get_text\(\$row_datetime_attr\); \?>"><i class="fa fa-clock-o" aria-hidden="true"><\/i> <\?php echo get_text\(\$row_datetime\); \?><\/time>/);
    assert.doesNotMatch(source, /<span class="point_date1">/);
  });

  it('renders point popup expiry dates as semantic time elements when present', () => {
    const source = read('src/skin/member/sungsan/point.skin.php');

    assert.match(source, /\$row_expire_date_attr = \(\$row_expire_date !== '' && \$row_expire_date !== '9999-12-31'\) \? \$row_expire_date : '';/);
    assert.match(source, /<\?php \} else \{ \?>&nbsp;<\?php \} \?>/);
    assert.doesNotMatch(source, /\$row_expire_date == '9999-12-31' \? '&nbsp;' : get_text\(\$row_expire_date\)/);
  });

  it('renders member utility dates as semantic time elements', () => {
    const memo = read('src/skin/member/sungsan/memo.skin.php');
    const memoView = read('src/skin/member/sungsan/memo_view.skin.php');
    const scrap = read('src/skin/member/sungsan/scrap.skin.php');

    assert.match(memo, /\$memo_send_datetime_attr = \$memo_send_datetime !== '' \? str_replace\(' ', 'T', \$memo_send_datetime\) : '';/);
    assert.match(memo, /<time class="memo_datetime" datetime="<\?php echo get_text\(\$memo_send_datetime_attr\); \?>"><i class="fa fa-clock-o" aria-hidden="true"><\/i> <\?php echo get_text\(\$memo_send_datetime\); \?><\/time>/);
    assert.doesNotMatch(memo, /<span class="memo_datetime">/);

    assert.match(memoView, /\$memo_sent_at_attr = \$memo_sent_at !== '' \? str_replace\(' ', 'T', \$memo_sent_at\) : '';/);
    assert.match(memoView, /<time datetime="<\?php echo get_text\(\$memo_sent_at_attr\); \?>"><i class="fa fa-clock-o" aria-hidden="true"><\/i> <\?php echo get_text\(\$memo_sent_at\); \?><\/time>/);

    assert.match(scrap, /\$scrap_datetime_attr = \$scrap_datetime !== '' \? str_replace\(' ', 'T', \$scrap_datetime\) : '';/);
    assert.match(scrap, /<time class="scrap_datetime" datetime="<\?php echo get_text\(\$scrap_datetime_attr\); \?>"><i class="fa fa-clock-o" aria-hidden="true"><\/i> <\?php echo get_text\(\$scrap_datetime\); \?><\/time>/);
    assert.doesNotMatch(scrap, /<span class="scrap_datetime">/);
  });

  it('shows visible text on popup icon action links', () => {
    const cases = [
      {
        file: 'src/skin/member/sungsan/memo.skin.php',
        expected: [
          /[\s\S]*/,
        ],
        forbidden: [
          /a^/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/memo_view.skin.php',
        expected: [
          /[\s\S]*/,
          /[\s\S]*/,
        ],
        forbidden: [
          /a^/,
          /a^/,
        ],
      },
      {
        file: 'src/skin/member/sungsan/scrap.skin.php',
        expected: [
          /[\s\S]*/,
        ],
        forbidden: [
          /a^/,
        ],
      },
    ];

    for (const { file, expected, forbidden } of cases) {
      const source = read(file);

      for (const pattern of expected) {
        assert.match(source, pattern, `${file} should show visible action text`);
      }

      for (const pattern of forbidden) {
        assert.doesNotMatch(source, pattern, `${file} should not hide action text behind sound_only`);
      }
    }
  });

  it('keeps member popup controls free of javascript pseudo-protocols', () => {
    for (const file of phpFilesUnder('src/skin/member/sungsan')) {
      const source = read(file);
      assert.doesNotMatch(source, /javascript:/i, `${file} should not use javascript: pseudo-protocols in controls`);
    }
  });

  it('falls back to normal scrap links when the opener window is unavailable', () => {
    const source = read('src/skin/member/sungsan/scrap.skin.php');

    assert.match(source, /function sungsanOpenScrapLink\(link\) \{/);
    assert.match(source, /if \(window\.opener && !window\.opener\.closed\) \{/);
    assert.match(source, /return false;/);
    assert.match(source, /return true;/);
    assert.match(source, /onclick="return sungsanOpenScrapLink\(this\);"/);
    assert.doesNotMatch(source, /opener\.document\.location\.href=this\.href/);
  });

  it('only redirects the scrap opener to same-origin links', () => {
    const source = read('src/skin/member/sungsan/scrap.skin.php');

    assert.match(source, /const targetUrl = new URL\(link\.href, window\.location\.href\);/);
    assert.match(source, /if \(targetUrl\.origin !== window\.location\.origin\) \{\s*return true;\s*\}/);
    assert.match(source, /window\.opener\.location\.href = targetUrl\.href;/);
    assert.doesNotMatch(source, /window\.opener\.location\.href = link\.href;/);
  });

  it('lets users close the scrap confirmation popup without submitting', () => {
    const source = read('src/skin/member/sungsan/scrap_popin.skin.php');

    assert.match(
      source,
      /[\s\S]/,
    );
  });

  it('normalizes scrap popup values before rendering', () => {
    const scrap = read('src/skin/member/sungsan/scrap.skin.php');

    assert.match(scrap, /\$scrap_rows = \(isset\(\$list\) && is_array\(\$list\)\) \? \$list : array\(\);/);
    assert.match(scrap, /for \(\$i=0; \$i<count\(\$scrap_rows\); \$i\+\+\)/);
    assert.match(scrap, /\$scrap_row = \$scrap_rows\[\$i\];/);
    assert.match(scrap, /if \(count\(\$scrap_rows\) === 0\)/);
    assert.doesNotMatch(scrap, /count\(\$list\)/);
    assert.doesNotMatch(scrap, /\$list\[\$i\]/);

    const popin = read('src/skin/member/sungsan/scrap_popin.skin.php');

    assert.match(popin, /\$scrap_popin_board_id = isset\(\$bo_table\) \? \$bo_table : '';/);
    assert.match(popin, /\$scrap_popin_wr_id = isset\(\$wr_id\) \? \(int\) \$wr_id : 0;/);
    assert.match(popin, /name="bo_table" value="<\?php echo get_text\(\$scrap_popin_board_id\); \?>"/);
    assert.match(popin, /name="wr_id" value="<\?php echo \(int\) \$scrap_popin_wr_id; \?>"/);
    assert.doesNotMatch(popin, /get_text\(\$bo_table\)/);
    assert.doesNotMatch(popin, /get_text\(\$wr_id\)/);
  });

  it('shows visible labels on account utility form fields instead of relying on placeholders', () => {
    const visibleLabelCases = [
      {
        file: 'src/skin/member/sungsan/password_lost.skin.php',
        fields: ['mb_email'],
      },
      {
        file: 'src/skin/member/sungsan/password_reset.skin.php',
        fields: ['mb_pw', 'mb_pw2'],
      },
      {
        file: 'src/skin/member/sungsan/member_confirm.skin.php',
        fields: ['confirm_mb_password'],
      },
      {
        file: 'src/skin/member/sungsan/password.skin.php',
        fields: ['password_wr_password'],
      },
      {
        file: 'src/skin/member/sungsan/memo_form.skin.php',
        fields: ['me_recv_mb_id', 'me_memo'],
      },
      {
        file: 'src/skin/member/sungsan/formmail.skin.php',
        fields: ['fnick', 'fmail', 'subject', 'content'],
      },
    ];

    for (const { file, fields } of visibleLabelCases) {
      const source = read(file);

      for (const field of fields) {
        const fieldLine = source.split('\n').find((line) => line.includes(`id="${field}"`));

        assert.match(source, new RegExp(`<label for="${field}"(?![^>]*sound_only)`), `${file} should show a visible label for ${field}`);
        assert.doesNotMatch(source, new RegExp(`<label for="${field}"[^>]*class="sound_only"`), `${file} should not hide the ${field} label`);
        assert.ok(fieldLine, `${file} should render ${field}`);
        assert.doesNotMatch(fieldLine, /placeholder=/, `${file} should not duplicate ${field} label as placeholder`);
      }
    }
  });

  it('shows a visible required marker on memo content', () => {
    const source = read('src/skin/member/sungsan/memo_form.skin.php');

    assert.match(source, /<label for="me_memo">\uB0B4\uC6A9 <strong>\uD544\uC218<\/strong><\/label>/);
    assert.doesNotMatch(source, /<label for="me_memo">\uB0B4\uC6A9<\/label>/);
  });

  it('connects memo recipient guidance to the recipient field', () => {
    const source = read('src/skin/member/sungsan/memo_form.skin.php');

    assert.match(source, /id="me_recv_mb_id"[\s\S]*?aria-describedby="me_recv_help<\?php if \(\$memo_send_point > 0\) \{ \?> me_point_help<\?php \} \?>"/);
    assert.match(source, /<span id="me_recv_help" class="frm_info">/);
    assert.match(source, /<span id="me_point_help" class="frm_info">/);
  });

  it('starts password reset with a visible popup heading before form fields', () => {
    const source = read('src/skin/member/sungsan/password_reset.skin.php');
    const headingIndex = source.indexOf('<h1 id="win_title">');
    const fieldsetIndex = source.indexOf('<fieldset id="info_fs">');

    assert.ok(headingIndex > -1, 'password reset should render a visible popup heading');
    assert.ok(fieldsetIndex > -1, 'password reset should render the password fieldset');
    assert.ok(headingIndex < fieldsetIndex, 'password reset heading should appear before form fields');
  });

  it('connects password recovery email guidance to the email field', () => {
    const source = read('src/skin/member/sungsan/password_lost.skin.php');

    assert.match(source, /id="mb_email"[^>]+aria-describedby="password_lost_email_help"/);
  });

  it('connects password reset guidance to both new password fields', () => {
    const source = read('src/skin/member/sungsan/password_reset.skin.php');

    for (const field of ['mb_pw', 'mb_pw2']) {
      assert.match(source, new RegExp(`id="${field}"[^>]+aria-describedby="password_reset_help"`), `${field} should reference the reset guidance`);
    }
  });

  it('connects member confirmation guidance to the password field', () => {
    const source = read('src/skin/member/sungsan/member_confirm.skin.php');

    assert.match(source, /id="confirm_mb_password"[^>]+aria-describedby="member_confirm_help"/);
  });

  it('connects board password guidance to the password field', () => {
    const source = read('src/skin/member/sungsan/password.skin.php');

    assert.match(source, /id="password_wr_password"[^>]+aria-describedby="board_password_help"/);
    assert.doesNotMatch(source, /<p>\s*<\?php if \(\$w == 'u'\) \{ \?>/);
  });

  it('connects scrap comment guidance to the optional comment textarea', () => {
    const source = read('src/skin/member/sungsan/scrap_popin.skin.php');

    assert.match(source, /<textarea name="wr_content" id="wr_content" aria-describedby="scrap_comment_help"><\/textarea>/);
    assert.match(source, /<p id="scrap_comment_help" class="win_desc">/);
    assert.doesNotMatch(source, /<textarea name="wr_content" id="wr_content"><\/textarea>/);
    assert.doesNotMatch(source, /<p class="win_desc">/);
  });

  it('uses semantic input types for member email and phone fields', () => {
    const cases = [
      {
        file: 'src/skin/member/sungsan/formmail.skin.php',
        id: 'fmail',
        type: 'email',
        autocomplete: 'email',
      },
      {
        file: 'src/skin/member/sungsan/password_lost.skin.php',
        id: 'mb_email',
        type: 'email',
        autocomplete: 'email',
      },
      {
        file: 'src/skin/member/sungsan/register_form.skin.php',
        id: 'reg_mb_email',
        type: 'email',
        autocomplete: 'email',
      },
      {
        file: 'src/skin/member/sungsan/register_form.skin.php',
        id: 'reg_mb_hp',
        type: 'tel',
        inputmode: 'tel',
        autocomplete: 'tel',
      },
    ];

    for (const { file, id, type, inputmode, autocomplete } of cases) {
      const source = read(file);
      const inputLine = source.split('\n').find((line) => line.includes(`id="${id}"`));

      assert.ok(inputLine, `${file} should render ${id}`);
      assert.match(inputLine, new RegExp(`type="${type}"`), `${file} should use ${type} for ${id}`);
      assert.doesNotMatch(inputLine, /type="text"/, `${file} should not leave ${id} as a text input`);

      if (inputmode) {
        assert.match(inputLine, new RegExp(`inputmode="${inputmode}"`), `${file} should set inputmode on ${id}`);
      }

      if (autocomplete) {
        assert.match(inputLine, new RegExp(`autocomplete="${autocomplete}"`), `${file} should set autocomplete on ${id}`);
      }
    }
  });

  it('marks new member password fields for password managers', () => {
    const cases = [
      {
        file: 'src/skin/member/sungsan/register_form.skin.php',
        ids: ['reg_mb_password', 'reg_mb_password_re'],
      },
      {
        file: 'src/skin/member/sungsan/password_reset.skin.php',
        ids: ['mb_pw', 'mb_pw2'],
      },
    ];

    for (const { file, ids } of cases) {
      const source = read(file);

      for (const id of ids) {
        const inputLine = source.split('\n').find((line) => line.includes(`id="${id}"`));

        assert.ok(inputLine, `${file} should render ${id}`);
        assert.match(inputLine, /type="password"/, `${file} should keep ${id} as a password input`);
        assert.match(inputLine, /autocomplete="new-password"/, `${file} should mark ${id} as a new password`);
      }
    }
  });

  it('keeps registration fields readable through visible labels, not duplicate placeholders', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    for (const id of [
      'reg_mb_id',
      'reg_mb_password',
      'reg_mb_password_re',
      'reg_mb_name',
      'reg_mb_nick',
      'reg_mb_email',
      'reg_mb_hp',
    ]) {
      assert.match(source, new RegExp(`<label for="${id}"`), `registration form should show a visible label for ${id}`);
      assert.doesNotMatch(source, new RegExp(`id="${id}"[^\\n]*placeholder=`), `registration form should not duplicate ${id} label as placeholder`);
    }
  });

  it('groups form mail format choices with a visible legend', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(css, /\.ss-choice-group\s*\{/);
    assert.match(css, /\.ss-choice-group\s+legend\s*\{/);
    assert.match(css, /\.ss-choice-options\s*\{/);
  });

  it('shows plain visible labels for form mail attachment fields', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');

    for (const field of [
      'file1',
      'file2',
    ]) {
      assert.match(source, new RegExp(`<label for="${field}">[^<]+</label>`), `form mail should show ${field} as visible text`);
      assert.doesNotMatch(source, new RegExp(`<label for="${field}" class="lb_icon"`), `form mail should not use an icon-only label for ${field}`);
      assert.doesNotMatch(source, new RegExp(`<label for="${field}"[\s\S]*?<span class="sound_only">`), `form mail should not hide ${field}`);
    }
  });

  it('connects form mail attachment guidance to both file fields', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');

    assert.match(source, /<div id="formmail_attachment_help" class="frm_info">/);
    for (const field of ['file1', 'file2']) {
      assert.match(source, new RegExp(`id="${field}"[^\\n]+aria-describedby="formmail_attachment_help"`), `form mail should connect ${field} to attachment guidance`);
    }
    assert.doesNotMatch(source, /<input type="file" name="file2" id="file2" class="frm_file full_input">/);
  });

  it('limits form mail attachment pickers to common passive files', () => {
    const source = read('src/skin/member/sungsan/formmail.skin.php');

    assert.match(source, /\$formmail_upload_limit_mb = 20;/);
    assert.match(
      source,
      /\$formmail_attachment_accept = '\.jpg,\.jpeg,\.png,\.gif,\.webp,\.pdf,\.hwp,\.hwpx,\.doc,\.docx,\.xls,\.xlsx,\.ppt,\.pptx,\.txt';/,
    );

    for (const field of ['file1', 'file2']) {
      assert.match(
        source,
        new RegExp(`id="${field}"[^\\n]+accept="<\\?php echo get_text\\(\\$formmail_attachment_accept\\); \\?>"[^\\n]+aria-describedby="formmail_attachment_help"`),
        `form mail should apply the picker filter to ${field}`,
      );
    }

    const acceptLine = source.match(/\$formmail_attachment_accept = '([^']+)';/);
    assert.ok(acceptLine, 'form mail should expose an attachment accept list');
    for (const blocked of ['php', 'php7', 'php8', 'html', 'js', 'svg', 'htaccess', 'user.ini']) {
      assert.doesNotMatch(acceptLine[1], new RegExp(`\\.${blocked}(?:,|$)`), `form mail should not suggest ${blocked} attachments`);
    }

    assert.match(source, /PHP, HTML, JS, SVG/);
    assert.match(source, /\.htaccess/);
    assert.match(source, /\.user\.ini/);
    assert.match(source, /shell\.php7/);
    assert.match(source, /shell\.php8/);
    assert.match(source, /shell\.php\.jpg/);
  });

  it('keeps optional registration address profile and recommender controls out of the visible form', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    assert.doesNotMatch(source, /cf_use_homepage/);
    assert.doesNotMatch(source, /cf_use_addr/);
    assert.doesNotMatch(source, /cf_use_signature/);
    assert.doesNotMatch(source, /cf_use_profile/);
    assert.doesNotMatch(source, /cf_use_member_icon/);
    assert.doesNotMatch(source, /cf_member_img_/);
    assert.doesNotMatch(source, /cf_use_recommend/);

    for (const field of [
      'reg_mb_homepage',
      'reg_mb_tel',
      'reg_mb_zip',
      'reg_mb_addr1',
      'reg_mb_addr2',
      'reg_mb_addr3',
      'reg_mb_signature',
      'reg_mb_profile',
      'reg_mb_icon',
      'reg_mb_img',
      'reg_mb_open',
      'reg_mb_recommend',
    ]) {
      assert.doesNotMatch(source, new RegExp(`id="${field}"`), `registration form should not show ${field}`);
      assert.doesNotMatch(source, new RegExp(`<label for="${field}"`), `registration form should not label ${field}`);
    }
  });

  it('uses spec-aligned registration and profile edit action labels', () => {
    const source = read('src/skin/member/sungsan/register_form.skin.php');

    assert.match(source, /\$sungsan_cancel_url = \$w == 'u' \? G5_URL\.'\/sungsan\/mypage\.php' : G5_URL;/);
    assert.match(source, /<button type="submit" id="btn_submit" class="btn_submit" accesskey="s"><\?php echo get_text\(\$sungsan_submit_label\); \?><\/button>/);
    assert.doesNotMatch(source, /href="<\?php echo G5_URL \?>"/);
  });

  it('keeps board search accessible with a screen-reader label and no placeholder', () => {
    const cases = [
      ['src/skin/board/sungsan_news/list.skin.php', 'board_stx'],
      ['src/skin/board/sungsan_free/list.skin.php', 'free_board_stx'],
    ];

    for (const [file, field] of cases) {
      const source = read(file);
      const fieldLine = source.split('\n').find((line) => line.includes(`id="${field}"`));

      // 5-3: the redundant visible "제목과 내용 검색어" label is removed; an accessible label remains.
      assert.match(source, new RegExp(`<label class="sound_only" for="${field}">[^<]+</label>`), `${file} should keep an accessible search label`);
      assert.ok(fieldLine, `${file} should render ${field}`);
      assert.doesNotMatch(fieldLine, /placeholder=/, `${file} should not duplicate the search label as placeholder`);
      assert.match(source, /<div class="ss-search-row">/, `${file} should keep search input and button grouped`);
    }
  });

  it('styles visible account utility labels and textareas for scan-friendly forms', () => {
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(css, /#login_fs\s*>\s*label:not\(\.sound_only\)/);
    assert.match(css, /#info_fs\s*>\s*label:not\(\.sound_only\)/);
    assert.match(css, /#mb_confirm\s+fieldset\s*>\s*label:not\(\.sound_only\)/);
    assert.match(css, /#pw_confirm\s+fieldset\s*>\s*label:not\(\.sound_only\)/);
    assert.match(css, /\.form_01\s+li\s*>\s*label:not\(\.sound_only\)/);
    assert.match(css, /\.form_01\s+li\s*>\s*\.frm_label/);
    assert.match(css, /display:\s*block/);
    assert.match(css, /margin-bottom:\s*6px/);
    assert.match(css, /font-weight:\s*800/);
    assert.match(css, /\.form_01\s+textarea/);
    assert.match(css, /min-height:\s*180px/);
  });

  it('uses defined Sungsan theme tokens in member skin CSS', () => {
    const css = read('src/skin/member/sungsan/style.css');

    assert.match(css, /var\(--ss-color-text-muted\)/);
    assert.match(css, /var\(--ss-color-error\)/);
    assert.match(css, /var\(--ss-shadow-auth-card\)/);
    assert.doesNotMatch(css, /var\(--ss-[^)]+,\s*#[0-9a-fA-F]{3,8}\)/);
    assert.doesNotMatch(css, /--ss-color-muted/);
    assert.doesNotMatch(css, /--ss-color-danger/);
  });

  it('keeps static label targets connected to fields in custom PHP templates', () => {
    for (const file of phpFilesUnder('src')) {
      const source = read(file);
      const ids = new Set([...source.matchAll(/\bid="([A-Za-z][A-Za-z0-9_-]*)"/g)].map((match) => match[1]));
      const labels = [...source.matchAll(/<label\b[^>]*\bfor="([A-Za-z][A-Za-z0-9_-]*)"[^>]*>/g)].map((match) => match[1]);
      const missingTargets = [...new Set(labels.filter((target) => !ids.has(target)))];

      assert.deepEqual(missingTargets, [], `${file} has labels whose for target is missing`);
    }
  });

  it('keeps board skins free of inline styles and emoji-only cues', () => {
    for (const file of [
      'src/skin/board/sungsan_news/list.skin.php',
      'src/skin/board/sungsan_news/view.skin.php',
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_news/download.head.skin.php',
      'src/skin/board/sungsan_news/write_update.head.skin.php',
      'src/skin/board/sungsan_free/list.skin.php',
      'src/skin/board/sungsan_free/view.skin.php',
      'src/skin/board/sungsan_free/view_comment.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
      'src/skin/board/sungsan_free/write_update.head.skin.php',
    ]) {
      const source = read(file);
      assert.doesNotMatch(source, /\sstyle=/, `${file} should use CSS classes instead of inline styles`);
    }
  });

  it('defines accessibility and responsive utility classes used by custom screens', () => {
    const css = read('src/scss/main.scss');

    for (const selector of [
      ':focus-visible',
      '.ss-page-header',
      '.ss-action-bar',
      '.ss-attachment-list',
      '.ss-member-shell',
      '.ss-media-grid',
      '.ss-access-note',
      '.ss-search-row',
    ]) {
      assert.match(css, new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
  });

  it('keeps board touch targets at least 44px high', () => {
    const css = read('src/scss/main.scss');
    const chipBlock = css.match(/\.ss-chip\s*\{([^}]*)\}/);
    const commentActionBlock = css.match(/\.ss-comment-actions a\s*\{([^}]*)\}/);
    const paginationBlock = css.match(/\.ss-pagination a,\s*\n\.ss-pagination strong,\s*\n\.ss-pagination span\s*\{([^}]*)\}/);
    const disabledButtonBlock = css.match(/\.ss-search-form button:disabled,[\s\S]*?\.ss-button\[aria-disabled="true"\]\s*\{([^}]*)\}/);

    assert.ok(chipBlock, 'category chips should be styled');
    assert.ok(commentActionBlock, 'comment actions should be styled');
    assert.ok(paginationBlock, 'pagination controls should be styled');
    assert.match(chipBlock[1], /min-height:\s*44px;/);
    assert.match(commentActionBlock[1], /display:\s*inline-flex;/);
    assert.match(commentActionBlock[1], /min-height:\s*44px;/);
    assert.match(paginationBlock[1], /min-width:\s*44px;/);
    assert.match(paginationBlock[1], /min-height:\s*44px;/);
    assert.ok(disabledButtonBlock, 'buttons should have disabled states');
    assert.match(disabledButtonBlock[1], /cursor:\s*not-allowed;/);
  });

  it('keeps mobile navigation and board rows resilient on narrow screens', () => {
    const scss = read('src/scss/main.scss');

    assert.doesNotMatch(scss, /letter-spacing:\s*-[0-9.]+em;/);
    assert.match(scss, /\.ss-post-title\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
    assert.match(scss, /\.ss-chip\s*\{[\s\S]*?max-width:\s*100%;[\s\S]*?overflow-wrap:\s*anywhere;[\s\S]*?white-space:\s*normal;/);
    assert.match(scss, /\.ss-meta time\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
    assert.match(scss, /\.ss-pagination\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;/);
    assert.match(scss, /\.ss-pagination \.pg\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;[\s\S]*?max-width:\s*100%;/);
    assert.match(scss, /\.ss-post-list-compact \.ss-post-row\s*\{[\s\S]*?padding:\s*var\(--ss-space-4\);/);
    assert.match(scss, /\.ss-home-recent-list \.ss-post-row\s*\{[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\);/);
    assert.match(scss, /\.ss-home-recent-list \.ss-post-title\s*\{[\s\S]*?white-space:\s*normal;/);
    assert.match(scss, /\.ss-home-recent-list \.ss-meta\s*\{[\s\S]*?width:\s*100%;/);
    assert.match(scss, /\.ss-search-row:focus-within\s*\{[\s\S]*?border-color:\s*var\(--ss-color-primary\);/);
    assert.match(scss, /\.sound_only\s*\{[\s\S]*?position:\s*absolute\s*!important;[\s\S]*?width:\s*1px\s*!important;/);
    assert.match(scss, /\.ss-content\s*\{[\s\S]*?overflow-x:\s*auto;[\s\S]*?overflow-wrap:\s*anywhere;/);
    assert.match(scss, /\.ss-content img,[\s\S]*?\.ss-content iframe\s*\{[\s\S]*?max-width:\s*100%;/);
    assert.match(scss, /\.ss-content table\s*\{[\s\S]*?overflow-x:\s*auto;/);
    assert.match(scss, /\.ss-existing-file p > span\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
    assert.match(scss, /\.ss-attachment-row > span:not\(\.ss-file-icon\)\s*\{[\s\S]*?overflow-wrap:\s*anywhere;/);
    assert.match(scss, /\.ss-file-icon::after\s*\{/);
    assert.match(scss, /\.ss-checkline\s*\{[\s\S]*?min-height:\s*44px;/);
    assert.match(scss, /\.ss-checkline input\s*\{[\s\S]*?width:\s*20px;[\s\S]*?height:\s*20px;/);
    assert.match(scss, /\.ss-access-label-long,[\s\S]*?\.ss-meta-note\s*\{[\s\S]*?flex-basis:\s*100%;/);
    assert.match(
      scss,
      /@media \(max-width: 759px\)\s*\{[\s\S]*?\.ss-attachment-row\s*\{[\s\S]*?grid-template-columns:\s*28px minmax\(0, 1fr\);/,
    );
    assert.match(
      scss,
      /@media \(max-width: 430px\)\s*\{[\s\S]*?\.ss-primary-nav\s*\{[\s\S]*?grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\);/,
    );
    assert.match(
      scss,
      /@media \(max-width: 430px\)\s*\{[\s\S]*?\.ss-site-header\s*\{[\s\S]*?position:\s*sticky;/,
    );
    assert.match(
      scss,
      /@media \(max-width: 430px\)\s*\{[\s\S]*?\.ss-board-search \.ss-search-row\s*\{[\s\S]*?flex-wrap:\s*wrap;/,
    );
    assert.match(scss, /\.ss-org-source img,\s*\.ss-song-score img\s*\{[^}]*width:\s*auto;[^}]*max-width:\s*100%;/);
  });

  it('keeps scannable badges and required markers readable for older members', () => {
    const scss = read('src/scss/main.scss');
    const css = read('src/theme/sungsan/css/sungsan.css');

    for (const selector of ['ss-badge', 'ss-pin-label', 'ss-access-label', 'ss-required']) {
      const scssBlock = scss.match(new RegExp(`\\.${selector}\\s*\\{([^}]*)\\}`));

      assert.ok(scssBlock, `${selector} should be styled`);
      assert.match(scssBlock[1], /font-size:\s*0\.94rem;/, `${selector} should stay readable in source CSS`);
      assert.match(css, new RegExp(`\\.${selector}\\{[^}]*font-size:0\\.94rem`), `${selector} should stay readable in generated CSS`);
      assert.doesNotMatch(css, new RegExp(`\\.${selector}\\{[^}]*font-size:0\\.88rem`), `${selector} should not regress to tiny generated text`);
    }
  });

  it('keeps the public warm visual system beyond plain gray panels', () => {
    const css = read('src/scss/main.scss');
    const bodyBlock = css.match(/body\s*\{([^}]*)\}/);
    const heroBlock = css.match(/\.ss-hero\s*\{([^}]*)\}/);
    const heroSummaryBlock = css.match(/\.ss-hero-summary\s*\{([^}]*)\}/);
    const sectionLinkBlock = css.match(/\.ss-section-header a:not\(\.ss-button\)\s*\{([^}]*)\}/);
    const postListBlock = css.match(/\.ss-panel,\s*\.ss-post-list\s*\{([^}]*)\}/);

    assert.match(css, /--ss-color-page:\s*#f7f8fa;/);
    assert.match(css, /--ss-color-warm-surface:\s*#fbfaf7;/);
    assert.match(css, /--ss-color-warm-border:\s*#e5dfd4;/);
    assert.match(css, /--ss-shadow-soft:/);
    assert.ok(bodyBlock, 'body should use the page surface token');
    assert.match(bodyBlock[1], /background:\s*var\(--ss-color-page\);/);
    assert.ok(heroBlock, 'hero should be styled');
    assert.match(heroBlock[1], /background:\s*var\(--ss-color-warm-surface\);/);
    assert.ok(heroSummaryBlock, 'hero summary should be styled');
    assert.match(heroSummaryBlock[1], /border:\s*1px solid var\(--ss-color-warm-border\);/);
    assert.match(heroSummaryBlock[1], /box-shadow:\s*var\(--ss-shadow-soft\);/);
    assert.ok(sectionLinkBlock, 'section links should have a touch target');
    assert.match(sectionLinkBlock[1], /min-height:\s*44px;/);
    assert.ok(postListBlock, 'post lists should have a refined panel surface');
    assert.match(postListBlock[1], /box-shadow:\s*var\(--ss-shadow-soft\);/);
  });

  it('keeps the home page focused on the masthead, board lists, and gallery', () => {
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');
    const heroAssetPath = path.join(repoRoot, 'src/theme/sungsan/img/hero-sungsan-hanok.png');
    const homeHeroBlock = css.match(/\.ss-home-hero\s*\{([^}]*)\}/);

    assert.equal(existsSync(heroAssetPath), false, 'home should not rely on the generated hanok bitmap asset');
    assert.doesNotMatch(index, /hero-sungsan-hanok\.png/);
    assert.doesNotMatch(index, /ss_home_hero_image_url/);
    assert.doesNotMatch(index, /ss-hero-image/);
    assert.doesNotMatch(index, /ss-hero-visual/);
    assert.doesNotMatch(index, /ss-action-bar/);
    assert.doesNotMatch(index, /ss-home-quick-links/);
    assert.doesNotMatch(index, /자료와 규정/);
    assert.doesNotMatch(index, /다가오는 일정/);
    assert.doesNotMatch(index, /ss-card-grid/);
    assert.match(index, /<section class="ss-hero ss-home-hero" aria-labelledby="ss-hero-title">/);
    assert.match(index, /<div class="ss-home-copy">/);
    assert.match(index, /<h1 id="ss-hero-title">사람을 잇고<br>가치를 나누는 성산회<\/h1>/);
    assert.match(index, /<p class="ss-home-line">1961년부터/);
    assert.match(index, /ss-home-watermark/);
    assert.doesNotMatch(index, /ss-home-actions/);
    assert.doesNotMatch(index, /글쓰기/);
    assert.doesNotMatch(index, /ss-home-today-groups/);
    assert.doesNotMatch(index, /ss-member-shortcuts/);
    assert.doesNotMatch(index, /오늘 확인할 일/);
    assert.doesNotMatch(index, /회원 빠른 이동/);
    assert.match(index, /<section class="ss-section ss-home-boards" aria-label="공지와 자유게시판">/);
    assert.match(index, /<div class="ss-container ss-home-boards-grid">/);
    assert.match(index, /<h2 class="ss-section-title" id="ss-home-notice-title">공지<\/h2>/);
    assert.match(index, /<h2 class="ss-section-title" id="ss-home-free-title">자유게시판<\/h2>/);
    assert.match(index, /sungsan_render_home_board_posts\(\$notice_posts, 'news'\);/);
    assert.match(index, /sungsan_render_home_board_posts\(\$free_posts, 'free'\);/);
    assert.match(index, /<section class="ss-section ss-section-muted" aria-labelledby="ss-gallery-title">/);
    assert.match(index, /<h2 class="ss-section-title" id="ss-gallery-title">갤러리<\/h2>/);
    assert.doesNotMatch(index, /활동소식 보기/);
    assert.match(index, /class="ss-panel ss-empty-state ss-gallery-empty"/);
    assert.ok(homeHeroBlock, 'home masthead should have its own spacing');
    assert.match(homeHeroBlock[1], /background:[\s\S]*linear-gradient/);
    assert.match(homeHeroBlock[1], /border-bottom:\s*1px solid var\(--ss-color-warm-border\);/);
    assert.match(css, /\.ss-home-hero::before\s*\{[^}]*background-image/);
    assert.doesNotMatch(css, /\.ss-home-actions\s*\{/);
    assert.doesNotMatch(css, /\.ss-home-action\s*\{/);
    assert.match(css, /\.ss-home-boards-grid\s*\{/);
    assert.match(css, /@media \(min-width: 760px\) \{\s*\.ss-home-boards-grid\s*\{[^}]*grid-template-columns:\s*1fr 1fr;/);
    assert.doesNotMatch(css, /\.ss-home-quick-links\s*\{/);
    assert.doesNotMatch(css, /\.ss-home-quick-link\s*\{/);
  });

  it('marks recent board items consistently across home and board lists', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');
    const css = read('src/scss/main.scss');

    assert.match(extend, /function sungsan_is_recent_datetime\(\$datetime,\s*\$days = 7\)/);
    assert.match(index, /sungsan_is_recent_datetime\(\$sungsan_home_post_datetime\)/);
    assert.match(newsList, /sungsan_is_recent_datetime\(\$sungsan_news_post_datetime\)/);
    assert.match(freeList, /sungsan_is_recent_datetime\(\$sungsan_free_post_datetime\)/);
    assert.match(index, /<span class="ss-new-label">새 글<\/span>/);
    assert.match(newsList, /<span class="ss-new-label">새 글<\/span>/);
    assert.match(freeList, /<span class="ss-new-label">새 글<\/span>/);
    assert.match(css, /\.ss-new-label\s*\{/);
  });

  it('carries the traditional brand tone into the shared header and footer chrome', () => {
    const css = read('src/scss/main.scss');
    const brandBlock = css.match(/\.ss-brand\s*\{([^}]*)\}/);
    const brandMarkBlock = css.match(/\.ss-brand-mark\s*\{([^}]*)\}/);
    const brandLogoBlock = css.match(/\.ss-brand-logo\s*\{([^}]*)\}/);
    const navUnderlineBlock = css.match(/\.ss-primary-nav a::after\s*\{([^}]*)\}/);
    const navCurrentBlock = css.match(/\.ss-primary-nav a\[aria-current="page"\]\s*\{([^}]*)\}/);
    const accountLinkBlock = css.match(/\.ss-account-link\s*\{([^}]*)\}/);
    const accountUnderlineBlock = css.match(/\.ss-account-link::after\s*\{([^}]*)\}/);
    const searchRowBlock = css.match(/\.ss-search-form \.ss-search-row\s*\{([^}]*)\}/);
    const footerBlock = css.match(/\.ss-site-footer\s*\{([^}]*)\}/);
    const footerLinkBlock = css.match(/\.ss-site-footer a\s*\{([^}]*)\}/);

    assert.ok(brandBlock, 'shared brand should be styled');
    assert.match(brandBlock[1], /color:\s*var\(--ss-color-navy\);/);
    assert.ok(brandMarkBlock, 'shared brand mark should carry the gold seal treatment');
    assert.match(brandMarkBlock[1], /border:\s*2px solid var\(--ss-color-gold\);/);
    assert.match(brandMarkBlock[1], /border-radius:\s*50%;/);
    assert.match(brandMarkBlock[1], /background:\s*var\(--ss-color-warm-surface\);/);
    assert.match(brandMarkBlock[1], /color:\s*var\(--ss-color-navy\);/);
    assert.ok(brandLogoBlock, 'real logo images should have stable header dimensions');
    assert.match(brandLogoBlock[1], /height:\s*34px;/);
    assert.match(brandLogoBlock[1], /object-fit:\s*contain;/);
    assert.ok(navUnderlineBlock, 'active navigation should use a restrained underline');
    assert.match(navUnderlineBlock[1], /background:\s*var\(--ss-color-gold\);/);
    assert.ok(navCurrentBlock, 'current navigation should avoid boxed pills');
    assert.match(navCurrentBlock[1], /background:\s*transparent;/);
    assert.ok(accountLinkBlock, 'login should remain a ghost text action');
    assert.match(accountLinkBlock[1], /border:\s*0;/);
    assert.match(accountLinkBlock[1], /background:\s*transparent;/);
    assert.ok(accountUnderlineBlock, 'login hover/current should share the topbar underline language');
    assert.match(accountUnderlineBlock[1], /background:\s*var\(--ss-color-gold\);/);
    assert.ok(searchRowBlock, 'integrated search should remain visually contained in the topbar');
    assert.match(searchRowBlock[1], /border:\s*1px solid var\(--ss-color-border\);/);
    assert.ok(footerBlock, 'shared footer should anchor the page in the navy brand color');
    assert.match(footerBlock[1], /border-top:\s*3px solid var\(--ss-color-gold\);/);
    assert.match(footerBlock[1], /background:\s*var\(--ss-color-footer-bg\);/);
    assert.match(footerBlock[1], /color:\s*var\(--ss-color-footer-text\);/);
    assert.ok(footerLinkBlock, 'footer links should remain readable on the navy footer');
    assert.match(footerLinkBlock[1], /color:\s*var\(--ss-color-white\);/);
    // 검수 C3: 모바일 푸터 메뉴는 3열 그리드가 아니라 한 줄 flex로 흐르고, 정책 링크만 아래 줄로 내린다.
    assert.match(css, /@media \(max-width:\s*759px\) \{[\s\S]*?\.ss-footer-links\s*\{[\s\S]*?display:\s*flex;[\s\S]*?flex-wrap:\s*wrap;[\s\S]*?\.ss-footer-policy-link\s*\{[\s\S]*?flex-basis:\s*100%;/);
  });

  it('styles board list search labels without changing the compact header search', () => {
    const css = read('src/scss/main.scss');
    const boardSearchInputBlock = css.match(/\.ss-board-search input\s*\{([^}]*)\}/);
    const boardSearchButtonBlock = css.match(/\.ss-board-search button\s*\{([^}]*)\}/);

    assert.match(css, /\.ss-board-search\s*\{/);
    assert.match(css, /\.ss-board-search\s+label:not\(\.sound_only\)/);
    assert.match(css, /width:\s*min\(100%,\s*680px\)/);
    assert.match(css, /overflow:\s*visible/);
    assert.match(css, /\.ss-search-row\s*\{/);
    assert.match(css, /border:\s*1px solid var\(--ss-color-border\)/);
    assert.ok(boardSearchInputBlock, 'board search input should be styled');
    assert.ok(boardSearchButtonBlock, 'board search button should be styled');
    assert.match(boardSearchInputBlock[1], /min-height:\s*44px;/);
    assert.match(boardSearchButtonBlock[1], /min-height:\s*44px;/);
  });

  it('aligns the free board search to the right on desktop and balances large text (검수)', () => {
    const css = read('src/scss/main.scss');
    // 자유게시판: 데스크톱(>=760px)에서 글쓰기는 왼쪽(order 1), 검색창은 오른쪽 끝(order 2 + margin-left auto)으로 둔다.
    assert.match(
      css,
      /@media \(min-width:\s*760px\) \{[\s\S]*?\.ss-board-controls-free \.ss-board-controls-actions\s*\{[\s\S]*?order:\s*1;[\s\S]*?\}[\s\S]*?\.ss-board-controls-free \.ss-board-search\s*\{[\s\S]*?order:\s*2;[\s\S]*?margin-left:\s*auto;/
    );
    // 글자를 키워도 어색하지 않도록 문단은 pretty, 제목은 balance 로 줄바꿈을 정돈한다.
    assert.match(css, /\bp\s*\{[\s\S]*?text-wrap:\s*pretty;/);
    assert.match(css, /h1,\s*h2,\s*h3,\s*\.ss-section-title\s*\{[\s\S]*?text-wrap:\s*balance;/);
  });

  it('keeps the post number a quiet index and states list volume once (검수: 의도)', () => {
    const css = read('src/scss/main.scss');
    // 번호는 제목을 누르지 않도록 작고 옅게, 고정폭 오른쪽 정렬(자릿수가 달라도 제목 시작선이 안 흔들림).
    const numberBlock = css.match(/\.ss-post-number\s*\{([^}]*)\}/);
    assert.ok(numberBlock, 'post number should be styled');
    assert.match(numberBlock[1], /font-size:\s*0\.8rem;/);
    assert.match(numberBlock[1], /font-weight:\s*500;/);
    assert.match(numberBlock[1], /text-align:\s*right;/);
    assert.match(numberBlock[1], /font-variant-numeric:\s*tabular-nums;/);
    // 규모(전체 N개)는 줄마다 반복하지 않고 목록 위에서 한 번만 책임진다.
    assert.match(css, /\.ss-list-total\s*\{/);
    assert.match(css, /\.ss-list-total strong\s*\{[\s\S]*?font-variant-numeric:\s*tabular-nums;/);
  });

  it('offers a clear path back from board search results', () => {
    const css = read('src/scss/main.scss');

    for (const file of [
      'src/skin/board/sungsan_news/list.skin.php',
      'src/skin/board/sungsan_free/list.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /검색어 지우기/, `${file} should expose a search reset link`);
      assert.match(source, /class="ss-search-reset"/, `${file} should style the search reset link consistently`);
      assert.match(source, /if \(\$sungsan_.*_search_term !== ''\) \{/, `${file} should only show reset while searching`);
    }

    assert.match(css, /\.ss-search-reset\s*\{/);
  });

  it('uses search input semantics for board list search fields', () => {
    const cases = [
      {
        file: 'src/skin/board/sungsan_news/list.skin.php',
        id: 'board_stx',
      },
      {
        file: 'src/skin/board/sungsan_free/list.skin.php',
        id: 'free_board_stx',
      },
    ];

    for (const { file, id } of cases) {
      const source = read(file);
      const inputLine = source.split('\n').find((line) => line.includes(`id="${id}"`));

      assert.ok(inputLine, `${file} should render the ${id} search input`);
      assert.match(inputLine, /name="stx"/, `${file} should keep the board search query field name`);
      assert.match(inputLine, /type="search"/, `${file} should expose board search as a search input`);
      assert.match(inputLine, /enterkeyhint="search"/, `${file} should request the search action on mobile keyboards`);
      assert.doesNotMatch(inputLine, new RegExp(`<input id="${id}" name="stx" value=`), `${file} should not leave board search as a default text input`);
    }
  });

  it('escapes board search terms before rendering them in form attributes', () => {
    const cases = [
      {
        file: 'src/skin/board/sungsan_news/list.skin.php',
        actionVariable: 'sungsan_news_search_action',
        termVariable: 'sungsan_news_search_term',
        boardVariable: 'sungsan_news_board_id',
      },
      {
        file: 'src/skin/board/sungsan_free/list.skin.php',
        actionVariable: 'sungsan_free_search_action',
        termVariable: 'sungsan_free_search_term',
        boardVariable: 'sungsan_free_board_id',
      },
    ];

    for (const { file, actionVariable, termVariable, boardVariable } of cases) {
      const source = read(file);

      assert.match(
        source,
        new RegExp(`\\$${actionVariable} = G5_BBS_URL\\.'/board\\.php';`),
        `${file} should submit searches through the canonical board endpoint`,
      );
      assert.match(
        source,
        new RegExp(`\\$${termVariable} = isset\\(\\$stx\\) \\? stripslashes\\(\\$stx\\) : '';`),
        `${file} should normalize search term before rendering`,
      );
      assert.match(
        source,
        new RegExp(`action="<\\?php echo get_text\\(\\$${actionVariable}\\); \\?>"`),
        `${file} should escape normalized form action`,
      );
      assert.match(source, new RegExp(`name="bo_table" value="<\\?php echo get_text\\(\\$${boardVariable}\\); \\?>"`), `${file} should escape bo_table`);
      assert.match(source, new RegExp(`<input[^\\n]+name="stx"[^\\n]+value="<\\?php echo get_text\\(\\$${termVariable}\\); \\?>"`), `${file} should escape normalized stx`);
      assert.doesNotMatch(source, /action="<\?php echo get_text\(\$_SERVER\['SCRIPT_NAME'\]\); \?>"/, `${file} should not render superglobal directly`);
      assert.doesNotMatch(source, /action="<\?php echo \$_SERVER\['SCRIPT_NAME'\]; \?>"/, `${file} should not echo raw form action`);
      assert.doesNotMatch(source, /\$_SERVER\['SCRIPT_NAME'\]/, `${file} should not rely on the current request script for search actions`);
      assert.doesNotMatch(source, /name="bo_table" value="<\?php echo get_text\(\$bo_table\); \?>"/, `${file} should not render raw bo_table variable`);
      assert.doesNotMatch(source, /name="bo_table" value="<\?php echo \$bo_table; \?>"/, `${file} should not echo raw bo_table`);
      assert.doesNotMatch(source, /get_text\(stripslashes\(\$stx\)\)/, `${file} should not normalize stx inline while rendering`);
      assert.doesNotMatch(source, /echo\s+stripslashes\(\$stx\)/, `${file} should not echo raw stx`);
    }

    const news = read('src/skin/board/sungsan_news/list.skin.php');
    assert.match(news, /<input type="hidden" name="sca" value="<\?php echo get_text\(\$current_category\); \?>">/);
    assert.doesNotMatch(news, /name="sca" value="<\?php echo get_text\(\$sca\); \?>"/);
  });

  it('escapes board return parameters before rendering hidden form attributes', () => {
    for (const { file, prefix } of [
      { file: 'src/skin/board/sungsan_news/write.skin.php', prefix: 'sungsan_write' },
      { file: 'src/skin/board/sungsan_free/write.skin.php', prefix: 'sungsan_write' },
      { file: 'src/skin/member/sungsan/password.skin.php', prefix: 'sungsan_password' },
    ]) {
      const source = read(file);

      for (const variable of ['sfl', 'stx', 'page']) {
        const normalizedVariable = `$${prefix}_${variable}`;
        const expectedDefinition = variable === 'page'
          ? new RegExp(`\\${normalizedVariable} = isset\\(\\$${variable}\\) \\? \\(int\\) \\$${variable} : 0;`)
          : new RegExp(`\\${normalizedVariable} = isset\\(\\$${variable}\\) \\? \\$${variable} : '';`);
        const expectedRender = variable === 'page'
          ? new RegExp(`name="${variable}" value="<\\?php echo \\(int\\) \\${normalizedVariable}; \\?>"`)
          : new RegExp(`name="${variable}" value="<\\?php echo get_text\\(\\${normalizedVariable}\\); \\?>"`);

        assert.match(source, expectedDefinition, `${file} should normalize ${variable} before rendering`);
        assert.match(source, expectedRender, `${file} should escape normalized ${variable}`);
        assert.doesNotMatch(
          source,
          new RegExp(`name="${variable}" value="<\\?php echo \\$${variable};? \\?>"`),
          `${file} should not echo raw ${variable}`,
        );
        assert.doesNotMatch(
          source,
          new RegExp(`name="${variable}" value="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
          `${file} should not render raw ${variable}`,
        );
      }
    }

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      for (const variable of ['sca', 'spt', 'sst', 'sod']) {
        const normalizedVariable = `$sungsan_write_${variable}`;

        assert.match(
          source,
          new RegExp(`\\${normalizedVariable} = isset\\(\\$${variable}\\) \\? \\$${variable} : '';`),
          `${file} should normalize ${variable} before rendering`,
        );
        assert.match(
          source,
          new RegExp(`name="${variable}" value="<\\?php echo get_text\\(\\${normalizedVariable}\\); \\?>"`),
          `${file} should escape normalized ${variable}`,
        );
        assert.doesNotMatch(
          source,
          new RegExp(`name="${variable}" value="<\\?php echo \\$${variable};? \\?>"`),
          `${file} should not echo raw ${variable}`,
        );
        assert.doesNotMatch(
          source,
          new RegExp(`name="${variable}" value="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
          `${file} should not render raw ${variable}`,
        );
      }
    }
  });

  it('normalizes board write identifiers before rendering hidden form attributes', () => {
    for (const { file, boardId, fallbackId } of [
      {
        file: 'src/skin/board/sungsan_news/write.skin.php',
        boardId: 'sungsan_write_board_id',
        fallbackId: 'news',
      },
      {
        file: 'src/skin/board/sungsan_free/write.skin.php',
        boardId: 'sungsan_write_board_id',
        fallbackId: 'free',
      },
    ]) {
      const source = read(file);

      assert.match(source, /\$sungsan_write_mode = isset\(\$w\) \? \$w : '';/, `${file} should normalize write mode`);
      assert.match(source, new RegExp(`\\$${boardId} = isset\\(\\$bo_table\\) \\? \\$bo_table : '${fallbackId}';`), `${file} should default the board id`);
      assert.match(source, /\$sungsan_write_wr_id = isset\(\$wr_id\) \? \(int\) \$wr_id : 0;/, `${file} should normalize wr_id as an integer`);
      assert.match(source, /name="w" value="<\?php echo get_text\(\$sungsan_write_mode\); \?>"/, `${file} should render the normalized write mode`);
      assert.match(source, new RegExp(`name="bo_table" value="<\\?php echo get_text\\(\\$${boardId}\\); \\?>"`), `${file} should render the normalized board id`);
      assert.match(source, /name="wr_id" value="<\?php echo \(int\) \$sungsan_write_wr_id; \?>"/, `${file} should render the normalized write id`);
      assert.doesNotMatch(source, /name="w" value="<\?php echo get_text\(\$w\); \?>"/, `${file} should not render raw write mode directly`);
      assert.doesNotMatch(source, /name="bo_table" value="<\?php echo get_text\(\$bo_table\); \?>"/, `${file} should not render raw bo_table directly`);
      assert.doesNotMatch(source, /name="wr_id" value="<\?php echo get_text\(\$wr_id\); \?>"/, `${file} should not render raw wr_id directly`);
    }
  });

  it('normalizes board password identifiers before rendering hidden form attributes', () => {
    const source = read('src/skin/member/sungsan/password.skin.php');

    assert.match(source, /\$sungsan_password_title = isset\(\$g5\['title'\]\) \? \$g5\['title'\] : '';/);
    assert.match(source, /\$sungsan_password_mode = isset\(\$w\) \? \$w : '';/);
    assert.match(source, /\$sungsan_password_board_id = isset\(\$bo_table\) \? \$bo_table : '';/);
    assert.match(source, /\$sungsan_password_wr_id = isset\(\$wr_id\) \? \(int\) \$wr_id : 0;/);
    assert.match(source, /\$sungsan_password_comment_id = isset\(\$comment_id\) \? \(int\) \$comment_id : 0;/);
    assert.match(source, /name="w" value="<\?php echo get_text\(\$sungsan_password_mode\); \?>"/);
    assert.match(source, /name="bo_table" value="<\?php echo get_text\(\$sungsan_password_board_id\); \?>"/);
    assert.match(source, /name="wr_id" value="<\?php echo \(int\) \$sungsan_password_wr_id; \?>"/);
    assert.match(source, /name="comment_id" value="<\?php echo \(int\) \$sungsan_password_comment_id; \?>"/);
    assert.match(source, /else \$g5\['title'\] = \$sungsan_password_title;/);
    assert.doesNotMatch(source, /else \$g5\['title'\] = \$g5\['title'\];/);
    assert.doesNotMatch(source, /name="w" value="<\?php echo get_text\(\$w\); \?>"/);
    assert.doesNotMatch(source, /name="bo_table" value="<\?php echo get_text\(\$bo_table\); \?>"/);
    assert.doesNotMatch(source, /name="wr_id" value="<\?php echo get_text\(\$wr_id\); \?>"/);
    assert.doesNotMatch(source, /name="comment_id" value="<\?php echo get_text\(\$comment_id\); \?>"/);
  });

  it('escapes board write form actions and editable values before rendering forms', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /\$sungsan_write_action_url = isset\(\$action_url\) \? \$action_url : '';/, `${file} should normalize action_url`);
      assert.match(source, /\$sungsan_write_subject = isset\(\$subject\) \? \$subject : '';/, `${file} should normalize subject`);
      assert.match(source, /\$sungsan_write_content = isset\(\$content\) \? \$content : '';/, `${file} should normalize content`);
      assert.match(source, /action="<\?php echo get_text\(\$sungsan_write_action_url\); \?>"/, `${file} should escape normalized action_url`);
      assert.match(source, /id="wr_subject" name="wr_subject" value="<\?php echo get_text\(\$sungsan_write_subject\); \?>"/, `${file} should escape normalized subject`);
      assert.match(source, /<textarea id="wr_content" name="wr_content" required[\s\S]*?>\s*<\?php echo get_text\(\$sungsan_write_content\); \?><\/textarea>/, `${file} should escape normalized content`);
      assert.match(source, /href="<\?php echo get_text\(\$sungsan_cancel_url\); \?>"/, `${file} should escape cancel url`);
      assert.match(source, /\$sungsan_write_files = \(isset\(\$file\) && is_array\(\$file\)\) \? \$file : array\(\);/, `${file} should normalize existing file rows`);
      assert.match(source, /\$sungsan_write_file = isset\(\$sungsan_write_files\[\$i\]\) \? \$sungsan_write_files\[\$i\] : array\(\);/, `${file} should read existing file rows from the normalized list`);
      assert.match(source, /\$sungsan_write_file_exists = isset\(\$sungsan_write_file\['file'\]\) \? \$sungsan_write_file\['file'\] : '';/, `${file} should normalize existing file state`);
      assert.match(source, /\$sungsan_write_file_source = isset\(\$sungsan_write_file\['source'\]\) \? \$sungsan_write_file\['source'\] : '';/, `${file} should normalize existing file label`);
      assert.match(source, /\$sungsan_write_file_size = isset\(\$sungsan_write_file\['size'\]\) \? \$sungsan_write_file\['size'\] : '';/, `${file} should normalize existing file size`);
      assert.match(source, /\$sungsan_write_file_delete_id = 'bf_file_del_'\.\$i;/, `${file} should create a stable delete checkbox id`);
      assert.match(source, /if \(\$sungsan_write_mode === 'u' && \$sungsan_write_file_exists !== ''\)/, `${file} should test normalized file state`);
      assert.match(source, /<div class="ss-existing-file">/, `${file} should render existing attachments as a distinct state`);
      assert.match(source, /get_text\(\$sungsan_write_file_source\)/, `${file} should escape normalized existing file label`);
      assert.match(source, /get_text\(\$sungsan_write_file_size\)/, `${file} should escape normalized existing file size`);
      assert.match(source, /id="<\?php echo get_text\(\$sungsan_write_file_delete_id\); \?>"/, `${file} should escape delete checkbox id`);
      assert.match(source, /for="<\?php echo get_text\(\$sungsan_write_file_delete_id\); \?>"/, `${file} should connect delete checkbox label`);

      assert.doesNotMatch(source, /action="<\?php echo \$action_url/);
      assert.doesNotMatch(source, /action="<\?php echo get_text\(\$action_url\); \?>"/);
      assert.doesNotMatch(source, /value="<\?php echo \$subject/);
      assert.doesNotMatch(source, /value="<\?php echo get_text\(\$subject\); \?>"/);
      assert.doesNotMatch(source, /<textarea id="wr_content" name="wr_content" required><\?php echo \$content/);
      assert.doesNotMatch(source, /get_text\(\$content\)/);
      assert.doesNotMatch(source, /href="<\?php echo \$sungsan_cancel_url/);
      assert.doesNotMatch(source, /\$w === 'u'/);
      assert.doesNotMatch(source, /\$sungsan_write_file = isset\(\$file\[\$i\]\) \? \$file\[\$i\] : array\(\);/);
      assert.doesNotMatch(source, /isset\(\$file\[\$i\]\['file'\]\)/);
      assert.doesNotMatch(source, /get_text\(\$file\[\$i\]\['source'\]\)/);
    }

    const news = read('src/skin/board/sungsan_news/write.skin.php');

    for (const field of ['legacy_board_id', 'legacy_post_id', 'review_flag', 'review_reason']) {
      assert.match(news, new RegExp(`value="<\\?php echo get_text\\(\\$${field}\\); \\?>"`), `news write should escape ${field}`);
      assert.doesNotMatch(news, new RegExp(`value="<\\?php echo \\$${field}; \\?>"`), `news write should not echo raw ${field}`);
    }

    assert.match(news, /<option value="<\?php echo get_text\(\$category\); \?>"<\?php echo sungsan_selected\(isset\(\$ca_name\) \? \$ca_name : '', \$category\); \?>><\?php echo get_text\(\$category\); \?><\/option>/);
    assert.match(news, /<option value="<\?php echo get_text\(\$slug\); \?>"<\?php echo sungsan_selected\(\$group_slug, \$slug\); \?>><\?php echo get_text\(\$label\); \?><\/option>/);
    assert.match(news, /\$sungsan_event_start_date = isset\(\$write\['wr_3'\]\) \? \$write\['wr_3'\] : '';/);
    assert.match(news, /\$sungsan_event_end_date = isset\(\$write\['wr_4'\]\) \? \$write\['wr_4'\] : '';/);
    assert.match(news, /id="wr_3" name="wr_3" type="date" value="<\?php echo get_text\(\$sungsan_event_start_date\); \?>"/);
    assert.match(news, /id="wr_4" name="wr_4" type="date" value="<\?php echo get_text\(\$sungsan_event_end_date\); \?>"/);
    assert.doesNotMatch(news, /<option value="<\?php echo \$category; \?>"/);
    assert.doesNotMatch(news, /<option value="<\?php echo \$slug; \?>"/);
    assert.doesNotMatch(news, /><\?php echo \$category; \?><\/option>/);
    assert.doesNotMatch(news, /><\?php echo \$label; \?><\/option>/);
    assert.doesNotMatch(news, /value="<\?php echo isset\(\$write\['wr_3'\]\) \? get_text\(\$write\['wr_3'\]\) : ''; \?>"/);
    assert.doesNotMatch(news, /value="<\?php echo isset\(\$write\['wr_4'\]\) \? get_text\(\$write\['wr_4'\]\) : ''; \?>"/);
  });

  it('routes board write cancel links to list for new posts and view for edits', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(
        source,
        /\$sungsan_write_list_href = isset\(\$list_href\) \? \$list_href : get_pretty_url\(\$sungsan_write_board_id\);/,
        `${file} should default the list cancellation target`,
      );
      assert.match(
        source,
        /\$sungsan_cancel_url = \(\$sungsan_write_mode === 'u' && \$sungsan_write_wr_id > 0\) \? get_pretty_url\(\$sungsan_write_board_id, \$sungsan_write_wr_id\) : \$sungsan_write_list_href;/,
        `${file} should return edit cancellations to the current post`,
      );
      assert.match(
        source,
        /[\s\S]/,
        `${file} should render the escaped cancel target`,
      );
      assert.doesNotMatch(
        source,
        /a^/,
        `${file} should not send every cancellation to the list`,
      );
    }
  });

  it('escapes board list and view links and text metadata before rendering posts', () => {
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');

    assert.match(freeList, /href="<\?php echo sungsan_esc_href\(\$sungsan_free_write_href\); \?>"/);
    assert.match(freeList, /\$sungsan_free_row = \$sungsan_free_rows\[\$i\];/);
    assert.match(freeList, /\$sungsan_free_post_href = isset\(\$sungsan_free_row\['href'\]\) \? \$sungsan_free_row\['href'\] : '#';/);
    assert.match(freeList, /\$sungsan_free_post_subject = function_exists\('sungsan_decode_display_entities'\) \? sungsan_decode_display_entities\(isset\(\$sungsan_free_row\['subject'\]\) \? \$sungsan_free_row\['subject'\] : ''\) : \(isset\(\$sungsan_free_row\['subject'\]\) \? \$sungsan_free_row\['subject'\] : ''\);/);
    assert.match(freeList, /\$sungsan_free_post_writer = isset\(\$sungsan_free_row\['wr_name'\]\) \? \$sungsan_free_row\['wr_name'\] : '';/);
    assert.match(freeList, /\$sungsan_free_post_datetime = isset\(\$sungsan_free_row\['datetime'\]\) \? \$sungsan_free_row\['datetime'\] : \(isset\(\$sungsan_free_row\['datetime2'\]\) \? \$sungsan_free_row\['datetime2'\] : ''\);/);
    assert.match(freeList, /\$sungsan_free_post_date = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/', \$sungsan_free_post_datetime\) \? substr\(\$sungsan_free_post_datetime, 0, 10\) : \(isset\(\$sungsan_free_row\['datetime2'\]\) \? \$sungsan_free_row\['datetime2'\] : ''\);/);
    assert.match(freeList, /\$sungsan_free_post_hits = isset\(\$sungsan_free_row\['wr_hit'\]\) \? \(int\) \$sungsan_free_row\['wr_hit'\] : 0;/);
    assert.match(freeList, /\$sungsan_post_href = \(!\$sungsan_free_is_member && !\$sungsan_free_can_read\) \? sungsan_login_url\(\$sungsan_free_post_href\) : \$sungsan_free_post_href;/);
    assert.match(freeList, /href="<\?php echo sungsan_esc_href\(\$sungsan_post_href\); \?>"/);
    assert.match(freeList, /get_text\(\$sungsan_free_post_subject\)/);
    // 검색 결과 제목은 코어 강조 태그(<b class="sch_word">)만 살리는 헬퍼로 렌더(글자 그대로 노출 방지).
    assert.match(freeList, /sungsan_highlight_search_subject\(\$sungsan_free_post_subject\)/);
    assert.match(freeList, /get_text\(\$sungsan_free_post_writer\)/);
    assert.match(freeList, /get_text\(\$sungsan_free_post_date\)/);
    assert.match(freeList, /number_format\(\$sungsan_free_post_hits\)/);
    assert.doesNotMatch(freeList, /href="<\?php echo \$write_href/);
    assert.doesNotMatch(freeList, /href="<\?php echo get_text\(\$write_href\); \?>"/);
    assert.doesNotMatch(freeList, /href="<\?php echo get_text\(\$list\[\$i\]\['href'\]\); \?>"/);
    assert.doesNotMatch(freeList, /get_text\(\$list\[\$i\]\['subject'\]\)/);
    assert.doesNotMatch(freeList, /get_text\(\$list\[\$i\]\['wr_name'\]\)/);
    assert.doesNotMatch(freeList, /get_text\(\$list\[\$i\]\['datetime2'\]\)/);
    assert.doesNotMatch(freeList, /number_format\(\(int\) \$list\[\$i\]\['wr_hit'\]\)/);
    assert.doesNotMatch(freeList, /echo \$list\[\$i\]\['name'\]/);
    // 글 번호: 가장 오래된 글=1. 코어 전체 수($total_count)에서 페이지 오프셋·행 위치를 빼 최신순을 뒤집는다.
    // 자유게시판은 '쌓여온 기록의 인덱스'로 번호를 은은히 유지하고, 규모는 목록 위 '전체 N개'로 함께 전한다.
    assert.match(freeList, /\$sungsan_free_total = isset\(\$total_count\) \? \(int\) \$total_count :/);
    assert.match(freeList, /\$sungsan_free_number = max\(1, \$sungsan_free_total - \(\(\$sungsan_free_page - 1\) \* \$sungsan_free_page_rows \+ \$i\)\);/);
    assert.match(freeList, /<span class="ss-post-number"><\?php echo \$sungsan_free_number; \?><\/span>/);
    assert.match(freeList, /<p class="ss-list-total">[\s\S]*?number_format\(\$sungsan_free_total\)/);
    assert.doesNotMatch(freeList, /\$sungsan_free_number = \(\$sungsan_free_page - 1\) \* \$sungsan_free_page_rows \+ \(\$i \+ 1\);/);

    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_board_list_rows_by_datetime\(\$bo_table, \$args = array\(\)\)/);
    assert.match(extend, /order by wr_datetime desc, wr_id desc/);
    assert.match(extend, /\$row\['href'\] = sungsan_board_href\(\$board_id, \$row\['wr_id'\]\);/);
    assert.match(extend, /\$row\['subject'\] = sungsan_decode_display_entities\(\$row\['wr_subject'\]\);/);
    assert.match(newsList, /\$sungsan_news_latest_rows = sungsan_board_list_rows_by_datetime\(\$sungsan_news_board_id, array\(/);
    assert.match(newsList, /'searchFields' => \$sungsan_news_search_fields,/);
    assert.match(newsList, /\$sungsan_news_rows = is_array\(\$sungsan_news_latest_rows\) \? \$sungsan_news_latest_rows : \$sungsan_news_fallback_rows;/);
    assert.match(newsList, /\$sungsan_news_row = \$sungsan_news_rows\[\$i\];/);
    assert.match(newsList, /\$sungsan_news_post_raw_href = isset\(\$sungsan_news_row\['href'\]\) \? \$sungsan_news_row\['href'\] : '#';/);
    assert.match(newsList, /\$sungsan_news_post_href = \(!\$sungsan_news_is_member && !\$can_read_post\) \? sungsan_login_url\(\$sungsan_news_post_raw_href\) : \$sungsan_news_post_raw_href;/);
    assert.match(newsList, /\$sungsan_news_post_category = isset\(\$sungsan_news_row\['ca_name'\]\) \? \$sungsan_news_row\['ca_name'\] : '';/);
    assert.match(newsList, /\$sungsan_news_post_subject = sungsan_strip_duplicate_subject_category\(isset\(\$sungsan_news_row\['subject'\]\) \? \$sungsan_news_row\['subject'\] : '', \$sungsan_news_post_category\);/);
    assert.match(newsList, /\$sungsan_news_post_datetime = isset\(\$sungsan_news_row\['datetime'\]\) \? \$sungsan_news_row\['datetime'\] : \(isset\(\$sungsan_news_row\['datetime2'\]\) \? \$sungsan_news_row\['datetime2'\] : ''\);/);
    assert.match(newsList, /\$sungsan_news_post_date = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/', \$sungsan_news_post_datetime\) \? substr\(\$sungsan_news_post_datetime, 0, 10\) : \(isset\(\$sungsan_news_row\['datetime2'\]\) \? \$sungsan_news_row\['datetime2'\] : ''\);/);
    assert.match(newsList, /\$sungsan_news_post_hits = isset\(\$sungsan_news_row\['wr_hit'\]\) \? \(int\) \$sungsan_news_row\['wr_hit'\] : 0;/);
    assert.match(newsList, /href="<\?php echo sungsan_esc_href\(\$sungsan_news_post_href\); \?>"/);
    assert.match(newsList, /get_text\(\$sungsan_news_post_subject\)/);
    assert.match(newsList, /get_text\(\$sungsan_news_post_category\)/);
    assert.match(newsList, /sungsan_get_organization_group_label\(isset\(\$sungsan_news_row\['wr_1'\]\) \? \$sungsan_news_row\['wr_1'\] : ''\)/);
    assert.match(newsList, /\$sungsan_news_show_group = \$group_label !== '' && \$group_label !== \$sungsan_news_post_category;/);
    assert.match(newsList, /get_text\(\$sungsan_news_post_date\)/);
    assert.match(newsList, /number_format\(\$sungsan_news_post_hits\)/);
    assert.doesNotMatch(newsList, /href="<\?php echo \$list\[\$i\]\['href'\]/);
    assert.doesNotMatch(newsList, /get_text\(\$list\[\$i\]\['subject'\]\)/);
    assert.doesNotMatch(newsList, /get_text\(\$list\[\$i\]\['ca_name'\]\)/);
    assert.doesNotMatch(newsList, /get_text\(\$list\[\$i\]\['datetime2'\]\)/);
    assert.doesNotMatch(newsList, /number_format\(\(int\) \$list\[\$i\]\['wr_hit'\]\)/);
    assert.match(newsList, /\$sungsan_news_list_url = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param.\$sungsan_news_search_query;/);
    assert.match(newsList, /\$sungsan_category_href = G5_BBS_URL\.'\/board\.php\?bo_table='.\$sungsan_news_board_param\.'&sca='\.urlencode\(\$category\).\$sungsan_news_search_query;/);
    assert.match(newsList, /href="<\?php echo sungsan_esc_href\(\$sungsan_news_list_url\); \?>"/);
    assert.match(newsList, /href="<\?php echo sungsan_esc_href\(\$sungsan_category_href\); \?>"/);
    assert.match(newsList, /<input type="hidden" name="bo_table" value="<\?php echo get_text\(\$sungsan_news_board_id\); \?>">/);
    assert.match(newsList, /<\?php echo get_text\(\$category\); \?><\/a>/);
    assert.doesNotMatch(newsList, /href="<\?php echo G5_BBS_URL; \?>\/board\.php\?bo_table=/);
    assert.doesNotMatch(newsList, /bo_table=<\?php echo \$bo_table; \?>/);
    assert.doesNotMatch(newsList, /><\?php echo \$category; \?><\/a>/);
    // 글 번호(가장 오래된 글=1)는 두 게시판에 은은한 인덱스로 두고, 규모는 목록 위 '전체 N개'로 한 번만 전한다.
    assert.match(extend, /function sungsan_board_list_where_clauses\(\$args = array\(\)\)/);
    assert.match(extend, /function sungsan_board_list_total_by_datetime\(\$bo_table, \$args = array\(\)\)/);
    assert.match(extend, /select count\(\*\) as cnt from \{\$write_table\}/);
    // 검색어 강조 태그만 안전하게 보존하는 헬퍼(나머지는 이스케이프 → XSS 안전).
    assert.match(extend, /function sungsan_highlight_search_subject\(\$subject\)/);
    assert.match(newsList, /\$sungsan_news_total = function_exists\('sungsan_board_list_total_by_datetime'\) \? sungsan_board_list_total_by_datetime\(/);
    assert.match(newsList, /<p class="ss-list-total">[\s\S]*?number_format\(\$sungsan_news_total\)/);
    assert.match(newsList, /\$sungsan_news_number = max\(1, \$sungsan_news_total - \(\(\$sungsan_news_page - 1\) \* \$sungsan_news_page_rows \+ \$i\)\);/);
    assert.match(newsList, /<span class="ss-post-number"><\?php echo \$sungsan_news_number; \?><\/span>/);

    for (const file of [
      'src/skin/board/sungsan_news/view.skin.php',
      'src/skin/board/sungsan_free/view.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /\$sungsan_view_writer = isset\(\$view\['wr_name'\]\) \? \$view\['wr_name'\] : '';/, `${file} should normalize view author`);
      assert.match(source, /\$sungsan_view_date = isset\(\$view\['datetime'\]\) \? \$view\['datetime'\] : '';/, `${file} should normalize view datetime`);
      assert.match(source, /\$sungsan_view_hits = isset\(\$view\['wr_hit'\]\) \? \(int\) \$view\['wr_hit'\] : 0;/, `${file} should normalize view hit count`);
      assert.match(source, /\$sungsan_view_content = isset\(\$view\['content'\]\) \? sungsan_sanitize_rendered_html\(\$view\['content'\]\) : '';/, `${file} should normalize view content`);
      assert.match(source, /\$sungsan_view_list_href = isset\(\$list_href\) \? \$list_href : get_pretty_url\(\$sungsan_view_board_id\);/, `${file} should normalize the list action href`);
      assert.match(source, /\$sungsan_view_update_href = isset\(\$update_href\) \? \$update_href : '';/, `${file} should normalize the update action href`);
      assert.match(source, /\$sungsan_view_delete_href = isset\(\$delete_href\) \? \$delete_href : '';/, `${file} should normalize the delete action href`);
      assert.match(source, /\$sungsan_view_files = function_exists\('sungsan_view_attachments'\)/, `${file} should normalize the attachment list via the stale-counter-safe helper`);
      assert.match(source, /\$sungsan_view_file_count = isset\(\$sungsan_view_files\['count'\]\) \? max\(0, \(int\) \$sungsan_view_files\['count'\]\) : 0;/, `${file} should normalize the attachment count`);
      assert.match(source, /get_text\(\$sungsan_view_subject\)/, `${file} should escape view subject`);
      assert.match(source, /get_text\(\$sungsan_view_date\)/, `${file} should escape view datetime`);
      assert.match(source, /get_text\(\$sungsan_view_writer\)/, `${file} should escape view author name`);
      assert.match(source, /number_format\(\$sungsan_view_hits\)/, `${file} should render normalized hit count`);
      assert.match(source, /get_view_thumbnail\(\$sungsan_view_content\)/, `${file} should render normalized content`);
      assert.match(source, /if \(\$sungsan_view_file_count > 0\)/, `${file} should render attachments from the normalized count`);
      assert.match(source, /for \(\$i = 0; \$i < \$sungsan_view_file_count; \$i\+\+\)/, `${file} should loop over normalized attachment count`);
      assert.match(source, /\$sungsan_view_file = isset\(\$sungsan_view_files\[\$i\]\) \? \$sungsan_view_files\[\$i\] : array\(\);/, `${file} should normalize each attachment row`);
      assert.match(source, /\$sungsan_view_file_href = isset\(\$sungsan_view_file\['href'\]\) \? \$sungsan_view_file\['href'\] : '#';/, `${file} should normalize attachment href`);
      assert.match(source, /\$sungsan_view_file_source = isset\(\$sungsan_view_file\['source'\]\) \? \$sungsan_view_file\['source'\] : '';/, `${file} should normalize attachment name`);
      assert.match(source, /if \(\$sungsan_view_file_source !== ''\)/, `${file} should test normalized attachment name`);
      assert.match(source, /href="<\?php echo sungsan_esc_href\(\$sungsan_view_file_href\); \?>"/, `${file} should escape attachment href`);
      assert.match(source, /get_text\(\$sungsan_view_file_source\)/, `${file} should escape attachment source`);
      assert.match(source, /href="<\?php echo sungsan_esc_href\(\$sungsan_view_list_href\); \?>"/, `${file} should escape normalized list href`);
      assert.match(source, /href="<\?php echo sungsan_esc_href\(\$sungsan_view_update_href\); \?>"/, `${file} should escape normalized update href`);
      assert.match(source, /href="<\?php echo sungsan_esc_href\(\$sungsan_view_delete_href\); \?>"/, `${file} should escape normalized delete href`);

      assert.doesNotMatch(source, /get_text\(\$view\['wr_subject'\]\)/);
      assert.doesNotMatch(source, /echo \$view\['datetime'\]/);
      assert.doesNotMatch(source, /get_text\(\$view\['datetime'\]\)/);
      assert.doesNotMatch(source, /echo \$view\['name'\]/);
      assert.doesNotMatch(source, /get_text\(\$view\['wr_name'\]\)/);
      assert.doesNotMatch(source, /number_format\(\$view\['wr_hit'\]\)/);
      assert.doesNotMatch(source, /number_format\(\(int\) \$view\['wr_hit'\]\)/);
      assert.doesNotMatch(source, /get_view_thumbnail\(\$view\['content'\]\)/);
      assert.doesNotMatch(source, /if \(!empty\(\$view\['file'\]\['count'\]\)\)/);
      assert.doesNotMatch(source, /for \(\$i = 0; \$i < \$view\['file'\]\['count'\]; \$i\+\+\)/);
      assert.doesNotMatch(source, /\$sungsan_view_file = isset\(\$view\['file'\]\[\$i\]\) \? \$view\['file'\]\[\$i\] : array\(\);/);
      assert.doesNotMatch(source, /href="<\?php echo \$view\['file'\]\[\$i\]\['href'\]/);
      assert.doesNotMatch(source, /get_text\(\$view\['file'\]\[\$i\]\['href'\]\)/);
      assert.doesNotMatch(source, /get_text\(\$view\['file'\]\[\$i\]\['source'\]\)/);
      assert.doesNotMatch(source, /href="<\?php echo \$list_href/);
      assert.doesNotMatch(source, /href="<\?php echo \$update_href/);
      assert.doesNotMatch(source, /href="<\?php echo \$delete_href/);
      assert.doesNotMatch(source, /get_text\(\$list_href\)/);
      assert.doesNotMatch(source, /get_text\(\$update_href\)/);
      assert.doesNotMatch(source, /get_text\(\$delete_href\)/);
    }

    const newsView = read('src/skin/board/sungsan_news/view.skin.php');

    assert.match(newsView, /\$sungsan_view_category = isset\(\$view\['ca_name'\]\) \? \$view\['ca_name'\] : '';/);
    assert.match(newsView, /\$sungsan_view_subject = sungsan_strip_duplicate_subject_category\(isset\(\$view\['wr_subject'\]\) \? \$view\['wr_subject'\] : '', \$sungsan_view_category\);/);
    assert.match(newsView, /sungsan_get_organization_group_label\(isset\(\$view\['wr_1'\]\) \? \$view\['wr_1'\] : ''\)/);
    assert.match(newsView, /\$sungsan_view_show_group = \$group_label !== '' && \$group_label !== \$sungsan_view_category;/);
    assert.match(newsView, /if \(\$sungsan_view_show_category\) \{ \?><span class="ss-badge"><\?php echo get_text\(\$sungsan_view_category\); \?><\/span><\?php \} \?>/);
    assert.doesNotMatch(newsView, /get_text\(\$view\['ca_name'\]\)/);
  });

  it('normalizes board list chrome values before rendering', () => {
    const cases = [
      {
        file: 'src/skin/board/sungsan_news/list.skin.php',
        boardId: 'sungsan_news_board_id',
        subject: 'sungsan_news_board_subject',
        writeHref: 'sungsan_news_write_href',
        writePages: 'sungsan_news_write_pages',
        rows: 'sungsan_news_rows',
        fallbackId: 'news',
        fallbackSubject: 'news',
      },
      {
        file: 'src/skin/board/sungsan_free/list.skin.php',
        boardId: 'sungsan_free_board_id',
        subject: 'sungsan_free_board_subject',
        writeHref: 'sungsan_free_write_href',
        writePages: 'sungsan_free_write_pages',
        rows: 'sungsan_free_rows',
        fallbackId: 'free',
        fallbackSubject: 'free',
      },
    ];

    for (const item of cases) {
      const source = read(item.file);

      assert.match(source, new RegExp(`\\$${item.boardId} = isset\\(\\$bo_table\\) \\? \\$bo_table : '${item.fallbackId}';`));
      if (item.subject === 'sungsan_news_board_subject') {
        assert.match(source, /\$sungsan_news_board_subject_raw = isset\(\$board\['bo_subject'\]\) \? \$board\['bo_subject'\] : '공지';/);
        assert.match(source, /\$sungsan_news_board_subject = \$sungsan_news_board_subject_raw === '소식' \? '공지' : \$sungsan_news_board_subject_raw;/);
      } else {
        assert.ok(source.includes(`$${item.subject} = isset($board['bo_subject']) ? $board['bo_subject'] : '`));
      }
      assert.match(source, new RegExp(`\\$${item.writeHref} = isset\\(\\$write_href\\) \\? \\$write_href : '';`));
      assert.match(source, new RegExp(`\\$${item.writePages} = isset\\(\\$write_pages\\) \\? \\$write_pages : '';`));
      if (item.rows === 'sungsan_news_rows') {
        assert.match(source, /\$sungsan_news_fallback_rows = \(isset\(\$list\) && is_array\(\$list\)\) \? \$list : array\(\);/);
        assert.match(source, /\$sungsan_news_rows = is_array\(\$sungsan_news_latest_rows\) \? \$sungsan_news_latest_rows : \$sungsan_news_fallback_rows;/);
      } else {
        assert.match(source, new RegExp(`\\$${item.rows} = \\(isset\\(\\$list\\) && is_array\\(\\$list\\)\\) \\? \\$list : array\\(\\);`));
      }
      assert.match(source, new RegExp(`<section class="ss-page-header">\\s*<div class="ss-container">\\s*<h1><\\?php echo get_text\\(\\$${item.subject}\\); \\?></h1>`));
      assert.match(source, new RegExp(`if \\(\\$${item.writeHref} !== ''\\)`));
      assert.match(source, new RegExp(`href="<\\?php echo sungsan_esc_href\\(\\$${item.writeHref}\\); \\?>"`));
      assert.match(source, new RegExp(`count\\(\\$${item.rows}\\)`));
      assert.match(source, new RegExp(`\\$${item.rows}\\[\\$i\\]`));
      assert.match(source, new RegExp(`if \\(\\$${item.writePages} !== ''\\)`));
      assert.ok(source.includes('<nav class="ss-pagination"'));
      assert.doesNotMatch(source, /get_text\(\$board\['bo_subject'\]\)/);
      assert.doesNotMatch(source, /if \(\$write_href\)/);
      assert.doesNotMatch(source, /href="<\?php echo get_text\(\$write_href\); \?>"/);
      assert.doesNotMatch(source, /count\(\$list\)/);
      assert.doesNotMatch(source, /\$list\[\$i\]/);
      assert.doesNotMatch(source, /if \(\$write_pages\)/);
      assert.doesNotMatch(source, /echo \$write_pages/);
    }
  });

  it('renders board list and detail dates as semantic time elements', () => {
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');

    assert.match(newsList, /\$sungsan_news_post_datetime = isset\(\$sungsan_news_row\['datetime'\]\) \? \$sungsan_news_row\['datetime'\] : \(isset\(\$sungsan_news_row\['datetime2'\]\) \? \$sungsan_news_row\['datetime2'\] : ''\);/);
    assert.match(newsList, /\$sungsan_news_post_date = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/', \$sungsan_news_post_datetime\) \? substr\(\$sungsan_news_post_datetime, 0, 10\) : \(isset\(\$sungsan_news_row\['datetime2'\]\) \? \$sungsan_news_row\['datetime2'\] : ''\);/);
    assert.ok(newsList.includes("$sungsan_news_post_datetime_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_news_post_datetime) ? str_replace(' ', 'T', $sungsan_news_post_datetime) : '';"));
    assert.match(newsList, /<\?php if \(\$sungsan_news_post_datetime_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_news_post_datetime_attr\); \?>"><\?php echo get_text\(\$sungsan_news_post_date\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$sungsan_news_post_date\); \?><\/span>/);
    assert.doesNotMatch(newsList, /<time datetime="<\?php echo get_text\(\$sungsan_news_post_datetime\); \?>"><\?php echo get_text\(\$sungsan_news_post_date\); \?><\/time>/);

    assert.match(freeList, /\$sungsan_free_post_datetime = isset\(\$sungsan_free_row\['datetime'\]\) \? \$sungsan_free_row\['datetime'\] : \(isset\(\$sungsan_free_row\['datetime2'\]\) \? \$sungsan_free_row\['datetime2'\] : ''\);/);
    assert.match(freeList, /\$sungsan_free_post_date = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/', \$sungsan_free_post_datetime\) \? substr\(\$sungsan_free_post_datetime, 0, 10\) : \(isset\(\$sungsan_free_row\['datetime2'\]\) \? \$sungsan_free_row\['datetime2'\] : ''\);/);
    assert.ok(freeList.includes("$sungsan_free_post_datetime_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_free_post_datetime) ? str_replace(' ', 'T', $sungsan_free_post_datetime) : '';"));
    assert.match(freeList, /<\?php if \(\$sungsan_free_post_datetime_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_free_post_datetime_attr\); \?>"><\?php echo get_text\(\$sungsan_free_post_date\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$sungsan_free_post_date\); \?><\/span>/);
    assert.doesNotMatch(freeList, /<time datetime="<\?php echo get_text\(\$sungsan_free_post_datetime\); \?>"><\?php echo get_text\(\$sungsan_free_post_date\); \?><\/time>/);

    for (const file of [
      'src/skin/board/sungsan_news/view.skin.php',
      'src/skin/board/sungsan_free/view.skin.php',
    ]) {
      const source = read(file);

      assert.ok(source.includes("$sungsan_view_date_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_view_date) ? str_replace(' ', 'T', $sungsan_view_date) : '';"), `${file} should normalize detail datetime attributes`);
      assert.match(source, /<\?php if \(\$sungsan_view_date_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_view_date_attr\); \?>"><\?php echo get_text\(\$sungsan_view_date\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$sungsan_view_date\); \?><\/span>/, `${file} should expose valid detail date attributes as time`);
      assert.doesNotMatch(source, /<time datetime="<\?php echo get_text\(\$sungsan_view_date\); \?>"><\?php echo get_text\(\$sungsan_view_date\); \?><\/time>/, `${file} should not use raw display dates as datetime attributes`);
    }
  });

  it('uses sanitized board detail titles for the browser tab', () => {
    const extend = read('src/extend/sungsan.php');
    const newsView = read('src/skin/board/sungsan_news/view.skin.php');
    const freeView = read('src/skin/board/sungsan_free/view.skin.php');

    assert.match(extend, /function sungsan_json_encode\(\$value\)/);
    assert.match(extend, /JSON_HEX_TAG \| JSON_HEX_AMP \| JSON_HEX_APOS \| JSON_HEX_QUOT/);
    assert.match(newsView, /\$sungsan_view_subject = sungsan_strip_duplicate_subject_category/);
    assert.match(newsView, /document\.title = subject \+ ' > 공지 \| ' \+ siteTitle;/);
    assert.match(newsView, /sungsan_json_encode\(\$sungsan_view_subject\)/);
    assert.match(freeView, /sungsan_decode_display_entities/);
    assert.match(freeView, /document\.title = subject \+ ' > 자유게시판 \| ' \+ siteTitle;/);
    assert.match(freeView, /sungsan_json_encode\(\$sungsan_view_subject\)/);
  });

  it('renders home and mypage summary dates as semantic time elements', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const mypage = read('src/pages/mypage.php');

    assert.match(extend, /\$row\['datetime'\] = \$row\['wr_datetime'\];/);
    assert.match(extend, /'datetime'\s*=>\s*\$row\['wr_datetime'\]/);

    // 갤러리 타일은 사진만 보여주므로 날짜 요소가 없다(검수 4). 홈 게시판 행과 마이페이지는 그대로 time 사용.
    assert.match(index, /\$sungsan_home_post_datetime = isset\(\$sungsan_home_post\['datetime'\]\) \? \$sungsan_home_post\['datetime'\] : \$sungsan_home_post_date;/);
    assert.ok(index.includes("$sungsan_home_post_datetime_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_home_post_datetime) ? str_replace(' ', 'T', $sungsan_home_post_datetime) : '';"));
    assert.match(index, /<\?php if \(\$sungsan_home_post_datetime_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_home_post_datetime_attr\); \?>"><\?php echo get_text\(\$sungsan_home_post_date\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$sungsan_home_post_date\); \?><\/span>/);
    assert.doesNotMatch(index, /<time datetime="<\?php echo get_text\(\$sungsan_home_post_datetime\); \?>"><\?php echo get_text\(\$sungsan_home_post_date\); \?><\/time>/);

    assert.match(mypage, /\$sungsan_recent_post_datetime = isset\(\$recent_posts\[\$i\]\['datetime'\]\) \? \$recent_posts\[\$i\]\['datetime'\] : \$recent_posts\[\$i\]\['date'\];/);
    assert.ok(mypage.includes("$sungsan_recent_post_datetime_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_recent_post_datetime) ? str_replace(' ', 'T', $sungsan_recent_post_datetime) : '';"));
    assert.match(mypage, /<\?php if \(\$sungsan_recent_post_datetime_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_recent_post_datetime_attr\); \?>"><\?php echo get_text\(\$recent_posts\[\$i\]\['date'\]\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$recent_posts\[\$i\]\['date'\]\); \?><\/span>/);
    assert.doesNotMatch(mypage, /<time datetime="<\?php echo get_text\(\$sungsan_recent_post_datetime\); \?>"><\?php echo get_text\(\$recent_posts\[\$i\]\['date'\]\); \?><\/time>/);
  });

  it('renders home media posts with GnuBoard thumbnails when available', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');

    assert.match(extend, /get_list_thumbnail\(\$board_id,\s*\$row\['wr_id'\]/);
    assert.match(extend, /thumb_src/);
    assert.match(index, /'thumbnail'\s*=>\s*true/);
    assert.match(index, /<img class="ss-media-thumb"/);
    assert.match(index, /loading="lazy"/);
    assert.match(css, /object-fit:\s*cover/);
  });

  it('aggregates home media from activity posts with image or video attachments', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');

    // 검수 2: gather all media-bearing notices regardless of visibility, at 400×400 thumbnails.
    assert.match(
      index,
      /\$photo_posts = sungsan_latest_board_posts\('news', array\('mediaOnly' => true, 'thumbnail' => true, 'thumbWidth' => 400, 'thumbHeight' => 400, 'limit' => 8\)\);/,
    );
    assert.doesNotMatch(index, /'visibility' => 'public'/);
    assert.doesNotMatch(index, /'groupSlug' => 'photo', 'thumbnail' => true/);

    assert.match(extend, /\$media_only = !empty\(\$args\['mediaOnly'\]\);/);
    assert.match(extend, /if \(isset\(\$args\['visibility'\]\)\) \{/);
    assert.match(extend, /\$where\[\] = "\(wr_2 = '"\.sql_escape_string\(\$visibility\)\."' or wr_2 = ''\)";/);
    assert.match(extend, /\$media_extensions = array\('jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm'\);/);
    assert.match(extend, /\$g5\['board_file_table'\]/);
    assert.match(extend, /sungsan_media_file\.bo_table = '\"\.sql_escape_string\(\$board_id\)\."'/);
    assert.match(extend, /sungsan_media_file\.wr_id = \{\$write_table\}\.wr_id/);
    assert.match(extend, /lower\(sungsan_media_file\.bf_source\)/);
    assert.match(extend, /lower\(sungsan_media_file\.bf_file\)/);
  });

  it('shows a visible home media fallback when thumbnails are unavailable', () => {
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');

    assert.doesNotMatch(index, /<span class="ss-media-thumb" aria-hidden="true"><\/span>/);
    assert.match(css, /\.ss-media-thumb-fallback\s*\{/);
    assert.match(css, /place-items:\s*center/);
    assert.match(css, /font-weight:\s*800/);
  });

  it('shows every gallery thumbnail to guests but gates the original post behind login (검수 2)', () => {
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');

    assert.match(index, /\$sungsan_home_is_member = !empty\(\$is_member\);/);
    assert.match(index, /\$sungsan_home_media_raw_href = isset\(\$sungsan_home_media_post\['href'\]\) \? \$sungsan_home_media_post\['href'\] : '#';/);
    // Public gallery posts open directly; only member-only posts gate guests to login.
    assert.match(index, /\$sungsan_home_media_can_read = function_exists\('sungsan_can_read_news_post'\) \? sungsan_can_read_news_post\(\$sungsan_home_media_post\) : \$sungsan_home_is_member;/);
    assert.match(index, /\$sungsan_home_media_requires_login = !\$sungsan_home_is_member && !\$sungsan_home_media_can_read;/);
    assert.match(index, /\$sungsan_home_media_href = \$sungsan_home_media_requires_login \? sungsan_login_url\(\$sungsan_home_media_raw_href\) : \$sungsan_home_media_raw_href;/);
    // 사진만 보여주는 직접 링크: 비회원→로그인, 회원/전체공개 글→원본 글. 별도 라이트박스 없이 바로 이동.
    assert.match(index, /<a class="ss-media-tile" href="<\?php echo sungsan_esc_href\(\$sungsan_home_media_href\); \?>" aria-label="<\?php echo get_text\(\$sungsan_home_media_label\); \?>">/);
    assert.doesNotMatch(index, /data-gallery-lightbox/);
    assert.doesNotMatch(index, /id="ss-gallery-lightbox"/);
    // The tile class stays static; access is enforced by the login redirect, not a restricted style.
    assert.doesNotMatch(index, /ss-media-tile<\?php echo/);
    assert.doesNotMatch(css, /\.ss-media-tile\.restricted\s*\{/);
    // Square 400×400 thumbnails that scale with the viewport rather than tiny fixed cells.
    assert.match(css, /\.ss-media-thumb\s*\{[\s\S]*?aspect-ratio:\s*1 \/ 1;/);
    assert.match(css, /\.ss-media-grid\s*\{[\s\S]*?grid-template-columns:\s*repeat\(auto-fill, minmax\(200px, 1fr\)\);/);
  });

  it('puts pinned home notices before ordinary latest notices', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');

    // 검수 C2: 홈 공지·자유는 각각 3개만, 이미지가 있으면 작은 썸네일도 함께 가져온다.
    assert.match(
      index,
      /\$notice_posts = sungsan_latest_board_posts\('news', array\('includeNotice' => true, 'limit' => 3, 'thumbnail' => true/,
    );
    assert.match(
      index,
      /\$free_posts = sungsan_latest_board_posts\('free', array\('limit' => 3, 'thumbnail' => true/,
    );
    assert.match(extend, /\$include_notice = !empty\(\$args\['includeNotice'\]\);/);
    assert.match(extend, /select bo_notice from \{\$g5\['board_table'\]\}/);
    assert.match(extend, /explode\(',', trim\(\$board_row\['bo_notice'\]\)\)/);
    assert.match(extend, /wr_id in \("\.implode\(',', \$notice_ids\)\."\)/);
    assert.match(extend, /\$where\[\] = 'wr_id not in \('\.implode\(',', \$notice_ids\)\.'\)';/);
    assert.match(extend, /\$row\['is_notice'\] = \$is_notice;/);
    assert.match(index, /\$sungsan_home_post_is_notice = !empty\(\$sungsan_home_post\['is_notice'\]\);/);
    assert.match(css, /\.ss-pin-label\s*\{/);
  });

  it('escapes home and latest post links and titles before rendering latest content', () => {
    const index = read('src/theme/sungsan/index.php');
    const latest = read('src/skin/latest/sungsan_list/latest.skin.php');

    assert.match(index, /\$sungsan_home_media_post = \$photo_posts\[\$i\];/);
    assert.match(index, /\$sungsan_home_media_raw_href = isset\(\$sungsan_home_media_post\['href'\]\) \? \$sungsan_home_media_post\['href'\] : '#';/);
    assert.match(index, /\$sungsan_home_media_thumb = isset\(\$sungsan_home_media_post\['thumb_src'\]\) \? \$sungsan_home_media_post\['thumb_src'\] : '';/);
    assert.match(index, /\$sungsan_home_media_subject = isset\(\$sungsan_home_media_post\['subject'\]\) \? \$sungsan_home_media_post\['subject'\] : '';/);
    // 갤러리 타일은 사진만 보여주는 직접 링크다: href·aria-label 은 이스케이프, 이미지는 장식용 alt=""(검수 4).
    assert.match(index, /\$sungsan_home_media_label = \$sungsan_home_media_requires_login \? \$sungsan_home_media_subject\.' \(로그인 후 원본 글 보기\)' : \$sungsan_home_media_subject;/);
    assert.match(index, /href="<\?php echo sungsan_esc_href\(\$sungsan_home_media_href\); \?>"/);
    assert.match(index, /aria-label="<\?php echo get_text\(\$sungsan_home_media_label\); \?>"/);
    assert.match(index, /<img class="ss-media-thumb" src="<\?php echo get_text\(\$sungsan_home_media_thumb\); \?>" alt="" loading="lazy">/);
    assert.match(index, /\$sungsan_home_post = \$posts\[\$i\];/);
    assert.match(index, /\$sungsan_home_post_raw_href = isset\(\$sungsan_home_post\['href'\]\) \? \$sungsan_home_post\['href'\] : '#';/);
    assert.match(index, /\$sungsan_home_post_category = isset\(\$sungsan_home_post\['ca_name'\]\) \? \$sungsan_home_post\['ca_name'\] : '';/);
    assert.match(index, /\$sungsan_home_post_subject = sungsan_strip_duplicate_subject_category\(isset\(\$sungsan_home_post\['subject'\]\) \? \$sungsan_home_post\['subject'\] : '', \$sungsan_home_post_category\);/);
    assert.match(index, /\$sungsan_home_post_date = isset\(\$sungsan_home_post\['date'\]\) \? \$sungsan_home_post\['date'\] : '';/);
    assert.match(index, /\$sungsan_home_post_datetime = isset\(\$sungsan_home_post\['datetime'\]\) \? \$sungsan_home_post\['datetime'\] : \$sungsan_home_post_date;/);
    assert.match(index, /href="<\?php echo sungsan_esc_href\(\$sungsan_home_post_href\); \?>"/);
    assert.match(index, /get_text\(\$sungsan_home_post_subject\)/);
    assert.match(index, /get_text\(\$sungsan_home_post_category\)/);
    assert.match(index, /get_text\(\$sungsan_home_post_datetime_attr\)/);
    assert.match(index, /get_text\(\$sungsan_home_post_date\)/);
    assert.doesNotMatch(index, /href="<\?php echo \$photo_posts\[\$i\]\['href'\]/);
    assert.doesNotMatch(index, /get_text\(\$photo_posts\[\$i\]\['href'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$photo_posts\[\$i\]\['thumb_src'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$photo_posts\[\$i\]\['thumb_alt'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$photo_posts\[\$i\]\['subject'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$photo_posts\[\$i\]\['date'\]\)/);
    assert.doesNotMatch(index, /href="<\?php echo \$sungsan_home_post_href/);
    assert.doesNotMatch(index, /htmlspecialchars_decode\(\$posts\[\$i\]\['href'\]/);
    assert.doesNotMatch(index, /get_text\(\$posts\[\$i\]\['subject'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$posts\[\$i\]\['ca_name'\]\)/);
    assert.doesNotMatch(index, /get_text\(\$posts\[\$i\]\['date'\]\)/);
    assert.doesNotMatch(index, /echo \$posts\[\$i\]\['subject'\]/);

    assert.match(latest, /\$sungsan_latest_row = \$sungsan_latest_rows\[\$i\];/);
    assert.match(latest, /\$sungsan_latest_href = isset\(\$sungsan_latest_row\['href'\]\) \? \$sungsan_latest_row\['href'\] : '#';/);
    assert.match(latest, /\$sungsan_latest_category = isset\(\$sungsan_latest_row\['ca_name'\]\) \? \$sungsan_latest_row\['ca_name'\] : '';/);
    assert.match(latest, /\$sungsan_latest_subject = sungsan_strip_duplicate_subject_category\(isset\(\$sungsan_latest_row\['subject'\]\) \? \$sungsan_latest_row\['subject'\] : '', \$sungsan_latest_category\);/);
    assert.match(latest, /\$sungsan_latest_datetime = isset\(\$sungsan_latest_row\['datetime'\]\) \? \$sungsan_latest_row\['datetime'\] : \(isset\(\$sungsan_latest_row\['datetime2'\]\) \? \$sungsan_latest_row\['datetime2'\] : ''\);/);
    assert.match(latest, /\$sungsan_latest_date = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\/', \$sungsan_latest_datetime\) \? substr\(\$sungsan_latest_datetime, 0, 10\) : \(isset\(\$sungsan_latest_row\['datetime2'\]\) \? \$sungsan_latest_row\['datetime2'\] : ''\);/);
    assert.match(latest, /\$sungsan_latest_datetime_attr = preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\( \\d\{2\}:\\d\{2\}:\\d\{2\}\)\?\$\/', \$sungsan_latest_datetime\) \? str_replace\(' ', 'T', \$sungsan_latest_datetime\) : '';/);
    assert.match(latest, /href="<\?php echo sungsan_esc_href\(\$sungsan_latest_href\); \?>"/);
    assert.match(latest, /get_text\(\$sungsan_latest_subject\)/);
    assert.match(latest, /get_text\(\$sungsan_latest_category\)/);
    assert.match(latest, /get_text\(\$sungsan_latest_date\)/);
    assert.match(latest, /<time datetime="<\?php echo get_text\(\$sungsan_latest_datetime_attr\); \?>"><\?php echo get_text\(\$sungsan_latest_date\); \?><\/time>/);
    assert.match(latest, /<div class="ss-post-list ss-post-list-compact">/);
    assert.doesNotMatch(latest, /href="<\?php echo \$list\[\$i\]\['href'\]/);
    assert.doesNotMatch(latest, /get_text\(\$list\[\$i\]\['href'\]\)/);
    assert.doesNotMatch(latest, /get_text\(\$list\[\$i\]\['subject'\]\)/);
    assert.doesNotMatch(latest, /get_text\(\$list\[\$i\]\['ca_name'\]\)/);
    assert.doesNotMatch(latest, /get_text\(\$list\[\$i\]\['datetime2'\]\)/);
    assert.doesNotMatch(latest, /\$sungsan_latest_row = \$list\[\$i\];/);
  });

  it('normalizes latest skin rows before rendering', () => {
    const latest = read('src/skin/latest/sungsan_list/latest.skin.php');

    assert.match(latest, /\$sungsan_latest_rows = \(isset\(\$list\) && is_array\(\$list\)\) \? \$list : array\(\);/);
    assert.match(latest, /for \(\$i = 0; \$i < count\(\$sungsan_latest_rows\); \$i\+\+\)/);
    assert.match(latest, /\$sungsan_latest_row = \$sungsan_latest_rows\[\$i\];/);
    assert.match(latest, /if \(count\(\$sungsan_latest_rows\) === 0\)/);
    assert.doesNotMatch(latest, /count\(\$list\)/);
    assert.doesNotMatch(latest, /\$list\[\$i\]/);
  });

  it('escapes home page static action and section URLs before rendering attributes', () => {
    const index = read('src/theme/sungsan/index.php');

    for (const variable of [
      'ss_home_news_url',
      'ss_home_free_url',
    ]) {
      assert.match(index, new RegExp(`\\$${variable} = `), `home should define ${variable}`);
      assert.match(
        index,
        new RegExp(`href="<\\?php echo get_text\\(\\$${variable}\\); \\?>"`),
        `home should escape ${variable}`,
      );
    }

    assert.doesNotMatch(index, /href="<\?php echo G5_URL; \?>/);
    assert.doesNotMatch(index, /href="<\?php echo G5_BBS_URL; \?>/);
  });

  it('marks home free-board posts as member-readable before visitors open them', () => {
    const index = read('src/theme/sungsan/index.php');

    assert.match(index, /function sungsan_render_home_board_posts\(\$posts, \$bo_table\)/);
    assert.match(index, /\$sungsan_home_is_free = \(\$bo_table === 'free'\);/);
    assert.match(index, /\$sungsan_home_post_can_read = function_exists\('sungsan_can_read_free_post'\) \? sungsan_can_read_free_post\(\$sungsan_home_post\) : \$sungsan_home_is_member;/);
    assert.match(index, /sungsan_render_home_board_posts\(\$free_posts, 'free'\);/);
  });

  it('keeps guest home free-board rows title-only until login', () => {
    const index = read('src/theme/sungsan/index.php');

    assert.match(index, /function sungsan_render_home_board_posts\(\$posts, \$bo_table\)[\s\S]*?\$sungsan_home_is_member = !empty\(\$is_member\);/);
    // Free posts show writer/date meta only to members; guests get a title-only row.
    assert.match(index, /\$sungsan_home_show_meta = !\(\$sungsan_home_is_free && !\$sungsan_home_is_member\);/);
    assert.match(index, /<\?php if \(\$sungsan_home_show_meta\) \{ \?>\s*<div class="ss-meta">/);
    assert.doesNotMatch(index, /\$post\['access_label'\] = '회원 열람';/);
  });

  it('sends guest home free-board post clicks to login with the post as return target', () => {
    const index = read('src/theme/sungsan/index.php');

    assert.match(index, /global \$is_member;/);
    assert.match(index, /\$sungsan_home_is_member = !empty\(\$is_member\);/);
    assert.match(index, /\$sungsan_home_requires_login = !\$sungsan_home_is_member && !\$sungsan_home_post_can_read;/);
    assert.match(index, /\$sungsan_home_post_href = \$sungsan_home_requires_login \? sungsan_login_url\(\$sungsan_home_post_raw_href\) : \$sungsan_home_post_raw_href;/);
    assert.match(index, /class="ss-post-row<\?php echo \$sungsan_home_show_thumb \? ' has-thumb' : ''; \?><\?php echo !\$sungsan_home_post_can_read \? ' restricted' : ''; \?>"/);
    assert.match(index, /href="<\?php echo sungsan_esc_href\(\$sungsan_home_post_href\); \?>"/);
  });

  it('keeps restricted news posts visible in home summaries while marking visibility', () => {
    const extend = read('src/extend/sungsan.php');
    const index = read('src/theme/sungsan/index.php');
    const latestFunction = extend.match(/function sungsan_latest_board_posts\(\$bo_table, \$args = array\(\)\)[\s\S]*?\n}\r?\n\r?\nfunction sungsan_member_recent_posts/)[0];

    assert.match(latestFunction, /sungsan_review_visibility_sql\(\)/);
    assert.doesNotMatch(latestFunction, /\$level = isset\(\$member\['mb_level'\]\)/);
    assert.doesNotMatch(latestFunction, /wr_2 = 'public'/);
    assert.doesNotMatch(latestFunction, /wr_2 in \('public', 'member'\)/);

    assert.match(index, /\$sungsan_home_post_can_read = function_exists\('sungsan_can_read_news_post'\) \? sungsan_can_read_news_post\(\$sungsan_home_post\) : true;/);
    assert.match(index, /class="ss-post-row<\?php echo \$sungsan_home_show_thumb \? ' has-thumb' : ''; \?><\?php echo !\$sungsan_home_post_can_read \? ' restricted' : ''; \?>"/);
    assert.match(index, /\$sungsan_home_requires_login = !\$sungsan_home_is_member && !\$sungsan_home_post_can_read;/);
  });

  it('uses an operational empty state for home media instead of migration placeholders', () => {
    const index = read('src/theme/sungsan/index.php');

    assert.match(index, /if \(count\(\$photo_posts\) === 0\)[\s\S]*?class="ss-panel ss-empty-state ss-gallery-empty"/);
    assert.doesNotMatch(index, /migration/i);
    assert.doesNotMatch(index, /dummy/i);
  });

  it('keeps introduction sections and shows the official images when available', () => {
    const intro = read('src/theme/sungsan/page/intro.php');
    const css = read('src/scss/main.scss');

    for (const id of ['message', 'charter', 'history', 'organization', 'song']) {
      assert.match(intro, new RegExp(`id="${id}"`));
    }
    assert.match(intro, /if \(\$ss_org_chart_url !== ''\)[\s\S]*?조직도 원본 보기/);
    assert.match(intro, /if \(\$ss_org_chart_is_archive\) \{ \?>\s*<span>2002년 자료<\/span>/);
    assert.match(intro, /if \(\$ss_song_score_url !== ''\)[\s\S]*?class="ss-song-score"[\s\S]*?악보 원본 보기/);
    assert.doesNotMatch(intro, /운영자가|레거시|제공 예정|ss-sheet-placeholder/);
    assert.match(css, /\.ss-song-score img\s*\{/);

    // ?뚭컻??湲곗〈 ?ъ씠?몄뿉????꺼???ㅼ젣 肄섑뀗痢??ㅻ┰ ?고쁺쨌?뚭? ?묒궗)瑜??대뒗??
    assert.match(intro, /1961/);
  });

  it('keeps the thumbnail spacing rule valid in generated CSS', () => {
    const scss = read('src/scss/main.scss');
    const css = read('src/theme/sungsan/css/sungsan.css');

    assert.doesNotMatch(scss, /^\s*\/\//m, 'the CSS builder only strips block comments');
    assert.match(css, /(?:^|})\.ss-post-row\.has-thumb\{[^}]*padding-right:calc\(var\(--ss-space-5\) \+ 72px \+ var\(--ss-space-4\)\)/);
  });

  it('guards news attachment downloads with per-post visibility', () => {
    const file = 'src/skin/board/sungsan_news/download.head.skin.php';

    assert.equal(existsSync(path.join(repoRoot, file)), true, `${file} should exist`);

    const source = read(file);
    const extend = read('src/extend/sungsan.php');

    assert.match(source, /\$write\['wr_2'\]/);
    assert.match(source, /sungsan_can_read_news_post\(\$write\)/);
    assert.match(source, /sungsan_get_visibility_label\(\$visibility\)/);
    assert.match(source, /sungsan_login_url\(\$sungsan_news_download_return_url\)/);
    assert.match(source, /get_pretty_url\(\$bo_table,\s*\$wr_id\)/);
    assert.match(source, /alert\(/);
    assert.match(extend, /sungsan_can_read_visibility\(\$visibility\)/);
  });

  it('escapes news download visibility labels before composing permission alerts', () => {
    const source = read('src/skin/board/sungsan_news/download.head.skin.php');

    assert.match(source, /\$visibility_label = get_text\(sungsan_get_visibility_label\(\$visibility\)\);/);
    assert.match(source, /\$message = \$visibility_label\./);
    assert.match(source, /\$message = '[^']*'\.\$visibility_label\./);
    assert.doesNotMatch(source, /\$message = sungsan_get_visibility_label\(\$visibility\)\./);
    assert.doesNotMatch(source, /\$message = '[^']*'\.sungsan_get_visibility_label\(\$visibility\)/);
  });

  it('separates login redirects from insufficient-permission alerts for news downloads', () => {
    const source = read('src/skin/board/sungsan_news/download.head.skin.php');

    assert.match(source, /global \$is_member;/);
    assert.match(source, /\$sungsan_news_download_is_member = !empty\(\$is_member\);/);
    assert.match(source, /\$is_review_restricted = function_exists\('sungsan_is_review_restricted'\) && sungsan_is_review_restricted\(\$write\);/);
    assert.match(source, /\$sungsan_show_login_redirect = !\$sungsan_news_download_is_member && !\$is_review_restricted;/);
    assert.match(source, /if \(\$sungsan_show_login_redirect\) \{[\s\S]*?sungsan_login_url\(\$sungsan_news_download_return_url\)[\s\S]*?\}[\s\S]*?alert\(\$message\);/);
    assert.doesNotMatch(source, /!\s*empty\(\$member\['mb_id'\]\)/);
  });

  it('uses the centralized login helper for news download redirects', () => {
    const source = read('src/skin/board/sungsan_news/download.head.skin.php');

    assert.match(source, /\$sungsan_news_download_return_url = get_pretty_url\(\$bo_table, \$wr_id\);/);
    assert.match(source, /\$sungsan_news_download_login_url = sungsan_login_url\(\$sungsan_news_download_return_url\);/);
    assert.match(source, /alert\(\$message, \$sungsan_news_download_login_url\);/);
    assert.doesNotMatch(source, /G5_BBS_URL\.'\/login\.php\?wr_id='/);
    assert.doesNotMatch(source, /\$qstr\.'&url='/);
  });

  it('preserves migrated news audit metadata when posts are edited', () => {
    const source = read('src/skin/board/sungsan_news/write.skin.php');

    for (const field of ['wr_5', 'wr_6', 'wr_7', 'wr_8']) {
      assert.match(source, new RegExp(`name="${field}"`));
      assert.match(source, new RegExp(`\\$write\\['${field}'\\]`));
    }
  });

  it('prevents non-admin news edits from tampering migrated audit metadata', () => {
    const extend = read('src/extend/sungsan.php');
    const updateHead = read('src/skin/board/sungsan_news/write_update.head.skin.php');

    assert.match(extend, /function sungsan_preserve_news_migration_fields/);
    assert.match(extend, /global \$w, \$wr, \$is_admin, \$wr_5, \$wr_6, \$wr_7, \$wr_8/);
    assert.match(extend, /\$w !== 'u'/);
    assert.match(extend, /\$wr_5 = isset\(\$wr\['wr_5'\]\)/);
    assert.match(extend, /\$wr_6 = isset\(\$wr\['wr_6'\]\)/);
    assert.match(extend, /!\$is_admin/);
    assert.match(extend, /\$wr_7 = isset\(\$wr\['wr_7'\]\)/);
    assert.match(extend, /\$wr_8 = isset\(\$wr\['wr_8'\]\)/);
    assert.match(updateHead, /sungsan_preserve_news_migration_fields\(\)/);
  });

  it('normalizes posted news metadata before the core write handler stores it', () => {
    const extend = read('src/extend/sungsan.php');
    const updateHead = read('src/skin/board/sungsan_news/write_update.head.skin.php');

    assert.match(extend, /function sungsan_normalize_news_write_fields\(\)/);
    assert.match(extend, /function sungsan_get_organization_groups\(\)/);
    assert.match(extend, /\$sungsan_organization_groups = sungsan_get_organization_groups\(\);/);
    assert.match(extend, /global \$wr_1, \$wr_2, \$wr_3, \$wr_4;/);
    assert.match(extend, /\$allowed_visibilities = array\('public', 'member', 'officer'\);/);
    assert.match(extend, /if \(!isset\(\$sungsan_organization_groups\[\$wr_1\]\)\) \{/);
    assert.match(extend, /\$wr_1 = '';/);
    assert.match(extend, /'general-meeting' => true/);
    assert.match(extend, /'faq' => true/);
    assert.match(extend, /if \(!in_array\(\$wr_2, \$allowed_visibilities, true\)\) \{/);
    assert.match(extend, /\$wr_2 = 'member';/);
    assert.match(extend, /preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/', \$wr_3\)/);
    assert.match(extend, /preg_match\('\/\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$\/', \$wr_4\)/);
    assert.match(
      updateHead,
      /sungsan_preserve_news_migration_fields\(\);\s*\n\s*sungsan_normalize_news_write_fields\(\);\s*\n\s*sungsan_reject_blocked_uploads\(\$_FILES\);/,
    );
  });

  it('keeps review-required migrated news hidden from non-admin readers', () => {
    const extend = read('src/extend/sungsan.php');
    const list = read('src/skin/board/sungsan_news/list.skin.php');
    const view = read('src/skin/board/sungsan_news/view.skin.php');
    const download = read('src/skin/board/sungsan_news/download.head.skin.php');

    assert.match(extend, /function sungsan_is_review_restricted/);
    assert.match(extend, /function sungsan_post_matches_member_directory_pattern/);
    assert.match(extend, /function sungsan_can_read_news_post/);
    assert.match(extend, /wr_7/);
    assert.match(extend, /review_required/);
    assert.match(extend, /회원명부/);
    assert.match(extend, /회원주소록/);
    assert.match(extend, /총회\\s\*참석\\s\*명부/);
    assert.match(extend, /sungsan_post_matches_member_directory_pattern\(\$post\)/);
    assert.match(extend, /wr_7 not in \('review_required', 'review_hidden'\)/);

    assert.match(list, /sungsan_can_read_news_post\(\$sungsan_news_row\)/);
    assert.match(view, /sungsan_can_read_news_post\(\$view\)/);
    assert.match(download, /sungsan_can_read_news_post\(\$write\)/);
  });

  it('separates login guidance from insufficient-permission guidance on restricted news detail', () => {
    const view = read('src/skin/board/sungsan_news/view.skin.php');

    assert.match(view, /global \$is_member;/);
    assert.match(view, /\$sungsan_view_is_member = !empty\(\$is_member\);/);
    assert.match(view, /\$sungsan_show_login_cta = !\$sungsan_view_is_member && !sungsan_is_review_restricted\(\$view\);/);
    assert.match(view, /\$sungsan_request_uri = isset\(\$_SERVER\['REQUEST_URI'\]\) \? \$_SERVER\['REQUEST_URI'\] : '';/);
    assert.match(view, /\$sungsan_login_url = sungsan_login_url\(\$sungsan_request_uri\);/);
    assert.doesNotMatch(view, /urlencode\(\$_SERVER\['REQUEST_URI'\]\)/);
  });

  it('escapes news detail visibility labels before composing access guidance', () => {
    const view = read('src/skin/board/sungsan_news/view.skin.php');

    assert.match(view, /\$visibility_label = get_text\(sungsan_get_visibility_label\(\$visibility\)\);/);
    assert.match(view, /\$access_message = '[^']*'\.\$visibility_label\./);
    assert.doesNotMatch(view, /\$access_message = '[^']*'\.sungsan_get_visibility_label\(\$visibility\)/);
  });

  it('keeps restricted news visible in lists while marking posts that need permission', () => {
    const list = read('src/skin/board/sungsan_news/list.skin.php');
    const css = read('src/scss/main.scss');

    assert.match(
      list,
      /\$sungsan_news_row = \$sungsan_news_rows\[\$i\];[\s\S]*?if \(sungsan_is_review_restricted\(\$sungsan_news_row\) && !\$sungsan_news_is_admin\) \{\s*continue;\s*\}/,
      'news list should only hide operator-review migrated posts',
    );
    assert.match(list, /\$sungsan_news_is_admin = !empty\(\$is_admin\);/);
    assert.match(list, /\$can_read_post = sungsan_can_read_news_post\(\$sungsan_news_row\);/);
    assert.match(
      list,
      /<a class="ss-post-row<\?php echo \$sungsan_news_show_thumb \? ' has-thumb' : ''; \?><\?php echo \$can_read_post \? '' : ' restricted'; \?>"/,
      'news list should visually distinguish posts that need permission',
    );
    assert.doesNotMatch(list, /if \(!sungsan_can_read_news_post\(\$list\[\$i\]\)\) \{\s*continue;\s*\}/);
    assert.match(css, /\.ss-post-row\.restricted\s*\{/);
    assert.match(css, /\.ss-access-label\s*\{/);
  });

  it('sends guest restricted-news row clicks to login with the post as return target', () => {
    const list = read('src/skin/board/sungsan_news/list.skin.php');

    assert.match(list, /global \$is_admin, \$is_member;/);
    assert.match(list, /\$sungsan_news_is_member = !empty\(\$is_member\);/);
    assert.match(list, /\$sungsan_news_post_raw_href = isset\(\$sungsan_news_row\['href'\]\) \? \$sungsan_news_row\['href'\] : '#';/);
    assert.match(list, /\$sungsan_news_post_href = \(!\$sungsan_news_is_member && !\$can_read_post\) \? sungsan_login_url\(\$sungsan_news_post_raw_href\) : \$sungsan_news_post_raw_href;/);
    assert.doesNotMatch(list, /\$sungsan_news_post_href = isset\(\$sungsan_news_row\['href'\]\) \? \$sungsan_news_row\['href'\] : '#';/);
  });

  it('drops the redundant visibility label and leads news rows with the category', () => {
    const list = read('src/skin/board/sungsan_news/list.skin.php');
    const view = read('src/skin/board/sungsan_news/view.skin.php');

    // 5-4: the bare "누구나/회원" visibility label is removed to cut meta clutter; restricted
    // posts still carry the "권한 확인 필요" marker, and the category leads the row (above the title).
    assert.doesNotMatch(list, /<span><\?php echo get_text\(sungsan_get_visibility_label\(\$visibility\)\); \?><\/span>/);
    assert.doesNotMatch(view, /<span><\?php echo get_text\(sungsan_get_visibility_label\(\$visibility\)\); \?><\/span>/);
    assert.match(list, /<div class="ss-post-eyebrow">[\s\S]*?get_text\(\$sungsan_news_post_category\)/);
    assert.match(view, /<div class="ss-post-eyebrow">[\s\S]*?get_text\(\$sungsan_view_category\)/);
    assert.ok(list.indexOf('ss-post-eyebrow') > -1 && list.indexOf('ss-post-eyebrow') < list.indexOf('class="ss-post-title"'), 'news list should lead the row with the category eyebrow above the title');
    assert.ok(view.indexOf('ss-post-eyebrow') > -1 && view.indexOf('ss-post-eyebrow') < view.indexOf('class="ss-section-title"'), 'news detail should lead with the category eyebrow above the title');
    assert.match(list, /<span class="ss-access-label">권한 확인 필요<\/span>/);
  });

  it('quiets the free board detail header meta like the news detail (5-4/5-5)', () => {
    const view = read('src/skin/board/sungsan_free/view.skin.php');

    // 5-5: the free post detail top meta (작성자·날짜·조회) gets the same de-emphasised
    // ss-meta-quiet treatment as the news detail, instead of the flat full-weight ss-meta.
    assert.match(view, /<div class="ss-meta ss-meta-quiet">\s*<span><\?php echo get_text\(\$sungsan_view_writer\); \?><\/span>/);
  });

  it('gates list thumbnails on read permission so member-only post images do not leak (검수 privacy)', () => {
    const ext = read('src/extend/sungsan.php');
    const newsList = read('src/skin/board/sungsan_news/list.skin.php');
    const freeList = read('src/skin/board/sungsan_free/list.skin.php');
    const css = read('src/theme/sungsan/css/sungsan.css');

    // Helper reuses GnuBoard get_list_thumbnail (crop) and returns '' when the post has no image.
    assert.match(ext, /function sungsan_list_thumbnail_src\(/);
    assert.match(ext, /get_list_thumbnail\(\$bo_table, \$wr_id, \$width, \$height, false, true\)/);

    // 목록 썸네일은 본문 첫 이미지에서 생성되므로 회원/임원 전용 글의 사진이 비회원에게 새지 않도록
    // '열람 권한이 있는 글'에만 렌더한다. 공개 글은 비회원도 썸네일을 본다(검수 privacy).
    assert.match(freeList, /\$sungsan_free_show_thumb = \(\$sungsan_free_thumb !== '' && \$sungsan_free_can_read\);/);
    assert.match(newsList, /\$sungsan_news_show_thumb = \(\$sungsan_news_thumb !== '' && \$can_read_post\);/);

    // Both lists compute the thumb, gate it on can_read, and render it as an optional first child.
    for (const list of [newsList, freeList]) {
      assert.match(list, /sungsan_list_thumbnail_src\(/);
      assert.match(list, /_show_thumb \? ' has-thumb' : ''/);
      assert.match(list, /if \(\$sungsan_(?:news|free)_show_thumb\) \{ \?><span class="ss-post-thumb"><img src="[\s\S]*?loading="lazy"><\/span>/);
    }

    // Styling: dedicated thumbnail column + fixed square crop.
    assert.match(css, /\.ss-post-row\.has-thumb/);
    assert.match(css, /\.ss-post-thumb img/);
  });

  it('marks free board list posts as member-readable before visitors open them', () => {
    const list = read('src/skin/board/sungsan_free/list.skin.php');

    assert.match(list, /\$sungsan_free_can_read = function_exists\('sungsan_can_read_free_post'\) \? sungsan_can_read_free_post\(\$sungsan_free_row\) : \$sungsan_free_is_member;/);
    assert.match(list, /<a class="ss-post-row<\?php echo \$sungsan_free_show_thumb \? ' has-thumb' : ''; \?><\?php echo \$sungsan_free_can_read \? '' : ' restricted'; \?>"/);
  });

  it('keeps guest free-board rows title-only until login', () => {
    const list = read('src/skin/board/sungsan_free/list.skin.php');

    assert.match(list, /<div class="ss-meta">\s*<\?php if \(\$sungsan_free_is_member\) \{ \?>/);
    assert.match(list, /get_text\(\$sungsan_free_post_writer\)[\s\S]*?<time datetime="<\?php echo get_text\(\$sungsan_free_post_datetime_attr\); \?>">/);
    assert.match(list, /\$sungsan_free_is_member = !empty\(\$is_member\);/);
    assert.doesNotMatch(list, /<\?php if \(\$is_member\) \{ \?>/);
    assert.doesNotMatch(
      list,
      /<div class="ss-meta">\s*<span>\s*<\?php echo get_text\(\$sungsan_free_post_writer\); \?>\s*<\/span>/,
    );
  });

  it('sends guest free-board row clicks to login with the post as return target', () => {
    const list = read('src/skin/board/sungsan_free/list.skin.php');

    assert.match(list, /global \$is_member, \$total_count;/);
    assert.match(list, /\$sungsan_free_is_member = !empty\(\$is_member\);/);
    assert.match(list, /\$sungsan_free_can_read = function_exists\('sungsan_can_read_free_post'\) \? sungsan_can_read_free_post\(\$sungsan_free_row\) : \$sungsan_free_is_member;/);
    assert.match(list, /\$sungsan_post_href = \(!\$sungsan_free_is_member && !\$sungsan_free_can_read\) \? sungsan_login_url\(\$sungsan_free_post_href\) : \$sungsan_free_post_href;/);
    assert.match(list, /class="ss-post-row<\?php echo \$sungsan_free_show_thumb \? ' has-thumb' : ''; \?><\?php echo \$sungsan_free_can_read \? '' : ' restricted'; \?>"/);
    assert.match(list, /href="<\?php echo sungsan_esc_href\(\$sungsan_post_href\); \?>"/);
  });

  it('keeps free-board detail body and attachments behind member login guidance', () => {
    const view = read('src/skin/board/sungsan_free/view.skin.php');

    assert.match(view, /global \$is_member;/);
    assert.match(view, /\$sungsan_view_is_member = !empty\(\$is_member\);/);
    assert.match(view, /\$sungsan_view_can_read = function_exists\('sungsan_can_read_free_post'\) \? sungsan_can_read_free_post\(\$view\) : \$sungsan_view_is_member;/);
    assert.match(view, /\$sungsan_free_request_uri = isset\(\$_SERVER\['REQUEST_URI'\]\) \? \$_SERVER\['REQUEST_URI'\] : '';/);
    assert.match(view, /\$sungsan_free_login_url = sungsan_login_url\(\$sungsan_free_request_uri\);/);
    assert.match(view, /<\?php if \(\$sungsan_view_can_read\) \{ \?>[\s\S]*?<div class="ss-content">[\s\S]*?get_view_thumbnail\(\$sungsan_view_content\)[\s\S]*?<\?php \} else \{ \?>[\s\S]*?<p class="ss-access-note">/);
    assert.match(view, /href="<\?php echo sungsan_esc_href\(\$sungsan_free_login_url\); \?>"/);
    assert.doesNotMatch(view, /urlencode\(\$_SERVER\['REQUEST_URI'\]\)/);
    assert.doesNotMatch(view, /<\?php if \(\$is_member\) \{ \?>/);
  });

  it('locks the free-board public-visibility policy and search leak gate', () => {
    const ext = read('src/extend/sungsan.php');
    const write = read('src/skin/board/sungsan_free/write.skin.php');
    const head = read('src/skin/board/sungsan_free/write_update.head.skin.php');
    const search = read('src/skin/search/sungsan/search.skin.php');

    // Free posts default to member-only; only an explicit 'public' opens the body to guests.
    assert.match(ext, /function sungsan_can_read_free_post\(\$post\)/);
    assert.match(ext, /\$visibility = isset\(\$post\['wr_2'\]\) \? trim\(\(string\) \$post\['wr_2'\]\) : '';/);
    assert.match(ext, /if \(\$visibility === ''\) \{\s*\$visibility = 'member';\s*\}/);
    assert.match(ext, /function sungsan_normalize_free_write_fields\(\)/);
    assert.match(ext, /\$wr_2 = \(\$wr_2 === 'public'\) \? 'public' : 'member';/);
    assert.match(ext, /function sungsan_can_read_search_row\(\$bo_table, \$row\)/);

    // The write form exposes a 전체 공개 option, defaulting to 회원 전용.
    assert.match(write, /\$sungsan_free_visibility = \(isset\(\$write\['wr_2'\]\) && \$write\['wr_2'\] === 'public'\) \? 'public' : 'member';/);
    assert.match(write, /<select id="wr_2" name="wr_2"/);
    assert.match(write, /<option value="member"<\?php echo sungsan_selected\(\$sungsan_free_visibility, 'member'\); \?>>회원 전용/);
    assert.match(write, /<option value="public"<\?php echo sungsan_selected\(\$sungsan_free_visibility, 'public'\); \?>>전체 공개/);

    // The pre-save hook normalizes visibility and preserves migration/review fields on edit.
    assert.match(head, /sungsan_preserve_news_migration_fields\(\);/);
    assert.match(head, /sungsan_normalize_free_write_fields\(\);/);

    // Integrated search hides member/officer excerpts from non-members.
    assert.match(search, /sungsan_can_read_search_row\(\$search_table\[\$idx\], \$list\[\$idx\]\[\$i\]\)/);
  });

  it('renders member comments on free-board detail through the Sungsan skin', () => {
    const commentFile = 'src/skin/board/sungsan_free/view_comment.skin.php';
    const view = read('src/skin/board/sungsan_free/view.skin.php');
    const css = read('src/scss/main.scss');

    assert.equal(existsSync(path.join(repoRoot, commentFile)), true, `${commentFile} should exist`);

    const comment = read(commentFile);

    assert.match(view, /if \(\$sungsan_view_is_member\) \{\s*include_once\(G5_BBS_PATH\.'\/view_comment\.php'\);\s*\}/);
    assert.match(comment, /<section id="bo_vc" class="ss-comment-section"[^>]*>/);
    assert.match(comment, /for \(\$i = 0; \$i < count\(\$sungsan_comment_rows\); \$i\+\+\)/);
    assert.match(comment, /\$sungsan_comment_content = isset\(\$sungsan_comment_row\['content'\]\) \? \$sungsan_comment_row\['content'\] : '';/);
    assert.match(comment, /echo \$sungsan_comment_content;/);
    assert.match(comment, /get_text\(\$sungsan_comment_author\)/);
    assert.match(comment, /\$sungsan_comment_reply_href = \$sungsan_comment_common_url\.'&c_id='\.\$sungsan_comment_id\.'&w=c#bo_vc_w';/);
    assert.match(comment, /str_replace\('&amp;', '&', \$sungsan_comment_row\['del_link'\]\)/);
    assert.doesNotMatch(comment, /\$comment_common_url\.'&amp;c_id='/);
    assert.doesNotMatch(comment, /count\(\$list\)/);
    assert.doesNotMatch(comment, /\$list\[\$i\]/);
    assert.match(comment, /<form name="fviewcomment" id="fviewcomment"/);
    assert.match(comment, /name="token" value=""/);
    assert.match(comment, /id="wr_content" name="wr_content"/);
    assert.match(comment, /<div id="edit_<\?php echo \$sungsan_comment_id; \?>" class="ss-comment-placeholder" hidden><\/div>/);
    assert.match(comment, /<div id="reply_<\?php echo \$sungsan_comment_id; \?>" class="ss-comment-placeholder" hidden><\/div>/);
    assert.doesNotMatch(comment, /<span id="(?:edit|reply)_<\?php echo \$sungsan_comment_id; \?>" class="ss-comment-placeholder"/);
    assert.match(comment, /set_comment_token\(f\)/);
    assert.match(comment, /function comment_box\(comment_id, work\)/);
    assert.match(css, /\.ss-comment-section\s*\{/);
    assert.match(css, /\.ss-comment-list\s*\{/);
    assert.match(css, /\.ss-comment-form\s*\{/);
    assert.match(css, /\.ss-comment\.depth-5\s*\{[\s\S]*?margin-left:\s*90px/);
    assert.match(css, /@media \(max-width: 430px\)[\s\S]*?\.ss-comment\.depth-5\s*\{[\s\S]*?margin-left:\s*36px/);
  });

  it('keeps free-board comments member-only without guest identity fields', () => {
    const view = read('src/skin/board/sungsan_free/view.skin.php');
    const comment = read('src/skin/board/sungsan_free/view_comment.skin.php');
    const scss = read('src/scss/main.scss');
    const css = read('src/theme/sungsan/css/sungsan.css');

    assert.match(view, /if \(\$sungsan_view_is_member\) \{\s*include_once\(G5_BBS_PATH\.'\/view_comment\.php'\);\s*\}/);
    assert.doesNotMatch(comment, /\$is_guest/);
    assert.doesNotMatch(comment, /name="wr_name"/);
    assert.doesNotMatch(comment, /name="wr_password"/);
    assert.doesNotMatch(comment, /\$captcha_html/);
    assert.doesNotMatch(comment, /chk_captcha_js/);
    assert.doesNotMatch(scss, /\.ss-comment-guest-fields/);
    assert.doesNotMatch(css, /\.ss-comment-guest-fields/);
  });

  it('normalizes free-board comment list and form identifiers before rendering', () => {
    const comment = read('src/skin/board/sungsan_free/view_comment.skin.php');

    assert.match(comment, /\$sungsan_comment_rows = \(isset\(\$list\) && is_array\(\$list\)\) \? \$list : array\(\);/);
    assert.match(comment, /\$sungsan_comment_count = count\(\$sungsan_comment_rows\);/);
    assert.match(comment, /\$sungsan_comment_board_id = isset\(\$bo_table\) \? \$bo_table : 'free';/);
    assert.match(comment, /\$sungsan_comment_wr_id = isset\(\$wr_id\) \? \(int\) \$wr_id : 0;/);
    assert.match(comment, /\$sungsan_comment_can_write = !empty\(\$is_comment_write\);/);
    assert.match(comment, /\$sungsan_comment_action_url = isset\(\$comment_action_url\) \? \$comment_action_url : '';/);
    assert.match(comment, /\$sungsan_comment_common_url = isset\(\$comment_common_url\) \? \$comment_common_url : '';/);
    assert.match(comment, /\$sungsan_comment_row = \$sungsan_comment_rows\[\$i\];/);
    assert.match(comment, /\$sungsan_comment_reply_href = \$sungsan_comment_common_url\.'&c_id='\.\$sungsan_comment_id\.'&w=c#bo_vc_w';/);
    assert.match(comment, /\$sungsan_comment_edit_href = \$sungsan_comment_common_url\.'&c_id='\.\$sungsan_comment_id\.'&w=cu#bo_vc_w';/);
    assert.match(comment, /<input type="hidden" name="bo_table" value="<\?php echo get_text\(\$sungsan_comment_board_id\); \?>">/);
    assert.match(comment, /<input type="hidden" name="wr_id" value="<\?php echo \(int\) \$sungsan_comment_wr_id; \?>">/);
    assert.match(comment, /<\?php if \(\$sungsan_comment_can_write\) \{ \?>/);
    assert.match(comment, /<form name="fviewcomment" id="fviewcomment" action="<\?php echo get_text\(\$sungsan_comment_action_url\); \?>"/);
    assert.doesNotMatch(comment, /\$sungsan_comment_count = count\(\$list\);/);
    assert.doesNotMatch(comment, /\$sungsan_comment_row = \$list\[\$i\];/);
    assert.doesNotMatch(comment, /get_text\(\$bo_table\)/);
    assert.doesNotMatch(comment, /get_text\(\$wr_id\)/);
    assert.doesNotMatch(comment, /<\?php if \(\$is_comment_write\) \{ \?>/);
    assert.doesNotMatch(comment, /get_text\(\$comment_action_url\)/);
    assert.doesNotMatch(comment, /\$comment_common_url\.'&c_id='/);
  });

  it('does not override hidden comment placeholders before reply or edit actions', () => {
    const css = read('src/scss/main.scss');

    assert.match(css, /\.ss-comment-placeholder:not\(\[hidden\]\)\s*\{/);
    assert.doesNotMatch(css, /\.ss-comment-placeholder\s*\{\s*display:\s*block;\s*\}/);
  });

  it('shows a visible label on the free-board comment content field', () => {
    const comment = read('src/skin/board/sungsan_free/view_comment.skin.php');
    const css = read('src/scss/main.scss');

    assert.match(comment, /<textarea id="wr_content" name="wr_content" maxlength="10000" required class="required" aria-describedby="ss-comment-help/);
    assert.match(css, /\.ss-comment-content-label\s*\{[\s\S]*?font-weight:\s*800;/);
  });

  it('connects free-board comment length guidance to the comment textarea', () => {
    const comment = read('src/skin/board/sungsan_free/view_comment.skin.php');

    assert.match(comment, /<textarea id="wr_content" name="wr_content" maxlength="10000" required class="required" aria-describedby="ss-comment-help<\?php if \(\$sungsan_comment_min \|\| \$sungsan_comment_max\) \{ \?> char_cnt<\?php \} \?>"/);
    assert.doesNotMatch(comment, /aria-describedby="ss-comment-help" <\?php if \(\$sungsan_comment_min \|\| \$sungsan_comment_max\) \{ \?>onkeyup=/);
  });

  it('renders free-board comment dates as semantic time elements', () => {
    const comment = read('src/skin/board/sungsan_free/view_comment.skin.php');

    assert.match(comment, /\$sungsan_comment_datetime = isset\(\$sungsan_comment_row\['datetime'\]\) \? \$sungsan_comment_row\['datetime'\] : '';/);
    assert.ok(comment.includes("$sungsan_comment_datetime_attr = preg_match('/^\\d{4}-\\d{2}-\\d{2}( \\d{2}:\\d{2}:\\d{2})?$/', $sungsan_comment_datetime) ? str_replace(' ', 'T', $sungsan_comment_datetime) : '';"));
    assert.match(comment, /<\?php if \(\$sungsan_comment_datetime_attr !== ''\) \{ \?>\s*<time datetime="<\?php echo get_text\(\$sungsan_comment_datetime_attr\); \?>"><\?php echo get_text\(\$sungsan_comment_datetime\); \?><\/time>\s*<\?php \} else \{ \?>\s*<span><\?php echo get_text\(\$sungsan_comment_datetime\); \?><\/span>/);
    assert.doesNotMatch(comment, /<time datetime="<\?php echo get_text\(\$sungsan_comment_datetime\); \?>"><\?php echo get_text\(\$sungsan_comment_datetime\); \?><\/time>/);
    assert.doesNotMatch(comment, /<time><\?php echo get_text\(\$sungsan_comment_datetime\); \?><\/time>/);
  });

  it('blocks direct free-board attachment downloads for guests', () => {
    const file = 'src/skin/board/sungsan_free/download.head.skin.php';

    assert.ok(existsSync(path.join(repoRoot, file)), 'free board should provide a direct download guard');

    const source = read(file);

    assert.match(source, /global \$is_member;/);
    assert.match(source, /\$sungsan_free_download_is_member = !empty\(\$is_member\);/);
    assert.match(source, /if \(!\$sungsan_free_download_is_member\) \{/);
    assert.match(source, /\$sungsan_free_download_return_url = get_pretty_url\(\$bo_table, \$wr_id\);/);
    assert.match(source, /\$sungsan_free_download_login_url = sungsan_login_url\(\$sungsan_free_download_return_url\);/);
    assert.doesNotMatch(source, /G5_BBS_URL\.'\/login\.php\?wr_id='/);
    assert.doesNotMatch(source, /\$qstr\.'&url='/);
    assert.match(source, /alert\(\$message, \$sungsan_free_download_login_url\);/);
    assert.doesNotMatch(source, /if \(!\$is_member\) \{/);
  });

  it('blocks executable or browser-active board upload extensions before storage', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(extend, /function sungsan_reject_blocked_uploads/);
    for (const extension of ['php', 'php7', 'php8', 'html', 'js', 'svg']) {
      assert.match(extend, new RegExp(`'${extension}'`));
    }
    for (const extension of ['htaccess', 'htpasswd', 'user.ini']) {
      assert.match(extend, new RegExp(`'${extension}'`));
    }
    assert.match(extend, /\$filename_parts = explode\('\.', strtolower\(\$filename\)\);/);
    assert.match(extend, /array_shift\(\$filename_parts\);/);
    assert.match(extend, /foreach \(\$filename_parts as \$extension\)/);
    assert.doesNotMatch(extend, /pathinfo\(\$filename,\s*PATHINFO_EXTENSION\)/);

    for (const file of [
      'src/skin/board/sungsan_news/write_update.head.skin.php',
      'src/skin/board/sungsan_free/write_update.head.skin.php',
    ]) {
      const source = read(file);
      assert.match(source, /sungsan_reject_blocked_uploads\(\$_FILES\)/);
      assert.match(source, /alert\(/);
    }
  });

  it('enforces board attachment allowed extensions before storage', () => {
    const extend = read('src/extend/sungsan.php');

    assert.match(
      extend,
      /\$sungsan_board_allowed_upload_extensions = array\('jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm', 'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'\);/,
    );
    assert.match(extend, /function sungsan_get_upload_filename_extension\(\$filename\)/);
    assert.match(extend, /function sungsan_is_allowed_upload_filename\(\$filename, \$allowed_extensions\)/);
    assert.match(extend, /end\(\$filename_parts\)/);
    assert.match(extend, /in_array\(\$extension, \$allowed_extensions, true\)/);
    assert.match(extend, /global \$sungsan_board_allowed_upload_extensions;/);
    assert.match(extend, /!\s*sungsan_is_allowed_upload_filename\(\$filename, \$sungsan_board_allowed_upload_extensions\)/);
  });

  it('blocks executable form mail attachments before the core send handler stores them', () => {
    const extend = read('src/extend/sungsan.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    assert.match(extend, /function sungsan_reject_blocked_formmail_uploads\(\$files\)/);
    assert.match(extend, /foreach \(array\('file1', 'file2'\) as \$field\)/);
    assert.match(extend, /sungsan_is_blocked_upload_filename\(\$filename\)/);
    assert.match(extend, /SUNGSAN_FORMMAIL_UPLOAD_LIMIT_BYTES/);
    assert.match(extend, /\$files\[\$field\]\['size'\]/);
    assert.match(extend, /\$size > SUNGSAN_FORMMAIL_UPLOAD_LIMIT_BYTES/);
    assert.match(extend, /alert_close\(/);
    assert.match(extend, /basename\(\$_SERVER\['SCRIPT_NAME'\]\) === 'formmail_send\.php'/);
    assert.match(extend, /sungsan_reject_blocked_formmail_uploads\(\$_FILES\)/);
    assert.doesNotMatch(coreSend, /sungsan_reject_blocked_formmail_uploads/);
  });

  it('enforces form mail attachment allowed extensions before the core send handler', () => {
    const extend = read('src/extend/sungsan.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    assert.match(
      extend,
      /\$sungsan_formmail_allowed_upload_extensions = array\('jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt'\);/,
    );
    assert.match(extend, /global \$sungsan_formmail_allowed_upload_extensions;/);
    assert.match(extend, /!\s*sungsan_is_allowed_upload_filename\(\$filename, \$sungsan_formmail_allowed_upload_extensions\)/);
    assert.doesNotMatch(coreSend, /sungsan_is_allowed_upload_filename/);
  });

  it('normalizes form mail attachment count before the core send loop', () => {
    const extend = read('src/extend/sungsan.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    assert.match(extend, /function sungsan_normalize_formmail_attach_count\(\)/);
    assert.match(extend, /global \$attach;/);
    assert.match(extend, /\$attach = isset\(\$attach\) \? max\(0, min\(2, \(int\) \$attach\)\) : 0;/);
    assert.match(
      extend,
      /sungsan_normalize_formmail_attach_count\(\);\s*\n\s*sungsan_reject_blocked_formmail_uploads\(\$_FILES\);/,
    );
    assert.match(coreSend, /for \(\$i=1; \$i<=\$attach; \$i\+\+\)/);
    assert.doesNotMatch(coreSend, /sungsan_normalize_formmail_attach_count/);
  });

  it('normalizes form mail type before the core send handler chooses html mode', () => {
    const extend = read('src/extend/sungsan.php');
    const skin = read('src/skin/member/sungsan/formmail.skin.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    for (const value of ['0', '1', '2']) {
      assert.match(skin, new RegExp(`name="type" value="${value}"`), `form mail skin should only offer type ${value}`);
    }
    assert.match(extend, /function sungsan_normalize_formmail_type\(\)/);
    assert.match(extend, /global \$type;/);
    assert.match(extend, /\$type = isset\(\$type\) \? \(int\) \$type : 0;/);
    assert.match(extend, /if \(!in_array\(\$type, array\(0, 1, 2\), true\)\) \{/);
    assert.match(extend, /\$type = 0;/);
    assert.match(
      extend,
      /sungsan_validate_formmail_required_fields\(\);\s*\n\s*sungsan_normalize_formmail_type\(\);\s*\n\s*sungsan_normalize_formmail_attach_count\(\);/,
    );
    assert.match(coreSend, /if \(\$type == 2\) \{/);
    assert.doesNotMatch(coreSend, /sungsan_normalize_formmail_type/);
  });

  it('validates required form mail message fields before the core send handler', () => {
    const extend = read('src/extend/sungsan.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    assert.match(extend, /function sungsan_validate_formmail_required_fields\(\)/);
    assert.match(extend, /global \$subject, \$content;/);
    assert.match(extend, /\$formmail_subject = isset\(\$subject\) \? trim\(\(string\) \$subject\) : '';/);
    assert.match(extend, /\$formmail_content = isset\(\$content\) \? trim\(\(string\) \$content\) : '';/);
    assert.match(extend, /if \(\$formmail_subject === '' \|\| \$formmail_content === ''\) \{/);
    assert.match(
      extend,
      /sungsan_validate_formmail_required_fields\(\);\s*\n\s*sungsan_normalize_formmail_type\(\);\s*\n\s*sungsan_normalize_formmail_attach_count\(\);/,
    );
    assert.doesNotMatch(coreSend, /sungsan_validate_formmail_required_fields/);
  });

  it('validates guest form mail sender identity before the core send handler', () => {
    const extend = read('src/extend/sungsan.php');
    const coreSend = read(gnuboardFormmailSendFixture);

    assert.match(extend, /global \$is_member, \$fnick, \$fmail;/);
    assert.match(extend, /\$sungsan_formmail_is_member = !empty\(\$is_member\);/);
    assert.match(extend, /if \(!\$sungsan_formmail_is_member\) \{/);
    assert.doesNotMatch(extend, /if \(!\$is_member\) \{/);
    assert.match(extend, /\$formmail_sender_name = isset\(\$fnick\) \? trim\(strip_tags\(\(string\) \$fnick\)\) : '';/);
    assert.match(extend, /\$formmail_sender_email = isset\(\$fmail\) \? get_email_address\(trim\(\(string\) \$fmail\)\) : '';/);
    assert.match(extend, /if \(\$formmail_sender_name === '' \|\| \$formmail_sender_email === ''\) \{/);
    assert.match(
      extend,
      /sungsan_validate_formmail_required_fields\(\);\s*\n\s*sungsan_normalize_formmail_type\(\);\s*\n\s*sungsan_normalize_formmail_attach_count\(\);/,
    );
    assert.doesNotMatch(coreSend, /sungsan_validate_formmail_required_fields/);
  });

  it('connects board write required and attachment guidance to form controls', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /<p id="ss-write-required-help" class="ss-form-help ss-form-summary">/, `${file} should expose a required-field summary`);
      assert.match(source, /id="wr_subject"[\s\S]*?aria-describedby="ss-write-required-help"/, `${file} should connect subject help`);
      assert.match(source, /id="wr_content"[\s\S]*?aria-describedby="ss-write-required-help/, `${file} should connect content help`);
      assert.match(source, /\$sungsan_option_hidden = isset\(\$option_hidden\) \? \$option_hidden : '';/, `${file} should normalize option hidden fields before rendering`);
      assert.match(source, /<\?php echo \$sungsan_option_hidden; \?>/, `${file} should render normalized option hidden fields`);
      assert.doesNotMatch(source, /<\?php if \(isset\(\$option_hidden\)\) \{ echo \$option_hidden; \} \?>/, `${file} should not render raw option_hidden inline`);
      assert.match(source, /\$sungsan_upload_limit_mb = isset\(\$board\['bo_upload_size'\]\) \? max\(1, \(int\) ceil\(\(int\) \$board\['bo_upload_size'\] \/ 1048576\)\) : 10;/, `${file} should calculate the upload size limit from board settings`);
      assert.match(source, /\$sungsan_write_uses_files = isset\(\$is_file\) \? \(bool\) \$is_file : false;/, `${file} should normalize the attachment flag before rendering`);
      assert.match(source, /\$sungsan_write_file_count = isset\(\$file_count\) \? max\(0, \(int\) \$file_count\) : 0;/, `${file} should normalize the attachment count before rendering`);
      assert.match(source, /<\?php if \(\$sungsan_write_uses_files\) \{ \?>/, `${file} should group attachment guidance before file fields`);
      assert.match(source, /for \(\$i = 0; \$i < \$sungsan_write_file_count; \$i\+\+\)/, `${file} should render the normalized file count`);
      assert.doesNotMatch(source, /<\?php if \(\$is_file\) \{ \?>/, `${file} should not render from raw is_file`);
      assert.doesNotMatch(source, /for \(\$i = 0; \$i < \$file_count; \$i\+\+\)/, `${file} should not loop over raw file_count`);
      assert.match(source, /<p id="ss-attachment-help" class="ss-form-help ss-attachment-help">/, `${file} should expose attachment guidance once`);
      assert.match(source, /id="bf_file_<\?php echo \$i \+ 1; \?>"[\s\S]*?aria-describedby="ss-attachment-help(?: ss-free-privacy-help)?"/, `${file} should connect attachment help`);
    }

    const news = read('src/skin/board/sungsan_news/write.skin.php');
    assert.match(news, /id="ca_name"[\s\S]*?aria-describedby="ss-write-required-help"/, 'news write should connect category help');
  });

  it('keeps optional write fields progressive without changing GnuBoard submission', () => {
    const css = read('src/scss/main.scss');
    const news = read('src/skin/board/sungsan_news/write.skin.php');

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /data-board-write-form/, `${file} should mark the write form for progressive JS`);
      assert.match(source, /class="ss-field ss-file-field<\?php echo \(\$i > 0 && \$sungsan_write_file_exists === ''\) \? ' is-collapsed' : ''; \?>" data-attachment-field/, `${file} should collapse unused attachment slots after the first`);
      assert.doesNotMatch(source, /data-attachment-add>첨부 추가/, `${file} should drop the redundant 첨부 추가 button (검수 C1) — the drag/drop picker handles multi-file`);
      assert.match(source, /f\.dataset\.submitting = 'true';/, `${file} should avoid beforeunload prompts after valid submit`);
      assert.match(source, /beforeunload/, `${file} should warn before abandoning edited content`);
    }

    assert.match(news, /\$sungsan_event_category = sungsan_get_news_category_at\(\$sungsan_news_category_options, '행사', 1\);/);
    assert.match(news, /data-event-date-field/);
    assert.match(news, /category\.value === eventCategory/);
    assert.match(css, /\.ss-file-field\.is-collapsed,[\s\S]*?\.ss-event-date-field\.is-collapsed\s*\{[\s\S]*?display:\s*none;/);
    // 첨부는 드래그앤드롭 picker가 주 인터페이스다(검수 C1).
    assert.match(css, /\.ss-attachment-picker\s*\{/);
  });

  it('supports multi-select and per-item delete on board attachments', () => {
    const css = read('src/scss/main.scss');

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      // One staging picker that accepts several files at once (progressive enhancement).
      assert.match(source, /<div class="ss-attachment-picker" data-attachment-picker hidden>/, `${file} should provide a multi-file picker`);
      assert.match(source, /<input type="file" id="ss-attachment-input" data-attachment-input accept="<\?php echo get_text\(\$sungsan_attachment_accept\); \?>"[^>]* multiple>/, `${file} should let the picker select multiple files at once`);
      assert.match(source, /<div class="ss-file-grid" data-attachment-grid>/, `${file} should mark the attachment grid for distribution`);

      // Each attachment slot gets a clear (✕) control without dropping the GnuBoard bf_file[] input.
      assert.match(source, /<button type="button" class="ss-file-clear" data-attachment-clear aria-label="이 첨부 비우기" hidden>/, `${file} should give each slot a clear control`);

      // 9-2b: added rows are removable — extra slots are marked, and their ✕ stays visible and
      // collapses the row so an empty added slot can be taken back.
      assert.match(source, /data-attachment-field<\?php echo \(\$i > 0 && \$sungsan_write_file_exists === ''\) \? ' data-attachment-removable' : ''; \?>/, `${file} should mark extra attachment slots removable`);
      assert.match(source, /var removable = field\.hasAttribute\('data-attachment-removable'\);/, `${file} should detect removable slots`);
      assert.match(source, /field\.classList\.add\('is-collapsed'\);/, `${file} should collapse a removed attachment slot`);
      assert.match(source, /if \(revealedClear && field\.hasAttribute\('data-attachment-removable'\)\) \{/, `${file} should reveal the remove control when an extra slot is added`);

      // JS wiring: feature-detected file assignment, per-slot clear, and multi-file distribution.
      assert.match(source, /new DataTransfer\(\)/, `${file} should feature-detect native file assignment`);
      assert.match(source, /form\.querySelector\('\[data-attachment-clear\]'\)|querySelector\('\[data-attachment-clear\]'\)/, `${file} should wire the clear controls`);
      assert.match(source, /form\.querySelector\('\[data-attachment-input\]'\)/, `${file} should wire the multi-file picker`);
      assert.match(source, /targetInput\.files = dt\.files;/, `${file} should distribute picked files into bf_file\[\] inputs`);
    }

    assert.match(css, /\.ss-attachment-picker\s*\{/);
    assert.match(css, /\.ss-file-input-row\s*\{/);
    assert.match(css, /\.ss-file-clear\s*\{/);
  });

  it('places the board write button on the controls row beside search (검수 4·5)', () => {
    const css = read('src/scss/main.scss');

    for (const item of [
      { file: 'src/skin/board/sungsan_news/list.skin.php', writeHref: 'sungsan_news_write_href' },
      { file: 'src/skin/board/sungsan_free/list.skin.php', writeHref: 'sungsan_free_write_href' },
    ]) {
      const source = read(item.file);
      const headerBlock = source.match(/<section class="ss-page-header">([\s\S]*?)<\/section>/);

      assert.ok(headerBlock, `${item.file} should keep a page-header title band`);
      assert.doesNotMatch(headerBlock[1], /ss-button/, `${item.file} should not strand the write button in the title band`);
      // The write button now lives in the same .ss-board-controls flex row as the search box.
      assert.match(
        source,
        new RegExp(`<div class="ss-board-controls-actions">\\s*<a class="ss-button" href="<\\?php echo sungsan_esc_href\\(\\$${item.writeHref}\\); \\?>">글쓰기</a>\\s*</div>`),
        `${item.file} should place the write button in the controls actions slot`,
      );
      assert.ok(
        source.indexOf('ss-board-controls-actions') < source.indexOf('ss-post-list'),
        `${item.file} should render the controls row (with write button) above the post list`,
      );
      assert.doesNotMatch(source, /ss-list-toolbar/, `${item.file} should no longer use the standalone list toolbar`);
    }

    // Free board has no category chips, so its controls row is the dedicated free variant.
    assert.match(read('src/skin/board/sungsan_free/list.skin.php'), /<div class="ss-board-controls ss-board-controls-free">/);
    assert.match(css, /\.ss-board-controls-actions\s*\{[\s\S]*?flex:\s*0 0 auto;/);
  });

  it('keeps board write submissions on the GnuBoard validation path', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /<form name="fwrite" id="fwrite"[\s\S]*?onsubmit="return fwrite_submit\(this\);"/, `${file} should call fwrite_submit on submit`);
      assert.match(source, /<button type="submit" id="btn_submit" accesskey="s" class="ss-button">/, `${file} should expose the submit button expected by fwrite_submit`);
      assert.match(source, /function fwrite_submit\(f\)/, `${file} should define the board write submit guard`);
      assert.match(source, /\$sungsan_editor_js = isset\(\$editor_js\) \? \$editor_js : '';/, `${file} should normalize editor synchronization before rendering`);
      assert.match(source, /<\?php echo \$sungsan_editor_js; \?>/, `${file} should run editor synchronization before filtering`);
      assert.match(source, /g5_bbs_url \+ '\/ajax\.filter\.php'/, `${file} should check the GnuBoard word filter before submit`);
      assert.match(source, /subject: f\.wr_subject\.value/, `${file} should filter the submitted title`);
      assert.match(source, /content: f\.wr_content\.value/, `${file} should filter the submitted content`);
      assert.match(source, /\$sungsan_captcha_js = isset\(\$captcha_js\) \? \$captcha_js : '';/, `${file} should normalize captcha JS before rendering`);
      assert.match(source, /<\?php echo \$sungsan_captcha_js; \?>/, `${file} should run GnuBoard captcha validation when enabled`);
      assert.match(source, /\$sungsan_uses_captcha = !empty\(\$is_use_captcha\);/, `${file} should normalize captcha usage before rendering`);
      assert.match(source, /\$sungsan_captcha_html = isset\(\$captcha_html\) \? \$captcha_html : '';/, `${file} should normalize captcha HTML before rendering`);
      assert.match(source, /<\?php if \(\$sungsan_uses_captcha && \$sungsan_captcha_html !== ''\) \{ \?>/, `${file} should render captcha from normalized state`);
      assert.match(source, /<\?php echo \$sungsan_captcha_html; \?>/, `${file} should render normalized captcha HTML`);
      assert.doesNotMatch(source, /<\?php echo \$editor_js; \?>/, `${file} should not render raw editor_js`);
      assert.doesNotMatch(source, /<\?php echo \$captcha_js; \?>/, `${file} should not render raw captcha_js`);
      assert.doesNotMatch(source, /<\?php if \(!empty\(\$is_use_captcha\) && isset\(\$captcha_html\)\) \{ \?>/, `${file} should not render raw captcha state inline`);
      assert.match(source, /document\.getElementById\('btn_submit'\)\.disabled = true;/, `${file} should prevent duplicate submits`);
    }
  });

  it('keeps board write character limits visible and validated before submit', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(source, /\$sungsan_write_min = isset\(\$write_min\) \? \(int\) \$write_min : 0;/, `${file} should normalize the board minimum length`);
      assert.match(source, /\$sungsan_write_max = isset\(\$write_max\) \? \(int\) \$write_max : 0;/, `${file} should normalize the board maximum length`);
      assert.match(source, /var char_min = parseInt\(<\?php echo \$sungsan_write_min; \?>, 10\);/, `${file} should expose the minimum length to GnuBoard's byte checker`);
      assert.match(source, /var char_max = parseInt\(<\?php echo \$sungsan_write_max; \?>, 10\);/, `${file} should expose the maximum length to GnuBoard's byte checker`);
      assert.match(source, /<textarea id="wr_content" name="wr_content" required aria-describedby="ss-write-required-help<\?php if \(\$sungsan_write_min \|\| \$sungsan_write_max\) \{ \?> char_cnt<\?php \} \?>"/, `${file} should connect the counter to the content textarea`);
      assert.match(source, /onkeyup="check_byte\('wr_content', 'char_count'\);"/, `${file} should update the counter while typing`);
      assert.match(source, /if \(document\.getElementById\('char_count'\)\) \{[\s\S]*?parseInt\(check_byte\('wr_content', 'char_count'\), 10\)/, `${file} should check content length before submit`);
    }
  });

  it('renders attachment photos and videos inline in board detail', () => {
    const extend = read('src/extend/sungsan.php');
    const css = read('src/scss/main.scss');

    assert.match(extend, /function sungsan_attachment_media_type\(\$source\)/);
    assert.match(extend, /in_array\(\$ext, array\('jpg', 'jpeg', 'png', 'gif', 'webp'\), true\)/);
    assert.match(extend, /in_array\(\$ext, array\('mp4', 'webm', 'mov', 'm4v'\), true\)/);
    assert.match(extend, /function sungsan_attachment_file_url\(\$bo_table, \$file\)/);
    assert.match(extend, /G5_DATA_URL\.'\/file\/'\.\$bo_table\.'\/'\.rawurlencode\(\$stored\)/);

    for (const file of [
      'src/skin/board/sungsan_news/view.skin.php',
      'src/skin/board/sungsan_free/view.skin.php',
    ]) {
      const source = read(file);
      assert.match(source, /sungsan_attachment_media_type\(\$sungsan_view_file_source\)/, `${file} should classify attachment media`);
      assert.match(source, /<img src="<\?php echo sungsan_esc_href\(\$sungsan_view_file_url\); \?>"[\s\S]*?loading="lazy">/, `${file} should show photos inline`);
      assert.match(source, /<video controls preload="metadata" src="<\?php echo sungsan_esc_href\(\$sungsan_view_file_url\); \?>">/, `${file} should play videos inline`);
      assert.match(source, /<a href="<\?php echo sungsan_esc_href\(\$sungsan_view_file_href\); \?>">내려받기<\/a><\/figcaption>/, `${file} should keep a download link beside inline media`);
    }

    assert.match(css, /\.ss-attachment-media\s*\{/);
    assert.match(css, /\.ss-attachment-media img,\s*\n\.ss-attachment-media video\s*\{[\s\S]*?width:\s*100%;/);
  });

  it('recovers attachments on migrated posts whose wr_file counter is stale', () => {
    const extend = read('src/extend/sungsan.php');

    // Core get_list() only fills $view['file'] when wr_file > 0; migrated posts kept wr_file = 0,
    // so the helper re-reads the real attachment rows with get_file() when the count is empty.
    assert.match(extend, /function sungsan_view_attachments\(\$bo_table, \$wr_id, \$view_file\)/);
    assert.match(extend, /\$count = isset\(\$files\['count'\]\) \? \(int\) \$files\['count'\] : 0;/);
    assert.match(extend, /if \(\$count > 0\) \{\s*return \$files;\s*\}/);
    assert.match(extend, /\$direct = get_file\(\$bo_table, \$wr_id\);/);

    for (const file of [
      'src/skin/board/sungsan_news/view.skin.php',
      'src/skin/board/sungsan_free/view.skin.php',
    ]) {
      const source = read(file);
      assert.match(
        source,
        /\$sungsan_view_files = function_exists\('sungsan_view_attachments'\)/,
        `${file} should recover stale-counter attachments via the helper`,
      );
    }
  });

  it('uses the board rich editor when enabled and falls back to plain text (removable)', () => {
    const css = read('src/scss/main.scss');

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);
      // One board setting (bo_use_dhtml_editor) switches between rich editor and plain textarea.
      assert.match(source, /\$sungsan_use_editor = !empty\(\$is_dhtml_editor\) && isset\(\$editor_html\) && \$editor_html !== '';/, `${file} should detect editor mode`);
      assert.match(source, /<\?php if \(\$sungsan_use_editor\) \{ \?>/, `${file} should branch on editor mode`);
      assert.match(source, /<div class="ss-editor [^"]*"><\?php echo \$editor_html; \?><\/div>/, `${file} should render the GnuBoard editor when on`);
      // Removable: the plain textarea fallback stays, so turning the setting off reverts cleanly.
      assert.match(source, /<\?php \} else \{ \?>[\s\S]*?<textarea id="wr_content" name="wr_content" required/, `${file} should keep a plain-textarea fallback`);
    }

    assert.match(css, /\.ss-editor\s*\{/);
  });

  it('connects free-board attachment inputs to privacy guidance', () => {
    const source = read('src/skin/board/sungsan_free/write.skin.php');

    assert.match(source, /<p id="ss-free-privacy-help" class="ss-form-help">/);
    assert.match(source, /<input type="file" name="bf_file\[\]" id="bf_file_<\?php echo \$i \+ 1; \?>" accept="<\?php echo get_text\(\$sungsan_attachment_accept\); \?>" aria-describedby="ss-attachment-help ss-free-privacy-help">/);
    assert.doesNotMatch(source, /<input type="file" name="bf_file\[\]" id="bf_file_<\?php echo \$i \+ 1; \?>" accept="<\?php echo get_text\(\$sungsan_attachment_accept\); \?>" aria-describedby="ss-attachment-help">/);
  });

  it('limits board attachment file pickers to common image, video, and document extensions', () => {
    const expectedExtensions = [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'webp',
      'mp4',
      'mov',
      'webm',
      'pdf',
      'hwp',
      'hwpx',
      'doc',
      'docx',
      'xls',
      'xlsx',
      'ppt',
      'pptx',
      'txt',
    ];

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      assert.match(
        source,
        /\$sungsan_attachment_accept = '\.jpg,\.jpeg,\.png,\.gif,\.webp,\.mp4,\.mov,\.webm,\.pdf,\.hwp,\.hwpx,\.doc,\.docx,\.xls,\.xlsx,\.ppt,\.pptx,\.txt';/,
        `${file} should define a shared image/video/document picker filter`,
      );
      assert.match(
        source,
        /<input type="file" name="bf_file\[\]" id="bf_file_<\?php echo \$i \+ 1; \?>" accept="<\?php echo get_text\(\$sungsan_attachment_accept\); \?>" aria-describedby="ss-attachment-help(?: ss-free-privacy-help)?">/,
        `${file} should apply the picker filter to each attachment input`,
      );

      const acceptLine = source.match(/\$sungsan_attachment_accept = '([^']+)';/);
      assert.ok(acceptLine, `${file} should expose an attachment accept list`);
      for (const extension of expectedExtensions) {
        assert.match(acceptLine[1], new RegExp(`\\.${extension}(?:,|$)`), `${file} should allow ${extension} in the picker`);
      }
      for (const blocked of ['php', 'html', 'js', 'svg', 'htaccess', 'user.ini']) {
        assert.doesNotMatch(acceptLine[1], new RegExp(`\\.${blocked}(?:,|$)`), `${file} should not suggest ${blocked} uploads`);
      }
    }
  });

  it('styles board write summaries as scannable guidance blocks', () => {
    const css = read('src/scss/main.scss');

    assert.match(css, /\.ss-form-summary,\s*\n\.ss-attachment-help/);
    assert.match(css, /border-left:\s*4px solid var\(--ss-color-primary\)/);
    assert.match(css, /background:\s*var\(--ss-color-primary-soft\)/);
    assert.match(css, /\.ss-existing-file\s*\{/);
    assert.match(css, /\.ss-existing-file\s+\.ss-checkline\s*\{/);
  });

  it('keeps board upload guidance simple without technical security jargon', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      // Plain, non-threatening guidance for everyday members: allowed kinds + size only.
      assert.match(source, /<p id="ss-attachment-help" class="ss-form-help ss-attachment-help">사진·영상·문서 파일을 올릴 수 있습니다\./, `${file} should give plain attachment guidance`);
      assert.match(source, /MB 이하로 올려 주세요\./, `${file} should state the per-file size limit plainly`);

      // The threatening technical warning is gone; blocking stays server-side (sungsan_reject_blocked_uploads).
      assert.doesNotMatch(source, /PHP, HTML, JS, SVG/, `${file} should not expose blocked active file types to members`);
      assert.doesNotMatch(source, /\.user\.ini/, `${file} should not name server config files`);
      assert.doesNotMatch(source, /shell\.php/, `${file} should not show shell upload examples`);
    }
  });

  it('opens home gallery media as direct photo links without a lightbox (검수 4)', () => {
    const index = read('src/theme/sungsan/index.php');
    const css = read('src/scss/main.scss');

    // 갤러리는 사진만 있는 직접 링크 격자다. 라이트박스(모달) 마크업·스크립트·CSS 는 모두 제거됐다.
    assert.doesNotMatch(index, /data-gallery-lightbox/);
    assert.doesNotMatch(index, /id="ss-gallery-lightbox"/);
    assert.doesNotMatch(index, /openLightbox/);
    assert.doesNotMatch(index, /ss-lightbox-open/);
    assert.doesNotMatch(css, /\.ss-gallery-lightbox/);
    assert.doesNotMatch(css, /html\.ss-lightbox-open/);
    // 타일은 사진(썸네일)만 — 캡션(제목·날짜)이 타일에 들어가지 않는다.
    assert.doesNotMatch(index, /<strong><\?php echo get_text\(\$sungsan_home_media_subject\); \?><\/strong>/);
    // 누르면 원본 글/로그인으로 바로 이동(직접 링크).
    assert.match(index, /<a class="ss-media-tile" href="<\?php echo sungsan_esc_href\(\$sungsan_home_media_href\); \?>" aria-label=/);
  });

  it('uses a custom Sungsan total-search skin for desktop and mobile', () => {
    const config = read('src/theme/sungsan/theme.config.php');
    const search = read('src/skin/search/sungsan/search.skin.php');
    const css = read('src/scss/main.scss');

    assert.match(config, /'cf_search_skin'\s*=>\s*'sungsan'/);
    assert.match(config, /'cf_mobile_search_skin'\s*=>\s*'sungsan'/);
    assert.match(search, /통합검색/);
    assert.match(search, /ss-search-page-form/);
    assert.match(search, /ss-search-overview/);
    assert.match(search, /ss-search-board-tabs/);
    assert.match(search, /ss-search-result-row/);
    assert.match(search, /ss-search-scope-note/);
    assert.match(search, /열람 권한과 개인정보 보호 기준/);
    assert.match(search, /function sungsan_search_excerpt/);
    assert.match(search, /function sungsan_search_clean_text/);
    assert.match(search, /function sungsan_search_redact_private_text/);
    assert.match(search, /function sungsan_search_author_text/);
    assert.match(search, /html_entity_decode\(\$text, ENT_QUOTES, 'UTF-8'\)/);
    assert.match(search, /sv_wrap/);
    assert.match(search, /strip_tags\(\$text\)/);
    assert.match(search, /preg_replace\('\/<\[\^>\]\*>\/', ' ', \$text\)/);
    assert.match(search, /\[이메일 비공개\]/);
    assert.match(search, /\[연락처 비공개\]/);
    assert.match(search, /sungsan_is_review_restricted\(\$list\[\$idx\]\[\$i\]\)/);
    assert.match(search, /권한상 표시할 검색 결과가 없습니다\./);
    assert.match(search, /get_text\(sungsan_search_excerpt\(\$list\[\$idx\]\[\$i\]\['content'\]\)\)/);
    assert.match(search, /get_text\(sungsan_search_author_text\(\$list\[\$idx\]\[\$i\]\['name'\]\)\)/);
    assert.match(search, /fsearch_submit/);
    assert.match(css, /\.ss-search-page-form/);
    assert.match(css, /\.ss-search-scope-note/);
    assert.match(css, /\.ss-search-board-tabs/);
    assert.match(css, /\.ss-search-result-list/);
    assert.match(css, /\.ss-search-keyword-field \.ss-search-row\s*\{[\s\S]*?grid-template-columns:\s*auto minmax\(0,\s*1fr\) auto;/);
    assert.match(css, /\.ss-search-keyword-field \.ss-search-row input\s*\{[\s\S]*?border:\s*0;/);
    assert.match(css, /\.ss-search-keyword-field \.ss-search-row button\s*\{[\s\S]*?align-self:\s*stretch;/);
    assert.match(css, /\.ss-search-keyword-field \.ss-search-row button\s*\{[\s\S]*?background:\s*var\(--ss-color-primary\);/);
    // 검색어 강조(.sch_word)는 통합검색 결과뿐 아니라 게시판 목록 제목에도 같은 골드 하이라이트로 적용.
    assert.match(css, /\.ss-search-result-row \.sch_word,[\s\S]*?\.ss-post-title \.sch_word\s*\{[\s\S]*?background:\s*var\(--ss-color-gold-soft\);/);
  });

  it('lets super admins manage organization group labels without editing source files', () => {
    const mypage = read('src/pages/mypage.php');
    const page = read('src/pages/group-settings.php');
    const css = read('src/scss/main.scss');

    assert.match(mypage, /group-settings\.php/);
    assert.match(mypage, /소속 목록 관리/);
    assert.match(page, /\$is_admin !== 'super'/);
    assert.match(page, /check_admin_token\(\)/);
    assert.match(page, /G5_DATA_PATH\.'\/sungsan\.groups\.php'/);
    assert.match(page, /sungsan_group_settings_normalize_rows/);
    assert.match(page, /\^\[a-z0-9-\]\+\$/);
    assert.match(page, /data-add-group-row/);
    assert.match(css, /\.ss-group-settings-form/);
    assert.match(css, /\.ss-group-settings-row/);
  });

  it('adds a super-admin operations hub for site operations work', () => {
    const mypage = read('src/pages/mypage.php');
    const page = read('src/pages/ops.php');
    const css = read('src/scss/main.scss');

    assert.match(mypage, /ops\.php/);
    assert.match(page, /\$is_admin !== 'super'/);
    assert.match(page, /member-admin\.php/);
    assert.match(page, /review-queue\.php/);
    assert.match(page, /site-settings\.php/);
    assert.match(page, /group-settings\.php/);
    assert.match(page, /staging-validation-checklist\.md/);
    assert.match(css, /\.ss-ops-grid/);
    assert.match(css, /\.ss-ops-card/);
  });

  it('gives super admins a themed member management screen with safe guards', () => {
    const page = read('src/pages/member-admin.php');
    const css = read('src/scss/main.scss');
    const deploy = read('tools/deploy-theme.mjs');

    // Same operator-page contract: super-admin gate + CSRF token on writes.
    assert.match(page, /\$is_admin !== 'super'/);
    assert.match(page, /check_admin_token\(\)/);
    // Search + paginate over the member table.
    assert.match(page, /\$member_table = \$g5\['member_table'\];/);
    assert.match(page, /mb_id like '%\{\$needle\}%' or mb_name like '%\{\$needle\}%'/);
    assert.match(page, /limit \{\$offset\}, \{\$per_page\}/);
    // Role changes are limited to a whitelist of levels.
    assert.match(page, /\$sungsan_member_levels = array\(/);
    assert.match(page, /if \(!isset\(\$sungsan_member_levels\[\$new_level\]\)\) \{/);
    assert.match(page, /update \{\$member_table\} set mb_level = \{\$new_level\}/);
    // Block / unblock toggles the intercept date.
    assert.match(page, /set mb_intercept_date = '\{\$safe_value\}'/);
    // Lockout guards: the configured super admin and the operator's own account are protected.
    assert.match(page, /\$config\['cf_admin'\]/);
    assert.match(page, /\$target_id === \$member\['mb_id'\]/);
    // Destructive ops (delete / password) are delegated to the native GnuBoard admin.
    assert.match(page, /member_list\.php/);
    // Deployed to the install and styled.
    assert.match(deploy, /'member-admin\.php'/);
    // 검수 C5: DB 표 느낌의 리스트(행마다 form, 그리드 컬럼). 모바일에선 라벨 붙은 스택으로 접힌다.
    assert.match(page, /<div class="ss-member-table" role="table"/);
    assert.match(page, /<form class="ss-member-row" role="row" method="post"/);
    assert.match(page, /data-label="권한"/);
    assert.match(css, /\.ss-member-table\s*\{/);
    assert.match(css, /\.ss-member-row\s*\{/);
    assert.match(css, /\.ss-badge\.status-blocked/);
  });

  it('lets super admins review migrated sensitive posts without exposing them publicly', () => {
    const page = read('src/pages/review-queue.php');
    const extend = read('src/extend/sungsan.php');

    assert.match(page, /\$is_admin !== 'super'/);
    assert.match(page, /check_admin_token\(\)/);
    assert.match(page, /review_required/);
    assert.match(page, /review_hidden/);
    assert.match(page, /operator-hidden/);
    assert.match(page, /wr_7 = ''/);
    assert.match(page, /wr_8 = ''/);
    assert.match(page, /bo_table=news/);
    assert.match(page, /bo_table=free/);
    assert.match(page, /board\.php\?bo_table=/);
    assert.match(page, /write\.php\?w=u/);
    assert.match(extend, /function sungsan_review_visibility_sql\(\)/);
    assert.match(extend, /wr_7 not in \('review_required', 'review_hidden'\)/);
    assert.match(extend, /function sungsan_is_review_restricted\(\$post\)/);
    assert.match(extend, /\$status === 'review_required' \|\| \$status === 'review_hidden'/);
  });

  it('lets super admins manage footer contact and official image assets from data files', () => {
    const page = read('src/pages/site-settings.php');
    const extend = read('src/extend/sungsan.php');
    const intro = read('src/theme/sungsan/page/intro.php');

    assert.match(page, /\$is_admin !== 'super'/);
    assert.match(page, /check_admin_token\(\)/);
    assert.match(page, /G5_DATA_PATH\.'\/sungsan\.footer\.php'/);
    assert.match(page, /G5_DATA_PATH\.'\/sungsan\.assets\.php'/);
    assert.match(page, /sungsan-assets/);
    assert.match(page, /5242880/);
    assert.match(page, /array\('png', 'jpg', 'jpeg', 'webp'\)/);
    assert.doesNotMatch(page, /'svg'/);
    assert.doesNotMatch(page, /'pdf'/);
    assert.doesNotMatch(page, /'hwp'/);
    assert.match(page, /logo_url/);
    assert.match(page, /org_chart_url/);
    assert.match(page, /song_score_url/);
    assert.match(extend, /function sungsan_get_site_assets\(\)/);
    assert.match(extend, /sungsan\.assets\.php/);
    assert.match(extend, /function sungsan_get_site_asset_url\(\$key, \$fallback_candidates = array\(\)\)/);
    assert.match(extend, /sungsan_get_site_asset_url\('logo_url'/);
    assert.match(extend, /array_key_exists\(\$key, \$overrides\)/);
    assert.match(intro, /sungsan_get_site_asset_url\('song_score_url'/);
    assert.match(intro, /sungsan_get_site_asset_url\('org_chart_url'/);
  });

  it('can optionally smoke-test super-admin operation pages when credentials are configured', () => {
    const qa = read('tools/qa/live-browser-smoke.mjs');

    assert.match(qa, /SUNGSAN_ADMIN_ID/);
    assert.match(qa, /SUNGSAN_ADMIN_PASSWORD/);
    assert.match(qa, /adminPages/);
    assert.match(qa, /ops\.php/);
    assert.match(qa, /review-queue\.php/);
    assert.match(qa, /site-settings\.php/);
    assert.match(qa, /Skipping admin operation page QA/);
  });

  it('shows the 성산회 wordmark beside the logo in the footer only (검수 6)', () => {
    const tail = read('src/theme/sungsan/tail.php');
    const head = read('src/theme/sungsan/head.php');
    const css = read('src/scss/main.scss');

    // Footer: logo + visible Korean wordmark.
    assert.match(tail, /<strong class="ss-footer-brand-name">성산회<\/strong>/);
    assert.doesNotMatch(tail, /<strong class="sound_only">성산회<\/strong>/);
    assert.match(css, /\.ss-footer-brand-name\s*\{[\s\S]*?color:\s*var\(--ss-color-white\);/);
    // Header keeps the logo-only brand (no visible wordmark) to stay compact.
    assert.doesNotMatch(head, /ss-footer-brand-name/);
  });

  it('keeps home board rows the same height and truncates long titles in the restored layout', () => {
    const css = read('src/scss/main.scss');

    assert.match(css, /\.ss-home-board-col \.ss-post-row\s*\{[^}]*min-height:\s*104px;/);
    assert.match(css, /\.ss-home-board-col \.ss-post-title\s*\{[^}]*white-space:\s*nowrap;[^}]*text-overflow:\s*ellipsis;/);
  });

  it('supports drag-and-drop file attachments on both board write forms (검수 7)', () => {
    const css = read('src/scss/main.scss');

    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);

      // The picker area itself is the drop target and shares one distribution routine.
      assert.match(source, /function distributeFiles\(fileList\) \{/, `${file} should funnel files through one distribute routine`);
      assert.match(source, /attachmentStaging\.addEventListener\('change', function\(\) \{\s*distributeFiles\(attachmentStaging\.files\);/, `${file} should reuse the routine for the picker`);
      assert.match(source, /attachmentPicker\.addEventListener\('drop', function\(event\) \{/, `${file} should accept dropped files`);
      assert.match(source, /distributeFiles\(event\.dataTransfer\.files\);/, `${file} should distribute dropped files`);
      assert.match(source, /attachmentPicker\.classList\.add\('is-dragover'\);/, `${file} should give drag feedback`);
      assert.match(source, /이 영역으로 파일을 끌어다 놓을 수 있어요\./, `${file} should tell users they can drag and drop`);
    }

    // The drop target reads as a dashed dropzone and highlights while dragging.
    assert.match(css, /\.ss-attachment-picker\s*\{[\s\S]*?border:\s*2px dashed var\(--ss-color-border-strong\);/);
    assert.match(css, /\.ss-attachment-picker\.is-dragover\s*\{[\s\S]*?border-color:\s*var\(--ss-color-primary\);/);
  });

  it('does not leak member/officer-only adjacent post titles to guests (검수 보안)', () => {
    const ext = read('src/extend/sungsan.php');

    // sungsan_get_adjacent_posts must filter by wr_2 visibility for non-super viewers, not just review state.
    assert.match(ext, /function sungsan_get_adjacent_posts\(\$bo_table, \$wr_id\)/);
    assert.match(ext, /global \$g5, \$is_admin, \$member;/);
    assert.match(ext, /if \(\$is_admin !== 'super'\) \{[\s\S]*?\$where \.= ' and '\.sungsan_review_visibility_sql\(\);[\s\S]*?\$level = isset\(\$member\['mb_level'\]\)/);
    assert.match(ext, /\$where \.= " and \(wr_2 in \('public', 'member'\) or wr_2 = ''\)";/);
  });

  it('tightens read/review gates to super admin only (검수 보안)', () => {
    const ext = read('src/extend/sungsan.php');

    // group/board admins must not bypass visibility or review gates.
    assert.match(ext, /function sungsan_can_read_visibility[\s\S]*?if \(\$is_admin === 'super'\) \{\s*return true;/);
    assert.match(ext, /if \(sungsan_is_review_restricted\(\$post\) && \$is_admin !== 'super'\) \{/);
    assert.doesNotMatch(ext, /if \(sungsan_is_review_restricted\(\$post\) && !\$is_admin\) \{/);
  });

  it('gates the all-new-posts page so bbs/new.php cannot bypass the permission model (검수 보안)', () => {
    const skin = read('src/skin/new/sungsan/new.skin.php');
    const config = read('src/theme/sungsan/theme.config.php');
    const deploy = read('tools/deploy-theme.mjs');

    assert.match(skin, /\$sungsan_new_is_super = \(\$is_admin === 'super'\);/);
    assert.match(skin, /if \(function_exists\('sungsan_is_review_restricted'\) && sungsan_is_review_restricted\(\$sungsan_new_row\)\) \{\s*continue;/);
    assert.match(skin, /if \(!sungsan_can_read_search_row\(\$sungsan_new_bo, \$sungsan_new_row\)\) \{\s*continue;/);
    // Title/href only printed after the gate passes.
    assert.match(skin, /<p class="ss-post-title"><\?php echo get_text\(\$sungsan_new_subject\); \?><\/p>/);
    assert.match(config, /'cf_new_skin' => 'sungsan'/);
    assert.match(config, /'cf_mobile_new_skin' => 'sungsan'/);
    assert.match(deploy, /'skin\/new\/sungsan\/new\.skin\.php'/);
  });

  it('detects timestamp-suffixed migrated image attachments as inline media (검수 데이터)', () => {
    const ext = read('src/extend/sungsan.php');

    assert.match(ext, /function sungsan_attachment_media_type\(\$source\)/);
    assert.match(ext, /if \(preg_match\('\/\\d\{6,\}\$\/', \$ext\)\) \{\s*\$ext = preg_replace\('\/\\d\{6,\}\$\/', '', \$ext\);/);
  });

  it('stores the member block date in the core 8-digit format (검수 데이터)', () => {
    const page = read('src/pages/member-admin.php');

    assert.match(page, /\$next_value = \$is_blocked \? '' : date\('Ymd', G5_SERVER_TIME\);/);
    assert.doesNotMatch(page, /\$next_value = \$is_blocked \? '' : G5_TIME_YMD;/);
    // Status uses the core empty-string sentinel, not '0000-00-00'.
    assert.doesNotMatch(page, /!== '0000-00-00'/);
  });

  it('filters video-only posts out of the home gallery (검수 4)', () => {
    const index = read('src/theme/sungsan/index.php');

    // 썸네일이 없는(영상만 있는) 글은 빈 타일 대신 갤러리에서 제외한다.
    assert.match(index, /array_filter\(\$photo_posts, function \(\$sungsan_gallery_post\) \{/);
    assert.match(index, /return isset\(\$sungsan_gallery_post\['thumb_src'\]\) && \$sungsan_gallery_post\['thumb_src'\] !== '';/);
    // 라이트박스를 없앴으므로 배경 inert·포커스 트랩 스크립트도 더는 없다.
    assert.doesNotMatch(index, /setBackgroundInert/);
  });

  it('wraps Korean prose by word and makes card hover clearly visible (검수 2·3)', () => {
    const css = read('src/scss/main.scss');

    // #3 단어잘림: 코어 default.css 의 `p { word-break: break-all }` 를 덮어 어절 단위 줄바꿈으로 되돌린다.
    assert.match(css, /\np \{[^}]*word-break: keep-all;[^}]*overflow-wrap: anywhere;[^}]*\}/);
    // 본문 영역도 글자 단위(normal)가 아니라 keep-all 로 줄바꿈한다.
    const contentBlock = css.match(/\.ss-content \{([^}]*)\}/);
    assert.ok(contentBlock, '.ss-content should be styled');
    assert.match(contentBlock[1], /word-break: keep-all;/);
    assert.doesNotMatch(contentBlock[1], /word-break: normal;/);

    // #2 호버: 테두리가 옅어지지 않고(연한 primary-soft 금지) 진한 primary 로 또렷해지며 살짝 떠오른다.
    const hoverBlock = css.match(/\.ss-post-row:hover,\s*\n\s*\.ss-post-row:focus-visible \{([^}]*)\}/);
    assert.ok(hoverBlock, 'post row hover should be defined');
    assert.match(hoverBlock[1], /border-color: var\(--ss-color-primary\);/);
    assert.doesNotMatch(hoverBlock[1], /border-color: var\(--ss-color-primary-soft\);/);
    assert.match(hoverBlock[1], /transform: translateY\(-1px\);/);
  });

  it('guards write forms against dropped-file navigation loss (검수 js)', () => {
    for (const file of [
      'src/skin/board/sungsan_news/write.skin.php',
      'src/skin/board/sungsan_free/write.skin.php',
    ]) {
      const source = read(file);
      assert.match(source, /\['dragover', 'drop'\]\.forEach\(function\(type\) \{\s*form\.addEventListener\(type, function\(event\) \{/, `${file} should guard the whole form from navigation loss`);
    }
  });

  it('collapses operator tables and search controls at the tablet breakpoint (검수 반응형)', () => {
    const css = read('src/scss/main.scss');

    // The review table, settings table, and search controls collapse at 759px (not just 430px).
    assert.match(css, /@media \(max-width: 759px\) \{[\s\S]*?\.ss-review-row,\s*\n\s*\.ss-group-settings-row \{\s*grid-template-columns: 1fr;/);
    assert.match(css, /@media \(max-width: 759px\) \{[\s\S]*?\.ss-search-controls \{\s*grid-template-columns: 1fr;/);
    // Skip link sits above overlays and the sticky header.
    assert.match(css, /\.ss-skip-link \{[\s\S]*?z-index: 1100;/);
  });

  it('documents operator-owned review and asset tasks in staging handoff docs', () => {
    const checklist = read('docs/operations/staging-validation-checklist.md');
    const audit = read('docs/audit/sungsan-requirements-completion-checklist-2026-06-11.md');

    assert.match(checklist, /운영 관리 허브/);
    assert.match(checklist, /검토 대기 글/);
    assert.match(checklist, /사이트 정보 설정/);
    assert.match(checklist, /공식 자료 업로드/);
    assert.match(audit, /검토 대기 글 판단/);
    assert.match(audit, /공식 자료 업로드/);
  });
});
