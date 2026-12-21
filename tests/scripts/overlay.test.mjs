import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';

describe('overlay script', () => {
  it('copies custom skins to pc and mobile GnuBoard skin paths', () => {
    const source = readFileSync(path.join(process.cwd(), 'scripts', 'overlay.ps1'), 'utf8');

    assert.match(source, /From = "skin"; To = "skin"/);
    assert.match(source, /From = "skin\\board"; To = "mobile\\skin\\board"/);
    assert.match(source, /From = "skin\\member"; To = "mobile\\skin\\member"/);
    assert.match(source, /From = "skin\\latest"; To = "mobile\\skin\\latest"/);
    assert.match(source, /From = "skin\\search"; To = "mobile\\skin\\search"/);
  });

  it('removes stale theme entrypoint files that would bypass the shared core head and tail', () => {
    const source = readFileSync(path.join(process.cwd(), 'scripts', 'overlay.ps1'), 'utf8');

    assert.match(source, /\$staleThemeEntryPoints = @\(/);
    assert.match(source, /"theme\\sungsan\\head\.sub\.php"/);
    assert.match(source, /"theme\\sungsan\\tail\.sub\.php"/);
    assert.match(source, /Remove-Item -LiteralPath \$stalePath -Force/);
  });

  it('copies the root security htaccess overlay into the GnuBoard install', () => {
    const source = readFileSync(path.join(process.cwd(), 'scripts', 'overlay.ps1'), 'utf8');
    const htaccess = readFileSync(path.join(process.cwd(), 'src', '.htaccess'), 'utf8');

    assert.match(source, /\$rootFiles = @\(/);
    assert.match(source, /"\.htaccess"/);
    assert.match(source, /Copy-Item -LiteralPath \$from -Destination \$to -Force/);
    assert.match(htaccess, /RewriteCond %\{HTTPS\} !=on/);
    assert.match(htaccess, /Strict-Transport-Security/);
    assert.match(htaccess, /Content-Security-Policy/);
    assert.match(htaccess, /X-Frame-Options/);
    assert.match(htaccess, /X-Content-Type-Options/);
  });
});
