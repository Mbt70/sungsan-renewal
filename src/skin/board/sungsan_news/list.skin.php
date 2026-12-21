<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

global $is_admin, $is_member;

$sungsan_news_board_id = isset($bo_table) ? $bo_table : 'news';
$sungsan_news_is_admin = !empty($is_admin);
$sungsan_news_is_member = !empty($is_member);
$sungsan_news_board_subject_raw = isset($board['bo_subject']) ? $board['bo_subject'] : '공지';
$sungsan_news_board_subject = $sungsan_news_board_subject_raw === '소식' ? '공지' : $sungsan_news_board_subject_raw;
$sungsan_news_write_href = isset($write_href) ? $write_href : '';
$sungsan_news_write_pages = isset($write_pages) ? $write_pages : '';
$sungsan_news_page = isset($page) ? max(1, (int) $page) : 1;
$sungsan_news_page_rows = isset($board['bo_page_rows']) ? max(1, (int) $board['bo_page_rows']) : 15;
$sungsan_news_fallback_rows = (isset($list) && is_array($list)) ? $list : array();
$current_category = isset($sca) ? $sca : '';
$sungsan_news_search_action = G5_BBS_URL.'/board.php';
$sungsan_news_search_term = isset($stx) ? stripslashes($stx) : '';
$sungsan_news_search_fields = isset($sfl) ? $sfl : 'wr_subject||wr_content';
$sungsan_news_search_operator = isset($sop) ? $sop : 'and';
$visible_count = 0;
$sungsan_news_board_param = urlencode($sungsan_news_board_id);
$sungsan_news_search_query = '';
if ($sungsan_news_search_term !== '') {
    $sungsan_news_search_query = '&sfl=wr_subject%7C%7Cwr_content&sop=and&stx='.urlencode($sungsan_news_search_term);
}
$sungsan_news_list_url = G5_BBS_URL.'/board.php?bo_table='.$sungsan_news_board_param.$sungsan_news_search_query;
$sungsan_news_clear_search_url = G5_BBS_URL.'/board.php?bo_table='.$sungsan_news_board_param;
if ($current_category !== '') {
    $sungsan_news_clear_search_url .= '&sca='.urlencode($current_category);
}
$sungsan_news_category_options = sungsan_get_news_categories(isset($board) ? $board : array());
$sungsan_news_latest_rows = sungsan_board_list_rows_by_datetime($sungsan_news_board_id, array(
    'page' => $sungsan_news_page,
    'rows' => $sungsan_news_page_rows,
    'category' => $current_category,
    'searchTerm' => $sungsan_news_search_term,
    'searchFields' => $sungsan_news_search_fields,
    'searchOperator' => $sungsan_news_search_operator,
));
$sungsan_news_rows = is_array($sungsan_news_latest_rows) ? $sungsan_news_latest_rows : $sungsan_news_fallback_rows;
// 글 번호는 '가장 오래된 글=1'(글이 쌓일수록 커짐). 그러려면 같은 조건의 전체 글 수가 필요하다.
// 전체 수를 못 구하면(쿼리 실패) 현재 페이지 기준으로 어림잡아 번호가 끊기지 않게만 한다.
$sungsan_news_total = function_exists('sungsan_board_list_total_by_datetime') ? sungsan_board_list_total_by_datetime($sungsan_news_board_id, array(
    'category' => $current_category,
    'searchTerm' => $sungsan_news_search_term,
    'searchFields' => $sungsan_news_search_fields,
    'searchOperator' => $sungsan_news_search_operator,
)) : null;
if (!is_int($sungsan_news_total)) {
    $sungsan_news_total = ($sungsan_news_page - 1) * $sungsan_news_page_rows + count($sungsan_news_rows);
}
?>
<section class="ss-page-header">
    <div class="ss-container">
        <h1><?php echo get_text($sungsan_news_board_subject); ?></h1>
        <p>성산회의 공지와 행사·자료 소식을 전합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container">
        <div class="ss-board-controls">
            <nav class="ss-filter-bar" aria-label="공지 종류">
            <a class="ss-chip<?php echo sungsan_active_class($current_category, ''); ?>"<?php echo sungsan_aria_current($current_category, ''); ?> href="<?php echo sungsan_esc_href($sungsan_news_list_url); ?>">전체</a>
            <?php foreach ($sungsan_news_category_options as $category) { ?>
                <?php $sungsan_category_href = G5_BBS_URL.'/board.php?bo_table='.$sungsan_news_board_param.'&sca='.urlencode($category).$sungsan_news_search_query; ?>
                <a class="ss-chip<?php echo sungsan_active_class($current_category, $category); ?>"<?php echo sungsan_aria_current($current_category, $category); ?> href="<?php echo sungsan_esc_href($sungsan_category_href); ?>"><?php echo get_text($category); ?></a>
            <?php } ?>
            </nav>

        <form class="ss-search-form ss-board-search" method="get" action="<?php echo get_text($sungsan_news_search_action); ?>">
            <input type="hidden" name="bo_table" value="<?php echo get_text($sungsan_news_board_id); ?>">
            <input type="hidden" name="sca" value="<?php echo get_text($current_category); ?>">
            <input type="hidden" name="sop" value="and">
            <input type="hidden" name="sfl" value="wr_subject||wr_content">
            <label class="sound_only" for="board_stx">제목과 내용 검색어</label>
            <div class="ss-search-row">
                <input id="board_stx" name="stx" type="search" value="<?php echo get_text($sungsan_news_search_term); ?>" enterkeyhint="search">
                <button type="submit">검색</button>
            </div>
            <?php if ($sungsan_news_search_term !== '') { ?>
                <a class="ss-search-reset" href="<?php echo sungsan_esc_href($sungsan_news_clear_search_url); ?>">검색어 지우기</a>
            <?php } ?>
        </form>

        <?php if ($sungsan_news_write_href !== '') { ?>
            <div class="ss-board-controls-actions">
                <a class="ss-button" href="<?php echo sungsan_esc_href($sungsan_news_write_href); ?>">글쓰기</a>
            </div>
        <?php } ?>
        </div>

        <p class="ss-list-total"><?php echo ($sungsan_news_search_term !== '' || $current_category !== '') ? '결과' : '전체'; ?> <strong><?php echo number_format($sungsan_news_total); ?></strong>개</p>

        <div class="ss-post-list">
        <?php for ($i = 0; $i < count($sungsan_news_rows); $i++) { ?>
            <?php
            $sungsan_news_row = $sungsan_news_rows[$i];

            if (sungsan_is_review_restricted($sungsan_news_row) && !$sungsan_news_is_admin) {
                continue;
            }

            $visible_count++;
            // 번호는 '쌓여온 글의 인덱스'. 최신순 목록을 뒤집어 가장 오래된 글이 1이 되게 한다.
            $sungsan_news_number = max(1, $sungsan_news_total - (($sungsan_news_page - 1) * $sungsan_news_page_rows + $i));
            $can_read_post = sungsan_can_read_news_post($sungsan_news_row);
            $sungsan_news_post_raw_href = isset($sungsan_news_row['href']) ? $sungsan_news_row['href'] : '#';
            $sungsan_news_post_href = (!$sungsan_news_is_member && !$can_read_post) ? sungsan_login_url($sungsan_news_post_raw_href) : $sungsan_news_post_raw_href;
            $sungsan_news_post_category = isset($sungsan_news_row['ca_name']) ? $sungsan_news_row['ca_name'] : '';
            $sungsan_news_post_subject = sungsan_strip_duplicate_subject_category(isset($sungsan_news_row['subject']) ? $sungsan_news_row['subject'] : '', $sungsan_news_post_category);
            $sungsan_news_post_datetime = isset($sungsan_news_row['datetime']) ? $sungsan_news_row['datetime'] : (isset($sungsan_news_row['datetime2']) ? $sungsan_news_row['datetime2'] : '');
            $sungsan_news_post_date = preg_match('/^\d{4}-\d{2}-\d{2}/', $sungsan_news_post_datetime) ? substr($sungsan_news_post_datetime, 0, 10) : (isset($sungsan_news_row['datetime2']) ? $sungsan_news_row['datetime2'] : '');
            $sungsan_news_post_datetime_attr = preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/', $sungsan_news_post_datetime) ? str_replace(' ', 'T', $sungsan_news_post_datetime) : '';
            $sungsan_news_post_is_recent = function_exists('sungsan_is_recent_datetime') ? sungsan_is_recent_datetime($sungsan_news_post_datetime) : false;
            $sungsan_news_post_hits = isset($sungsan_news_row['wr_hit']) ? (int) $sungsan_news_row['wr_hit'] : 0;
            $sungsan_news_post_comments = isset($sungsan_news_row['wr_comment']) ? (int) $sungsan_news_row['wr_comment'] : 0;
            $sungsan_news_is_notice = !empty($sungsan_news_row['is_notice']);
            $group_label = sungsan_get_organization_group_label(isset($sungsan_news_row['wr_1']) ? $sungsan_news_row['wr_1'] : '');
            $sungsan_news_show_category = $sungsan_news_post_category !== '' && (!$sungsan_news_is_notice || $sungsan_news_post_category !== '공지');
            $sungsan_news_show_group = $group_label !== '' && $group_label !== $sungsan_news_post_category;
            $visibility = isset($sungsan_news_row['wr_2']) ? $sungsan_news_row['wr_2'] : 'member';
            $sungsan_news_post_id = isset($sungsan_news_row['wr_id']) ? (int) $sungsan_news_row['wr_id'] : 0;
            // 목록 썸네일은 글의 첫 이미지에서 생성되므로 회원/임원 전용 글의 사진이 비회원에게 새지
            // 않도록 열람 권한이 있는 글에만 노출한다(검수: 개인정보 보호). 공개 글은 비회원도 본다.
            $sungsan_news_thumb = function_exists('sungsan_list_thumbnail_src') ? sungsan_list_thumbnail_src($sungsan_news_board_id, $sungsan_news_post_id) : '';
            $sungsan_news_show_thumb = ($sungsan_news_thumb !== '' && $can_read_post);
            ?>
            <a class="ss-post-row<?php echo $sungsan_news_show_thumb ? ' has-thumb' : ''; ?><?php echo $can_read_post ? '' : ' restricted'; ?>" href="<?php echo sungsan_esc_href($sungsan_news_post_href); ?>">
                <?php if ($sungsan_news_show_thumb) { ?><span class="ss-post-thumb"><img src="<?php echo sungsan_esc_href($sungsan_news_thumb); ?>" alt="" loading="lazy"></span><?php } ?>
                <?php if ($sungsan_news_is_notice || $sungsan_news_show_category || $sungsan_news_show_group) { ?>
                    <div class="ss-post-eyebrow">
                        <?php if ($sungsan_news_is_notice) { ?><span class="ss-badge strong">고정</span><?php } ?>
                        <?php if ($sungsan_news_show_category) { ?><span class="ss-badge"><?php echo get_text($sungsan_news_post_category); ?></span><?php } ?>
                        <?php if ($sungsan_news_show_group) { ?><span class="ss-badge accent"><?php echo get_text($group_label); ?></span><?php } ?>
                    </div>
                <?php } ?>
                <p class="ss-post-title">
                    <span class="ss-post-number"><?php echo $sungsan_news_number; ?></span>
                    <?php if ($sungsan_news_post_is_recent) { ?><span class="ss-new-label">새 글</span><?php } ?>
                    <?php echo get_text($sungsan_news_post_subject); ?>
                </p>
                <div class="ss-meta ss-meta-quiet">
                    <?php if (!$can_read_post) { ?><span class="ss-access-label">권한 확인 필요</span><?php } ?>
                    <?php if ($sungsan_news_post_datetime_attr !== '') { ?>
                        <time datetime="<?php echo get_text($sungsan_news_post_datetime_attr); ?>"><?php echo get_text($sungsan_news_post_date); ?></time>
                    <?php } else { ?>
                        <span><?php echo get_text($sungsan_news_post_date); ?></span>
                    <?php } ?>
                    <span>조회 <?php echo number_format($sungsan_news_post_hits); ?></span>
                    <?php if ($sungsan_news_post_comments > 0) { ?><span class="ss-comment-count">댓글 <?php echo number_format($sungsan_news_post_comments); ?></span><?php } ?>
                </div>
            </a>
        <?php } ?>
        <?php if ($visible_count === 0) { ?>
            <div class="ss-post-row"><p class="ss-post-title">조건에 맞는 글이 없습니다.</p></div>
        <?php } ?>
        </div>

        <?php if ($sungsan_news_write_pages !== '') { ?>
            <nav class="ss-pagination" aria-label="페이지 이동"><?php echo $sungsan_news_write_pages; ?></nav>
        <?php } ?>
    </div>
</section>
