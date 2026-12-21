<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

// 전체 최신글(bbs/new.php) 스킨. 코어 basic 스킨은 wr_2(공개범위)/wr_7(검토보류)/회원명부 패턴을
// 무시하고 제목·링크를 전부 노출해 권한 모델을 우회시킨다(검수). 이 스킨은 목록·검색 스킨과 동일한
// 게이트를 적용해 비회원에게 회원/임원 전용·검토 보류·명부성 글의 제목조차 노출하지 않는다.

global $is_admin;

$sungsan_new_rows = (isset($list) && is_array($list)) ? $list : array();
$sungsan_new_is_super = ($is_admin === 'super');
$sungsan_new_write_pages = isset($write_pages) ? $write_pages : '';
$sungsan_new_visible = 0;
?>
<section class="ss-page-header">
    <div class="ss-container">
        <h1>최신 글</h1>
        <p>성산회 공지와 자유게시판에 올라온 새 글을 한곳에서 모아 봅니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container">
        <div class="ss-post-list">
        <?php for ($i = 0; $i < count($sungsan_new_rows); $i++) { ?>
            <?php
            $sungsan_new_row = $sungsan_new_rows[$i];

            // 운영자가 아니면 list/search 스킨과 동일한 게이트를 적용한다.
            if (!$sungsan_new_is_super) {
                if (function_exists('sungsan_is_review_restricted') && sungsan_is_review_restricted($sungsan_new_row)) {
                    continue;
                }
                $sungsan_new_bo = isset($sungsan_new_row['bo_table']) ? $sungsan_new_row['bo_table'] : '';
                if (function_exists('sungsan_can_read_search_row')) {
                    if (!sungsan_can_read_search_row($sungsan_new_bo, $sungsan_new_row)) {
                        continue;
                    }
                }
            }

            $sungsan_new_visible++;
            $sungsan_new_href = isset($sungsan_new_row['href']) ? $sungsan_new_row['href'] : '#';
            $sungsan_new_subject = function_exists('sungsan_decode_display_entities')
                ? sungsan_decode_display_entities(isset($sungsan_new_row['wr_subject']) ? $sungsan_new_row['wr_subject'] : '')
                : (isset($sungsan_new_row['wr_subject']) ? $sungsan_new_row['wr_subject'] : '');
            $sungsan_new_board = isset($sungsan_new_row['bo_subject']) ? $sungsan_new_row['bo_subject'] : '';
            if ($sungsan_new_board === '소식') {
                $sungsan_new_board = '공지';
            }
            $sungsan_new_date = isset($sungsan_new_row['datetime2']) ? $sungsan_new_row['datetime2'] : '';
            $sungsan_new_date_attr = preg_match('/^\d{4}-\d{2}-\d{2}/', (string) $sungsan_new_date) ? substr($sungsan_new_date, 0, 10) : '';
            ?>
            <a class="ss-post-row" href="<?php echo sungsan_esc_href($sungsan_new_href); ?>">
                <?php if ($sungsan_new_board !== '') { ?>
                    <div class="ss-post-eyebrow"><span class="ss-badge"><?php echo get_text($sungsan_new_board); ?></span></div>
                <?php } ?>
                <p class="ss-post-title"><?php echo get_text($sungsan_new_subject); ?></p>
                <div class="ss-meta ss-meta-quiet">
                    <?php if ($sungsan_new_date_attr !== '') { ?>
                        <time datetime="<?php echo get_text($sungsan_new_date_attr); ?>"><?php echo get_text($sungsan_new_date); ?></time>
                    <?php } else { ?>
                        <span><?php echo get_text($sungsan_new_date); ?></span>
                    <?php } ?>
                </div>
            </a>
        <?php } ?>
        <?php if ($sungsan_new_visible === 0) { ?>
            <div class="ss-post-row"><p class="ss-post-title">표시할 새 글이 없습니다.</p></div>
        <?php } ?>
        </div>
        <?php if ($sungsan_new_write_pages !== '') { ?>
            <nav class="ss-pagination" aria-label="페이지 이동"><?php echo $sungsan_new_write_pages; ?></nav>
        <?php } ?>
    </div>
</section>
