<?php
// 옛 그누보드4 를 PHP 8.2 에서 '열람 전용'으로 돌리기 위한 호환 계층.
// tools/old-site/build-site.mjs 가 common.php 맨 앞에서 include 하도록 넣는다.
//
//   - 열람 전용 가드: GET/HEAD 외 요청과 쓰기·로그인·관리 화면을 모두 차단한다.
//   - PHP 8 에서 삭제된 함수(mysql_*, ereg, split, each, magic_quotes …)를 같은 이름으로 다시 정의한다.
//   - 동작이 바뀐 함수는 transform.php 가 g4c_* 래퍼 호출로 바꿔 놓는다.
//   - 화면 출력의 옛 주소(/renewal/)를 이 폴더 주소로 바꾼다.
//   - 옛 DB 는 EUC-KR 바이트를 latin1 로 담았으므로 접속도 latin1 로 해서 바이트를 그대로 주고받는다.

if (defined('G4C_LOADED')) return;
define('G4C_LOADED', true);

error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING & ~E_DEPRECATED & ~E_STRICT);
ini_set('display_errors', '0');
ini_set('log_errors', '1');
ini_set('error_log', __DIR__ . '/data/log/php-error.log');
ini_set('default_charset', 'EUC-KR');

// ---------------------------------------------------------------------------
// 열람 전용 가드
// ---------------------------------------------------------------------------
function g4c_deny($why)
{
    if (!headers_sent()) {
        http_response_code(403);
        header('Content-Type: text/html; charset=UTF-8');
    }
    // 옛 코드는 볼 수 없는 글(회원정보·회원이력·비밀글)을 열면 로그인 화면으로 보낸다 → 이유를 안내한다
    $members_only = strpos($why, 'script login') === 0
        ? '<b>회원정보·회원이력 게시판과 비밀글</b>은 개인정보 보호를 위해 보관본에서 공개하지 않습니다.<br>'
        : '';
    echo '<!doctype html><meta charset="utf-8"><title>열람 전용</title>'
        . '<p style="font:16px/1.6 sans-serif;margin:3em auto;max-width:32em">'
        . $members_only
        . '옛 홈페이지는 <b>자료 열람·다운로드 전용</b> 보관본입니다. 글쓰기·로그인·회원 기능은 사용할 수 없습니다.<br>'
        . '<a href="javascript:history.back()">뒤로</a> · <a href="/">현재 성산회 홈페이지</a></p>';
    error_log('[g4c] denied: ' . $why);
    exit;
}

$g4c_method = isset($_SERVER['REQUEST_METHOD']) ? strtoupper($_SERVER['REQUEST_METHOD']) : 'GET';
if (PHP_SAPI !== 'cli' && $g4c_method !== 'GET' && $g4c_method !== 'HEAD') {
    g4c_deny('method ' . $g4c_method);
}
$g4c_script = isset($_SERVER['SCRIPT_NAME']) ? basename($_SERVER['SCRIPT_NAME']) : '';
if (preg_match('/^(write|delete|login|logout|register|password|member_|memo|scrap|good|formmail|poll_update|poll_etc|move|zip|sw_|profile|mail|point|new_delete|qa|.*_update)/i', $g4c_script)
    || preg_match('#/(adm|install|convert)/#', isset($_SERVER['SCRIPT_NAME']) ? $_SERVER['SCRIPT_NAME'] : '')) {
    g4c_deny('script ' . $g4c_script);
}
// 옛 코드는 GET 값을 전역변수로 풀어 쓴다(extract). 로그인 상태를 흉내 내는 값은 받지 않는다.
foreach (array('member', 'is_admin', 'is_member', 'is_guest', 'g4', 'config', 'board', 'group') as $g4c_k) {
    unset($_GET[$g4c_k], $_REQUEST[$g4c_k]);
}

// ---------------------------------------------------------------------------
// PHP 4 시절 전역/함수
// ---------------------------------------------------------------------------
$HTTP_GET_VARS = $_GET;
$HTTP_POST_VARS = $_POST;
$HTTP_COOKIE_VARS = $_COOKIE;
$HTTP_SERVER_VARS = $_SERVER;
$HTTP_ENV_VARS = $_ENV;
$HTTP_POST_FILES = $_FILES;

