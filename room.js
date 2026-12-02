'use strict';
/* MyShop walk-in room: a 2.5D shop drawn with SVG + CSS (no library). The kid's products stand on the back
   shelves, the kid's mascot is behind the counter, and customers walk in through the door, look at a shelf,
   pay at the counter and leave. Tapping a product opens it; tapping a customer serves them (manual) or opens
   their info (robot). The kid chooses wallpaper, paint, floor and door, and can drag decorations around.
   Coordinates are in the room's 400 x 280 drawing; HTML items use percentages of it. */

const RW = 400, RH = 280;
const rx = x => (x / RW * 100) + '%', ry = y => (y / RH * 100) + '%';
const depth = y => 0.62 + 0.5 * Math.max(0, Math.min(1, (y - 140) / 140));     // farther = smaller
/* v12: the wall shelves sit low (2 planks x 4) so the top of the wall is free for wall things;
   the middle shelf (gondola) stands on the floor (3 tiers x 4). Items that do not fit wait in the stockroom. */
const WALL_CAP = 8, MID_CAP = 6;
const SPOTS = [[112, 100], [158, 100], [204, 100], [250, 100], [112, 137], [158, 137], [204, 137], [250, 137]];
const DOOR = [372, 196], COUNTER = [140, 222];
/* wall slots (bottom centre of each thing): upper back wall, then the left wall under the window, then under the sign */
const WSLOTS = [[100, 62], [252, 62], [150, 62], [200, 66], [288, 44], [372, 34]];
// default places of floor things
const RPOS = { plant: [24, 262], plant2: [92, 272], pet: [206, 266], pet2: [92, 270], nest: [48, 250], nest2: [262, 176] };
const PINE_AT = { plant: [262, 276], plant2: [42, 278] };            // the big pine stands in the open floor, not in front of the shelves
/* evening light: after 6 pm and before 7 am the window turns dark blue and the lamps glow */
const isEve = () => { const h = new Date().getHours(); return h >= 18 || h < 7; };
const FLOORK = ['plant', 'plant2', 'pet', 'pet2', 'nest', 'nest2'];
const ONWALL = k => !FLOORK.includes(k);
const ROOM = { walkers: [], timer: 0, n: 0, edit: false, at: {} };          // at: where each pet is now (kept across renders)

/* which products stand where: kids choose a shelf (x.shelf = 'w' wall, 'm' middle, 's' stockroom);
   items without a choice fill the free places in order. Nothing is ever hidden: extra items are listed in the stockroom. */
function shelves() {
  const w = [], m = [], s = [], auto = [];
  for (const x of S.products) {
    if (x.shelf === 'w' && w.length < WALL_CAP) w.push(x);
    else if (x.shelf === 'm' && m.length < MID_CAP) m.push(x);
    else if (x.shelf === 's') s.push(x);
    else auto.push(x);
  }
  for (const x of auto) (w.length < WALL_CAP ? w : m.length < MID_CAP ? m : s).push(x);
  return { w, m, s };
}
const onShow = () => { const L = shelves(); return L.w.concat(L.m); };
const whereOf = x => { const L = shelves(); return L.w.includes(x) ? 'w' : L.m.includes(x) ? 'm' : 's'; };

/* wall things: the poster plus the bought wall items, each in its own slot */
const wallCap = p => tierOf(p).ws;
const wallThings = p => (p.eq.poster ? ['poster'] : []).concat(p.room.items);
function wallLayout(p) {                 // slot index -> key
  const cap = wallCap(p), ws = p.room.ws || {}, used = {}, list = wallThings(p).slice(0, cap);
  list.forEach(k => { const i = ws[k]; if (i != null && i < cap && used[i] == null) used[i] = k; });
  list.forEach(k => { if (Object.values(used).includes(k)) return; for (let i = 0; i < cap; i++) if (used[i] == null) { used[i] = k; break; } });
  return used;
}
const wallFull = p => wallThings(p).length >= wallCap(p);

/* floor things: up to two plants and two pets, and each shown pet's home */
const DUO = ['plant', 'pet', 'counter'];
const eqOf = (p, s, two) => { const id = two ? (p.eq2 || {})[s] : p.eq[s]; return id ? DECOR.find(x => x.id === id) : null; };
function floorThings(p) {
  const out = [];
  [['plant', 'plant', 0], ['plant2', 'plant', 1], ['pet', 'pet', 0], ['pet2', 'pet', 1]].forEach(([k, s, two]) => {
    const d = eqOf(p, s, two); if (!d) return;
    out.push({ k, d });
    if (s === 'pet' && (p.homes || {})[d.id] !== false) out.push({ k: two ? 'nest2' : 'nest', d, home: true });
  });
  return out;
}
/* the space meter: the counter and the middle shelf take some room; each plant, pet, home and counter thing takes more */
const SPACE = { base: 44, plant: 10, pet: 12, home: 8, counter: 4, cage: 4, aqua: 8 };
function spaceUsed(p) {
  let n = SPACE.base;
  floorThings(p).forEach(f => { n += f.home ? SPACE.home : SPACE[f.d.slot]; });
  if (p.eq.counter) n += SPACE.counter;
  if ((p.eq2 || {}).counter) n += SPACE.counter;
  if (p.eq.cage) n += SPACE.cage;
  if (p.eq.aqua) n += SPACE.aqua;
  return n;
}
function spaceHtml(p, extra) {
  const n = Math.min(100, spaceUsed(p) + (extra || 0)), c = n >= 95 ? '#F87171' : n >= 80 ? '#FBBF24' : '#22C55E';
  return '<div class="space"><span>📐 ' + t('spaceT') + '</span><div class="xp"><i style="width:' + n + '%;background:' + c + '"></i></div><b>' + bdi(n + '%') + '</b></div>';
}

/* pet homes, drawn small so they read as furniture */
const NESTS = {
  pet_cat: '<svg viewBox="0 0 40 26"><ellipse cx="20" cy="17" rx="18" ry="8" fill="#B7793F"/><ellipse cx="20" cy="14" rx="15" ry="5.5" fill="#F3C9D6"/><path d="M3 16q17 12 34 0" stroke="#8A5527" stroke-width="2" fill="none"/></svg>',
  pet_dog: '<svg viewBox="0 0 40 34"><path d="M4 16L20 3l16 13v17H4z" fill="#C0392B"/><path d="M2 17L20 2l18 15" stroke="#7F1D1D" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M13 33V22a7 7 0 0114 0v11z" fill="#3B2314"/></svg>',
  pet_parrot: '<svg viewBox="0 0 34 40"><path d="M4 38V16a13 13 0 0126 0v22z" fill="none" stroke="#B8860B" stroke-width="2"/><path d="M10 38V12M17 38V3M24 38V12" stroke="#B8860B" stroke-width="1.5"/><path d="M8 26h18" stroke="#8B5A2B" stroke-width="2.5"/><rect x="2" y="36" width="30" height="4" rx="2" fill="#8B5A2B"/></svg>',
  pet_turtle: '<svg viewBox="0 0 44 22"><ellipse cx="22" cy="12" rx="20" ry="9" fill="#9CA3AF"/><ellipse cx="22" cy="11" rx="16" ry="6.5" fill="#60A5FA"/><path d="M12 10q4-2 8 0M24 13q4-2 8 0" stroke="#DBEAFE" stroke-width="1.5" fill="none"/></svg>',
  pet_bunny: '<svg viewBox="0 0 40 32"><rect x="3" y="8" width="34" height="22" rx="3" fill="#D6A56B"/><path d="M1 10L20 1l19 9" stroke="#92400E" stroke-width="3" fill="none" stroke-linecap="round"/><rect x="8" y="13" width="14" height="13" rx="2" fill="#FDF6E3" stroke="#92400E"/><path d="M12 13v13M17 13v13" stroke="#92400E"/><circle cx="29" cy="20" r="3" fill="#F97316"/></svg>'
};
const nestSvg = id => NESTS[id] || NESTS.pet_cat;

