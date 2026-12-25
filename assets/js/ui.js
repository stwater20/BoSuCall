// 共用 UI 元件與工具
import { icon } from './icons.js';
export { icon };

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = (n) => Number(n || 0).toLocaleString('zh-TW');
export const enc = encodeURIComponent;

export const SITE = 'https://bosucall.sectools.tw/';

// ---------- 路由 ----------
/** 有預先產生 HTML 的頁面（給搜尋引擎），網址統一以 / 結尾 */
export const STATIC_ROUTES = ['msg', 'batch', 'intel', 'guide', 'help', 'quiz', 'howto', 'about', 'cc', 'numbers', 'call'];
/** 帶有查詢內容的頁面：連結寫成 /n/#0912…，內容放在 # 後面（不會送到伺服器），
 *  開啟後立刻收進 history.state，網址列只剩 /n/，統計與廣告程式讀不到使用者查了什麼。 */
export const QUERY_ROUTES = ['n', 'u', 'line', 'report'];
export const resultHref = (kind, value) => `/${kind}/#${enc(value)}`;
const safeDecode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
export function canonicalPath(path) {
  const [p, h = ''] = path.split('#');
  const name = p.split('/')[1] || '';
  const slash = STATIC_ROUTES.includes(name) || /^\/(n|u|line|report|my)$/.test(p);
  const out = slash && !p.endsWith('/') ? p + '/' : p;
  return out + (h ? '#' + h : '');
}
/** 站內換頁（History API）；同一頁再導一次也會重新繪製 */
export function nav(path, { replace = false } = {}) {
  const m = path.match(/^\/(n|u|line|report)\/?#(.+)$/);
  const q = m ? safeDecode(m[2]) : null;
  const to = canonicalPath(m ? `/${m[1]}/` : path);
  const same = to === location.pathname + location.hash && q === (history.state?.q ?? null);
  history[replace || same ? 'replaceState' : 'pushState'](q === null ? null : { q }, '', to);
  dispatchEvent(new CustomEvent('bsc:route'));
}
/** 分享連結：查詢內容放在 # 後面，對方點開才會在他的裝置上分析 */
export function shareUrl() {
  const m = location.pathname.match(/^\/(n|u|line)\/$/); const q = history.state?.q;
  return location.origin + (m && q ? resultHref(m[1], q) : location.pathname);
}
export const REPO = 'stwater20/BoSuCall';
export const COFFEE = 'https://sectools.tw/support';
// 導流：所有連到 sectools.tw 的連結都帶 UTM
export const st = (campaign, path = '/tools') => `https://sectools.tw${path}?utm_source=bosucall&utm_medium=referral&utm_campaign=${campaign}`;

// ---------- 風險等級 ----------
export const LEVELS = {
  danger: { label: '極高風險', icon: 'octagon' },
  warn: { label: '高風險', icon: 'alert' },
  caution: { label: '需留意', icon: 'info' },
  neutral: { label: '資訊不足', icon: 'help' },
  safe: { label: '低風險', icon: 'shieldCheck' },
};
/** 電話分數 → 等級（與 engine.verdictOf 一致） */
export const phoneLevel = (s) => (s >= 80 ? 'danger' : s >= 55 ? 'warn' : s >= 30 ? 'caution' : s >= 10 ? 'neutral' : 'safe');
/** 網址分數 → 等級 */
export const urlLevel = (s) => (s >= 70 ? 'danger' : s >= 45 ? 'warn' : s >= 20 ? 'caution' : 'safe');

export function badge(level, label) {
  return `<span class="badge lv-${level}">${icon(LEVELS[level]?.icon || 'info')}${esc(label || LEVELS[level]?.label)}</span>`;
}

// ---------- 分數儀表 ----------
const R = 70; const C = 2 * Math.PI * R; const ARC = C * 0.75;
export function gauge(score, level, { size = '', caption = '風險分數' } = {}) {
  return `<div class="gauge ${size} lv-${level}" role="img" aria-label="${caption} ${score} / 100">
    <svg viewBox="0 0 168 168"><circle class="g-track" cx="84" cy="84" r="${R}" stroke-dasharray="${ARC} ${C}"/>
    <circle class="g-bar" cx="84" cy="84" r="${R}" stroke-dasharray="0 ${C}" data-to="${(ARC * score) / 100}"/></svg>
    <div class="gauge-c"><b data-count="${score}">${score}</b><small>${caption}</small></div></div>`;
}
/** 掛載後讓儀表與數字動起來 */
export function animate(root = document) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  requestAnimationFrame(() => {
    $$('.g-bar[data-to]', root).forEach((el) => { el.style.strokeDasharray = `${el.dataset.to} ${C}`; });
    $$('[data-count]', root).forEach((el) => {
      const to = +el.dataset.count; if (reduce || !to) { el.textContent = fmt(to); return; }
      const t0 = performance.now(); const d = 500;
      const step = (t) => { const p = Math.min(1, (t - t0) / d); el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - p, 3)))); if (p < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    });
  });
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.remove('wait'); io.unobserve(e.target); } }), { rootMargin: '0px 0px 6% 0px' }) : null;
  if (io && !reduce) $$('.reveal', root).filter((el) => el.getBoundingClientRect().top > innerHeight).forEach((el) => { el.classList.add('wait'); io.observe(el); });
}

