<?php
if (!defined('_GNUBOARD_')) exit; // 개별 페이지 접근 불가

// add_stylesheet('css 구문', 출력순서); 숫자가 작을 수록 먼저 출력됨
add_stylesheet('<link rel="stylesheet" href="' . $member_skin_url . '/style.css">', 0);

$password_reset_mb_id = isset($mb_id) ? $mb_id : (isset($mb['mb_id']) ? $mb['mb_id'] : '');
?>

<!-- 비밀번호 재설정 시작 { -->
<div id="pw_reset" class="new_win">
    <div class="new_win_con">
        <h1 id="win_title">비밀번호 재설정</h1>
        <form name="fpasswordreset" action="<?php echo get_text($action_url); ?>" onsubmit="return fpasswordreset_submit(this);" method="post" autocomplete="off">
            <fieldset id="info_fs">
                <p id="password_reset_help">새로운 비밀번호를 입력해주세요.</p>
                <span class="sound_only">아이디</span>
                <br>
                <b>회원 아이디 : <?php echo get_text($password_reset_mb_id); ?></b>
                <label for="mb_pw">새 비밀번호 <span class="ss-required">필수</span></label>
                <input type="password" name="mb_password" id="mb_pw" required class="required frm_input full_input" size="30" autocomplete="new-password" aria-describedby="password_reset_help">
                <label for="mb_pw2">새 비밀번호 확인 <span class="ss-required">필수</span></label>
                <input type="password" name="mb_password_re" id="mb_pw2" required class="required frm_input full_input" size="30" autocomplete="new-password" aria-describedby="password_reset_help">
            </fieldset>
            <div class="win_btn">
                <button type="submit" class="btn_submit">확인</button>
            </div>
        </form>
    </div>
</div>

<script>
function fpasswordreset_submit(f) {
    if ($("#mb_pw").val() !== $("#mb_pw2").val()) {
        alert("새 비밀번호와 비밀번호 확인이 일치하지 않습니다.");
        $("#mb_pw2").focus();
        return false;
    }
    return true;
}
</script>
<!-- } 비밀번호 재설정 끝 -->
