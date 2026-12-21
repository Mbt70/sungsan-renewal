<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

global $is_member;

$sungsan_view_board_id = isset($bo_table) ? $bo_table : 'free';
$sungsan_view_is_member = !empty($is_member);
$sungsan_view_can_read = function_exists('sungsan_can_read_free_post') ? sungsan_can_read_free_post($view) : $sungsan_view_is_member;
$sungsan_view_subject = function_exists('sungsan_decode_display_entities') ? sungsan_decode_display_entities(isset($view['wr_subject']) ? $view['wr_subject'] : '') : (isset($view['wr_subject']) ? $view['wr_subject'] : '');
$sungsan_view_writer = isset($view['wr_name']) ? $view['wr_name'] : '';
$sungsan_view_date = isset($view['datetime']) ? $view['datetime'] : '';
$sungsan_view_date_attr = preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/', $sungsan_view_date) ? str_replace(' ', 'T', $sungsan_view_date) : '';
$sungsan_view_hits = isset($view['wr_hit']) ? (int) $view['wr_hit'] : 0;
$sungsan_view_content = isset($view['content']) ? sungsan_sanitize_rendered_html($view['content']) : '';
$sungsan_view_list_href = isset($list_href) ? $list_href : get_pretty_url($sungsan_view_board_id);
$sungsan_view_update_href = isset($update_href) ? $update_href : '';
$sungsan_view_delete_href = isset($delete_href) ? $delete_href : '';
$sungsan_view_files = function_exists('sungsan_view_attachments')
    ? sungsan_view_attachments($sungsan_view_board_id, isset($wr_id) ? $wr_id : 0, isset($view['file']) ? $view['file'] : array())
    : ((isset($view['file']) && is_array($view['file'])) ? $view['file'] : array());
