'use strict';
/* MyShop growth (v12): shop levels, the daily chest, special and seasonal customers, the sticker album and pet care.
   Everything is saved in the profile: p.dc (chest), p.vip (today's special customers), p.stk (stickers), p.pets (pet care). */

/* ---------- shop levels: the shop grows with the kid's level (XP) ---------- */
// ws = wall slots, walk = shoppers in the room at once, vip = special customers a day
const TIERS = [
  { id: 'corner', lv: 1, e: '🏪', ws: 4, walk: 3, vip: 1 },
  { id: 'little', lv: 3, e: '🏬', ws: 5, walk: 3, vip: 1 },
  { id: 'big', lv: 5, e: '🏢', ws: 6, walk: 4, vip: 1 },
  { id: 'super', lv: 8, e: '🌟', ws: 6, walk: 4, vip: 2 },
  { id: 'mega', lv: 12, e: '👑', ws: 6, walk: 5, vip: 2 }
];
const tierIx = p => { let i = 0; TIERS.forEach((x, k) => { if (level(p) >= x.lv) i = k; }); return i; };
const tierOf = p => TIERS[tierIx(p)];
function tierUp(p, before) {          // after a level up: say so when the shop itself grows
  const was = TIERS.filter(x => before >= x.lv).length - 1, now = tierIx(p);
  if (now > was) setTimeout(() => { sfx.star(); toast(TIERS[now].e + ' ' + t('tierUp', { n: t('tier_' + TIERS[now].id) })); }, 1500);
}
function tierHtml(p) {
  const i = tierIx(p), T = TIERS[i], N = TIERS[i + 1], lv = level(p);
  const pc = N ? Math.round(Math.min(1, (p.xp - (T.lv - 1) * XPL) / ((N.lv - T.lv) * XPL)) * 100) : 100;
  return '<div class="mis tier"><div class="row" style="margin:0"><span class="te2">' + T.e + '</span><div class="gr"><b>' + t('tier_' + T.id) + '</b><div class="muted small">' + t('level', { n: lv }) +
    (N ? ' · ' + t('tierNext', { n: t('tier_' + N.id), l: N.lv }) : ' · ' + t('tierTop')) + '</div></div></div>' +
    '<div class="xp" style="margin:8px 0"><i style="width:' + pc + '%"></i></div>' +
    '<div class="tiers">' + TIERS.map((x, k) => '<span class="' + (k <= i ? 'on' : '') + '">' + (k <= i ? x.e : '🔒') + '<small>' + t('level', { n: x.lv }) + '</small></span>').join('') + '</div>' +
    (N ? '<p class="muted small" style="margin:6px 0 0">🎁 ' + t('tu_' + N.id) + '</p>' : '') + '</div>';
}

/* ---------- seasons: a few weeks with their own customer, decorations and a category that sells better ---------- */
const SEASONS = {
  winter: { e: '❄️', cat: 'clothes', m: 'penguin' },
  spring: { e: '🌸', cat: 'art', m: 'bunny' },
  summer: { e: '☀️', cat: 'toys', m: 'frog' },
  autumn: { e: '🍂', cat: 'books', m: 'owl' },
  ramadan: { e: '🌙', cat: 'food', m: 'lion' }
};
// Ramadan moves every year: first day to Eid + 2 days (approximate dates)
const RAMADAN = [['2026-02-18', '2026-03-22'], ['2027-02-08', '2027-03-12'], ['2028-01-28', '2028-03-01'], ['2029-01-16', '2029-02-17'], ['2030-01-05', '2030-02-06'], ['2030-12-26', '2031-01-27']];
function seasonNow(day) {
  const d = day || (S.cur ? today() : dkey());
  if (RAMADAN.some(([a, b]) => d >= a && d <= b)) return 'ramadan';
  const m = +d.slice(5, 7);
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}
const seasonOn = s => seasonNow() === s;
const seasonBoost = (cat, day) => SEASONS[seasonNow(day)].cat === cat ? 1.15 : 1;      // robots: the season's category sells a little better