/* floor point (column i = 0..8 left to right, depth line y) in the perspective floor */
const fpt = (i, y) => { const t = (y - 140) / 140, top = 60 + i * 35, bot = i * 50; return [top + (bot - top) * t, y]; };
const FROWS = [140, 158, 182, 214, 254, 280];
const quad = (i, r, n) => { const a = fpt(i, FROWS[r]), b = fpt(i + n, FROWS[r]), c = fpt(i + n, FROWS[r + 1]), d = fpt(i, FROWS[r + 1]); return [a, b, c, d].map(q => q[0].toFixed(1) + ',' + q[1]).join(' '); };
function floorSvg(kind) {
  let s = '';
  if (kind === 'checker' || kind === 'stone' || kind === 'tiles') {
    for (let r = 0; r < FROWS.length - 1; r++) for (let i = 0; i < 8; i++) {
      if (kind === 'checker' && (r + i) % 2) continue;
      s += '<polygon points="' + quad(i, r, 1) + '" class="' + (kind === 'checker' ? 'rw-chk' : kind === 'tiles' ? 'rw-tile' : 'rw-stone' + ((r * 3 + i) % 3)) + '"/>';
    }
    return s;
  }
  if (kind === 'marble') {
    s = '<polygon points="60,140 340,140 400,230 400,280 0,280 0,230" class="rw-marble"/>';
    for (let r = 0; r < FROWS.length - 1; r++) for (let i = 0; i < 8; i += 2) s += '<polygon points="' + quad(i, r, 2) + '" class="rw-mtile"/>';
    return s + '<path d="M90 150q30 20 10 45t40 50M250 146q-20 30 15 50t5 70M330 170q-25 15-10 40" class="rw-vein"/>';
  }
  for (let i = 1; i < 8; i++) { const a = fpt(i, 140), b = fpt(i, 280); s += '<line x1="' + a[0] + '" y1="140" x2="' + b[0] + '" y2="280"/>'; }   // wood planks
  for (let r = 1; r < FROWS.length - 1; r++) for (let i = r % 2; i < 8; i += 2) { const a = fpt(i, FROWS[r]), b = fpt(i + 1, FROWS[r]); s += '<line x1="' + a[0].toFixed(1) + '" y1="' + FROWS[r] + '" x2="' + b[0].toFixed(1) + '" y2="' + FROWS[r] + '"/>'; }
  return '<g class="rw-tiles">' + s + '</g>';
}
const rugSvg = c => c ? '<polygon points="96,186 300,186 318,258 70,258" style="fill:' + c + '" class="rw-rug"/><polygon points="105,191 291,191 306,252 82,252" class="rw-rug2"/>' : '';
const WALLPAT = {
  stripes: '<pattern id="wp" width="16" height="10" patternUnits="userSpaceOnUse"><rect width="8" height="10" class="wp1"/></pattern>',
  dots: '<pattern id="wp" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="7" cy="7" r="2.4" class="wp1"/></pattern>',
  bricks: '<pattern id="wp" width="28" height="14" patternUnits="userSpaceOnUse"><path d="M0 .5H28M0 7.5H28M.5 0V7M14.5 7V14" class="wp2"/></pattern>',
  panels: '<pattern id="wp" width="22" height="10" patternUnits="userSpaceOnUse"><path d="M.5 0V10" class="wp2"/></pattern>',
  tiles: '<pattern id="wp" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M0 .5H14M.5 0V14" class="wp2"/></pattern>'
};
function roomSvg(p) {
  const r = p.room, pat = WALLPAT[r.wall];
  const over = pat ? '<rect x="60" y="10" width="280" height="130" fill="url(#wp)"/><polygon points="0,0 60,10 60,140 0,230" fill="url(#wp)" opacity=".7"/><polygon points="400,0 340,10 340,140 400,230" fill="url(#wp)" opacity=".7"/>' : '';
  return '<svg class="rsvg" viewBox="0 0 400 280" preserveAspectRatio="none" aria-hidden="true"><defs>' + (pat || '') + '</defs>' +
    '<polygon points="0,0 60,10 60,140 0,230" class="rw-side"/>' +
    '<polygon points="400,0 340,10 340,140 400,230" class="rw-side"/>' +
    '<rect x="60" y="10" width="280" height="130" class="rw-back"/>' + over +
    '<polygon points="60,140 340,140 400,230 400,280 0,280 0,230" class="rw-floor"/>' + floorSvg(r.floor) + rugSvg(r.rug) +
    '<polygon points="' + sq(14, 46, .1, .38) + '" class="rw-win"/><line x1="30" y1="' + wy(30, .1) + '" x2="30" y2="' + wy(30, .38) + '" class="rw-frame"/><line x1="14" y1="' + wy(14, .24) + '" x2="46" y2="' + wy(46, .24) + '" class="rw-frame"/>' +
    '<polygon points="' + sq(14, 46, .1, .38) + '" class="rw-frame" fill="none"/><polygon points="' + sq(11, 49, .38, .41) + '" fill="#fff"/>' +
    '<polygon points="354,60 390,52 390,214 354,178" class="rw-gap"/><g class="rw-leaf"><polygon points="354,60 390,52 390,214 354,178" class="rw-door"/><circle cx="360" cy="122" r="2.5" class="rw-knob"/></g>' +
    '<rect x="86" y="100" width="190" height="5" rx="2" class="rw-plank"/><rect x="86" y="136" width="190" height="5" rx="2" class="rw-plank"/>' +
    '<path d="M92 105v4M270 105v4" class="rw-brk"/>' +
    '<rect x="60" y="138" width="280" height="4" class="rw-base"/>' +
    '<defs><linearGradient id="wl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>' +
    '<radialGradient id="sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#FFF7D6" stop-opacity=".55"/><stop offset="1" stop-color="#FFF7D6" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="glow" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#FFE7A3" stop-opacity=".45"/><stop offset="1" stop-color="#FFE7A3" stop-opacity="0"/></radialGradient></defs>' +
    '<rect x="60" y="10" width="280" height="90" fill="url(#wl)"/>' +
    '<rect x="60" y="10" width="280" height="4" class="rw-crown"/><polygon points="0,0 60,10 60,14 0,5" class="rw-crown"/><polygon points="400,0 340,10 340,14 400,5" class="rw-crown"/>' +
    '<polygon points="60,140 340,140 344,146 56,146" fill="rgba(0,0,0,.07)"/>' +
    '<ellipse cx="120" cy="196" rx="70" ry="22" fill="url(#sun)" transform="rotate(-14 120 196)" class="rw-sun"/>' +
    [108, 270].map(x => '<line x1="' + x + '" y1="0" x2="' + x + '" y2="22" stroke="#57534E" stroke-width="1"/><ellipse cx="' + x + '" cy="75" rx="46" ry="60" fill="url(#glow)" class="rw-glow"/><path d="M' + (x - 9) + ' 31q9 -12 18 0z" fill="#334155"/><ellipse cx="' + x + '" cy="31" rx="5" ry="1.8" fill="#FDE68A" class="rw-bulb"/>').join('') +
    '</svg>';
}
/* v13: the side shelf is a cabinet on the left wall under the window, drawn in the wall's perspective (h = 0 top .. 1 floor) */
const wy = (x, h) => x / 6 + h * (230 - 1.5 * x - x / 6);
const sq = (xa, xb, ha, hb) => [[xa, wy(xa, ha)], [xb, wy(xb, ha)], [xb, wy(xb, hb)], [xa, wy(xa, hb)]].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
const SIDE_D = 17, SIDE_ROWS = [.62, .80, .98];
const sideAt = (r, i) => { const h = SIDE_ROWS[r], cx = 14 + i * 26, mid = cx + SIDE_D * .55, sl = (1 / 6 - h * (1.5 + 1 / 6)) * .22; return { x: mid, y: wy(cx, h) + 1.2, deg: Math.atan(sl) * 180 / Math.PI }; };
function sideHtml(items, spot) {
  const P = pts => pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  const W = (x, h) => [x, wy(x, h)], F = (x, h) => [x + SIDE_D, wy(x, h) + 2];        // on the wall / at the front edge
  let s = '<svg class="rsvg gsvg" viewBox="0 0 400 280" preserveAspectRatio="none" aria-hidden="true">';
  s += '<polygon points="' + P([W(4, .40), W(58, .40), W(58, 1), W(4, 1)]) + '" class="rw-gback"/>';
  s += '<polygon points="' + P([W(58, .40), F(58, .40), F(58, 1), W(58, 1)]) + '" class="rw-gbase"/>';
  s += '<polygon points="' + P([W(4, .40), W(58, .40), F(58, .40), F(4, .40)]) + '" class="rw-gtop"/>';
  SIDE_ROWS.forEach(h => {
    s += '<polygon points="' + P([W(4, h), W(58, h), F(58, h), F(4, h)]) + '" class="rw-plank"/>';
    s += '<polygon points="' + P([F(4, h), F(58, h), F(58, h + .02), F(4, h + .02)]) + '" class="rw-gbase"/>';
  });
  s += '</svg>';
  return s + items.map((x, k) => spot(x, sideAt(Math.floor(k / 2), k % 2))).join('');
}
/* a small wooden ledge under wall things that stand (clock, lamp, books, globe) */
const STANDS = ['clock', 'lamp', 'books', 'globe'];
/* the OPEN / CLOSED sign hangs on the door, drawn in the door's own perspective (door: 354,60 390,52 390,214 354,178) */
const dp = (u, v) => [354 + 36 * u, (60 - 8 * u) + v * ((178 + 36 * u) - (60 - 8 * u))];   // u across, v down the door
function doorSign(open) {
  const P = pts => pts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');
  const a = dp(.1, .24), b = dp(.9, .24), c = dp(.9, .36), d = dp(.1, .36), hk = dp(.5, .14), m = dp(.5, .3);
  const k = (b[1] - a[1]) / (b[0] - a[0]), sy = ((c[1] - b[1]) + (d[1] - a[1])) / 2 / 14;
  return '<svg class="rsvg dsign" viewBox="0 0 400 280" preserveAspectRatio="none" aria-hidden="true">' +
    '<polygon points="' + P([dp(.18, .05), dp(.82, .05), dp(.82, .19), dp(.18, .19)]) + '" class="rw-dglass"/>' +
    '<path d="M' + a[0] + ' ' + a[1] + 'L' + hk[0] + ' ' + hk[1] + 'L' + b[0] + ' ' + b[1] + '" class="rw-string"/><circle cx="' + hk[0] + '" cy="' + hk[1] + '" r="1.3" class="rw-knob"/>' +
    '<polygon points="' + P([a, b, c, d]) + '" class="rw-sign ' + (open ? 'open' : 'closed') + '"/>' +
    '<text transform="matrix(1,' + k.toFixed(3) + ',0,' + sy.toFixed(3) + ',' + m[0].toFixed(1) + ',' + (m[1] + 3).toFixed(1) + ')" text-anchor="middle" class="rw-stext">' + esc(open ? t('open') : t('closed')) + '</text></svg>' +
    '<button class="signhit" data-act="toggleOpen" aria-label="' + (open ? t('open') : t('closed')) + '" style="left:' + rx(a[0]) + ';top:' + ry(hk[1]) + ';width:' + rx(b[0] - a[0]) + ';height:' + ry(c[1] - hk[1]) + '"></button>';
}


