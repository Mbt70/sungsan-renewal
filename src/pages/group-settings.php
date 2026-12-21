<?php
include_once '../common.php';

if (defined('G5_ADMIN_PATH') && is_file(G5_ADMIN_PATH.'/admin.lib.php')) {
    include_once G5_ADMIN_PATH.'/admin.lib.php';
}

if ($is_admin !== 'super') {
    alert('최고관리자만 소속 목록을 관리할 수 있습니다.', G5_URL);
}

function sungsan_group_settings_build_file($groups)
{
    return "<?php\nif (!defined('_GNUBOARD_')) {\n    exit;\n}\n\nreturn ".var_export($groups, true).";\n";
}

function sungsan_group_settings_normalize_rows($slugs, $labels)
{
    $groups = array();
    $count = max(count($slugs), count($labels));

    for ($i = 0; $i < $count; $i++) {
        $slug = isset($slugs[$i]) ? strtolower(trim((string) $slugs[$i])) : '';
        $label = isset($labels[$i]) ? trim((string) $labels[$i]) : '';

        if ($slug === '' && $label === '') {
            continue;
        }

        if ($slug === '' || $label === '' || !preg_match('/^[a-z0-9-]+$/', $slug)) {
            alert('소속 ID는 영문 소문자, 숫자, 하이픈만 사용할 수 있고 이름은 비워둘 수 없습니다.');
        }

        $groups[$slug] = $label;
    }

    return $groups;
}

$settings_url = G5_URL.'/sungsan/group-settings.php';
$groups_path = G5_DATA_PATH.'/sungsan.groups.php';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!function_exists('check_admin_token')) {
        alert('관리자 토큰을 확인할 수 없습니다.');
    }

    check_admin_token();

    $posted_slugs = isset($_POST['group_slug']) && is_array($_POST['group_slug']) ? $_POST['group_slug'] : array();
    $posted_labels = isset($_POST['group_label']) && is_array($_POST['group_label']) ? $_POST['group_label'] : array();
    $next_groups = sungsan_group_settings_normalize_rows($posted_slugs, $posted_labels);
    $file_body = sungsan_group_settings_build_file($next_groups);

    if (@file_put_contents($groups_path, $file_body, LOCK_EX) === false) {
        alert('소속 목록 파일을 저장하지 못했습니다. data 폴더 권한을 확인해 주세요.');
    }

    goto_url($settings_url.'?saved=1');
}

$sungsan_page = 'mypage';
$g5['title'] = '소속 목록 관리';
$current_groups = function_exists('sungsan_get_organization_groups') ? sungsan_get_organization_groups() : array();
$saved = isset($_GET['saved']) && $_GET['saved'] === '1';
$token = function_exists('get_admin_token') ? get_admin_token() : '';

include_once G5_THEME_PATH.'/head.php';
?>
<section class="ss-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">운영자 관리</p>
        <h1>소속 목록 관리</h1>
        <p>공지 글쓰기 화면에서 선택하는 부서·동아리 소속을 관리합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-ops-shell">
        <?php if ($saved) { ?>
            <div class="ss-panel ss-save-notice" role="status">소속 목록을 저장했습니다.</div>
        <?php } ?>

        <form class="ss-panel ss-group-settings-form" method="post" action="<?php echo get_text($settings_url); ?>">
            <input type="hidden" name="token" value="<?php echo get_text($token); ?>">
            <div class="ss-section-header">
                <div>
                    <h2>소속 목록</h2>
                    <p>소속 ID는 영문 소문자, 숫자, 하이픈만 사용합니다. 예: <code>executive</code>, <code>culture-club</code></p>
                </div>
                <button class="ss-button secondary" type="button" data-add-group-row>소속 추가</button>
            </div>

            <div class="ss-group-settings-table" role="table" aria-label="소속 목록">
                <div class="ss-group-settings-head" role="row">
                    <span role="columnheader">소속 ID</span>
                    <span role="columnheader">표시 이름</span>
                </div>
                <div class="ss-group-settings-rows" data-group-rows>
                    <?php foreach ($current_groups as $slug => $label) { ?>
                        <div class="ss-group-settings-row" role="row">
                            <label>
                                <span class="sound_only">소속 ID</span>
                                <input type="text" name="group_slug[]" value="<?php echo get_text($slug); ?>" pattern="[a-z0-9-]+" inputmode="latin" required>
                            </label>
                            <label>
                                <span class="sound_only">표시 이름</span>
                                <input type="text" name="group_label[]" value="<?php echo get_text($label); ?>" required>
                            </label>
                        </div>
                    <?php } ?>
                </div>
            </div>

            <template id="ss-group-row-template">
                <div class="ss-group-settings-row" role="row">
                    <label>
                        <span class="sound_only">소속 ID</span>
                        <input type="text" name="group_slug[]" value="" pattern="[a-z0-9-]+" inputmode="latin" required>
                    </label>
                    <label>
                        <span class="sound_only">표시 이름</span>
                        <input type="text" name="group_label[]" value="" required>
                    </label>
                </div>
            </template>

            <div class="ss-form-summary">
                저장하면 <code>data/sungsan.groups.php</code>에 반영되고, 공지 글쓰기의 소속 선택 목록과 목록/상세 화면 표시가 함께 바뀝니다.
            </div>

            <div class="ss-action-bar">
                <button class="ss-button" type="submit">저장</button>
                <a class="ss-button secondary" href="<?php echo get_text(G5_URL.'/sungsan/mypage.php'); ?>">마이페이지로 돌아가기</a>
            </div>
        </form>
    </div>
</section>
<script>
(function() {
    var button = document.querySelector('[data-add-group-row]');
    var rows = document.querySelector('[data-group-rows]');
    var template = document.getElementById('ss-group-row-template');

    if (!button || !rows || !template) {
        return;
    }

    button.addEventListener('click', function() {
        var fragment = template.content.cloneNode(true);
        rows.appendChild(fragment);
        var inputs = rows.querySelectorAll('input[name="group_slug[]"]');
        if (inputs.length) {
            inputs[inputs.length - 1].focus();
        }
    });
})();
</script>
<?php
include_once G5_THEME_PATH.'/tail.php';
