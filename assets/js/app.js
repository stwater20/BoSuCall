// BoSuCall — 單頁應用（hash routing，可直接部署在 GitHub Pages）
import { parseNumber, toKey, sanitize } from './numbering.js';
import { analyze, CATEGORIES } from './engine.js';
import { analyzeText, analyzeUrl, setGovDomains } from './scan.js';

const REPO = 'stwater20/BoSuCall';
// 引流：所有連到 sectools.tw 的連結都帶 UTM，方便在對方網站分析成效
const SECTOOLS = 'https://sectools.tw/';
const st = (campaign, content = '') => `${SECTOOLS}?utm_source=bosucall&utm_medium=referral&utm_campaign=${campaign}${content ? '&utm_content=' + content : ''}`;
function sectoolsCta(campaign, title, text) {
  return `<a class="cta-st" href="${st(campaign)}" target="_blank" rel="noopener">
    <span class="cta-ico">🧰</span><span class="cta-txt"><b>${title}</b><small>${text}</small></span><span class="cta-go">sectools.tw →</span></a>`;
}
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const view = $('#view');

// ---------- 本機儲存（隱私優先：只存在你的瀏覽器） ----------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('bsc:' + k)) ?? d; } catch { return d; } },
  set(k, v) { localStorage.setItem('bsc:' + k, JSON.stringify(v)); },
};
const db = { known: {}, reports: {}, govDomains: null, govRumors: null, get local() { return store.get('reports', []); } };

