<?php
include_once '../common.php';

if (defined('G5_ADMIN_PATH') && is_file(G5_ADMIN_PATH.'/admin.lib.php')) {
    include_once G5_ADMIN_PATH.'/admin.lib.php';
}

if ($is_admin !== 'super') {
    alert('최고관리자만 회원 관리에 접근할 수 있습니다.', G5_URL);
}

$member_admin_url = G5_URL.'/sungsan/member-admin.php';
$member_table = $g5['member_table'];
// 화면에서 지정할 수 있는 권한(레벨)만 허용한다. 1=승인 대기, 2=일반 회원, 6=임원, 10=운영자.
$sungsan_member_levels = array(
    1 => '승인 대기',
    2 => '일반 회원',
    6 => '임원',
    10 => '운영자',
);

function sungsan_member_admin_redirect($url, $stx, $page, $flag)
{
    $query = array();
    if ($stx !== '') {
        $query[] = 'stx='.urlencode($stx);
    }
    if ($page > 1) {
        $query[] = 'page='.$page;
    }
    if ($flag !== '') {
        $query[] = $flag.'=1';
    }
    goto_url($url.($query ? '?'.implode('&', $query) : ''));
}

$current_stx = isset($_GET['stx']) ? trim((string) $_GET['stx']) : '';
$current_page = isset($_GET['page']) ? max(1, (int) $_GET['page']) : 1;

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!function_exists('check_admin_token')) {
        alert('관리자 토큰을 확인할 수 없습니다.');
    }
    check_admin_token();

    $post_stx = isset($_POST['stx']) ? trim((string) $_POST['stx']) : '';
    $post_page = isset($_POST['page']) ? max(1, (int) $_POST['page']) : 1;
    $action = isset($_POST['action']) ? $_POST['action'] : '';
    $target_id = isset($_POST['mb_id']) ? trim((string) $_POST['mb_id']) : '';

    if ($target_id === '') {
        alert('회원을 찾을 수 없습니다.');
    }

    $safe_id = sql_escape_string($target_id);
    $target = sql_fetch(" select mb_id, mb_level, mb_intercept_date from {$member_table} where mb_id = '{$safe_id}' ");
    if (!isset($target['mb_id']) || $target['mb_id'] === '') {
        alert('회원을 찾을 수 없습니다.');
    }

    // 최고관리자 계정과 본인 계정은 잠금 방지를 위해 이 화면에서 변경할 수 없다.
    if (isset($config['cf_admin']) && $target_id === $config['cf_admin']) {
        alert('최고관리자 계정은 이 화면에서 변경할 수 없습니다. 그누보드 관리자에서 처리해 주세요.');
    }
    if (isset($member['mb_id']) && $target_id === $member['mb_id']) {
        alert('본인 계정은 이 화면에서 변경할 수 없습니다.');
    }

    if ($action === 'level') {
        $new_level = isset($_POST['mb_level']) ? (int) $_POST['mb_level'] : 0;
        if (!isset($sungsan_member_levels[$new_level])) {
            alert('허용되지 않은 권한 값입니다.');
        }
        sql_query(" update {$member_table} set mb_level = {$new_level} where mb_id = '{$safe_id}' ");
        sungsan_member_admin_redirect($member_admin_url, $post_stx, $post_page, 'saved');
    } elseif ($action === 'block') {
        // 그누보드 코어는 mb_intercept_date를 8자리 'Ymd'(varchar(8))로 다룬다. G5_TIME_YMD('Y-m-d', 10자)를
        // 쓰면 DB에서 잘려 값이 손상되므로 코어와 동일한 형식으로 저장한다(검수). 비차단은 빈 문자열.
        $is_blocked = trim((string) $target['mb_intercept_date']) !== '';
        $next_value = $is_blocked ? '' : date('Ymd', G5_SERVER_TIME);
        $safe_value = sql_escape_string($next_value);
        sql_query(" update {$member_table} set mb_intercept_date = '{$safe_value}' where mb_id = '{$safe_id}' ");
        sungsan_member_admin_redirect($member_admin_url, $post_stx, $post_page, 'saved');
    }

    alert('알 수 없는 요청입니다.');
}

$sungsan_page = 'mypage';
$g5['title'] = '회원 관리';
$token = function_exists('get_admin_token') ? get_admin_token() : '';
$saved = isset($_GET['saved']) && $_GET['saved'] === '1';

$per_page = 30;
$offset = ($current_page - 1) * $per_page;
$where = '1';
if ($current_stx !== '') {
    $needle = sql_escape_string($current_stx);
    $where = "(mb_id like '%{$needle}%' or mb_name like '%{$needle}%' or mb_nick like '%{$needle}%' or mb_email like '%{$needle}%')";
}

$total_row = sql_fetch(" select count(*) as cnt from {$member_table} where {$where} ");
$total = isset($total_row['cnt']) ? (int) $total_row['cnt'] : 0;
$total_pages = $total > 0 ? (int) ceil($total / $per_page) : 1;

