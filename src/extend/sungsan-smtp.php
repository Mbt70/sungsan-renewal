<?php
if (!defined('_GNUBOARD_')) exit;

// 비밀번호 찾기 등 사이트 발송 메일이 스팸으로 분류되는 문제 해결.
// 원인: 웹호스팅 PHP mail()(qmail-inject) 발송은 DKIM 서명이 없어 네이버·지메일·대학 메일이 스팸 처리.
// 해결: Cafe24 인증 SMTP(smtp.cafe24.com)로 발송하면 Cafe24가 DKIM 서명을 붙여줘 받은편지함 도달률이 크게 오른다.
//
// 코어(lib/mailer.lib.php)는 send() 직전에 run_replace('mail_options', $mail, ...) 훅을 호출하므로,
// 코어를 수정하지 않고 여기서 PHPMailer 객체만 SMTP 모드로 바꾼다(그누보드 업데이트에 안전).
//
// 자격증명(메일함 비밀번호)은 코드/저장소에 두지 않는다. 웹루트 밖의 설정 파일에서 읽으며,
// 설정 파일이 없거나 불완전하면 아무 것도 바꾸지 않고 기존 방식(PHP mail)을 그대로 둔다(안전한 무전환).
// 설정 파일 양식: docs/operations/sungsan-smtp.config.sample.php

if (!function_exists('sungsan_smtp_load_config')) {
    function sungsan_smtp_load_config()
    {
        static $cache = null;
        if ($cache !== null) {
            return $cache;
        }
        $cache = false;

        $candidates = array();
        if (defined('SUNGSAN_SMTP_CONFIG')) {
            $candidates[] = SUNGSAN_SMTP_CONFIG;
        }
        // 웹루트(G5_PATH) 한 단계 위 — 운영(G5_PATH=.../www)에선 홈 디렉터리라 웹으로 노출되지 않음(권장).
        $candidates[] = dirname(G5_PATH).'/sungsan-smtp.config.php';
        // 스테이징(G5_PATH=.../www/staging)처럼 한 단계 더 깊을 때를 위한 공용 고정 경로.
        $candidates[] = '/home/hosting_users/iesungsan/sungsan-smtp.config.php';

        foreach ($candidates as $path) {
            if ($path && @is_file($path)) {
                $cfg = include $path;
                if (is_array($cfg) && !empty($cfg['host']) && !empty($cfg['user']) && !empty($cfg['pass'])) {
                    $cache = $cfg;
                    break;
                }
            }
        }

        return $cache;
    }
}

if (!function_exists('sungsan_smtp_mail_options')) {
    function sungsan_smtp_mail_options($mail)
    {
        // PHPMailer 객체가 아니면 손대지 않는다.
        if (!is_object($mail)) {
            return $mail;
        }

        $cfg = sungsan_smtp_load_config();
        if (!$cfg) {
            return $mail; // 설정 없음 → 기존 방식(PHP mail) 유지
        }

        $mail->isSMTP();
        // 실서비스 안전장치: SMTP 서버가 느리거나 막혀도 요청이 오래 멈추지 않게 짧은 타임아웃을 둔다.
        // 실패하면 코어 mailer 의 try/catch 가 잡아 로그만 남기고 사이트·페이지는 정상 동작한다.
        $mail->Timeout = 15;
        $mail->Host = $cfg['host'];
        $mail->SMTPAuth = true;
        $mail->Username = $cfg['user'];
        $mail->Password = $cfg['pass'];
        $mail->Port = !empty($cfg['port']) ? (int) $cfg['port'] : 465;
        $mail->SMTPSecure = isset($cfg['secure']) ? $cfg['secure'] : 'ssl';

        // 발신주소를 인증 계정과 맞춘다(많은 메일서버가 From != 인증계정 발송을 거부/스팸 처리).
        // 원래 발신주소가 다르면(예: 폼메일의 글쓴이) Reply-To 로 보존해 답장이 그쪽으로 가게 한다.
        $from = !empty($cfg['from']) ? $cfg['from'] : $cfg['user'];
        $orig_from = isset($mail->From) ? $mail->From : '';
        if ($orig_from && strcasecmp($orig_from, $from) !== 0) {
            $mail->addReplyTo($orig_from);
        }
        $mail->From = $from;
        $mail->Sender = $from; // envelope sender(Return-Path) 일치 → 반송 처리·정합성↑

        return $mail;
    }
}

add_replace('mail_options', 'sungsan_smtp_mail_options', defined('G5_HOOK_DEFAULT_PRIORITY') ? G5_HOOK_DEFAULT_PRIORITY : 8, 1);
