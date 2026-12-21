<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

$sungsan_search_term = isset($text_stx) ? $text_stx : (isset($stx) ? $stx : '');
$sungsan_search_has_query = trim((string) $sungsan_search_term) !== '';
$sungsan_search_result_count = isset($total_count) ? (int) $total_count : 0;
$sungsan_search_board_count = isset($board_count) ? (int) $board_count : 0;
$sungsan_search_page = isset($page) ? (int) $page : 1;
$sungsan_search_total_page = isset($total_page) ? (int) $total_page : 1;

if (!function_exists('sungsan_search_clean_text')) {
    function sungsan_search_clean_text($content)
    {
        $text = (string) $content;

        for ($i = 0; $i < 3; $i++) {
            $decoded = html_entity_decode($text, ENT_QUOTES, 'UTF-8');
            if ($decoded === $text) {
                break;
            }
            $text = $decoded;
        }

        $text = preg_replace('/<span\s+class=["\']sv_wrap["\'][\s\S]*?<\/noscript>\s*<\/span>/i', ' ', $text);
        $text = preg_replace('/<noscript\b[\s\S]*?<\/noscript>/i', ' ', $text);
        $text = strip_tags($text);
        $text = preg_replace('/<[^>]*>/', ' ', $text);
        $text = preg_replace('/\s+/u', ' ', $text);
        return trim($text);
    }
}

if (!function_exists('sungsan_search_excerpt')) {
    function sungsan_search_excerpt($content)
    {
        $text = sungsan_search_clean_text($content);
        if ($text === '') {
            return '본문 미리보기가 없습니다.';
        }

        $text = sungsan_search_redact_private_text($text);

        return cut_str($text, 180, '...');
    }
}

if (!function_exists('sungsan_search_redact_private_text')) {
    function sungsan_search_redact_private_text($content)
    {
        $text = (string) $content;
        $text = preg_replace('/[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}/i', '[이메일 비공개]', $text);
        $text = preg_replace('/\b0\d{1,2}[\-\.\s]?\d{3,4}[\-\.\s]?\d{4}\b/u', '[연락처 비공개]', $text);

        return $text;
    }
}

if (!function_exists('sungsan_search_author_text')) {
    function sungsan_search_author_text($content)
    {
        $text = (string) $content;

        for ($i = 0; $i < 3; $i++) {
            $decoded = html_entity_decode($text, ENT_QUOTES, 'UTF-8');
            if ($decoded === $text) {
                break;
            }
            $text = $decoded;
        }

        $text = preg_replace('/<span\s+class=["\']sv["\'][\s\S]*?<\/span>/i', ' ', $text);
        $text = preg_replace('/<noscript\b[\s\S]*?<\/noscript>/i', ' ', $text);
        $text = strip_tags($text);
        $text = preg_replace('/쪽지보내기|메일보내기|자기소개|전체게시물/u', ' ', $text);
        $text = preg_replace('/\s+/u', ' ', $text);
        $text = trim($text);

        return $text === '' ? '작성자' : $text;
    }
}
?>
<section class="ss-page-header ss-search-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">통합검색</p>
        <h1>필요한 소식과 글을 한 번에 찾습니다</h1>
        <p>공지와 자유게시판 글을 함께 검색하고, 필요한 게시판 결과만 다시 골라볼 수 있습니다.</p>
    </div>
</section>

