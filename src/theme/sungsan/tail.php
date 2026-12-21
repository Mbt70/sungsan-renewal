<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

$ss_footer_home_url = G5_URL;
$ss_footer_intro_url = G5_URL.'/theme/sungsan/page/intro.php';
$ss_footer_news_url = G5_BBS_URL.'/board.php?bo_table=news';
$ss_footer_free_url = G5_BBS_URL.'/board.php?bo_table=free';
$ss_footer_logo_url = isset($GLOBALS['ss_theme_logo_url']) ? $GLOBALS['ss_theme_logo_url'] : '';
if ($ss_footer_logo_url === '' && function_exists('sungsan_theme_logo_url')) {
    $ss_footer_logo_url = sungsan_theme_logo_url();
}
// 로고 파일이 실제로 있을 때만 경로를 지정한다. 없으면 헤더처럼 '성' 마크로 폴백해 깨진 이미지를 막는다(검수).
if ($ss_footer_logo_url === '' && defined('G5_THEME_URL') && defined('G5_THEME_PATH') && is_file(G5_THEME_PATH.'/img/logo.png')) {
    $ss_footer_logo_url = G5_THEME_URL.'/img/logo.png';
}
$ss_footer_contact = function_exists('sungsan_get_footer_contact') ? sungsan_get_footer_contact() : array(
    'address' => '',
    'phone' => '',
    'phone_href' => '',
    'email' => '',
);
$ss_footer_address = isset($ss_footer_contact['address']) ? $ss_footer_contact['address'] : '';
$ss_footer_phone = isset($ss_footer_contact['phone']) ? $ss_footer_contact['phone'] : '';
$ss_footer_phone_href = isset($ss_footer_contact['phone_href']) ? $ss_footer_contact['phone_href'] : '';
$ss_footer_email = isset($ss_footer_contact['email']) ? $ss_footer_contact['email'] : '';
?>
</main>
<footer class="ss-site-footer">
    <div class="ss-container ss-footer-inner">
        <div class="ss-footer-top">
            <div class="ss-footer-brand">
                <?php if ($ss_footer_logo_url !== '') { ?>
                    <img class="ss-brand-logo" src="<?php echo get_text($ss_footer_logo_url); ?>" alt="" aria-hidden="true">
                <?php } else { ?>
                    <span class="ss-brand-mark" aria-hidden="true">성</span>
                <?php } ?>
                <strong class="ss-footer-brand-name">성산회</strong>
            </div>
            <nav class="ss-footer-links" aria-label="푸터 메뉴">
                <a href="<?php echo get_text($ss_footer_home_url); ?>">홈</a>
                <a href="<?php echo get_text($ss_footer_intro_url); ?>">소개</a>
                <a href="<?php echo get_text($ss_footer_news_url); ?>">공지</a>
                <a href="<?php echo get_text($ss_footer_free_url); ?>">자유게시판</a>
                <a class="ss-footer-policy-link" href="#email-collection-refusal">이메일 무단수집 거부</a>
            </nav>
        </div>
        <address class="ss-footer-contact">
            <?php if ($ss_footer_address !== '') { ?><p><?php echo get_text($ss_footer_address); ?></p><?php } ?>
            <?php if ($ss_footer_phone !== '' || $ss_footer_email !== '') { ?>
                <p>
                    <?php if ($ss_footer_phone !== '' && $ss_footer_phone_href !== '') { ?>
                        TEL. <a href="<?php echo sungsan_esc_href($ss_footer_phone_href); ?>"><?php echo get_text($ss_footer_phone); ?></a>
                    <?php } else if ($ss_footer_phone !== '') { ?>
                        TEL. <?php echo get_text($ss_footer_phone); ?>
                    <?php } ?>
                    <?php if ($ss_footer_phone !== '' && $ss_footer_email !== '') { ?>&nbsp;·&nbsp;<?php } ?>
                    <?php if ($ss_footer_email !== '') { ?>
                        E-MAIL. <a href="mailto:<?php echo get_text($ss_footer_email); ?>"><?php echo get_text($ss_footer_email); ?></a>
                    <?php } ?>
                </p>
            <?php } ?>
        </address>
        <p id="email-collection-refusal" tabindex="-1">이메일 주소 무단수집을 거부합니다. 성산회 홈페이지에 게시된 개인정보는 본래 목적 외 수집 및 이용을 금지합니다.</p>
        <p class="ss-footer-copy">Copyright &copy; <?php echo date('Y'); ?> 성산회. All rights reserved.</p>
    </div>
</footer>
<button type="button" class="ss-top-button" id="ss-top-button" hidden>
    <span aria-hidden="true">↑</span> 맨 위로
</button>
<script>
/* 맨 위로 버튼 — 한 화면 이상 내려가면 나타난다. 스크롤 동작은 CSS scroll-behavior가
   처리하므로 동작 줄이기 설정이면 자동으로 즉시 이동한다. */
(function(){
    var topButton = document.getElementById('ss-top-button');
    if (!topButton) {
        return;
    }
    var ticking = false;
    function syncTopButton() {
        topButton.hidden = window.scrollY < 600;
        ticking = false;
    }
    window.addEventListener('scroll', function(){
        if (!ticking) {
            ticking = true;
            window.requestAnimationFrame(syncTopButton);
        }
    }, { passive: true });
    topButton.addEventListener('click', function(){
        window.scrollTo(0, 0);
        var container = document.getElementById('container');
        if (container) {
            container.focus({ preventScroll: true });
        }
    });
    syncTopButton();
})();
</script>
<?php
// 코어 tail.sub.php를 직접 include한다. (head.sub.php와 동일한 재진입 버그 방지 +
// html_end()가 실행되어 jQuery/공통 스크립트가 정상 출력된다.)
include_once G5_PATH.'/tail.sub.php';
