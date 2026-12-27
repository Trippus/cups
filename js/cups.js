// The rules, without DOM. One cup in every row, column and tablecloth, and no two cups touch,
// not even at a corner. Cells are numbered row * n + column.
//
// Every table is solved by step() alone, the same reasoning the hints explain. So no table needs
// a guess, and a table that step() can finish has only one solution.
import { EXTRA } from './extra.js';

// CROSS is the player's own mark, SPILT a cell that was tried and proved empty.
export const EMPTY = 0, CROSS = 1, CUP = 2, SPILT = 3;

export const LEVELS = {
  easy: { n: 6, min: 1, max: 1 },
  medium: { n: 8, min: 2, max: 2 },
  hard: { n: 9, min: 3, max: 3 },
  extra: { n: 9, min: 4, max: 4 }, // chosen beforehand, see extra.js
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rand) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function neighbours(n, cell) {
  const r = Math.floor(cell / n), c = cell % n, out = [];
  if (r) out.push(cell - n);
  if (c) out.push(cell - 1);
  if (c < n - 1) out.push(cell + 1);
  if (r < n - 1) out.push(cell + n);
  return out;
}

// Can a and b not both hold a cup?
export function clash({ n, cloth }, a, b) {
  if (a === b) return false;
  const dr = Math.abs(Math.floor(a / n) - Math.floor(b / n)), dc = Math.abs((a % n) - (b % n));
  return dr === 0 || dc === 0 || cloth[a] === cloth[b] || (dr === 1 && dc === 1);
}

export function units({ n, cloth }) {
  const make = (kind) => Array.from({ length: n }, (_, i) => ({ kind, i, cells: [] }));
  const rows = make('row'), cols = make('col'), cloths = make('cloth');
  for (let cell = 0; cell < n * n; cell++) {
    rows[Math.floor(cell / n)].cells.push(cell);
    cols[cell % n].cells.push(cell);
    cloths[cloth[cell]].cells.push(cell);
  }
  return { rows, cols, cloths };
}

export function isSolved(table, marks) {
  const cups = marks.flatMap((m, cell) => (m === CUP ? [cell] : []));
  return cups.length === table.n && cups.every((a) => cups.every((b) => !clash(table, a, b)));
}

// Up to `limit` solutions, each as the column of the cup in every row.
export function solutions({ n, cloth }, limit = 2) {
  const found = [], at = [];
  const go = (r, cols, cloths) => {
    if (r === n) {
      found.push([...at]);
      return;
    }
    for (let c = 0; c < n && found.length < limit; c++) {
      const k = cloth[r * n + c];
      if ((cols >> c) & 1 || (cloths >> k) & 1 || (r && Math.abs(at[r - 1] - c) < 2)) continue;
      at[r] = c;
      go(r + 1, cols | (1 << c), cloths | (1 << k));
    }
  };
  go(0, 0, 0);
  return found;
}

function* choose(list, k, from = 0) {
  if (!k) {
    yield [];
    return;
  }
  for (let i = from; i <= list.length - k; i++) {
    for (const rest of choose(list, k - 1, i + 1)) yield [list[i], ...rest];
  }
}

// The next piece of reasoning, simplest first, or null. `open` says which cells may still hold a
// cup and `cups` which do. The answer has either `place` (a cell) or `cross` (cells), the `rank`
// of the reasoning (1 easy, 2 medium, 3 hard, 4 extra hard; 5 is never needed on a table we lay), and `from`/`to`: the units it speaks of.
export function step(table, open, cups) {
  const { rows, cols, cloths } = table.units ??= units(table);
  const free = (list) => list
    .filter((u) => !u.cells.some((c) => cups.has(c)))
    .map((u) => ({ ...u, open: u.cells.filter((c) => open[c]) }));
  const R = free(rows), C = free(cols), K = free(cloths), all = [...K, ...R, ...C];

  for (const u of all) if (u.open.length === 1) return { kind: 'single', rank: 1, place: u.open[0], from: [u], to: [] };

  const { n, cloth } = table;
  const line = { row: (c) => Math.floor(c / n), col: (c) => c % n };
  // k units whose open cells all lie in the same k units of another kind take those for themselves
  const sets = (k) => {
    for (const [from, to, index] of [[K, R, line.row], [K, C, line.col], [R, K, (c) => cloth[c]], [C, K, (c) => cloth[c]]]) {
      if (from.length <= k) continue;
      for (const group of choose(from.filter((u) => u.open.length), k)) {
        const hit = new Set(group.flatMap((u) => u.open.map(index)));
        if (hit.size !== k) continue;
        const mine = new Set(group.flatMap((u) => u.open));
        const target = to.filter((u) => hit.has(u.i));
        const cross = target.flatMap((u) => u.open.filter((c) => !mine.has(c)));
        if (cross.length) return { kind: 'set', rank: k === 1 ? 1 : k + 1, cross, from: group, to: target };
      }
    }
    return null;
  };
  const one = sets(1);
  if (one) return one;

  // A cup here would leave a unit with nowhere to put its own. It can be seen on the table when the
  // cell touches every square the unit has left (`touch`). When some are ruled out along a row or a
  // cloth instead, one has to try it in the head, which feels like guessing (`trial`).
  const touching = (a, b) => Math.abs(line.row(a) - line.row(b)) < 2 && Math.abs(line.col(a) - line.col(b)) < 2;
  const starve = (list, kind, rank, rules) => {
    for (const u of [...list].sort((a, b) => a.open.length - b.open.length)) {
      if (!u.open.length) continue;
      const cross = open.flatMap((o, c) => (o && !u.open.includes(c) && u.open.every((x) => rules(x, c)) ? [c] : []));
      if (cross.length) return { kind, rank, cross, from: [u], to: [], left: u.open.length };
    }
    return null;
  };
  return starve(K, 'touch', 2, touching) || sets(2) || starve([...R, ...C], 'touch', 3, touching)
    || sets(3) || starve(all, 'trial', 5, (x, c) => clash(table, x, c));
}

