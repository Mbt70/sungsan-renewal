<?php
// 옛 그누보드4(PHP 4 시절) 소스를 PHP 8.2 에서 파싱·실행되도록 기계적으로 고친다.
// PHP 토크나이저로 문자열/HTML 경계를 정확히 구분하므로 정규식 치환보다 안전하다.
// 파일 바이트(EUC-KR)는 바꾼 토큰 외에는 그대로 둔다.
//
//   1. 단축 태그 `<?` → `<?php` (서버 short_open_tag 설정에 의존하지 않도록)
//   2. 따옴표 없는 배열 키 `$row[wr_id]` → `$row['wr_id']` (PHP 8 은 미정의 상수가 치명 오류)
//      단, 큰따옴표 문자열 안의 단순 보간 "$row[wr_id]" 은 원래 문법이 맞으므로 건드리지 않는다.
//   3. 중괄호 문자열 오프셋 `$s{0}` → `$s[0]` (PHP 8 에서 파싱 오류)
//   4. PHP 8 에서 동작이 바뀐 내장함수 호출을 호환 래퍼로 바꾼다(count/sizeof/implode 등).
//      PHP 8 에서 아예 삭제된 함수(mysql_*, ereg, split, each …)는 _g4compat.php 가 같은 이름으로 정의한다.
//
// 사용법: php -d short_open_tag=On transform.php <목록.json>   (내용: [[입력, 출력], …])
// 반드시 short_open_tag=On 으로 실행해야 `<?` 를 PHP 코드로 인식한다.

if ($argc < 2) { fwrite(STDERR, "usage: transform.php pairs.json\n"); exit(1); }
if (!ini_get('short_open_tag')) { fwrite(STDERR, "short_open_tag=On 으로 실행하세요\n"); exit(1); }

// 옛 소스에서 define() 된 상수와 PHP 예약 상수는 따옴표를 붙이지 않는다.
$GLOBALS['keepBare'] = array_flip(array('true', 'false', 'null', 'TRUE', 'FALSE', 'NULL',
    '_BOARD_DELETE_', '_G4_ALPHABETIC_', '_G4_ALPHALOWER_', '_G4_ALPHAUPPER_', '_G4_HANGUL_', '_G4_NUMERIC_',
    '_G4_SPACE_', '_G4_SPECIAL_', '_GNUBOARD_', 'MYSQL_ASSOC', 'MYSQL_NUM', 'MYSQL_BOTH'));

$GLOBALS['wrapped'] = array(
    'count' => 'g4c_count', 'sizeof' => 'g4c_count', 'implode' => 'g4c_implode', 'join' => 'g4c_implode',
    'in_array' => 'g4c_in_array', 'array_merge' => 'g4c_array_merge', 'mktime' => 'g4c_mktime',
    'array_keys' => 'g4c_array_keys', 'strlen' => 'g4c_strlen', 'array_key_exists' => 'g4c_array_key_exists',
);

function tok_text($t) { return is_array($t) ? $t[1] : $t; }
function tok_id($t) { return is_array($t) ? $t[0] : $t; }
function prev_sig($tokens, $i)
{
    for ($j = $i - 1; $j >= 0; $j--) {
        $id = tok_id($tokens[$j]);
        if ($id === T_WHITESPACE || $id === T_COMMENT || $id === T_DOC_COMMENT) continue;
        return $j;
    }
    return -1;
}
function next_sig($tokens, $i, $n)
{
    for ($j = $i + 1; $j < $n; $j++) {
        $id = tok_id($tokens[$j]);
        if ($id === T_WHITESPACE || $id === T_COMMENT || $id === T_DOC_COMMENT) continue;
        return $j;
    }
    return -1;
}

