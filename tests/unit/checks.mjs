import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, CROSS, CUP, EMPTY, makeTable, solutions, isSolved, hint, neighbours } from '../../js/cups.js';

// The seeds are split over files, so node runs them side by side.
export function checkTables(level, from = 1, to = 40) {
  test(`${level}: tables ${from}–${to} have one solution, whole cloths and the right difficulty`, () => {
    for (let seed = from; seed <= to; seed++) {
      const t = makeTable(seed, level), { n, min, max } = LEVELS[level];
      const all = solutions(t, 3);
      assert.equal(all.length, 1);
      assert.deepEqual(all[0].map((c, r) => r * n + c), t.cups);
      assert.ok(t.rank >= min && t.rank <= max);
      for (let k = 0; k < n; k++) {
        const cells = t.cloth.flatMap((x, c) => (x === k ? [c] : []));
        const seen = new Set([cells[0]]), q = [cells[0]];
        while (q.length) for (const c of neighbours(n, q.pop())) if (t.cloth[c] === k && !seen.has(c)) { seen.add(c); q.push(c); }
        assert.equal(seen.size, cells.length, `cloth ${k} in one piece`);
      }
    }
  });
}

export function checkHints(level, from = 1, to = 25) {
  test(`${level} ${from}–${to}: following the hints solves the table and never crosses out a cup`, () => {
    for (let seed = from; seed <= to; seed++) {
      const t = makeTable(seed, level), marks = Array(t.n ** 2).fill(EMPTY);
      for (let i = 0; !isSolved(t, marks); i++) {
        assert.ok(i < 200);
        const h = hint(t, marks);
        assert.ok(h, 'a hint is always there');
        if (h.cross) for (const c of h.cross) { assert.ok(!t.cups.includes(c)); marks[c] = CROSS; }
        else { assert.ok(t.cups.includes(h.place)); marks[h.place] = CUP; }
      }
    }
  });
}