// Solves by reasoning alone: the hardest rank needed, or 0 when the reasoning runs dry.
export function grade(table) {
  const open = Array(table.n ** 2).fill(true), cups = new Set();
  let rank = 1;
  while (cups.size < table.n) {
    const s = step(table, open, cups);
    if (!s) return 0;
    rank = Math.max(rank, s.rank);
    if (s.cross) for (const c of s.cross) open[c] = false;
    else {
      cups.add(s.place);
      for (let c = 0; c < open.length; c++) if (c === s.place || clash(table, s.place, c)) open[c] = false;
    }
  }
  return rank;
}

function connected(n, cloth, k) {
  const cells = cloth.flatMap((x, c) => (x === k ? [c] : []));
  const seen = new Set([cells[0]]), queue = [cells[0]];
  while (queue.length) for (const c of neighbours(n, queue.pop())) if (cloth[c] === k && !seen.has(c)) { seen.add(c); queue.push(c); }
  return seen.size === cells.length;
}

function placeCups(n, rand) {
  for (;;) {
    const cols = shuffle([...Array(n).keys()], rand);
    if (cols.every((c, r) => !r || Math.abs(c - cols[r - 1]) > 1)) return cols;
  }
}

// Lays a cloth under every cup, then moves edges until only the one solution is left.
function layCloths(n, cols, rand) {
  const cloth = Array(n * n).fill(-1);
  cols.forEach((c, r) => { cloth[r * n + c] = r; });
  const pull = cols.map(() => 0.25 + rand());
  for (let left = n * n - n; left;) {
    const edge = cloth.flatMap((k, c) => (k < 0 ? neighbours(n, c).filter((x) => cloth[x] >= 0).map((x) => [c, cloth[x]]) : []));
    const [cell, k] = edge[Math.floor(rand() * edge.length)];
    if (rand() > pull[k]) continue;
    cloth[cell] = k;
    left--;
  }
  for (let tries = 0; tries < 60; tries++) {
    const other = solutions({ n, cloth }).find((s) => s.some((c, r) => c !== cols[r]));
    if (!other) return cloth;
    const moves = shuffle(other.flatMap((c, r) => (c === cols[r] ? [] : [r * n + c])), rand).flatMap((cell) =>
      shuffle(neighbours(n, cell).map((x) => cloth[x]).filter((k) => k !== cloth[cell]), rand).map((k) => [cell, k]));
    const done = moves.some(([cell, k]) => {
      const old = cloth[cell];
      cloth[cell] = k;
      if (connected(n, cloth, old)) return true;
      cloth[cell] = old;
      return false;
    });
    if (!done) return null;
  }
  return null;
}

// The same seed and level always give the same table.
// An extra hard table: one of the chosen ones, turned or mirrored, with its cloths in new colours.
function chosen(seed) {
  const rand = rng(seed), { n } = LEVELS.extra, text = EXTRA[Math.floor(rand() * EXTRA.length)];
  const turn = Math.floor(rand() * 4), mirror = rand() < 0.5, names = shuffle([...Array(n).keys()], rand);
  const move = (c) => {
    let row = Math.floor(c / n), col = c % n;
    if (mirror) col = n - 1 - col;
    for (let i = 0; i < turn; i++) [row, col] = [col, n - 1 - row];
    return row * n + col;
  };
  const cloth = Array(n * n);
  for (let c = 0; c < n * n; c++) cloth[move(c)] = names[text[c]];
  const cups = [...text.slice(n * n)].map((col, row) => move(row * n + Number(col))).sort((a, b) => a - b);
  return { n, cloth, cups, seed, level: 'extra', rank: LEVELS.extra.max };
}

export function makeTable(seed, level) {
  if (level === 'extra') return chosen(seed);
  const { n, min, max } = LEVELS[level], rand = rng(seed);
  for (;;) {
    const cols = placeCups(n, rand);
    const laid = layCloths(n, cols, rand);
    if (!laid) continue;
    const small = Array(n).fill(0);
    for (const k of laid) small[k]++;
    if (small.filter((s) => s === 1).length > (level === 'easy' ? 1 : 0)) continue;
    const names = shuffle([...Array(n).keys()], rand);
    const table = { n, cloth: laid.map((k) => names[k]), cups: cols.map((c, r) => r * n + c) };
    const rank = grade(table);
    delete table.units;
    if (rank >= min && rank <= max) return { ...table, seed, level, rank };
  }
}

// What to do next from the player's own marks: a mistake first, otherwise the next reasoning.
export function hint(table, marks) {
  const t = { n: table.n, cloth: table.cloth };
  const wrongCup = marks.flatMap((m, c) => (m === CUP && !table.cups.includes(c) ? [c] : []));
  if (wrongCup.length) return { kind: 'wrongCup', clear: wrongCup, from: [], to: [] };
  const wrongCross = table.cups.filter((c) => marks[c] === CROSS);
  if (wrongCross.length) return { kind: 'wrongCross', clear: wrongCross, from: [], to: [] };
  const cups = new Set(marks.flatMap((m, c) => (m === CUP ? [c] : [])));
  const open = marks.map((m, c) => m === EMPTY && ![...cups].some((x) => clash(t, x, c)));
  return step(t, open, cups);
}
