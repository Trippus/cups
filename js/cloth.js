// The tablecloths, drawn as one SVG: each cloth is a single piece with rounded corners, a stitched
// hem and its own weave, and the wood of the table shows between them. No DOM: returns text.

export const CLOTHS = [
  { name: 'røde', color: '#e9756d', weave: 'check' },
  { name: 'gule', color: '#f3cb55', weave: 'dots' },
  { name: 'grønne', color: '#79bd80', weave: 'band' },
  { name: 'blå', color: '#6f9fe0', weave: 'check' },
  { name: 'orange', color: '#f0944a', weave: 'stripe' },
  { name: 'lilla', color: '#ab88d8', weave: 'dots' },
  { name: 'hvide', color: '#f5eee0', weave: 'towel' },
  { name: 'turkise', color: '#4fbdb9', weave: 'stripe' },
  { name: 'grå', color: '#a4adb3', weave: 'twill' },
];

const WEAVES = {
  check: '<path d="M0 0h.125v.25h-.125zM0 0h.25v.125h-.25z" fill="#fff" opacity=".2"/>',
  dots: '<circle cx=".125" cy=".125" r=".034" fill="#fff" opacity=".6"/>',
  band: '<path d="M0 .06h.25" stroke="#fff" stroke-width=".05" opacity=".32"/>',
  stripe: '<path d="M.06 0v.25" stroke="#fff" stroke-width=".05" opacity=".32"/>',
  towel: '<path d="M.125 0v.25M0 .125h.25" stroke="#8fa9c4" stroke-width=".014" opacity=".55"/>',
  twill: '<path d="M-.05 .05l.1-.1M0 .25l.25-.25M.2 .3l.1-.1" stroke="#fff" stroke-width=".045" opacity=".34"/>',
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
export function clothsSvg(n, cloth) {
  const id = `w${++made}`, used = [...new Set(cloth)];
  let folds = '';
  for (let c = 0; c < n * n; c++) {
    const x = c % n, y = Math.floor(c / n);
    if (x < n - 1 && cloth[c] === cloth[c + 1]) folds += `M${x + 1} ${y + 0.05}v.9`;
    if (y < n - 1 && cloth[c] === cloth[c + n]) folds += `M${x + 0.05} ${y + 1}h.9`;
  }
  return `<svg class="cloths" viewBox="0 0 ${n} ${n}" aria-hidden="true"><defs>${used.map((k) =>
    `<pattern id="${id}-${k}" width=".25" height=".25" patternUnits="userSpaceOnUse"><rect width=".25" height=".25" fill="${CLOTHS[k].color}"/>${WEAVES[CLOTHS[k].weave]}</pattern>`).join('')}</defs>${used.map((k) => {
    const edge = clothPath(n, cloth, k, 0.035, 0.13);
    return `<path d="${edge}" transform="translate(0 .035)" fill="#2c1608" opacity=".45"/><path d="${edge}" fill="url(#${id}-${k})" fill-rule="evenodd"/>`
      + `<path d="${clothPath(n, cloth, k, 0.085, 0.09)}" fill="none" stroke="${CLOTHS[k].weave === 'towel' ? '#7b98b8' : '#fff'}" stroke-width=".022" stroke-dasharray=".07 .05" opacity=".85"/>`;
  }).join('')}<path d="${folds}" stroke="#123d30" stroke-width=".016" opacity=".3"/></svg>`;
}