/* ---------- v14: the big pine tree, dressed for the season or for an event the kid picks (p.room.tree) ---------- */
const TREES = ['auto', 'winter', 'ramadan', 'eid', 'spring', 'summer', 'autumn', 'party', 'none'];
const TREE_E = { auto: '✨', winter: '❄️', ramadan: '🌙', eid: '🎁', spring: '🌸', summer: '☀️', autumn: '🍁', party: '🎈', none: '🌲' };
const treeTheme = p => { const v = (p.room || {}).tree || 'auto'; return v === 'auto' ? seasonNow() : v; };
const BALLS = [[30, 30], [42, 31], [24, 51], [47, 50], [35, 45], [16, 79], [30, 73], [49, 77], [58, 83], [40, 64], [21, 66], [11, 85]];
function pineSvg(th) {
  const tw = (x, y, c, i) => '<circle cx="' + x + '" cy="' + y + '" r="1.6" fill="' + c + '" class="tw" style="animation-delay:-' + (i * .37 % 2).toFixed(2) + 's"/>';
  const lights = cols => [[22, 35], [28, 38], [35, 39], [42, 38], [48, 35], [16, 59], [24, 63], [35, 65], [46, 63], [54, 59], [10, 85], [20, 90], [35, 92], [50, 90], [60, 85]].map((q, i) => tw(q[0], q[1], cols[i % cols.length], i)).join('');
  const balls = (cols, r) => BALLS.map((q, i) => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + (r || 2.8) + '" fill="' + cols[i % cols.length] + '"/><circle cx="' + (q[0] - .9) + '" cy="' + (q[1] - .9) + '" r=".9" fill="#fff" opacity=".7"/>').join('');
  const garland = c => '<path d="M20 35Q35 41 50 35M13 59Q35 68 57 59M7 85Q35 95 63 85" stroke="' + c + '" stroke-width="1.4" fill="none" stroke-dasharray="2.5 1.5"/>';
  const star = c => '<polygon points="35,-3 37.4,3 43.6,3 38.6,7 40.5,13 35,9.4 29.5,13 31.4,7 26.4,3 32.6,3" fill="' + c + '" stroke="#B45309" stroke-width=".6" class="tstar"/>';
  const moon = '<path d="M38 -2a8 8 0 1 0 0 14a6.4 6.4 0 1 1 0 -14z" fill="#FDE047" stroke="#CA8A04" stroke-width=".6" class="tstar"/>';
  const lantern = (x, y, c) => '<path d="M' + x + ' ' + (y - 5) + 'v2" stroke="#78350F" stroke-width=".6"/><path d="M' + (x - 2.4) + ' ' + (y - 3) + 'h4.8l1 3.5-1 3.5h-4.8l-1-3.5z" fill="' + c + '" stroke="#78350F" stroke-width=".5"/><rect x="' + (x - .8) + '" y="' + (y - 1.5) + '" width="1.6" height="3" fill="#FEF3C7" class="tw"/>';
  const emo = (x, y, e, s) => '<text x="' + x + '" y="' + y + '" font-size="' + (s || 7) + '" text-anchor="middle">' + e + '</text>';
  const T = {
    winter: () => garland('#FBBF24') + balls(['#DC2626', '#FBBF24', '#2563EB', '#E5E7EB']) + lights(['#FDE68A', '#FCA5A5', '#93C5FD']) +
      '<path d="M26 36q4 -3 8 0q4 -3 8 0M20 60q5 -3 10 0q5 -3 10 0q5 -3 10 0M12 88q5 -3 10 0q5 -3 10 0q5 -3 10 0q5 -3 10 0" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" opacity=".9"/>' + star('#FACC15'),
    ramadan: () => garland('#F59E0B') + [[24, 50], [47, 49], [16, 78], [35, 72], [55, 80], [30, 31]].map((q, i) => lantern(q[0], q[1], ['#F59E0B', '#DC2626', '#16A34A'][i % 3])).join('') + lights(['#FDE68A']) + moon,
    eid: () => garland('#A78BFA') + balls(['#A78BFA', '#FBBF24', '#34D399', '#F472B6']) + lights(['#FDE68A', '#C4B5FD']) + moon + '<g transform="translate(30 -3) scale(.45)">' + star('#FDE047') + '</g>',
    spring: () => BALLS.map((q, i) => '<g transform="translate(' + q[0] + ' ' + q[1] + ')">' + [0, 72, 144, 216, 288].map(a => '<circle cx="0" cy="-1.8" r="1.6" fill="' + (i % 2 ? '#F9A8D4' : '#FBCFE8') + '" transform="rotate(' + a + ')"/>').join('') + '<circle r="1" fill="#FACC15"/></g>').join('') + emo(52, 30, '🦋', 7) + emo(35, 9, '🌷', 11),
    summer: () => '<path d="M20 35Q35 41 50 35M13 59Q35 68 57 59M7 85Q35 95 63 85" stroke="#0EA5E9" stroke-width=".8" fill="none"/>' +
      [[23, 37], [29, 39], [35, 39.5], [41, 39], [47, 37], [17, 62], [24, 64.5], [31, 65.5], [39, 65.5], [46, 64.5], [53, 62], [11, 88], [19, 90.5], [27, 92], [35, 92.5], [43, 92], [51, 90.5], [59, 88]].map((q, i) => '<path d="M' + (q[0] - 2) + ' ' + q[1] + 'h4l-2 4z" fill="' + ['#EF4444', '#FBBF24', '#22C55E', '#3B82F6', '#EC4899'][i % 5] + '"/>').join('') +
      balls(['#FB923C', '#FDE047'], 2.6) + '<g class="tstar"><circle cx="35" cy="4" r="5" fill="#FDE047"/>' + [0, 45, 90, 135, 180, 225, 270, 315].map(a => '<path d="M35 -4.5v-2.5" stroke="#F59E0B" stroke-width="1.4" stroke-linecap="round" transform="rotate(' + a + ' 35 4)"/>').join('') + '</g>',
    autumn: () => BALLS.map((q, i) => '<ellipse cx="' + q[0] + '" cy="' + q[1] + '" rx="3" ry="1.6" fill="' + ['#EA580C', '#DC2626', '#F59E0B', '#92400E'][i % 4] + '" transform="rotate(' + (i * 47 % 180) + ' ' + q[0] + ' ' + q[1] + ')"/>').join('') + lights(['#FDBA74']) + emo(35, 9, '🍁', 11),
    party: () => '<path d="M20 35Q35 41 50 35M13 59Q35 68 57 59M7 85Q35 95 63 85" stroke="#F472B6" stroke-width="1.2" fill="none" stroke-dasharray="1 2"/>' + balls(['#EF4444', '#3B82F6', '#22C55E', '#FBBF24', '#A855F7']) + lights(['#fff', '#FDE68A']) +
      emo(10, 30, '🎈', 10) + emo(60, 26, '🎈', 9) + star('#F472B6'),
    none: () => ''
  };
  return '<svg viewBox="-4 -8 78 118" class="pinesvg" aria-hidden="true">' +
    '<ellipse cx="35" cy="107" rx="22" ry="3" fill="rgba(0,0,0,.18)"/>' +
    '<rect x="31" y="84" width="8" height="12" fill="#7C4A21"/>' +
    '<path d="M35 42L68 89Q35 97 2 89z" fill="#15803D"/><path d="M35 42L68 89Q50 93 35 93z" fill="#166534"/>' +
    '<path d="M35 20L60 62Q35 69 10 62z" fill="#16A34A"/><path d="M35 20L60 62Q47 66 35 66z" fill="#15803D"/>' +
    '<path d="M35 2L53 37Q35 42 17 37z" fill="#22C55E"/><path d="M35 2L53 37Q44 40 35 40z" fill="#16A34A"/>' +
    (T[th] || T.none)() +
    '<path d="M21 94h28l-3 14h-22z" fill="#B45309"/><rect x="19" y="92" width="32" height="4" rx="1.5" fill="#D97706"/>' +
    ({ eid: emo(12, 107, '🎁', 10) + emo(59, 107, '🎁', 9), autumn: emo(60, 108, '🎃', 10), winter: emo(10, 108, '🎁', 9), party: emo(60, 108, '🎁', 9) }[th] || '') + '</svg>';
}

