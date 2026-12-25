import { icon, esc, enc, fmt, gauge, signalList, todoList, badge, crumbs, empty, sectoolsCard, speakBtn, phoneLevel, urlLevel, LEVELS, splitHost, SITE, $ } from '../ui.js';
import { checkerHTML, bindChecker } from '../checker.js';
import { analyze, CATEGORIES } from '../engine.js';
import { parseNumber, sanitize, toKey, UNASSIGNED_CC } from '../numbering.js';
import { analyzeText, analyzeUrl, analyzeLine, extractUrls, defang, RULE_CATS } from '../scan.js';
import { hostOfUrl, detect } from '../detect.js';
import { db, ensureGov, reportsFor, govCount } from '../data.js';
import { store, pushHistory } from '../store.js';
import { guideFor, GUIDE } from '../content.js';
import { guideCard } from './home.js';

// ---------- 共用區塊 ----------
function communityCard(key, reports, target) {
  const tally = {};
  reports.forEach((r) => { tally[r.category] = (tally[r.category] || 0) + (r.weight || 1); });
  const rows = Object.entries(tally).sort((a, b) => b[1] - a[1]); const max = rows[0]?.[1] || 1;
  const scam = (k) => k.startsWith('scam_') || k === 'wangiri';
  return `<section class="card"><div class="card-head"><h2>${icon('users')}社群回報</h2><span class="count">${reports.length} 則</span></div>
    ${rows.length ? `<div class="bars">${rows.map(([k, n]) => `<div class="bar-row lv-${scam(k) ? 'danger' : ['safe', 'business', 'delivery'].includes(k) ? 'safe' : 'warn'}"><span>${esc(CATEGORIES[k] || k)}</span><div class="bar-track"><i style="width:${(n / max) * 100}%"></i></div><b>${n}</b></div>`).join('')}</div>
      <ul class="notes">${reports.filter((r) => r.note).slice(0, 6).map((r) => `<li><span class="tiny faint">${esc((r.date || '').slice(0, 10))}${r.local ? '・你的回報' : r.source ? `・<a href="${esc(r.source)}" target="_blank" rel="noopener">公開審核紀錄</a>` : ''}</span>${esc(r.note)}</li>`).join('')}</ul>
      <a class="btn btn-soft btn-sm" style="margin-top:14px" href="/report/#${enc(target)}">${icon('flag', 'i-sm')}我也要回報</a>`
    : `<div class="report-empty"><p>還沒有人回報。如果它找上你，回報能提醒其他人。</p><a class="btn btn-ghost btn-sm" href="/report/#${enc(target)}">${icon('flag', 'i-sm')}我要回報</a></div>`}
  </section>`;
}

function shareBtn(kind) { return `<button class="btn btn-ghost" data-share-card="${kind}">${icon('share')}分享給家人</button>`; }

function slimSearch(mode, value) {
  return `<div style="margin-bottom:18px">${checkerHTML({ mode, value })}</div>`;
}
/** 結果頁頂端：麵包屑＋「再查一個」，點了直接展開輸入框 */
function topRow(trail) {
  return `<div class="crumb-row">${crumbs(trail)}<button type="button" class="btn btn-ghost btn-sm" data-again aria-expanded="false">${icon('search', 'i-sm')}再查一個</button></div><div class="again" hidden>${checkerHTML()}</div>`;
}
function bindAgain(root) {
  const b = $('[data-again]', root); const box = $('.again', root); if (!b) return;
  b.addEventListener('click', () => { box.hidden = !box.hidden; b.setAttribute('aria-expanded', !box.hidden); if (!box.hidden) $('.checker-input', box).focus(); });
}

const TODO = {
  phone: {
    danger: [[false, '<b>不要接、不要回撥。</b>真的有事的機關會用正式管道聯絡你。'], [false, '<b>不給驗證碼、帳號、身分證</b>，也不要依指示操作 ATM 或網銀。'], [true, '掛斷後自己撥 <a href="tel:165">165</a> 查證。'], [true, '加入封鎖名單，並回報提醒其他人。']],
    warn: [[false, '<b>建議不接聽。</b>若接了，絕不提供個資或驗證碼。'], [false, '不要依對方指示操作任何轉帳。'], [true, '對方自稱機關或銀行，掛斷後自己查官方電話回撥。'], [true, '有疑慮就撥 <a href="tel:165">165</a>。']],
    caution: [[true, '接聽時先問清楚對方是誰、找你什麼事。'], [true, '用官網上的電話自己回撥確認。'], [false, '不要在通話中被轉接到「銀行」或「警察」。']],
    neutral: [[true, '陌生號碼：<b>一聽、二掛、三查證</b>。'], [true, '對方要求轉帳、操作 ATM 或給驗證碼，就是詐騙。'], [true, '接到可疑電話，回報給大家知道。']],
    safe: [[true, '看起來是正常或官方號碼。'], [false, '但來電顯示可以被竄改：<b>只要被要求轉帳，就掛斷查證</b>。']],
  },
  url: {
    danger: [[false, '<b>不要打開這個網址</b>，也不要轉傳給別人。'], [false, '已經輸入帳密、信用卡？立刻到<a href="/help/link">緊急處理</a>。'], [true, '回報網址，並撥 <a href="tel:165">165</a> 檢舉。']],
    warn: [[false, '<b>建議不要打開。</b>'], [true, '改從官方 App 或自己輸入官網網址。'], [true, '已輸入資料請看<a href="/help/link">緊急處理</a>。']],
    caution: [[true, '確認網址拼字和官方網域完全一樣。'], [false, '不要在這個網站輸入帳密或卡號。'], [true, '從官方 App 或書籤進入比較安全。']],
    safe: [[true, '沒有發現明顯異常。'], [false, '仍建議不要從簡訊點連結：<b>從官方 App 或自己輸入網址</b>最安全。']],
  },
};

