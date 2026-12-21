<?php
include_once '../common.php';

if ($is_admin !== 'super') {
    alert('최고관리자만 운영 관리에 접근할 수 있습니다.', G5_URL);
}

$sungsan_page = 'mypage';
$g5['title'] = '운영 관리';

$ops_cards = array(
    array(
        'title' => '회원 관리',
        'description' => '회원을 검색하고 권한(일반·임원·운영자)을 바꾸거나 차단·차단 해제합니다.',
        'href' => G5_URL.'/sungsan/member-admin.php',
    ),
    array(
        'title' => '검토 대기 글',
        'description' => '이전 자료 중 개인정보나 회원 명부 가능성이 있어 공개 보류된 글을 확인하고 공개 또는 비공개 확정합니다.',
        'href' => G5_URL.'/sungsan/review-queue.php',
    ),
    array(
        'title' => '사이트 정보',
        'description' => '푸터 연락처와 로고, 조직도, 성산회가 악보 이미지를 파일 편집 없이 반영합니다.',
        'href' => G5_URL.'/sungsan/site-settings.php',
    ),
    array(
        'title' => '소속 목록 관리',
        'description' => '공지 글쓰기에서 사용하는 부서와 동아리 소속 목록을 관리합니다.',
        'href' => G5_URL.'/sungsan/group-settings.php',
    ),
    array(
        'title' => 'QA 체크리스트',
        'description' => '운영 전환 전 확인해야 할 서버, 권한, 화면, 보안 점검 항목을 확인합니다.',
        'href' => G5_URL.'/docs/operations/staging-validation-checklist.md',
    ),
);

include_once G5_THEME_PATH.'/head.php';
?>
<section class="ss-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">운영 관리</p>
        <h1>운영 관리 허브</h1>
        <p>공개 전 검토, 사이트 실데이터, 운영 설정을 한곳에서 처리합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-ops-shell">
        <div class="ss-ops-grid">
            <?php foreach ($ops_cards as $card) { ?>
                <a class="ss-panel ss-ops-card" href="<?php echo sungsan_esc_href($card['href']); ?>">
                    <strong><?php echo get_text($card['title']); ?></strong>
                    <span><?php echo get_text($card['description']); ?></span>
                </a>
            <?php } ?>
        </div>
    </div>
</section>
<?php
include_once G5_THEME_PATH.'/tail.php';
