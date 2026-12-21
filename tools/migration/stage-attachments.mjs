import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const LEGACY_PREFIX = '/renewal/data/file/';

export function sourceRelativePath(sourcePath) {
  const normalized = String(sourcePath || '').replaceAll('\\', '/');

  if (!normalized.startsWith(LEGACY_PREFIX)) {
    throw new Error(`Unsupported source path: ${sourcePath}`);
  }

  return normalized.slice(LEGACY_PREFIX.length);
}

export async function resolveSourceFile(legacyRoot, sourcePath) {
  const relative = sourceRelativePath(sourcePath);
  const candidates = [
    path.join(legacyRoot, relative),
    path.join(legacyRoot, 'renewal', 'data', 'file', relative),
  ];

  for (const candidate of candidates) {
    try {
      const stat = await fs.stat(candidate);
      if (stat.isFile()) {
        return candidate;
      }
    } catch {
      // Try next candidate.
    }
  }

  return null;
}

export async function stageAttachments({ planPath, legacyRoot, uploadRoot, copy = false }) {
  const plan = JSON.parse(await fs.readFile(planPath, 'utf8'));
  const records = Array.isArray(plan.copyRecords) ? plan.copyRecords : [];
  const missing = [];
  const staged = [];

  for (const record of records) {
    const source = await resolveSourceFile(legacyRoot, record.sourcePath);
    const target = path.join(uploadRoot, String(record.targetPath || '').replaceAll('/', path.sep));

    if (!source) {
      missing.push({
        sourcePath: record.sourcePath,
        targetPath: record.targetPath,
      });
      continue;
    }

    staged.push({
      source,
      target,
      targetPath: record.targetPath,
    });

    if (copy) {
      await fs.mkdir(path.dirname(target), { recursive: true });
      await fs.copyFile(source, target);
    }
  }

  return {
    total: records.length,
    staged: staged.length,
    missing,
    copied: copy ? staged.length : 0,
    blocked: Array.isArray(plan.blockedRecords) ? plan.blockedRecords.length : 0,
  };
}

function parseArgs(argv) {
  const copy = argv.includes('--copy');
  const positional = argv.filter((arg) => arg !== '--copy');

  if (positional.length !== 3) {
    throw new Error('Usage: node tools/migration/stage-attachments.mjs <attachment-copy-plan.json> <legacy-root-or-renewal-data-file> <upload-root> [--copy]');
  }

  return {
    planPath: positional[0],
    legacyRoot: positional[1],
    uploadRoot: positional[2],
    copy,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await stageAttachments(parseArgs(process.argv.slice(2)));

    console.log(JSON.stringify({
      total: result.total,
      staged: result.staged,
      copied: result.copied,
      missing: result.missing.length,
      blocked: result.blocked,
      firstMissing: result.missing.slice(0, 20),
    }, null, 2));

    if (result.missing.length > 0) {
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