if (!function_exists('get_magic_quotes_gpc')) { function get_magic_quotes_gpc() { return 0; } }
if (!function_exists('get_magic_quotes_runtime')) { function get_magic_quotes_runtime() { return 0; } }
if (!function_exists('set_magic_quotes_runtime')) { function set_magic_quotes_runtime($v) { return true; } }
if (!function_exists('session_register')) {
    function session_register() { foreach (func_get_args() as $n) { if (!isset($_SESSION[$n])) $_SESSION[$n] = isset($GLOBALS[$n]) ? $GLOBALS[$n] : null; } return true; }
    function session_is_registered($n) { return isset($_SESSION[$n]); }
    function session_unregister($n) { unset($_SESSION[$n]); return true; }
}

function g4c_regex($pattern, $flags = '')
{
    return '/' . str_replace('/', '\/', $pattern) . '/' . $flags;
}
if (!function_exists('ereg')) {
    function ereg($pattern, $string, &$regs = null) { $r = preg_match(g4c_regex($pattern), (string)$string, $regs); return $r ? max(1, strlen($regs[0])) : false; }
    function eregi($pattern, $string, &$regs = null) { $r = preg_match(g4c_regex($pattern, 'i'), (string)$string, $regs); return $r ? max(1, strlen($regs[0])) : false; }
    function ereg_replace($pattern, $replacement, $string) { return preg_replace(g4c_regex($pattern), str_replace('\\\\', '\\', $replacement), (string)$string); }
    function eregi_replace($pattern, $replacement, $string) { return preg_replace(g4c_regex($pattern, 'i'), str_replace('\\\\', '\\', $replacement), (string)$string); }
    function split($pattern, $string, $limit = -1) { return preg_split(g4c_regex($pattern), (string)$string, $limit); }
    function spliti($pattern, $string, $limit = -1) { return preg_split(g4c_regex($pattern, 'i'), (string)$string, $limit); }
}
if (!function_exists('each')) {
    function each(&$arr)
    {
        if (!is_array($arr)) return false;
        $key = key($arr);
        if ($key === null) return false;
        $value = current($arr);
        next($arr);
        return array(1 => $value, 'value' => $value, 0 => $key, 'key' => $key);
    }
}

// 동작이 바뀐 함수 래퍼 (PHP 8 은 잘못된 타입에 TypeError 로 멈춘다)
function g4c_count($v, $mode = 0) { return (is_array($v) || $v instanceof Countable) ? count($v, $mode) : ($v === null ? 0 : 1); }
function g4c_implode($a, $b = null)
{
    if ($b === null) return is_array($a) ? implode($a) : '';
    if (is_array($a)) return implode((string)$b, $a);
    return is_array($b) ? implode((string)$a, $b) : '';
}
function g4c_in_array($needle, $haystack, $strict = false) { return is_array($haystack) ? in_array($needle, $haystack, $strict) : false; }
function g4c_array_merge() { $args = array(); foreach (func_get_args() as $a) $args[] = is_array($a) ? $a : (array)$a; return $args ? array_merge(...$args) : array(); }
function g4c_array_keys($a) { $args = func_get_args(); $args[0] = is_array($a) ? $a : array(); return array_keys(...$args); }
function g4c_array_key_exists($k, $a) { return is_array($a) ? array_key_exists($k, $a) : (is_object($a) ? property_exists($a, $k) : false); }
function g4c_strlen($s) { return is_array($s) ? 0 : strlen((string)$s); }
function g4c_mktime()
{
    $a = array_map('intval', func_get_args());
    if (!$a) return time();
    return mktime(...$a);
}

// ---------------------------------------------------------------------------
// mysql_* → mysqli
// ---------------------------------------------------------------------------
if (!defined('MYSQL_ASSOC')) { define('MYSQL_ASSOC', MYSQLI_ASSOC); define('MYSQL_NUM', MYSQLI_NUM); define('MYSQL_BOTH', MYSQLI_BOTH); }
$GLOBALS['g4c_link'] = null;

