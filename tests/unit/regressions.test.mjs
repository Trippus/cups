// Regression tests for reported bugs in the rules. One test per bug, named after its report in
// bugs/: test('BUG-001: …', …). See bugs/README.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeTable } from '../../js/cups.js';

const GOLDEN = [
  '4 7 17 20 24 33 | 111223111333111333114333544433440033',
  '4 15 17 30 35 45 50 56 | 1113330016622200166222401612224211112222111222227552222275222222',
  '2 13 24 35 39 52 55 68 72 | 888888881888866711888886771880022211800002222330555522345555552345555552335555552',
  '6 13 20 35 37 48 54 68 79 | 333333111333333311777733311777733322004433222604444222604442228644448888444488558',
];

// Changed once, 22/12-2026, when steps that had to be tried in the head were taken out.
// The table of the day and "Bord nr." must stay the same for everyone, always.
test('golden tables', () => {
  const key = (t) => t.cups.join(' ') + ' | ' + t.cloth.join('');
  assert.deepEqual([key(makeTable(1, 'easy')), key(makeTable(20261221, 'medium')), key(makeTable(1, 'hard')), key(makeTable(1, 'extra'))], GOLDEN);
});
