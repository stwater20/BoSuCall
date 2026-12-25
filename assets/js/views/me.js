import { icon, esc, enc, crumbs, empty, badge, toast, download, timeAgo, REPO, COFFEE, phoneLevel, sectoolsCard, $, $$, nav, resultHref } from '../ui.js';
import { CATEGORIES } from '../engine.js';
import { parseNumber } from '../numbering.js';
import { detect, reportKey, hostOfUrl } from '../detect.js';
import { store, settings } from '../store.js';
import { db } from '../data.js';

// ---------- 回報 ----------
function describe(raw) {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^url:/i.test(s)) return { type: 'url', display: hostOfUrl(s.slice(4)) || s.slice(4) };
  if (/^line:/i.test(s)) return { type: 'line', display: s.slice(5) };
  const d = detect(s);
  if (d.type === 'phone') return { type: 'phone', display: parseNumber(s).display };
  if (d.type === 'url') return { type: 'url', display: hostOfUrl(s) || s };
  if (d.type === 'line') return { type: 'line', display: d.value };
  return null;
}
const TYPE_LABEL = { phone: ['phone', '電話'], url: ['link', '網址'], line: ['chat', 'LINE ID'] };

/** 誤標更正：號碼主人或知情的人說明，公開處理 */
function dispute(target) {
  const d = describe(target); const shown = d?.display || target;
  return {
    title: '申請更正判斷結果 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '申請更正']])}<h1 class="h1">判斷有誤？告訴我們</h1>
        <p class="lead">號碼、網站或帳號被誤標，會影響正常的人。說明原因，我們會公開處理。</p></div>
      <div class="split" style="margin-top:20px">
        <section class="card"><form data-dispute class="form">
          <label class="field"><span>要更正的對象</span><input class="input" name="target" required value="${esc(shown)}" autocomplete="off"></label>
          <label class="field"><span>你和它的關係</span><select class="select" name="rel"><option>這是我的號碼、網站或帳號</option><option>我認識使用的人或公司</option><option>我只是發現判斷不對</option></select></label>
          <label class="field"><span>哪裡不對？</span><textarea class="textarea" name="note" rows="4" maxlength="500" required placeholder="例：這是我們診所的預約專線，官網 example.com 上查得到"></textarea></label>
          <p class="small muted" style="margin:0">送出後會開啟 GitHub 頁面，需要 GitHub 帳號。<b>內容和號碼會公開</b>，請不要填寫個資。</p>
          <button class="btn btn-brand btn-lg" type="submit">${icon('flag')}前往送出</button>
        </form></section>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('info')}會怎麼處理</h2></div>
            <dl class="fix-how"><dt>被人誤報</dt><dd>確認後撤下那則回報，資料會自動重新產生。</dd>
              <dt>規則判斷錯誤</dt><dd>調整評分規則，所有人的結果一起修正。</dd>
              <dt>在警政署清單上</dt><dd>清單由警政署公告，我們不能修改，請洽 <a class="link-u" href="tel:165">165</a>。</dd></dl></section>
          <section class="card card-soft"><p class="small muted" style="margin:0 0 12px">想先讓自己的手機顯示正確？可以在這台裝置上標成安全。</p>
            <button class="btn btn-ghost btn-sm" type="button" data-mark-safe>${icon('check', 'i-sm')}在我的手機標成安全</button></section>
        </aside>
      </div></div>`,
    mount(root) {
      const f = $('[data-dispute]', root);
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const body = `### 更正對象\n${f.target.value.trim()}\n\n### 關係\n${f.rel.value}\n\n### 說明\n${f.note.value.trim()}\n\n<!-- 由無事Call 網頁產生 -->`;
        window.open(`https://github.com/${REPO}/issues/new?labels=dispute&title=${enc(`[更正] ${f.target.value.trim()}`)}&body=${enc(body)}`, '_blank', 'noopener');
      });
      $('[data-mark-safe]', root).addEventListener('click', () => {
        const key = reportKey(target); if (!key || !d) return toast('看不出要標記的對象', 'alert');
        const reps = store.get('reports', []).filter((r) => r.key !== key);
        reps.unshift({ key, type: d.type, display: d.display, category: 'safe', note: '', date: new Date().toISOString() });
        store.set('reports', reps); toast('已在這台裝置標成安全');
      });
    },
  };
}

