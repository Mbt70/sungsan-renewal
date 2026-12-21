<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

define('SUNGSAN_NEWS_BOARD', 'news');
define('SUNGSAN_FREE_BOARD', 'free');
define('SUNGSAN_FORMMAIL_UPLOAD_LIMIT_BYTES', 20971520);

$sungsan_news_categories = array('공지', '행사', '자료', '규정', '활동소식');

$sungsan_groups = array(
    'notice' => '공지',
    'event' => '행사',
    'executive' => '임원회',
    'operations' => '운영위원회',
    'fund' => '기금관리위원회',
    'talent' => '인재육성부',
    'welfare' => '사회복지부',
    'culture' => '문화부',
    'economy' => '경제부',
    'sungwoo' => '성우회',
    'culture-club' => '문화클럽',
    'leaders-club' => '리더스클럽',
    'mountain-club' => '산악회',
    'website' => '홈페이지팀',
    'newsletter' => '성산회보',
    'general-meeting' => '총회자료',
    'policy' => '규정',
    'photo' => '사진자료',
    'essay' => '좋은글',
    'etc' => '기타',
);

$sungsan_non_organization_group_slugs = array(
    'notice' => true,
    'event' => true,
    'newsletter' => true,
    'general-meeting' => true,
    'policy' => true,
    'photo' => true,
    'essay' => true,
    'etc' => true,
    'faq' => true,
);

function sungsan_load_group_overrides($defaults)
{
    if (!defined('G5_DATA_PATH')) {
        return $defaults;
    }

    $override_path = G5_DATA_PATH.'/sungsan.groups.php';
    if (!is_file($override_path)) {
        return $defaults;
    }

    $overrides = include $override_path;
    if (!is_array($overrides)) {
        return $defaults;
    }

    $valid_overrides = array();
    foreach ($overrides as $slug => $label) {
        $slug = trim((string) $slug);
        $label = trim((string) $label);

        if ($slug === '' || $label === '' || !preg_match('/^[a-z0-9-]+$/', $slug)) {
            continue;
        }

        $valid_overrides[$slug] = $label;
    }

    return array_replace($defaults, $valid_overrides);
}

$sungsan_groups = sungsan_load_group_overrides($sungsan_groups);

function sungsan_get_news_categories($board)
{
    global $sungsan_news_categories;

    $category_list = isset($board['bo_category_list']) ? trim((string) $board['bo_category_list']) : '';
    if ($category_list === '') {
        return $sungsan_news_categories;
    }

    $categories = array();
    foreach (explode('|', $category_list) as $category) {
        $category = trim((string) $category);
        if ($category === '') {
            continue;
        }

        $categories[] = $category;
    }

    $categories = array_values(array_unique($categories));

    return !empty($categories) ? $categories : $sungsan_news_categories;
}

function sungsan_get_current_news_categories()
{
    global $g5, $sungsan_news_categories;

    if (!isset($g5['board_table']) || !function_exists('sql_fetch') || !function_exists('sql_escape_string')) {
        return $sungsan_news_categories;
    }

    $board_row = sql_fetch(" select bo_category_list from {$g5['board_table']} where bo_table = '".sql_escape_string(SUNGSAN_NEWS_BOARD)."' ");
    if (!is_array($board_row)) {
        return $sungsan_news_categories;
    }

    return sungsan_get_news_categories($board_row);
}

function sungsan_get_news_category_at($categories, $preferred, $index)
{
    if (!is_array($categories)) {
        return $preferred;
    }

    if (in_array($preferred, $categories, true)) {
        return $preferred;
    }

    return isset($categories[$index]) ? $categories[$index] : $preferred;
}

function sungsan_get_news_categories_at($categories, $preferred, $indexes)
{
    if (!is_array($categories)) {
        return $preferred;
    }

    $selected = array();
    foreach ($preferred as $category) {
        if (in_array($category, $categories, true)) {
            $selected[] = $category;
        }
    }

    foreach ($indexes as $index) {
        if (isset($categories[$index])) {
            $selected[] = $categories[$index];
        }
    }

    $selected = array_values(array_unique($selected));

    return !empty($selected) ? $selected : $preferred;
}

$sungsan_visibility_labels = array(
    'public' => '누구나',
    'member' => '회원',
    'officer' => '임원',
    'admin' => '운영자',
);

$sungsan_blocked_upload_extensions = array(
    'php',
    'php3',
    'php4',
    'php5',
    'php7',
    'php8',
    'pht',
    'phtm',
    'phtml',
    'phar',
    'htm',
    'html',
    'xhtml',
    'shtm',
    'shtml',
    'htaccess',
    'htpasswd',
    'user.ini',
    'ini',
    'js',
    'mjs',
    'svg',
    'svgz',
    'cgi',
    'pl',
    'exe',
    'jsp',
    'asp',
    'inc',
);

$sungsan_board_allowed_upload_extensions = array('jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm', 'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt');

