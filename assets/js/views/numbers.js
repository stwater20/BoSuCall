// 國碼頁（/cc/、/cc/<國碼>/）與號碼總覽（/numbers/）：給搜尋「+855 是哪裡的電話」「070 開頭是什麼電話」的人。
import { icon, esc, crumbs, badge, todoList, sectoolsCard, $, $$ } from '../ui.js';
import { COUNTRY_CODES, UNASSIGNED_CC, numberSlug } from '../numbering.js';
import { checkerHTML, bindChecker } from '../checker.js';
import { db } from '../data.js';
import { GUIDE } from '../content.js';
import { guideCard } from './home.js';

/** 國碼風險 → 顯示等級與文字 */
const RISK = [
  { level: 'safe', label: '詐騙較少見', short: '較少見' },
  { level: 'caution', label: '偶有詐騙來電', short: '偶有' },
  { level: 'warn', label: '常見詐騙來源', short: '常見' },
  { level: 'danger', label: '高風險國碼', short: '高風險' },
];
const isWangiri = (c) => /Wangiri|回撥|衛星|非地理/.test(c?.note || '');

/** 國碼資訊；不存在的國碼也回傳一筆 */
export function ccInfo(code) {
  const c = String(code || '').replace(/\D/g, '');
  if (COUNTRY_CODES[c]) { const x = COUNTRY_CODES[c]; return { code: c, ...x, ...RISK[x.risk || 0], unassigned: false }; }
  if (UNASSIGNED_CC.includes(c)) return { code: c, name: '不存在的國碼', risk: 3, level: 'danger', label: '來電顯示被竄改', short: '不存在', unassigned: true };
  return null;
}
export const ALL_CC = [...Object.keys(COUNTRY_CODES), ...UNASSIGNED_CC];

const ccCard = (x) => `<a class="cc-card lv-${x.level}" href="/cc/${x.code}/" data-cc="${x.code} ${esc(x.name)}"><b>+${x.code}</b><span>${esc(x.unassigned ? '未分配・竄改號碼' : x.name)}</span><i class="cc-dot" aria-label="${esc(x.label)}"></i></a>`;