export function report(raw = '') {
  if (/^fix:/.test(raw)) return dispute(raw.slice(4));
  const d = describe(raw);
  const init = d ? (d.type === 'url' ? 'url:' + d.display : d.type === 'line' ? 'line:' + d.display : d.display) : '';
  return {
    title: '回報可疑號碼、網址、LINE — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '回報']])}<h1 class="h1">回報可疑號碼、網址或 LINE</h1>
        <p class="lead">回報會立刻存在你的手機（影響你自己的查詢結果）；也可以送到公開審核，通過後幫助所有人。</p></div>
      <div class="split" style="margin-top:20px">
        <section class="card"><form data-report class="form">
          <label class="field"><span>電話、網址或 LINE ID</span><input class="input" name="target" required value="${esc(init)}" placeholder="0912-345-678、fake-shop.top 或 line:@abc123" autocomplete="off"><small data-target-hint></small></label>
          <label class="field"><span>類型</span><select class="select" name="cat" required>${Object.entries(CATEGORIES).map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join('')}</select></label>
          <label class="field"><span>發生了什麼？ <small>（選填・請勿填寫你自己的個資）</small></span><textarea class="textarea" name="note" rows="4" maxlength="500" placeholder="例：自稱蝦皮客服，說訂單設定錯誤要我去 ATM 解除分期"></textarea></label>
          <label class="check"><input type="checkbox" name="pub" checked><span>同時送出公開回報<span class="faint small" style="display:block">會開啟 GitHub 審核頁面，需要 GitHub 帳號</span></span></label>
          <button class="btn btn-brand btn-lg" type="submit">${icon('flag')}送出回報</button>
        </form></section>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}公開審核機制</h2></div>
            <ol class="steps"><li><div><h3>你的回報成為一則 GitHub Issue</h3><p>內容公開，任何人都能檢視。</p></div></li>
              <li><div><h3>維護者確認後加上 verified 標籤</h3><p>避免惡意抹黑正常商家。</p></div></li>
              <li><div><h3>每天自動彙整進資料庫</h3><p>每一筆都附審核紀錄連結，可追溯。</p></div></li></ol></section>
          <section class="card card-soft"><p class="small muted" style="margin:0">號碼被誤標？<a class="link-u" href="/report/#fix:">申請更正</a></p></section>
        </aside>
      </div></div>`,
    mount(root) {
      const f = $('[data-report]', root); const hint = $('[data-target-hint]', root);
      const upd = () => { const x = describe(f.target.value); hint.innerHTML = x ? `${icon(TYPE_LABEL[x.type][0], 'i-sm')} 將回報為${TYPE_LABEL[x.type][1]}：<b>${esc(x.display)}</b>` : f.target.value ? '<span style="color:var(--danger-t)">看不出是電話、網址或 LINE ID</span>' : ''; };
      f.target.addEventListener('input', upd); upd();
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const x = describe(f.target.value); const key = reportKey(f.target.value);
        if (!x || !key) return toast('請輸入正確的電話、網址或 LINE ID', 'alert');
        const rec = { key, type: x.type, display: x.display, category: f.cat.value, note: f.note.value.trim().slice(0, 500), date: new Date().toISOString() };
        const reps = store.get('reports', []); reps.unshift(rec); store.set('reports', reps);
        if (f.pub.checked) {
          const target = x.type === 'phone' ? (parseNumber(f.target.value).e164 || key) : key;
          const body = `### 號碼\n${target}\n\n### 類型\n${rec.category}\n\n### 說明\n${rec.note || '（無）'}\n\n<!-- 由無事Call 網頁產生 -->`;
          window.open(`https://github.com/${REPO}/issues/new?labels=report&title=${enc(`[回報] ${x.display} ${CATEGORIES[rec.category]}`)}&body=${enc(body)}`, '_blank', 'noopener');
        }
        toast('已記錄回報，謝謝你！');
        nav(x.type === 'phone' ? resultHref('n', key) : x.type === 'url' ? resultHref('u', x.display) : resultHref('line', x.display));
      });
    },
  };
}