/* ---------- v14: the aquarium (front right) and the parrot swinging in its cage (back, by the door) ---------- */
const AQ = { x0: 300, x1: 388, top: 204, mid: 248, bot: 278 };
function aquaHtml(p) {
  if (!p.eq.aqua) return '';
  const { x0, x1, top, mid, bot } = AQ, dirty = aquaDirty(p);
  return '<svg class="rsvg aq" viewBox="0 0 400 280" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="aqw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7DD3FC"/><stop offset="1" stop-color="#0EA5E9"/></linearGradient></defs>' +
    '<rect x="' + (x0 + 2) + '" y="' + mid + '" width="' + (x1 - x0 - 4) + '" height="' + (bot - mid) + '" rx="2" fill="#8A5527"/><rect x="' + (x0 + 6) + '" y="' + (mid + 6) + '" width="' + (x1 - x0 - 12) + '" height="' + (bot - mid - 12) + '" rx="1.5" fill="#A86A31"/>' +
    '<rect x="' + x0 + '" y="' + top + '" width="' + (x1 - x0) + '" height="' + (mid - top) + '" rx="3" fill="url(#aqw)" stroke="#E0F2FE" stroke-width="1.6"/>' +
    '<rect x="' + x0 + '" y="' + top + '" width="' + (x1 - x0) + '" height="5" rx="2" fill="#334155"/>' +
    '<path d="M' + (x0 + 1) + ' ' + (mid - 6) + 'q22 -6 43 0t43 0V' + (mid - 1) + 'H' + (x0 + 1) + 'z" fill="#FDE68A"/>' +
    '<path d="M' + (x0 + 8) + ' ' + (mid - 4) + 'q-3 -10 1 -20M' + (x0 + 10) + ' ' + (mid - 4) + 'q4 -9 0 -16M' + (x1 - 8) + ' ' + (mid - 4) + 'q3 -12 -1 -22" stroke="#16A34A" stroke-width="2" fill="none" stroke-linecap="round" class="aqplant"/>' +
    '<rect x="' + (x0 + 3) + '" y="' + (top + 7) + '" width="5" height="' + (mid - top - 14) + '" rx="2" fill="#fff" opacity=".25"/></svg>' +
    '<button class="aqbox' + (dirty ? ' dirty' : '') + '" data-act="aquaTap" aria-label="' + t('d_pet_fish') + '" style="left:' + rx(x0) + ';top:' + ry(top + 6) + ';width:' + rx(x1 - x0) + ';height:' + ry(mid - top - 12) + '"><i class="fish f1">🐠</i><i class="fish f2">🐟</i><i class="fish f3">🐡</i><i class="bubl b1"></i><i class="bubl b2"></i><i class="bubl b3"></i>' + petMood(p, 'pet_fish') + '</button>';
}
const CAGE = [316, 62];
function parrotHtml(p) {
  if (!p.eq.cage) return '';
  const bars = front => '<svg viewBox="0 0 40 52" class="cg">' + (front ? '' : '<path d="M5 50V22a15 15 0 0130 0v28z" fill="rgba(255,255,255,.18)"/>') +
    '<path d="M' + (front ? '5 50V22a15 15 0 0130 0v28' : '12 50V12M28 50V12') + '" stroke="#C9A227" stroke-width="' + (front ? 1.8 : 1) + '" fill="none" opacity="' + (front ? 1 : .6) + '"/>' +
    (front ? '<path d="M11 50V12M16 50V8M20 50V7M24 50V8M29 50V12M5 32h30" stroke="#D4A017" stroke-width="1.1"/><circle cx="20" cy="5" r="2.4" fill="none" stroke="#C9A227" stroke-width="1.4"/><rect x="2" y="48" width="36" height="4" rx="2" fill="#8B5A2B"/>' : '') + '</svg>';
  return '<button class="pcage" data-act="parrotTap" aria-label="' + t('d_pet_parrot') + '" style="left:' + rx(CAGE[0]) + ';top:' + ry(CAGE[1]) + '">' + bars(0) + '<div class="pswing"><span class="pp">🦜</span><b class="pbar"></b></div>' + bars(1) +
    '<svg viewBox="0 0 40 60" class="pstand"><rect x="18.5" y="0" width="3" height="54" fill="#6B4423"/><ellipse cx="20" cy="56" rx="13" ry="3.5" fill="#6B4423"/></svg><i class="pbub" hidden></i>' + petMood(p, 'pet_parrot') + '</button>';
}
/* the parrot repeats words it hears in the shop: a speech bubble, and its voice when sounds are on */
let parrotT = 0, parrotV = 0;
function parrotSay(key, force) {
  const el = $('.pcage .pbub'); if (!el) return;
  const now = Date.now(); if (!force && now - parrotT < 9000) return;
  parrotT = now;
  const txt = t(key, { n: S.cur ? S.cur.shopName : '' }); el.textContent = txt; el.hidden = false;
  const sw = $('.pswing'); if (sw) { sw.classList.remove('talk'); void sw.offsetWidth; sw.classList.add('talk'); }
  clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 2600);
  if (force || now - parrotV > 30000) { parrotV = now; sfx.say(txt); }     // it talks out loud now and then, not for every customer
}
function roomHtml(p, open) {
  const r = p.room, L = shelves();
  const thing = (k, e, size, cls, act) => { const [x, y] = (cls === 'pet' && !ROOM.edit && ROOM.at[k]) || r.pos[k] || (cls === 'pine' ? PINE_AT[k] : 0) || RPOS[k]; const fl = !ONWALL(k), z = cls === 'pet' ? petZ(x, y) : fl ? (y > COUNTER[1] + 6 ? 7 : 4) : 3;
    return '<i class="rdec ' + (cls || '') + '" data-k="' + k + '"' + (act ? ' data-act="' + act + '"' : '') + ' style="left:' + rx(x) + ';top:' + ry(y) + ';' +
      (cls === 'pine' ? 'width:' + (size * depth(y)).toFixed(1) + '%' : 'font-size:' + Math.round(size * (fl ? depth(y) : 1)) + 'px') + ';z-index:' + z + '">' + e + '</i>'; };
  const spot = (x, at) => { const out = x.qty < 1, side = !Array.isArray(at), [sx, sy] = side ? [at.x, at.y] : at;
    return '<button class="rprod' + (side ? ' side' : '') + (out ? ' out' : '') + (out && x.wh > 0 ? ' refill' : '') + '" data-act="prod" data-id="' + x.id + '" style="left:' + rx(sx) + ';top:' + ry(sy) + (side ? ';--sk:' + at.deg.toFixed(1) + 'deg' : '') + '">' + imgOrPh(x) +
      '<span class="rq">' + (out ? '0' : bdi('×' + x.qty)) + '</span>' + (typeof dealBadge === 'function' && dealBadge(x) ? '<span class="rdeal">' + bdi(dealBadge(x)) + '</span>' : '') + '</button>'; };
  const wl = wallLayout(p), wall = Object.keys(wl).map(i => { const k = wl[i], [x, y] = WSLOTS[i];
    const e = k === 'poster' ? (eqOf(p, 'poster') || {}).e : (ROOM_ITEMS.find(q => q[0] === k) || [])[1];
    return e ? (STANDS.includes(k) ? '<b class="ledge" style="left:' + rx(x) + ';top:' + ry(y) + '"></b>' : '<b class="nail" style="left:' + rx(x) + ';top:' + ry(y - 20) + '"></b>') + '<i class="rdec wall" data-k="' + k + '" style="left:' + rx(x) + ';top:' + ry(y) + '">' + e + '</i>' : ''; }).join('');
  const floor = floorThings(p).map(f => f.home ? thing(f.k, nestSvg(f.d.id), 30, 'nest') :
    f.d.slot === 'pet' ? thing(f.k, '<span class="pb">' + f.d.e + '</span>' + petMood(p, f.d.id), 32, 'pet', 'petTap') :
    f.d.id === 'plant_pine' ? thing(f.k, pineSvg(treeTheme(p)), 15, 'pine', 'treeTap') : thing(f.k, f.d.e, 36)).join('');
  const ctr = [eqOf(p, 'counter'), eqOf(p, 'counter', 1)].filter(Boolean).map(d => '<span>' + d.e + '</span>').join('');
  const style = [p.awn ? '--a1:' + p.awn : '', r.wc ? '--wall:' + r.wc : '', r.door ? '--door:' + r.door : ''].filter(Boolean).join(';');
  return '<div class="room' + (open ? '' : ' closed') + (ROOM.edit ? ' edit' : '') + (isEve() ? ' eve' : '') + '" id="room" data-skin="' + p.skin + '" data-wall="' + r.wall + '"' + (style ? ' style="' + style + '"' : '') + '>' + roomSvg(p) +
    '<div class="rsign ' + (p.eq.sign || (tierOf(p).id === 'mega' ? 'gold' : '')) + '" style="left:50%;top:' + ry(14) + '">' + (tierIx(p) ? tierOf(p).e + ' ' : '') + esc(p.shopName) + '</div>' + wall +
    (ROOM.edit ? WSLOTS.slice(0, wallCap(p)).map(([x, y]) => '<b class="wslot" style="left:' + rx(x) + ';top:' + ry(y) + '"></b>').join('') : '') +
    L.w.map((x, i) => spot(x, SPOTS[i])).join('') + sideHtml(L.m, spot) +
    '<div class="rkeeper" style="left:' + rx(COUNTER[0] - 6) + ';top:' + ry(COUNTER[1] - 16) + '">' + mas(p.mascot, 54) + '</div>' +
    '<div class="rcounter" style="left:' + rx(COUNTER[0] - 6) + ';top:' + ry(COUNTER[1]) + '"><span class="creg"><svg viewBox="0 0 40 30"><rect x="4" y="12" width="32" height="16" rx="3" fill="#475569"/><rect x="8" y="2" width="24" height="11" rx="2" fill="#334155"/><rect x="11" y="4.5" width="18" height="6" rx="1" fill="#86EFAC"/><path d="M9 17h4M16 17h4M23 17h4M9 21h4M16 21h4M23 21h4" stroke="#E2E8F0" stroke-width="2"/><rect x="2" y="26" width="36" height="3" rx="1" fill="#1E293B"/></svg></span>' + ctr + '<b class="cname">' + esc(p.shopName) + '</b></div>' + floor +
    aquaHtml(p) + parrotHtml(p) + vipRoomHtml(p) + '<div id="walkers"></div>' + (ROOM.edit ? '' : '<button class="fullb" data-act="fullView" aria-label="' + t(S.full ? 'fullOff' : 'fullOn') + '">' + (S.full ? '✕' : '⛶') + '</button>') +
    doorSign(open) +
    (S.products.length ? '' : '<p class="rempty">' + t('emptyShop') + '</p>') + '</div>' +
    (ROOM.edit ? '<div class="redit"><span>✋ ' + t('roomDrag') + '</span><button class="btn sm" data-act="roomEditDone">' + t('done') + '</button></div>' : '') +
    (L.s.length && !ROOM.edit ? '<button class="stockline" data-act="shelves">📦 ' + t('stockN', { n: L.s.length }) + ' · <u>' + t('arrange') + '</u></button>' : '');
}

