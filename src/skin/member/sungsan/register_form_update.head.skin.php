<?php
if (!defined('_GNUBOARD_')) {
    exit;
}

if (!isset($w) || $w === '') {
    alert('회원 가입은 사무국을 통해 등록됩니다. 가입이 필요하면 사무국에 문의해 주세요.', G5_URL);
}
