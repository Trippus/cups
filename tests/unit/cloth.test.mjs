import test from 'node:test';
import assert from 'node:assert/strict';
import { outline, clothPath } from '../../js/cloth.js';
import { makeTable } from '../../js/cups.js';

const area = (loop) => loop.reduce((s, p, i) => { const q = loop[(i + 1) % loop.length]; return s + p.x * q.y - q.x * p.y; }, 0) / 2;

test('an outline encloses exactly the squares of its cloth', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { n, cloth } = makeTable(seed, 'medium');
    for (let k = 0; k < n; k++) assert.equal(outline(n, cloth, k).reduce((s, l) => s + area(l), 0), cloth.filter((x) => x === k).length);
  }
});

test('a cloth around another has a hole, and squares meeting at a corner stay apart', () => {
  assert.equal(outline(3, [0, 0, 0, 0, 1, 0, 0, 0, 0], 0).length, 2);
  assert.equal(outline(2, [0, 1, 1, 0], 0).length, 2);
});

test('a single square is drawn inset with round corners', () => {
  assert.equal(clothPath(1, [0], 0, 0.1, 0.1), 'M0.1 0.2Q0.1 0.1 0.2 0.1L0.8 0.1Q0.9 0.1 0.9 0.2L0.9 0.8Q0.9 0.9 0.8 0.9L0.2 0.9Q0.1 0.9 0.1 0.8Z');
});
