import { Client } from 'ssh2';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// 도메인 전환 파일 작업. action 인자로 분기.
//   copy    : www/gnuboard5 의 내용을 www 루트로 복사(원본 보존=롤백) + 루트의 설치/임포트 스크립트 비활성화
//   golive  : hosting_index.html 비활성화 → 루트(/)가 새 index.php 를 서빙(공개 전환 스위치)
//   stage   : 원본 www/gnuboard5 → www/staging 로 이동(스테이징 골격)
//   rollback: hosting_index.html 복구(공개 전환 되돌리기)

const action = process.argv[2] || 'status';
const HOME = '/home/hosting_users/iesungsan';
const WWW = `${HOME}/www`;
const BASE = `${WWW}/gnuboard5`;

const DISABLE = ['install', 'g4_import.php', 'g4_import_run.php', 'yc4_import.php', 'yc4_import_run.php', 'orderupgrade.php', 'cloudflare.check.php'];

function sshConnect() {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    conn.on('ready', () => resolve(conn)).on('error', reject).connect({
      host: process.env.CAFE24_HOST,
      port: parseInt(process.env.CAFE24_SSH_PORT || '22', 10),
      username: process.env.CAFE24_USER,
      password: process.env.CAFE24_PASSWORD,
      readyTimeout: 25000,
    });
  });
}
function exec(conn, cmd) {
  return new Promise((resolve, reject) => {
    conn.exec(cmd, (err, stream) => {
      if (err) return reject(err);
      let out = '', errout = '';
      stream.on('close', (code) => resolve({ code, out, errout }))
        .on('data', (d) => { out += d; }).stderr.on('data', (d) => { errout += d; });
    });
  });
}