async function loadData() {
  const get = (u) => fetch(u, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [known, reports, govDomains, govRumors] = await Promise.all(['known', 'reports', 'gov-domains', 'gov-rumors'].map((n) => get(`data/${n}.json`)));
  db.known = known; db.reports = reports; db.govDomains = govDomains; db.govRumors = govRumors;
  setGovDomains(govDomains);
  const g = $('#gov-count'); if (g) g.textContent = (govDomains?._meta?.count || 0).toLocaleString();
  const n = reports?._meta?.count || 0;
  const el = $('#db-count'); if (el) el.textContent = n.toLocaleString();
}

function pushHistory(key, display, score) {
  const h = store.get('history', []).filter((x) => x.key !== key);
  h.unshift({ key, display, score, t: Date.now() });
  store.set('history', h.slice(0, 20));
}

// ---------- 共用元件 ----------
function gauge(score, level) {
  const r = 52; const c = 2 * Math.PI * r; const off = c * (1 - score / 100);
  return `<div class="gauge g-${level}" role="img" aria-label="風險分數 ${score} / 100">
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" class="track"/><circle cx="60" cy="60" r="${r}" class="bar" stroke-dasharray="${c}" stroke-dashoffset="${off}"/></svg>
    <div class="gauge-n"><b>${score}</b><small>/100</small></div></div>`;
}
function signalList(signals) {
  return `<ul class="signals">${signals.map((s) => `<li class="sig sig-${s.kind}"><span class="sig-d">${s.delta > 0 ? '+' + s.delta : s.delta < 0 ? s.delta : 'ⓘ'}</span><span>${esc(s.text)}</span></li>`).join('')}</ul>`;
}
function searchBox(value = '', big = true) {
  return `<form class="search ${big ? 'search-big' : ''}" data-search>
    <input name="q" inputmode="tel" autocomplete="off" placeholder="輸入電話號碼，例如 0912-345-678、+855 12 345 678" value="${esc(value)}" aria-label="電話號碼" required>
    <button type="submit">查詢</button></form>`;
}

// ---------- 頁面 ----------
const pages = {};

pages.home = () => {
  const hist = store.get('history', []);
  const examples = [['+422 123 4567', '不存在的國碼'], ['0204-123-456', '付費語音'], ['+855 12 345 678', '柬埔寨'], ['070-1234-5678', '網路電話'], ['165', '反詐騙專線'], ['+1 202 555 0143', '偽冒美國']];
  return `
  <section class="hero">
    <p class="eyebrow">不跟陌生來電客氣 · 不上傳你的通訊錄</p>
    <h1>這通電話，<span class="hl">該不該接？</span></h1>
    <p class="lead">BoSuCall 是網頁版來電風險分析。不用裝 App、不用註冊、不讀你的通訊錄——輸入號碼，三秒給你<strong>有理由</strong>的風險判斷。</p>
    ${searchBox()}
    <div class="chips">試試看：${examples.map(([n, l]) => `<a class="chip" href="#/n/${encodeURIComponent(sanitize(n))}">${esc(n)}<small>${l}</small></a>`).join('')}</div>
  </section>

  ${hist.length ? `<section class="card"><h2 class="h3">最近查詢 <small class="muted">（只存在你的瀏覽器）</small></h2><div class="hist">${hist.slice(0, 8).map((h) => `<a href="#/n/${encodeURIComponent(h.key)}" class="hist-i lv-${scoreLevel(h.score)}">${esc(h.display)}<b>${h.score}</b></a>`).join('')}</div><button class="link" data-clear-history>清除紀錄</button></section>` : ''}

  <section class="grid3">
    <article class="feat"><div class="ico">🧠</div><h3>沒資料也能判斷</h3><p>分析國碼、號段、格式竄改、付費回撥陷阱。那些「查無資料」的網站做不到的，我們用電信編碼規則算給你看。</p></article>
    <article class="feat"><div class="ico">🔍</div><h3>每一分都有理由</h3><p>風險分數逐條列出加減分原因，不是黑箱。你可以自己判斷，也可以拿去跟家人解釋。</p></article>
    <article class="feat"><div class="ico">🛡️</div><h3>隱私優先</h3><p>號碼分析在你的瀏覽器裡完成。不收通訊錄、不追蹤、無第三方廣告。程式碼公開可檢驗。</p></article>
    <article class="feat"><div class="ico">💬</div><h3>簡訊／網址照妖鏡</h3><p>貼上可疑簡訊，辨識「解除分期」「監管帳戶」「保證獲利」等 16 類詐騙話術與釣魚網址。</p><a href="#/scan" class="link">開始檢查 →</a></article>
    <article class="feat"><div class="ico">📣</div><h3>透明的社群回報</h3><p>回報經 GitHub 公開審核後才進資料庫，每一筆都可追溯，沒有灌水的「查詢次數」。</p><a href="#/report" class="link">回報號碼 →</a></article>
    <article class="feat"><div class="ico">🚫</div><h3>一鍵匯出封鎖名單</h3><p>把你標記的號碼匯出成聯絡人檔（vCard），匯入手機後直接設為封鎖。iPhone、Android 都適用。</p><a href="#/my" class="link">我的名單 →</a></article>
  </section>

  <section class="card compare">
    <h2>為什麼不是那些「號碼查詢網站」？</h2>
    <p class="muted">Google 搜尋號碼時，前幾頁常被 SEO 農場霸佔：每個號碼都有一頁、滿版廣告、「已有 1,234 人查詢」，點進去卻什麼都沒有。</p>
    <div class="table-wrap"><table>
      <thead><tr><th></th><th>一般號碼查詢站</th><th>來電辨識 App</th><th class="us">BoSuCall</th></tr></thead>
      <tbody>
        <tr><td>沒人回報過的號碼</td><td>「查無資料」或空白頁</td><td>顯示未知</td><td class="us">依號段／國碼／格式給出風險分析</td></tr>
        <tr><td>判斷理由</td><td>無</td><td>只有標籤</td><td class="us">逐條加減分、可解釋</td></tr>
        <tr><td>廣告</td><td>滿版、彈窗、誤導按鈕</td><td>免費版有廣告</td><td class="us">無第三方廣告</td></tr>
        <tr><td>通訊錄</td><td>—</td><td>部分需上傳通訊錄</td><td class="us">永遠不碰</td></tr>
        <tr><td>需要安裝</td><td>不用</td><td>要</td><td class="us">不用（可加到主畫面）</td></tr>
        <tr><td>資料可追溯</td><td>匿名留言、難以查證</td><td>不公開</td><td class="us">公開審核紀錄</td></tr>
        <tr><td>簡訊／網址檢查</td><td>無</td><td>部分付費</td><td class="us">免費</td></tr>
      </tbody></table></div>
  </section>

  ${govSection()}

  ${sectoolsCta('home', '需要更多資安工具？', '到 sectools.tw 找更多免費、好用的資安檢測工具')}

  <section class="card tips">
    <h2>三個絕對規則</h2>
    <ol class="rules">
      <li><b>政府、警察、法院、銀行</b>不會用 <code>+</code> 開頭的國際號碼打給你。</li>
      <li>沒有任何正當理由需要你<b>去 ATM「解除設定」</b>或把<b>驗證碼</b>告訴別人。</li>
      <li>接到可疑電話：<b>一聽、二掛、三查證</b>。掛斷後自己撥 <a href="tel:165">165</a>，不要在通話中轉接。</li>
    </ol>
  </section>`;
};

function govSection() {
  const dm = db.govDomains?._meta; const rumors = db.govRumors?.items || [];
  return `<section class="card gov">
    <h2>串接政府開放資料</h2>
    <p class="muted">BoSuCall 每天自動同步警政署 165 公開資料，分析時直接比對。</p>
    <div class="gov-stats">
      <div><b>${(dm?.count || 0).toLocaleString()}</b><span>警政署已停止解析的涉詐網站</span><small>${dm?.fetched ? '更新於 ' + dm.fetched.slice(0, 10) : '等待首次同步'}</small></div>
      <div><b>${rumors.length}</b><span>165 詐騙闢謠</span><small>簡訊照妖鏡自動比對網址</small></div>
    </div>
    ${rumors.length ? `<h3 class="h4">165 最新闢謠</h3><ul class="rumors">${rumors.slice(0, 5).map((r) => `<li><details><summary>${esc(r.title)} <span class="muted small">${esc(String(r.date).slice(0, 10))}</span></summary><p>${esc(r.body)}</p></details></li>`).join('')}</ul>` : ''}
    <p class="muted small">資料來源：<a href="https://data.gov.tw/dataset/176455" target="_blank" rel="noopener">遭停止解析涉詐網站</a>、<a href="https://data.gov.tw/dataset/38262" target="_blank" rel="noopener">詐騙闢謠專區</a>（內政部警政署，政府資料開放授權條款－第1版）</p>
  </section>`;
}

function scoreLevel(s) { return s >= 80 ? 'danger' : s >= 55 ? 'warn' : s >= 30 ? 'caution' : s >= 10 ? 'neutral' : 'safe'; }

pages.number = (raw) => {
  const res = analyze(raw, db);
  const p = res.parsed;
  pushHistory(res.key, p.display, res.score);
  document.title = `${p.display} 是誰打來的？風險 ${res.score}/100 — BoSuCall`;
  const v = res.verdict;
  const q = (s) => encodeURIComponent(`"${s}"`);
  const variants = (p.variants || []).slice(0, 4);
  const googleQ = encodeURIComponent(variants.map((x) => `"${x}"`).join(' OR '));
  const tallyRows = Object.entries(res.tally).sort((a, b) => b[1] - a[1]);
  const maxT = tallyRows[0]?.[1] || 1;
  const blocked = store.get('block', []).includes(res.key);

  return `
  ${searchBox(p.display, false)}
  <section class="result card lv-${v.level}">
    <div class="result-head">
      ${gauge(res.score, v.level)}
      <div class="result-meta">
        <div class="badge b-${v.level}">${v.label}</div>
        <h1 class="num">${esc(p.display)}</h1>
        <p class="kind">${esc(p.kindLabel)}${p.region ? ' · ' + esc(p.region) : ''}${p.country ? ' · ' + esc(p.country.name) : ''}${res.known?.verified ? ' · <span class="ok">✔ 已驗證</span>' : ''}</p>
        ${res.known ? `<p class="known">${esc(res.known.name)}</p>` : ''}
        ${res.topCategory ? `<p class="top-cat">最多人回報：<b>${esc(CATEGORIES[res.topCategory] || res.topCategory)}</b></p>` : ''}
      </div>
    </div>
    <p class="advice">${esc(v.advice)}</p>
    <div class="actions">
      <a class="btn" href="#/report/${encodeURIComponent(res.key)}">📣 回報這個號碼</a>
      <button class="btn ${blocked ? 'btn-on' : 'btn-ghost'}" data-block="${esc(res.key)}" data-display="${esc(p.display)}">${blocked ? '✔ 已加入封鎖名單' : '🚫 加入封鎖名單'}</button>
      <button class="btn btn-ghost" data-share="${esc(res.key)}">🔗 分享給家人</button>
    </div>
  </section>

  <div class="cols">
    <section class="card">
      <h2 class="h3">判斷依據</h2>
      ${signalList(res.signals)}
      <p class="muted small">基準分 15（任何陌生號碼）。分數只是輔助，來電顯示可以被竄改，請搭配常識判斷。</p>
    </section>
    <section class="card">
      <h2 class="h3">社群回報 <small class="muted">${res.reports.length} 則</small></h2>
      ${tallyRows.length ? `<div class="bars">${tallyRows.map(([k, n]) => `<div class="bar-row"><span>${esc(CATEGORIES[k] || k)}</span><div class="bar-track"><i style="width:${(n / maxT) * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>
        <ul class="notes">${res.reports.filter((r) => r.note).slice(0, 6).map((r) => `<li><span class="muted small">${esc((r.date || '').slice(0, 10))}${r.local ? ' · 你的回報' : ''}</span>${esc(r.note)}</li>`).join('')}</ul>`
        : `<div class="empty"><p>還沒有人回報這個號碼。</p><p class="muted small">我們不會編造查詢次數或假留言。如果它打給你，你可以成為第一個回報的人。</p><a class="btn btn-sm" href="#/report/${encodeURIComponent(res.key)}">成為第一個回報者</a></div>`}
    </section>
  </div>

  <section class="card">
    <h2 class="h3">號碼資訊</h2>
    <dl class="kv">
      <dt>類型</dt><dd>${esc(p.kindLabel)}</dd>
      ${p.region ? `<dt>地區</dt><dd>${esc(p.region)}</dd>` : ''}
      ${p.country ? `<dt>國家／地區</dt><dd>${esc(p.country.name)}（+${esc(p.cc)}）</dd>` : ''}
      ${p.e164 ? `<dt>國際格式</dt><dd><code>${esc(p.e164)}</code></dd>` : ''}
      ${p.national ? `<dt>國內格式</dt><dd><code>${esc(p.national)}</code></dd>` : ''}
      <dt>格式檢查</dt><dd>${p.valid ? '✔ 合法號碼' : '✘ 不合法／可疑'}</dd>
    </dl>
    <h3 class="h4">自己再查證</h3>
    <div class="ext">
      <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${googleQ}">Google（多種格式一次搜）</a>
      <a target="_blank" rel="noopener" href="https://165dashboard.tw/">165 打詐儀錶板</a>
      <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${q(p.national || p.clean)}+詐騙">搜尋「號碼＋詐騙」</a>
      <a href="tel:165">撥打 165 反詐騙專線</a>
    </div>
  </section>
  ${sectoolsCta('number_' + v.level, res.score >= 55 ? '已經接了、點了連結或給了資料？' : '順便檢查你的帳號安全', res.score >= 55 ? '到 sectools.tw 用更多資安工具檢查你的帳號與裝置，盡快止血' : '到 sectools.tw 探索更多免費資安工具')}`;
};

pages.scan = () => `
  <section class="page-head"><h1>簡訊／訊息／網址照妖鏡</h1><p class="lead">把可疑的簡訊、LINE 訊息或網址貼上來。全部在你的瀏覽器分析，內容不會上傳。</p></section>
  <section class="card">
    <form data-scan>
      <textarea name="t" rows="7" placeholder="例如：【蝦皮購物】您的訂單因系統錯誤被設定為批發商，將每月重複扣款，請立即點擊 https://shopee-tw.top/refund 解除設定，否則將持續扣款。" required></textarea>
      <div class="row"><button class="btn" type="submit">分析</button>
      <button class="btn btn-ghost" type="button" data-sample>放入範例</button></div>
    </form>
  </section>
  <div id="scan-out"></div>`;

function renderScan(text) {
  const r = analyzeText(text);
  const out = $('#scan-out');
  out.innerHTML = `
  <section class="card result lv-${r.level}">
    <div class="result-head">${gauge(r.score, r.level)}<div class="result-meta"><div class="badge b-${r.level}">${r.label}</div>
    <p>${r.hits.length ? `命中 ${r.hits.length} 種詐騙話術特徵` : '沒有命中已知詐騙話術'}${r.urls.length ? `，含 ${r.urls.length} 個網址` : ''}</p></div></div>
    ${r.hits.length ? `<h3 class="h4">話術特徵</h3><ul class="signals">${r.hits.map((h) => `<li class="sig sig-risk"><span class="sig-d">+${h.w}</span><span><b>${esc(h.cat)}</b>　<mark>${esc(h.match)}</mark></span></li>`).join('')}</ul>` : ''}
    ${r.urls.map((u) => `<h3 class="h4">網址：<code>${esc(u.raw)}</code> <span class="badge b-${scoreLevel(u.score)}">${u.score}</span></h3>${u.signals.length ? signalList(u.signals) : '<p class="muted">沒有發現明顯異常，但仍建議不要從簡訊點連結，改從官方 App 或自己輸入網址。</p>'}`).join('')}
    ${r.phones.length ? `<h3 class="h4">訊息中的電話</h3><div class="chips">${r.phones.map((ph) => `<a class="chip" href="#/n/${encodeURIComponent(sanitize(ph))}">${esc(ph)}</a>`).join('')}</div>` : ''}
    ${r.urls.some((u) => u.gov) ? '<p class="advice gov-hit">🚨 此訊息中的網址已被<b>警政署刑事局停止解析</b>，確定是涉詐網站。</p>' : ''}
    <p class="advice">${r.score >= 45 ? '不要點連結、不要回覆、不要加 LINE。若已輸入資料或付款，立刻聯絡銀行並撥 165。' : '仍請保持警覺：任何要你點連結、輸入帳密或付款的訊息，都應改從官方管道確認。'}</p>
  </section>
  ${sectoolsCta('scan_' + r.level, '想深入檢查這個網址？', '到 sectools.tw 用更多資安工具進一步分析')}`;
}

pages.report = (raw = '') => {
  const p = raw ? parseNumber(raw) : null;
  return `
  <section class="page-head"><h1>回報號碼</h1><p class="lead">你的回報會立刻存在本機（影響你自己的查詢結果），也可以送到公開審核區，通過後加入全民資料庫。</p></section>
  <section class="card">
    <form data-report class="form">
      <label>電話號碼<input name="num" inputmode="tel" required value="${esc(p ? p.display : '')}" placeholder="0912-345-678"></label>
      <label>類型<select name="cat" required>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
      <label>發生了什麼？<small class="muted">（請勿填寫自己的個資）</small><textarea name="note" rows="4" maxlength="500" placeholder="例：自稱蝦皮客服，說訂單設定錯誤要我去 ATM 解除分期"></textarea></label>
      <fieldset class="row"><label class="check"><input type="checkbox" name="pub" checked> 同時送出公開回報（開啟 GitHub 審核頁面）</label></fieldset>
      <button class="btn" type="submit">送出回報</button>
    </form>
  </section>
  <section class="card muted small"><b>審核機制：</b>公開回報會成為一則 GitHub Issue，維護者確認後加上 <code>verified</code> 標籤，系統每天自動彙整進資料庫。所有紀錄公開可查，避免惡意抹黑正常商家。若你的號碼被誤報，也可以在同一處申訴。</section>`;
};

pages.my = () => {
  const reps = store.get('reports', []);
  const block = store.get('block', []);
  const names = store.get('blockNames', {});
  return `
  <section class="page-head"><h1>我的名單</h1><p class="lead">只存在這台裝置的瀏覽器中。換手機前記得匯出。</p></section>
  <section class="card">
    <h2 class="h3">封鎖名單 <small class="muted">${block.length} 個</small></h2>
    ${block.length ? `<ul class="list">${block.map((k) => `<li><a href="#/n/${encodeURIComponent(k)}">${esc(names[k] || k)}</a><button class="link" data-unblock="${esc(k)}">移除</button></li>`).join('')}</ul>
    <div class="row"><button class="btn" data-export-vcf>匯出 vCard（匯入手機後設為封鎖）</button><button class="btn btn-ghost" data-export-csv>匯出 CSV</button></div>
    <details class="small"><summary>怎麼在手機上封鎖？</summary><p><b>iPhone：</b>用「檔案」開啟 .vcf → 加入聯絡人「BoSuCall 封鎖名單」→ 進入該聯絡人 → 最下方「封鎖此來電者」。</p><p><b>Android：</b>聯絡人 App 匯入 .vcf → 開啟聯絡人 → 右上選單「封鎖號碼」。</p></details>`
    : '<p class="muted">還沒有封鎖任何號碼。在查詢結果頁按「加入封鎖名單」。</p>'}
  </section>
  <section class="card">
    <h2 class="h3">我的回報 <small class="muted">${reps.length} 則</small></h2>
    ${reps.length ? `<ul class="list">${reps.map((r, i) => `<li><a href="#/n/${encodeURIComponent(r.key)}">${esc(r.display)}</a> <span class="tag">${esc(CATEGORIES[r.category])}</span> <span class="muted small">${esc(r.note || '')}</span><button class="link" data-delrep="${i}">刪除</button></li>`).join('')}</ul>` : '<p class="muted">尚無回報。</p>'}
  </section>`;
};

pages.biz = () => `
  <section class="page-head"><p class="eyebrow">BoSuCall for Business</p><h1>讓客戶<span class="hl">敢接</span>你的電話</h1>
  <p class="lead">詐騙讓民眾不敢接陌生來電，連帶正常企業的客服、物流、催收接通率一起崩。BoSuCall 提供「號碼信譽」基礎建設：幫企業證明自己是誰，也幫平台擋掉詐騙。</p></section>
  <section class="grid3">
    <article class="feat"><div class="ico">✅</div><h3>企業認證號碼</h3><p>完成商業登記查核後，你的號碼在 BoSuCall 顯示「已驗證」與企業名稱、來電目的。客戶查詢時直接看到你是誰。</p></article>
    <article class="feat"><div class="ico">⚡</div><h3>號碼風險 API</h3><p>電商、銀行、電信、外送平台在註冊、轉帳、客服環節即時查號碼風險，阻擋人頭帳號與詐騙聯絡。</p></article>
    <article class="feat"><div class="ico">📊</div><h3>品牌偽冒監測</h3><p>即時偵測冒用你品牌名稱的簡訊、網址與電話（例如假客服解除分期），提供下架與通報報告。</p></article>
  </section>
  <section class="card">
    <h2>方案</h2>
    <div class="plans">
      <div class="plan"><h3>個人</h3><p class="price">免費</p><ul><li>號碼查詢／風險分析</li><li>簡訊與網址檢查</li><li>封鎖名單匯出</li><li>無第三方廣告</li></ul></div>
      <div class="plan"><h3>家庭守護</h3><p class="price">NT$49<small>/月</small></p><ul><li>長輩可疑來電／簡訊即時通知子女</li><li>每週家庭防詐報告</li><li>LINE 官方帳號查詢</li><li>優先客服</li></ul></div>
      <div class="plan plan-hl"><h3>企業認證</h3><p class="price">NT$990<small>/號碼/年起</small></p><ul><li>「已驗證」標章與企業名稱</li><li>來電目的說明頁</li><li>誤報申訴快速通道</li><li>接通率報表</li></ul></div>
      <div class="plan"><h3>API／平台</h3><p class="price">按量計費</p><ul><li>號碼與網址風險 API</li><li>每月 1,000 次免費</li><li>SLA 與專屬資料源</li><li>品牌偽冒監測</li></ul></div>
    </div>
    <p class="muted small">價格為規劃中的示意，正式上線前會調整。</p>
  </section>
  <section class="card">
    <h2>市場機會</h2>
    <ul class="bul">
      <li><b>詐騙是全民痛點</b>：台灣每年詐騙財損以數百億元計，政府持續推動打詐綱領，對民間防詐工具需求明確。</li>
      <li><b>信任缺口</b>：部分使用者對既有來電辨識 App 的資料蒐集方式（如通訊錄上傳、跨國股權）有疑慮，想要可檢驗、在地、透明的替代方案。</li>
      <li><b>號碼查詢網站品質低落</b>：搜尋結果被 SEO 內容農場佔據，搜尋流量大、滿意度低，是可以用品質直接搶下的入口。</li>
      <li><b>B2B 才是現金流</b>：企業認證、API、品牌監測的客單價遠高於消費者訂閱，且正常企業本身就是詐騙的受害者。</li>
    </ul>
    <a class="btn" href="https://github.com/${REPO}/issues/new?title=${encodeURIComponent('[企業洽詢] ')}&labels=business" target="_blank" rel="noopener">企業洽詢</a>
  </section>`;

pages.about = () => `
  <section class="page-head"><h1>關於 BoSuCall</h1><p class="lead">「不速 Call」——對付不速之客的來電。</p></section>
  <section class="card prose">
    <h2 class="h3">我們的承諾</h2>
    <ul class="bul">
      <li><b>不碰通訊錄。</b>我們的資料庫只來自公開審核的社群回報與官方公開資訊，不靠收集使用者通訊錄建立。</li>
      <li><b>運算在你的裝置上。</b>號碼解析、風險評分、簡訊分析都在瀏覽器內完成，查詢的號碼不會送到我們的伺服器（本站是靜態網站，根本沒有伺服器）。</li>
      <li><b>沒有第三方廣告與追蹤器。</b></li>
      <li><b>開放原始碼。</b>評分規則全部公開，任何人都能檢驗、指正。</li>
      <li><b>不灌水。</b>沒有資料就說沒有資料，不編造查詢次數與留言。</li>
    </ul>
    <h2 class="h3">免責聲明</h2>
    <p>風險分數為依據公開規則與社群回報的參考資訊，不代表對任何號碼持有人的指控。來電顯示可被竄改，請以 165 及官方管道查證為準。若你的號碼被誤判，請到 <a href="https://github.com/${REPO}/issues" target="_blank" rel="noopener">GitHub</a> 申訴。</p>
  </section>`;

// ---------- 路由 ----------
function route() {
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  const [name, ...rest] = h.split('/');
  const arg = rest.join('/');
  document.title = 'BoSuCall 不速Call — 網頁版來電風險查詢';
  let html;
  switch (name) {
    case 'n': html = arg ? pages.number(arg) : pages.home(); break;
    case 'scan': html = pages.scan(); break;
    case 'report': html = pages.report(arg); break;
    case 'my': html = pages.my(); break;
    case 'biz': html = pages.biz(); break;
    case 'about': html = pages.about(); break;
    default: html = pages.home();
  }
  view.innerHTML = html;
  document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#/' + name));
  window.scrollTo(0, 0);
  const first = view.querySelector('[data-search] input');
  if (first && !name) first.focus();
}

// ---------- 事件 ----------
document.addEventListener('submit', (e) => {
  const f = e.target;
  if (f.matches('[data-search]')) {
    e.preventDefault();
    const q = sanitize(f.q.value);
    if (q) location.hash = '#/n/' + encodeURIComponent(q);
  } else if (f.matches('[data-scan]')) {
    e.preventDefault(); renderScan(f.t.value);
  } else if (f.matches('[data-report]')) {
    e.preventDefault();
    const p = parseNumber(f.num.value);
    const key = toKey(f.num.value);
    if (!p.clean || p.clean === '+') return;
    const rec = { key, display: p.display, category: f.cat.value, note: f.note.value.trim().slice(0, 500), date: new Date().toISOString(), local: true };
    const reps = store.get('reports', []); reps.unshift(rec); store.set('reports', reps);
    if (f.pub.checked) {
      const body = `### 號碼\n${p.e164 || p.clean}\n\n### 類型\n${rec.category}\n\n### 說明\n${rec.note || '（無）'}\n\n<!-- 由 BoSuCall 網頁產生 -->`;
      const url = `https://github.com/${REPO}/issues/new?labels=report&title=${encodeURIComponent(`[回報] ${p.display} ${CATEGORIES[rec.category]}`)}&body=${encodeURIComponent(body)}`;
      window.open(url, '_blank', 'noopener');
    }
    toast('已記錄回報，謝謝你！');
    location.hash = '#/n/' + encodeURIComponent(key);
  }
});