// ---------- /cc/ 國碼總表 ----------
export function ccList() {
  const infos = ALL_CC.map(ccInfo);
  const groups = [
    ['unassigned', '不存在的國碼', '這些國碼沒有分配給任何國家。來電顯示是這些號碼，代表號碼被竄改，100% 不是正常來電。', infos.filter((x) => x.unassigned)],
    ['3', '高風險國碼', '詐騙園區所在地、一響即掛回撥詐騙常見國碼、回撥費率極高的衛星號段。', infos.filter((x) => !x.unassigned && x.risk === 3)],
    ['2', '常見詐騙來源', '跨境詐騙機房常見地區，或常被偽冒成客服、檢警的國碼。', infos.filter((x) => !x.unassigned && x.risk === 2)],
    ['1', '偶有詐騙來電', '有零星通報，接到時一樣要查證。', infos.filter((x) => !x.unassigned && x.risk === 1)],
    ['0', '詐騙較少見', '仍然要記得：台灣的政府、警察、銀行都不會用國際電話打給你。', infos.filter((x) => !x.unassigned && !x.risk)],
  ];
  return {
    title: '國際電話國碼查詢：+855、+63、+422 是哪裡？哪些國碼要小心 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '國碼查詢']])}
        <span class="kicker">${icon('globe', 'i-sm')}國碼查詢</span>
        <h1 class="h1">國際來電，先看國碼。</h1>
        <p class="lead">收錄 ${infos.length} 個國碼的詐騙風險：哪些是詐騙園區所在地、哪些是一響即掛回撥詐騙常用的高費率號段，哪些根本不存在。</p></div>
      <div class="cc-search">${icon('search')}<input type="search" inputmode="search" placeholder="輸入國碼或國家，例如 855、菲律賓" aria-label="搜尋國碼或國家" data-cc-filter></div>
      <div class="stack" style="--gap:28px;margin-top:22px" data-cc-groups>
        ${groups.map(([k, t, d, list]) => `<section data-cc-group>
          <div class="cc-group-head"><h2 class="h3">${esc(t)}</h2><span class="count">${list.length} 個</span></div>
          <p class="small muted" style="margin:4px 0 14px">${esc(d)}</p>
          <div class="cc-grid">${list.map(ccCard).join('')}</div></section>`).join('')}
        <p class="empty-filter small muted" hidden data-cc-none>找不到這個國碼。可以直接到<a href="/" class="link-u">首頁</a>輸入完整號碼分析。</p>
      </div>
      <section class="card card-soft" style="margin-top:32px"><div class="card-head"><h2>${icon('info')}接到國際來電，記住三件事</h2></div>
        ${todoList([[false, '<b>台灣的政府、警察、法院、銀行都不會用國際電話打給你。</b>自稱這些單位卻是國際號碼，就是詐騙。'], [false, '<b>響一聲就掛的國際來電不要回撥。</b>回撥可能被收取高額國際費用。'], [true, '不認識就不接；真的有事，對方會留言或用其他方式聯絡。']])}</section>
      <div style="margin-top:28px">${sectoolsCard('cc', '想了解更多防詐與資安知識？', 'SecTools.tw 免費資安工具、資安教學與防詐演練')}</div>
    </div>`,
    mount(root) {
      const input = $('[data-cc-filter]', root);
      input?.addEventListener('input', () => {
        const q = input.value.trim().replace(/^\+|^00/, '');
        let any = false;
        $$('[data-cc-group]', root).forEach((g) => {
          let n = 0;
          $$('[data-cc]', g).forEach((a) => { const hit = !q || a.dataset.cc.split(' ')[0].startsWith(q) || a.dataset.cc.includes(q); a.hidden = !hit; if (hit) n++; });
          g.hidden = !n; if (n) any = true;
        });
        $('[data-cc-none]', root).hidden = any;
      });
    },
  };
}

// ---------- /cc/<國碼>/ ----------
export function ccDetail(code) {
  const x = ccInfo(code);
  if (!x) return ccList();
  const wang = isWangiri(x);
  const tw = x.code === '886';
  const sameRisk = ALL_CC.map(ccInfo).filter((y) => y.code !== x.code && y.unassigned === x.unassigned && y.risk === x.risk).slice(0, 12);
  const guides = [wang || x.unassigned ? 'wangiri' : null, 'police', x.risk >= 2 && !x.unassigned ? 'invest' : 'family'].filter(Boolean).map((id) => GUIDE.find((g) => g.id === id)).filter(Boolean).slice(0, 3);
  const what = x.unassigned
    ? `+${x.code} 沒有分配給任何國家或地區。真實的電信網路不會發出這種號碼，來電顯示出現 +${x.code}，代表對方用網路電話竄改了來電顯示。`
    : tw ? '+886 是台灣的國碼。手機或市話以「+886」顯示，通常是經由國際線路或網路電話轉接進來；詐騙集團也會用這種方式偽裝成台灣號碼。'
      : `+${x.code} 是${x.name}的國際電話國碼。${x.note ? x.note : ''}`;
  const why = x.unassigned
    ? [['竄改來電顯示', '對方刻意隱藏真實號碼，正常的公司、機關不會這樣做。'], ['常搭配假冒身分', '常見自稱檢警、銀行、電信公司，要你配合調查或操作帳戶。'], ['不要回撥', '這個號碼本身打不通，回撥沒有意義，也可能被轉接到付費線路。']]
    : tw ? [['+886 後面不應再接 0', '正確格式是 +886 9xx 或 +886 2xxxx。如果看到「+886 0」開頭，幾乎一定是偽造的。'], ['看到台灣號碼不代表安全', '來電顯示可以被竄改，對方要求轉帳、提供驗證碼就是詐騙。'], ['可以自己回撥確認', '掛掉後撥打官方公布的電話，而不是對方給你的號碼。']]
      : [
        ['政府機關不會用國際電話', '台灣的警察、法院、健保署、銀行都不會從國外打給你。自稱這些單位，就是詐騙。'],
        wang ? ['響一聲就掛：不要回撥', `一響即掛（Wangiri）是故意讓你好奇回撥，接通後以高額國際費率計費。+${x.code} 是這類回撥詐騙常見國碼。`] : ['國際電話容易偽造', '跨境詐騙機房常用網路電話撥出，來電顯示的國家不一定是真的所在地。'],
        x.risk >= 2 ? ['常見詐騙劇本', '假客服解除分期、假檢警監管帳戶、假投資拉群組，最後都是要你轉帳或交出帳戶。'] : ['不認識就先不接', '真的有事的人會留言、傳訊息或用其他方式再聯絡你。'],
      ];
  const faq = [
    [`+${x.code} 打來要接嗎？`, x.unassigned ? '不要接。這個國碼不存在，代表來電顯示被竄改，不會是正常來電。' : x.risk >= 2 ? `如果你沒有${x.name}的親友或業務往來，建議不要接。接了也不要提供個資、驗證碼，更不要依指示操作轉帳。` : '如果你有在當地的親友、工作或網購往來，可能是正常來電；不認識的話，不接也沒關係。'],
    [`回撥 +${x.code} 會被收費嗎？`, x.unassigned ? '這個國碼打不通。但若是被轉接到其他高費率號碼，仍可能產生費用，所以不要回撥。' : `會。回撥國際電話會依你的電信方案收取國際通話費${wang ? '，這類國碼的回撥費率可能特別高' : ''}。不確定是誰就不要回撥。`],
    [`怎麼封鎖 +${x.code} 開頭的來電？`, 'Android 有些電話 App 和來電辨識 App 可以依開頭數字封鎖。iPhone 不能依國碼封鎖，只能一個一個封鎖號碼，或把未知來電全部靜音；但靜音也會漏掉外送、醫院、新客戶的電話，常接陌生電話的人不建議開。也可以把號碼加入無事Call 的封鎖名單，匯出到手機。'],
  ];
  return {
    title: x.unassigned ? `+${x.code} 是哪裡的電話？不存在的國碼，來電顯示被竄改 — 無事Call` : `+${x.code} 是哪裡的電話？${x.name}國碼來電要接嗎 — 無事Call`,
    faq, info: x,
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], ['/cc', '國碼查詢'], [null, '+' + x.code]])}
        <div class="cc-hero">
          <span class="cc-code lv-${x.level}">+${x.code}</span>
          <div class="grow"><h1 class="h1">+${x.code} 是哪裡的電話？</h1>
            <div class="row" style="gap:8px;margin-top:10px">${badge(x.level, x.label)}<span class="tag">${icon('globe', 'i-sm')}${esc(x.name)}</span></div></div>
        </div>
        <p class="lead" style="margin-top:14px">${esc(what)}</p></div>
      <div class="split" style="margin-top:20px">
        <div class="stack" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('alert')}為什麼要小心</h2></div>
            <ul class="flags">${why.map(([t, d]) => `<li>${icon('alert')}<span><b>${esc(t)}</b><br>${esc(d)}</span></li>`).join('')}</ul></section>
          <section class="card"><div class="card-head"><h2>${icon('search')}查完整號碼</h2></div>
            <p class="small muted" style="margin:0 0 12px">把來電的完整號碼貼上，會再依號碼長度、格式與社群回報分析。</p>
            <div class="checker-embed">${checkerHTML({ mode: 'phone', value: x.unassigned || !tw ? '+' + x.code : '' })}</div></section>
          <section class="card"><div class="card-head"><h2>${icon('help')}常見問題</h2></div>
            <div class="acc acc-sm">${faq.map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${esc(q)}${icon('plus')}</summary><div class="acc-body"><p>${esc(a)}</p></div></details>`).join('')}</div></section>
        </div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}接到了怎麼做</h2></div>
            ${todoList(x.unassigned || x.risk >= 2
              ? [[false, '<b>不要接、不要回撥。</b>'], [false, '不提供個資、驗證碼，不操作 ATM 或網銀。'], [true, '已經接了而且被要求轉帳，掛斷後撥 <a href="tel:165">165</a>。'], [true, '<a href="/report">回報號碼</a>，提醒其他人。']]
              : [[true, '有當地親友或業務往來，可能是正常來電。'], [true, '不認識就不接，對方有事會再聯絡。'], [false, '<b>不要依電話指示轉帳或給驗證碼。</b>']])}
            <div class="row" style="margin-top:14px"><a class="btn btn-ghost btn-sm" href="/help">${icon('lifebuoy', 'i-sm')}已經被騙了</a><a class="btn btn-ghost btn-sm" href="/cc">${icon('globe', 'i-sm')}所有國碼</a></div></section>
          <section class="card"><div class="card-head"><h2>${icon('hash')}國碼資訊</h2></div>
            <dl class="kv">
              <dt>國碼</dt><dd><code>+${x.code}</code></dd>
              <dt>國家／地區</dt><dd>${esc(x.name)}</dd>
              <dt>詐騙風險</dt><dd>${esc(x.label)}</dd>
              ${x.unassigned ? '' : `<dt>從台灣撥打</dt><dd><code>002 ${x.code} …</code></dd>`}
            </dl></section>
          ${sectoolsCard('cc_' + x.level, '順便檢查帳號安全', 'SecTools.tw 免費資安工具與防詐演練')}
        </aside>
      </div>
      ${guides.length ? `<section style="margin-top:36px"><h2 class="h3" style="margin-bottom:16px">相關詐騙手法</h2><div class="grid g3">${guides.map(guideCard).join('')}</div></section>` : ''}
      ${sameRisk.length ? `<section style="margin-top:36px"><div class="cc-group-head"><h2 class="h3">${x.unassigned ? '其他不存在的國碼' : `同樣是「${esc(x.label)}」的國碼`}</h2><a class="small link-u" href="/cc">看全部</a></div>
        <div class="cc-grid" style="margin-top:14px">${sameRisk.map(ccCard).join('')}</div></section>` : ''}
    </div>`,
    mount: (root) => bindChecker(root),
  };
}

// ---------- /numbers/ 官方號碼與台灣號段 ----------
const TYPES = [
  ['smartphone', '09', '台灣行動電話', '09 開頭、共 10 碼。個人與企業都有，無法從號碼看出是誰。', '0912345678'],
  ['home', '02–08', '台灣市話', '區碼加上 7–8 碼，可以看出縣市。區碼後的長度不對，就是假的。', '0221234567'],
  ['phone', '0800／0809', '免付費電話', '多為企業客服，通常只讓客人打進去。0800 主動打來要你操作 ATM 就是詐騙。', '0800123456'],
  ['globe', '070', '網路電話（VoIP）', '申請門檻低、可以從國外撥打，是詐騙常用號段之一，但也有正常公司使用。', '07012345678'],
  ['coins', '020X', '付費語音資訊', '回撥會被收取高額費用。陌生的 0204、0209 來電不要回撥。', '0204123456'],
  ['alert', '+886 0', '偽造的台灣號碼', '+886 後面不應該再接 0。看到「+886 0…」幾乎一定是竄改的來電顯示。', '+886021234567'],
];

/** 有足夠回報、值得有獨立頁面的號碼（至少 2 則公開審核回報） */
export function reportedNumbers(min = 2) {
  return Object.entries(db.reports || {}).filter(([k, v]) => k !== '_meta' && (v?.reports?.length || 0) >= min).map(([k, v]) => ({ key: k, count: v.reports.length }));
}

export function numbersHub() {
  const known = Object.entries(db.known || {}).filter(([k]) => k !== '_meta');
  const reported = reportedNumbers();
  return {
    title: '官方號碼與台灣號段查詢：165、070、0800、020X 是什麼電話 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '號碼總覽']])}
        <span class="kicker">${icon('hash', 'i-sm')}號碼總覽</span>
        <h1 class="h1">看懂來電號碼，從開頭就能判斷。</h1>
        <p class="lead">台灣號段的意思、常見官方與公共服務號碼，以及被大家回報過的號碼。</p></div>
      <section style="margin-top:8px"><h2 class="h3" style="margin-bottom:14px">台灣號碼怎麼看</h2>
        <div class="grid g3 num-types">${TYPES.map(([ic, code, name, d, ex]) => `<a class="card num-type" href="/n/#${encodeURIComponent(ex)}">
          <div class="row-between"><span class="ico-tile">${icon(ic)}</span><code class="num-code">${esc(code)}</code></div>
          <h3>${esc(name)}</h3><p>${esc(d)}</p><span class="more">看範例分析${icon('right', 'i-sm')}</span></a>`).join('')}</div></section>
      <section style="margin-top:36px"><div class="cc-group-head"><h2 class="h3">官方與公共服務號碼</h2><span class="count">${known.length} 個</span></div>
        <p class="small muted" style="margin:4px 0 14px">這些號碼是讓你「打過去」的。如果有人用這些號碼打來，要求你轉帳、監管帳戶或給驗證碼，就是詐騙——來電顯示可以被竄改。</p>
        <div class="num-list">${known.map(([k, v]) => `<a href="/n/${numberSlug(k)}/" class="num-row"><code>${esc(k)}</code><span>${esc(v.name)}</span><small>${esc(v.source || '')}</small>${icon('right', 'i-sm')}</a>`).join('')}</div></section>
      <section style="margin-top:36px"><h2 class="h3">官方簡訊代碼</h2>
        <p class="small muted" style="margin:4px 0 14px">這些代碼只用來傳簡訊，不會打電話給你。寄件號碼仍可能被冒用，有連結時請改從官方 App 確認。</p>
        <div class="grid g2">
          <div class="card num-type"><div class="row-between"><span class="ico-tile">${icon('bank')}</span><code class="num-code">111</code></div><h3>政府機關</h3><p>政府專屬簡訊代碼。自稱監理站、健保署，卻用手機門號或國際號碼傳來，就要懷疑。</p></div>
          <div class="card num-type"><div class="row-between"><span class="ico-tile">${icon('card')}</span><code class="num-code">68＋銀行代碼</code></div><h3>銀行與金融業</h3><p>例如合作金庫代碼 006，簡訊就由 68006 發送。各家銀行陸續啟用，不是每家都有。</p></div>
        </div>
        <a class="btn btn-soft btn-sm" style="margin-top:14px" href="/msg">${icon('message', 'i-sm')}連同寄件號碼檢查簡訊</a></section>
      ${reported.length ? `<section style="margin-top:36px"><div class="cc-group-head"><h2 class="h3">社群回報的號碼</h2><span class="count">${reported.length} 個</span></div>
        <div class="num-list" style="margin-top:14px">${reported.map((r) => `<a href="/n/${numberSlug(r.key)}/" class="num-row"><code>${esc(r.key)}</code><span>${r.count} 則公開審核回報</span>${icon('right', 'i-sm')}</a>`).join('')}</div></section>` : ''}
      <section style="margin-top:36px" class="card card-soft"><div class="row-between" style="gap:16px;flex-wrap:wrap">
        <div><h2 class="h3">國際來電？先看國碼</h2><p class="small muted" style="margin:6px 0 0">+855 柬埔寨、+63 菲律賓、不存在的 +422……${ALL_CC.length} 個國碼的詐騙風險。</p></div>
        <a class="btn btn-brand" href="/cc">${icon('globe')}國碼查詢</a></div></section>
    </div>`,
  };
}
