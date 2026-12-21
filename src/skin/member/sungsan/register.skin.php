<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

add_stylesheet('<link rel="stylesheet" href="'.$member_skin_url.'/style.css">', 0);

$sungsan_register_home_url = G5_URL;
$sungsan_register_login_url = G5_BBS_URL.'/login.php';
$sungsan_register_password_lost_url = G5_BBS_URL.'/password_lost.php';
$sungsan_register_contact = function_exists('sungsan_get_footer_contact') ? sungsan_get_footer_contact() : array(
    'address' => '',
    'phone' => '사무국 연락처',
    'phone_href' => '',
    'email' => '',
);
$sungsan_register_phone = isset($sungsan_register_contact['phone']) ? $sungsan_register_contact['phone'] : '';
$sungsan_register_phone_href = isset($sungsan_register_contact['phone_href']) ? $sungsan_register_contact['phone_href'] : '';
$sungsan_register_email = isset($sungsan_register_contact['email']) ? $sungsan_register_contact['email'] : '';
?>

<div class="register ss-register-closed">
    <section class="ss-register-closed-card" aria-labelledby="ss-register-title">
        <p class="ss-register-eyebrow">회원 가입 안내</p>
        <h1 id="ss-register-title">가입은 사무국 등록으로 진행됩니다</h1>
        <p class="ss-register-lead">성산회 홈페이지는 운영자가 회원 정보를 확인한 뒤 계정을 등록하는 방식으로 운영합니다. 직접 회원가입은 열어두지 않습니다.</p>

        <ol class="ss-register-steps" aria-label="가입 절차">
            <li>
                <strong>1. 사무국에 가입 요청</strong>
                <span>성함과 연락처를 사무국에 전달해 주세요.</span>
            </li>
            <li>
                <strong>2. 운영자 계정 등록</strong>
                <span>운영자가 회원 계정을 만들고 초기 안내를 전달합니다.</span>
            </li>
            <li>
                <strong>3. 비밀번호 재설정</strong>
                <span>등록 후 본인이 비밀번호 찾기에서 비밀번호를 변경합니다.</span>
            </li>
        </ol>

        <div class="ss-register-contact" aria-label="가입 문의">
            <strong>가입 문의</strong>
            <?php if ($sungsan_register_phone !== '') { ?>
                <p>
                    전화:
                    <?php if ($sungsan_register_phone_href !== '') { ?>
                        <a href="<?php echo sungsan_esc_href($sungsan_register_phone_href); ?>"><?php echo get_text($sungsan_register_phone); ?></a>
                    <?php } else { ?>
                        <?php echo get_text($sungsan_register_phone); ?>
                    <?php } ?>
                </p>
            <?php } ?>
            <?php if ($sungsan_register_email !== '') { ?>
                <p>이메일: <a href="mailto:<?php echo get_text($sungsan_register_email); ?>"><?php echo get_text($sungsan_register_email); ?></a></p>
            <?php } else { ?>
                <p>사무국 연락처로 요청해 주세요.</p>
            <?php } ?>
        </div>

        <div class="btn_confirm ss-register-actions">
            <a class="ss-button" href="<?php echo sungsan_esc_href($sungsan_register_login_url); ?>">로그인</a>
            <a class="ss-button secondary" href="<?php echo sungsan_esc_href($sungsan_register_password_lost_url); ?>">아이디/비밀번호 찾기</a>
            <a class="btn_close" href="<?php echo sungsan_esc_href($sungsan_register_home_url); ?>">홈으로 돌아가기</a>
        </div>
    </section>
</div>