function verdictBlock({ level, score, label, kicker, title, meta, say, advice, actions, extra = '', caption = '風險分數' }) {
  return `<section class="verdict lv-${level}">
    <div class="verdict-main">${gauge(score, level, { caption })}
      <div><div class="row" style="gap:8px">${badge(level, label)}<span class="tiny faint">${esc(kicker)}</span></div>
        <h1 class="verdict-title">${esc(title)}</h1><div class="verdict-meta">${meta}</div></div></div>
    ${extra}
    <div class="verdict-advice">${icon(LEVELS[level]?.icon || 'info')}<div><b class="verdict-say">${esc(say)}</b>${advice}</div></div>
    <div class="verdict-actions">${actions}${speakBtn(`${label}。${say}${String(advice).replace(/<[^>]+>/g, '')}`)}</div>
  </section>`;
}

/** 一句話結論：先講該怎麼做，再看分數 */
const SAY = {
  url: { neutral: '還不能確定，先不要打開。', danger: '不要打開這個網址。', warn: '先不要打開。', caution: '先確認是不是官網。', safe: '沒有發現異常。' },
  message: { neutral: '還沒檢查完，先不要點連結。', danger: '這是詐騙的機率很高，不要點也不要回。', warn: '先不要點連結、不要回覆。', caution: '先查證，再決定要不要理它。', safe: '沒有發現詐騙話術。' },
  line: { danger: '不要加這個帳號。', warn: '先不要加好友。', caution: '加好友前先查證。', neutral: '從名稱看不出問題。' },
};
/** 警政署清單沒載到：明講沒有比對，不能讓人以為安全 */
const offlineNote = () => `<div class="gov-banner gov-offline">${icon('alert')}<div><b>這次沒有比對到警政署清單</b><div class="small muted">可能是網路不穩。下面只是依網址特徵判斷，請重新檢查一次。</div><button type="button" class="btn btn-ghost btn-sm" data-recheck>${icon('refresh', 'i-sm')}重新檢查</button></div></div>`;
const callCard = () => `<a class="call-link" href="/call/"><span class="ico-tile t-warn">${icon('phoneIn')}</span><span class="grow"><b>已經接了？看他說了什麼</b><small>勾選他說的話，立刻知道要不要掛</small></span>${icon('right')}</a>`;
const fixLink = (key) => `<a class="small link-u fix-link" href="/report/#${enc('fix:' + key)}">判斷有誤？申請更正</a>`;

