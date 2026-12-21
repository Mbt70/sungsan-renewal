import fs from 'node:fs/promises';

// Classifies review-flagged posts by personal-information risk to speed operator triage.
// Read-only analysis; makes no changes to the site.

const IN = 'migration-data/review-flagged.json';
const CSV = 'migration-data/review-triage.csv';

function stripHtml(s) {
  return String(s || '')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&[a-z]+;/gi, ' ');
}

function analyze(post) {
  const text = stripHtml(post.wr_content);
  const subject = String(post.wr_subject || '');

  const phones = (text.match(/01[016-9][-)\s.]?\d{3,4}[-\s.]?\d{4}|0\d{1,2}[-)\s.]?\d{3,4}[-\s.]?\d{4}/g) || []);
  const jumin = (text.match(/\b\d{6}[-\s]?[1-4]\d{6}\b/g) || []);
  const emails = (text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) || []);
  const addresses = (text.match(/(서울|부산|대구|인천|광주|대전|울산|경기|강원|충북|충남|전북|전남|경북|경남|제주|세종)[^\n]{0,30}?(시|군|구)[^\n]{0,30}?(동|로|길|번지|아파트)/g) || []);
  const dirKeyword = /(명단|주소록|연락처|회원명부|비상연락|동문\s*명부|임원\s*명단|회비\s*납부)/.test(subject + ' ' + text.slice(0, 200));

  let tier = 'LOW';
  const reasons = [];
  if (jumin.length) { tier = 'HIGH'; reasons.push(`주민번호 ${jumin.length}`); }
  if (phones.length >= 5 || emails.length >= 5) { tier = 'HIGH'; reasons.push(`연락처 다수(전화${phones.length}/이메일${emails.length})`); }
  if (dirKeyword) { tier = 'HIGH'; reasons.push('명단/주소록 키워드'); }
  if (tier !== 'HIGH') {
    if (phones.length || emails.length || addresses.length) {
      tier = 'MEDIUM';
      if (phones.length) reasons.push(`전화 ${phones.length}`);
      if (emails.length) reasons.push(`이메일 ${emails.length}`);
      if (addresses.length) reasons.push(`주소 ${addresses.length}`);
    }
  }
  if (!reasons.length) reasons.push('PII 신호 없음(오탐 가능)');

  return { tier, reasons, phones: phones.length, emails: emails.length, jumin: jumin.length, addresses: addresses.length, len: text.length };
}

function csvCell(s) {
  const v = String(s ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ');
  return `"${v}"`;
}

async function loadAttachmentIndex() {
  // Map of "board:wr_id" -> {files, blocked} so we can flag posts whose PII may sit in an
  // attachment (e.g. a 주소록.xls) rather than the post body.
  const idx = new Map();
  try {
    const plan = JSON.parse(await fs.readFile('migration-data/output/attachment-copy-plan.json', 'utf8'));
    for (const r of plan.copyRecords || []) {
      const k = `${r.targetBoard}:${r.targetPostId}`;
      if (!idx.has(k)) idx.set(k, { files: 0, blocked: 0 });
      idx.get(k).files++;
    }
    for (const r of plan.blockedRecords || []) {
      const k = `${r.targetBoard}:${r.targetPostId}`;
      if (!idx.has(k)) idx.set(k, { files: 0, blocked: 0 });
      idx.get(k).blocked++;
    }
  } catch { /* plan optional */ }
  return idx;
}

async function main() {
  const posts = JSON.parse(await fs.readFile(IN, 'utf8'));
  const attIdx = await loadAttachmentIndex();
  const rows = posts.map((p) => {
    const a = analyze(p);
    const att = attIdx.get(`${p.bo_table}:${p.wr_id}`) || { files: 0, blocked: 0 };
    a.attachments = att.files + att.blocked;
    if (a.tier === 'LOW' && a.attachments === 0) a.publishSafe = true;
    return { ...p, _a: a };
  });

  const byTier = { HIGH: [], MEDIUM: [], LOW: [] };
  for (const r of rows) byTier[r._a.tier].push(r);
  const byBoard = {};
  for (const r of rows) { const k = `${r.bo_table}/${r.wr_5}`; byBoard[k] = (byBoard[k] || 0) + 1; }

  console.log(`=== 검토 대기 글 분류 (총 ${rows.length}건) ===\n`);
  const publishSafe = rows.filter((r) => r._a.publishSafe);
  const lowWithAtt = byTier.LOW.filter((r) => r._a.attachments > 0);
  console.log(`위험도:`);
  console.log(`  HIGH(개인정보 강함, 비공개 유지 권장): ${byTier.HIGH.length}`);
  console.log(`  MEDIUM(일부 신호, 확인 권장):         ${byTier.MEDIUM.length}`);
  console.log(`  LOW(본문 신호 없음):                 ${byTier.LOW.length}`);
  console.log(`    └ 첨부 없음 = 공개 안전 후보:       ${publishSafe.length}`);
  console.log(`    └ 첨부 있음(첨부 확인 필요):         ${lowWithAtt.length}`);
  console.log(`\n원본 게시판별:`);
  for (const [k, v] of Object.entries(byBoard).sort((a, b) => b[1] - a[1])) console.log(`  ${k}: ${v}`);

  for (const tier of ['HIGH', 'MEDIUM']) {
    if (!byTier[tier].length) continue;
    console.log(`\n--- ${tier} (${byTier[tier].length}) ---`);
    for (const r of byTier[tier].slice(0, 40)) {
      console.log(`  [${r.bo_table} #${r.wr_id}] ${String(r.wr_subject).slice(0, 40)}  ·  ${r._a.reasons.join(', ')}`);
    }
    if (byTier[tier].length > 40) console.log(`  ... 외 ${byTier[tier].length - 40}건 (CSV 참고)`);
  }

  // CSV for the operator
  const header = ['bo_table', 'wr_id', 'legacy_board', 'datetime', 'tier', 'reasons', 'phones', 'emails', 'jumin', 'addresses', 'subject'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push([
      r.bo_table, r.wr_id, r.wr_5, r.wr_datetime, r._a.tier,
      csvCell(r._a.reasons.join('; ')), r._a.phones, r._a.emails, r._a.jumin, r._a.addresses,
      csvCell(r.wr_subject),
    ].join(','));
  }
  await fs.writeFile(CSV, '﻿' + lines.join('\n'), 'utf8');
  console.log(`\nCSV: ${CSV} (Excel에서 열어 글별 판단 가능)`);
}

main().catch((e) => { console.error(e); process.exit(1); });