<section class="ss-section ss-search-page">
    <div class="ss-container">
        <form class="ss-panel ss-search-page-form" name="fsearch" onsubmit="return fsearch_submit(this);" method="get">
            <input type="hidden" name="srows" value="<?php echo get_text($srows); ?>">
            <fieldset>
                <legend>검색 조건</legend>
                <div class="ss-search-controls">
                    <div class="ss-field">
                        <label for="sfl">검색 범위</label>
                        <select name="sfl" id="sfl">
                            <option value="wr_subject||wr_content"<?php echo get_selected($sfl, 'wr_subject||wr_content'); ?>>제목+내용</option>
                            <option value="wr_subject"<?php echo get_selected($sfl, 'wr_subject'); ?>>제목</option>
                            <option value="wr_content"<?php echo get_selected($sfl, 'wr_content'); ?>>내용</option>
                            <option value="wr_name"<?php echo get_selected($sfl, 'wr_name'); ?>>작성자</option>
                        </select>
                    </div>
                    <div class="ss-field ss-search-keyword-field">
                        <label for="stx">검색어 <strong>필수</strong></label>
                        <div class="ss-search-row">
                            <?php echo sungsan_krds_icon('search', 'ss-search-icon'); ?>
                            <input type="search" name="stx" value="<?php echo get_text($sungsan_search_term); ?>" id="stx" required enterkeyhint="search">
                            <button type="submit">검색</button>
                        </div>
                    </div>
                    <div class="ss-field ss-search-group-field">
                        <span class="ss-field-label">게시판</span>
                        <?php echo $group_select; ?>
                        <script>
                        if (document.getElementById('gr_id')) {
                            document.getElementById('gr_id').value = "<?php echo get_text($gr_id); ?>";
                        }
                        </script>
                    </div>
                </div>
                <div class="ss-search-mode" role="radiogroup" aria-label="검색어 조합">
                    <label>
                        <input type="radio" value="and" <?php echo ($sop == 'and') ? 'checked' : ''; ?> name="sop">
                        <span>모든 단어 포함</span>
                    </label>
                    <label>
                        <input type="radio" value="or" <?php echo ($sop == 'or') ? 'checked' : ''; ?> name="sop">
                        <span>하나 이상 포함</span>
                    </label>
                </div>
            </fieldset>
        </form>

        <script>
        function fsearch_submit(f)
        {
            var stx = f.stx.value.trim();
            if (stx.length < 2) {
                alert("검색어는 두글자 이상 입력해 주세요.");
                f.stx.select();
                f.stx.focus();
                return false;
            }

            var cnt = 0;
            for (var i = 0; i < stx.length; i++) {
                if (stx.charAt(i) === ' ') {
                    cnt++;
                }
            }

            if (cnt > 1) {
                alert("빠른 검색을 위해 검색어 공백은 한 개까지만 입력할 수 있습니다.");
                f.stx.select();
                f.stx.focus();
                return false;
            }

            f.stx.value = stx;
            f.action = "";
            return true;
        }
        </script>

        <?php if ($sungsan_search_has_query && $sungsan_search_board_count > 0) { ?>
            <section class="ss-panel ss-search-overview" aria-labelledby="ss-search-overview-title">
                <div>
                    <p class="ss-eyebrow">검색 결과</p>
                    <h2 id="ss-search-overview-title">‘<?php echo get_text($sungsan_search_term); ?>’ 검색 결과</h2>
                    <p class="ss-search-scope-note">열람 권한과 개인정보 보호 기준에 따라 일부 결과는 목록에서 제외될 수 있습니다.</p>
                </div>
                <dl class="ss-search-stats">
                    <div>
                        <dt>게시판</dt>
                        <dd><?php echo number_format($sungsan_search_board_count); ?>개</dd>
                    </div>
                    <div>
                        <dt>게시물</dt>
                        <dd><?php echo number_format($sungsan_search_result_count); ?>개</dd>
                    </div>
                    <div>
                        <dt>페이지</dt>
                        <dd><?php echo number_format($sungsan_search_page); ?>/<?php echo number_format($sungsan_search_total_page); ?></dd>
                    </div>
                </dl>
            </section>

            <nav class="ss-search-board-tabs" aria-label="검색 결과 게시판 필터">
                <ul>
                    <li><a href="?<?php echo $search_query; ?>&amp;gr_id=<?php echo get_text($gr_id); ?>" <?php echo $sch_all; ?>>전체게시판</a></li>
                    <?php echo $str_board_list; ?>
                </ul>
            </nav>
        <?php } elseif ($sungsan_search_has_query) { ?>
            <div class="ss-panel ss-empty-state ss-search-empty">
                <strong>검색된 자료가 없습니다.</strong>
                <p>검색어를 줄이거나 다른 표현으로 다시 찾아보세요.</p>
            </div>
        <?php } else { ?>
            <div class="ss-panel ss-empty-state ss-search-empty">
                <strong>검색어를 입력해 주세요.</strong>
                <p>공지, 자료, 자유게시판 글을 제목과 내용 기준으로 찾을 수 있습니다.</p>
            </div>
        <?php } ?>

        <?php if ($sungsan_search_has_query && $sungsan_search_board_count > 0) { ?>
            <section class="ss-search-result-list" aria-label="검색 결과 목록">
                <?php
                $k = 0;
                for ($idx = $table_index, $k = 0; $idx < count($search_table) && $k < $rows; $idx++) {
                    ?>
                    <article class="ss-panel ss-search-board-result">
                        <div class="ss-section-header">
                            <h2><a href="<?php echo sungsan_esc_href(get_pretty_url($search_table[$idx], '', $search_query)); ?>"><?php echo get_text($bo_subject[$idx]); ?> 결과</a></h2>
                            <a class="ss-button secondary" href="<?php echo sungsan_esc_href(get_pretty_url($search_table[$idx], '', $search_query)); ?>">더보기</a>
                        </div>
                        <div class="ss-post-list">
                            <?php
                            $sungsan_search_visible_rows = 0;
                            $sungsan_search_hidden_rows = 0;
                            for ($i = 0; $i < count($list[$idx]) && $k < $rows; $i++, $k++) {
                                if (function_exists('sungsan_is_review_restricted') && sungsan_is_review_restricted($list[$idx][$i]) && empty($is_admin)) {
                                    $sungsan_search_hidden_rows++;
                                    continue;
                                }

                                if (function_exists('sungsan_can_read_search_row') && !sungsan_can_read_search_row($search_table[$idx], $list[$idx][$i])) {
                                    $sungsan_search_hidden_rows++;
                                    continue;
                                }

                                $sungsan_search_visible_rows++;
                                $comment_href = $list[$idx][$i]['wr_is_comment'] ? '#c_'.$list[$idx][$i]['wr_id'] : '';
                                $result_href = $list[$idx][$i]['href'].$comment_href;
                                ?>
                                <a class="ss-post-row ss-search-result-row" href="<?php echo sungsan_esc_href($result_href); ?>">
                                    <p class="ss-post-title"><?php echo $list[$idx][$i]['subject']; ?></p>
                                    <p class="ss-search-excerpt"><?php echo get_text(sungsan_search_excerpt($list[$idx][$i]['content'])); ?></p>
                                    <div class="ss-meta">
                                        <span><?php echo get_text(sungsan_search_author_text($list[$idx][$i]['name'])); ?></span>
                                        <time datetime="<?php echo get_text(substr($list[$idx][$i]['wr_datetime'], 0, 10)); ?>"><?php echo get_text($list[$idx][$i]['wr_datetime']); ?></time>
                                    </div>
                                </a>
                            <?php } ?>
                            <?php if ($sungsan_search_visible_rows === 0 && $sungsan_search_hidden_rows > 0) { ?>
                                <div class="ss-post-row">
                                    <p class="ss-post-title">권한상 표시할 검색 결과가 없습니다.</p>
                                </div>
                            <?php } ?>
                        </div>
                    </article>
                <?php } ?>
            </section>
            <div class="ss-pagination">
                <?php echo $write_pages; ?>
            </div>
        <?php } ?>
    </div>
</section>
