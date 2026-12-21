<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

if (!function_exists('sungsan_reject_blocked_uploads')) {
    alert('첨부 파일 보안 검사를 확인할 수 없습니다.');
}

if (!function_exists('sungsan_preserve_news_migration_fields')) {
    alert('이전 검토 정보를 확인할 수 없습니다.');
}

if (!function_exists('sungsan_normalize_free_write_fields')) {
    alert('공개 범위 정보를 확인할 수 없습니다.');
}

// 수정 시 마이그레이션·검토 필드(wr_5~wr_8)를 기존 값으로 보존한 뒤 공개 범위를 정규화한다.
sungsan_preserve_news_migration_fields();
sungsan_normalize_free_write_fields();
sungsan_reject_blocked_uploads($_FILES);