/* ---------- special customers ---------- */
const VIPS = [
  { id: 'chef', m: 'bear', cat: 'food', n: 3 }, { id: 'teacher', m: 'owl', cat: 'books', n: 2 },
  { id: 'artist', m: 'unicorn', cat: 'art', n: 2 }, { id: 'gamer', m: 'robot', cat: 'games', n: 1 },
  { id: 'star', m: 'cat', cat: 'clothes', n: 2 }, { id: 'collector', m: 'monkey', cat: 'toys', n: 2 },
  { id: 'picky', m: 'penguin', cat: '', n: 1 }          // buys anything, but only from a shop rated 4 stars or more
];
const vipDef = id => id.startsWith('s_') ? Object.assign({ id, cat: SEASONS[id.slice(2)].cat, n: 2, m: SEASONS[id.slice(2)].m, season: id.slice(2) }) : VIPS.find(v => v.id === id);
const VIP_BONUS = 20;      // percent extra for great service
function ensureVip(p) {
  const d = today(), cats = Array.from(new Set(onShowAll(p).filter(x => x.qty > 0).map(x => x.cat || 'other')));
  if (p.vip && p.vip.day === d && (p.vip.list.length || !cats.length)) return p.vip;
  const rng = mulberry32(h32(p.id + '|vip|' + d)), list = [], se = seasonNow(d);
  if (cats.includes(SEASONS[se].cat)) list.push({ id: 's_' + se, st: '' });
  const pool = VIPS.filter(v => !v.cat || cats.includes(v.cat));
  while (list.length < tierOf(p).vip && pool.length) list.push({ id: pool.splice(Math.floor(rng() * pool.length), 1)[0].id, st: '' });
  p.vip = { day: d, list: cats.length ? list.slice(0, tierOf(p).vip) : [] };
  return p.vip;
}
const onShowAll = p => feat(p, 'room') ? onShow() : S.products;
const vipNow = p => (ensureVip(p).list.find(v => !v.st) || null);
function vipHtml(v) {
  const V = vipDef(v.id), want = V.cat ? t('vipWants', { n: V.n, c: catEmoji(V.cat) + ' ' + t('cat_' + V.cat) }) : t('vipPicky');
  return '<div class="vipbig">' + avatar(V.m, 84, '👑', '#FBBF24') + '</div><h2 class="center" style="margin:6px 0 0">' + (V.season ? SEASONS[V.season].e + ' ' : '👑 ') + t('vip_' + V.id) + '</h2>' +
    '<p class="center">' + want + '</p><p class="center muted small">💰 ' + t('vipBonus', { n: VIP_BONUS }) + '</p>' +
    '<div class="row"><button class="btn ghost" data-act="vipNo">' + t('vipLater') + '</button><button class="btn" data-act="vipServe">🛍️ ' + t('vipServe') + '</button></div>';
}
async function vipServe(p) {
  const v = vipNow(p); if (!v) return;
  const V = vipDef(v.id);
  if (!V.cat && (p.rr || 4) < 4) {              // the picky customer looks at the stars and leaves
    v.st = 'gone'; await saveP(); closeSheet(); render(); sfx.err(); toast('😤 ' + t('vipLow')); return;
  }
  const items = onShowAll(p).filter(x => x.qty > 0 && (!V.cat || (x.cat || 'other') === V.cat)).sort((a, b) => b.qty - a.qty);
  if (!items.length) { sfx.err(); toast(t('vipNone'), '📦'); return; }
  const x = items[0], q = Math.min(V.n, x.qty), unit = unitLocal(x), sub = rnd(unit * q - freeOf(x, q, unit)), bonus = rnd(sub * VIP_BONUS / 100);
  p.seq = (p.seq || 0) + 1;
  const o = {
    id: uid(), pid: p.id, n: p.seq, cid: 'vip_' + V.id, cname: t('vip_' + V.id), cmas: V.m, chat: '👑', ccol: '#FBBF24', pers: 'generous', src: 'cpu', vip: V.id, seen: true,
    items: [{ id: x.id, name: x.name, qty: q, unit }], sub, free: rnd(unit * q - sub), freeDel: true, disc: 0, pct: 0, code: '', total: sub, cur: curCode(), xp: 0,
    cost: rnd(costOf(x) * q), fee: 0, status: 'ordered', day: today(), ts: Date.now(), review: null, tip: 0, tipc: 1
  };
  x.qty -= q; S.flyFrom = p.cash;
  earn(p, sub, 'sale'); earn(p, bonus, 'tip');
  p.st.rev = rnd(p.st.rev + sub); p.st.sold += q; p.st.orders++; p.st.vips = (p.st.vips || 0) + 1;
  track('items', q); track('order', 1); if (q >= 3) track('big', 1);
  v.st = 'served'; addSticker(p, 'v_' + V.id); addXp(10); checkBadges();
  try { await commit(['products', 'orders', 'profiles'], os => { os.products.put(x); os.orders.put(o); os.profiles.put(p); }); }
  catch (e) { failToast(e); await reloadCur(); render(); return; }
  S.orders.push(o);
  sfx.cha(); closeSheet(); render(); toast('👑 ' + t('vipThanks', { n: money(bonus) }));
}

