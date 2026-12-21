import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { splitSqlStatements } from '../../tools/migration/prepare-import.mjs';

describe('phpMyAdmin import preparation', () => {
  it('splits SQL only at statement boundaries outside quoted content', () => {
    const sql = [
      "INSERT INTO `g5_write_free` (`wr_content`) VALUES ('first line",
      "second line; still content');",
      "INSERT INTO `g5_write_free` (`wr_content`) VALUES ('it''s quoted; still content');",
    ].join('\n');

    const statements = splitSqlStatements(sql);

    assert.equal(statements.length, 2);
    assert.match(statements[0], /second line; still content'\);$/);
    assert.match(statements[1], /it''s quoted; still content'\);$/);
  });
});