$sungsan_formmail_allowed_upload_extensions = array('jpg', 'jpeg', 'png', 'gif', 'webp', 'pdf', 'hwp', 'hwpx', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt');

function sungsan_get_group_label($slug)
{
    global $sungsan_groups;

    return isset($sungsan_groups[$slug]) ? $sungsan_groups[$slug] : '';
}

function sungsan_get_organization_groups()
{
    global $sungsan_groups, $sungsan_non_organization_group_slugs;

    $organization_groups = array();

    foreach ($sungsan_groups as $slug => $label) {
        if (!isset($sungsan_non_organization_group_slugs[$slug])) {
            $organization_groups[$slug] = $label;
        }
    }

    return $organization_groups;
}

function sungsan_get_organization_group_label($slug)
{
    $slug = trim((string) $slug);
    if ($slug === '') {
        return '';
    }

    $organization_groups = sungsan_get_organization_groups();

    return isset($organization_groups[$slug]) ? $organization_groups[$slug] : '';
}

function sungsan_get_site_assets()
{
    $assets = array(
        'logo_url' => '',
        'org_chart_url' => '',
        'song_score_url' => '',
    );

    if (!defined('G5_DATA_PATH')) {
        return $assets;
    }

    $override_path = G5_DATA_PATH.'/sungsan.assets.php';
    if (!is_file($override_path)) {
        return $assets;
    }

    $overrides = include $override_path;
    if (!is_array($overrides)) {
        return $assets;
    }

    foreach ($assets as $key => $value) {
        if (isset($overrides[$key])) {
            $assets[$key] = trim((string) $overrides[$key]);
        }
    }

    return $assets;
}

function sungsan_theme_logo_url()
{
    if (!defined('G5_THEME_PATH') || !defined('G5_THEME_URL')) {
        return '';
    }

    $candidates = array(
        'img/logo.svg',
        'img/logo.png',
        'img/logo.webp',
        'img/logo.jpg',
        'img/logo.jpeg',
    );

    return sungsan_get_site_asset_url('logo_url', $candidates);
}

function sungsan_theme_asset_url($candidates)
{
    if (!defined('G5_THEME_PATH') || !defined('G5_THEME_URL') || !is_array($candidates)) {
        return '';
    }

    for ($i = 0; $i < count($candidates); $i++) {
        $relative_path = trim((string) $candidates[$i]);
        if ($relative_path !== '' && is_file(G5_THEME_PATH.'/'.$relative_path)) {
            // 파일 수정시각을 버전 쿼리로 붙여, 로고 등 테마 에셋을 교체하면 브라우저 캐시가 자동 갱신되게 한다.
            $ss_asset_ver = @filemtime(G5_THEME_PATH.'/'.$relative_path);
            return G5_THEME_URL.'/'.$relative_path.($ss_asset_ver ? '?ver='.$ss_asset_ver : '');
        }
    }

    return '';
}

function sungsan_get_site_asset_url($key, $fallback_candidates = array())
{
    $assets = sungsan_get_site_assets();
    $key = trim((string) $key);

    if ($key !== '' && isset($assets[$key]) && trim((string) $assets[$key]) !== '') {
        return trim((string) $assets[$key]);
    }

    return sungsan_theme_asset_url($fallback_candidates);
}

function sungsan_get_footer_contact()
{
    $contact = array(
        'address' => '',
        'phone' => '',
        'phone_href' => '',
        'email' => 'webmaster@iesungsan.or.kr',
    );

    if (defined('G5_DATA_PATH')) {
        $override_path = G5_DATA_PATH.'/sungsan.footer.php';
        if (is_file($override_path)) {
            $overrides = include $override_path;
            if (is_array($overrides)) {
                foreach ($contact as $key => $value) {
                    if (array_key_exists($key, $overrides)) {
                        $contact[$key] = trim((string) $overrides[$key]);
                    }
                }
            }
        }
    }

    if ($contact['phone_href'] === '' && preg_match('/[0-9]/', $contact['phone'])) {
        $contact['phone_href'] = 'tel:'.preg_replace('/[^0-9+]/', '', $contact['phone']);
    }

    return $contact;
}

function sungsan_get_visibility_label($visibility)
{
    global $sungsan_visibility_labels;

    return isset($sungsan_visibility_labels[$visibility]) ? $sungsan_visibility_labels[$visibility] : '회원';
}

function sungsan_can_read_visibility($visibility)
{
    global $member, $is_admin;

    if ($visibility === 'public' || $visibility === '') {
        return true;
    }

    if ($is_admin === 'super') {
        return true;
    }

    $level = isset($member['mb_level']) ? (int) $member['mb_level'] : 0;

    if ($visibility === 'member') {
        return $level >= 2;
    }

    if ($visibility === 'officer') {
        return $level >= 6;
    }

    return false;
}

function sungsan_is_review_restricted($post)
{
    $status = isset($post['wr_7']) ? trim((string) $post['wr_7']) : '';

    if ($status === 'review_required' || $status === 'review_hidden') {
        return true;
    }

    return sungsan_post_matches_member_directory_pattern($post);
}

function sungsan_review_visibility_sql()
{
    return "(wr_7 is null or wr_7 = '' or wr_7 not in ('review_required', 'review_hidden'))";
}

// 본문 하단 ‘이전 글/다음 글’ 내비게이션용. 댓글을 제외하고 wr_id 순으로 인접 글을 찾되,
// 운영자가 아니면 검토 보류(review_required/review_hidden) 글은 건너뛴다.
function sungsan_get_adjacent_posts($bo_table, $wr_id)
{
    global $g5, $is_admin, $member;

    $bo_table = sungsan_clean_board_id($bo_table);
    $wr_id = (int) $wr_id;
    $result = array('prev' => null, 'next' => null);

    if ($bo_table === '' || $wr_id <= 0 || !isset($g5['write_prefix']) || !function_exists('sql_fetch')) {
        return $result;
    }

    $write_table = $g5['write_prefix'].$bo_table;
    $where = 'wr_is_comment = 0';
    if ($is_admin !== 'super') {
        // 검토 보류 글 제외 + 인접 글로 상위 공개등급(회원/임원 전용) 글의 '제목'이 새는 것 차단(검수).
        $where .= ' and '.sungsan_review_visibility_sql();
        $level = isset($member['mb_level']) ? (int) $member['mb_level'] : 0;
        if ($level < 2) {
            $where .= " and (wr_2 = 'public' or wr_2 = '')";
        } elseif ($level < 6) {
            $where .= " and (wr_2 in ('public', 'member') or wr_2 = '')";
        } elseif ($level < 10) {
            $where .= " and (wr_2 in ('public', 'member', 'officer') or wr_2 = '')";
        }
    }

    $prev_row = sql_fetch(" select wr_id, wr_subject from {$write_table} where {$where} and wr_id < {$wr_id} order by wr_id desc limit 1 ");
    $next_row = sql_fetch(" select wr_id, wr_subject from {$write_table} where {$where} and wr_id > {$wr_id} order by wr_id asc limit 1 ");

    if ($prev_row && isset($prev_row['wr_id'])) {
        $result['prev'] = array(
            'wr_id' => (int) $prev_row['wr_id'],
            'subject' => sungsan_decode_display_entities(isset($prev_row['wr_subject']) ? $prev_row['wr_subject'] : ''),
            'href' => get_pretty_url($bo_table, (int) $prev_row['wr_id']),
        );
    }

    if ($next_row && isset($next_row['wr_id'])) {
        $result['next'] = array(
            'wr_id' => (int) $next_row['wr_id'],
            'subject' => sungsan_decode_display_entities(isset($next_row['wr_subject']) ? $next_row['wr_subject'] : ''),
            'href' => get_pretty_url($bo_table, (int) $next_row['wr_id']),
        );
    }

    return $result;
}

function sungsan_post_matches_member_directory_pattern($post)
{
    if (!is_array($post)) {
        return false;
    }

    $parts = array();
    foreach (array('wr_subject', 'subject', 'wr_content', 'content') as $key) {
        if (isset($post[$key]) && $post[$key] !== '') {
            $parts[] = (string) $post[$key];
        }
    }

    if (empty($parts)) {
        return false;
    }

    $text = implode(' ', $parts);
    for ($i = 0; $i < 3; $i++) {
        $decoded = html_entity_decode($text, ENT_QUOTES, 'UTF-8');
        if ($decoded === $text) {
            break;
        }
        $text = $decoded;
    }

    $text = strip_tags($text);
    $text = preg_replace('/\s+/u', ' ', $text);

    return preg_match('/(회원\s*(명부|주소록|연락처|정보|자기소개서)|회원명부|회원주소록|주소록|총회\s*참석\s*명부)/u', $text) === 1;
}

function sungsan_can_read_news_post($post)
{
    global $is_admin;

    if (sungsan_is_review_restricted($post) && $is_admin !== 'super') {
        return false;
    }

    $visibility = isset($post['wr_2']) ? $post['wr_2'] : 'member';

    return sungsan_can_read_visibility($visibility);
}

// 자유게시판 본문 열람 게이트. 검토 보류 글은 비운영자에게 차단하고, 공개 범위(wr_2)가
// 비어 있으면 기본 '회원 전용'으로 본다. 작성자가 '전체 공개'로 지정한 글만 비회원이 본문을 연다.
function sungsan_can_read_free_post($post)
{
    global $is_admin;

    if (sungsan_is_review_restricted($post) && $is_admin !== 'super') {
        return false;
    }

    $visibility = isset($post['wr_2']) ? trim((string) $post['wr_2']) : '';
    if ($visibility === '') {
        $visibility = 'member';
    }

    return sungsan_can_read_visibility($visibility);
}

// 통합검색 결과 행을 게시판별 열람 게이트로 거른다. 자유게시판은 free 게이트, 그 외(공지 등)는
// 공지 게이트를 적용해 회원/임원 전용 글의 본문 발췌가 비회원 검색 결과로 새지 않게 한다.
function sungsan_can_read_search_row($bo_table, $row)
{
    $bo_table = sungsan_clean_board_id($bo_table);

    if ($bo_table === 'free') {
        return sungsan_can_read_free_post($row);
    }

    return sungsan_can_read_news_post($row);
}

function sungsan_preserve_news_migration_fields()
{
    global $w, $wr, $is_admin, $wr_5, $wr_6, $wr_7, $wr_8;

    if ($w !== 'u' || empty($wr) || !is_array($wr)) {
        return;
    }

    $wr_5 = isset($wr['wr_5']) ? $wr['wr_5'] : $wr_5;
    $wr_6 = isset($wr['wr_6']) ? $wr['wr_6'] : $wr_6;

    if (!$is_admin) {
        $wr_7 = isset($wr['wr_7']) ? $wr['wr_7'] : $wr_7;
        $wr_8 = isset($wr['wr_8']) ? $wr['wr_8'] : $wr_8;
    }
}

function sungsan_normalize_news_write_fields()
{
    global $wr_1, $wr_2, $wr_3, $wr_4;

    $sungsan_organization_groups = sungsan_get_organization_groups();
    $wr_1 = isset($wr_1) ? trim((string) $wr_1) : '';
    if (!isset($sungsan_organization_groups[$wr_1])) {
        $wr_1 = '';
    }

    $allowed_visibilities = array('public', 'member', 'officer');
    $wr_2 = isset($wr_2) ? trim((string) $wr_2) : 'member';
    if (!in_array($wr_2, $allowed_visibilities, true)) {
        $wr_2 = 'member';
    }

    $wr_3 = isset($wr_3) ? trim((string) $wr_3) : '';
    if ($wr_3 !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $wr_3)) {
        $wr_3 = '';
    }

    $wr_4 = isset($wr_4) ? trim((string) $wr_4) : '';
    if ($wr_4 !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $wr_4)) {
        $wr_4 = '';
    }
}

