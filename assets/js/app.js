// 無事Call — 單頁應用：hash 路由、外殼互動、PWA
import { $, $$, icon, esc, fmt, toast, sheet, copyText, animate, nav, canonicalPath, shareUrl, enc, SITE } from './ui.js';
import { loadData, db } from './data.js';
import { store, settings, applySettings } from './store.js';
import { go, openQR } from './checker.js';
import { shareCard } from './sharecard.js';
import { home } from './views/home.js';
import { number, url, message, line, batch } from './views/check.js';
import { intel } from './views/intel.js';
import { guideList, guideDetail, help, quiz, howto } from './views/learn.js';
import { report, my, about } from './views/me.js';
import { ccList, ccDetail, numbersHub } from './views/numbers.js';

const main = $('#main');
let current = null;

const ROUTES = {
  '': () => home(), n: (a) => (a ? number(a) : home()), u: (a) => (a ? url(a) : home()), line: (a) => (a ? line(a) : home()),
  msg: () => message(), batch: () => batch(), intel: () => intel(), guide: (a) => (a ? guideDetail(a) : guideList()),
  help: (a) => help(a), quiz: () => quiz(), howto: (a) => howto(a), report: (a) => report(a), my: (a) => my(a || 'history'), about: () => about(),
  cc: (a) => (a ? ccDetail(a) : ccList()), numbers: () => numbersHub(),
};
const NAV = { '': 'home', n: 'home', u: 'home', line: 'home', msg: 'home', batch: 'home', intel: 'intel', guide: 'guide', help: 'help', my: 'my' };

function parse() {
  const path = location.pathname.replace(/^\/+|\/+$/g, '');
  const anchor = location.hash.slice(1);
  const i = path.indexOf('/');
  const name = i < 0 ? path : path.slice(0, i);
  let arg = i < 0 ? '' : path.slice(i + 1);
  try { arg = decodeURIComponent(arg); } catch { /* 保留原字串 */ }
  return { name: ROUTES[name] ? name : '', arg, anchor };
}

let seq = 0; let lastPath = null;
async function render() {
  const { name, arg, anchor } = parse(); const my = ++seq;
  const want = canonicalPath(location.pathname);
  if (want !== location.pathname) history.replaceState(null, '', want + location.hash);
  lastPath = location.pathname;
  const slow = setTimeout(() => { main.setAttribute('aria-busy', 'true'); }, 150);
  let view;
  try { view = await ROUTES[name](arg); } catch (e) { console.error(e); view = { title: '發生錯誤 — 無事Call', html: `<div class="page wrap"><h1 class="h1">糟糕，出了點問題</h1><p class="lead">請重新整理，或回到<a href="/">首頁</a>。</p></div>` }; }
  clearTimeout(slow); if (my !== seq) return;
  const swap = () => {
    main.innerHTML = view.html; main.removeAttribute('aria-busy');
    document.title = view.title; current = view;
    const canon = document.querySelector('link[rel=canonical]'); if (canon) canon.href = new URL(location.pathname, SITE).href;
    view.mount?.(main); animate(main);
    $$('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === NAV[name]));
    if (anchor) document.getElementById(anchor)?.scrollIntoView(); else window.scrollTo({ top: 0, behavior: 'instant' });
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
  const items = [['/', 'search', '查詢', '電話、簡訊、網址、LINE'], ['/intel', 'chart', '詐騙情報', '警政署資料統計'], ['/guide', 'book', '詐騙手法圖鑑', '16 種常見手法'], ['/help', 'lifebuoy', '被騙了怎麼辦', '緊急處理步驟'],
    ['/cc', 'globe', '國碼查詢', '+855、+63 是哪裡'], ['/numbers', 'hash', '號碼總覽', '165、070、0800 是什麼'], ['/batch', 'list', '批次查詢', '一次檢查很多號碼'], ['/quiz', 'star', '防詐小測驗', '兩分鐘測防詐力'], ['/report', 'flag', '回報', '號碼、網址、LINE ID'], ['/howto', 'smartphone', '手機使用教學', '加到主畫面、從簡訊分享'],
    ['/my', 'user', '我的', '紀錄、封鎖名單、設定'], ['/about', 'lock', '隱私與評分方法', '我們的承諾']];
  const s = sheet(`<nav class="mobile-nav">${items.map(([h, i, t, d]) => `<a href="${h}">${icon(i)}<span>${t}<small>${d}</small></span></a>`).join('')}
    <a href="https://sectools.tw/tools?utm_source=bosucall&utm_medium=referral&utm_campaign=mobile_menu" target="_blank" rel="noopener">${icon('grid')}<span>更多資安工具 ↗<small>sectools.tw</small></span></a>
    <a href="https://buymeacoffee.com/stwater20" target="_blank" rel="noopener">${icon('heart')}<span>請我喝杯咖啡 ↗<small>支持無事Call 持續免費</small></span></a></nav>`, { title: '無事Call' });
  s.el.addEventListener('click', (e) => { if (e.target.closest('a')) s.close(); });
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
// 從其他 App「分享」進來（PWA share target）或 ?q= 連結
const params = new URLSearchParams(location.search);
const shared = [params.get('q'), params.get('text'), params.get('url')].filter(Boolean).join(' ').trim();
// 舊版 #/ 網址、分享連結 ?n= ?u= ?line= 轉成正式路徑
const legacy = location.hash.startsWith('#/') ? location.hash.slice(1) : null;
const direct = ['n', 'u', 'line'].map((k) => params.get(k) && `/${k}/${enc(params.get(k))}`).find(Boolean);
if (legacy || direct) history.replaceState(null, '', canonicalPath(legacy || direct));
else if (shared || params.has('source')) history.replaceState(null, '', location.pathname + location.hash);

loadData().then(() => {
  $('#gov-count').textContent = fmt(db.govMeta?._meta?.count || 0);
  $('#db-count').textContent = fmt(db.reports?._meta?.count || 0);
  addEventListener('bsc:route', render);
  addEventListener('popstate', () => {
    // 只改了頁內錨點（#method）就捲動，不重繪
    if (location.pathname === lastPath) { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
    render();
  });
  if (shared) { const before = location.pathname; go(shared); if (location.pathname === before) render(); } else render();
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});
export { esc };