async function main() {
  const conn = await sshConnect();
  try {
    if (action === 'status') {
      const r = await exec(conn, `echo '[www/]'; ls -la "${WWW}"; echo; echo '[index files]'; ls -la "${WWW}"/index.php "${WWW}"/hosting_index.html* "${WWW}"/data/dbconfig.php "${WWW}"/data/.htaccess "${WWW}"/.htaccess 2>/dev/null; echo; echo '[disk]'; du -sh "${WWW}" "${BASE}" 2>/dev/null`);
      console.log(r.out.trim());
    }

    if (action === 'copy') {
      // 1) 복사 전 안전 점검: 원본 존재 확인
      const chk = await exec(conn, `test -f "${BASE}/index.php" && echo OK || echo MISSING`);
      if (!chk.out.includes('OK')) { console.error('원본 gnuboard5/index.php 없음 — 중단'); process.exit(1); }
      // 2) 내용을 루트로 복사 (원본 디렉터리는 보존). 숨김파일 포함(/.)
      console.log('복사 시작: www/gnuboard5/. → www/ ...');
      const cp = await exec(conn, `cp -a "${BASE}/." "${WWW}/" 2>&1; echo "cp_exit:$?"`);
      console.log(cp.out.trim());
      // 3) 루트의 설치/임포트 스크립트 비활성화(보안)
      const dis = DISABLE.map(n => `if [ -e "${WWW}/${n}" ]; then mv "${WWW}/${n}" "${WWW}/${n}.disabled" && echo "disabled ${n}"; fi`).join('; ');
      const d = await exec(conn, dis);
      console.log(d.out.trim() || '(설치/임포트 스크립트 없음)');
      // 4) 검증
      const v = await exec(conn, `for f in index.php common.php config.php data/dbconfig.php data/.htaccess .htaccess adm/index.php theme/sungsan; do if [ -e "${WWW}/$f" ]; then echo "OK  $f"; else echo "!!  $f 없음"; fi; done; echo; echo '[루트 ls]'; ls "${WWW}"`);
      console.log('\n[검증]\n' + v.out.trim());
    }

    if (action === 'golive') {
      const r = await exec(conn, `if [ -e "${WWW}/hosting_index.html" ]; then mv "${WWW}/hosting_index.html" "${WWW}/hosting_index.html.disabled" && echo "hosting_index.html → .disabled (공개 전환됨)"; else echo "hosting_index.html 이미 없음/비활성"; fi; echo; echo '[현재 / 서빙 후보]'; ls -la "${WWW}"/index.php "${WWW}"/index.html "${WWW}"/hosting_index.html 2>/dev/null`);
      console.log(r.out.trim());
    }

    if (action === 'rollback') {
      const r = await exec(conn, `if [ -e "${WWW}/hosting_index.html.disabled" ]; then mv "${WWW}/hosting_index.html.disabled" "${WWW}/hosting_index.html" && echo "hosting_index.html 복구됨"; else echo "복구할 파일 없음"; fi`);
      console.log(r.out.trim());
    }

    if (action === 'clean-home') {
      // 안전 가드: www/home 이 잔재(hosting_users 만 있고 dbconfig 없음)인지 재확인 후에만 삭제.
      const guard = await exec(conn, `
        TOP=$(ls "${WWW}/home" 2>/dev/null)
        NEST="${WWW}/home/hosting_users/iesungsan/www/gnuboard5"
        if [ "$TOP" = "hosting_users" ] && [ ! -e "$NEST/data/dbconfig.php" ] && [ ! -e "$NEST/index.php" ]; then
          echo SAFE
        else
          echo "UNSAFE top=[$TOP]"
        fi
      `);
      if (!guard.out.includes('SAFE')) { console.error('가드 실패 — 예상과 다른 구조, 중단:', guard.out.trim()); process.exit(1); }
      const r = await exec(conn, `rm -rf "${WWW}/home" && echo 'www/home 삭제 완료'; echo '잔존 확인:'; ls -d "${WWW}/home" 2>/dev/null || echo '  (없음)'; echo '사이트 상태:'; curl -skS -o /dev/null -w '%{http_code}' https://iesungsan.or.kr/index.php`);
      console.log(r.out.trim());
    }

    if (action === 'inspect-home') {
      const r = await exec(conn, `
        echo '[www/home 최상위]'
        ls -la "${WWW}/home" 2>/dev/null
        echo
        echo '[중첩 경로 깊이 확인]'
        find "${WWW}/home" -maxdepth 6 -name index.php 2>/dev/null | head
        echo
        echo '[중첩 gnuboard 루트 내용(있으면)]'
        NEST="${WWW}/home/hosting_users/iesungsan/www/gnuboard5"
        ls "$NEST" 2>/dev/null | head -20
        echo
        echo '[크기]'
        du -sh "${WWW}/home" 2>/dev/null
        echo
        echo '[dbconfig 가 있나 = 별도 DB 연결하는 실사이트 복제본인지]'
        ls -la "$NEST/data/dbconfig.php" 2>/dev/null && echo 'dbconfig 있음(주의)' || echo 'dbconfig 없음'
        echo
        echo '[생성 시점 단서]'
        stat -c '%y %n' "${WWW}/home" 2>/dev/null
      `);
      console.log(r.out.trim());
    }

    if (action === 'cssver') {
      const r = await exec(conn, `grep -rEn "G5_CSS_VER|G5_JS_VER" "${WWW}" --include=*.php 2>/dev/null | grep -i "define" | grep -v "/staging/" | grep -v "/data/" | head`);
      console.log(r.out.trim() || '(못 찾음)');
    }

    if (action === 'cssver-bump') {
      const newver = process.argv[3] || '';
      if (!/^[0-9]{6,}$/.test(newver)) { console.error('새 버전(숫자)을 인자로 주세요. 예: node tools/cutover-files.mjs cssver-bump 2606191'); process.exit(1); }
      const target = process.argv[4] === 'staging' ? `${WWW}/staging` : WWW;
      const r = await exec(conn, `
        VF="${target}/extend/version.extend.php"
        cp "$VF" "$VF.bak.$(date +%Y%m%d%H%M)"
        sed -i "s/define('G5_CSS_VER',[^)]*)/define('G5_CSS_VER', '${newver}')/" "$VF"
        grep -n "G5_CSS_VER\\|G5_JS_VER" "$VF" | head
        echo '--- 사이트 상태 ---'
        curl -skS -o /dev/null -w '%{http_code}\\n' https://iesungsan.or.kr/index.php
      `);
      console.log(r.out.trim());
    }

    if (action === 'diag-header') {
      const T = `${WWW}/theme/sungsan`;
      const r = await exec(conn, `
        echo '[theme/sungsan head/tail 파일들]'
        ls -la "${T}"/head*.php "${T}"/tail*.php 2>/dev/null
        echo
        echo '[head.php 의 검색아이콘 처리]'
        grep -n 'ss-search-icon\\|sungsan_krds_icon\\|ss-account' "${T}/head.php" 2>/dev/null | head
        echo
        echo '[head.sub.php 존재시 검색아이콘 처리]'
        grep -n 'ss-search-icon\\|sungsan_krds_icon\\|ss-account' "${T}/head.sub.php" 2>/dev/null | head || echo '  head.sub.php 없음'
        echo
        echo '[G5 루트 head.php 의 검색아이콘]'
        grep -n 'ss-search-icon\\|sungsan_krds_icon' "${WWW}/head.php" 2>/dev/null | head
        echo '[G5 루트 head.sub.php 의 검색아이콘]'
        grep -n 'ss-search-icon\\|sungsan_krds_icon' "${WWW}/head.sub.php" 2>/dev/null | head
        echo '[로그인이 어떤 head 를 include 하는지]'
        grep -n "include.*head" "${WWW}/bbs/login.php" 2>/dev/null | head
        echo '[head.php 가 테마 head 를 부르는 분기]'
        grep -n "theme.*head\\|head.sub\\|G5_THEME" "${WWW}/head.php" 2>/dev/null | head
        echo
        echo '[빈 span ss-search-icon 마크업이 든 PHP 파일 전체 검색]'
        grep -rln 'span class="ss-search-icon"' "${WWW}" --include=*.php 2>/dev/null | head
        echo '[bbs/_head.sub.php 가 무엇을 include 하나]'
        grep -n "include\\|require\\|ss-search" "${WWW}/bbs/_head.sub.php" 2>/dev/null | head
      `);
      console.log(r.out.trim());
    }

    if (action === 'realcert') {
      const r = await exec(conn, `echo | openssl s_client -servername iesungsan.or.kr -connect iesungsan.or.kr:443 2>/dev/null | openssl x509 -noout -issuer -subject -dates 2>/dev/null || echo '조회 실패'`);
      console.log(r.out.trim());
    }

    if (action === 'protect-staging') {
      const SH = `${WWW}/staging/.htaccess`;
      const r = await exec(conn, `
        if grep -q 'X-Robots-Tag' "${SH}" 2>/dev/null; then
          echo 'noindex 이미 적용됨'
        else
          printf '\\n<IfModule mod_headers.c>\\n    Header always set X-Robots-Tag "noindex, nofollow"\\n</IfModule>\\n' >> "${SH}" && echo 'staging/.htaccess 에 noindex 추가'
        fi
        echo '--- 확인 ---'
        grep -n 'X-Robots-Tag' "${SH}"
      `);
      console.log(r.out.trim());
    }

    if (action === 'ssldiag') {
      const r = await exec(conn, `
        echo '[A] www/.htaccess 내용'
        cat "${WWW}/.htaccess" 2>/dev/null | head -40
        echo '--- https 강제 규칙 검색 ---'
        grep -ni 'https\\|RewriteCond\\|RewriteRule' "${WWW}/.htaccess" 2>/dev/null | head
        echo
        echo '[B] 기존 스테이징 경로 동작 (http→? )'
        curl -sS -o /dev/null -w '  /gnuboard5/ http=%{http_code} redirect=%{redirect_url}\\n' -H 'Host: iesungsan.or.kr' 'http://127.0.0.1/gnuboard5/index.php' 2>&1
        echo
        echo '[C] mycafe24 도메인 HTTPS'
        curl -skS -o /dev/null -w '  mycafe24 https=%{http_code} ssl_verify=%{ssl_verify_result}\\n' https://iesungsan.mycafe24.com/index.php 2>&1
        echo | openssl s_client -servername iesungsan.mycafe24.com -connect iesungsan.mycafe24.com:443 2>/dev/null | openssl x509 -noout -subject -dates 2>/dev/null || echo '  mycafe24 cert 조회 실패'
        echo
        echo '[D] iesungsan.or.kr:443 직접(SNI 일치)'
        echo | openssl s_client -servername iesungsan.or.kr -connect 127.0.0.1:443 2>&1 | grep -i 'subject\\|verify\\|alert\\|error' | head
        echo
        echo '[E] 가용 도메인/별칭 힌트(서버 환경)'
        ls -la "${HOME}" | head
      `);
      console.log(r.out.trim());
      if (r.errout.trim()) console.log('stderr:', r.errout.trim().split(/\r?\n/).slice(0,8).join('\n'));
    }

    if (action === 'verify') {
      // 서버 내부에서 앱·HTTPS 동작 점검 (TLS는 -k로 무시하고 응답 자체 확인 + 인증서 정보)
      const r = await exec(conn, `
        echo '[1] 앱 동작(로컬 http, Host 헤더로 vhost 지정)'
        curl -sS -o /dev/null -w 'index.php http_code=%{http_code}\\n' -H 'Host: iesungsan.or.kr' http://127.0.0.1/index.php 2>&1
        curl -sS -H 'Host: iesungsan.or.kr' http://127.0.0.1/index.php 2>&1 | grep -o '성산회' | head -1
        echo
        echo '[2] HTTPS 응답(-k 인증서 무시)'
        curl -skS -o /dev/null -w 'https code=%{http_code} ssl_verify=%{ssl_verify_result}\\n' https://iesungsan.or.kr/index.php 2>&1
        echo
        echo '[3] 인증서 정보'
        echo | openssl s_client -servername iesungsan.or.kr -connect iesungsan.or.kr:443 2>/dev/null | openssl x509 -noout -subject -issuer -dates 2>/dev/null || echo '  (openssl 인증서 조회 실패 — SSL 미구성 가능)'
        echo
        echo '[4] news 게시판'
        curl -sS -o /dev/null -w 'news http_code=%{http_code}\\n' -H 'Host: iesungsan.or.kr' 'http://127.0.0.1/bbs/board.php?bo_table=news' 2>&1
      `);
      console.log(r.out.trim());
      if (r.errout.trim()) console.log('stderr:', r.errout.trim().split(/\r?\n/).slice(0,8).join('\n'));
    }

    if (action === 'stage') {
      const chk = await exec(conn, `test -d "${WWW}/staging" && echo EXISTS || echo NO`);
      if (chk.out.includes('EXISTS')) { console.error('www/staging 이미 존재 — 중단(수동 확인 필요)'); process.exit(1); }
      const SDB = `${WWW}/staging/data/dbconfig.php`;
      const r = await exec(conn, `
        mv "${BASE}" "${WWW}/staging" && echo "gnuboard5 → staging 이동 완료"
        ${DISABLE.map(n => `if [ -e "${WWW}/staging/${n}" ]; then mv "${WWW}/staging/${n}" "${WWW}/staging/${n}.disabled"; fi`).join('\n        ')}
        echo
        echo '[dbconfig prefix 변경 전]'
        grep -n 'G5_TABLE_PREFIX' "${SDB}"
        sed -i "s/'G5_TABLE_PREFIX'[[:space:]]*,[[:space:]]*'g5_'/'G5_TABLE_PREFIX', 'gs_'/" "${SDB}"
        echo '[변경 후]'
        grep -n 'G5_TABLE_PREFIX' "${SDB}"
        echo
        echo '[staging 루트]'
        ls "${WWW}/staging" | head -40
      `);
      console.log(r.out.trim());
    }
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