// 자유게시판 공개 범위(wr_2)를 'public'/'member' 두 값으로만 정규화한다. 기본은 회원 전용.
// 폼에서 '전체 공개'를 명시적으로 고른 글만 public, 그 외(빈 값·임의 값)는 모두 member.
function sungsan_normalize_free_write_fields()
{
    global $wr_2;

    $wr_2 = isset($wr_2) ? trim((string) $wr_2) : '';
    $wr_2 = ($wr_2 === 'public') ? 'public' : 'member';
}

function sungsan_is_blocked_upload_filename($filename)
{
    global $sungsan_blocked_upload_extensions;

    $filename = trim((string) $filename);
    if ($filename === '') {
        return false;
    }

    $filename_parts = explode('.', strtolower($filename));
    array_shift($filename_parts);

    foreach ($filename_parts as $extension) {
        $extension = trim($extension);
        if ($extension === '') {
            continue;
        }

        if (in_array($extension, $sungsan_blocked_upload_extensions, true)) {
            return true;
        }
    }

    return false;
}

function sungsan_get_upload_filename_extension($filename)
{
    $filename = trim((string) $filename);
    if ($filename === '' || strpos($filename, '.') === false) {
        return '';
    }

    $filename_parts = explode('.', strtolower($filename));
    $extension = trim(end($filename_parts));

    return $extension;
}

function sungsan_is_allowed_upload_filename($filename, $allowed_extensions)
{
    if (!is_array($allowed_extensions)) {
        return false;
    }

    $extension = sungsan_get_upload_filename_extension($filename);
    if ($extension === '') {
        return false;
    }

    return in_array($extension, $allowed_extensions, true);
}

