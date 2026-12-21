<?php
include_once '../common.php';

if (defined('G5_ADMIN_PATH') && is_file(G5_ADMIN_PATH.'/admin.lib.php')) {
    include_once G5_ADMIN_PATH.'/admin.lib.php';
}

if ($is_admin !== 'super') {
    alert('최고관리자만 검토 대기 글을 관리할 수 있습니다.', G5_URL);
}

$review_url = G5_URL.'/sungsan/review-queue.php';
// Managed queues: bo_table=news, bo_table=free.
$review_boards = array(
    'news' => '공지',
    'free' => '자유게시판',
);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!function_exists('check_admin_token')) {
        alert('관리자 토큰을 확인할 수 없습니다.');
    }

    check_admin_token();

    $bo_table = isset($_POST['bo_table']) ? sungsan_clean_board_id($_POST['bo_table']) : '';
    $wr_id = isset($_POST['wr_id']) ? (int) $_POST['wr_id'] : 0;
    $action = isset($_POST['review_action']) ? trim((string) $_POST['review_action']) : '';

    if (!isset($review_boards[$bo_table]) || $wr_id <= 0 || !isset($g5['write_prefix'])) {
        alert('검토할 글을 확인할 수 없습니다.', $review_url);
    }

    $write_table = $g5['write_prefix'].$bo_table;

    if ($action === 'publish') {
        sql_query(" update {$write_table} set wr_7 = '', wr_8 = '' where wr_id = {$wr_id} limit 1 ");
    } elseif ($action === 'hide') {
        sql_query(" update {$write_table} set wr_7 = 'review_hidden', wr_8 = 'operator-hidden' where wr_id = {$wr_id} limit 1 ");
    } else {
        alert('지원하지 않는 검토 동작입니다.', $review_url);
    }

    goto_url($review_url.'?saved=1');
}

$review_rows = array();

foreach ($review_boards as $board_id => $board_label) {
    if (!isset($g5['write_prefix']) || !function_exists('sql_query') || !function_exists('sql_fetch_array')) {
        continue;
    }

    $write_table = $g5['write_prefix'].$board_id;
    $sql = " select wr_id, wr_subject, wr_name, wr_datetime, wr_7, wr_8
             from {$write_table}
             where wr_is_comment = 0
               and wr_7 in ('review_required', 'review_hidden')
             order by wr_datetime desc, wr_id desc ";
    $result = sql_query($sql, false);
    if (!$result) {
        continue;
    }

    while ($row = sql_fetch_array($result)) {
        $row['bo_table'] = $board_id;
        $row['board_label'] = $board_label;
        $review_rows[] = $row;
    }
}

$saved = isset($_GET['saved']) && $_GET['saved'] === '1';
$token = function_exists('get_admin_token') ? get_admin_token() : '';

$sungsan_page = 'mypage';
$g5['title'] = '검토 대기 글';
include_once G5_THEME_PATH.'/head.php';
?>
<section class="ss-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">운영 관리</p>
        <h1>검토 대기 글</h1>
        <p>개인정보나 회원 명부 가능성이 있는 이전 자료는 운영자가 글별로 확인한 뒤 공개 전환하거나 비공개 확정합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-ops-shell">
        <?php if ($saved) { ?>
            <div class="ss-panel ss-save-notice" role="status">검토 상태를 저장했습니다.</div>
        <?php } ?>

        <div class="ss-panel ss-review-queue">
            <div class="ss-section-header">
                <h2>검토 목록</h2>
                <a class="ss-button secondary" href="<?php echo sungsan_esc_href(G5_URL.'/sungsan/ops.php'); ?>">운영 관리로 돌아가기</a>
            </div>

            <?php if (count($review_rows) > 0) { ?>
                <div class="ss-review-table" role="table" aria-label="검토 대기 글">
                    <div class="ss-review-row ss-review-head" role="row">
                        <span role="columnheader">게시판</span>
                        <span role="columnheader">제목</span>
                        <span role="columnheader">작성자</span>
                        <span role="columnheader">상태</span>
                        <span role="columnheader">관리</span>
                    </div>
                    <?php foreach ($review_rows as $row) { ?>
                        <?php
                        $view_url = G5_BBS_URL.'/board.php?bo_table='.urlencode($row['bo_table']).'&wr_id='.(int) $row['wr_id'];
                        $edit_url = G5_BBS_URL.'/write.php?w=u&bo_table='.urlencode($row['bo_table']).'&wr_id='.(int) $row['wr_id'];
                        ?>
                        <div class="ss-review-row" role="row">
                            <span role="cell"><?php echo get_text($row['board_label']); ?></span>
                            <span role="cell">
                                <strong><?php echo get_text(sungsan_decode_display_entities($row['wr_subject'])); ?></strong>
                                <small><?php echo get_text($row['wr_datetime']); ?> · <?php echo get_text($row['wr_8']); ?></small>
                            </span>
                            <span role="cell"><?php echo get_text($row['wr_name']); ?></span>
                            <span role="cell"><span class="ss-badge accent"><?php echo get_text($row['wr_7']); ?></span></span>
                            <span role="cell" class="ss-review-actions">
                                <a class="ss-button secondary" href="<?php echo sungsan_esc_href($view_url); ?>">보기</a>
                                <a class="ss-button secondary" href="<?php echo sungsan_esc_href($edit_url); ?>">수정</a>
                                <form method="post" action="<?php echo sungsan_esc_href($review_url); ?>">
                                    <input type="hidden" name="token" value="<?php echo get_text($token); ?>">
                                    <input type="hidden" name="bo_table" value="<?php echo get_text($row['bo_table']); ?>">
                                    <input type="hidden" name="wr_id" value="<?php echo (int) $row['wr_id']; ?>">
                                    <button class="ss-button" type="submit" name="review_action" value="publish">공개 전환</button>
                                    <button class="ss-button secondary" type="submit" name="review_action" value="hide">비공개 확정</button>
                                </form>
                            </span>
                        </div>
                    <?php } ?>
                </div>
            <?php } else { ?>
                <div class="ss-empty-state">
                    <strong>검토 대기 글이 없습니다.</strong>
                    <p>현재 공개 보류 상태의 글이 없습니다.</p>
                </div>
            <?php } ?>
        </div>
    </div>
</section>
<?php
include_once G5_THEME_PATH.'/tail.php';
