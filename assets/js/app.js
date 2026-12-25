// 無事Call — 單頁應用：hash 路由、外殼互動、PWA
import { $, $$, icon, esc, fmt, toast, sheet, copyText, animate, nav, canonicalPath, shareUrl, QUERY_ROUTES, SITE } from './ui.js';
import { loadData, db, govCount } from './data.js';
import { store, settings, applySettings } from './store.js';
import { go, openQR } from './checker.js';
import { shareCard } from './sharecard.js';
import { home } from './views/home.js';
import { number, url, message, line, batch } from './views/check.js';
import { intel } from './views/intel.js';
import { guideList, guideDetail, help, quiz, howto } from './views/learn.js';
import { report, my, about } from './views/me.js';
import { call } from './views/call.js';
import { ccList, ccDetail, numbersHub } from './views/numbers.js';

const main = $('#main');
let current = null;

const ROUTES = {
  '': () => home(), n: (a) => (a ? number(a) : home()), u: (a) => (a ? url(a) : home()), line: (a) => (a ? line(a) : home()),
  msg: () => message(), batch: () => batch(), intel: () => intel(), guide: (a) => (a ? guideDetail(a) : guideList()),
  help: (a) => help(a), quiz: () => quiz(), howto: (a) => howto(a), report: (a) => report(a), my: (a) => my(a || 'history'), about: () => about(),
  cc: (a) => (a ? ccDetail(a) : ccList()), numbers: () => numbersHub(), call: () => call(),
};
const NAV = { '': 'home', n: 'home', u: 'home', line: 'home', msg: 'home', batch: 'home', intel: 'intel', guide: 'guide', help: 'help', my: 'my' };

function parse() {
  const path = location.pathname.replace(/^\/+|\/+$/g, '');
  const anchor = location.hash.slice(1);
  const i = path.indexOf('/');
  const name = i < 0 ? path : path.slice(0, i);
  let arg = i < 0 ? '' : path.slice(i + 1);
  try { arg = decodeURIComponent(arg); } catch { /* 保留原字串 */ }
  // 使用者查的內容在 history.state（見 index.html 開頭的程式），不在網址裡
  const priv = !arg && QUERY_ROUTES.includes(name) && !!history.state?.q;
  if (priv) arg = history.state.q;
  return { name: ROUTES[name] ? name : '', arg, anchor, priv };
}

/** 私人查詢的頁面標題不放號碼或網址：統計程式會記錄標題 */
const PRIVATE_TITLE = { n: '電話號碼查詢結果 — 無事Call', u: '網址檢查結果 — 無事Call', line: 'LINE ID 檢查結果 — 無事Call' };
const routeKey = () => location.pathname + '\n' + (history.state?.q ?? '');

let seq = 0; let lastKey = null;
async function render() {
  if (/^\/(n|u|line)\/?$/.test(location.pathname) && !history.state?.q) history.replaceState(null, '', '/');
  const { name, arg, anchor, priv } = parse(); const my = ++seq;
  const want = canonicalPath(location.pathname);
  if (want !== location.pathname) history.replaceState(history.state, '', want + location.hash);
  lastKey = routeKey();
  const slow = setTimeout(() => { main.setAttribute('aria-busy', 'true'); }, 150);
  let view;
  try { view = await ROUTES[name](arg); } catch (e) { console.error(e); view = { title: '發生錯誤 — 無事Call', html: `<div class="page wrap"><h1 class="h1">糟糕，出了點問題</h1><p class="lead">請重新整理，或回到<a href="/">首頁</a>。</p></div>` }; }
  clearTimeout(slow); if (my !== seq) return;
  const swap = () => {
    window.speechSynthesis?.cancel();
    main.innerHTML = view.html; main.removeAttribute('aria-busy');
    document.title = (priv && PRIVATE_TITLE[name]) || view.title; current = view;
    const canon = document.querySelector('link[rel=canonical]'); if (canon) canon.href = new URL(location.pathname, SITE).href;
    view.mount?.(main);
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === NAV[name]));
    if (anchor) document.getElementById(anchor)?.scrollIntoView(); else window.scrollTo({ top: 0, behavior: 'instant' });
    animate(main);
  };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !reduce && main.dataset.ready) { const vt = document.startViewTransition(swap); vt.ready.catch(() => {}); vt.finished.catch(() => {}); } else swap();
  main.dataset.ready = '1';
}