function sungsan_reject_blocked_uploads($files)
{
    global $sungsan_board_allowed_upload_extensions;

    if (empty($files['bf_file']['name']) || !is_array($files['bf_file']['name'])) {
        return;
    }

    foreach ($files['bf_file']['name'] as $filename) {
        $filename = trim((string) $filename);
        if ($filename === '') {
            continue;
        }

        if (sungsan_is_blocked_upload_filename($filename)) {
            alert('실행 파일 또는 브라우저에서 실행될 수 있는 파일은 첨부할 수 없습니다.');
        }

        if (!sungsan_is_allowed_upload_filename($filename, $sungsan_board_allowed_upload_extensions)) {
            alert('허용된 형식의 첨부 파일만 업로드할 수 있습니다.');
        }
    }
}

function sungsan_reject_blocked_formmail_uploads($files)
{
    global $sungsan_formmail_allowed_upload_extensions;

    foreach (array('file1', 'file2') as $field) {
        $filename = isset($files[$field]['name']) ? trim((string) $files[$field]['name']) : '';
        $size = isset($files[$field]['size']) ? (int) $files[$field]['size'] : 0;

        if ($filename !== '' && sungsan_is_blocked_upload_filename($filename)) {
            alert_close('실행 파일 또는 브라우저에서 실행될 수 있는 파일은 메일에 첨부할 수 없습니다.');
        }

        if ($filename !== '' && !sungsan_is_allowed_upload_filename($filename, $sungsan_formmail_allowed_upload_extensions)) {
            alert_close('사진과 문서 파일만 메일에 첨부할 수 있습니다.');
        }

        if ($size > SUNGSAN_FORMMAIL_UPLOAD_LIMIT_BYTES) {
            alert_close('메일 첨부 파일은 파일 한 개당 20MB 이하로 첨부해 주세요.');
        }
    }
}

function sungsan_normalize_formmail_attach_count()
{
    global $attach;

    $attach = isset($attach) ? max(0, min(2, (int) $attach)) : 0;
}

function sungsan_normalize_formmail_type()
{
    global $type;

    $type = isset($type) ? (int) $type : 0;
    if (!in_array($type, array(0, 1, 2), true)) {
        $type = 0;
    }
}

function sungsan_validate_formmail_required_fields()
{
    global $subject, $content;
    global $is_member, $fnick, $fmail;

    $formmail_subject = isset($subject) ? trim((string) $subject) : '';
    $formmail_content = isset($content) ? trim((string) $content) : '';
    $sungsan_formmail_is_member = !empty($is_member);

    if ($formmail_subject === '' || $formmail_content === '') {
        alert_close('메일 제목과 내용을 입력해 주세요.');
    }

    if (!$sungsan_formmail_is_member) {
        $formmail_sender_name = isset($fnick) ? trim(strip_tags((string) $fnick)) : '';
        $formmail_sender_email = isset($fmail) ? get_email_address(trim((string) $fmail)) : '';

        if ($formmail_sender_name === '' || $formmail_sender_email === '') {
            alert_close('보내는 분 이름과 이메일을 입력해 주세요.');
        }
    }
}

if (isset($_SERVER['SCRIPT_NAME']) && basename($_SERVER['SCRIPT_NAME']) === 'formmail_send.php') {
    sungsan_validate_formmail_required_fields();
    sungsan_normalize_formmail_type();
    sungsan_normalize_formmail_attach_count();
    sungsan_reject_blocked_formmail_uploads($_FILES);
}

function sungsan_selected($current, $value)
{
    return $current === $value ? ' selected="selected"' : '';
}

function sungsan_active_class($current, $value)
{
    return $current === $value ? ' active' : '';
}

function sungsan_aria_current($current, $value)
{
    return $current === $value ? ' aria-current="page"' : '';
}

function sungsan_url_origin($url)
{
    $parts = parse_url($url);
    if (!is_array($parts) || empty($parts['host'])) {
        return '';
    }

    $scheme = isset($parts['scheme']) ? strtolower($parts['scheme']) : 'http';
    if ($scheme !== 'http' && $scheme !== 'https') {
        return '';
    }

    $host = strtolower($parts['host']);
    $port = isset($parts['port']) ? ':'.(int) $parts['port'] : '';

    return $scheme.'://'.$host.$port;
}

function sungsan_sanitize_return_url($return_url)
{
    $return_url = trim((string) $return_url);
    $return_url = htmlspecialchars_decode($return_url, ENT_QUOTES);
    $decoded_return_url = rawurldecode($return_url);
    for ($i = 0; $i < 2; $i++) {
        $next_decoded_return_url = rawurldecode($decoded_return_url);
        if ($next_decoded_return_url === $decoded_return_url) {
            break;
        }

        $decoded_return_url = $next_decoded_return_url;
    }

    if ($return_url === '' || strpos($decoded_return_url, '//') === 0 || strpos($decoded_return_url, '\\') !== false) {
        return G5_URL;
    }

    $return_url_to_check = preg_match('/^[a-z][a-z0-9+.-]*:/i', $decoded_return_url) ? $decoded_return_url : $return_url;
    if (preg_match('/^[a-z][a-z0-9+.-]*:/i', $return_url_to_check)) {
        $return_origin = sungsan_url_origin($return_url_to_check);
        $allowed_origins = array_filter(array(sungsan_url_origin(G5_URL), sungsan_url_origin(G5_BBS_URL)));

        if ($return_origin !== '' && in_array($return_origin, $allowed_origins, true)) {
            return $return_url_to_check;
        }

        return G5_URL;
    }

    return $return_url;
}

function sungsan_login_url($return_url = '')
{
    $return_url = sungsan_sanitize_return_url($return_url);

    return G5_BBS_URL.'/login.php?url='.urlencode($return_url);
}

function sungsan_esc_href($href)
{
    return get_text(htmlspecialchars_decode((string) $href, ENT_QUOTES));
}

function sungsan_sanitize_display_text($text)
{
    $text = (string) $text;
    if (function_exists('mb_convert_encoding')) {
        // 잘못된 UTF-8 바이트를 먼저 정리해 아래 /u preg_replace가 PREG_BAD_UTF8 경고를 내지 않게 한다.
        $text = mb_convert_encoding($text, 'UTF-8', 'UTF-8');
    }
    $text = preg_replace('/\x{FFFD}+/u', '', $text);

    if ($text === null) {
        return '';
    }

    $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\x{0080}-\x{009F}]+/u', '', $text);

    if ($text === null) {
        return '';
    }

    $text = preg_replace('/[ \t]+/u', ' ', $text);

    if ($text === null) {
        return '';
    }

    return trim($text);
}