$members = array();
$result = sql_query(" select mb_id, mb_name, mb_nick, mb_level, mb_email, mb_hp, mb_datetime, mb_today_login, mb_leave_date, mb_intercept_date from {$member_table} where {$where} order by mb_datetime desc limit {$offset}, {$per_page} ");
if ($result) {
    while ($row = sql_fetch_array($result)) {
        $members[] = $row;
    }
}

function sungsan_member_admin_status($row)
{
    // 그누보드 표준 비차단/비탈퇴 값은 빈 문자열이다.
    $leave = isset($row['mb_leave_date']) ? trim((string) $row['mb_leave_date']) : '';
    $intercept = isset($row['mb_intercept_date']) ? trim((string) $row['mb_intercept_date']) : '';
    if ($leave !== '') {
        return array('label' => '탈퇴', 'class' => 'left');
    }
    if ($intercept !== '') {
        return array('label' => '차단', 'class' => 'blocked');
    }
    return array('label' => '정상', 'class' => 'active');
}

include_once G5_THEME_PATH.'/head.php';
?>
<section class="ss-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">운영자 관리</p>
        <h1>회원 관리</h1>
        <p>회원을 검색하고 권한(역할)을 바꾸거나 차단·차단 해제합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-ops-shell">
        <?php if ($saved) { ?>
            <div class="ss-panel ss-save-notice" role="status">회원 정보를 반영했습니다.</div>
        <?php } ?>

        <form class="ss-search-form ss-board-search ss-member-admin-search" method="get" action="<?php echo get_text($member_admin_url); ?>">
            <label class="sound_only" for="member_admin_stx">이름·아이디·이메일 검색어</label>
            <div class="ss-search-row">
                <input id="member_admin_stx" name="stx" type="search" value="<?php echo get_text($current_stx); ?>" placeholder="이름, 아이디, 이메일" enterkeyhint="search">
                <button type="submit">검색</button>
            </div>
            <?php if ($current_stx !== '') { ?>
                <a class="ss-search-reset" href="<?php echo get_text($member_admin_url); ?>">검색어 지우기</a>
            <?php } ?>
        </form>

        <p class="ss-member-admin-count">전체 <?php echo number_format($total); ?>명<?php if ($current_stx !== '') { ?> 중 검색 결과<?php } ?> · <?php echo $current_page; ?>/<?php echo $total_pages; ?> 페이지</p>

        <div class="ss-member-table" role="table" aria-label="회원 목록">
            <div class="ss-member-row ss-member-head" role="row">
                <span role="columnheader">회원</span>
                <span role="columnheader">권한</span>
                <span role="columnheader">상태</span>
                <span role="columnheader">이메일</span>
                <span role="columnheader">가입일</span>
                <span role="columnheader">최근 접속</span>
                <span role="columnheader">관리</span>
            </div>
            <?php if (count($members) === 0) { ?>
                <div class="ss-panel ss-empty-state">조건에 맞는 회원이 없습니다.</div>
            <?php } ?>
            <?php foreach ($members as $row) {
                $row_id = isset($row['mb_id']) ? $row['mb_id'] : '';
                $row_name = isset($row['mb_name']) ? $row['mb_name'] : '';
                $row_nick = isset($row['mb_nick']) ? $row['mb_nick'] : '';
                $row_level = isset($row['mb_level']) ? (int) $row['mb_level'] : 0;
                $row_email = isset($row['mb_email']) ? $row['mb_email'] : '';
                $row_hp = isset($row['mb_hp']) ? $row['mb_hp'] : '';
                $row_join = isset($row['mb_datetime']) ? substr($row['mb_datetime'], 0, 10) : '';
                $row_login = (isset($row['mb_today_login']) && $row['mb_today_login'] !== '' && $row['mb_today_login'] !== '0000-00-00 00:00:00') ? substr($row['mb_today_login'], 0, 10) : '';
                $row_role = sungsan_get_member_role_label($row_level);
                $status = sungsan_member_admin_status($row);
                $is_blocked = $status['label'] === '차단';
                $is_self = isset($member['mb_id']) && $row_id === $member['mb_id'];
                $is_super = isset($config['cf_admin']) && $row_id === $config['cf_admin'];
                $locked = $is_self || $is_super;
                $level_options = $sungsan_member_levels;
                if (!isset($level_options[$row_level])) {
                    $level_options = array($row_level => $row_role) + $level_options;
                }
                ?>
                <form class="ss-member-row" role="row" method="post" action="<?php echo get_text($member_admin_url); ?>">
                    <input type="hidden" name="token" value="<?php echo get_text($token); ?>">
                    <input type="hidden" name="mb_id" value="<?php echo get_text($row_id); ?>">
                    <input type="hidden" name="stx" value="<?php echo get_text($current_stx); ?>">
                    <input type="hidden" name="page" value="<?php echo (int) $current_page; ?>">

                    <span class="ss-member-cell ss-member-cell-id" role="cell" data-label="회원">
                        <strong><?php echo get_text($row_name !== '' ? $row_name : $row_id); ?></strong>
                        <span class="ss-member-id"><?php echo get_text($row_id); ?></span>
                        <?php if ($row_hp !== '') { ?><span class="ss-member-hp"><?php echo get_text($row_hp); ?></span><?php } ?>
                    </span>
                    <span class="ss-member-cell" role="cell" data-label="권한"><span class="ss-badge"><?php echo get_text($row_role); ?></span></span>
                    <span class="ss-member-cell" role="cell" data-label="상태"><span class="ss-badge status-<?php echo get_text($status['class']); ?>"><?php echo get_text($status['label']); ?></span></span>
                    <span class="ss-member-cell ss-member-cell-email" role="cell" data-label="이메일"><?php echo $row_email !== '' ? get_text($row_email) : '—'; ?></span>
                    <span class="ss-member-cell" role="cell" data-label="가입일"><?php echo $row_join !== '' ? get_text($row_join) : '—'; ?></span>
                    <span class="ss-member-cell" role="cell" data-label="최근 접속"><?php echo $row_login !== '' ? get_text($row_login) : '기록 없음'; ?></span>
                    <span class="ss-member-cell ss-member-actions" role="cell" data-label="관리">
                        <?php if ($locked) { ?>
                            <span class="ss-member-admin-note"><?php echo $is_super ? '최고관리자(그누보드 관리)' : '본인 계정'; ?></span>
                        <?php } else { ?>
                            <label class="ss-member-admin-level">
                                <span class="sound_only">권한</span>
                                <select name="mb_level" data-role-select>
                                    <?php foreach ($level_options as $level_value => $level_label) { ?>
                                        <option value="<?php echo (int) $level_value; ?>"<?php echo sungsan_selected((string) $row_level, (string) $level_value); ?>><?php echo get_text($level_label); ?></option>
                                    <?php } ?>
                                </select>
                            </label>
                            <button class="ss-button" type="submit" name="action" value="level" data-role-apply>권한 적용</button>
                            <button class="ss-button secondary" type="submit" name="action" value="block"<?php echo $is_blocked ? '' : ' data-confirm="이 회원을 차단할까요? 차단하면 로그인할 수 없습니다."'; ?>><?php echo $is_blocked ? '차단 해제' : '차단'; ?></button>
                        <?php } ?>
                    </span>
                </form>
            <?php } ?>
        </div>

        <?php if ($total_pages > 1) { ?>
            <nav class="ss-pagination ss-member-admin-pagination" aria-label="회원 페이지 이동">
                <?php
                $base_query = $current_stx !== '' ? '&stx='.urlencode($current_stx) : '';
                $start = max(1, $current_page - 2);
                $end = min($total_pages, $current_page + 2);
                if ($current_page > 1) { ?>
                    <a href="<?php echo get_text($member_admin_url.'?page='.($current_page - 1).$base_query); ?>">이전</a>
                <?php }
                for ($p = $start; $p <= $end; $p++) { ?>
                    <a class="<?php echo $p === $current_page ? 'is-current' : ''; ?>" href="<?php echo get_text($member_admin_url.'?page='.$p.$base_query); ?>"><?php echo $p; ?></a>
                <?php }
                if ($current_page < $total_pages) { ?>
                    <a href="<?php echo get_text($member_admin_url.'?page='.($current_page + 1).$base_query); ?>">다음</a>
                <?php } ?>
            </nav>
        <?php } ?>

        <div class="ss-form-summary ss-member-admin-summary">
            권한·차단은 이 화면에서 처리됩니다. 회원 탈퇴 처리나 비밀번호 초기화 등 상세 작업은
            <a href="<?php echo get_text(G5_ADMIN_URL.'/member_list.php'); ?>">그누보드 회원 관리</a>에서 할 수 있습니다.
        </div>

        <div class="ss-action-bar">
            <a class="ss-button secondary" href="<?php echo get_text(G5_URL.'/sungsan/ops.php'); ?>">운영 관리로 돌아가기</a>
        </div>
    </div>
</section>
<script>
(function() {
    document.addEventListener('click', function(event) {
        var trigger = event.target.closest('[data-confirm]');
        if (trigger && !window.confirm(trigger.getAttribute('data-confirm'))) {
            event.preventDefault();
            return;
        }
        var apply = event.target.closest('[data-role-apply]');
        if (apply) {
            var form = apply.closest('form');
            var select = form ? form.querySelector('[data-role-select]') : null;
            if (select && select.value === '10' && !window.confirm('이 회원을 운영자(최고 권한)로 지정할까요?')) {
                event.preventDefault();
            }
        }
    });
})();
</script>
<?php
include_once G5_THEME_PATH.'/tail.php';