/* ---------- the daily chest: finish all of today's missions, open the chest; a streak of days gives more ---------- */
function chestState(p) {
  const ms = ensureMissions(p), done = ms.list.filter(m => m.claimed).length, dc = p.dc || {};
  return { done, n: ms.list.length, opened: dc.day === ms.day, streak: dc.day === ms.day || dc.day === addDays(ms.day, -1) ? dc.streak || 0 : 0 };
}
const chestPrize = streak => lp(3 + Math.min(5, streak));
function chestHtml(p) {
  const c = chestState(p), ready = c.done >= c.n && !c.opened;
  return '<div class="mis chest' + (ready ? ' ready' : '') + '"><div class="row" style="margin:0"><span class="te2">' + (c.opened ? '🎉' : '🎁') + '</span><div class="gr"><b>' + t('chestT') + '</b><div class="muted small">' +
    (c.opened ? t('chestDone') : t('chestHint', { d: c.done, n: c.n })) + (c.streak ? ' · 🔥 ' + t('streak', { n: c.streak }) : '') + '</div></div>' +
    (ready ? '<button class="btn sm" style="width:auto;margin:0" data-act="chest">' + t('chestOpen') + '</button>' : '') + '</div></div>';
}
async function openChest(p) {
  const c = chestState(p); if (c.done < c.n || c.opened) return;
  const streak = c.streak + 1, prize = chestPrize(streak), lucky = LUCKY.map((e, i) => 'l_' + i).filter(id => !(p.stk || []).includes(id));
  const st = lucky.length ? lucky[Math.floor(Math.random() * lucky.length)] : '';
  p.dc = { day: ensureMissions(p).day, streak };
  earn(p, prize, 'mission'); addXp(5); if (st) addSticker(p, st);
  checkBadges(); await saveP(); sfx.up();
  sheet('<div class="chestfx">🎁</div><h2 class="center">' + t('chestGot') + '</h2><p class="center big2">🪙 ' + bdi('+' + money(prize)) + '</p>' +
    (st ? '<p class="center">📒 ' + t('stkNew') + ' <span class="big2">' + LUCKY[+st.slice(2)] + '</span></p>' : '') + '<p class="center muted small">🔥 ' + t('streak', { n: streak }) + ' · ' + t('streakHint') + '</p>' +
    '<button class="btn big" data-act="closeSheet">' + t('ok') + '</button>');
  render();
}

