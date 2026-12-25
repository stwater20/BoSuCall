import { icon, esc, fmt, enc, gauge, signalList, badge, sectoolsCard, phoneLevel, LEVELS, timeAgo, $ } from '../ui.js';
import { checkerHTML, bindChecker } from '../checker.js';
import { analyze } from '../engine.js';
import { db } from '../data.js';
import { store } from '../store.js';
import { GUIDE, FAQ, CHANNEL } from '../content.js';
import { monthlyChart, bindCharts } from './intel.js';

const EXAMPLES = [
  ['+422 123 4567', '不存在的國碼', 'danger'], ['0204-123-456', '付費語音', 'warn'], ['+855 12 345 678', '柬埔寨', 'warn'],
  ['shopee-tw.top/refund', '假蝦皮網址', 'danger'], ['@invest888', 'LINE 投資群組', 'warn'], ['165', '反詐騙專線', 'safe'],
];
const exHref = (q) => (/^\+?[\d\s-]+$/.test(q) ? (q === '165' ? '/n/165/' : '/n/#' + enc(q.replace(/[\s-]/g, ''))) : q.startsWith('@') ? '/line/#' + enc(q) : '/u/#' + enc(q));

function phoneMock() {
  const scenes = [['+422 123 4567', '未知來電'], ['0204-123-456', '台灣'], ['165', '反詐騙諮詢專線']].map(([n, sub]) => {
    const r = analyze(n, db); const top = r.signals.filter((s) => s.kind !== 'info').sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
    return { n: r.parsed.display, sub, score: r.score, level: r.verdict.level, label: r.verdict.label, why: top?.text || '' };
  });
  const s = scenes[0];
  return `<div class="hero-visual decor" aria-hidden="true">
    <div class="phone"><div class="phone-screen phone-stage" data-scenes='${esc(JSON.stringify(scenes))}'>
      <div class="phone-island"></div>
      <div class="call-label">來電中…</div>
      <div class="call-num">${esc(s.n)}</div>
      <div class="call-sub">${esc(s.sub)}</div>
      <div class="call-verdict lv-${s.level}"><div class="cv-score">${s.score}</div>
        <div><div class="cv-brand">${icon('shieldCheck', 'i-sm')}無事Call 判斷</div><div class="cv-label">${esc(s.label)}</div><div class="cv-why">${esc(s.why.slice(0, 34))}</div></div></div>
      <div class="call-actions"><div class="call-btn decline"><span>${icon('phone')}</span>拒絕</div><div class="call-btn accept"><span>${icon('phone')}</span>接聽</div></div>
    </div></div>
    <div class="float-card fc-1"><span class="ico-tile">${icon('database')}</span><div><b>${fmt(db.govMeta?._meta?.count || 0)} 筆</b><small>警政署涉詐網站</small></div></div>
    <div class="float-card fc-2"><span class="ico-tile t-ink">${icon('eyeOff')}</span><div><b>不讀通訊錄</b><small>分析只在你的手機</small></div></div>
    <div class="float-card fc-3"><span class="ico-tile t-warn">${icon('message')}</span><div><b>3 個可疑字句</b><small>「解除分期」「立即」…</small></div></div>
  </div>`;
}

function startMock(root) {
  const stage = $('.phone-stage', root); if (!stage) return;
  const scenes = JSON.parse(stage.dataset.scenes); let i = 0;
  const tick = () => {
    if (!document.body.contains(stage)) return;
    stage.classList.add('swap');
    setTimeout(() => {
      i = (i + 1) % scenes.length; const s = scenes[i];
      $('.call-num', stage).textContent = s.n; $('.call-sub', stage).textContent = s.sub;
      const v = $('.call-verdict', stage); v.className = 'call-verdict lv-' + s.level;
      $('.cv-score', v).textContent = s.score; $('.cv-label', v).textContent = s.label; $('.cv-why', v).textContent = s.why.slice(0, 34);
      stage.classList.remove('swap');
      setTimeout(tick, 3600);
    }, 420);
  };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setTimeout(tick, 3600);
}