// ---------- 外殼互動 ----------
const header = $('.header');
addEventListener('scroll', () => header.classList.toggle('scrolled', scrollY > 4), { passive: true });

function syncHeader() {
  const s = settings.get();
  $('[data-elder-toggle]').setAttribute('aria-pressed', !!s.elder);
  const dark = document.documentElement.dataset.theme === 'dark';
  $('[data-theme-toggle]').innerHTML = icon(dark ? 'sun' : 'moon');
}

function mobileMenu() {
  const items = [['/', 'search', '查詢', '電話、簡訊、網址、LINE'], ['/call', 'phoneIn', '他說了什麼？', '講電話時馬上判斷'], ['/intel', 'chart', '詐騙情報', '警政署資料統計'], ['/guide', 'book', '詐騙手法圖鑑', '16 種常見手法'], ['/help', 'lifebuoy', '被騙了怎麼辦', '緊急處理步驟'],
    ['/cc', 'globe', '國碼查詢', '+855、+63 是哪裡'], ['/numbers', 'hash', '號碼總覽', '165、070、0800 是什麼'], ['/batch', 'list', '批次查詢', '一次檢查很多號碼'], ['/quiz', 'star', '防詐小測驗', '兩分鐘測防詐力'], ['/report', 'flag', '回報', '號碼、網址、LINE ID'], ['/howto', 'smartphone', '手機使用教學', '加到主畫面、從簡訊分享'],
    ['/my', 'user', '我的', '紀錄、封鎖名單、設定'], ['/about', 'lock', '隱私與評分方法', '我們的承諾']];
  const s = sheet(`<nav class="mobile-nav">${items.map(([h, i, t, d]) => `<a href="${h}">${icon(i)}<span>${t}<small>${d}</small></span></a>`).join('')}
    <a href="https://sectools.tw/tools?utm_source=bosucall&utm_medium=referral&utm_campaign=mobile_menu" target="_blank" rel="noopener">${icon('grid')}<span>更多資安工具 ↗<small>sectools.tw</small></span></a>
    <a href="https://sectools.tw/support" target="_blank" rel="noopener">${icon('coffee')}<span>小額贊助<small>支持無事Call 持續免費</small></span></a></nav>`, { title: '無事Call' });
  s.el.addEventListener('click', (e) => { if (e.target.closest('a')) s.close(); });
}

// 唸出結論；再按一次停止
function speak(btn) {
  const synth = window.speechSynthesis;
  if (!synth) return toast('這個瀏覽器不支援朗讀', 'info');
  const label = $('span', btn); const on = btn.classList.contains('speaking');
  synth.cancel(); if (on) return;
  const u = new SpeechSynthesisUtterance(btn.dataset.speak);
  u.lang = 'zh-TW'; u.rate = .9;
  const voice = synth.getVoices().find((v) => /^zh[-_](TW|Hant)/i.test(v.lang)); if (voice) u.voice = voice;
  const done = () => { btn.classList.remove('speaking'); label.textContent = '唸給我聽'; };
  u.onend = done; u.onerror = done;
  btn.classList.add('speaking'); label.textContent = '停止'; synth.speak(u);
}

// PWA 安裝
let installEvt = null;
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
addEventListener('appinstalled', () => { installEvt = null; toast('已加到主畫面'); });
function install() {
  if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return toast('你已經在使用 App 版了', 'info');
  if (installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; }); return; }
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  sheet(`<ol class="steps">${ios
    ? `<li><div><h4>點 Safari 下方的「分享」按鈕</h4><p>方框加向上箭頭的圖示。</p></div></li><li><div><h4>往下滑，選「加入主畫面」</h4><p>之後就像 App 一樣，一點就開。</p></div></li>`
    : `<li><div><h4>打開瀏覽器選單（⋮）</h4><p>通常在右上角。</p></div></li><li><div><h4>選「安裝應用程式」或「加到主畫面」</h4><p>之後就像 App 一樣使用，還能離線。</p></div></li>`}</ol>
    <button class="btn btn-block" style="margin-top:18px" data-close>知道了</button>`, { title: '加到主畫面' });
}