/* ---------- sticker album: pages fill while playing; a full page gives a prize ---------- */
const LUCKY = ['🦄', '🐉', '🌈', '🍀', '🎈', '🚀', '🍩', '🎸'];
const PAGES = [
  { id: 'pets', e: '🐾', items: () => DECOR.filter(d => PET_SLOTS.includes(d.slot)).map(d => [d.id, d.e]) },
  { id: 'posters', e: '🖼️', items: () => DECOR.filter(d => d.slot === 'poster').map(d => [d.id, d.e]) },
  { id: 'visitors', e: '👑', items: () => VIPS.map(v => ['v_' + v.id, avatar(v.m, 34, '👑', '#FBBF24')]).concat(Object.keys(SEASONS).map(s => ['v_s_' + s, avatar(SEASONS[s].m, 34, SEASONS[s].e, '#BAE6FD')])) },
  { id: 'seasons', e: '🗓️', items: () => Object.keys(SEASONS).map(s => ['s_' + s, SEASONS[s].e]) },
  { id: 'lucky', e: '🍀', items: () => LUCKY.map((e, i) => ['l_' + i, e]) }
];
const PAGE_PRIZE = 10;
const hasStk = (p, id) => (p.stk || []).includes(id) || p.owned.includes(id);
function addSticker(p, id) { p.stk = p.stk || []; if (!p.stk.includes(id)) p.stk.push(id); }
function stkCount(p) { return PAGES.reduce((a, g) => a + g.items().filter(([id]) => hasStk(p, id)).length, 0); }
function checkStickers(p) {           // called with the badges: say "new sticker" once, and mark full pages
  addSticker(p, 's_' + seasonNow());
  const n = stkCount(p);
  if (p.stkN != null && n > p.stkN) setTimeout(() => toast('📒 ' + t('stkNew')), 900);
  p.stkN = n;
}
function albumHtml(p) {
  p.stkPg = p.stkPg || [];
  const total = PAGES.reduce((a, g) => a + g.items().length, 0);
  return '<p class="muted small">' + t('albumHint', { n: money(lp(PAGE_PRIZE)) }) + ' · 📒 ' + bdi(stkCount(p) + '/' + total) + '</p>' + PAGES.map(g => {
    const it = g.items(), got = it.filter(([id]) => hasStk(p, id)).length, full = got === it.length, claimed = p.stkPg.includes(g.id);
    return '<div class="mis album"><div class="row" style="margin:0"><b class="gr">' + g.e + ' ' + t('pg_' + g.id) + '</b><span class="muted small">' + bdi(got + '/' + it.length) + '</span>' +
      (full && !claimed ? '<button class="btn sm" style="width:auto;margin:0" data-act="pageClaim" data-id="' + g.id + '">' + t('claim') + '</button>' : claimed ? '<span class="st delivered">✓</span>' : '') + '</div>' +
      '<div class="stks">' + it.map(([id, e]) => '<span class="stk' + (hasStk(p, id) ? '' : ' no') + '">' + (hasStk(p, id) ? e : '?') + '</span>').join('') + '</div></div>';
  }).join('');
}
async function pageClaim(p, id) {
  const g = PAGES.find(x => x.id === id); p.stkPg = p.stkPg || [];
  if (!g || p.stkPg.includes(id) || !g.items().every(([k]) => hasStk(p, k))) return;
  p.stkPg.push(id); earn(p, lp(PAGE_PRIZE), 'mission'); addXp(10);
  sfx.up(); checkBadges(); await saveP(); render(); toast('📒 ' + t('pageDone') + ' ' + iso('+' + money(lp(PAGE_PRIZE))));
}

/* ---------- pet care: feed each pet once a day; happy pets bring a few more customers ---------- */
const PET_FOOD = 0.5;
const PET_SLOTS = ['pet', 'cage', 'aqua'];
const petsOut = p => [p.eq.pet, (p.eq2 || {}).pet, p.eq.cage, p.eq.aqua].filter(Boolean);
/* v14: the aquarium gets cloudy 3 days after its last clean; a cloudy tank does not make the fish happy */
const AQUA_DAYS = 3;
const aquaDirty = p => !!p.eq.aqua && (((p.pets || {}).pet_fish || {}).cl || '') < addDays(today(), -AQUA_DAYS);
async function aquaClean(p) {
  if (!aquaDirty(p)) return;
  p.pets = p.pets || {}; const q = p.pets.pet_fish = Object.assign({ days: 0 }, p.pets.pet_fish); q.cl = today();
  addXp(2); checkBadges(); await saveP(); sfx.bubble(); render(); toast('🐠 ' + t('aquaClean'), '✨');
}
const petFed = (p, id) => ((p.pets || {})[id] || {}).fed === today();
const petHappy = (p, id, day) => { const f = ((p.pets || {})[id] || {}).fed; return !!f && f >= addDays(day || today(), -1) && !(id === 'pet_fish' && aquaDirty(p)); };
const petBonus = (p, day) => 0.03 * petsOut(p).filter(id => petHappy(p, id, day)).length;
function petMood(p, id) { return feat(p, 'pets') && !petFed(p, id) ? '<i class="pmood">🍖</i>' : ''; }
async function feedPet(p, id) {
  if (!petsOut(p).includes(id) || petFed(p, id)) return;
  const cost = lp(PET_FOOD);
  if (p.cash < cost) { toast(t('notEnough'), '⚠️'); sfx.err(); return; }
  pay(p, cost, 'pet');
  p.pets = p.pets || {}; const q = p.pets[id] = Object.assign({ days: 0 }, p.pets[id]); q.fed = today(); q.days++;
  p.st.fed = (p.st.fed || 0) + 1; addXp(2); checkBadges();
  await saveP(); sfx.pet(id); render(); toast((DECOR.find(d => d.id === id) || {}).e + ' ' + t('petYum'));
}
async function feedAll(p) {               // v14: one tap feeds every hungry pet
  const list = petsOut(p).filter(id => !petFed(p, id)), cost = rnd(lp(PET_FOOD) * list.length);
  if (!list.length) return;
  if (p.cash < cost) { toast(t('notEnough'), '⚠️'); sfx.err(); return; }
  pay(p, cost, 'pet'); p.pets = p.pets || {};
  list.forEach(id => { const q = p.pets[id] = Object.assign({ days: 0 }, p.pets[id]); q.fed = today(); q.days++; });
  p.st.fed = (p.st.fed || 0) + list.length; addXp(2 * list.length); checkBadges();
  await saveP(); sfx.pet(list[0]); render(); toast(list.map(id => (DECOR.find(d => d.id === id) || {}).e).join('') + ' ' + t('petYum'));
}
async function petPat(p, id) {            // the first pat of the day gives a little XP
  p.pets = p.pets || {}; const q = p.pets[id] = Object.assign({ days: 0 }, p.pets[id]);
  if (q.pat === today()) return;
  q.pat = today(); addXp(1); await saveP();
}
const hearts = (p, id) => { const n = Math.min(5, 1 + Math.floor((((p.pets || {})[id] || {}).days || 0) / 3)); return '❤️'.repeat(n) + '🤍'.repeat(5 - n); };

