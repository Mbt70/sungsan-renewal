import { Client } from 'ssh2';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

const HOME = '/home/hosting_users/iesungsan';
const BASE = `${HOME}/www/gnuboard5`;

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
    console.log('=== login_password_check() 전문 ===');
    const a = await exec(conn, `sed -n '4066,4140p' "${BASE}/lib/common.lib.php"`);
    console.log(a.out.trim());

    console.log('\n=== 실제 로그인 처리(bbs/login_check.php)에서 비번 검증 호출부 ===');
    const b = await exec(conn, `grep -n -B2 -A4 'login_password_check\\|mb_password\\|exists_member_token' "${BASE}/bbs/login_check.php" | head -40`);
    console.log(b.out.trim() || '(없음)');

    console.log('\n=== validate_password / get_encrypt_string ===');
    const c = await exec(conn, `grep -n -A 12 'function validate_password\\|function get_encrypt_string' "${BASE}/lib/common.lib.php" | head -40`);
    console.log(c.out.trim() || '(없음)');
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