function sungsan_decode_display_entities($text)
{
    $decoded = html_entity_decode((string) $text, ENT_QUOTES, 'UTF-8');

    return sungsan_sanitize_display_text($decoded);
}

function sungsan_sanitize_rendered_html($html)
{
    $html = (string) $html;
    if (function_exists('mb_convert_encoding')) {
        $html = mb_convert_encoding($html, 'UTF-8', 'UTF-8');
    }
    $html = preg_replace('/\x{FFFD}+/u', '', $html);

    if ($html === null) {
        return '';
    }

    $html = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\x{0080}-\x{009F}]+/u', '', $html);

    if ($html === null) {
        return '';
    }

    return str_replace('워크렝 진행', '워크숍을 진행', $html);
}

function sungsan_json_encode($value)
{
    return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
}

// 첨부 파일을 상세 화면에서 어떻게 보여줄지 분류한다(이미지는 본문처럼 표시, 영상은 클릭 재생).
// 허용된 확장자만 인라인으로 다루고 나머지는 일반 내려받기 링크로 둔다.
function sungsan_attachment_media_type($source)
{
    $ext = strtolower(pathinfo((string) $source, PATHINFO_EXTENSION));
    // 그누보드4 이관 파일명은 확장자 뒤에 업로드 타임스탬프가 붙기도 한다(예: photo.jpg0210081247).
    // 끝이 긴 숫자열이면 타임스탬프로 보고 떼어 실제 확장자로 재판정한다(검수: 인라인 미디어 누락).
    if (preg_match('/\d{6,}$/', $ext)) {
        $ext = preg_replace('/\d{6,}$/', '', $ext);
    }
    if (in_array($ext, array('jpg', 'jpeg', 'png', 'gif', 'webp'), true)) {
        return 'image';
    }
    if (in_array($ext, array('mp4', 'webm', 'mov', 'm4v'), true)) {
        return 'video';
    }
    return 'file';
}

// 인라인 표시용 직접 파일 URL. 그누보드가 이미지를 그렇게 서빙하는 것과 동일하며, 첨부 영역
// 자체가 열람 권한(can_read)으로 이미 가려져 있어 권한 모델을 깨지 않는다.
function sungsan_attachment_file_url($bo_table, $file)
{
    $bo_table = sungsan_clean_board_id($bo_table);
    $stored = isset($file['file']) ? (string) $file['file'] : '';
    if ($bo_table === '' || $stored === '' || !defined('G5_DATA_URL')) {
        return '';
    }
    return G5_DATA_URL.'/file/'.$bo_table.'/'.rawurlencode($stored);
}

/**
 * 글 상세에서 쓸 첨부 목록을 돌려준다. 코어 get_list()는 view에서 $view['file']을
 * wr_file(첨부 개수 카운터)가 0이 아닐 때만 실제 파일로 채운다(common.lib.php). 이관 글은
 * g5_board_file 행은 있는데 wr_file이 0으로 남아 있어 첨부(사진)가 통째로 안 보였다.
 * 카운터가 0인데 실제 첨부 행이 있으면 get_file로 직접 읽어 보강한다(검수: 갤러리 원본 사진 없음).
 */
function sungsan_view_attachments($bo_table, $wr_id, $view_file)
{
    $files = is_array($view_file) ? $view_file : array();
    $count = isset($files['count']) ? (int) $files['count'] : 0;
    if ($count > 0) {
        return $files;
    }

    $bo_table = sungsan_clean_board_id($bo_table);
    $wr_id = (int) $wr_id;
    if ($bo_table === '' || $wr_id <= 0 || !function_exists('get_file')) {
        return $files;
    }

    $direct = get_file($bo_table, $wr_id);
    return (is_array($direct) && isset($direct['count']) && (int) $direct['count'] > 0) ? $direct : $files;
}

// 목록 행 썸네일(문서 1-1/1-3: 비회원에게도 목록 제목·썸네일까지 노출). 이미지 첨부/본문
// 이미지가 있는 글만 src를 돌려주고, 없으면 ''를 돌려 텍스트 행을 그대로 둔다. 홈 갤러리와
// 동일한 그누보드 get_list_thumbnail(crop)을 재사용한다.
function sungsan_list_thumbnail_src($bo_table, $wr_id, $width = 160, $height = 160)
{
    $bo_table = sungsan_clean_board_id($bo_table);
    $wr_id = (int) $wr_id;
    if ($bo_table === '' || $wr_id <= 0) {
        return '';
    }
    if (!function_exists('get_list_thumbnail') && defined('G5_LIB_PATH') && is_file(G5_LIB_PATH.'/thumbnail.lib.php')) {
        include_once G5_LIB_PATH.'/thumbnail.lib.php';
    }
    if (!function_exists('get_list_thumbnail')) {
        return '';
    }
    $thumb = get_list_thumbnail($bo_table, $wr_id, $width, $height, false, true);
    return (is_array($thumb) && isset($thumb['src']) && $thumb['src'] !== '') ? $thumb['src'] : '';
}

/**
 * KRDS(한국 디자인 시스템) 스타일의 라인 아이콘을 인라인 SVG로 돌려준다.
 * 외부 자산에 의존하지 않고(카페24 오프라인에서도 동작) 24×24 그리드, 1.8 굵기,
 * currentColor 선으로 그려 헤더 글자색·호버색을 그대로 따른다. (검수 8: 아이콘 교체)
 */