/* ---------- moving decorations (edit mode): floor things go anywhere on the floor, wall things snap to a wall slot ---------- */
function roomDrag(room) {
  let el = null, k = '', box = null;
  const raw = e => [(e.clientX - box.left) / box.width * RW, (e.clientY - box.top) / box.height * RH];
  const pos = e => { const [x, y] = raw(e);
    return ONWALL(k) ? [Math.round(Math.max(14, Math.min(334, x))), Math.round(Math.max(24, Math.min(200, y)))] : [Math.round(Math.max(14, Math.min(386, x))), Math.round(Math.max(150, Math.min(276, y)))]; };
  room.addEventListener('pointerdown', e => {
    const t0 = e.target.closest('.rdec'); if (!t0 || !ROOM.edit) return;
    el = t0; k = el.dataset.k; box = room.getBoundingClientRect();
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    el.getAnimations().forEach(a => a.cancel());
    el.classList.add('drag'); e.preventDefault();
  });
  room.addEventListener('pointermove', e => { if (!el) return; const [x, y] = pos(e); el.style.left = rx(x); el.style.top = ry(y); });
  const up = async e => {
    if (!el) return; const [x, y] = pos(e); el.classList.remove('drag'); el = null;
    const p = S.cur, r = p.room;
    if (ONWALL(k)) {                                  // nearest wall slot; a thing already there swaps places
      const cap = wallCap(p), wl = wallLayout(p), from = +Object.keys(wl).find(i => wl[i] === k);
      let best = 0, bd = 1e9;
      for (let i = 0; i < cap; i++) { const d = Math.hypot(WSLOTS[i][0] - x, WSLOTS[i][1] - y); if (d < bd) { bd = d; best = i; } }
      if (wl[best] != null && wl[best] !== k) wl[from] = wl[best]; else delete wl[from];
      wl[best] = k; r.ws = {}; Object.keys(wl).forEach(i => { r.ws[wl[i]] = +i; });
    } else r.pos[k] = [x, y];
    sfx.pop();
    try { await saveP(); } catch (err) { failToast(err); }
    render();
  };
  room.addEventListener('pointerup', up); room.addEventListener('pointercancel', up);
}

