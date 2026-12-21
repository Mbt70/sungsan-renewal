<?php
include_once '../common.php';

if (defined('G5_ADMIN_PATH') && is_file(G5_ADMIN_PATH.'/admin.lib.php')) {
    include_once G5_ADMIN_PATH.'/admin.lib.php';
}

if ($is_admin !== 'super') {
    alert('최고관리자만 사이트 정보를 관리할 수 있습니다.', G5_URL);
}

function sungsan_site_settings_build_file($values)
{
    return "<?php\nif (!defined('_GNUBOARD_')) {\n    exit;\n}\n\nreturn ".var_export($values, true).";\n";
}

function sungsan_site_settings_load_file($path, $defaults)
{
    if (!is_file($path)) {
        return $defaults;
    }

    $values = include $path;
    if (!is_array($values)) {
        return $defaults;
    }

    foreach ($defaults as $key => $value) {
        if (isset($values[$key])) {
            $defaults[$key] = trim((string) $values[$key]);
        }
    }

    return $defaults;
}

function sungsan_site_settings_asset_upload($field, $current_url)
{
    if (!isset($_FILES[$field]) || !is_array($_FILES[$field]) || !isset($_FILES[$field]['error'])) {
        return $current_url;
    }

    if ((int) $_FILES[$field]['error'] === UPLOAD_ERR_NO_FILE) {
        return $current_url;
    }

    if ((int) $_FILES[$field]['error'] !== UPLOAD_ERR_OK) {
        alert('이미지 업로드 중 오류가 발생했습니다.');
    }

    if ((int) $_FILES[$field]['size'] > 5242880) {
        alert('이미지는 파일당 5MB 이하만 업로드할 수 있습니다.');
    }

    $allowed_extensions = array('png', 'jpg', 'jpeg', 'webp');
    $original_name = isset($_FILES[$field]['name']) ? (string) $_FILES[$field]['name'] : '';
    $extension = strtolower(pathinfo($original_name, PATHINFO_EXTENSION));
    if (!in_array($extension, $allowed_extensions, true)) {
        alert('PNG, JPG, JPEG, WEBP 이미지만 업로드할 수 있습니다.');
    }

    $tmp_name = isset($_FILES[$field]['tmp_name']) ? $_FILES[$field]['tmp_name'] : '';
    if ($tmp_name === '' || !is_uploaded_file($tmp_name) || @getimagesize($tmp_name) === false) {
        alert('이미지 파일을 확인할 수 없습니다.');
    }

    $asset_dir = G5_DATA_PATH.'/sungsan-assets';
    if (!is_dir($asset_dir) && !@mkdir($asset_dir, G5_DIR_PERMISSION, true)) {
        alert('자산 업로드 폴더를 만들 수 없습니다. data 폴더 권한을 확인해 주세요.');
    }

    $filename = $field.'-'.date('YmdHis').'-'.bin2hex(random_bytes(4)).'.'.$extension;
    $target_path = $asset_dir.'/'.$filename;
    if (!move_uploaded_file($tmp_name, $target_path)) {
        alert('이미지를 저장할 수 없습니다.');
    }

    @chmod($target_path, G5_FILE_PERMISSION);

    $data_url = defined('G5_DATA_URL') ? G5_DATA_URL : G5_URL.'/data';
    return $data_url.'/sungsan-assets/'.$filename;
}

$settings_url = G5_URL.'/sungsan/site-settings.php';
$footer_path = G5_DATA_PATH.'/sungsan.footer.php';
$assets_path = G5_DATA_PATH.'/sungsan.assets.php';
$footer_defaults = array(
    'email' => 'webmaster@iesungsan.or.kr',
    'address' => '',
    'phone' => '',
    'phone_href' => '',
);
$asset_defaults = array(
    'logo_url' => '',
    'org_chart_url' => '',
    'song_score_url' => '',
);

