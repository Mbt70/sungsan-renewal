import * as ftp from 'basic-ftp';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';

dotenv.config({ path: '.env.local.env' });

// Uploads a locally staged `data/file/<board>/` tree to the GnuBoard5 install on Cafe24.
// Usage: node tools/migration/upload-attachments.mjs <local-upload-root> [remote-base] [--dry-run]
//   <local-upload-root> contains data/file/news/* and data/file/free/*
//   [remote-base] defaults to CAFE24_REMOTE_PATH or /www/gnuboard5

async function countFiles(dir) {
  let count = 0;
  let bytes = 0;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return { count, bytes };
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = await countFiles(full);
      count += sub.count;
      bytes += sub.bytes;
    } else {
      count += 1;
      bytes += (await fs.stat(full)).size;
    }
  }
  return { count, bytes };
}

async function main() {
  const localRoot = process.argv[2];
  // FTP login chroots to the account; the proven FTP-relative install path is /www/gnuboard5.
  // (CAFE24_REMOTE_PATH holds the absolute server/SSH path, which does not resolve over FTP.)
  const remoteBase = (process.argv[3] && !process.argv[3].startsWith('--'))
    ? process.argv[3]
    : '/www/gnuboard5';
  const dryRun = process.argv.includes('--dry-run');

  if (!localRoot) {
    console.error('Usage: node tools/migration/upload-attachments.mjs <local-upload-root> [remote-base] [--dry-run]');
    process.exit(1);
  }

  for (const board of ['news', 'free']) {
    const dir = path.join(localRoot, 'data', 'file', board);
    const { count, bytes } = await countFiles(dir);
    console.log(`  local data/file/${board}: ${count} files, ${(bytes / 1e6).toFixed(1)}MB`);
  }
  console.log(`  remote base: ${remoteBase}`);

  if (dryRun) {
    console.log('Dry run — no upload performed.');
    return;
  }

  const client = new ftp.Client(0);
  client.ftp.verbose = false;
  try {
    await client.access({
      host: process.env.CAFE24_HOST,
      user: process.env.CAFE24_USER,
      password: process.env.CAFE24_PASSWORD,
      port: parseInt(process.env.CAFE24_FTP_PORT || '21', 10),
      secure: false,
    });
    console.log('Connected to FTP.');

    for (const board of ['news', 'free']) {
      const localDir = path.join(localRoot, 'data', 'file', board);
      try {
        await fs.access(localDir);
      } catch {
        console.log(`  skip ${board}: no local dir`);
        continue;
      }
      const remoteDir = `${remoteBase}/data/file/${board}`;
      await client.ensureDir(remoteDir);
      console.log(`Uploading -> ${remoteDir} ...`);
      let done = 0;
      client.trackProgress((info) => {
        if (info.type === 'upload' && info.name) {
          done += 1;
          if (done % 100 === 0) console.log(`    ${done} files...`);
        }
      });
      await client.uploadFromDir(localDir, remoteDir);
      client.trackProgress();
      console.log(`  ${board} done.`);
    }

    console.log('Attachment upload completed.');
  } catch (err) {
    console.error('FTP upload failed:', err.message);
    process.exit(1);
  } finally {
    client.close();
  }
}

main();