// ---------- 電話 ----------
export function number(raw) {
  const res = analyze(raw, { ...db, local: db.local });
  const p = res.parsed; const sms = p.kind === 'smscode';
  const v = sms ? { ...res.verdict, say: '這是傳簡訊用的代碼。', advice: '它不會打電話給你；來電顯示這個號碼就是假的。簡訊裡有連結時，改從官方 App 確認。' } : res.verdict;
  pushHistory({ type: 'phone', key: res.key, display: p.display, score: res.score, level: v.level });
  const blocked = store.get('block', []).includes(res.key);
  const variants = (p.variants || []).slice(0, 4);
  const googleQ = enc(variants.map((x) => `"${x}"`).join(' OR '));
  const g = guideFor({ kind: p.kind, category: res.topCategory });
  const meta = [
    [p.scope === 'intl' ? 'globe' : 'smartphone', p.kindLabel],
    p.region && ['home', p.region], p.country && ['globe', `${p.country.name}（+${p.cc}）`],
    res.known?.verified && ['shieldCheck', '已驗證：' + res.known.name],
    res.topCategory && ['users', '最多人回報：' + (CATEGORIES[res.topCategory] || res.topCategory)],
  ].filter(Boolean).map(([i, t]) => `<span>${icon(i)}${esc(t)}</span>`).join('');
  const reasons = res.signals.filter((s) => s.delta > 0).sort((a, b) => b.delta - a.delta).map((s) => s.text);
  const known = res.known?.verified ? res.known : null;
  const official = known && (p.scope === 'short' || p.kind === 'emergency' || p.kind === 'gov');
  const ccLink = p.cc && (p.country || UNASSIGNED_CC.includes(p.cc)) ? `/cc/${p.cc}/` : null;
  const title = known ? `${p.display} 是什麼電話？${known.name}，打來是真的嗎 — 無事Call`
    : res.reports.length ? `${p.display} 是誰打來的？${res.reports.length} 則回報 — 無事Call`
      : `${p.display} 是誰打來的？風險 ${res.score}/100 — 無事Call`;
  return {
    title,
    html: `<div class="page wrap">
      ${topRow([['/', '首頁'], [null, '電話號碼']])}
      ${verdictBlock({
        level: v.level, score: res.score, label: v.label, kicker: '電話號碼', title: p.display, meta, say: v.say, advice: esc(v.advice),
        actions: `<a class="btn" href="/report/#${enc(res.key)}">${icon('flag')}回報這個號碼</a>
          <button class="btn ${blocked ? 'btn-on' : 'btn-ghost'}" data-block="${esc(res.key)}" data-display="${esc(p.display)}">${icon('ban')}${blocked ? '已封鎖' : '加入封鎖'}</button>
          ${shareBtn('phone')}`,
      })}
      <div class="split" style="margin-top:20px">
        <div class="stack" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('activity')}判斷依據</h2><span class="count">${res.signals.length} 項</span></div>
            ${signalList(res.signals)}
            <div class="score-math">基準 15（任何陌生號碼）${res.signals.filter((s) => s.delta).map((s) => (s.delta > 0 ? ' + ' : ' − ') + Math.abs(s.delta)).join('')} → <b style="color:var(--text)">${res.score}</b>（上下限 0–100）</div>
            ${fixLink(res.key)}
          </section>
          ${official || sms ? '' : callCard()}
          ${official ? `<section class="card"><div class="card-head"><h2>${icon('help')}${esc(p.display)} 會打電話給你嗎？</h2></div>
            <p class="muted" style="margin:0 0 10px">${esc(p.display)} 是「${esc(known.name)}」，主要是讓民眾<b>撥打過去</b>的號碼${known.source ? `（${esc(known.source)}）` : ''}。</p>
            <p class="muted" style="margin:0">來電顯示可以被竄改。如果有人用 ${esc(p.display)} 打給你，要求轉帳、監管帳戶、提供存摺或驗證碼，<b>一定是詐騙</b>：直接掛斷，再自己撥打 ${esc(p.display)} 查證。</p></section>` : ''}
          ${communityCard(res.key, res.reports, res.key)}
          <section class="card"><div class="card-head"><h2>${icon('hash')}號碼資訊</h2></div>
            <dl class="kv">
              <dt>類型</dt><dd>${esc(p.kindLabel)}</dd>
              ${p.region ? `<dt>地區</dt><dd>${esc(p.region)}</dd>` : ''}
              ${p.country ? `<dt>國家／地區</dt><dd>${esc(p.country.name)}（+${esc(p.cc)}）${ccLink ? ` <a class="link-u small" href="${ccLink}">國碼說明</a>` : ''}</dd>` : ''}
              ${!p.country && ccLink ? `<dt>國碼</dt><dd>+${esc(p.cc)} 不存在 <a class="link-u small" href="${ccLink}">為什麼？</a></dd>` : ''}
              ${p.e164 ? `<dt>國際格式</dt><dd><code>${esc(p.e164)}</code></dd>` : ''}
              ${p.national ? `<dt>國內格式</dt><dd><code>${esc(p.national)}</code></dd>` : ''}
              <dt>格式檢查</dt><dd>${p.valid ? `<span style="color:var(--safe-t)">${icon('checkCircle', 'i-sm')} 格式正確</span>` : `<span style="color:var(--danger-t)">${icon('xCircle', 'i-sm')} 不合法／可疑</span>`}</dd>
            </dl></section>
        </div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}建議你這樣做</h2></div>${todoList(TODO.phone[v.level])}</section>
          <section class="card"><div class="card-head"><h2>${icon('search')}自己再查證</h2></div>
            <div class="links">
              <a target="_blank" rel="noopener" href="https://www.google.com/search?q=${googleQ}">${icon('search')}Google 多種格式一次搜${icon('external')}</a>
              <a target="_blank" rel="noopener" href="https://165dashboard.tw/">${icon('chart')}165 打詐儀錶板${icon('external')}</a>
              ${ccLink ? `<a href="${ccLink}">${icon('globe')}+${esc(p.cc)} 是哪裡？國碼風險說明${icon('right')}</a>` : ''}
              <a href="tel:165">${icon('phone')}撥打 165 反詐騙專線${icon('right')}</a>
            </div></section>
          ${g ? `<div><div class="tiny faint" style="margin:0 4px 8px">可能相關的手法</div>${guideCard(g)}</div>` : ''}
          ${sectoolsCard('number_' + v.level, res.score >= 55 ? '已經接了、給了資料？' : '順便檢查帳號安全', res.score >= 55 ? '到 SecTools.tw 看資安手冊與免費工具，盡快止血' : 'SecTools.tw 防詐演練與免費資安工具')}
        </aside>
      </div>
      <div style="margin-top:28px">${slimSearch('phone', '')}</div>
    </div>`,
    share: { kind: '這通電話', title: p.display, sub: [p.kindLabel, p.region, p.country?.name].filter(Boolean).join('・'), score: res.score, level: v.level, label: v.label, reasons, advice: v.say + v.advice },
    mount: (root) => { bindChecker(root); bindAgain(root); },
  };
}