if (!function_exists('mysql_connect')) {
    function g4c_link($l = null) { return $l ? $l : $GLOBALS['g4c_link']; }
    function mysql_connect($host = null, $user = null, $pass = null)
    {
        mysqli_report(MYSQLI_REPORT_OFF);
        $port = null;
        if ($host && strpos($host, ':') !== false) { list($host, $port) = explode(':', $host, 2); $port = (int)$port; }
        $l = @mysqli_connect($host, $user, $pass, '', $port);
        if (!$l) return false;
        mysqli_set_charset($l, 'latin1');
        mysqli_query($l, "SET SESSION sql_mode=''");
        $GLOBALS['g4c_link'] = $l;
        return $l;
    }
    function mysql_pconnect($host = null, $user = null, $pass = null) { return mysql_connect($host, $user, $pass); }
    function mysql_select_db($db, $l = null) { return mysqli_select_db(g4c_link($l), $db); }
    function mysql_query($q, $l = null) { $l = g4c_link($l); return $l ? mysqli_query($l, $q) : false; }
    function mysql_unbuffered_query($q, $l = null) { return mysql_query($q, $l); }
    function mysql_db_query($db, $q, $l = null) { mysql_select_db($db, $l); return mysql_query($q, $l); }
    function mysql_fetch_array($r, $t = MYSQLI_BOTH) { if (!($r instanceof mysqli_result)) return false; $x = mysqli_fetch_array($r, $t); return $x === null ? false : $x; }
    function mysql_fetch_assoc($r) { return mysql_fetch_array($r, MYSQLI_ASSOC); }
    function mysql_fetch_row($r) { return mysql_fetch_array($r, MYSQLI_NUM); }
    function mysql_fetch_object($r) { if (!($r instanceof mysqli_result)) return false; $x = mysqli_fetch_object($r); return $x === null ? false : $x; }
    function mysql_num_rows($r) { return $r instanceof mysqli_result ? mysqli_num_rows($r) : 0; }
    function mysql_num_fields($r) { return $r instanceof mysqli_result ? mysqli_num_fields($r) : 0; }
    function mysql_field_name($r, $i) { $f = $r instanceof mysqli_result ? mysqli_fetch_field_direct($r, $i) : false; return $f ? $f->name : false; }
    function mysql_data_seek($r, $i) { return $r instanceof mysqli_result ? mysqli_data_seek($r, $i) : false; }
    function mysql_result($r, $row, $field = 0)
    {
        if (!($r instanceof mysqli_result) || !mysqli_data_seek($r, $row)) return false;
        $x = mysqli_fetch_array($r, MYSQLI_BOTH);
        return ($x && isset($x[$field])) ? $x[$field] : false;
    }
    function mysql_free_result($r) { if ($r instanceof mysqli_result) mysqli_free_result($r); return true; }
    function mysql_insert_id($l = null) { return mysqli_insert_id(g4c_link($l)); }
    function mysql_affected_rows($l = null) { return mysqli_affected_rows(g4c_link($l)); }
    function mysql_error($l = null) { $l = g4c_link($l); return $l ? mysqli_error($l) : mysqli_connect_error(); }
    function mysql_errno($l = null) { $l = g4c_link($l); return $l ? mysqli_errno($l) : mysqli_connect_errno(); }
    function mysql_real_escape_string($s, $l = null) { return mysqli_real_escape_string(g4c_link($l), (string)$s); }
    function mysql_escape_string($s) { return mysql_real_escape_string($s); }
    function mysql_get_server_info($l = null) { return mysqli_get_server_info(g4c_link($l)); }
    function mysql_close($l = null) { return true; }
}

// ---------------------------------------------------------------------------
// 출력 주소 교정: 옛 글 본문·스킨에 박힌 /renewal/ 주소를 이 폴더로 돌린다.
// ---------------------------------------------------------------------------
function g4c_base_url()
{
    $root = isset($_SERVER['DOCUMENT_ROOT']) ? realpath($_SERVER['DOCUMENT_ROOT']) : false;
    $here = realpath(__DIR__);
    if (!$root || strpos($here, $root) !== 0) return '/old';
    return str_replace('\\', '/', substr($here, strlen($root)));
}
// 쓰기류 화면 요소 제거(선배님 요청: 자료 열람·다운로드만). 서버에서도 막혀 있지만 버튼 자체를 없앤다.
// 글쓰기·답변·수정·삭제·댓글·추천·스크랩·쪽지·로그인·회원가입·투표 링크와 폼.
define('G4C_WRITE_TARGETS', 'write\.php|write_update|write_comment|delete\.php|delete_all|delete_comment|comment_box|comment_delete'
    . '|select_delete|select_copy|select_move|move\.php|login\.php|login_check|logout\.php|register|password_lost|member_confirm'
    . '|member_leave|scrap|good\.php|win_memo|memo\.php|memo_form|formmail|poll_update|poll_etc|profile\.php');