function sungsan_krds_icon($name, $extra_class = '')
{
    $class = 'ss-icon';
    if ($extra_class !== '') {
        $class .= ' '.$extra_class;
    }

    switch ($name) {
        case 'search':
            $body = '<circle cx="11" cy="11" r="7"></circle><line x1="16.6" y1="16.6" x2="21" y2="21"></line>';
            break;
        case 'user':
            $body = '<circle cx="12" cy="8" r="4"></circle><path d="M4.5 20.5c0-3.7 3.4-6 7.5-6 4.1 0 7.5 2.3 7.5 6"></path>';
            break;
        case 'eye':
            $body = '<path d="M2 12s3.6-6.8 10-6.8S22 12 22 12s-3.6 6.8-10 6.8S2 12 2 12z"></path><circle cx="12" cy="12" r="3"></circle>';
            break;
        case 'eye-off':
            $body = '<path d="M9.6 5.4A10.6 10.6 0 0 1 12 5.2c6.4 0 10 6.8 10 6.8a18 18 0 0 1-3.2 4M6.3 6.3A18 18 0 0 0 2 12s3.6 6.8 10 6.8a10.6 10.6 0 0 0 4.1-.8"></path><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path><line x1="3" y1="3" x2="21" y2="21"></line>';
            break;
        default:
            $body = '';
    }

    return '<svg class="'.$class.'" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">'.$body.'</svg>';
}

function sungsan_get_member_role_label($level)
{
    $level = (int) $level;

    if ($level >= 10) {
        return '운영자';
    }

    if ($level >= 6) {
        return '임원';
    }

    if ($level >= 2) {
        return '일반 회원';
    }

    return '승인 대기';
}

function sungsan_clean_board_id($bo_table)
{
    return preg_replace('/[^a-z0-9_]/i', '', (string) $bo_table);
}

function sungsan_board_href($bo_table, $wr_id = 0)
{
    $href = G5_BBS_URL.'/board.php?bo_table='.urlencode($bo_table);

    if ($wr_id) {
        $href .= '&wr_id='.(int) $wr_id;
    }

    return $href;
}

function sungsan_is_recent_datetime($datetime, $days = 7)
{
    $datetime = trim((string) $datetime);
    if ($datetime === '') {
        return false;
    }

    $timestamp = strtotime($datetime);
    if ($timestamp === false) {
        return false;
    }

    $now = defined('G5_SERVER_TIME') ? (int) G5_SERVER_TIME : time();
    $days = max(1, (int) $days);

    return $timestamp <= $now && $timestamp >= ($now - ($days * 86400));
}

function sungsan_board_list_rows_by_datetime($bo_table, $args = array())
{
    global $g5, $is_admin;

    if (!isset($g5['write_prefix']) || !function_exists('sql_query') || !function_exists('sql_fetch_array')) {
        return null;
    }

    $board_id = sungsan_clean_board_id($bo_table);
    if ($board_id === '') {
        return null;
    }

    $write_table = $g5['write_prefix'].$board_id;
    $page = isset($args['page']) ? max(1, (int) $args['page']) : 1;
    $rows_per_page = isset($args['rows']) ? max(1, min(50, (int) $args['rows'])) : 15;
    $offset = ($page - 1) * $rows_per_page;
    $where = sungsan_board_list_where_clauses($args);

    $sql = " select wr_id, wr_subject, wr_name, ca_name, wr_comment, wr_datetime, wr_hit, wr_1, wr_2, wr_3, wr_4, wr_7
        from {$write_table}
        where ".implode(' and ', $where)."
        order by wr_datetime desc, wr_id desc
        limit ".$offset.", ".$rows_per_page;
    $result = sql_query($sql, false);

    if (!$result) {
        return null;
    }

    $rows = array();

    while ($row = sql_fetch_array($result)) {
        $row['href'] = sungsan_board_href($board_id, $row['wr_id']);
        $row['subject'] = sungsan_decode_display_entities($row['wr_subject']);
        $row['datetime2'] = substr($row['wr_datetime'], 0, 10);
        $row['is_notice'] = false;
        $rows[] = $row;
    }

    return $rows;
}

// 목록·개수 쿼리가 같은 WHERE 조건(댓글 제외·비회원 가시성·카테고리·검색)을 쓰도록 한곳에서 만든다.
// 글 번호(가장 오래된 글=1)를 위해 전체 개수도 이 조건으로 세어야 목록과 1:1로 맞는다.
function sungsan_board_list_where_clauses($args = array())
{
    global $is_admin;

    $where = array('wr_is_comment = 0');

    if (empty($is_admin)) {
        $where[] = sungsan_review_visibility_sql();
    }

    if (!empty($args['category'])) {
        $where[] = "ca_name = '".sql_escape_string($args['category'])."'";
    }

    $search_term = isset($args['searchTerm']) ? trim((string) $args['searchTerm']) : '';
    if ($search_term !== '') {
        $search_fields = isset($args['searchFields']) ? (string) $args['searchFields'] : 'wr_subject||wr_content';
        $search_operator = (isset($args['searchOperator']) && strtolower((string) $args['searchOperator']) === 'or') ? 'or' : 'and';
        $allowed_fields = array(
            'wr_subject' => true,
            'wr_content' => true,
            'wr_name' => true,
            'ca_name' => true,
        );
        $fields = array();

        foreach (explode('||', $search_fields) as $field) {
            $field = trim($field);
            if (isset($allowed_fields[$field])) {
                $fields[] = $field;
            }
        }

        if (empty($fields)) {
            $fields = array('wr_subject', 'wr_content');
        }

        $terms = preg_split('/\s+/u', $search_term);
        $search_groups = array();

        foreach ($terms as $term) {
            $term = trim($term);
            if ($term === '') {
                continue;
            }

            $escaped_term = sql_escape_string($term);
            $field_conditions = array();

            foreach ($fields as $field) {
                $field_conditions[] = $field." like '%".$escaped_term."%'";
            }

            $search_groups[] = '('.implode(' or ', $field_conditions).')';
        }

        if (!empty($search_groups)) {
            $where[] = '('.implode(' '.$search_operator.' ', $search_groups).')';
        }
    }

    return $where;
}

// 현재 목록 조건에 맞는 전체 글 수. 스킨에서 '가장 오래된 글=1'로 번호를 뒤집을 때 쓴다.
function sungsan_board_list_total_by_datetime($bo_table, $args = array())
{
    global $g5;

    if (!isset($g5['write_prefix']) || !function_exists('sql_fetch')) {
        return null;
    }

    $board_id = sungsan_clean_board_id($bo_table);
    if ($board_id === '') {
        return null;
    }

    $write_table = $g5['write_prefix'].$board_id;
    $where = sungsan_board_list_where_clauses($args);
    $row = sql_fetch(" select count(*) as cnt from {$write_table} where ".implode(' and ', $where));

    return $row ? (int) $row['cnt'] : null;
}

