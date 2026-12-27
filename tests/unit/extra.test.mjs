import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA } from '../../js/extra.js';
import { grade, makeTable, solutions } from '../../js/cups.js';
import { checkHints, checkTables } from './checks.mjs';

checkTables('extra', 1, 60);
checkHints('extra', 1, 60);

test('every chosen table is well formed, different, has one solution and needs the hardest reasoning', () => {
  assert.equal(new Set(EXTRA).size, EXTRA.length);
  for (const text of EXTRA) {
    assert.match(text, /^[0-8]{90}$/);
    const cloth = [...text.slice(0, 81)].map(Number), cups = [...text.slice(81)].map(Number);
    assert.deepEqual(solutions({ n: 9, cloth }, 2), [cups]);
    assert.equal(grade({ n: 9, cloth }), 4);
  }
});

test('turning, mirroring and new colours keep an extra hard table as hard', () => {
  for (let seed = 1; seed <= 200; seed++) { const { n, cloth } = makeTable(seed, 'extra'); assert.equal(grade({ n, cloth }), 4); }
});
