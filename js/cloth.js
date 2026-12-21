// The tablecloths, drawn as one SVG: each cloth is a single piece of calm, plain linen with rounded
// corners and a pale edge, its squares lie on it as soft lighter patches, and the wood of the table
// shows between the cloths. With `weave` every cloth also has its own pattern, for those who find
// the colours hard to tell apart. No DOM: returns text.

export const CLOTHS = [
  { name: 'lyserøde', color: '#e29a98', weave: 'check' },
  { name: 'gule', color: '#ecca72', weave: 'dots' },
  { name: 'grønne', color: '#93b583', weave: 'band' },
  { name: 'blå', color: '#7fa3cc', weave: 'check' },
  { name: 'orange', color: '#e8a06c', weave: 'stripe' },
  { name: 'lilla', color: '#ae9acb', weave: 'dots' },
  { name: 'hvide', color: '#e4d5ba', weave: 'towel' },
  { name: 'turkise', color: '#7cc0b9', weave: 'stripe' },
  { name: 'grå', color: '#a5a9ab', weave: 'twill' },
];

const LINEN = '<path d="M0 .031h.25M0 .094h.25M0 .156h.25M0 .219h.25M.031 0v.25M.094 0v.25M.156 0v.25M.219 0v.25" stroke="#fff" stroke-width=".012" opacity=".13"/>';
const WEAVES = {
  check: '<path d="M0 0h.125v.25h-.125z" fill="#fff" opacity=".24"/><path d="M0 0h.25v.125h-.25z" fill="#fff" opacity=".24"/>',
  dots: '<circle cx=".125" cy=".125" r=".032" fill="#fff" opacity=".6"/>',
  band: '<path d="M0 .125h.25" stroke="#fff" stroke-width=".06" opacity=".34"/>',
  stripe: '<path d="M.125 0v.25" stroke="#fff" stroke-width=".06" opacity=".34"/>',
  towel: '<path d="M.125 0v.25M0 .125h.25" stroke="#7d99b8" stroke-width=".014" opacity=".55"/>',
  twill: '<path d="M-.05 .05l.1-.1M0 .25l.25-.25M.2 .3l.1-.1" stroke="#fff" stroke-width=".045" opacity=".36"/>',
};

// The outline of cloth k as closed loops of corners, each with the cloth on its right hand.
export function outline(n, cloth, k) {
  const inside = (x, y) => x >= 0 && y >= 0 && x < n && y < n && cloth[y * n + x] === k;
  const edges = new Map(); // from corner -> the edges leaving it, as [dx, dy]
  const add = (x, y, dx, dy) => { const key = `${x},${y}`; edges.set(key, [...(edges.get(key) || []), [dx, dy]]); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x, y - 1)) add(x, y, 1, 0);
    if (!inside(x + 1, y)) add(x + 1, y, 0, 1);
    if (!inside(x, y + 1)) add(x + 1, y + 1, -1, 0);
    if (!inside(x - 1, y)) add(x, y + 1, 0, -1);
  }
  const loops = [];
  while (edges.size) {
    const [key, [first]] = edges.entries().next().value;
    let [x, y] = key.split(',').map(Number), [dx, dy] = first;
    const loop = [];
    for (;;) {
      const at = `${x},${y}`, out = edges.get(at);
      if (!out) break;
      // where two squares only meet at a corner, turn right and stay with the same square
      const right = out.findIndex(([a, b]) => a === -dy && b === dx);
      const [[a, b]] = out.splice(loop.length && right >= 0 ? right : 0, 1);
      if (!out.length) edges.delete(at);
      loop.push({ x, y, dx: a, dy: b });
      [x, y, dx, dy] = [x + a, y + b, a, b];
    }
    // keep the corners only
    loops.push(loop.filter((p, i) => { const q = loop.at(i - 1); return q.dx !== p.dx || q.dy !== p.dy; }));
  }
  return loops;
}

// The outline as a path, drawn `inset` inside the cloth with corners of radius r.
export function clothPath(n, cloth, k, inset, r) {
  const f = (v) => +v.toFixed(3);
  return outline(n, cloth, k).map((loop) => loop.map((p, i) => {
    const q = loop.at(i - 1); // arrives along q, leaves along p; the inside is to the right of both
    const x = p.x - inset * (q.dy + p.dy), y = p.y + inset * (q.dx + p.dx);
    return `${i ? 'L' : 'M'}${f(x - q.dx * r)} ${f(y - q.dy * r)}Q${f(x)} ${f(y)} ${f(x + p.dx * r)} ${f(y + p.dy * r)}`;
  }).join('') + 'Z').join('');
}

let made = 0;
export function clothsSvg(n, cloth, weave = false) {
  const id = `w${++made}`, used = [...new Set(cloth)];
  const patches = cloth.map((_, c) => `<rect x="${c % n + 0.085}" y="${Math.floor(c / n) + 0.085}" width=".83" height=".83" rx=".13"/>`).join('');
  return `<svg class="cloths" viewBox="0 0 ${n} ${n}" aria-hidden="true"><defs>${used.map((k) =>
    `<pattern id="${id}-${k}" width=".25" height=".25" patternUnits="userSpaceOnUse"><rect width=".25" height=".25" fill="${CLOTHS[k].color}"/>${weave ? WEAVES[CLOTHS[k].weave] : LINEN}</pattern>`).join('')}</defs>${used.map((k) => {
    const edge = clothPath(n, cloth, k, 0.03, 0.15);
    return `<path d="${edge}" transform="translate(0 .03)" fill="#3a1f0d" opacity=".35"/><path d="${edge}" fill="url(#${id}-${k})" fill-rule="evenodd"/>`
      + `<path d="${clothPath(n, cloth, k, 0.045, 0.135)}" fill="none" stroke="#fff" stroke-width=".03" opacity=".45"/>`;
  }).join('')}<g fill="#fff" opacity="${weave ? 0.2 : 0.3}">${patches}</g></svg>`;
}
