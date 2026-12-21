import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

import {
  resolveSourceFile,
  sourceRelativePath,
  stageAttachments,
} from '../../tools/migration/stage-attachments.mjs';

test('sourceRelativePath only accepts legacy renewal attachment paths', () => {
  assert.equal(
    sourceRelativePath('/renewal/data/file/z4_1/photo.jpg'),
    'z4_1/photo.jpg',
  );
  assert.throws(() => sourceRelativePath('/etc/passwd'), /Unsupported source path/);
});

test('stageAttachments copies upload-ready files and reports missing sources', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'sungsan-attachments-'));
  const legacyRoot = path.join(root, 'backup');
  const uploadRoot = path.join(root, 'upload');
  const planPath = path.join(root, 'attachment-copy-plan.json');
  const sourceFile = path.join(legacyRoot, 'renewal', 'data', 'file', 'z4_1', 'photo.jpg');

  await fs.mkdir(path.dirname(sourceFile), { recursive: true });
  await fs.writeFile(sourceFile, 'image-bytes');
  await fs.writeFile(planPath, JSON.stringify({
    copyRecords: [
      {
        sourcePath: '/renewal/data/file/z4_1/photo.jpg',
        targetPath: 'data/file/news/z4_1_1_photo.jpg',
      },
      {
        sourcePath: '/renewal/data/file/z4_1/missing.jpg',
        targetPath: 'data/file/news/z4_1_1_missing.jpg',
      },
    ],
    blockedRecords: [{ sourcePath: '/renewal/data/file/z4_1/script.php' }],
  }));

  assert.equal(await resolveSourceFile(legacyRoot, '/renewal/data/file/z4_1/photo.jpg'), sourceFile);

  const result = await stageAttachments({
    planPath,
    legacyRoot,
    uploadRoot,
    copy: true,
  });

  assert.equal(result.total, 2);
  assert.equal(result.staged, 1);
  assert.equal(result.copied, 1);
  assert.equal(result.blocked, 1);
  assert.equal(result.missing.length, 1);
  assert.equal(
    await fs.readFile(path.join(uploadRoot, 'data', 'file', 'news', 'z4_1_1_photo.jpg'), 'utf8'),
    'image-bytes',
  );
});
