import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSS, CUP, EMPTY, SPILT, makeTable, hint, clash } from '../../js/cups.js';

test('the same seed gives the same table', () => assert.deepEqual(makeTable(7, 'hard'), makeTable(7, 'hard')));

test('cups clash in a row, a column, a cloth and at a corner, and not otherwise', () => {
  const t = { n: 4, cloth: [0, 0, 0, 1, 2, 0, 1, 1, 2, 2, 3, 1, 2, 3, 3, 3] };
  assert.ok(clash(t, 0, 3) && clash(t, 0, 12) && clash(t, 2, 7) && clash(t, 4, 9));
  assert.ok(!clash(t, 1, 7) && !clash(t, 3, 3));
});

test('a mistake is what the hint speaks of first', () => {
  const t = makeTable(3, 'easy'), marks = Array(36).fill(EMPTY);
  marks[t.cups[0]] = CROSS;
  assert.equal(hint(t, marks).kind, 'wrongCross');
  marks[marks.findIndex((_, c) => !t.cups.includes(c))] = CUP;
  assert.equal(hint(t, marks).kind, 'wrongCup');
});

test('a cell that was tried and proved empty is ruled out, and the hints go on from there', () => {
  const t = makeTable(5, 'medium'), marks = Array(64).fill(EMPTY);
  for (let c = 0; c < 64; c++) if (!t.cups.includes(c)) marks[c] = SPILT;
  assert.ok(t.cups.includes(hint(t, marks).place));
});