// ---------- 網址 ----------
export async function url(raw) {
  const host = hostOfUrl(raw);
  const compared = !host || await ensureGov([host]);
  const r = analyzeUrl(raw);
  const missed = !compared && !r.gov;
  const level = r.gov ? 'danger' : missed && urlLevel(r.score) === 'safe' ? 'neutral' : urlLevel(r.score);
  const label = r.gov ? '警政署公告涉詐網站' : { danger: '極可能是詐騙網站', warn: '高度可疑', caution: '有可疑特徵', safe: '沒有發現明顯異常', neutral: '檢查未完成' }[level];
  const key = 'url:' + (host || '');
  pushHistory({ type: 'url', key: raw, display: host || raw, score: r.score, level });
  const reports = host ? reportsFor(key) : [];
  let anatomy = esc(raw);
  if (host) {
    const { sub, reg } = splitHost(host);
    const m = String(raw).match(/^(https?:\/\/)?([^/?#]+)(.*)$/i);
    const shownHost = (m?.[2] || host).toLowerCase();
    const i = shownHost.lastIndexOf(reg);
    const hostHtml = i >= 0 ? `<span class="u-sub">${esc(shownHost.slice(0, i))}</span><span class="u-reg">${esc(reg)}</span>${esc(shownHost.slice(i + reg.length))}` : esc(shownHost);
    anatomy = `<span class="u-scheme">${esc(m?.[1] || '')}</span>${hostHtml}<span class="u-path">${esc(m?.[3] || '')}</span>`;
    void sub;
  }
  const advice = r.gov ? '這個網域已被<b>內政部警政署刑事警察局依法停止解析</b>，確定是涉詐網站。不要打開、不要輸入任何資料。'
    : level === 'neutral' ? '網址本身沒有明顯特徵，但還沒比對過警政署的涉詐清單。' : level === 'safe' ? '目前沒有發現明顯異常，但仍建議不要從簡訊、陌生訊息點連結。' : '這個網址有詐騙網站常見的特徵，建議不要打開，改從官方管道確認。';
  const reasons = r.signals.filter((s) => s.delta > 0).sort((a, b) => b.delta - a.delta).map((s) => s.text);
  return {
    title: `${host || raw} 安全嗎？網址檢查 — 無事Call`,
    html: `<div class="page wrap">
      ${topRow([['/', '首頁'], [null, '網址檢查']])}
      ${verdictBlock({
        level, score: r.gov ? 100 : r.score, label, kicker: '網址', title: host || raw,
        meta: `<span>${icon('link')}<span class="mono">${esc(defang(raw).slice(0, 60))}</span></span>`,
        extra: r.gov ? `<div class="gov-banner">${icon('siren')}<div><b>命中警政署「遭停止解析涉詐網站」清單</b><div class="small muted">${esc(r.gov.host)}${r.gov.n ? '・' + esc(r.gov.n) : ''}　資料來源：政府資料開放平臺 #176455</div></div></div>` : missed ? offlineNote() : '',
        say: SAY.url[level], advice,
        actions: `<a class="btn" href="/report/#${enc('url:' + (host || raw))}">${icon('flag')}回報網址</a>
          <button class="btn btn-ghost" data-copy="${esc(defang(raw))}" data-copy-msg="已複製安全格式（不能直接點開）">${icon('copy')}複製安全格式</button>${shareBtn('url')}`,
      })}
      <div class="split" style="margin-top:20px">
        <div class="stack" style="--gap:16px">
          <section class="card lv-${level}"><div class="card-head"><h2>${icon('search')}網址拆解</h2></div>
            <div class="url-anatomy">${anatomy}</div>
            <div class="url-legend"><span>標色的是<b style="color:var(--text)">真正的網域</b>，前面的字都可以亂取</span></div></section>
          <section class="card"><div class="card-head"><h2>${icon('activity')}判斷依據</h2><span class="count">${r.signals.length} 項</span></div>
            ${r.signals.length ? signalList(r.signals) : empty('shieldCheck', missed ? '沒有發現網址特徵' : '沒有發現異常特徵', missed ? '沒有短網址、怪網域、假冒品牌等特徵，但還沒比對警政署清單。' : '不在警政署涉詐清單中，也沒有短網址、怪網域、假冒品牌等特徵。')}
            ${host ? fixLink('url:' + host) : ''}</section>
          ${host ? communityCard(key, reports, 'url:' + host) : ''}
        </div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}建議你這樣做</h2></div>${todoList(TODO.url[level === 'neutral' ? 'caution' : level])}</section>
          ${host ? `<section class="card"><div class="card-head"><h2>${icon('search')}其他查證管道</h2></div>
            <div class="links">
              <a target="_blank" rel="noopener" href="https://transparencyreport.google.com/safe-browsing/search?url=${enc(host)}">${icon('shield')}Google 安全瀏覽${icon('external')}</a>
              <a target="_blank" rel="noopener" href="https://www.virustotal.com/gui/domain/${enc(host)}">${icon('scan')}VirusTotal${icon('external')}</a>
              <a target="_blank" rel="noopener" href="https://lookup.icann.org/en/lookup?name=${enc(splitHost(host).reg)}">${icon('globe')}網域註冊資料（ICANN）${icon('external')}</a>
            </div></section>` : ''}
          ${guideCard(GUIDE.find((x) => x.id === 'phishing'))}
          ${sectoolsCard('url_' + level, '想深入檢查這個網址？', 'SecTools.tw 有更多免費資安工具與資安教學')}
        </aside>
      </div>
      <div style="margin-top:28px">${slimSearch('url', '')}</div>
    </div>`,
    share: { kind: '這個網址', title: host || raw, sub: r.gov ? '警政署公告涉詐網站' : '網址檢查', score: r.gov ? 100 : r.score, level, label, reasons, advice: advice.replace(/<[^>]+>/g, '') },
    mount: (root) => { bindChecker(root); bindAgain(root); },
  };
}

// ---------- 簡訊 ----------
const SAMPLES = [
  ['解除分期', '【蝦皮購物】您的訂單因系統錯誤被設定為批發商，將每月重複扣款，請立即點擊 https://shopee-tw.top/refund 解除設定，否則將持續扣款。如有疑問請加LINE ID: shopee886'],
  ['假投資', '您好，我是王老師的助理，老師這週帶單的飆股已經漲了 40%，保證獲利，現在加入VIP投資群組還有名額，加LINE：@stock888'],
  ['假冒公檢法', '台北地檢署通知：您的帳戶涉及洗錢案件，已被凍結，請於今日內撥打 02-2345-6789 配合偵查，偵查不公開，請勿告訴家人。'],
  ['正常訊息', '媽，我今天晚上加班，七點半才會到家，晚餐不用等我喔！'],
];

function highlight(text, r) {
  const ranges = [];
  r.hits.forEach((h) => { if (typeof h.i === 'number') ranges.push([h.i, h.i + h.match.length, 'hit']); });
  r.urls.forEach((u) => { const i = text.indexOf(u.raw); if (i >= 0) ranges.push([i, i + u.raw.length, 'url']); });
  ranges.sort((a, b) => a[0] - b[0]);
  let out = ''; let pos = 0;
  for (const [s, e, k] of ranges) { if (s < pos) continue; out += esc(text.slice(pos, s)) + `<mark class="${k}">${esc(text.slice(s, e))}</mark>`; pos = e; }
  return out + esc(text.slice(pos));
}

export function message() {
  const pending = sessionStorage.getItem('bsc:msg') || '';
  return {
    title: '簡訊／訊息照妖鏡 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '簡訊照妖鏡']])}<h1 class="h1">簡訊／訊息照妖鏡</h1>
        <p class="lead">把可疑的簡訊、LINE 訊息、Email 整段貼上。內容只在你的瀏覽器分析，不會上傳。</p></div>
      <section class="card msg-input" style="margin-top:12px">
        <form data-msg class="form">
          <textarea class="textarea" name="t" rows="6" placeholder="例如：【中華郵政】您的包裹因地址不完整無法投遞，請點擊連結更新…" aria-label="可疑訊息內容" required>${esc(pending)}</textarea>
          <label class="sender"><span>寄件號碼 <small>選填</small></span><input class="input" name="from" autocomplete="off" placeholder="例如 111、68006、+63…" value="${esc(sessionStorage.getItem('bsc:from') || '')}"></label>
          <div class="row-between"><div class="row">${SAMPLES.map(([l], i) => `<button type="button" class="tool-btn" data-sample="${i}">${esc(l)}</button>`).join('')}</div>
            <div class="row"><button type="button" class="btn btn-ghost" data-paste-msg>${icon('paste')}貼上</button><button class="btn btn-brand" type="submit">${icon('search')}分析訊息</button></div></div>
        </form>
      </section>
      <div id="msg-out" aria-live="polite"></div>
      <div class="msg-empty">
        <section class="section-tight" style="padding-bottom:0">
          <div class="card-head" style="margin-bottom:14px"><h2 class="h3">${icon('sparkles')}照妖鏡會檢查這些</h2><span class="tiny faint">${RULE_CATS.length} 類話術＋網址＋電話</span></div>
          <div class="cat-cloud">${RULE_CATS.map((c) => `<span>${esc(c)}</span>`).join('')}<span class="cc-extra">${icon('link', 'i-sm')}比對 ${govCount()} 筆涉詐網站</span><span class="cc-extra">${icon('phone', 'i-sm')}拆出電話分析</span></div>
        </section>
        <section class="section-tight" style="padding-bottom:0">
          <h2 class="h3" style="margin-bottom:14px">從手機檢查一則簡訊</h2>
          <ol class="how3">
            <li><span class="ico-tile">${icon('copy')}</span><b>長按簡訊，選「拷貝」</b><p>不用點開裡面的連結。LINE、Email 也一樣。</p></li>
            <li><span class="ico-tile">${icon('paste')}</span><b>回到這裡按「貼上」</b><p>加到主畫面後，也能從訊息直接「分享」過來。</p></li>
            <li><span class="ico-tile">${icon('shieldCheck')}</span><b>看哪幾句有問題</b><p>可疑字句直接在原文標色，網址與電話自動拆開檢查。</p></li>
          </ol>
          <p class="small faint" style="margin-top:14px">${icon('lock', 'i-sm')} 訊息內容只在你的瀏覽器分析，不會傳到任何伺服器。<a href="/howto">設定手機分享</a></p>
        </section>
      </div>
    </div>`,
    mount(root) {
      const f = $('[data-msg]', root);
      const run = async () => {
        const text = f.t.value.trim(); if (!text) return;
        sessionStorage.setItem('bsc:msg', text); sessionStorage.setItem('bsc:from', f.from.value.trim());
        const hosts = extractUrls(text).map(hostOfUrl).filter(Boolean);
        const compared = await ensureGov(hosts);
        renderMsg($('#msg-out', root), text, f.from.value, !compared);
      };
      f.addEventListener('submit', (e) => { e.preventDefault(); run(); });
      root.addEventListener('click', async (e) => {
        const s = e.target.closest('[data-sample]'); if (s) { f.t.value = SAMPLES[+s.dataset.sample][1]; f.from.value = ''; run(); }
        if (e.target.closest('[data-paste-msg]')) { try { f.t.value = await navigator.clipboard.readText(); run(); } catch { f.t.focus(); } }
      });
      if (pending) run();
    },
  };
}