/* ---------- pets (v14): they roam the whole floor, go round the counter and the aquarium, and sometimes nap at home ---------- */
const NOGO = [[86, 196, 214, 238], [292, 196, 396, 280], [150, 150, 400, 172]];     // counter, aquarium, the walkway from the door (x0,y0,x1,y1)
const inBox = (x, y) => NOGO.some(([a, b, c, d]) => x > a && x < c && y > b && y < d);
const segOk = (x0, y0, x1, y1) => { for (let i = 1; i <= 12; i++) { const k = i / 12; if (inBox(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)) return false; } return true; };
function petSpot(x0, y0) {
  for (let i = 0; i < 30; i++) {
    const x1 = 24 + Math.random() * 352, y1 = 176 + Math.random() * 98;
    if (!inBox(x1, y1) && segOk(x0, y0, x1, y1) && Math.hypot(x1 - x0, y1 - y0) > 40) return [x1, y1];
  }
  return [x0, y0];
}
const petZ = (x, y) => y < COUNTER[1] + 6 && x > 60 && x < 214 ? 4 : 7;           // only behind the counter does a pet go under it
function petWander(el, gen) {
  const p = S.cur, home = el.dataset.k === 'pet2' ? 'nest2' : 'nest';
  const nest = $('.rdec.nest[data-k="' + home + '"]');
  const go = () => {
    if (!el.isConnected || gen !== ROOM.gen || ROOM.edit) return;
    const x0 = parseFloat(el.style.left) / 100 * RW, y0 = parseFloat(el.style.top) / 100 * RH;
    let to = petSpot(x0, y0), nap = false;
    if (nest && Math.random() < .22) { const n = (p.room.pos[home] || RPOS[home]); if (segOk(x0, y0, n[0], n[1] + 2)) { to = [n[0], n[1] + 2]; nap = true; } }
    const [x1, y1] = to, d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 4 && !nap) { el._nt = setTimeout(go, 1500); return; }
    const pb = el.querySelector('.pb'); if (pb) pb.classList.toggle('flip', x1 > x0);
    el.classList.add('walk'); el.classList.remove('nap');
    el.style.zIndex = Math.min(petZ(x0, y0), petZ(x1, y1));
    const f0 = Math.round(32 * depth(y0)) + 'px', f1 = Math.round(32 * depth(y1)) + 'px';
    const a = el.animate([{ left: rx(x0), top: ry(y0), fontSize: f0 }, { left: rx(x1), top: ry(y1), fontSize: f1 }], { duration: Math.max(1400, d * 42), easing: 'ease-in-out', fill: 'forwards' });
    a.onfinish = () => {
      if (!el.isConnected) return;
      el.style.left = rx(x1); el.style.top = ry(y1); el.style.fontSize = f1; ROOM.at[el.dataset.k] = [x1, y1]; el.style.zIndex = petZ(x1, y1); a.cancel(); el.classList.remove('walk');
      if (nap) { el.classList.add('nap'); el._nt = setTimeout(go, 7000 + Math.random() * 6000); }
      else el._nt = setTimeout(go, 1600 + Math.random() * 3800);
    };
  };
  el._go = go; el._nt = setTimeout(go, 800 + Math.random() * 2500);
}
function petTapFx(el) {
  const pb = el.querySelector('.pb'); if (!pb) return;
  if (el.classList.contains('nap') && el._go) { clearTimeout(el._nt); el._nt = setTimeout(el._go, 1200); }      // a tap wakes a napping pet up
  el.classList.remove('nap');
  pb.classList.remove('hop'); void pb.offsetWidth; pb.classList.add('hop');
  const h = document.createElement('i'); h.className = 'pheart'; h.textContent = '❤️'; el.appendChild(h);
  setTimeout(() => h.remove(), 1000);
}
function fishFx(el) {
  el.classList.remove('dart'); void el.offsetWidth; el.classList.add('dart');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('dart'), 1400);
}
function treeFx(el) {
  el.classList.remove('shine'); void el.offsetWidth; el.classList.add('shine');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('shine'), 1600);
}

