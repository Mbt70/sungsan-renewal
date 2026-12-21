<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

$ss_css_file = G5_THEME_PATH.'/css/sungsan.css';
$ss_css_ver = file_exists($ss_css_file) ? filemtime($ss_css_file) : time();
if (function_exists('add_stylesheet')) {
    add_stylesheet('<link rel="stylesheet" href="'.G5_THEME_URL.'/css/sungsan.css?ver='.$ss_css_ver.'">', 0);
}

// 코어 head.sub.php를 직접 include한다. (테마용 head.sub.php를 두면 코어가 그쪽으로
// 재위임 → 우리가 다시 코어를 include → require_once가 진행중 파일을 무시하고 return하여
// <head>가 통째로 비는 재진입 버그가 생긴다. 그래서 테마 head.sub.php는 두지 않는다.)
include_once G5_PATH.'/head.sub.php';

if (defined('G5_LIB_PATH') && is_file(G5_LIB_PATH.'/latest.lib.php')) {
    include_once G5_LIB_PATH.'/latest.lib.php';
}

$ss_current = isset($bo_table) ? $bo_table : '';
$ss_is_intro = isset($sungsan_page) && $sungsan_page === 'intro';
$ss_is_mypage = isset($sungsan_page) && $sungsan_page === 'mypage';
$ss_is_member = !empty($is_member);
$ss_site_title = (isset($config['cf_title']) && $config['cf_title'] !== '') ? $config['cf_title'] : '성산회';
$ss_home_url = G5_URL;
$ss_intro_url = G5_URL.'/theme/sungsan/page/intro.php';
$ss_news_url = G5_BBS_URL.'/board.php?bo_table=news';
$ss_free_url = G5_BBS_URL.'/board.php?bo_table=free';
$ss_search_action_url = G5_BBS_URL.'/search.php';
$ss_mypage_url = G5_URL.'/sungsan/mypage.php';
$ss_request_uri = isset($_SERVER['REQUEST_URI']) ? $_SERVER['REQUEST_URI'] : '';
$ss_login_url = sungsan_login_url($ss_request_uri);
$ss_header_search_value = isset($stx) ? stripslashes($stx) : '';
$ss_logo_url = function_exists('sungsan_theme_logo_url') ? sungsan_theme_logo_url() : '';
$GLOBALS['ss_theme_logo_url'] = $ss_logo_url;
?>
<script>
/* 동작 줄이기 설정이 아니면 모션을 켠다. <body> 첫 출력에서 실행되어 히어로가
   그려지기 전에 클래스가 붙으므로 첫 등장 애니메이션에 깜빡임이 없다.
   저장된 글자 크기 설정도 같은 타이밍에 적용해 깜빡임 없이 커진 상태로 그린다. */
(function(){try{
    if(!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)){document.documentElement.classList.add('ss-motion');}
    if(window.localStorage&&localStorage.getItem('ss-font-scale')==='large'){document.documentElement.classList.add('ss-font-large');}
}catch(e){}})();
</script>
<a href="#container" class="ss-skip-link">본문 바로가기</a>
<header class="ss-site-header" id="ss-site-header">
    <div class="ss-container ss-header-inner">
        <a class="ss-brand" href="<?php echo get_text($ss_home_url); ?>" aria-label="<?php echo get_text($ss_site_title); ?> 홈">
            <?php if ($ss_logo_url !== '') { ?>
                <img class="ss-brand-logo" src="<?php echo get_text($ss_logo_url); ?>" alt="" aria-hidden="true">
            <?php } else { ?>
                <span class="ss-brand-mark" aria-hidden="true">성</span>
            <?php } ?>
        </a>

        <nav class="ss-primary-nav" aria-label="주요 메뉴">
            <a href="<?php echo get_text($ss_home_url); ?>"<?php echo defined('_INDEX_') ? ' aria-current="page"' : ''; ?>>홈</a>
            <a href="<?php echo get_text($ss_intro_url); ?>"<?php echo $ss_is_intro ? ' aria-current="page"' : ''; ?>>소개</a>
            <a href="<?php echo get_text($ss_news_url); ?>"<?php echo $ss_current === 'news' ? ' aria-current="page"' : ''; ?>>공지</a>
            <a href="<?php echo get_text($ss_free_url); ?>"<?php echo $ss_current === 'free' ? ' aria-current="page"' : ''; ?>>자유게시판</a>
        </nav>

        <div class="ss-header-actions">
            <button type="button" class="ss-font-toggle" id="ss-font-toggle" aria-pressed="false" title="글자 크게 보기">
                <span aria-hidden="true">가<small>+</small></span>
                <span class="sound_only">글자 크게 보기</span>
            </button>
            <button type="button" class="ss-search-trigger" id="ss-search-trigger" aria-haspopup="dialog" aria-controls="ss-search-overlay" aria-expanded="false">
                <?php echo sungsan_krds_icon('search', 'ss-search-icon'); ?>
                <span class="sound_only">통합검색 열기</span>
            </button>
            <?php if ($ss_is_member) { ?>
                <a class="ss-account-link ss-account-link-member" href="<?php echo get_text($ss_mypage_url); ?>"<?php echo $ss_is_mypage ? ' aria-current="page"' : ''; ?>>
                    <?php echo sungsan_krds_icon('user', 'ss-account-icon'); ?>
                    <span class="ss-account-text">마이페이지</span>
                </a>
            <?php } else { ?>
                <a class="ss-account-link" href="<?php echo get_text($ss_login_url); ?>">로그인</a>
            <?php } ?>
        </div>
    </div>