// ---------- 我的 ----------
const TABS = { history: ['history', '查詢紀錄'], block: ['ban', '封鎖名單'], reports: ['flag', '我的回報'], settings: ['sliders', '設定'] };
const hrefOf = (x) => ({ url: '/u/#', line: '/line/#', message: '/msg' }[x.type] || '/n/#') + (x.type === 'message' ? '' : enc(x.key));
const typeIcon = (t) => ({ url: 'link', line: 'chat', message: 'message' }[t] || 'phone');

export function my(tab = 'history') {
  if (!TABS[tab]) tab = 'history';
  const body = { history: histTab, block: blockTab, reports: reportsTab, settings: settingsTab }[tab]();
  return {
    title: '我的 — 無事Call',
    html: `<div class="page wrap wrap-narrow">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '我的']])}<h1 class="h1">我的</h1>
        <p class="lead">這些資料只存在這台裝置的瀏覽器裡，我們看不到。換手機前記得到「設定」匯出備份。</p></div>
      <div class="seg" role="tablist" style="margin:18px 0">${Object.entries(TABS).map(([k, [ic, l]]) => `<a role="tab" href="/my/${k}" aria-selected="${k === tab}" class="${''}" style="display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;font-weight:620;font-size:.9rem;white-space:nowrap;${k === tab ? 'background:var(--surface);color:var(--text);box-shadow:var(--sh-1),0 0 0 1px var(--line)' : 'color:var(--text-2)'}">${icon(ic)}${l}</a>`).join('')}</div>
      ${body}
    </div>`,
    mount(root) { bindMy(root); },
  };
}