document.addEventListener('click', async (e) => {
  const t = e.target.closest('button, [data-sample]');
  if (!t) return;
  if (t.dataset.block !== undefined) {
    const k = t.dataset.block; const block = store.get('block', []); const names = store.get('blockNames', {});
    const i = block.indexOf(k);
    if (i >= 0) block.splice(i, 1); else { block.push(k); names[k] = t.dataset.display; }
    store.set('block', block); store.set('blockNames', names); route();
  } else if (t.dataset.unblock !== undefined) {
    store.set('block', store.get('block', []).filter((k) => k !== t.dataset.unblock)); route();
  } else if (t.dataset.delrep !== undefined) {
    const r = store.get('reports', []); r.splice(+t.dataset.delrep, 1); store.set('reports', r); route();
  } else if (t.dataset.share !== undefined) {
    const url = location.href;
    if (navigator.share) navigator.share({ title: 'BoSuCall 號碼風險', text: '這個號碼的風險分析：', url }).catch(() => {});
    else { await navigator.clipboard?.writeText(url); toast('連結已複製'); }
  } else if (t.hasAttribute('data-sample')) {
    $('[data-scan] textarea').value = '【蝦皮購物】您的訂單因系統錯誤被設定為批發商，將每月重複扣款，請立即點擊 https://shopee-tw.top/refund 解除設定，否則將持續扣款。如有疑問請加LINE ID: shopee886';
  } else if (t.hasAttribute('data-clear-history')) {
    store.set('history', []); route();
  } else if (t.hasAttribute('data-export-vcf')) {
    const block = store.get('block', []);
    const vcf = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:BoSuCall 封鎖名單', 'N:封鎖名單;BoSuCall;;;', ...block.map((k) => `TEL;TYPE=CELL:${k}`), 'NOTE:由 BoSuCall 匯出，請將此聯絡人設為封鎖', 'END:VCARD'].join('\r\n');
    download('bosucall-blocklist.vcf', vcf, 'text/vcard');
  } else if (t.hasAttribute('data-export-csv')) {
    const names = store.get('blockNames', {});
    const csv = 'number,display\n' + store.get('block', []).map((k) => `${k},${names[k] || ''}`).join('\n');
    download('bosucall-blocklist.csv', csv, 'text/csv');
  }
});

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2200);
}

// 從其他 App「分享」號碼進來（PWA share target / ?q=）
const params = new URLSearchParams(location.search);
const shared = params.get('q') || params.get('text');
if (shared && !location.hash) location.hash = '#/n/' + encodeURIComponent(sanitize(shared.match(/\+?[\d\s-]{3,}/)?.[0] || shared));

window.addEventListener('hashchange', route);
loadData().then(route);
route();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
