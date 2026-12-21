<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

if (defined('G5_THEME_URL')) {
    add_stylesheet('<link rel="stylesheet" href="'.G5_THEME_URL.'/css/sungsan.css">', 0);
}
add_stylesheet('<link rel="stylesheet" href="'.$member_skin_url.'/style.css">', 0);

$password_lost_url = G5_BBS_URL.'/password_lost.php';
$ss_auth_site_title = (isset($config['cf_title']) && $config['cf_title'] !== '') ? $config['cf_title'] : '성산회';
$ss_auth_home_url = G5_URL;
$ss_auth_intro_url = G5_URL.'/theme/sungsan/page/intro.php';
$ss_auth_news_url = G5_BBS_URL.'/board.php?bo_table=news';
$ss_auth_free_url = G5_BBS_URL.'/board.php?bo_table=free';
$ss_auth_search_action_url = G5_BBS_URL.'/search.php';
$ss_auth_login_url = G5_BBS_URL.'/login.php';
$ss_auth_logo_url = function_exists('sungsan_theme_logo_url') ? sungsan_theme_logo_url() : '';
if ($ss_auth_logo_url === '' && defined('G5_THEME_URL')) {
    $ss_auth_logo_url = G5_THEME_URL.'/img/logo.png';
}
if ($ss_auth_logo_url === '' && defined('G5_URL')) {
    $ss_auth_logo_url = G5_URL.'/theme/sungsan/img/logo.png';
}
$ss_auth_footer_contact = function_exists('sungsan_get_footer_contact') ? sungsan_get_footer_contact() : array(
    'address' => '',
    'phone' => '',
    'phone_href' => '',
    'email' => '',
);
$ss_auth_contact_email = isset($ss_auth_footer_contact['email']) ? trim((string) $ss_auth_footer_contact['email']) : '';
$ss_auth_escape_href = function_exists('sungsan_esc_href') ? 'sungsan_esc_href' : 'get_text';
?>

<a href="#container" class="ss-skip-link">본문 바로가기</a>
<header class="ss-site-header ss-auth-site-header" id="ss-site-header">
    <div class="ss-container ss-header-inner">
        <a class="ss-brand" href="<?php echo $ss_auth_escape_href($ss_auth_home_url); ?>" aria-label="<?php echo get_text($ss_auth_site_title); ?> 홈">
            <?php if ($ss_auth_logo_url !== '') { ?>
                <img class="ss-brand-logo" src="<?php echo get_text($ss_auth_logo_url); ?>" alt="" aria-hidden="true">
            <?php } else { ?>
                <span class="ss-brand-mark" aria-hidden="true">성</span>
            <?php } ?>
        </a>

        <nav class="ss-primary-nav" aria-label="주요 메뉴">
            <a href="<?php echo $ss_auth_escape_href($ss_auth_home_url); ?>">홈</a>
            <a href="<?php echo $ss_auth_escape_href($ss_auth_intro_url); ?>">소개</a>
            <a href="<?php echo $ss_auth_escape_href($ss_auth_news_url); ?>">공지</a>
            <a href="<?php echo $ss_auth_escape_href($ss_auth_free_url); ?>">자유게시판</a>
        </nav>

        <div class="ss-header-actions">
            <button type="button" class="ss-search-trigger" id="ss-search-trigger" aria-haspopup="dialog" aria-controls="ss-search-overlay" aria-expanded="false">
                <?php echo sungsan_krds_icon('search', 'ss-search-icon'); ?>
                <span class="sound_only">통합검색 열기</span>
            </button>
            <a class="ss-account-link" href="<?php echo $ss_auth_escape_href($ss_auth_login_url); ?>" aria-current="page">로그인</a>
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
        <form class="ss-search-overlay-form" method="get" action="<?php echo $ss_auth_escape_href($ss_auth_search_action_url); ?>">
            <input type="hidden" name="sfl" value="wr_subject||wr_content">
            <input type="hidden" name="sop" value="and">
            <label class="sound_only" for="ss_overlay_stx">검색어</label>
            <div class="ss-search-overlay-row">
                <?php echo sungsan_krds_icon('search', 'ss-search-icon'); ?>
                <input id="ss_overlay_stx" name="stx" type="search" value="" maxlength="30" enterkeyhint="search" autocomplete="off">
                <button type="submit" class="ss-button ss-search-overlay-submit">검색</button>
            </div>
            <p class="ss-search-overlay-hint">공지와 자유게시판을 함께 검색합니다.</p>
        </form>
    </div>
