import { Client } from 'ssh2';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

const HOME = '/home/hosting_users/iesungsan';
const FILE = `${HOME}/backups/sungsan-db-20260617.sql.gz`;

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
    const r = await exec(conn, `
      echo "gzip integrity:"; gzip -t "${FILE}" && echo "  OK"
      echo "uncompressed size:"; gzip -dc "${FILE}" | wc -c
      echo "CREATE TABLE count:"; gzip -dc "${FILE}" | grep -c 'CREATE TABLE'
      echo "INSERT count:"; gzip -dc "${FILE}" | grep -c 'INSERT INTO'
      echo "g5_member / g5_board / write_news / write_free present:"
      gzip -dc "${FILE}" | grep -oE 'CREATE TABLE \\\`(g5_member|g5_board|g5_write_news|g5_write_free|g5_board_file)\\\`' | sort -u
    `);
    console.log(r.out.trim());
    if (r.errout.trim()) console.log('stderr:', r.errout.trim());
  } finally {
    conn.end();
  }
}
main().catch((e) => { console.error('ERROR:', e.message); process.exit(1); });