// 검색 결과 목록에서 코어가 제목에 넣는 강조 태그(<b class="sch_word">검색어</b>)만 살리고 나머지는
// 이스케이프한다. 코어가 주입하는 정확한 태그만 임시 토큰으로 빼둔 뒤 get_text 로 전부 이스케이프하고
// 토큰을 되돌려, XSS 위험 없이 강조만 보존한다(통합검색 스킨과 동일한 강조 UX).
function sungsan_highlight_search_subject($subject)
{
    $subject = (string) $subject;
    $subject = str_replace(array('<b class="sch_word">', '</b>'), array("\x01", "\x02"), $subject);
    $subject = get_text($subject);

    return str_replace(array("\x01", "\x02"), array('<b class="sch_word">', '</b>'), $subject);
}

function sungsan_strip_duplicate_subject_category($subject, $category)
{
    $subject = sungsan_decode_display_entities($subject);
    $category = trim((string) $category);

    if ($subject === '' || $category === '') {
        return $subject;
    }

    $quoted_category = preg_quote($category, '/');
    $patterns = array(
        '/^\s*\['.$quoted_category.'\]\s*/u',
        '/^\s*'.$quoted_category.'\s*[:\-]\s*/u',
        '/^\s*'.$quoted_category.'\s+/u',
    );

    foreach ($patterns as $pattern) {
        if (preg_match($pattern, $subject)) {
            return preg_replace($pattern, '', $subject, 1);
        }
    }

    return $subject;
}

function sungsan_prepare_latest_post($row, $board_id, $with_thumbnail, $thumb_width, $thumb_height, $is_notice = false)
{
    $row['href'] = sungsan_board_href($board_id, $row['wr_id']);
    $row['subject'] = sungsan_decode_display_entities($row['wr_subject']);
    $row['date'] = substr($row['wr_datetime'], 0, 10);
    $row['datetime'] = $row['wr_datetime'];
    $row['is_notice'] = $is_notice;

    if ($with_thumbnail && function_exists('get_list_thumbnail')) {
        $thumb = get_list_thumbnail($board_id, $row['wr_id'], $thumb_width, $thumb_height, false, true);
        $row['thumb_src'] = isset($thumb['src']) ? $thumb['src'] : '';
        $row['thumb_alt'] = isset($thumb['alt']) && $thumb['alt'] ? $thumb['alt'] : $row['subject'];
    }

    return $row;
}

function sungsan_latest_board_posts($bo_table, $args = array())
{
    global $g5, $is_admin;

    if (!isset($g5['write_prefix']) || !function_exists('sql_query')) {
        return array();
    }

    $board_id = sungsan_clean_board_id($bo_table);
    if (!$board_id) {
        return array();
    }

    $limit = isset($args['limit']) ? max(1, min(10, (int) $args['limit'])) : 5;
    $with_thumbnail = !empty($args['thumbnail']);
    $media_only = !empty($args['mediaOnly']);
    $thumb_width = isset($args['thumbWidth']) ? max(120, (int) $args['thumbWidth']) : 420;
    $thumb_height = isset($args['thumbHeight']) ? max(90, (int) $args['thumbHeight']) : 260;
    $include_notice = !empty($args['includeNotice']);
    $write_table = $g5['write_prefix'].$board_id;
    $where = array('wr_is_comment = 0');

    if ($is_admin !== 'super') {
        $where[] = sungsan_review_visibility_sql();
    }

    if ($board_id === SUNGSAN_NEWS_BOARD) {
    }

    if ($with_thumbnail && !function_exists('get_list_thumbnail') && defined('G5_LIB_PATH') && is_file(G5_LIB_PATH.'/thumbnail.lib.php')) {
        include_once G5_LIB_PATH.'/thumbnail.lib.php';
    }

    if (!empty($args['category'])) {
        $categories = is_array($args['category']) ? $args['category'] : array($args['category']);
        $escaped = array();

        foreach ($categories as $category) {
            $escaped[] = "'".sql_escape_string($category)."'";
        }

        $where[] = 'ca_name in ('.implode(',', $escaped).')';
    }

    if (!empty($args['groupSlug'])) {
        $where[] = "wr_1 = '".sql_escape_string($args['groupSlug'])."'";
    }

    if (isset($args['visibility'])) {
        $visibility = trim((string) $args['visibility']);
        if ($visibility !== '') {
            $where[] = "(wr_2 = '".sql_escape_string($visibility)."' or wr_2 = '')";
        }
    }

    if ($media_only) {
        if (empty($g5['board_file_table'])) {
            return array();
        }

        $media_extensions = array('jpg', 'jpeg', 'png', 'gif', 'webp', 'mp4', 'mov', 'webm');
        $media_file_conditions = array();

        foreach ($media_extensions as $media_extension) {
            $media_extension = sql_escape_string('.'.$media_extension);
            $media_file_conditions[] = "lower(sungsan_media_file.bf_source) like '%".$media_extension."'";
            $media_file_conditions[] = "lower(sungsan_media_file.bf_file) like '%".$media_extension."'";
        }

        $where[] = "exists (select 1 from {$g5['board_file_table']} as sungsan_media_file where sungsan_media_file.bo_table = '".sql_escape_string($board_id)."' and sungsan_media_file.wr_id = {$write_table}.wr_id and (".implode(' or ', $media_file_conditions)."))";
    }

    if (!empty($args['upcoming'])) {
        $today = defined('G5_TIME_YMD') ? G5_TIME_YMD : date('Y-m-d');
        $where[] = "wr_3 >= '".sql_escape_string($today)."'";
        $order = 'wr_3 asc, wr_datetime desc';
    } else {
        $order = 'wr_datetime desc, wr_id desc';
    }

    $notice_ids = array();

    if ($include_notice && isset($g5['board_table']) && function_exists('sql_fetch')) {
        $board_row = sql_fetch(" select bo_notice from {$g5['board_table']} where bo_table = '".sql_escape_string($board_id)."' ");
        if (!empty($board_row['bo_notice'])) {
            $raw_notice_ids = explode(',', trim($board_row['bo_notice']));

            foreach ($raw_notice_ids as $raw_notice_id) {
                $notice_id = (int) $raw_notice_id;
                if ($notice_id > 0) {
                    $notice_ids[] = $notice_id;
                }
            }

            $notice_ids = array_values(array_unique($notice_ids));
        }
    }

    $posts = array();

    if (!empty($notice_ids)) {
        $notice_sql = " select wr_id, wr_subject, ca_name, wr_datetime, wr_hit, wr_1, wr_2, wr_3, wr_4, wr_7
             from {$write_table}
             where wr_id in (".implode(',', $notice_ids).")
               and ".implode(' and ', $where)." ";
        $notice_result = sql_query($notice_sql, false);
        $notice_rows = array();

        if ($notice_result) {
            while ($row = sql_fetch_array($notice_result)) {
                $notice_rows[(int) $row['wr_id']] = $row;
            }
        }

        foreach ($notice_ids as $notice_id) {
            if (!isset($notice_rows[$notice_id])) {
                continue;
            }

            $posts[] = sungsan_prepare_latest_post($notice_rows[$notice_id], $board_id, $with_thumbnail, $thumb_width, $thumb_height, true);

            if (count($posts) >= $limit) {
                return $posts;
            }
        }

        $where[] = 'wr_id not in ('.implode(',', $notice_ids).')';
    }

    $remaining_limit = $limit - count($posts);
    if ($remaining_limit <= 0) {
        return $posts;
    }

    $sql = " select wr_id, wr_subject, ca_name, wr_datetime, wr_hit, wr_1, wr_2, wr_3, wr_4, wr_7
             from {$write_table}
             where ".implode(' and ', $where)."
             order by {$order}
             limit {$remaining_limit} ";
    $result = sql_query($sql, false);

    if (!$result) {
        return $posts;
    }

    while ($row = sql_fetch_array($result)) {
        $posts[] = sungsan_prepare_latest_post($row, $board_id, $with_thumbnail, $thumb_width, $thumb_height);
    }

    return $posts;
}