// ---------- 功能卡片裡的小插圖（純 HTML/CSS，跟著主題變色） ----------
function miniCalls() {
  const rows = [['+422 123 4567', '不存在的國碼'], ['+855 12 345 678', '柬埔寨・國際來電'], ['165', '反詐騙諮詢專線']].map(([n, sub]) => {
    const r = analyze(n, db);
    return `<div class="mc-row lv-${r.verdict.level}"><span class="mc-av">${icon(r.verdict.level === 'safe' ? 'shieldCheck' : 'phoneIn')}</span><div class="grow"><b>${esc(r.parsed.display)}</b><small>${esc(sub)}</small></div><span class="mc-score">${r.score}</span></div>`;
  });
  return `<div class="mini mini-calls" aria-hidden="true">${rows.join('')}</div>`;
}
function miniSms() {
  return `<div class="mini mini-sms" aria-hidden="true"><div class="ms-bubble"><small>簡訊・+886 9XX XXX XXX</small>【蝦皮購物】您的訂單被誤設為<mark class="lv-danger">分期付款</mark>，將<mark class="lv-warn">每月自動扣款</mark>，請<mark class="lv-warn">立即</mark>聯繫客服解除：<u>shopee-tw.top</u></div>
    <div class="ms-tags"><span class="lv-danger">${icon('alert', 'i-sm')}解除分期</span><span class="lv-warn">${icon('clock', 'i-sm')}製造急迫</span><span class="lv-danger">${icon('link', 'i-sm')}假冒品牌網址</span></div></div>`;
}
function miniUrl() {
  return `<div class="mini mini-url" aria-hidden="true"><div class="mu-bar">${icon('lock', 'i-sm')}<span><span class="mu-dim">shopee.tw.</span><span class="mu-real">refund.top</span><span class="mu-dim">/login</span></span></div>
    <div class="mu-note"><span class="mu-arrow"></span>這段才是真正的網域</div></div>`;
}
function miniLine() {
  return `<div class="mini mini-line" aria-hidden="true"><div class="ml-head"><span class="ml-av">股</span><div class="grow"><b>@invest888</b><small>股市飆股老師・VIP 群</small></div></div>
    <div class="ml-msg">加入群組，老師每天報明牌，保證獲利 30%</div><div class="ml-flag lv-warn">${icon('alert', 'i-sm')}投資群常見帳號特徵</div></div>`;
}
function miniQr() {
  // 固定的「看起來像 QR」圖樣（裝飾用，不是真的 QR code）
  const n = 21; const fin = (x, y) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  const on = (x, y) => ((Math.imul(x + 3, 2654435761) ^ Math.imul(y + 7, 40503)) >>> 7) % 9 < 4;
  let cells = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fin(x, y) && on(x, y)) cells += `M${x} ${y}h1v1h-1z`;
  const f = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.2" fill="none" stroke="currentColor"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".6"/>`;
  return `<div class="mini mini-qr" aria-hidden="true"><div class="mq-frame"><svg viewBox="0 0 ${n} ${n}" fill="currentColor"><path d="${cells}"/>${f(0, 0)}${f(n - 7, 0)}${f(0, n - 7)}</svg><i class="mq-line"></i></div>
    <div class="mq-out"><small>掃到的網址</small><b>parking-pay.cc</b><span class="lv-danger">${icon('alert', 'i-sm')}先別打開</span></div></div>`;
}

function recent() {
  const h = store.get('history', []).filter((x) => x.type !== 'message').slice(0, 6);
  if (!h.length) return '';
  const href = (x) => ({ url: '/u/#', line: '/line/#' }[x.type] || '/n/#') + enc(x.key);
  return `<div class="examples" style="margin-top:12px"><span>${icon('history', 'i-sm')} 最近</span>${h.map((x) => `<a class="ex lv-${x.level || phoneLevel(x.score)}" href="${href(x)}"><i></i><b>${esc(x.display)}</b></a>`).join('')}</div>`;
}

