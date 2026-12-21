import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildBoardFileInsertSql,
  buildAttachmentCopyPlan,
} from '../../tools/migration/file-plan.mjs';

describe('legacy attachment migration plan', () => {
  it('plans copy records and board_file inserts for imported posts', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z1_1',
      legacyPostId: '579',
      targetBoard: 'news',
      targetPostId: '42',
      files: [
        {
          bf_no: '0',
          bf_source: "총회 자료's.pdf",
          bf_file: '../danger.pdf',
          bf_filesize: '12345',
          bf_width: '0',
          bf_height: '0',
          bf_type: '0',
          bf_datetime: '2024-01-02 03:04:05',
        },
      ],
    });

    assert.deepEqual(plan.copyRecords, [
      {
        sourcePath: '/renewal/data/file/z1_1/danger.pdf',
        targetPath: 'data/file/news/z1_1_579_danger.pdf',
        legacyBoard: 'z1_1',
        legacyPostId: 579,
        targetBoard: 'news',
        targetPostId: 42,
        sourceFile: 'danger.pdf',
        targetFile: 'z1_1_579_danger.pdf',
      },
    ]);

    assert.equal(plan.fileRows[0].bo_table, 'news');
    assert.equal(plan.fileRows[0].wr_id, 42);
    assert.equal(plan.fileRows[0].bf_source, "총회 자료's.pdf");
    assert.equal(plan.fileRows[0].bf_file, 'z1_1_579_danger.pdf');
  });

  it('skips excluded and intro targets', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z6_2',
      legacyPostId: '1',
      targetBoard: 'exclude',
      targetPostId: '',
      files: [{ bf_no: '0', bf_file: 'member.xls' }],
    });

    assert.deepEqual(plan.copyRecords, []);
    assert.deepEqual(plan.fileRows, []);
  });

  it('blocks executable or browser-active attachment extensions for review', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_4',
      legacyPostId: '88',
      targetBoard: 'news',
      targetPostId: '99',
      files: [
        { bf_no: '0', bf_file: 'minutes.pdf' },
        { bf_no: '1', bf_file: 'shell.php' },
        { bf_no: '2', bf_file: 'shell.php7' },
        { bf_no: '3', bf_file: 'shell.php8' },
        { bf_no: '4', bf_file: 'legacy.HTML' },
        { bf_no: '5', bf_file: 'script.js' },
        { bf_no: '6', bf_file: 'diagram.svg' },
      ],
    });

    assert.deepEqual(plan.copyRecords.map((record) => record.sourceFile), ['minutes.pdf']);
    assert.deepEqual(plan.fileRows.map((row) => row.bf_file), ['z5_4_88_minutes.pdf']);
    assert.deepEqual(
      plan.blockedRecords.map((record) => ({
        sourceFile: record.sourceFile,
        reason: record.reason,
      })),
      [
        { sourceFile: 'shell.php', reason: 'blocked-extension' },
        { sourceFile: 'shell.php7', reason: 'blocked-extension' },
        { sourceFile: 'shell.php8', reason: 'blocked-extension' },
        { sourceFile: 'legacy.HTML', reason: 'blocked-extension' },
        { sourceFile: 'script.js', reason: 'blocked-extension' },
        { sourceFile: 'diagram.svg', reason: 'blocked-extension' },
      ],
    );
  });

  it('blocks multi-extension and server config attachment filenames for review', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_4',
      legacyPostId: '89',
      targetBoard: 'news',
      targetPostId: '100',
      files: [
        { bf_no: '0', bf_file: 'report.docx' },
        { bf_no: '1', bf_file: 'shell.php.jpg' },
        { bf_no: '2', bf_file: '.htaccess' },
        { bf_no: '3', bf_file: '.user.ini' },
      ],
    });

    assert.deepEqual(plan.copyRecords.map((record) => record.sourceFile), ['report.docx']);
    assert.deepEqual(
      plan.blockedRecords.map((record) => ({
        sourceFile: record.sourceFile,
        extension: record.extension,
        reason: record.reason,
      })),
      [
        { sourceFile: 'shell.php.jpg', extension: 'php', reason: 'blocked-extension' },
        { sourceFile: '.htaccess', extension: 'htaccess', reason: 'blocked-extension' },
        { sourceFile: '.user.ini', extension: 'user.ini', reason: 'blocked-extension' },
      ],
    );
  });

  it('blocks attachments outside the board upload allow list for review', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_4',
      legacyPostId: '90',
      targetBoard: 'news',
      targetPostId: '101',
      files: [
        { bf_no: '0', bf_file: 'notice.pdf' },
        { bf_no: '1', bf_file: 'archive.zip' },
        { bf_no: '2', bf_file: 'backup.7z' },
        { bf_no: '3', bf_file: 'README' },
      ],
    });

    // zip은 다운로드 전용 정적 포맷이라 이관 허용(검수: 자료실 손실 방지). 7z·확장자 없는 파일은 계속 차단.
    assert.deepEqual(plan.copyRecords.map((record) => record.sourceFile), ['notice.pdf', 'archive.zip']);
    assert.deepEqual(
      plan.blockedRecords.map((record) => ({
        sourceFile: record.sourceFile,
        extension: record.extension,
        reason: record.reason,
      })),
      [
        { sourceFile: 'backup.7z', extension: '7z', reason: 'unsupported-extension' },
        { sourceFile: 'README', extension: '', reason: 'unsupported-extension' },
      ],
    );
  });

  it('keeps executable/script attachments blocked even with the wider allow list', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_4',
      legacyPostId: '91',
      targetBoard: 'news',
      targetPostId: '102',
      files: [
        { bf_no: '0', bf_file: 'tool.exe' },
        { bf_no: '1', bf_file: 'page.php' },
        { bf_no: '2', bf_file: 'icon.svg' },
      ],
    });
    assert.deepEqual(plan.copyRecords, []);
    assert.deepEqual(plan.blockedRecords.map((r) => r.extension).sort(), ['exe', 'php', 'svg']);
  });

  it('normalizes image attachment bf_type to GnuBoard IMAGETYPE so thumbnails resolve (검수)', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_2',
      legacyPostId: '5',
      targetBoard: 'news',
      targetPostId: '210',
      files: [
        { bf_no: '0', bf_source: 'a.jpg', bf_file: 'a.jpg', bf_type: '0' },
        { bf_no: '1', bf_source: 'b.png', bf_file: 'b.png', bf_type: '' },
        { bf_no: '2', bf_source: 'c.gif', bf_file: 'c.gif', bf_type: '0' },
        { bf_no: '3', bf_source: 'd.webp', bf_file: 'd.webp', bf_type: '0' },
        { bf_no: '4', bf_source: 'e.pdf', bf_file: 'e.pdf', bf_type: '0' },
      ],
    });
    const byFile = Object.fromEntries(plan.fileRows.map((r) => [r.bf_source, r.bf_type]));
    assert.equal(byFile['a.jpg'], '2');
    assert.equal(byFile['b.png'], '3');
    assert.equal(byFile['c.gif'], '1');
    assert.equal(byFile['d.webp'], '18');
    assert.equal(byFile['e.pdf'], '0');
  });

  it('recovers GnuBoard4 timestamp-suffixed extensions and stores a clean filename', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_2',
      legacyPostId: '1',
      targetBoard: 'news',
      targetPostId: '2125',
      files: [
        { bf_no: '0', bf_source: '사진.jpg', bf_file: '576611727_a1_smallphoto1.jpg0210081247' },
        { bf_no: '1', bf_source: '보고서.doc', bf_file: '111_minutes.doc0401291128' },
        { bf_no: '2', bf_source: '문서.hwp', bf_file: '222_plan.hwp0312210238' },
      ],
    });

    // Source path keeps the legacy on-disk name; target normalizes to a clean extension.
    assert.deepEqual(plan.copyRecords.map((record) => ({
      sourcePath: record.sourcePath,
      targetPath: record.targetPath,
    })), [
      {
        sourcePath: '/renewal/data/file/z5_2/576611727_a1_smallphoto1.jpg0210081247',
        targetPath: 'data/file/news/z5_2_1_576611727_a1_smallphoto1.jpg',
      },
      {
        sourcePath: '/renewal/data/file/z5_2/111_minutes.doc0401291128',
        targetPath: 'data/file/news/z5_2_1_111_minutes.doc',
      },
      {
        sourcePath: '/renewal/data/file/z5_2/222_plan.hwp0312210238',
        targetPath: 'data/file/news/z5_2_1_222_plan.hwp',
      },
    ]);
    assert.deepEqual(plan.blockedRecords, []);
    assert.deepEqual(plan.fileRows.map((row) => row.bf_file), [
      'z5_2_1_576611727_a1_smallphoto1.jpg',
      'z5_2_1_111_minutes.doc',
      'z5_2_1_222_plan.hwp',
    ]);
  });

  it('matches the on-disk source name (keeps +) while sanitizing the target name', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z3_2',
      legacyPostId: '1',
      targetBoard: 'news',
      targetPostId: '862',
      files: [
        { bf_no: '0', bf_source: '워크샵 자료.ppt', bf_file: '576611727_0331ef03_060325+BFF6C5A9+BCA5.ppt' },
      ],
    });

    assert.equal(
      plan.copyRecords[0].sourcePath,
      '/renewal/data/file/z3_2/576611727_0331ef03_060325+BFF6C5A9+BCA5.ppt',
    );
    assert.equal(
      plan.copyRecords[0].targetPath,
      'data/file/news/z3_2_1_576611727_0331ef03_060325_BFF6C5A9_BCA5.ppt',
    );
    assert.equal(plan.fileRows[0].bf_file, 'z3_2_1_576611727_0331ef03_060325_BFF6C5A9_BCA5.ppt');
  });

  it('keeps dangerous timestamp-suffixed extensions blocked', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z5_4',
      legacyPostId: '5',
      targetBoard: 'news',
      targetPostId: '500',
      files: [
        { bf_no: '0', bf_file: 'exploit.php0401291128' },
        { bf_no: '1', bf_file: 'page.html0210081247' },
      ],
    });

    assert.deepEqual(plan.copyRecords, []);
    assert.deepEqual(
      plan.blockedRecords.map((record) => ({ extension: record.extension, reason: record.reason })),
      [
        { extension: 'php', reason: 'blocked-extension' },
        { extension: 'html', reason: 'blocked-extension' },
      ],
    );
  });

  it('escapes backslashes and quotes in SQL string values', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z1_1',
      legacyPostId: '579',
      targetBoard: 'news',
      targetPostId: '42',
      files: [{ bf_no: '0', bf_source: "path\\to's.pdf", bf_file: 'notice.pdf' }],
    });
    const sql = buildBoardFileInsertSql(plan.fileRows[0], { tablePrefix: 'g5_' });

    // Backslash doubled, then quote doubled — so MariaDB stores the literal value intact.
    assert.match(sql, /'path\\\\to''s\.pdf'/);
  });

  it('builds SQL insert rows for the GnuBoard board file table', () => {
    const plan = buildAttachmentCopyPlan({
      legacyBoard: 'z1_1',
      legacyPostId: '579',
      targetBoard: 'news',
      targetPostId: '42',
      files: [{ bf_no: '0', bf_source: '공지.pdf', bf_file: 'notice.pdf' }],
    });
    const sql = buildBoardFileInsertSql(plan.fileRows[0], { tablePrefix: 'g5_' });

    assert.match(sql, /INSERT INTO `g5_board_file`/);
    assert.match(sql, /'news'/);
    assert.match(sql, /'z1_1_579_notice.pdf'/);
    assert.match(sql, /ON DUPLICATE KEY UPDATE/);
  });
});