function g4c_strip_write_ui($html)
{
    $t = G4C_WRITE_TARGETS;
    // 왼쪽 로그인 상자(fhead): 주소를 제출 때 스크립트로 정하므로 이름으로 찾아 안내문으로 바꾼다
    $note = '<div style="padding:14px 8px;font:12px/1.6 dotum,sans-serif;color:#d9dde6;text-align:center">자료 열람·다운로드 전용<br>보관본입니다</div>';
    $note = function_exists('mb_convert_encoding') ? mb_convert_encoding($note, 'CP949', 'UTF-8') : iconv('UTF-8', 'CP949', $note);
    $html = preg_replace('#<form\b[^>]*\bname\s*=\s*["\']?fhead\b[^>]*>.*?</form>#is', $note, $html);
    // <form action="…login_check…"> … </form>
    $html = preg_replace('#<form\b[^>]*\baction\s*=\s*["\']?[^"\'>\s]*(?:' . $t . ')[^>]*>.*?</form>#is', '', $html);
    // <a href|onclick="…write.php…"> … </a>  (옛 스킨 버튼은 대부분 이미지 링크)
    $html = preg_replace('#<a\b[^>]*\b(?:href|onclick)\s*=\s*(["\']?)[^>]*?(?:' . $t . ')[^>]*>.*?</a>#is', '', $html);
    return $html;
}

// 화면 속 휴대폰 번호(010-****-5678)와 주민번호(******-*******) 가리기.
// EUC-KR 한글 바이트에는 숫자·'-' 가 섞이지 않으므로 바이트 그대로 검사해도 안전하다.
// 파일명·주소 속 숫자를 건드리지 않도록 앞뒤가 숫자·영문·_·/·= 이면 제외한다.
function g4c_mask_numbers($html)
{
    $html = preg_replace('#(?<![0-9A-Za-z_/=.])(01[016789])([-. ]?)[0-9]{3,4}([-. ]?)([0-9]{4})(?![0-9A-Za-z_])#', '$1$2****$3$4', $html);
    $html = preg_replace('#(?<![0-9A-Za-z_/=.])[0-9]{6}-[1-4][0-9]{6}(?![0-9A-Za-z_])#', '******-*******', $html);
    return $html;
}

function g4c_rewrite_output($html)
{
    $base = g4c_base_url();
    $html = preg_replace('#https?://(www\.)?iesungsan\.(or\.kr|cafe24\.com|mycafe24\.com)/renewal/#i', $base . '/', $html);
    $html = preg_replace('#(["\'(=])/renewal/#', '$1' . $base . '/', $html);
    $html = preg_replace('#http://(www\.)?iesungsan\.or\.kr#i', 'https://iesungsan.or.kr', $html);
    $html = g4c_strip_write_ui($html);
    $html = g4c_mask_numbers($html);
    // 화면 맨 위에 '보관본' 안내 띠 (페이지는 EUC-KR 이므로 안내문도 변환해 넣는다)
    if (stripos($html, '<body') !== false && strpos($html, 'g4c-archive-bar') === false) {
        $bar = '<div id="g4c-archive-bar" style="background:#1d2b4f;color:#fff;font:13px/1.6 dotum,sans-serif;padding:6px 12px;text-align:center">'
            . '옛 성산회 홈페이지 보관본 · 2026년 6월 홈페이지 전환 이전 기록입니다(자료 열람·다운로드 전용). '
            . '<a href="/" style="color:#ffd76a;font-weight:bold">현재 홈페이지로 가기</a></div>';
        $bar = function_exists('mb_convert_encoding') ? mb_convert_encoding($bar, 'CP949', 'UTF-8') : iconv('UTF-8', 'CP949', $bar);
        $html = preg_replace('#(<body[^>]*>)#i', '$1' . $bar, $html, 1);
    }
    return $html;
}
if (PHP_SAPI !== 'cli' && $g4c_script !== 'download.php') {
    ob_start('g4c_rewrite_output');
}
