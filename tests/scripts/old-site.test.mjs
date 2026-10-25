import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const read = (rel) => readFileSync(path.join(process.cwd(), rel), 'utf8');

describe('old homepage archive (/old)', () => {
  it('blanks legacy member personal data before the DB leaves this machine', () => {
    const source = read('tools/old-site/build-db.mjs');

    for (const column of ['mb_password', 'mb_jumin', 'mb_hp', 'mb_tel', 'mb_addr1', 'mb_email', 'mb_password_a']) {
      assert.match(source, new RegExp(`'${column}'`));
    }
    assert.match(source, /wr_password='', wr_ip='', wr_email=''/);
    assert.match(source, /'g4_memo'/, 'private messages are imported as empty tables');
    assert.match(source, /회원 개인정보가 남아있습니다/, 'build fails if any PII row survives');
  });

  it('never ships admin, installer, DB backups or the legacy DB password', () => {
    const source = read('tools/old-site/build-site.mjs');

    assert.match(source, /\^\(adm\|install\|convert\)\\\//);
    assert.match(source, /data\\\/\(dbbackup\|session\|log/);
    assert.match(source, /dbconfig/);
    assert.match(source, /include dirname\(__DIR__\) \. '\/data\/dbconfig\.php'/, 'reuses the live site config instead of storing a password');
  });

  it('keeps the archive read-only', () => {
    const shim = read('tools/old-site/_g4compat.php');

    assert.match(shim, /\$g4c_method !== 'GET' && \$g4c_method !== 'HEAD'/);
    assert.match(shim, /write\|delete\|login\|logout\|register\|password/);
  });

  it('gates the one-time deploy helper and limits SQL to legacy tables', () => {
    const source = read('tools/old-site/deploy.mjs');

    assert.match(source, /hash_equals\('\$\{token\}'/);
    assert.match(source, /g4_\[a-z0-9_\]\+\|ZOTTA_POPUP/);
    assert.match(source, /Require valid-user/);
    assert.match(source, /client\.remove\(`\$\{BASE\}\/\$\{helperName\}`\)/, 'helper is always removed');
  });
});