/* ---------- the cards on the shop screen ---------- */
function growCards(p) {
  let h = '';
  const se = seasonNow();
  h += '<div class="evt season">' + SEASONS[se].e + ' ' + t('se_' + se) + ' · ' + t('seasonHint', { c: catEmoji(SEASONS[se].cat) + ' ' + t('cat_' + SEASONS[se].cat) }) + '</div>';
  const v = p.open !== false && feat(p, 'vips') ? vipNow(p) : null;
  if (v) { const V = vipDef(v.id); h += '<button class="card2 vipc" data-act="vip">' + avatar(V.m, 40, '👑', '#FBBF24') + '<span class="gr"><b>' + t('vipHere', { n: t('vip_' + V.id) }) + '</b><small class="muted"> ' + (V.cat ? catEmoji(V.cat) + ' ×' + V.n : '⭐ 4+') + '</small></span><u>' + t('vipSee') + '</u></button>'; }
  const hungry = feat(p, 'pets') && feat(p, 'room') ? petsOut(p).filter(id => !petFed(p, id)) : [];
  if (hungry.length > 1) h += '<div class="card2 petc"><span class="te2">' + hungry.map(id => (DECOR.find(x => x.id === id) || {}).e).join('') + '</span><span class="gr"><b>' + t('petsHungry', { n: hungry.length }) + '</b></span><button class="btn sm" style="width:auto;margin:0" data-act="feedAll">🍖 ' + money(rnd(lp(PET_FOOD) * hungry.length)) + '</button></div>';
  else hungry.forEach(id => {
    const d = DECOR.find(x => x.id === id); if (!d) return;
    h += '<div class="card2 petc"><span class="te2">' + d.e + '</span><span class="gr"><b>' + t('petHungry', { n: t('d_' + id) }) + '</b><small class="muted"> ' + hearts(p, id) + '</small></span><button class="btn sm" style="width:auto;margin:0" data-act="feed" data-id="' + id + '">🍖 ' + money(lp(PET_FOOD)) + '</button></div>';
  });
  if (feat(p, 'pets') && feat(p, 'room') && aquaDirty(p)) h += '<div class="card2 petc"><span class="te2">🫧</span><span class="gr"><b>' + t('aquaDirty') + '</b></span><button class="btn sm blue" style="width:auto;margin:0" data-act="aquaClean">🧽 ' + t('aquaCleanB') + '</button></div>';
  const c = chestState(p);
  h += '<button class="dline' + (c.done >= c.n && !c.opened ? ' ready' : '') + '" data-act="goals">🎯 ' + t('dailyT') + ' ' + bdi(c.done + '/' + c.n) + ' ' + (c.opened ? '🎉' : '🎁') + (c.streak ? ' · 🔥 ' + c.streak : '') + '</button>';
  return h;
}
/* the special customer waits by the counter in the walk-in room */
function vipRoomHtml(p) {
  const v = p.open !== false && feat(p, 'vips') ? vipNow(p) : null; if (!v) return '';
  const V = vipDef(v.id);
  return '<button class="rvip" data-act="vip" style="left:' + rx(214) + ';top:' + ry(240) + '" aria-label="' + t('vip_' + V.id) + '">' + avatar(V.m, 40, '👑', '#FBBF24') + '<i class="bub">' + (V.cat ? catEmoji(V.cat) : '⭐') + '</i></button>';
}
