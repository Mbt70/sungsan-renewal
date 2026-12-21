<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

global $is_member, $total_count;

$sungsan_free_board_id = isset($bo_table) ? $bo_table : 'free';
$sungsan_free_is_member = !empty($is_member);
$sungsan_free_board_subject = isset($board['bo_subject']) ? $board['bo_subject'] : '자유게시판';
$sungsan_free_write_href = isset($write_href) ? $write_href : '';
$sungsan_free_write_pages = isset($write_pages) ? $write_pages : '';
$sungsan_free_rows = (isset($list) && is_array($list)) ? $list : array();
$sungsan_free_page = isset($page) ? max(1, (int) $page) : 1;
$sungsan_free_page_rows = isset($board['bo_page_rows']) ? max(1, (int) $board['bo_page_rows']) : 10;
// 글 번호는 '가장 오래된 글=1'. 코어가 계산한 전체 글 수($total_count)로 뒤집는다.
// 전체 수가 없으면 현재 페이지 기준으로 어림잡아 번호가 끊기지 않게만 한다.
$sungsan_free_total = isset($total_count) ? (int) $total_count : ($sungsan_free_page - 1) * $sungsan_free_page_rows + count($sungsan_free_rows);
$sungsan_free_search_action = G5_BBS_URL.'/board.php';
$sungsan_free_search_term = isset($stx) ? stripslashes($stx) : '';
$sungsan_free_clear_search_url = G5_BBS_URL.'/board.php?bo_table='.urlencode($sungsan_free_board_id);
?>
<section class="ss-page-header">
    <div class="ss-container">
        <h1><?php echo get_text($sungsan_free_board_subject); ?></h1>
        <p>회원들이 자유롭게 소식과 이야기를 나누는 공간입니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container">
        <div class="ss-board-controls ss-board-controls-free">
        <form class="ss-search-form ss-board-search" method="get" action="<?php echo get_text($sungsan_free_search_action); ?>">
            <input type="hidden" name="bo_table" value="<?php echo get_text($sungsan_free_board_id); ?>">
            <input type="hidden" name="sop" value="and">
            <input type="hidden" name="sfl" value="wr_subject||wr_content">
            <label class="sound_only" for="free_board_stx">제목과 내용 검색어</label>
            <div class="ss-search-row">
                <input id="free_board_stx" name="stx" type="search" value="<?php echo get_text($sungsan_free_search_term); ?>" enterkeyhint="search">
                <button type="submit">검색</button>
            </div>
            <?php if ($sungsan_free_search_term !== '') { ?>
                <a class="ss-search-reset" href="<?php echo sungsan_esc_href($sungsan_free_clear_search_url); ?>">검색어 지우기</a>
            <?php } ?>
        </form>

        <?php if ($sungsan_free_write_href !== '') { ?>
            <div class="ss-board-controls-actions">
                <a class="ss-button" href="<?php echo sungsan_esc_href($sungsan_free_write_href); ?>">글쓰기</a>
            </div>
        <?php } ?>
        </div>

        <p class="ss-list-total"><?php echo ($sungsan_free_search_term !== '') ? '검색 결과' : '전체'; ?> <strong><?php echo number_format($sungsan_free_total); ?></strong>개</p>

        <div class="ss-post-list">
        <?php for ($i = 0; $i < count($sungsan_free_rows); $i++) { ?>
            <?php
            $sungsan_free_row = $sungsan_free_rows[$i];
            // 목록은 최신순이므로, 맨 위(최신)가 전체 수, 아래로 갈수록 작아져 가장 오래된 글이 1이 된다.
            $sungsan_free_number = max(1, $sungsan_free_total - (($sungsan_free_page - 1) * $sungsan_free_page_rows + $i));
            $sungsan_free_post_href = isset($sungsan_free_row['href']) ? $sungsan_free_row['href'] : '#';
            $sungsan_free_post_subject = function_exists('sungsan_decode_display_entities') ? sungsan_decode_display_entities(isset($sungsan_free_row['subject']) ? $sungsan_free_row['subject'] : '') : (isset($sungsan_free_row['subject']) ? $sungsan_free_row['subject'] : '');
            $sungsan_free_post_writer = isset($sungsan_free_row['wr_name']) ? $sungsan_free_row['wr_name'] : '';
            $sungsan_free_post_datetime = isset($sungsan_free_row['datetime']) ? $sungsan_free_row['datetime'] : (isset($sungsan_free_row['datetime2']) ? $sungsan_free_row['datetime2'] : '');
            $sungsan_free_post_date = preg_match('/^\d{4}-\d{2}-\d{2}/', $sungsan_free_post_datetime) ? substr($sungsan_free_post_datetime, 0, 10) : (isset($sungsan_free_row['datetime2']) ? $sungsan_free_row['datetime2'] : '');
            $sungsan_free_post_datetime_attr = preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/', $sungsan_free_post_datetime) ? str_replace(' ', 'T', $sungsan_free_post_datetime) : '';
            $sungsan_free_post_is_recent = function_exists('sungsan_is_recent_datetime') ? sungsan_is_recent_datetime($sungsan_free_post_datetime) : false;
            $sungsan_free_post_hits = isset($sungsan_free_row['wr_hit']) ? (int) $sungsan_free_row['wr_hit'] : 0;
            $sungsan_free_post_comments = isset($sungsan_free_row['wr_comment']) ? (int) $sungsan_free_row['wr_comment'] : 0;
            $sungsan_free_can_read = function_exists('sungsan_can_read_free_post') ? sungsan_can_read_free_post($sungsan_free_row) : $sungsan_free_is_member;
            $sungsan_post_href = (!$sungsan_free_is_member && !$sungsan_free_can_read) ? sungsan_login_url($sungsan_free_post_href) : $sungsan_free_post_href;
            $sungsan_free_post_id = isset($sungsan_free_row['wr_id']) ? (int) $sungsan_free_row['wr_id'] : 0;
            // 목록 썸네일은 글의 첫 이미지(본문/첨부)에서 만들어지므로 회원 전용 글의 사진이 비회원에게
            // 새지 않도록 '열람 권한이 있는 글'에만 노출한다(검수: 개인정보 보호). 공개 글은 비회원도 본다.
            $sungsan_free_thumb = function_exists('sungsan_list_thumbnail_src') ? sungsan_list_thumbnail_src($sungsan_free_board_id, $sungsan_free_post_id) : '';
            $sungsan_free_show_thumb = ($sungsan_free_thumb !== '' && $sungsan_free_can_read);
            ?>
            <a class="ss-post-row<?php echo $sungsan_free_show_thumb ? ' has-thumb' : ''; ?><?php echo $sungsan_free_can_read ? '' : ' restricted'; ?>" href="<?php echo sungsan_esc_href($sungsan_post_href); ?>">
                <?php if ($sungsan_free_show_thumb) { ?><span class="ss-post-thumb"><img src="<?php echo sungsan_esc_href($sungsan_free_thumb); ?>" alt="" loading="lazy"></span><?php } ?>
                <p class="ss-post-title">
                    <span class="ss-post-number"><?php echo $sungsan_free_number; ?></span>
                    <?php if ($sungsan_free_post_is_recent) { ?><span class="ss-new-label">새 글</span><?php } ?>
                    <?php echo function_exists('sungsan_highlight_search_subject') ? sungsan_highlight_search_subject($sungsan_free_post_subject) : get_text($sungsan_free_post_subject); ?>
                </p>
                <div class="ss-meta">
                    <?php if ($sungsan_free_is_member) { ?>
                        <span><?php echo get_text($sungsan_free_post_writer); ?></span>
                        <?php if ($sungsan_free_post_datetime_attr !== '') { ?>
                            <time datetime="<?php echo get_text($sungsan_free_post_datetime_attr); ?>"><?php echo get_text($sungsan_free_post_date); ?></time>
                        <?php } else { ?>
                            <span><?php echo get_text($sungsan_free_post_date); ?></span>
                        <?php } ?>
                        <span>조회 <?php echo number_format($sungsan_free_post_hits); ?></span>
                        <?php if ($sungsan_free_post_comments > 0) { ?><span class="ss-comment-count">댓글 <?php echo number_format($sungsan_free_post_comments); ?></span><?php } ?>
                    <?php } ?>
                </div>
            </a>
        <?php } ?>
        <?php if (count($sungsan_free_rows) === 0) { ?><div class="ss-post-row"><p class="ss-post-title">등록된 글이 없습니다.</p></div><?php } ?>
        </div>
        <?php if ($sungsan_free_write_pages !== '') { ?><nav class="ss-pagination" aria-label="페이지 이동"><?php echo $sungsan_free_write_pages; ?></nav><?php } ?>
    </div>
</section>