// ---------- 判斷依據 ----------
export function signalList(signals) {
  return `<ul class="signals">${signals.map((s) => `<li class="sig sig-${s.kind}"><span class="sig-d">${s.delta > 0 ? '+' + s.delta : s.delta < 0 ? s.delta : icon('info')}</span><span>${esc(s.text)}</span></li>`).join('')}</ul>`;
}

export function todoList(items) {
  return `<ul class="todo">${items.map(([ok, t]) => `<li><span class="tk ${ok ? '' : 'no'}">${icon(ok ? 'check' : 'x')}</span><span>${t}</span></li>`).join('')}</ul>`;
}

/** 唸出結論：給看小字吃力的人。實際朗讀在 app.js（data-speak） */
export const speakBtn = (text) => `<button type="button" class="btn btn-ghost" data-speak="${esc(text)}">${icon('volume')}<span>唸給我聽</span></button>`;

export function sectoolsCard(campaign, title, text) {
  return `<a class="st-card" href="${st(campaign)}" target="_blank" rel="noopener">
    <span class="ico-tile t-ink">${icon('grid')}</span>
    <span class="grow"><b>${esc(title)}</b><small>${esc(text)}</small></span>
    <span class="go">sectools.tw ${icon('external', 'i-sm')}</span></a>`;
}

export function crumbs(items) {
  return `<nav class="crumbs" aria-label="麵包屑">${items.map(([href, label], i) => (i ? icon('right', 'i-sm') : '') + (href ? `<a href="${href}">${esc(label)}</a>` : `<span>${esc(label)}</span>`)).join('')}</nav>`;
}

export function empty(iconName, title, text, action = '') {
  return `<div class="empty"><span class="ico-tile t-ink">${icon(iconName, 'i-lg')}</span><b>${esc(title)}</b><p class="small">${text}</p>${action}</div>`;
}

// ---------- Toast ----------
export function toast(msg, ic = 'check') {
  const el = $('#toast'); if (!el) return;
  el.innerHTML = icon(ic) + `<span>${esc(msg)}</span>`; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2400);
}

// ---------- Sheet（手機為底部抽屜，桌面為置中視窗） ----------
export function sheet(html, { title = '', onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-grab"></div>
    ${title ? `<div class="sheet-head"><h2>${esc(title)}</h2><button class="hdr-btn" data-close aria-label="關閉">${icon('x')}</button></div>` : ''}<div class="sheet-body">${html}</div></div>`;
  const prev = document.activeElement;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); onClose?.(); prev?.focus?.(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  setTimeout(() => wrap.querySelector('button, a, input, textarea')?.focus(), 50);
  return { el: wrap, close };
}

// ---------- 檔案、剪貼簿、分享 ----------
export function download(name, data, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: type + ';charset=utf-8' }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export async function copyText(text, msg = '已複製') {
  try { await navigator.clipboard.writeText(text); toast(msg); } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
    try { document.execCommand('copy'); toast(msg); } catch { toast('無法複製，請手動選取', 'alert'); } t.remove();
  }
}
export async function shareLink({ title, text, url }) {
  if (navigator.share) { try { await navigator.share({ title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copyText(url, '連結已複製，可以貼給家人');
}

export const timeAgo = (t) => {
  const s = (Date.now() - t) / 1000;
  if (s < 60) return '剛剛'; if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小時前`; if (s < 86400 * 30) return `${Math.floor(s / 86400)} 天前`;
  return new Date(t).toLocaleDateString('zh-TW');
};

/** 常見多段式頂級網域：用來找出「真正的網域」 */
const MULTI = ['com.tw', 'org.tw', 'gov.tw', 'edu.tw', 'net.tw', 'idv.tw', 'game.tw', 'ebiz.tw', 'club.tw', 'co.uk', 'org.uk', 'com.cn', 'net.cn', 'com.hk', 'co.jp', 'ne.jp', 'or.jp', 'com.sg', 'com.my', 'co.kr', 'com.au', 'co.th', 'com.vn', 'com.ph'];
export function splitHost(host) {
  const labels = host.split('.');
  const n = MULTI.some((m) => host.endsWith('.' + m)) ? 3 : 2;
  return { sub: labels.slice(0, -n).join('.'), reg: labels.slice(-n).join('.') };
}