function histTab() {
  const h = store.get('history', []);
  return `<section class="card">${h.length ? `<div class="card-head"><h2>${icon('history')}最近查詢</h2><button class="link link-danger" data-clear="history">清除全部</button></div>
    <ul class="list">${h.map((x) => `<li class="lv-${x.level || phoneLevel(x.score)}"><span class="ico-tile t-ink" style="width:38px;height:38px">${icon(typeIcon(x.type))}</span>
      <a class="lt" href="${hrefOf(x)}"><b>${esc(x.display)}</b><small>${timeAgo(x.t)}</small></a><span class="score-chip">${x.score}</span></li>`).join('')}</ul>`
    : empty('history', '還沒有查詢紀錄', '查過的號碼、網址會出現在這裡，方便你再看一次。', '<a class="btn btn-sm" href="/">開始查詢</a>')}</section>`;
}
function blockTab() {
  const block = store.get('block', []); const names = store.get('blockNames', {});
  return `<section class="card">${block.length ? `<div class="card-head"><h2>${icon('ban')}封鎖名單</h2><span class="count">${block.length} 個</span></div>
    <ul class="list">${block.map((k) => `<li><span class="ico-tile t-danger" style="width:38px;height:38px">${icon('ban')}</span><a class="lt" href="/n/#${enc(k)}"><b>${esc(names[k] || k)}</b><small>${esc(k)}</small></a><button class="link link-danger" data-unblock="${esc(k)}">移除</button></li>`).join('')}</ul>
    <div class="row" style="margin-top:16px"><button class="btn" data-export-vcf>${icon('download')}匯出聯絡人檔（vCard）</button><button class="btn btn-ghost" data-export-csv>${icon('download')}匯出 CSV</button></div>
    <div class="acc" style="margin-top:18px"><details><summary>怎麼在手機上封鎖這些號碼？${icon('plus')}</summary><div class="acc-body">
      <p><b>iPhone：</b>用「檔案」打開下載的 .vcf → 加入聯絡人「無事Call 封鎖名單」→ 打開該聯絡人 → 最下方「封鎖此來電者」。</p>
      <p><b>Android：</b>聯絡人 App 匯入 .vcf → 打開聯絡人 → 右上選單「封鎖號碼」。</p></div></details></div>`
    : empty('ban', '還沒有封鎖任何號碼', '在查詢結果頁按「加入封鎖」，就能一次匯出到手機封鎖。')}</section>`;
}
function reportsTab() {
  const reps = store.get('reports', []);
  return `<section class="card">${reps.length ? `<div class="card-head"><h2>${icon('flag')}我的回報</h2><span class="count">${reps.length} 則</span></div>
    <ul class="list">${reps.map((r, i) => `<li><span class="ico-tile t-ink" style="width:38px;height:38px">${icon(typeIcon(r.type))}</span><a class="lt" href="${hrefOf({ type: r.type, key: r.type === 'phone' || !r.type ? r.key : r.display })}"><b>${esc(r.display)}</b><small>${esc(CATEGORIES[r.category] || '')}${r.note ? '・' + esc(r.note) : ''}</small></a><button class="link link-danger" data-delrep="${i}">刪除</button></li>`).join('')}</ul>`
    : empty('flag', '還沒有回報', '接到可疑電話或簡訊時回報，你的經驗能幫到下一個人。', '<a class="btn btn-sm" href="/report">回報一筆</a>')}</section>`;
}
function settingsTab() {
  const s = settings.get();
  return `<section class="card">
    <div class="setting"><span class="ico-tile t-ink">${icon('sun')}</span><div class="st"><b>外觀</b><small>跟隨系統、淺色或深色</small></div>
      <div class="seg" data-theme-seg>${[['system', '系統'], ['light', '淺色'], ['dark', '深色']].map(([k, l]) => `<button data-t="${k}" aria-selected="${s.theme === k}">${l}</button>`).join('')}</div></div>
    <div class="setting"><span class="ico-tile t-ink">${icon('type')}</span><div class="st"><b>長輩模式</b><small>字更大、按鈕更大、隱藏裝飾</small></div>
      <label class="switch"><input type="checkbox" data-elder ${s.elder ? 'checked' : ''} aria-label="長輩模式"><span></span></label></div>
    <div class="setting"><span class="ico-tile t-ink">${icon('smartphone')}</span><div class="st"><b>加到主畫面</b><small>像 App 一樣使用、可離線</small></div>
      <button class="btn btn-sm" data-install>${icon('download', 'i-sm')}安裝</button></div>
  </section>
  <section class="card"><div class="card-head"><h2>${icon('database')}資料管理</h2></div>
    <div class="setting"><div class="st"><b>匯出備份</b><small>查詢紀錄、封鎖名單、回報、設定（JSON）</small></div><button class="btn btn-ghost btn-sm" data-backup>${icon('download', 'i-sm')}匯出</button></div>
    <div class="setting"><div class="st"><b>匯入備份</b><small>從另一台裝置的備份檔還原</small></div><label class="btn btn-ghost btn-sm">${icon('upload', 'i-sm')}匯入<input type="file" accept="application/json,.json" hidden data-restore></label></div>
    <div class="setting"><div class="st"><b>清除所有資料</b><small>刪除這台裝置上的所有無事Call 資料</small></div><button class="btn btn-sm btn-on" data-wipe>${icon('trash', 'i-sm')}清除</button></div>
  </section>`;
}

