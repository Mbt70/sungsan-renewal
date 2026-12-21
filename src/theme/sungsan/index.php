<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

if (!defined('_INDEX_')) {
    define('_INDEX_', true);
}
include_once G5_THEME_PATH.'/head.php';

$ss_home_news_url = G5_BBS_URL.'/board.php?bo_table=news';
$ss_home_free_url = G5_BBS_URL.'/board.php?bo_table=free';
$sungsan_home_is_member = !empty($is_member);

// 공지 블록: 고정(주요) 공지를 위에, 나머지는 최신 글로 채운다(합쳐서 최대 3개). 썸네일이 있는 글은 작게 함께 보인다.
$notice_posts = sungsan_latest_board_posts('news', array('includeNotice' => true, 'limit' => 3, 'thumbnail' => true, 'thumbWidth' => 120, 'thumbHeight' => 120));
// 자유게시판 블록: 최근 글을 공지 블록과 같은 개수로 맞춘다.
$free_posts = sungsan_latest_board_posts('free', array('limit' => 3, 'thumbnail' => true, 'thumbWidth' => 120, 'thumbHeight' => 120));
// 갤러리: 공개 범위(권한)와 무관하게 사진·영상이 들어간 공지 글의 썸네일을 모은다.
// 썸네일(400×400)은 누구나 볼 수 있고, 원본 글을 자세히 보려면 로그인이 필요하다.
$photo_posts = sungsan_latest_board_posts('news', array('mediaOnly' => true, 'thumbnail' => true, 'thumbWidth' => 400, 'thumbHeight' => 400, 'limit' => 8));
// 영상만 있어 코어가 썸네일을 못 만든 글은 갤러리에서 제외한다(빈 '갤러리' 글자 타일 방지, 검수).
$photo_posts = array_values(array_filter($photo_posts, function ($sungsan_gallery_post) {
    return isset($sungsan_gallery_post['thumb_src']) && $sungsan_gallery_post['thumb_src'] !== '';
}));
?>
<section class="ss-hero ss-home-hero" aria-labelledby="ss-hero-title">
    <div class="ss-container">
        <div class="ss-home-copy">
            <p class="ss-eyebrow">성산회 한 줄 소개</p>
            <h1 id="ss-hero-title">사람을 잇고<br>가치를 나누는 성산회</h1>
            <p class="ss-home-line">1961년부터 올바른 가치와 나눔의 정신으로 함께 성장해 온 회원 공동체입니다.</p>
            <span class="ss-home-watermark" aria-hidden="true">成</span>
        </div>
    </div>
</section>

<section class="ss-section ss-home-boards" aria-label="공지와 자유게시판">
    <div class="ss-container ss-home-boards-grid">
        <section class="ss-home-board-col" aria-labelledby="ss-home-notice-title">
            <div class="ss-section-header">
                <h2 class="ss-section-title" id="ss-home-notice-title">공지</h2>
                <a href="<?php echo get_text($ss_home_news_url); ?>">전체 보기</a>
            </div>
            <div class="ss-post-list">
                <?php sungsan_render_home_board_posts($notice_posts, 'news'); ?>
            </div>
        </section>
        <section class="ss-home-board-col" aria-labelledby="ss-home-free-title">
            <div class="ss-section-header">
                <h2 class="ss-section-title" id="ss-home-free-title">자유게시판</h2>
                <a href="<?php echo get_text($ss_home_free_url); ?>">전체 보기</a>
            </div>
            <div class="ss-post-list">
                <?php sungsan_render_home_board_posts($free_posts, 'free'); ?>
            </div>
        </section>
    </div>
</section>

<section class="ss-section ss-section-muted" aria-labelledby="ss-gallery-title">
    <div class="ss-container">
        <div class="ss-section-header">
            <h2 class="ss-section-title" id="ss-gallery-title">갤러리</h2>
        </div>
        <div class="ss-media-grid">
            <?php for ($i = 0; $i < count($photo_posts); $i++) { ?>
                <?php
                $sungsan_home_media_post = $photo_posts[$i];
                $sungsan_home_media_raw_href = isset($sungsan_home_media_post['href']) ? $sungsan_home_media_post['href'] : '#';
                // 갤러리는 사진(썸네일)만 보여준다. 누르면 비회원은 로그인으로, 회원/전체공개 글은
                // 원본 글로 바로 이동한다(검수 2 갤러리). 별도 라이트박스 없이 직접 이동한다.
                $sungsan_home_media_can_read = function_exists('sungsan_can_read_news_post') ? sungsan_can_read_news_post($sungsan_home_media_post) : $sungsan_home_is_member;
                $sungsan_home_media_requires_login = !$sungsan_home_is_member && !$sungsan_home_media_can_read;
                $sungsan_home_media_href = $sungsan_home_media_requires_login ? sungsan_login_url($sungsan_home_media_raw_href) : $sungsan_home_media_raw_href;
                $sungsan_home_media_thumb = isset($sungsan_home_media_post['thumb_src']) ? $sungsan_home_media_post['thumb_src'] : '';
                $sungsan_home_media_subject = isset($sungsan_home_media_post['subject']) ? $sungsan_home_media_post['subject'] : '';
                $sungsan_home_media_label = $sungsan_home_media_requires_login ? $sungsan_home_media_subject.' (로그인 후 원본 글 보기)' : $sungsan_home_media_subject;
                ?>
                <a class="ss-media-tile" href="<?php echo sungsan_esc_href($sungsan_home_media_href); ?>" aria-label="<?php echo get_text($sungsan_home_media_label); ?>">
                    <img class="ss-media-thumb" src="<?php echo get_text($sungsan_home_media_thumb); ?>" alt="" loading="lazy">
                </a>
            <?php } ?>
            <?php if (count($photo_posts) === 0) { ?>
                <div class="ss-panel ss-empty-state ss-gallery-empty">
                    <span class="ss-gallery-empty-mark" aria-hidden="true"></span>
                    <strong>갤러리에 모인 사진이 아직 없습니다</strong>
                    <p>사진이나 영상이 들어간 공지 글을 올리면 공개 범위와 관계없이 이곳에 썸네일로 모입니다.</p>
                </div>
            <?php } ?>
        </div>
    </div>
