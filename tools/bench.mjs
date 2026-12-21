// How long a table takes to make, and how hard the tables are.
import { LEVELS, makeTable } from '../js/cups.js';
for (const level of Object.keys(LEVELS)) {
  const ms = [], ranks = {};
  for (let s = 1000; s < 1100; s++) {
    const t0 = performance.now(), t = makeTable(s, level);
    ms.push(performance.now() - t0);
    ranks[t.rank] = (ranks[t.rank] || 0) + 1;
  }
  ms.sort((a, b) => a - b);
  console.log(level, `median ${ms[50].toFixed(0)} ms, 95% ${ms[95].toFixed(0)} ms, max ${ms[99].toFixed(0)} ms`, ranks);
}