function bindMy(root) {
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    const rerender = () => dispatchEvent(new CustomEvent('bsc:route'));
    if (t.dataset.clear) { store.set(t.dataset.clear, []); rerender(); }
    if (t.dataset.unblock) { store.set('block', store.get('block', []).filter((k) => k !== t.dataset.unblock)); rerender(); }
    if (t.dataset.delrep !== undefined) { const r = store.get('reports', []); r.splice(+t.dataset.delrep, 1); store.set('reports', r); rerender(); }
    if (t.dataset.t) { settings.set({ theme: t.dataset.t }); $$('[data-t]', root).forEach((b) => b.setAttribute('aria-selected', b === t)); }
    if (t.hasAttribute('data-export-vcf')) {
      const vcf = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:無事Call 封鎖名單', 'N:封鎖名單;無事Call;;;', ...store.get('block', []).map((k) => `TEL;TYPE=CELL:${k}`), 'NOTE:由無事Call 匯出，請將此聯絡人設為封鎖', 'END:VCARD'].join('\r\n');
      download('bosucall-blocklist.vcf', vcf, 'text/vcard');
    }
    if (t.hasAttribute('data-export-csv')) { const n = store.get('blockNames', {}); download('bosucall-blocklist.csv', '﻿number,display\n' + store.get('block', []).map((k) => `${k},${n[k] || ''}`).join('\n'), 'text/csv'); }
    if (t.hasAttribute('data-backup')) download(`bosucall-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ app: 'bosucall', v: 1, data: store.dump() }, null, 2), 'application/json');
    if (t.hasAttribute('data-wipe') && confirm('確定要清除這台裝置上的所有無事Call 資料嗎？這無法復原。')) { store.clear(); settings.set({}); toast('已清除'); rerender(); }
  });
  root.addEventListener('change', async (e) => {
    if (e.target.matches('[data-elder]')) settings.set({ elder: e.target.checked });
    if (e.target.matches('[data-restore]')) {
      try { const j = JSON.parse(await e.target.files[0].text()); if (j.app !== 'bosucall') throw 0; store.restore(j.data); settings.set({}); toast('已還原備份'); dispatchEvent(new CustomEvent('bsc:route')); } catch { toast('這不是無事Call 的備份檔', 'alert'); }
    }
  });
}

// ---------- 關於 ----------
export function about() {
  const n = db.govMeta?._meta?.count || 0;
  return {
    title: '關於無事Call：隱私承諾與評分方法',
    html: `<div class="page wrap wrap-narrow">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '關於']])}
        <span class="kicker">${icon('shield', 'i-sm')}關於無事Call</span>
        <h1 class="h1">平安無事，才是好事。</h1>
        <p class="lead">無事Call（BoSuCall）的名字來自台語「無事」（bô-sū）。我們想做一個爸媽也會用、工程師也信得過的防詐工具。</p></div>
      <section class="card" style="margin-top:20px"><div class="card-head"><h2>${icon('lock')}我們的承諾</h2></div>
        ${['<b>不碰通訊錄。</b>資料庫只來自公開審核的社群回報與政府公開資料，不靠收集使用者通訊錄建立。', '<b>運算在你的裝置上。</b>號碼解析、風險評分、簡訊分析都在瀏覽器內完成。本站是純靜態網站，沒有接收查詢內容的伺服器。', '<b>你查了什麼，只有你知道。</b>你輸入的號碼、網址和訊息不會寫進網址或頁面標題，也不會送到我們的伺服器。網站以 Google 廣告維持免費營運並使用流量統計，這些服務看得到你逛了哪一頁，但看不到你查的內容。', '<b>開放原始碼。</b>評分規則全部公開，任何人都能檢驗、指正。', '<b>不灌水。</b>沒有資料就說沒有資料，不編造查詢次數與留言。']
    .map((t) => `<div class="setting"><span class="ico-tile" style="width:32px;height:32px;border-radius:10px">${icon('check', 'i-sm')}</span><div class="st"><span>${t}</span></div></div>`).join('')}</section>
      <section class="card" id="method"><div class="card-head"><h2>${icon('activity')}評分方法</h2></div>
        <div class="prose muted">
          <p><b style="color:var(--text)">電話：</b>任何陌生號碼從基準 15 分開始，依下列規則加減分，最後限制在 0–100：</p>
          <ul class="flags" style="margin:12px 0 16px">${[['+60', '不存在的國碼（來電顯示被竄改）'], ['+35', '020X 付費語音號碼'], ['+20～55', '國際來電＋高風險國碼'], ['+25', '號碼格式不合法'], ['+12', '070 網路電話'], ['+25～55', '社群回報為詐騙'], ['−10～60', '0800 免付費、政府短碼、已驗證官方號碼']].map(([a, b]) => `<li><span class="score-chip lv-neutral" style="min-width:64px">${a}</span><span>${b}</span></li>`).join('')}</ul>
          <p><b style="color:var(--text)">等級：</b>80 以上極高風險、55 以上高風險、30 以上需留意、10 以上資訊不足、10 以下低風險。</p>
          <p><b style="color:var(--text)">網址：</b>命中警政署「遭停止解析涉詐網站」清單（目前 ${n.toLocaleString()} 筆）直接判定為涉詐；其餘依短網址、IP 網址、Punycode、高風險網域結尾、假冒品牌與政府網域等規則計分。</p>
          <p><b style="color:var(--text)">簡訊：</b>比對 19 類台灣常見詐騙話術（解除分期、監管帳戶、保證獲利、索取驗證碼…），加上訊息中網址的風險，命中 3 類以上再加乘。</p>
          <p><b style="color:var(--text)">LINE ID：</b>警政署涉詐 LINE ID 資料集已下架，依帳號名稱規則（投資、品牌、客服字樣等）與社群回報提示風險。</p>
        </div></section>
      <section class="card"><div class="card-head"><h2>${icon('database')}資料來源</h2></div>
        <div class="links">
          <a href="https://data.gov.tw/dataset/176455" target="_blank" rel="noopener">${icon('database')}警政署｜165反詐騙諮詢專線_遭停止解析涉詐網站${icon('external')}</a>
          <a href="https://data.gov.tw/dataset/38262" target="_blank" rel="noopener">${icon('database')}警政署｜165反詐騙諮詢專線－詐騙闢謠專區${icon('external')}</a>
          <a href="https://github.com/${REPO}" target="_blank" rel="noopener">${icon('code')}原始碼與社群回報審核紀錄（GitHub）${icon('external')}</a>
        </div>
        <p class="tiny faint" style="margin:14px 0 0">政府資料依「政府資料開放授權條款－第 1 版」使用。</p></section>
      <section class="card"><div class="card-head"><h2>${icon('info')}免責聲明</h2></div>
        <p class="small muted" style="margin:0">風險分數是依公開規則與社群回報計算的參考資訊，不代表對任何號碼、網站或帳號持有人的指控。來電顯示可以被竄改，請以 165 及官方管道查證為準。無事Call 與任何電信業者、來電辨識服務或政府機關無隸屬關係。若你的號碼被誤判，請到 <a href="https://github.com/${REPO}/issues" target="_blank" rel="noopener">GitHub</a> 申訴。</p></section>
      <div style="margin-top:16px">${sectoolsCard('about', '更多免費資安工具', 'SecTools.tw：免費線上資安工具、資安教學與防詐演練')}</div>
      <a class="st-card coffee-card" style="margin-top:12px" href="${COFFEE}" target="_blank" rel="noopener">
        <span class="ico-tile t-warn">${icon('coffee')}</span>
        <span class="grow"><b>小額贊助</b><small>無事Call 免費、免註冊。你的支持能讓資料每天更新、功能持續改進。</small></span>
        <span class="go">贊助說明</span></a>
    </div>`,
  };
}
export { badge };