$current_footer = sungsan_site_settings_load_file($footer_path, $footer_defaults);
$current_assets = sungsan_site_settings_load_file($assets_path, $asset_defaults);

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    if (!function_exists('check_admin_token')) {
        alert('관리자 토큰을 확인할 수 없습니다.');
    }

    check_admin_token();

    $next_footer = array(
        'email' => isset($_POST['email']) ? trim((string) $_POST['email']) : '',
        'address' => isset($_POST['address']) ? trim((string) $_POST['address']) : '',
        'phone' => isset($_POST['phone']) ? trim((string) $_POST['phone']) : '',
        'phone_href' => isset($_POST['phone_href']) ? trim((string) $_POST['phone_href']) : '',
    );
    $next_assets = $current_assets;
    $next_assets['logo_url'] = sungsan_site_settings_asset_upload('logo_url', $next_assets['logo_url']);
    $next_assets['org_chart_url'] = sungsan_site_settings_asset_upload('org_chart_url', $next_assets['org_chart_url']);
    $next_assets['song_score_url'] = sungsan_site_settings_asset_upload('song_score_url', $next_assets['song_score_url']);

    if (@file_put_contents($footer_path, sungsan_site_settings_build_file($next_footer), LOCK_EX) === false) {
        alert('푸터 설정을 저장할 수 없습니다. data 폴더 권한을 확인해 주세요.');
    }

    if (@file_put_contents($assets_path, sungsan_site_settings_build_file($next_assets), LOCK_EX) === false) {
        alert('자산 설정을 저장할 수 없습니다. data 폴더 권한을 확인해 주세요.');
    }

    goto_url($settings_url.'?saved=1');
}

$saved = isset($_GET['saved']) && $_GET['saved'] === '1';
$token = function_exists('get_admin_token') ? get_admin_token() : '';

$sungsan_page = 'mypage';
$g5['title'] = '사이트 정보 설정';
include_once G5_THEME_PATH.'/head.php';
?>
<section class="ss-page-header">
    <div class="ss-container">
        <p class="ss-eyebrow">운영 관리</p>
        <h1>사이트 정보 설정</h1>
        <p>푸터 연락처와 공식 이미지 자료를 운영자가 직접 반영합니다.</p>
    </div>
</section>

<section class="ss-section">
    <div class="ss-container ss-ops-shell">
        <?php if ($saved) { ?>
            <div class="ss-panel ss-save-notice" role="status">사이트 정보를 저장했습니다.</div>
        <?php } ?>

        <form class="ss-panel ss-site-settings-form" method="post" action="<?php echo sungsan_esc_href($settings_url); ?>" enctype="multipart/form-data">
            <input type="hidden" name="token" value="<?php echo get_text($token); ?>">

            <div class="ss-section-header">
                <h2>푸터 연락처</h2>
                <a class="ss-button secondary" href="<?php echo sungsan_esc_href(G5_URL.'/sungsan/ops.php'); ?>">운영 관리로 돌아가기</a>
            </div>

            <div class="ss-settings-grid">
                <label class="ss-field">
                    <span>이메일</span>
                    <input type="email" name="email" value="<?php echo get_text($current_footer['email']); ?>">
                </label>
                <label class="ss-field">
                    <span>주소</span>
                    <input type="text" name="address" value="<?php echo get_text($current_footer['address']); ?>">
                </label>
                <label class="ss-field">
                    <span>전화번호</span>
                    <input type="text" name="phone" value="<?php echo get_text($current_footer['phone']); ?>">
                </label>
                <label class="ss-field">
                    <span>전화 링크</span>
                    <input type="text" name="phone_href" value="<?php echo get_text($current_footer['phone_href']); ?>" placeholder="tel:0212345678">
                </label>
            </div>

            <div class="ss-section-header">
                <h2>공식 이미지 자료</h2>
                <p>이미지는 PNG, JPG, JPEG, WEBP 형식과 파일당 5MB 이하만 허용합니다.</p>
            </div>

            <div class="ss-settings-grid">
                <label class="ss-field">
                    <span>로고</span>
                    <input type="file" name="logo_url" accept=".png,.jpg,.jpeg,.webp">
                    <?php if ($current_assets['logo_url'] !== '') { ?><small><?php echo get_text($current_assets['logo_url']); ?></small><?php } ?>
                </label>
                <label class="ss-field">
                    <span>조직도 이미지</span>
                    <input type="file" name="org_chart_url" accept=".png,.jpg,.jpeg,.webp">
                    <?php if ($current_assets['org_chart_url'] !== '') { ?><small><?php echo get_text($current_assets['org_chart_url']); ?></small><?php } ?>
                </label>
                <label class="ss-field">
                    <span>성산회가 악보 이미지</span>
                    <input type="file" name="song_score_url" accept=".png,.jpg,.jpeg,.webp">
                    <?php if ($current_assets['song_score_url'] !== '') { ?><small><?php echo get_text($current_assets['song_score_url']); ?></small><?php } ?>
                </label>
            </div>

            <div class="ss-form-summary">
                저장하면 <code>data/sungsan.footer.php</code>와 <code>data/sungsan.assets.php</code>에 반영됩니다. 비어 있는 연락처는 공개 화면에 노출하지 않습니다.
            </div>

            <div class="ss-action-bar">
                <button class="ss-button" type="submit">저장</button>
            </div>
        </form>
    </div>
</section>
<?php
include_once G5_THEME_PATH.'/tail.php';