</div>
<main id="container" class="ss-auth-main" tabindex="-1">
<div id="mb_login" class="mbskin ss-login">
    <div class="mbskin_box">
        <form name="flogin" action="<?php echo get_text($login_action_url); ?>" onsubmit="return flogin_submit(this);" method="post">
            <input type="hidden" name="url" value="<?php echo get_text($login_url); ?>">

            <fieldset id="login_fs">
                <legend>회원 로그인</legend>

                <label for="login_id">아이디</label>
                <input type="text" name="mb_id" id="login_id" required class="frm_input" size="20" maxlength="20" autocomplete="username">

                <label for="login_pw">비밀번호</label>
                <div class="ss-password-field">
                    <input type="password" name="mb_password" id="login_pw" required class="frm_input" size="20" maxlength="20" autocomplete="current-password">
                    <button type="button" class="ss-password-toggle" aria-controls="login_pw" aria-pressed="false" aria-label="비밀번호 표시" title="비밀번호 표시" data-label-show="비밀번호 표시" data-label-hide="비밀번호 숨기기">
                        <?php echo sungsan_krds_icon('eye', 'ss-password-eye ss-password-eye-show'); ?>
                        <?php echo sungsan_krds_icon('eye-off', 'ss-password-eye ss-password-eye-hide'); ?>
                        <span class="sound_only">비밀번호 표시</span>
                    </button>
                </div>

                <button type="submit" class="btn_submit">로그인</button>

                <div id="login_info">
                    <div class="login_if_auto chk_box">
                        <input type="checkbox" name="auto_login" id="login_auto_login" class="selec_chk">
                        <label for="login_auto_login"><span></span> 자동로그인</label>
                    </div>
                    <div class="login_if_lpl">
                        <a href="<?php echo get_text($password_lost_url); ?>">아이디/비밀번호 찾기</a>
                    </div>
                </div>
            </fieldset>
        </form>

        <div class="ss-login-links">
            <?php if ($ss_auth_contact_email !== '') { ?>
                <p>가입 문의: <a href="mailto:<?php echo get_text($ss_auth_contact_email); ?>"><?php echo get_text($ss_auth_contact_email); ?></a></p>
            <?php } else { ?>
                <p>가입 문의: 사무국 연락처로 요청해 주세요.</p>
            <?php } ?>
            <p>비밀번호 찾기는 운영자 등록 후 본인이 비밀번호를 변경할 때도 사용합니다.</p>
        </div>

        <?php @include_once(get_social_skin_path().'/social_login.skin.php'); ?>
    </div>
</div>
</main>
<footer class="ss-site-footer ss-auth-footer">
    <div class="ss-container ss-footer-inner">
        <div class="ss-footer-top">
            <div class="ss-footer-brand">
                <?php if ($ss_auth_logo_url !== '') { ?>
                    <img class="ss-brand-logo" src="<?php echo get_text($ss_auth_logo_url); ?>" alt="" aria-hidden="true">
                <?php } else { ?>
                    <span class="ss-brand-mark" aria-hidden="true">성</span>
                <?php } ?>
                <strong class="ss-footer-brand-name"><?php echo get_text($ss_auth_site_title); ?></strong>
            </div>
            <nav class="ss-footer-links" aria-label="하단 메뉴">
                <a href="<?php echo $ss_auth_escape_href($ss_auth_home_url); ?>">홈</a>
                <a href="<?php echo $ss_auth_escape_href($ss_auth_intro_url); ?>">소개</a>
                <a href="<?php echo $ss_auth_escape_href($ss_auth_news_url); ?>">공지</a>
                <a href="<?php echo $ss_auth_escape_href($ss_auth_free_url); ?>">자유게시판</a>
                <a href="<?php echo $ss_auth_escape_href($ss_auth_login_url); ?>">로그인</a>
            </nav>
        </div>
        <address class="ss-footer-contact">
            <?php if (!empty($ss_auth_footer_contact['address'])) { ?>
                <p><?php echo get_text($ss_auth_footer_contact['address']); ?></p>
            <?php } ?>
            <?php if (!empty($ss_auth_footer_contact['phone']) && !empty($ss_auth_footer_contact['phone_href'])) { ?>
                <p><a href="<?php echo $ss_auth_escape_href($ss_auth_footer_contact['phone_href']); ?>"><?php echo get_text($ss_auth_footer_contact['phone']); ?></a></p>
            <?php } else if (!empty($ss_auth_footer_contact['phone'])) { ?>
                <p><?php echo get_text($ss_auth_footer_contact['phone']); ?></p>
            <?php } ?>
            <?php if (!empty($ss_auth_footer_contact['email'])) { ?>
                <p><a href="mailto:<?php echo get_text($ss_auth_footer_contact['email']); ?>"><?php echo get_text($ss_auth_footer_contact['email']); ?></a></p>
            <?php } ?>
        </address>
        <p class="ss-footer-copy">이메일 주소 무단수집을 거부합니다. 성산회 홈페이지에 게시된 개인정보는 본래 목적 외 수집 및 이용을 금지합니다.</p>
        <p class="ss-footer-copy">Copyright &copy; <?php echo date('Y'); ?> <?php echo get_text($ss_auth_site_title); ?>. All rights reserved.</p>
    </div>
</footer>

<script>
jQuery(function($) {
    var header = document.getElementById('ss-site-header');
    var isPointerOverHeader = false;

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
            var overlayForm = input.form;
            if (overlayForm) {
                overlayForm.addEventListener('submit', function() {
                    try {
                        if (window.localStorage) { localStorage.setItem(STORAGE_KEY, input.value); }
                    } catch (e) {}
                });
            }
        }
    })();

    $("#login_auto_login").click(function() {
        if (this.checked) {
            this.checked = confirm("자동로그인을 사용하면 다음부터 아이디와 비밀번호를 다시 입력하지 않습니다.\n\n공공장소에서는 개인정보가 노출될 수 있으니 사용을 자제해 주십시오.\n\n자동로그인을 사용하시겠습니까?");
        }
    });

    $(".ss-password-toggle").on("click", function() {
        var toggle = this;
        var loginPassword = document.getElementById(toggle.getAttribute("aria-controls"));
        if (!loginPassword) {
            return;
        }

        loginPassword.type = loginPassword.type === 'password' ? 'text' : 'password';
        var isVisible = loginPassword.type === 'text';
        var labelText = isVisible ? toggle.getAttribute("data-label-hide") : toggle.getAttribute("data-label-show");
        var label = toggle.querySelector(".sound_only");
        toggle.setAttribute("aria-pressed", isVisible ? "true" : "false");
        toggle.setAttribute("aria-label", labelText);
        toggle.setAttribute("title", labelText);
        if (label) {
            label.textContent = labelText;
        }
    });
});

function flogin_submit(f)
{
    if ($(document.body).triggerHandler('login_submit', [f, 'flogin']) !== false) {
        return true;
    }

    return false;
}
</script>