/* ---------- walkers ---------- */
function walkerEl(w) {
  const c = w.c, d = document.createElement('button');
  d.className = 'walker'; d.dataset.act = 'shopAs'; d.dataset.id = c.id;
  d.innerHTML = '<span class="wb" style="background:' + (c.color || '#94A3B8') + '"></span>' + avatar(c.mascot, 40, c.hat, c.color) + '<i class="bub">' + w.want + '</i>';
  return d;
}
function walkPath(i) {          // door -> the wall shelf or the middle shelf -> the counter -> door, with pauses (offsets add up to 1)
  const mid = i % 3 === 2, [sx] = SPOTS[i % SPOTS.length];
  const shelf = mid ? [70, 238] : [Math.min(240, sx + (i % 2 ? 8 : -8)), 160], ctr = i % 2 ? [COUNTER[0] + 66, COUNTER[1] - 2] : [COUNTER[0] + 40, COUNTER[1] - 8];   // two places in the queue
  const pts = [[DOOR, 0], [[DOOR[0] - 20, DOOR[1] - 6], .06], [shelf, .26], [shelf, .44], [ctr, .6], [ctr, .78], [[DOOR[0] - 20, DOOR[1] - 6], .94], [DOOR, 1]];
  return pts.map(([[x, y], o]) => ({ offset: o, left: rx(x), top: ry(y), transform: 'translate(-50%,-100%) scale(' + depth(y).toFixed(3) + ')' }));
}
function spawnWalker() {
  const p = S.cur;
  if (!p || S.view !== 'shop' || !$('#room') || ROOM.edit || p.open === false || document.hidden || ROOM.walkers.length >= tierOf(p).walk || !S.customers.length) return;
  const free = S.customers.filter(c => !ROOM.walkers.some(w => w.c.id === c.id));
  if (!free.length) return;
  const c = free[Math.floor(Math.random() * free.length)], k = ROOM.n++;
  const show = onShow(), deal = typeof dealBadge === 'function' && show.find(x => x.qty > 0 && dealBadge(x));
  const fav = (c.favs && c.favs[0]) || (show[k % Math.max(1, show.length)] || {}).cat;
  ROOM.walkers.push({ c, k, t0: performance.now(), dur: 11000 + Math.random() * 3000, want: deal && k % 2 ? '🏷️' : catEmoji(fav || 'other') });
}
function roomMount() {            // after every render: (re)draw the walkers where they are now
  clearInterval(ROOM.timer);
  const gen = ROOM.gen = (ROOM.gen || 0) + 1;              // a newer render replaces this one
  const room = $('#room'), box = $('#walkers');
  if (!room || !box) { ROOM.edit = false; ROOM.at = {}; if (S.full) fullOff(); return; }
  fullBar();
  roomDrag(room);
  coinFly();
  if (ROOM.edit) return;
  const reduce0 = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce0) room.querySelectorAll('.rdec.pet').forEach(el => petWander(el, gen));
  const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = performance.now();
  ROOM.walkers = ROOM.walkers.filter(w => now - w.t0 < w.dur && S.customers.some(c => c.id === w.c.id));
  const draw = w => {
    const bx = $('#walkers'); if (!bx || gen !== ROOM.gen) return;
    const el = walkerEl(w); bx.appendChild(el);
    if (reduce) { const k = walkPath(w.k)[4]; Object.assign(el.style, { left: k.left, top: k.top, transform: k.transform }); return; }
    const a = el.animate(walkPath(w.k), { duration: w.dur, easing: 'linear', fill: 'forwards' });
    const age = Math.max(0, performance.now() - w.t0); a.currentTime = age;
    el.animate([{ marginTop: '0px', rotate: '-3deg' }, { marginTop: '-3px', rotate: '0deg' }, { marginTop: '0px', rotate: '3deg' }, { marginTop: '-3px', rotate: '0deg' }, { marginTop: '0px', rotate: '-3deg' }], { duration: 840, iterations: Infinity });   // steps with a little sway
    w.fx = w.fx || {};
    const at = (k, fn) => { const ms = w.dur * k - age; if (ms > -500 && !w.fx[k]) setTimeout(() => { if (el.isConnected && gen === ROOM.gen && !w.fx[k]) { w.fx[k] = 1; fn(); } }, Math.max(0, ms)); };   // each moment plays once, even when the walker is drawn again
    at(0, () => { doorOpen(true); parrotSay('pWelcome'); });                 // in through the door
    at(.62, () => sfx.beep());                                                 // paying: the register beeps
    at(.8, () => { const b = el.querySelector('.bub'); if (b) b.textContent = '👋'; parrotSay('pThanks'); });
    at(.9, () => doorOpen(false));                                             // out through the door
    a.onfinish = () => { el.remove(); ROOM.walkers = ROOM.walkers.filter(x => x !== w); };
  };
  ROOM.walkers.forEach(draw);
  ROOM.timer = setInterval(() => {
    if (!$('#walkers')) { clearInterval(ROOM.timer); return; }
    const before = ROOM.walkers.length; spawnWalker();
    if (ROOM.walkers.length > before) draw(ROOM.walkers[ROOM.walkers.length - 1]);
  }, 3500);
  if (!ROOM.walkers.length) setTimeout(() => { if (gen === ROOM.gen && $('#walkers') && !ROOM.walkers.length) { spawnWalker(); if (ROOM.walkers[0]) draw(ROOM.walkers[0]); } }, 600);
}