</header>
<div class="ss-search-overlay" id="ss-search-overlay" hidden>
    <div class="ss-search-overlay-backdrop" data-search-close></div>
    <div class="ss-search-overlay-panel" role="dialog" aria-modal="true" aria-label="통합검색">
        <div class="ss-search-overlay-head">
            <span class="ss-search-overlay-title">통합검색</span>
            <button type="button" class="ss-search-overlay-close" data-search-close aria-label="검색 닫기">
                <span aria-hidden="true">&times;</span>
            </button>
        </div>
        <form class="ss-search-overlay-form" method="get" action="<?php echo get_text($ss_search_action_url); ?>">
            <input type="hidden" name="sfl" value="wr_subject||wr_content">
            <input type="hidden" name="sop" value="and">
            <label class="sound_only" for="ss_overlay_stx">검색어</label>
            <div class="ss-search-overlay-row">
                <?php echo sungsan_krds_icon('search', 'ss-search-icon'); ?>
                <input id="ss_overlay_stx" name="stx" type="search" value="<?php echo get_text($ss_header_search_value); ?>" maxlength="30" enterkeyhint="search" autocomplete="off">
                <button type="submit" class="ss-button ss-search-overlay-submit">검색</button>
            </div>
            <p class="ss-search-overlay-hint">공지와 자유게시판을 함께 검색합니다.</p>
        </form>
    </div>
