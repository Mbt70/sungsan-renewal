import { Client } from 'ssh2';
import dotenv from 'dotenv';
import { randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

dotenv.config({ path: '.env.local.env', quiet: true });

const targets = {
  staging: { root: 'www/staging', url: 'https://iesungsan.or.kr/staging' },
  production: { root: 'www', url: 'https://iesungsan.or.kr' },
};
const [targetName, ...options] = process.argv.slice(2);
const target = targets[targetName];
const checkOnly = options.includes('--check');
if (!target || options.some((option) => option !== '--check')) {
  throw new Error('Usage: node tools/deploy-sftp.mjs <staging|production> [--check]');
}

const hostKey = process.env.CAFE24_HOST_KEY_SHA256;
if (!process.env.CAFE24_HOST || !process.env.CAFE24_USER || !process.env.CAFE24_PASSWORD || !/^[a-f0-9]{64}$/i.test(hostKey || '')) {
  throw new Error('Cafe24 SFTP credentials and the verified SSH host key fingerprint are required.');
}

// Match the application overlay. Root configuration and the legacy archive are
// server-managed, so only application code and its assets are deployed here.
const mappings = [
  ['src/theme', 'theme'],
  ['src/skin', 'skin'],
  ['src/skin', 'mobile/skin'],
  ['src/extend', 'extend'],
  ['src/pages', 'sungsan'],
];
const staleFiles = ['theme/sungsan/head.sub.php', 'theme/sungsan/tail.sub.php'];

async function listFiles(source, destination) {
  const files = [];
  for (const entry of await readdir(source, { withFileTypes: true })) {
    const local = path.join(source, entry.name);
    const relative = path.posix.join(destination, entry.name);
    if (entry.isDirectory()) {
      files.push(...await listFiles(local, relative));
    } else if (entry.isFile()) {
      files.push({ relative, content: await readFile(local) });
    } else {
      throw new Error(`Unsupported deployment entry: ${local}`);
    }
  }
  return files;
}

const connection = new Client();
let sftp;
const call = (method, ...args) => new Promise((resolve, reject) => {
  sftp[method](...args, (error, value) => error ? reject(error) : resolve(value));
});

async function connect() {
  await new Promise((resolve, reject) => {
    connection.once('ready', resolve).once('error', reject).connect({
      host: process.env.CAFE24_HOST,
      port: Number(process.env.CAFE24_SSH_PORT || 22),
      username: process.env.CAFE24_USER,
      password: process.env.CAFE24_PASSWORD,
      hostHash: 'sha256',
      hostVerifier: (fingerprint) => fingerprint === hostKey.toLowerCase(),
      readyTimeout: 25_000,
      keepaliveInterval: 10_000,
    });
  });
  sftp = await new Promise((resolve, reject) => {
    connection.sftp((error, session) => error ? reject(error) : resolve(session));
  });
}

async function existingFile(remote) {
  try {
    const attrs = await call('lstat', remote);
    if (!attrs.isFile()) throw new Error(`Not a regular file: ${remote}`);
    return { content: await call('readFile', remote), mode: attrs.mode & 0o777 };
  } catch (error) {
    if (error.code === 2) return null;
    throw error;
  }
}

async function ensureDirectory(directory) {
  if (directory === '.' || directory === '/') return;
  try {
    const attrs = await call('lstat', directory);
    if (!attrs.isDirectory()) throw new Error(`Not a directory: ${directory}`);
  } catch (error) {
    if (error.code !== 2) throw error;
    await ensureDirectory(path.posix.dirname(directory));
    await call('mkdir', directory, { mode: 0o755 });
  }
}

async function replace(remote, content, mode = 0o644) {
  await ensureDirectory(path.posix.dirname(remote));
  const temporary = `${remote}.deploy-${randomUUID()}`;
  try {
    await call('writeFile', temporary, content, { mode });
    await call('chmod', temporary, mode);
    await call('ext_openssh_rename', temporary, remote);
  } finally {
    try {
      await call('unlink', temporary);
    } catch (error) {
      if (error.code !== 2) throw error;
    }
  }
}

async function smokeCheck() {
  for (const route of ['/', '/bbs/board.php?bo_table=news', '/bbs/login.php', '/bbs/register.php']) {
    const response = await fetch(target.url + route, { signal: AbortSignal.timeout(20_000) });
    const body = await response.text();
    if (!response.ok || !body.includes('성산회') || !body.includes('theme/sungsan') || /(?:Fatal error|Parse error|Uncaught (?:Error|Exception))/.test(body)) {
      throw new Error(`Site verification failed: ${route} (HTTP ${response.status})`);
    }
    console.log(`Verified ${route}: HTTP ${response.status}`);
  }
}

async function deploy() {
  // A pre-existing GnuBoard installation is required; the database config is
  // checked for existence only, and its contents are never read or replaced.
  const config = await call('stat', `${target.root}/data/dbconfig.php`);
  if (!config.isFile()) throw new Error('GnuBoard installation was not found.');

  const files = (await Promise.all(mappings.map(([source, destination]) => listFiles(source, destination)))).flat();
  files.push({ relative: 'head.sub.php', content: await readFile('src/head.sub.php') });
  files.push(...staleFiles.map((relative) => ({ relative, content: null })));
  const changes = [];
  for (const file of files) {
    const remote = `${target.root}/${file.relative}`;
    const previous = await existingFile(remote);
    if (file.content ? previous?.content.equals(file.content) : !previous) continue;
    changes.push({ ...file, remote, previous });
  }
  console.log(`${targetName}: ${changes.length} of ${files.length} files need updating.`);
  if (checkOnly) return;

  const backup = `sungsan-code-backups/${targetName}-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID()}`;
  if (changes.length) {
    await ensureDirectory(backup);
    for (const change of changes) {
      if (change.previous) {
        await replace(`${backup}/${change.relative}`, change.previous.content, 0o600);
      }
    }
    await replace(`${backup}/manifest.json`, Buffer.from(JSON.stringify(changes.map(({ relative, previous }) => ({ relative, existed: Boolean(previous), mode: previous?.mode })), null, 2)), 0o600);
    console.log(`Rollback backup saved outside web root: ${backup}`);
  }

  const applied = [];
  try {
    for (const change of changes) {
      applied.push(change);
      if (change.content) {
        await replace(change.remote, change.content, change.previous?.mode);
        const uploaded = await existingFile(change.remote);
        if (!uploaded?.content.equals(change.content)) throw new Error(`Upload verification failed: ${change.relative}`);
      } else {
        await call('unlink', change.remote);
      }
      console.log(`Updated ${change.relative}`);
    }
    await smokeCheck();
  } catch (error) {
    for (const change of applied.reverse()) {
      if (change.previous) {
        await replace(change.remote, change.previous.content, change.previous.mode);
      } else if (await existingFile(change.remote)) {
        await call('unlink', change.remote);
      }
    }
    throw error;
  }
}

try {
  await connect();
  await deploy();
} finally {
  connection.end();
}