/* ---------- v14 full view: the shop fills the whole screen, turned sideways (landscape) where the phone allows it ---------- */
const FULL_W = 720;                       // the room is laid out at tablet size, then scaled to fit the screen
function fullFit() {
  const r = $('#room'); if (!r || !S.full) return;
  const k = Math.min(innerWidth / FULL_W, innerHeight / (FULL_W * RH / RW));
  r.style.setProperty('--fs', k.toFixed(4));
  const cs = getComputedStyle(r), B = document.body.style;            // the side walls and the floor go on past the edges of the room
  B.setProperty('--fw2', cs.getPropertyValue('--wall2').trim() || '#E9D6BC'); B.setProperty('--ff', cs.getPropertyValue('--floor').trim() || '#E2B887');
  document.body.classList.toggle('portrait', innerHeight > innerWidth * 1.1);
}
function fullBar() {
  let b = $('#fullbar');
  if (!S.full) { if (b) b.remove(); document.body.classList.remove('fullv', 'portrait'); return; }
  document.body.classList.add('fullv');
  if (!b) { b = document.createElement('div'); b.id = 'fullbar'; document.body.appendChild(b); }
  const p = S.cur;
  b.innerHTML = '<span class="fcash" id="fcash">' + ic('coin', 16) + ' <b>' + money(p.cash) + '</b></span>' + (feat(p, 'jars') ? '<span class="fcash">🐷 ' + money(p.jars.save) + '</span>' : '') +
    '<button class="fx" data-act="toggleOpen">' + (p.open !== false ? '🟢' : '🔴') + '</button><button class="fx" data-act="fullView" aria-label="' + t('fullOff') + '">✕</button><i class="fturn">📱↻ ' + t('fullTurn') + '</i>';
  fullFit();
}
async function fullOn() {
  S.full = true; render();
  const d = document.documentElement;
  try { if (d.requestFullscreen && !document.fullscreenElement) await d.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { /* not allowed here: the full view still fills the window */ }
  try { if (screen.orientation && screen.orientation.lock) await screen.orientation.lock('landscape'); } catch (e) { /* iPhone and desktop: the kid turns the phone */ }
  fullFit();
}
function fullOff() {
  if (!S.full) return;
  S.full = false;
  try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* ignore */ }
  try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (e) { /* ignore */ }
  fullBar();
  if ($('#room')) render();
}
window.addEventListener('resize', fullFit);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && S.full && S.fsOn) { S.fsExitT = Date.now(); fullOff(); } S.fsOn = !!document.fullscreenElement; });

/* the door swings open while someone goes in or out; the bell rings when they come in */
function doorOpen(bell) {
  const r = $('#room'); if (!r) return;
  r.classList.add('dopen'); clearTimeout(ROOM.dt); ROOM.dt = setTimeout(() => { const q = $('#room'); if (q) q.classList.remove('dopen'); }, 1300);
  if (bell) sfx.door();
}

/* ---------- flying coins: after a sale or a tip, coins fly from the counter to the cash button ---------- */
function coinFly() {
  const p = S.cur, from = S.flyFrom; S.flyFrom = null;
  if (from == null || !p || !(p.cash > from)) return;
  const cash = S.full ? $('#fcash') : $('#cash'), b = cash && cash.querySelector('b'), src = $('.rcounter') || $('.scene');
  if (!cash || !b || !src) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const a = src.getBoundingClientRect(), z = cash.getBoundingClientRect();
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('i'); c.className = 'flycoin'; c.textContent = '🪙';
    c.style.left = (a.left + a.width / 2) + 'px'; c.style.top = a.top + 'px'; document.body.appendChild(c);
    const dx = z.left + 24 - (a.left + a.width / 2), dy = z.top + z.height / 2 - a.top;
    c.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: 'translate(' + (dx * .3 + (i - 3) * 14) + 'px,' + (dy * .3 - 50) + 'px) scale(1.1)', opacity: 1, offset: .35 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.7)', opacity: 1 }],
      { duration: 900, delay: i * 90, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'both' }).onfinish = () => c.remove();
  }
  const to = p.cash, t0 = performance.now() + 500;
  const step = now => { const k = Math.max(0, Math.min(1, (now - t0) / 700)); if (!b.isConnected) return; b.textContent = money(rnd(from + (to - from) * k)); if (k < 1) requestAnimationFrame(step); else { cash.classList.remove('bump'); void cash.offsetWidth; cash.classList.add('bump'); sfx.coin(); } };
  requestAnimationFrame(step);
}

/* put a decoration out: true, or why not ('two' = already two of this kind, 'space' = the shop would be too full, 'wall' = no free wall slot) */
function placeDecor(p, x) {
  const s = x.slot, room = feat(p, 'room');
  if (!room || !DUO.includes(s)) {
    if (s === 'poster' && room && !p.eq.poster && wallFull(p)) return 'wall';
    if (room && SPACE[s] && !p.eq[s] && spaceUsed(p) + SPACE[s] > 100) return 'space';
    if (s === 'aqua') { p.pets = p.pets || {}; p.pets.pet_fish = Object.assign({ days: 0 }, p.pets.pet_fish); if (!p.pets.pet_fish.cl) p.pets.pet_fish.cl = today(); }
    p.eq[s] = x.id; return true;
  }
  if (p.eq[s] && p.eq2[s]) return 'two';
  const home = s === 'pet' && p.homes[x.id] !== false;
  if (spaceUsed(p) + SPACE[s] + (home ? SPACE.home : 0) > 100) {
    if (home && spaceUsed(p) + SPACE.pet <= 100) p.homes[x.id] = false;      // no room for the home: the pet comes without it
    else return 'space';
  }
  if (p.eq[s]) p.eq2[s] = x.id; else p.eq[s] = x.id;
  return true;
}