</div>
<script>
(function() {
    var header = document.getElementById('ss-site-header');
    var isPointerOverHeader = false;
    var isNewsBoard = <?php echo $ss_current === 'news' ? 'true' : 'false'; ?>;

    if (isNewsBoard && document.title) {
        document.title = document.title.replace('소식 페이지', '공지').replace('소식 |', '공지 |');
    }

    function syncHeaderCompact() {
        if (!header) {
            return;
        }

        var isDesktop = window.matchMedia('(min-width: 760px)').matches;
        var shouldCompact = window.scrollY > 24 && !(isDesktop && isPointerOverHeader);
        header.classList.toggle('is-compact', shouldCompact);
    }

    if (header) {
        window.addEventListener('scroll', syncHeaderCompact, { passive: true });
        window.addEventListener('resize', syncHeaderCompact);
        header.addEventListener('mouseenter', function() {
            isPointerOverHeader = true;
            syncHeaderCompact();
        });
        header.addEventListener('mouseleave', function() {
            isPointerOverHeader = false;
            syncHeaderCompact();
        });
        syncHeaderCompact();
    }

    /* 통합검색 오버레이 — 헤더 아이콘은 트리거 역할만 한다. 열리면 입력칸에 바로 포커스가
       가고, 입력한 검색어는 localStorage에 저장돼 다시 열거나 결과에서 돌아와도 유지된다.
       (검색 결과 페이지에서는 서버가 채워 준 stx 값이 우선한다.) */
    (function() {
        var trigger = document.getElementById('ss-search-trigger');
        var overlay = document.getElementById('ss-search-overlay');
        if (!trigger || !overlay) {
            return;
        }
        var input = overlay.querySelector('#ss_overlay_stx');
        var STORAGE_KEY = 'ss-search-query';
        var lastFocused = null;
        var backgroundEls = [];

        /* 모달이 열리면 배경(헤더·본문·푸터)을 inert 처리해 포커스가 새거나 보조기술이
           배경을 읽지 않게 한다. 닫을 때 해제한다. */
        function setBackgroundInert(on) {
            if (backgroundEls.length === 0) {
                backgroundEls = [
                    document.getElementById('ss-site-header'),
                    document.getElementById('container'),
                    document.querySelector('.ss-site-footer')
                ].filter(Boolean);
            }
            backgroundEls.forEach(function(el) {
                if (on) {
                    el.setAttribute('inert', '');
                    el.setAttribute('aria-hidden', 'true');
                } else {
                    el.removeAttribute('inert');
                    el.removeAttribute('aria-hidden');
                }
            });
        }

        try {
            if (input && input.value === '' && window.localStorage) {
                var stored = localStorage.getItem(STORAGE_KEY);
                if (stored) { input.value = stored; }
            }
        } catch (e) {}

        function focusables() {
            return Array.prototype.slice.call(
                overlay.querySelectorAll('input, button, [href], select, textarea')
            ).filter(function(el) { return !el.disabled && el.offsetParent !== null; });
        }

        function openOverlay() {
            if (!overlay.hidden) { return; }
            lastFocused = document.activeElement;
            overlay.hidden = false;
            document.body.classList.add('ss-search-open');
            setBackgroundInert(true);
            trigger.setAttribute('aria-expanded', 'true');
            if (input) {
                input.focus();
                try { input.setSelectionRange(input.value.length, input.value.length); } catch (e) {}
            }
        }

        function closeOverlay() {
            if (overlay.hidden) { return; }
            overlay.hidden = true;
            document.body.classList.remove('ss-search-open');
            setBackgroundInert(false);
            trigger.setAttribute('aria-expanded', 'false');
            if (lastFocused && typeof lastFocused.focus === 'function') {
                lastFocused.focus();
            } else {
                trigger.focus();
            }
        }

        trigger.addEventListener('click', function() {
            overlay.hidden ? openOverlay() : closeOverlay();
        });

        overlay.addEventListener('click', function(event) {
            var target = event.target;
            if (target && target.closest && target.closest('[data-search-close]')) {
                closeOverlay();
            }
        });

        document.addEventListener('keydown', function(event) {
            if (overlay.hidden) { return; }
            if (event.key === 'Escape' || event.key === 'Esc') {
                event.preventDefault();
                closeOverlay();
                return;
            }
            if (event.key === 'Tab') {
                var items = focusables();
                if (items.length === 0) { return; }
                var first = items[0];
                var last = items[items.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        });

        if (input) {
            input.addEventListener('input', function() {
                try {
                    if (window.localStorage) { localStorage.setItem(STORAGE_KEY, input.value); }
                } catch (e) {}
            });
            var form = input.form;
            if (form) {
                form.addEventListener('submit', function() {
                    try {
                        if (window.localStorage) { localStorage.setItem(STORAGE_KEY, input.value); }
                    } catch (e) {}
                });
            }
        }
    })();

    var fontToggle = document.getElementById('ss-font-toggle');

    function syncFontToggle() {
        if (!fontToggle) {
            return;
        }
        var isLarge = document.documentElement.classList.contains('ss-font-large');
        fontToggle.setAttribute('aria-pressed', isLarge ? 'true' : 'false');
        fontToggle.title = isLarge ? '글자 원래 크기로' : '글자 크게 보기';
        var srLabel = fontToggle.querySelector('.sound_only');
        if (srLabel) {
            srLabel.textContent = isLarge ? '글자 원래 크기로' : '글자 크게 보기';
        }
        var mark = fontToggle.querySelector('small');
        if (mark) {
            mark.textContent = isLarge ? '−' : '+';
        }
    }

    if (fontToggle) {
        fontToggle.addEventListener('click', function() {
            var isLarge = document.documentElement.classList.toggle('ss-font-large');
            try {
                if (window.localStorage) {
                    if (isLarge) {
                        localStorage.setItem('ss-font-scale', 'large');
                    } else {
                        localStorage.removeItem('ss-font-scale');
                    }
                }
            } catch (e) {}
            syncFontToggle();
        });
        syncFontToggle();
    }
})();
</script>
<main id="container" tabindex="-1">