document.addEventListener('click', async (e) => {
  // 站內連結改用 History API，不整頁重新載入
  const a = e.target.closest('a[href^="/"]');
  if (a && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !a.target && !a.hasAttribute('download')
    && !/^\/(assets|data)\//.test(a.getAttribute('href'))) {
    e.preventDefault(); nav(a.getAttribute('href'));
  }
  const t = e.target.closest('button, a'); if (!t) return;
  if (t.matches('[data-theme-toggle]')) { const dark = document.documentElement.dataset.theme === 'dark'; settings.set({ theme: dark ? 'light' : 'dark' }); syncHeader(); }
  else if (t.matches('[data-elder-toggle]')) { const s = settings.set({ elder: !settings.get().elder }); syncHeader(); toast(s.elder ? '已開啟長輩模式（大字）' : '已關閉長輩模式', 'type'); }
  else if (t.matches('[data-mobile-menu]')) mobileMenu();
  else if (t.matches('[data-menu-btn]')) { const m = t.closest('[data-menu]'); const open = !m.classList.contains('open'); m.classList.toggle('open', open); t.setAttribute('aria-expanded', open); }
  else if (t.matches('[data-install]')) install();
  else if (t.matches('[data-open-qr]')) openQR();
  else if (t.matches('[data-recheck]')) location.reload();
  else if (t.matches('[data-speak]')) speak(t);
  else if (t.matches('[data-copy]')) copyText(t.dataset.copy, t.dataset.copyMsg);
  else if (t.matches('[data-share-card]')) {
    const data = t.dataset.shareCard === 'message' ? $('#msg-out')?._share : current?.share;
    if (data) shareCard(data, shareUrl());
  } else if (t.matches('[data-block]')) {
    const k = t.dataset.block; const block = store.get('block', []); const names = store.get('blockNames', {});
    const i = block.indexOf(k); const on = i < 0;
    if (on) { block.push(k); names[k] = t.dataset.display; } else block.splice(i, 1);
    store.set('block', block); store.set('blockNames', names);
    t.classList.toggle('btn-on', on); t.classList.toggle('btn-ghost', !on); t.innerHTML = icon('ban') + (on ? '已封鎖' : '加入封鎖');
    toast(on ? '已加入封鎖名單，可到「我的」匯出到手機' : '已從封鎖名單移除', on ? 'ban' : 'check');
  } else if (t.matches('[data-block-all]')) {
    const list = JSON.parse(t.dataset.blockAll); const block = new Set(store.get('block', [])); const names = store.get('blockNames', {});
    list.forEach(([k, d]) => { block.add(k); names[k] = d; }); store.set('block', [...block]); store.set('blockNames', names);
    toast(`已加入 ${list.length} 個號碼`, 'ban'); t.disabled = true;
  } else if (t.matches('[data-focus-check]')) setTimeout(() => $('.checker-input')?.focus(), 400);
  if (!t.closest('[data-menu]')) $$('[data-menu].open').forEach((m) => { m.classList.remove('open'); $('[data-menu-btn]', m).setAttribute('aria-expanded', 'false'); });
});

document.addEventListener('keydown', (e) => {
  if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) {
    const inp = $('.checker-input'); if (inp) { e.preventDefault(); inp.focus(); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  }
  if (e.key === 'Escape') $$('[data-menu].open').forEach((m) => m.classList.remove('open'));
});

matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applySettings(); syncHeader(); });

// ---------- 啟動 ----------
applySettings(); syncHeader();
// index.html 開頭的程式已把網址裡的查詢內容收進 history.state：q＝要查的東西、s＝從其他 App 分享進來的文字
const shared = history.state?.s || '';
const legacy = location.hash.startsWith('#/') ? location.hash.slice(1) : null; // 舊版 #/guide/… 網址
if (legacy) history.replaceState(null, '', canonicalPath(legacy));
else if (shared || location.search) history.replaceState(shared ? null : history.state, '', location.pathname + location.hash);

loadData().then(() => {
  $('#gov-count').textContent = govCount();
  $('#db-count').textContent = fmt(db.reports?._meta?.count || 0);
  addEventListener('bsc:route', render);
  addEventListener('popstate', () => {
    if (/^#goog/.test(location.hash)) return; // Google 全頁廣告會自己加上 #google_vignette
    // 在同一分頁貼上另一個 /n/#… 連結：重新載入，讓最前面的程式先把內容收起來
    if (location.hash && (location.hash.startsWith('#/') || /^\/(n|u|line|report)\/$/.test(location.pathname))) return location.reload();
    // 只改了頁內錨點（#method）就捲動，不重繪
    if (routeKey() === lastKey) { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
    render();
  });
  if (shared) { const before = location.pathname; go(shared); if (location.pathname === before) render(); } else render();
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
export { esc };