function transform_source($src, &$stats)
{
    $keepBare = $GLOBALS['keepBare'];
    $wrapped = $GLOBALS['wrapped'];
    $tokens = token_get_all($src);
    $n = count($tokens);
    $out = array();
    $inString = false;      // " … " 또는 heredoc 안
    $curly = 0;             // 문자열 안 {$ … } 깊이
    $braceStack = array();  // $s{…} 를 [ … ] 로 바꿀 때 짝 맞추기

    for ($i = 0; $i < $n; $i++) {
        $t = $tokens[$i];
        $id = tok_id($t);
        $text = tok_text($t);
        $codeContext = !$inString || $curly > 0;

        if ($id === T_OPEN_TAG && strncasecmp($text, '<?php', 5) !== 0) {
            // "<?" 뒤 공백/개행은 보존, 바로 코드가 붙어 있으면 공백 하나 추가
            $rest = substr($text, 2);
            $out[] = '<?php' . ($rest === '' ? ' ' : $rest);
            $stats['open_tag']++;
            continue;
        }

        if ($t === '"') { $inString = !$inString; $curly = 0; $out[] = $text; continue; }
        if ($id === T_START_HEREDOC) { $inString = true; $curly = 0; $out[] = $text; continue; }
        if ($id === T_END_HEREDOC) { $inString = false; $out[] = $text; continue; }
        if ($inString && ($id === T_CURLY_OPEN || $id === T_DOLLAR_OPEN_CURLY_BRACES)) { $curly++; $out[] = $text; continue; }
        if ($inString && $t === '}') { if ($curly > 0) $curly--; $out[] = $text; continue; }

        if (!$inString && $t === '{') {
            $p = prev_sig($tokens, $i);
            // 공백 없이 변수/배열접근 바로 뒤에 붙은 { 만 문자열 오프셋으로 본다
            if ($p === $i - 1 && in_array(tok_id($tokens[$p]), array(T_VARIABLE, ']'), true)) {
                $braceStack[] = true;
                $out[] = '[';
                $stats['curly_offset']++;
                continue;
            }
            $braceStack[] = false;
            $out[] = $text;
            continue;
        }
        if (!$inString && ($id === T_CURLY_OPEN || $id === T_DOLLAR_OPEN_CURLY_BRACES)) { $braceStack[] = false; $out[] = $text; continue; }
        if (!$inString && $t === '}') {
            $wasOffset = array_pop($braceStack);
            $out[] = $wasOffset ? ']' : $text;
            continue;
        }

        if ($codeContext && $id === T_STRING) {
            $p = prev_sig($tokens, $i);
            $nx = next_sig($tokens, $i, $n);
            // [ bareword ] → [ 'bareword' ]
            if ($p >= 0 && $tokens[$p] === '[' && $nx >= 0 && $tokens[$nx] === ']' && !isset($keepBare[$text])
                && !defined($text)) {
                $out[] = "'" . $text . "'";
                $stats['bare_key']++;
                continue;
            }
            // 그 밖의 맨 단어 `== z6_2` 도 PHP 4 에선 문자열로 취급됐다 → 따옴표를 붙인다.
            // 함수 호출·클래스/멤버 이름·라벨·정의된 상수는 제외.
            $pid = $p >= 0 ? tok_id($tokens[$p]) : null;
            $nid = $nx >= 0 ? tok_id($tokens[$nx]) : null;
            if ($nid !== '(' && $nid !== T_DOUBLE_COLON && $nid !== T_PAAMAYIM_NEKUDOTAYIM && $nid !== T_VARIABLE
                && !in_array($pid, array(T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_FUNCTION, T_CLASS, T_NEW, T_INSTANCEOF,
                    T_EXTENDS, T_IMPLEMENTS, T_CONST, T_USE, T_NAMESPACE, T_NS_SEPARATOR, T_GOTO, T_INTERFACE, '&'), true)
                && !($nid === ':' && in_array($pid, array(';', '{', '}', T_OPEN_TAG), true))
                && !isset($keepBare[$text]) && !isset($keepBare[strtolower($text)]) && !defined($text)
                && !in_array(strtolower($text), array('self', 'parent', 'static', 'array', 'int', 'string', 'bool', 'float', 'mixed', 'object', 'callable', 'iterable', 'void'), true)) {
                // 크기 비교(`$i <= count`)에서는 PHP 4 가 맨 단어를 숫자 0 으로 비교했다. PHP 8 은 문자열로
                // 비교해 '9' <= 'count' 가 늘 참이 되므로(무한 반복) 원래 의미대로 0 을 넣는다.
                $cmp = array('<', '>', T_IS_SMALLER_OR_EQUAL, T_IS_GREATER_OR_EQUAL);
                $out[] = (in_array($pid, $cmp, true) || in_array($nid, $cmp, true)) ? '0' : "'" . $text . "'";
                $stats['bare_word']++;
                continue;
            }
            // 내장함수 호출 → 호환 래퍼 (메서드/정적호출/함수정의 제외)
            $lower = strtolower($text);
            if (isset($wrapped[$lower]) && $nx >= 0 && $tokens[$nx] === '(') {
                $pid = $p >= 0 ? tok_id($tokens[$p]) : null;
                if (!in_array($pid, array(T_OBJECT_OPERATOR, T_DOUBLE_COLON, T_FUNCTION, T_NS_SEPARATOR, T_NEW), true)) {
                    $out[] = $wrapped[$lower];
                    $stats['wrapped']++;
                    continue;
                }
            }
        }

        $out[] = $text;
    }
    return implode('', $out);
}

$total = array('files' => 0, 'open_tag' => 0, 'bare_key' => 0, 'bare_word' => 0, 'curly_offset' => 0, 'wrapped' => 0, 'parse_errors' => array());
foreach (json_decode(file_get_contents($argv[1]), true) as $pair) {
    $stats = array('open_tag' => 0, 'bare_key' => 0, 'bare_word' => 0, 'curly_offset' => 0, 'wrapped' => 0);
    $result = transform_source(file_get_contents($pair[0]), $stats);
    file_put_contents($pair[1], $result);
    // 변환 결과가 PHP 8 문법으로 파싱되는지 바로 확인한다(php -l 과 같은 검사)
    try {
        token_get_all($result, TOKEN_PARSE);
    } catch (ParseError $e) {
        $total['parse_errors'][] = $pair[1] . ':' . $e->getLine() . ' ' . $e->getMessage();
    }
    $total['files']++;
    foreach ($stats as $k => $v) $total[$k] += $v;
}
echo json_encode($total), "\n";