$sungsan_view_file_count = isset($sungsan_view_files['count']) ? max(0, (int) $sungsan_view_files['count']) : 0;
$sungsan_free_request_uri = isset($_SERVER['REQUEST_URI']) ? $_SERVER['REQUEST_URI'] : '';
$sungsan_free_login_url = sungsan_login_url($sungsan_free_request_uri);
$sungsan_view_site_title = (isset($config['cf_title']) && $config['cf_title'] !== '') ? $config['cf_title'] : '성산회';
?>
<article class="ss-section">
    <div class="ss-container">
        <header class="ss-panel ss-post-header">
            <h1 class="ss-section-title"><?php echo get_text($sungsan_view_subject); ?></h1>
            <div class="ss-meta ss-meta-quiet">
                <span><?php echo get_text($sungsan_view_writer); ?></span>
                <?php if ($sungsan_view_date_attr !== '') { ?>
                    <time datetime="<?php echo get_text($sungsan_view_date_attr); ?>"><?php echo get_text($sungsan_view_date); ?></time>
                <?php } else { ?>
                    <span><?php echo get_text($sungsan_view_date); ?></span>
                <?php } ?>
                <span>조회 <?php echo number_format($sungsan_view_hits); ?></span>
            </div>
        </header>
        <div class="ss-panel ss-content-panel">
            <?php if ($sungsan_view_can_read) { ?>
                <div class="ss-content">
                    <?php echo get_view_thumbnail($sungsan_view_content); ?>
                </div>

                <?php if ($sungsan_view_file_count > 0) { ?>
                    <section class="ss-attachment-section">
                        <h2 class="ss-section-title">첨부 파일</h2>
                        <div class="ss-attachment-list">
                        <?php for ($i = 0; $i < $sungsan_view_file_count; $i++) { ?>
                            <?php
                            $sungsan_view_file = isset($sungsan_view_files[$i]) ? $sungsan_view_files[$i] : array();
                            $sungsan_view_file_href = isset($sungsan_view_file['href']) ? $sungsan_view_file['href'] : '#';
                            $sungsan_view_file_source = isset($sungsan_view_file['source']) ? $sungsan_view_file['source'] : '';
                            $sungsan_view_file_media = function_exists('sungsan_attachment_media_type') ? sungsan_attachment_media_type($sungsan_view_file_source) : 'file';
                            $sungsan_view_file_url = function_exists('sungsan_attachment_file_url') ? sungsan_attachment_file_url($sungsan_view_board_id, $sungsan_view_file) : '';
                            ?>
                            <?php if ($sungsan_view_file_source !== '' && $sungsan_view_file_media === 'image' && $sungsan_view_file_url !== '') { ?>
                                <figure class="ss-attachment-media">
                                    <img src="<?php echo sungsan_esc_href($sungsan_view_file_url); ?>" alt="<?php echo get_text($sungsan_view_file_source); ?>" loading="lazy">
                                    <figcaption><span><?php echo get_text($sungsan_view_file_source); ?></span><a href="<?php echo sungsan_esc_href($sungsan_view_file_href); ?>">내려받기</a></figcaption>
                                </figure>
                            <?php } elseif ($sungsan_view_file_source !== '' && $sungsan_view_file_media === 'video' && $sungsan_view_file_url !== '') { ?>
                                <figure class="ss-attachment-media">
                                    <video controls preload="metadata" src="<?php echo sungsan_esc_href($sungsan_view_file_url); ?>"></video>
                                    <figcaption><span><?php echo get_text($sungsan_view_file_source); ?></span><a href="<?php echo sungsan_esc_href($sungsan_view_file_href); ?>">내려받기</a></figcaption>
                                </figure>
                            <?php } elseif ($sungsan_view_file_source !== '') { ?>
                                <a class="ss-attachment-row" href="<?php echo sungsan_esc_href($sungsan_view_file_href); ?>">
                                    <span class="ss-file-icon" aria-hidden="true"></span>
                                    <span><?php echo get_text($sungsan_view_file_source); ?></span>
                                    <strong>내려받기</strong>
                                </a>
                            <?php } ?>
                        <?php } ?>
                        </div>
                    </section>
                <?php } ?>
            <?php } else { ?>
                <p class="ss-access-note">회원 전용 자유게시판 글입니다. 로그인하면 본문과 첨부를 볼 수 있습니다.</p>
                <a class="ss-button" href="<?php echo sungsan_esc_href($sungsan_free_login_url); ?>">로그인</a>
            <?php } ?>
        </div>
        <?php if ($sungsan_view_is_member) { include_once(G5_BBS_PATH.'/view_comment.php'); } ?>
        <?php
        $sungsan_view_adjacent = function_exists('sungsan_get_adjacent_posts') ? sungsan_get_adjacent_posts($sungsan_view_board_id, isset($view['wr_id']) ? $view['wr_id'] : 0) : array('prev' => null, 'next' => null);
        ?>
        <?php if ($sungsan_view_is_member && (!empty($sungsan_view_adjacent['prev']) || !empty($sungsan_view_adjacent['next']))) { ?>
            <nav class="ss-post-adjacent" aria-label="이전 글과 다음 글">
                <?php if (!empty($sungsan_view_adjacent['next'])) { ?>
                    <a class="ss-adjacent-link" href="<?php echo sungsan_esc_href($sungsan_view_adjacent['next']['href']); ?>">
                        <span>다음 글</span>
                        <strong><?php echo get_text($sungsan_view_adjacent['next']['subject']); ?></strong>
                    </a>
                <?php } ?>
                <?php if (!empty($sungsan_view_adjacent['prev'])) { ?>
                    <a class="ss-adjacent-link" href="<?php echo sungsan_esc_href($sungsan_view_adjacent['prev']['href']); ?>">
                        <span>이전 글</span>
                        <strong><?php echo get_text($sungsan_view_adjacent['prev']['subject']); ?></strong>
                    </a>
                <?php } ?>
            </nav>
        <?php } ?>
        <div class="ss-action-bar">
            <a class="ss-button secondary" href="<?php echo sungsan_esc_href($sungsan_view_list_href); ?>">목록</a>
            <?php if ($sungsan_view_update_href !== '') { ?><a class="ss-button secondary" href="<?php echo sungsan_esc_href($sungsan_view_update_href); ?>">수정</a><?php } ?>
            <?php if ($sungsan_view_delete_href !== '') { ?><a class="ss-button secondary" href="<?php echo sungsan_esc_href($sungsan_view_delete_href); ?>" onclick="del(this.href); return false;">삭제</a><?php } ?>
        </div>
    </div>
</article>
<script>
(function() {
    var subject = <?php echo sungsan_json_encode($sungsan_view_subject); ?>;
    var siteTitle = <?php echo sungsan_json_encode($sungsan_view_site_title); ?>;
    if (subject) {
        document.title = subject + ' > 자유게시판 | ' + siteTitle;
    }
})();
</script>