function renderMsg(out, text, sender, notCompared = false) {
  const r = analyzeText(text, sender);
  const gov = r.urls.some((u) => u.gov);
  const missed = notCompared && !gov;
  const level = gov ? 'danger' : missed && r.level === 'safe' ? 'neutral' : r.level;
  pushHistory({ type: 'message', key: text.slice(0, 40), display: text.slice(0, 18) + (text.length > 18 ? '…' : ''), score: r.score, level });
  const advice = r.score >= 45 ? '也不要加對方的 LINE。若已輸入資料或付款，立刻聯絡銀行並撥 165。' : r.score >= 20 ? '有一些可疑特徵。任何要你點連結、輸入帳密或付款的訊息，都應改從官方管道確認。' : '沒有命中已知詐騙特徵。仍要留意：要你點連結、給資料或轉帳的訊息，都先查證。';
  const spoof = r.sender.some((x) => x.delta >= 20);
  const headline = r.hits.length ? `命中 ${r.hits.length} 種詐騙話術` : spoof ? '寄件號碼和內容對不上' : '沒有命中詐騙話術';
  out.innerHTML = `<div style="margin-top:20px;--gap:16px" class="stack">
    ${verdictBlock({
      level, score: r.score, label: gov ? '含警政署公告涉詐網站' : level === 'neutral' ? '檢查未完成' : r.label, kicker: '訊息分析', title: headline,
      meta: `<span>${icon('message')}${text.length} 字</span>${r.urls.length ? `<span>${icon('link')}${r.urls.length} 個網址</span>` : ''}${r.phones.length ? `<span>${icon('phone')}${r.phones.length} 個電話</span>` : ''}`,
      extra: gov ? `<div class="gov-banner">${icon('siren')}<div><b>訊息中的網址已被警政署停止解析</b><div class="small muted">確定是涉詐網站，請直接刪除這則訊息。</div></div></div>` : missed ? offlineNote() : '',
      say: SAY.message[level], advice, actions: `${shareBtn('message')}<a class="btn btn-ghost" href="/help">${icon('lifebuoy')}已經上當了？</a>`,
    })}
    <div class="split">
      <div class="stack" style="--gap:16px">
        <section class="card"><div class="card-head"><h2>${icon('search')}原文標示</h2><span class="tiny faint"><mark style="background:color-mix(in srgb,var(--danger) 16%,transparent)">話術</mark>　<mark style="background:color-mix(in srgb,var(--warn) 16%,transparent)">網址</mark></span></div>
          <div class="msg-view">${highlight(text, r)}</div></section>
        ${r.sender.length ? `<section class="card"><div class="card-head"><h2>${icon('phone')}寄件號碼</h2></div>${signalList(r.sender)}</section>` : ''}
        ${r.hits.length ? `<section class="card"><div class="card-head"><h2>${icon('alert')}話術特徵</h2><span class="count">${r.hits.length}</span></div>
          <ul class="signals">${r.hits.map((h) => `<li class="sig sig-risk"><span class="sig-d">+${h.w}</span><span><b>${esc(h.cat)}</b>　<span class="muted">「${esc(h.match)}」</span></span></li>`).join('')}</ul></section>` : ''}
        ${r.urls.length ? `<section class="card"><div class="card-head"><h2>${icon('link')}訊息中的網址</h2></div><div class="links">${r.urls.map((u) => { const lv = u.gov ? 'danger' : urlLevel(u.score); return `<a href="/u/#${enc(u.raw)}" class="lv-${lv}"><span class="score-chip">${u.gov ? '官方' : u.score}</span><span class="mono grow" style="overflow:hidden;text-overflow:ellipsis">${esc(defang(u.raw))}</span>${icon('right')}</a>`; }).join('')}</div></section>` : ''}
        ${r.phones.length ? `<section class="card"><div class="card-head"><h2>${icon('phone')}訊息中的電話</h2></div><div class="links">${r.phones.map((ph) => { const a = analyze(ph, db); return `<a href="/n/#${enc(sanitize(ph))}" class="lv-${a.verdict.level}"><span class="score-chip">${a.score}</span><span class="grow tnum">${esc(a.parsed.display)}　<span class="faint small">${esc(a.parsed.kindLabel)}</span></span>${icon('right')}</a>`; }).join('')}</div></section>` : ''}
      </div>
      <aside class="stack sticky-col" style="--gap:16px">
        <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}建議你這樣做</h2></div>${todoList(r.score >= 45 ? [[false, '<b>不要點連結、不要回覆</b>，也不要加對方 LINE。'], [false, '不提供驗證碼、帳密、信用卡。'], [true, '已經輸入資料？立刻看<a href="/help/link">緊急處理</a>。'], [true, '截圖後刪除，並撥 <a href="tel:165">165</a> 檢舉。']] : [[true, '要你點連結的訊息，改從官方 App 確認。'], [true, '不確定就問家人，或撥 <a href="tel:165">165</a>。']])}</section>
        ${sectoolsCard('scan_' + level, '想學會自己判斷？', 'SecTools.tw 防詐演練與資安教學')}
      </aside>
    </div></div>`;
  out._share = { kind: '這則訊息', title: r.hits.length || spoof ? headline : '訊息分析', sub: text.slice(0, 28) + (text.length > 28 ? '…' : ''), score: r.score, level, label: gov ? '含涉詐網站' : r.label, reasons: [...r.sender.filter((x) => x.delta > 0).map((x) => x.text), ...(gov ? ['網址已被警政署停止解析'] : []), ...r.hits.map((h) => `${h.cat}：「${h.match}」`)], advice };
  import('../ui.js').then((m) => m.animate(out));
  out.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ---------- LINE ----------
export function line(raw) {
  const r = analyzeLine(raw);
  const key = 'line:' + r.id;
  const reports = reportsFor(key);
  let score = r.score; const extra = [];
  if (reports.length) { const sc = reports.filter((x) => x.category?.startsWith('scam_')).length; if (sc) { score = Math.min(100, score + 25 + sc * 8); extra.push({ delta: 25 + sc * 8, text: `${sc} 則社群回報為詐騙`, kind: 'risk' }); } }
  const level = score >= 60 ? 'danger' : score >= 40 ? 'warn' : score >= 25 ? 'caution' : 'neutral';
  const label = { danger: '極可能是詐騙帳號', warn: '高度可疑', caution: '需留意', neutral: '資訊不足' }[level];
  pushHistory({ type: 'line', key: r.id, display: r.id, score, level });
  const signals = [...r.signals, ...extra];
  const advice = level === 'danger' || level === 'warn' ? '這個帳號有詐騙帳號常見的特徵。不要加好友、不要依指示投資或匯款。' : '帳號本身看不出明顯問題，但詐騙最終一定會談到錢：只要對方要你投資、匯款、買點數，就是詐騙。';
  return {
    title: `LINE ID ${r.id} 是詐騙嗎？— 無事Call`,
    html: `<div class="page wrap">
      ${topRow([['/', '首頁'], [null, 'LINE ID']])}
      ${verdictBlock({
        level, score, label, kicker: 'LINE ID', title: r.id,
        meta: `<span>${icon('chat')}${r.id.startsWith('@') ? '官方帳號格式' : '個人帳號格式'}</span>`, say: SAY.line[level], advice,
        actions: `<a class="btn" href="/report/#${enc('line:' + r.id)}">${icon('flag')}回報帳號</a><a class="btn btn-ghost" target="_blank" rel="noopener" href="https://165dashboard.tw/">${icon('external')}到 165 查詢</a>${shareBtn('line')}`,
      })}
      <div class="split" style="margin-top:20px">
        <div class="stack" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('activity')}判斷依據</h2></div>${signalList(signals)}
            <p class="tiny faint" style="margin:14px 0 0">警政署的涉詐 LINE ID 資料集已下架（改由 LINE 直接處置帳號），所以這裡依帳號名稱規則與社群回報判斷。</p>${fixLink('line:' + r.id)}</section>
          ${communityCard(key, reports, 'line:' + r.id)}
        </div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}怎麼分辨官方帳號</h2></div>
            ${todoList([[true, '認證盾牌：<b>藍色或綠色</b>才經過 LINE 審核；灰色是任何人都能申請的一般帳號。'], [true, '從品牌官網或官方 App 裡的連結加好友。'], [false, '<b>投資群組、老師、助理</b>：只要叫你加 LINE 投資，都是詐騙。'], [false, '客服不會用 LINE 要你操作 ATM、網銀或買點數。']])}</section>
          ${guideCard(GUIDE.find((x) => x.id === 'invest'))}
        </aside>
      </div>
    </div>`,
    mount: (root) => { bindChecker(root); bindAgain(root); },
    share: { kind: '這個 LINE 帳號', title: r.id, sub: 'LINE ID 檢查', score, level, label, reasons: signals.filter((s) => s.delta > 0).map((s) => s.text), advice },
  };
}

// ---------- 批次 ----------
export function batch() {
  return {
    title: '批次查詢號碼 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '批次查詢']])}<h1 class="h1">批次查詢</h1>
        <p class="lead">一次貼上很多號碼（例如從通話紀錄複製），立刻依風險排序。適合幫長輩檢查、或整理封鎖名單。</p></div>
      <section class="card" style="margin-top:12px"><form data-batch class="form">
        <textarea class="textarea" name="t" rows="7" placeholder="每行一個號碼，或用逗號分隔：&#10;0912-345-678&#10;+855 12 345 678&#10;0204-123-456"></textarea>
        <div class="row"><button class="btn btn-brand" type="submit">${icon('list')}開始分析</button><button class="btn btn-ghost" type="button" data-batch-sample>放入範例</button></div>
      </form></section>
      <div id="batch-out"></div></div>`,
    mount(root) {
      const f = $('[data-batch]', root); const out = $('#batch-out', root);
      const run = () => {
        const parts = f.t.value.split(/[\n,;、，]+/).map((s) => s.trim()).filter(Boolean);
        const seen = new Set(); const rows = [];
        for (const s of parts) { const key = toKey(s); if (!key || key === '+' || seen.has(key) || sanitize(s).replace('+', '').length < 3) continue; seen.add(key); rows.push(analyze(s, db)); }
        rows.sort((a, b) => b.score - a.score);
        if (!rows.length) { out.innerHTML = `<div class="card" style="margin-top:16px">${empty('list', '沒有找到號碼', '請每行貼上一個電話號碼。')}</div>`; return; }
        const high = rows.filter((r) => r.score >= 55);
        out.innerHTML = `<section class="card" style="margin-top:16px"><div class="card-head"><h2>${icon('list')}分析結果</h2><span class="count">${rows.length} 個號碼・${high.length} 個高風險</span></div>
          <div class="table-wrap"><table class="table batch-table"><thead><tr><th>號碼</th><th>類型</th><th>風險</th><th>等級</th><th></th></tr></thead><tbody>
          ${rows.map((r) => `<tr class="lv-${r.verdict.level}"><td>${esc(r.parsed.display)}</td><td class="muted small">${esc(r.parsed.kindLabel)}${r.parsed.country ? '・' + esc(r.parsed.country.name) : ''}</td><td><span class="score-chip">${r.score}</span></td><td>${badge(r.verdict.level, r.verdict.label)}</td><td><a class="link" href="/n/#${enc(r.key)}">詳情 ${icon('right', 'i-sm')}</a></td></tr>`).join('')}
          </tbody></table></div>
          <div class="row" style="margin-top:16px">${high.length ? `<button class="btn" data-block-all='${esc(JSON.stringify(high.map((r) => [r.key, r.parsed.display])))}'>${icon('ban')}把 ${high.length} 個高風險號碼加入封鎖</button>` : ''}
          <button class="btn btn-ghost" data-batch-csv>${icon('download')}匯出 CSV</button></div></section>`;
        out._rows = rows;
      };
      f.addEventListener('submit', (e) => { e.preventDefault(); run(); });
      root.addEventListener('click', (e) => {
        if (e.target.closest('[data-batch-sample]')) { f.t.value = '0912-345-678\n+855 12 345 678\n0204-123-456\n+422 123 4567\n02-2345-6789\n070-1234-5678\n165\n+1 202 555 0143'; run(); }
        if (e.target.closest('[data-batch-csv]')) {
          import('../ui.js').then(({ download }) => download('bosucall-batch.csv', '﻿號碼,類型,風險分數,等級\n' + out._rows.map((r) => [r.parsed.display, r.parsed.kindLabel, r.score, r.verdict.label].join(',')).join('\n'), 'text/csv'));
        }
      });
    },
  };
}

export { detect, parseNumber, fmt, SITE };