function sungsan_member_recent_posts($member_id, $limit = 5)
{
    global $g5, $is_admin, $member;

    $member_id = trim((string) $member_id);
    if ($member_id === '' || !isset($g5['write_prefix']) || !function_exists('sql_query')) {
        return array();
    }

    $limit = max(1, min(10, (int) $limit));
    $boards = array(
        SUNGSAN_NEWS_BOARD => '공지',
        SUNGSAN_FREE_BOARD => '자유게시판',
    );
    $posts = array();

    foreach ($boards as $board_id => $board_label) {
        $board_id = sungsan_clean_board_id($board_id);
        if (!$board_id) {
            continue;
        }

        $where = array(
            'wr_is_comment = 0',
            "mb_id = '".sql_escape_string($member_id)."'",
        );

        if ($board_id === SUNGSAN_NEWS_BOARD) {
            if (!$is_admin) {
                $where[] = sungsan_review_visibility_sql();
            }

            $level = isset($member['mb_level']) ? (int) $member['mb_level'] : 0;
            if (!$is_admin && $level < 2) {
                $where[] = "(wr_2 = 'public' or wr_2 = '')";
            } elseif (!$is_admin && $level < 6) {
                $where[] = "(wr_2 in ('public', 'member') or wr_2 = '')";
            } elseif (!$is_admin && $level < 10) {
                $where[] = "(wr_2 in ('public', 'member', 'officer') or wr_2 = '')";
            }
        }

        $write_table = $g5['write_prefix'].$board_id;
        $sql = " select wr_id, wr_subject, wr_datetime
                 from {$write_table}
                 where ".implode(' and ', $where)."
                 order by wr_datetime desc, wr_id desc
                 limit {$limit} ";
        $result = sql_query($sql, false);
        if (!$result) {
            continue;
        }

        while ($row = sql_fetch_array($result)) {
            $posts[] = array(
                'board_id' => $board_id,
                'board_label' => $board_label,
                'href' => sungsan_board_href($board_id, $row['wr_id']),
                'subject' => sungsan_decode_display_entities($row['wr_subject']),
                'date' => substr($row['wr_datetime'], 0, 10),
                'datetime' => $row['wr_datetime'],
                'sort_key' => $row['wr_datetime'].'-'.str_pad((string) $row['wr_id'], 10, '0', STR_PAD_LEFT),
            );
        }
    }

    usort($posts, function ($a, $b) {
        return strcmp($b['sort_key'], $a['sort_key']);
    });

    return array_slice($posts, 0, $limit);
}

function sungsan_skip_profile_edit_captcha($captcha_failed, $w)
{
    return $w === 'u' ? false : $captcha_failed;
}

function sungsan_update_profile_password_after_member_edit($mb_id, $w)
{
    global $g5, $mb_password, $mb_password_re;

    if ($w !== 'u' || !isset($g5['member_table']) || !function_exists('get_session') || !function_exists('sql_query')) {
        return;
    }

    $session_member_id = trim((string) get_session('ss_mb_id'));
    $mb_id = trim((string) $mb_id);
    if ($mb_id === '' || $session_member_id === '' || !hash_equals($session_member_id, $mb_id)) {
        return;
    }

    $password = isset($mb_password) ? trim((string) $mb_password) : '';
    $password_re = isset($mb_password_re) ? trim((string) $mb_password_re) : '';
    if ($password === '') {
        return;
    }

    if ($password !== $password_re || strlen($password) < 3 || strlen($password) > 20) {
        return;
    }

    $safe_member_id = sql_escape_string($mb_id);
    $safe_password_hash = sql_escape_string(get_encrypt_string($password));
    sql_query(" update {$g5['member_table']} set mb_password = '{$safe_password_hash}' where mb_id = '{$safe_member_id}' ");
}

if (function_exists('add_replace')) {
    add_replace('register_member_chk_captcha', 'sungsan_skip_profile_edit_captcha', 10, 2);
}

if (function_exists('add_event')) {
    add_event('register_form_update_after', 'sungsan_update_profile_password_after_member_edit', 10, 2);
}
