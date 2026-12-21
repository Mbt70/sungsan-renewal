<?php
include_once '../common.php';

if (!$is_member) {
    $sungsan_mypage_login_url = sungsan_login_url(G5_URL.'/sungsan/mypage.php');
    goto_url($sungsan_mypage_login_url);
}

$sungsan_page = 'mypage';
$g5['title'] = '마이페이지';
include_once G5_THEME_PATH.'/head.php';

$member_level = isset($member['mb_level']) ? (int) $member['mb_level'] : 0;
$role_label = function_exists('sungsan_get_member_role_label') ? sungsan_get_member_role_label($member_level) : '회원';
$my_posts_url = G5_BBS_URL.'/new.php?mb_id='.urlencode($member['mb_id']);
$edit_url = G5_BBS_URL.'/member_confirm.php?url=register_form.php';
$logout_url = G5_BBS_URL.'/logout.php';
$leave_url = G5_BBS_URL.'/member_confirm.php?url=member_leave.php';
$ops_url = G5_URL.'/sungsan/ops.php';
$group_settings_url = G5_URL.'/sungsan/group-settings.php';
$sungsan_mypage_last_login = isset($member['mb_today_login']) ? $member['mb_today_login'] : '';
$sungsan_mypage_last_login_attr = ($sungsan_mypage_last_login !== '' && $sungsan_mypage_last_login !== '0000-00-00 00:00:00' && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $sungsan_mypage_last_login)) ? str_replace(' ', 'T', $sungsan_mypage_last_login) : '';
$recent_posts = function_exists('sungsan_member_recent_posts') ? sungsan_member_recent_posts($member['mb_id'], 5) : array();
?>
<section class="ss-page-header">
    <div class="ss-container">
        <h1>마이페이지</h1>
        <p>내 정보와 내가 쓴 글을 확인합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-member-shell">
        <article class="ss-panel ss-member-summary">
            <h2><?php echo get_text($member['mb_name']); ?>님</h2>
            <dl class="ss-definition-list">
                <div>
                    <dt>아이디</dt>
                    <dd><?php echo get_text($member['mb_id']); ?></dd>
                </div>
                <div>
                    <dt>권한</dt>
                    <dd><?php echo get_text($role_label); ?></dd>
                </div>
                <div>
                    <dt>최근 로그인</dt>
                    <dd>
                        <?php if ($sungsan_mypage_last_login_attr !== '') { ?>
                            <time datetime="<?php echo get_text($sungsan_mypage_last_login_attr); ?>"><?php echo get_text($sungsan_mypage_last_login); ?></time>
                        <?php } else { ?>
                            기록 없음
                        <?php } ?>
                    </dd>
                </div>
            </dl>
            <div class="ss-member-action-buttons">
                <a class="ss-button" href="<?php echo get_text($edit_url); ?>">내 정보·비밀번호 수정</a>
            </div>
        </article>

        <section class="ss-panel ss-member-posts">
            <div class="ss-section-header">
                <h2>내가 쓴 글</h2>
                <a href="<?php echo get_text($my_posts_url); ?>">전체 보기</a>
            </div>
            <div class="ss-post-list">
                <?php for ($i = 0; $i < count($recent_posts); $i++) { ?>
                    <?php
                    $sungsan_recent_post_datetime = isset($recent_posts[$i]['datetime']) ? $recent_posts[$i]['datetime'] : $recent_posts[$i]['date'];
                    $sungsan_recent_post_datetime_attr = preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/', $sungsan_recent_post_datetime) ? str_replace(' ', 'T', $sungsan_recent_post_datetime) : '';
                    ?>
                    <a class="ss-post-row" href="<?php echo get_text($recent_posts[$i]['href']); ?>">
                        <div class="ss-post-eyebrow">
                            <span class="ss-badge"><?php echo get_text($recent_posts[$i]['board_label']); ?></span>
                        </div>
                        <p class="ss-post-title"><?php echo get_text($recent_posts[$i]['subject']); ?></p>
                        <div class="ss-meta ss-meta-quiet">
                            <?php if ($sungsan_recent_post_datetime_attr !== '') { ?>
                                <time datetime="<?php echo get_text($sungsan_recent_post_datetime_attr); ?>"><?php echo get_text($recent_posts[$i]['date']); ?></time>
                            <?php } else { ?>
                                <span><?php echo get_text($recent_posts[$i]['date']); ?></span>
                            <?php } ?>
                        </div>
                    </a>
                <?php } ?>
                <?php if (count($recent_posts) === 0) { ?>
                    <div class="ss-post-row">
                        <p class="ss-post-title">아직 작성한 글이 없습니다.</p>
                    </div>
                <?php } ?>
            </div>
        </section>

        <nav class="ss-panel ss-member-account" aria-label="계정 관리">
            <h2>계정</h2>
            <div class="ss-member-action-buttons">
                <a class="ss-button secondary" href="<?php echo get_text($logout_url); ?>">로그아웃</a>
                <a class="ss-button ghost ss-member-leave" href="<?php echo get_text($leave_url); ?>">회원 탈퇴</a>
            </div>
            <p class="ss-action-help">회원 탈퇴는 본인 확인 후 진행됩니다.</p>
        </nav>

        <?php if (!empty($is_admin)) { ?>
            <nav class="ss-panel ss-member-ops" aria-label="운영자 메뉴">
                <h2>운영자 전용</h2>
                <div class="ss-member-action-buttons">
                    <a class="ss-button secondary" href="<?php echo get_text($ops_url); ?>">운영 관리</a>
                    <a class="ss-button secondary" href="<?php echo get_text($group_settings_url); ?>">소속 목록 관리</a>
                </div>
            </nav>
        <?php } ?>
    </div>
</section>
<?php
include_once G5_THEME_PATH.'/tail.php';