</section>
<?php
include_once G5_THEME_PATH.'/tail.php';

function sungsan_render_home_board_posts($posts, $bo_table)
{
    global $is_member;

    $sungsan_home_is_member = !empty($is_member);
    $sungsan_home_is_free = ($bo_table === 'free');

    if (count($posts) === 0) { ?>
        <div class="ss-home-priority-empty"><?php echo $sungsan_home_is_free ? '최근 글이 없습니다.' : '등록된 공지가 없습니다.'; ?></div>
    <?php
        return;
    }

    for ($i = 0; $i < count($posts); $i++) {
        $sungsan_home_post = $posts[$i];
        $sungsan_home_post_raw_href = isset($sungsan_home_post['href']) ? $sungsan_home_post['href'] : '#';
        $sungsan_home_post_category = isset($sungsan_home_post['ca_name']) ? $sungsan_home_post['ca_name'] : '';
        $sungsan_home_post_subject = sungsan_strip_duplicate_subject_category(isset($sungsan_home_post['subject']) ? $sungsan_home_post['subject'] : '', $sungsan_home_post_category);
        $sungsan_home_post_date = isset($sungsan_home_post['date']) ? $sungsan_home_post['date'] : '';
        $sungsan_home_post_datetime = isset($sungsan_home_post['datetime']) ? $sungsan_home_post['datetime'] : $sungsan_home_post_date;
        $sungsan_home_post_datetime_attr = preg_match('/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}:\d{2})?$/', $sungsan_home_post_datetime) ? str_replace(' ', 'T', $sungsan_home_post_datetime) : '';
        $sungsan_home_post_is_recent = function_exists('sungsan_is_recent_datetime') ? sungsan_is_recent_datetime($sungsan_home_post_datetime) : false;
        $sungsan_home_post_is_notice = !empty($sungsan_home_post['is_notice']);

        if ($sungsan_home_is_free) {
            $sungsan_home_post_can_read = function_exists('sungsan_can_read_free_post') ? sungsan_can_read_free_post($sungsan_home_post) : $sungsan_home_is_member;
        } else {
            $sungsan_home_post_can_read = function_exists('sungsan_can_read_news_post') ? sungsan_can_read_news_post($sungsan_home_post) : true;
        }

        $sungsan_home_requires_login = !$sungsan_home_is_member && !$sungsan_home_post_can_read;
        $sungsan_home_post_href = $sungsan_home_requires_login ? sungsan_login_url($sungsan_home_post_raw_href) : $sungsan_home_post_raw_href;
        $sungsan_home_show_category = !$sungsan_home_is_free && $sungsan_home_post_category !== '' && (!$sungsan_home_post_is_notice || $sungsan_home_post_category !== '공지');
        // 자유게시판은 비회원에게 제목만 노출(문서 1-1). 공지는 머리말·날짜를 보인다.
        $sungsan_home_show_meta = !($sungsan_home_is_free && !$sungsan_home_is_member);
        // 이미지가 있는 글은 작은 썸네일을 함께 보인다. 회원/임원 전용 글 사진이 비회원에게 새지 않도록 열람 권한이 있을 때만(검수).
        $sungsan_home_post_thumb = isset($sungsan_home_post['thumb_src']) ? $sungsan_home_post['thumb_src'] : '';
        $sungsan_home_show_thumb = ($sungsan_home_post_thumb !== '' && $sungsan_home_post_can_read);
        ?>
        <a class="ss-post-row<?php echo $sungsan_home_show_thumb ? ' has-thumb' : ''; ?><?php echo !$sungsan_home_post_can_read ? ' restricted' : ''; ?>" href="<?php echo sungsan_esc_href($sungsan_home_post_href); ?>">
            <?php if ($sungsan_home_show_thumb) { ?><span class="ss-post-thumb"><img src="<?php echo sungsan_esc_href($sungsan_home_post_thumb); ?>" alt="" loading="lazy"></span><?php } ?>
            <p class="ss-post-title">
                <?php if ($sungsan_home_post_is_notice) { ?><span class="ss-pin-label">중요</span><?php } ?>
                <?php if ($sungsan_home_post_is_recent) { ?><span class="ss-new-label">새 글</span><?php } ?>
                <?php echo get_text($sungsan_home_post_subject); ?>
            </p>
            <?php if ($sungsan_home_show_meta) { ?>
                <div class="ss-meta">
                    <?php if ($sungsan_home_show_category) { ?><span class="ss-badge"><?php echo get_text($sungsan_home_post_category); ?></span><?php } ?>
                    <?php if ($sungsan_home_post_datetime_attr !== '') { ?>
                        <time datetime="<?php echo get_text($sungsan_home_post_datetime_attr); ?>"><?php echo get_text($sungsan_home_post_date); ?></time>
                    <?php } else { ?>
                        <span><?php echo get_text($sungsan_home_post_date); ?></span>
                    <?php } ?>
                </div>
            <?php } ?>
        </a>
        <?php
    }
}
