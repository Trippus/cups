// Regression tests for reported bugs in the rules. One test per bug, named after its report in
// bugs/: test('BUG-001: …', …). See bugs/README.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeTable } from '../../js/cups.js';

const GOLDEN = [
  '4 7 17 20 24 33 | 111223111333111333114333544433440033',
  '7 12 18 29 32 43 49 62 | 6666665166665551666600002644407024444477444444773347444733377777',
  '2 13 24 35 39 52 55 68 72 | 888888881888866711888886771880022211800002222330555522345555552345555552335555552',
];

// The table of the day and "Bord nr." must stay the same for everyone, always.
test('golden tables', () => {
  const key = (t) => t.cups.join(' ') + ' | ' + t.cloth.join('');
  assert.deepEqual([key(makeTable(1, 'easy')), key(makeTable(20261221, 'medium')), key(makeTable(1, 'hard'))], GOLDEN);
});
