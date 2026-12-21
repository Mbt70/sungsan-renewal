<?php
// ───────────────────────────────────────────────────────────────────────────
// 성산회 메일 SMTP 설정 (양식)
//
// 목적: 비밀번호 찾기 등 사이트 메일이 스팸으로 가지 않도록 Cafe24 인증 SMTP로 발송한다.
//
// 사용법:
//   1) 이 파일을 sungsan-smtp.config.php 로 복사한다.
//   2) 'pass' 에 Cafe24에서 만든 webmaster@iesungsan.or.kr 메일함 비밀번호를 직접 입력한다.
//   3) FTP로 접속해 **www 폴더와 같은 위치(한 단계 위, 웹루트 밖)** 에 올린다.
//      예: /home/hosting_users/iesungsan/sungsan-smtp.config.php  (www 폴더 옆)
//      → 웹으로 직접 열리지 않는 곳이라 비밀번호가 노출되지 않는다.
//   4) 파일을 올리면 extend/sungsan-smtp.php 가 자동으로 SMTP 발송으로 전환한다.
//      (이 파일이 없으면 기존 방식으로 동작하므로 올리기 전까지는 아무 변화 없음)
//
// 주의: 비밀번호가 들어가므로 이 실제 파일(sungsan-smtp.config.php)은 절대 git/공개 위치에 두지 말 것.
// ───────────────────────────────────────────────────────────────────────────
if (!defined('_GNUBOARD_')) exit; // 직접 접근 차단(방어용)

return array(
    'host'   => 'smtp.cafe24.com',           // Cafe24 SMTP 서버
    'port'   => 465,                          // 465=SSL(권장), 587=TLS
    'secure' => 'ssl',                        // 'ssl'(465) 또는 'tls'(587)
    'user'   => 'webmaster@iesungsan.or.kr',  // 만든 메일함 주소(=인증 계정)
    'pass'   => 'PUT-MAILBOX-PASSWORD-HERE',  // ← 메일함 비밀번호를 직접 입력
    'from'   => 'webmaster@iesungsan.or.kr',  // 발신주소(인증 계정과 동일 권장)
);