export function home() {
  const demo = analyze('+855 12 345 678', db);
  const gm = db.govMeta; const months = gm?.stats?.months || [];
  const last = months.at(-1); const prev = months.at(-2);
  return {
    title: '無事Call — 陌生來電、可疑簡訊、詐騙網址，接之前先問一下',
    html: `
<section class="hero">
  <div class="hero-bg decor"></div>
  <div class="wrap hero-grid">
    <div class="hero-copy">
      <span class="pill hide-elder"><span class="dot"></span>免安裝・不讀通訊錄・開源透明</span>
      <h1 class="display">接之前，<span class="br">先問<span class="grad-text">無事Call</span>。</span></h1>
      <p class="lead">陌生來電、可疑簡訊、釣魚網址、LINE 帳號——貼上就幫你看穿。比對 ${fmt(gm?._meta?.count || 0)} 筆警政署涉詐網站，而且每一分風險都講理由。</p>
      ${checkerHTML({ autofocus: true })}
      <div class="examples"><span>試試看</span>${EXAMPLES.map(([q, l, lv]) => `<a class="ex lv-${lv}" href="${exHref(q)}"><i></i><b>${esc(q)}</b>${esc(l)}</a>`).join('')}</div>
      ${recent()}
      <a class="call-link" href="/call/"><span class="ico-tile t-warn">${icon('phoneIn')}</span><span class="grow"><b>正在講電話？看他說了什麼</b><small>勾選對方說的話，馬上知道該不該掛斷</small></span>${icon('right')}</a>
    </div>
    ${phoneMock()}
  </div>
</section>

<section class="section-tight hide-elder">
  <div class="wrap">
    <div class="trust" style="justify-content:center">
      <span>${icon('database')}每日同步警政署 165 開放資料</span><span>${icon('lock')}分析在你的裝置上完成</span>
      <span>${icon('eyeOff')}不用註冊、不碰通訊錄</span><span>${icon('code')}評分規則全部開源</span>
    </div>
  </div>
</section>

<section class="section" style="padding-top:24px">
  <div class="wrap">
    <div class="section-head center reveal"><span class="kicker">${icon('sparkles', 'i-sm')}一個入口</span><h2 class="h2">不只電話。可疑的東西，貼上就查。</h2>
      <p class="lead">詐騙早就不只是一通電話。無事Call 自動判斷你貼的是號碼、簡訊、網址還是 LINE ID，交給對應的分析引擎。</p></div>
    <div class="bento">
      <a class="card feature b-wide reveal" href="/n/#%2B4221234567">${miniCalls()}<h3><span class="ico-tile">${icon('phone')}</span>陌生來電</h3><p>依台灣電信編碼規則、國碼與號段分析，沒人回報過的號碼也能判斷。不存在的國碼、付費語音、偽裝成 +886，一眼看穿。</p><span class="more">查號碼 ${icon('arrow', 'i-sm')}</span></a>
      <a class="card feature b-wide reveal" href="/msg">${miniSms()}<h3><span class="ico-tile t-warn">${icon('message')}</span>簡訊／訊息照妖鏡</h3><p>辨識「解除分期」「監管帳戶」「保證獲利」等 19 類話術，直接在原文標出可疑字句，連結與電話自動拆出來檢查。</p><span class="more">貼上簡訊 ${icon('arrow', 'i-sm')}</span></a>
      <a class="card feature reveal" href="/u/#${enc('https://shopee.tw.refund.top/login')}">${miniUrl()}<h3><span class="ico-tile t-danger">${icon('link')}</span>網址檢查</h3><p>比對 ${fmt(gm?._meta?.count || 0)} 筆警政署停止解析的涉詐網站，加上假冒品牌、短網址、怪網域偵測。</p><span class="more">檢查網址 ${icon('arrow', 'i-sm')}</span></a>
      <a class="card feature reveal" href="/line/#${enc('@invest888')}">${miniLine()}<h3><span class="ico-tile t-blue">${icon('chat')}</span>LINE ID</h3><p>投資老師、假客服、假交友帳號有固定的長相。看帳號名稱就能提醒你哪裡不對。</p><span class="more">查 LINE ${icon('arrow', 'i-sm')}</span></a>
      <button class="card feature reveal" data-open-qr>${miniQr()}<h3><span class="ico-tile t-violet">${icon('qr')}</span>QR Code</h3><p>停車單、貼紙上的 QR Code 可能被換掉。先掃描、看清楚網址，再決定要不要開。</p><span class="more">掃描 ${icon('arrow', 'i-sm')}</span></button>
    </div>
  </div>
</section>

<section class="section" style="background:var(--surface);border-block:1px solid var(--line)">
  <div class="wrap demo">
    <div class="section-head reveal" style="margin:0"><span class="kicker">${icon('activity', 'i-sm')}可解釋的風險分數</span>
      <h2 class="h2">不是黑箱標籤。<br>每一分，都講理由。</h2>
      <p class="lead">別的 App 只告訴你「疑似詐騙」。無事Call 把加分、扣分的原因一條條列出來，你可以自己判斷，也能拿去跟爸媽解釋為什麼不要接。</p>
      <div class="row" style="margin-top:8px"><a class="btn" href="/about#method">看評分方法 ${icon('arrow', 'i-sm')}</a><a class="btn btn-ghost" href="/n/#${enc(demo.key)}">看完整結果</a></div>
    </div>
    <div class="card demo-card reveal lv-${demo.verdict.level}">
      <div class="row" style="gap:18px;margin-bottom:10px">${gauge(demo.score, demo.verdict.level, { size: 'gauge-sm' })}
        <div class="grow">${badge(demo.verdict.level, demo.verdict.label)}<div class="h3 tnum" style="margin-top:10px">${esc(demo.parsed.display)}</div><div class="small muted">${esc(demo.parsed.kindLabel)}・${esc(demo.parsed.country?.name || '')}</div></div></div>
      ${signalList(demo.signals)}
      <div class="score-math">基準 15 ${demo.signals.filter((s) => s.delta).map((s) => (s.delta > 0 ? '+ ' : '− ') + Math.abs(s.delta)).join(' ')} = <b style="color:var(--text)">${demo.score}</b></div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="row-between reveal" style="margin-bottom:28px;align-items:end">
      <div class="section-head" style="margin:0"><span class="kicker">${icon('chart', 'i-sm')}詐騙情報</span><h2 class="h2">官方資料，每天自動同步。</h2>
        <p class="lead">警政署每個月停止解析上萬個涉詐網站。這些資料原本躺在開放平臺上，現在你貼網址就能比對。</p></div>
      <a class="btn btn-ghost" href="/intel">進入情報中心 ${icon('arrow', 'i-sm')}</a>
    </div>
    <div class="grid g4 reveal" style="margin-bottom:16px">
      <div class="card kpi"><span class="kpi-v" data-count="${gm?._meta?.count || 0}">0</span><span class="kpi-l">涉詐網站已停止解析</span><span class="kpi-s">警政署刑事警察局</span></div>
      <div class="card kpi"><span class="kpi-v" data-count="${last?.[1] || 0}">0</span><span class="kpi-l">${last ? +last[0].slice(5) + ' 月新增' : '最新月份'}</span><span class="kpi-s">${prev && last ? (last[1] >= prev[1] ? '比上月多 ' : '比上月少 ') + fmt(Math.abs(last[1] - prev[1])) : '—'}</span></div>
      <div class="card kpi"><span class="kpi-v" data-count="${db.rumors?.items?.length || 0}">0</span><span class="kpi-l">165 詐騙闢謠</span><span class="kpi-s">最新官方澄清</span></div>
      <div class="card kpi"><span class="kpi-v" data-count="${GUIDE.length}">0</span><span class="kpi-l">種詐騙手法圖鑑</span><span class="kpi-s">台詞、破綻、怎麼做</span></div>
    </div>
    ${months.length ? `<div class="card reveal"><div class="card-head"><h3>${icon('chart')}每月停止解析的涉詐網站數</h3><span class="tiny faint">資料：政府資料開放平臺 #176455</span></div>${monthlyChart(months)}</div>` : ''}
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="wrap">
    <div class="row-between reveal" style="margin-bottom:28px;align-items:end">
      <div class="section-head" style="margin:0"><span class="kicker">${icon('book', 'i-sm')}詐騙手法圖鑑</span><h2 class="h2">知道套路，就不會上當。</h2>
        <p class="lead">${GUIDE.length} 種台灣最常見的詐騙：他們會怎麼說、破綻在哪、你該怎麼做。</p></div>
      <a class="btn btn-ghost" href="/guide">看全部 ${icon('arrow', 'i-sm')}</a>
    </div>
    <div class="grid g3">${GUIDE.slice(0, 6).map(guideCard).join('')}</div>
  </div>
</section>

<section class="section" style="background:var(--surface);border-block:1px solid var(--line)">
  <div class="wrap">
    <div class="section-head center reveal"><span class="kicker">${icon('shield', 'i-sm')}為什麼選無事Call</span><h2 class="h2">搜尋號碼，不該只看到空殼頁。</h2>
      <p class="lead">Google 一個號碼，前幾頁常是 SEO 農場：每個號碼都有一頁、「已有 1,234 人查詢」，點進去卻什麼都沒有。</p></div>
    <div class="table-wrap reveal"><table class="table compare">
      <thead><tr><th></th><th>一般號碼查詢站</th><th>來電辨識 App</th><th class="us">無事Call</th></tr></thead>
      <tbody>
        <tr><td>沒人回報過的號碼</td><td>「查無資料」</td><td>顯示未知</td><td class="us">${icon('check', 'i-sm yes')} 依號段、國碼、格式分析</td></tr>
        <tr><td>簡訊、網址、LINE</td><td>無</td><td>部分付費</td><td class="us">${icon('check', 'i-sm yes')} 免費，一個框全查</td></tr>
        <tr><td>官方涉詐網站比對</td><td>無</td><td>不公開</td><td class="us">${icon('check', 'i-sm yes')} ${fmt(gm?._meta?.count || 0)} 筆，每日同步</td></tr>
        <tr><td>判斷理由</td><td>無</td><td>只有標籤</td><td class="us">${icon('check', 'i-sm yes')} 逐條加減分</td></tr>
        <tr><td>通訊錄</td><td>—</td><td>部分需上傳</td><td class="us">${icon('check', 'i-sm yes')} 永遠不碰</td></tr>
        <tr><td>需要安裝</td><td>不用</td><td>要</td><td class="us">${icon('check', 'i-sm yes')} 不用，可加到主畫面</td></tr>
        <tr><td>資料可追溯</td><td>匿名留言</td><td>不公開</td><td class="us">${icon('check', 'i-sm yes')} 公開審核紀錄</td></tr>
      </tbody></table></div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head center reveal"><span class="kicker">${icon('alert', 'i-sm')}三個絕對規則</span><h2 class="h2">記住這三條，擋掉九成詐騙。</h2></div>
    <ol class="rules-big reveal">
      <li><span class="wm" aria-hidden="true">${icon('globe')}</span><b>政府、警察、銀行不會用 + 開頭的號碼打給你</b><p>也不會用電話辦案、要你轉帳到「監管帳戶」。</p></li>
      <li><span class="wm" aria-hidden="true">${icon('key')}</span><b>ATM 沒有「解除分期」，驗證碼不給任何人</b><p>要你去 ATM 操作、或報驗證碼的，一律是詐騙。</p></li>
      <li><span class="wm" aria-hidden="true">${icon('phone')}</span><b>一聽、二掛、三查證</b><p>掛斷後自己撥 <a href="tel:165">165</a> 或官方電話，不要在通話中被轉接。</p></li>
    </ol>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="wrap wrap-narrow">
    <div class="section-head center reveal"><span class="kicker">${icon('help', 'i-sm')}常見問題</span><h2 class="h2">你可能想問</h2></div>
    <div class="acc reveal">${FAQ.map(([q, a]) => `<details><summary>${esc(q)}${icon('plus')}</summary><div class="acc-body"><p>${esc(a)}</p></div></details>`).join('')}</div>
  </div>
</section>

<section class="section" style="padding-top:0">
  <div class="wrap stack" style="--gap:16px">
    <div class="cta-band reveal">
      <div><h2 class="h2">加到主畫面，<br class="only-mobile">像 App 一樣用。</h2><p>不用下載、不佔空間。接到陌生來電，一點就開。也很適合幫爸媽設定。</p></div>
      <div class="row"><button class="btn btn-lg" data-install>${icon('download')}加到主畫面</button><a class="btn btn-lg btn-ghost" style="--b-bg:transparent;--b-fg:var(--ink-text);--b-bd:rgba(255,255,255,.25)" href="/howto">手機教學</a></div>
    </div>
    ${sectoolsCard('home', '還想要更多免費資安工具？', 'SecTools.tw：免費線上資安工具、資安教學、防詐演練，免安裝、不用註冊')}
  </div>
</section>`,
    mount(root) { bindChecker(root); startMock(root); bindCharts(root); },
  };
}

export function guideCard(g) {
  return `<a class="card guide-card reveal lv-${g.lv}" href="/guide/${g.id}"><span class="wm" aria-hidden="true">${icon(g.icon)}</span>
    <div class="row-between"><span class="ico-tile ${g.lv === 'danger' ? 't-danger' : g.lv === 'warn' ? 't-warn' : ''}">${icon(g.icon)}</span>${badge(g.lv, g.lv === 'danger' ? '常見・損失大' : g.lv === 'warn' ? '常見' : '留意')}</div>
    <h3>${esc(g.title)}</h3><p>${esc(g.short)}</p>
    <div class="meta">${g.channels.map((c) => `<span class="tag">${icon(CHANNEL[c][0], 'i-sm')}${CHANNEL[c][1]}</span>`).join('')}</div></a>`;
}
export { LEVELS, timeAgo };
