'use strict';
/* MyShop navigation: the phone back button.
   History holds two entries: the root R and ONE guard G above it, pushed during a tap (Android Chrome ignores
   entries a page adds without a tap). Every back press goes G -> R: we handle it (close a sheet, go up one screen,
   ask in the shop, or warn on the profiles screen) and then step FORWARD to G again. Stepping forward re-uses the
   same entry, so no new entry is created and the browser can never skip it: one press = one step, every time.
   To leave, we stay on R and go back once more. */
const onGuard = () => !!(history.state && history.state.g);
let lastPickerBack = 0, fwdT = 0;
function rearm() {                       // on every tap: make sure the guard entry exists
  if (S.exiting || onGuard()) return;
  history.pushState({ g: 1 }, '');
}
function bounce() {                      // back on the guard after a handled back press
  history.forward();
  clearTimeout(fwdT);
  fwdT = setTimeout(() => { if (!onGuard() && !S.exiting) history.pushState({ g: 1 }, ''); }, 400);   // no forward entry (rare): add a new guard
}
function byeScreen() {
  if ($('#bye')) return;
  const d = document.createElement('div');
  d.id = 'bye'; d.className = 'ov center';
  d.innerHTML = '<div class="sheet"><div style="font-size:54px">👋</div><h2>' + t('byeTitle') + '</h2><p class="muted">' + t('byeHint') + '</p><button class="btn big" data-act="stayBye">' + t('stay') + '</button></div>';
  document.body.appendChild(d);
}
function exitApp() {
  S.exiting = true; clearTimeout(fwdT);
  try { history.go(onGuard() ? -2 : -1); } catch (e) { /* ignore */ }
  setTimeout(() => { try { window.close(); } catch (e) { /* ignore */ } setTimeout(byeScreen, 350); }, 250);
}
function leaveShopBox() {
  sheet('<h2>' + t('leaveShopQ') + '</h2><div class="stack"><button class="btn ghost" data-act="closeSheet">' + ic('shop') + ' ' + t('stay') + '</button>' +
    '<button class="btn" data-act="goProfiles">' + ic('users') + ' ' + t('toProfiles') + '</button>' +
    '<button class="btn red" data-act="exitNow">' + ic('x') + ' ' + t('exitApp') + '</button></div>');
}
function handleBack() {
  if ($('#bye')) { ACT.stayBye(); return; }
  if ($('#ov')) { closeSheet(); return; }           // 1. close an open sheet first
  if (S.full) { fullOff(); return; }                 // 2. leave the full view
  if (Date.now() - (S.fsExitT || 0) < 700) return;  // the same back press already closed the browser's full screen
  const v = S.view;
  if (v === 'shop') { leaveShopBox(); return; }
  if (v === 'picker' || v === 'setup') { toast(t('pressAgain'), '👋'); return; }
  if (v === 'store') { ACT.leaveStore(); return; }
  const m = { item: 'cancelItem', pform: 'cancelForm', cform: 'cancelCust', custs: 'toShop', orders: 'toShop', goals: 'toShop', parent: 'parentDone' }[v];
  if (m) ACT[m]();
}
window.addEventListener('popstate', () => {
  if (S.exiting) return;
  if (onGuard()) { clearTimeout(fwdT); return; }           // our own step forward landed on the guard
  const v = S.view;
  if (!$('#ov') && !$('#bye') && (v === 'picker' || v === 'setup')) {
    if (Date.now() - lastPickerBack < 2400) { exitApp(); return; }   // second press on the profiles screen: leave
    lastPickerBack = Date.now();
    toast(t('pressAgain'), '👋');
  } else handleBack();
  bounce();
});
