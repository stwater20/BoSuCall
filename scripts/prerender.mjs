#!/usr/bin/env node
// 預先產生每個內容頁的 HTML（給搜尋引擎與連結預覽），前端載入後再由單頁應用接手。
// 用法：node scripts/prerender.mjs <輸出資料夾>   （部署時輸出到 _site）
import fs from 'node:fs';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const OUT = path.resolve(process.argv[2] || '_site');
const SITE = 'https://bosucall.sectools.tw';

// ---- 讓瀏覽器端模組能在 Node 執行的最小環境 ----
const mem = new Map();
const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), key: (i) => [...mem.keys()][i], get length() { return mem.size; } };
Object.assign(globalThis, {
  localStorage: storage, sessionStorage: storage,
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  location: { origin: SITE, pathname: '/', hash: '', search: '', href: SITE + '/' },
  addEventListener() {}, dispatchEvent() {},
});
globalThis.document = { documentElement: { dataset: {} }, querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };

const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const { db } = await import('../assets/js/data.js');
Object.assign(db, { known: read('data/known.json'), reports: read('data/reports.json'), govMeta: read('data/gov/meta.json'), rumors: read('data/gov-rumors.json'), ready: true });

const { home } = await import('../assets/js/views/home.js');
const { message, batch, number } = await import('../assets/js/views/check.js');
const { call } = await import('../assets/js/views/call.js');
const { ccList, ccDetail, numbersHub, reportedNumbers, ALL_CC, ccInfo } = await import('../assets/js/views/numbers.js');
const { numberSlug } = await import('../assets/js/numbering.js');
const { intel } = await import('../assets/js/views/intel.js');
const { guideList, guideDetail, help, quiz, howto } = await import('../assets/js/views/learn.js');
const { about } = await import('../assets/js/views/me.js');
const { GUIDE, HELP, FAQ } = await import('../assets/js/content.js');
const { STATIC_ROUTES } = await import('../assets/js/ui.js');

const count = db.govMeta?._meta?.count || 0;
const n = count.toLocaleString('en-US');
const today = new Date().toISOString().slice(0, 10);

// ---- 每一頁：路徑、view、描述、結構化資料 ----
const crumbLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE + p })) });
const pages = [
  { path: '/', view: home(), priority: '1.0', freq: 'daily' },
  { path: '/msg/', view: message(), desc: '把可疑簡訊、LINE 訊息整段貼上，自動標出「解除分期」「監管帳戶」「保證獲利」等 19 類詐騙話術，並拆出裡面的網址與電話檢查。', priority: '0.9' },
  { path: '/call/', view: call(), desc: '接到可疑電話怎麼辦？勾選對方說的話：要你操作 ATM、唸驗證碼、別掛電話、偵查不公開…馬上知道是不是詐騙、該不該掛斷。號碼查不到也能判斷。', priority: '0.9',
    ld: [crumbLd([['首頁', '/'], ['他說了什麼', '/call/']])] },
  { path: '/intel/', view: intel(), desc: `警政署 165 公告的 ${n} 筆涉詐網站統計：每月停止解析數量、被假冒的產業、常見網域後綴，以及最新的 165 詐騙闢謠。每天自動同步政府開放資料。`, priority: '0.9', freq: 'daily' },
  { path: '/guide/', view: guideList(), desc: `台灣最常見的 ${GUIDE.length} 種詐騙手法：解除分期、假投資、假檢警、猜猜我是誰、假網拍…每一種的常見台詞、破綻與處理方式。`, priority: '0.9',
    ld: [{ '@type': 'ItemList', itemListElement: GUIDE.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/guide/${g.id}/`, name: g.title })) }, crumbLd([['首頁', '/'], ['詐騙手法圖鑑', '/guide/']])] },
  ...GUIDE.map((g) => ({
    path: `/guide/${g.id}/`, view: guideDetail(g.id), desc: `${g.short}${g.how ? ' ' + g.how : ''}`.slice(0, 150), priority: '0.8',
    ld: [{ '@type': 'Article', headline: `${g.title}詐騙怎麼辨識？`, description: g.short, inLanguage: 'zh-TW', dateModified: today, author: { '@type': 'Organization', name: '無事Call', url: SITE + '/' }, publisher: { '@type': 'Organization', name: '無事Call', logo: { '@type': 'ImageObject', url: `${SITE}/assets/img/icon-512.png` } }, mainEntityOfPage: `${SITE}/guide/${g.id}/` },
      crumbLd([['首頁', '/'], ['詐騙手法圖鑑', '/guide/'], [g.title, `/guide/${g.id}/`]])],
  })),
  { path: '/help/', view: help(), desc: '被詐騙了怎麼辦？已經匯款、給了驗證碼、點了連結、裝了可疑 App 或接到詐騙電話，依情況一步步止血：165、110、銀行客服與報案要準備的資料。', priority: '0.9' },
  ...Object.entries(HELP).map(([k, h]) => ({
    path: `/help/${k}/`, view: help(k), desc: `${h.label}怎麼辦？${h.steps.map((s) => s[0]).join('、')}。`.slice(0, 150), priority: '0.8',
    ld: [{ '@type': 'HowTo', name: `${h.label}怎麼辦`, inLanguage: 'zh-TW', step: h.steps.map(([name, text], i) => ({ '@type': 'HowToStep', position: i + 1, name, text })) }, crumbLd([['首頁', '/'], ['被騙了怎麼辦', '/help/'], [h.label, `/help/${k}/`]])],
  })),
  { path: '/quiz/', view: quiz(), desc: '10 題真實情境的防詐小測驗：這則簡訊是詐騙嗎？兩分鐘測出你的防詐力，答完附上破綻解說，適合分享給家人。', priority: '0.7' },
  { path: '/howto/', view: howto(), desc: '把無事Call 加到手機主畫面、從簡訊直接分享過來檢查，iPhone 與 Android 一步步教學，也適合幫爸媽設定。', priority: '0.6' },
  { path: '/batch/', view: batch(), desc: '一次貼上很多電話號碼，立刻依詐騙風險排序，適合整理通話紀錄、幫長輩檢查或建立封鎖名單。', priority: '0.6' },
  { path: '/cc/', view: ccList(), desc: `國際電話國碼查詢：${ALL_CC.length} 個國碼的詐騙風險。+855 柬埔寨、+63 菲律賓、+95 緬甸等詐騙園區所在地，一響即掛回撥詐騙常見國碼，以及 +422 等根本不存在的國碼。`, priority: '0.8',
    ld: [{ '@type': 'ItemList', itemListElement: ALL_CC.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/cc/${c}/`, name: `+${c} ${ccInfo(c).name}` })) }, crumbLd([['首頁', '/'], ['國碼查詢', '/cc/']])] },
  ...ALL_CC.map((c) => {
    const view = ccDetail(c); const x = view.info;
    const desc = x.unassigned ? `+${c} 不是任何國家使用的國碼。來電顯示出現 +${c}，代表號碼被竄改，常見於假冒檢警、銀行的詐騙電話。不要接、不要回撥。`
      : `+${c} 是${x.name}的國碼，詐騙風險：${x.label}。${x.note || ''}接到 +${c} 開頭的陌生來電要不要接、回撥會不會被收費、怎麼封鎖，一次看懂。`;
    return { path: `/cc/${c}/`, view, desc: desc.slice(0, 160), priority: x.risk >= 2 ? '0.7' : '0.5', freq: 'monthly',
      ld: [{ '@type': 'FAQPage', mainEntity: view.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) }, crumbLd([['首頁', '/'], ['國碼查詢', '/cc/'], [`+${c}`, `/cc/${c}/`]])] };
  }),
  { path: '/numbers/', view: numbersHub(), desc: '台灣電話號碼怎麼看：09 手機、070 網路電話、0800 免付費、020X 付費語音、+886 0 偽造號碼的意思，以及 165、110、113 等官方與公共服務號碼。', priority: '0.8',
    ld: [crumbLd([['首頁', '/'], ['號碼總覽', '/numbers/']])] },
  // 號碼頁：只為已人工查核的官方號碼、與至少 2 則公開審核回報的號碼產生（不做號碼農場）
  ...[...Object.keys(db.known).filter((k) => k !== '_meta'), ...reportedNumbers().map((r) => r.key)].map((k) => {
    const v = db.known[k]; const slug = numberSlug(k);
    const n = db.reports?.[k]?.reports?.length || 0;
    return { path: `/n/${slug}/`, view: number(slug), priority: v ? '0.6' : '0.5', freq: v ? 'monthly' : 'weekly',
      desc: v ? `${k} 是${v.name}（${v.source}）。${v.warning || `如果有人用 ${k} 打給你，要求轉帳、提供帳戶或驗證碼，就是詐騙：掛斷後自己撥打查證。`}`
        : `${k} 有 ${n} 則公開審核的社群回報。查看回報類型、風險分數與判斷理由，以及接到後該怎麼做。`,
      ld: [crumbLd([['首頁', '/'], ['號碼總覽', '/numbers/'], [k, `/n/${slug}/`]])] };
  }),
  { path: '/about/', view: about(), desc: '無事Call 的隱私承諾與風險評分方法：所有分析在你的裝置上完成，每一分都公開理由，資料來源可追溯。', priority: '0.5' },
];
for (const p of pages) p.view = await p.view;
const numberPages = new Set(pages.filter((p) => p.path.startsWith('/n/')).map((p) => p.path.slice(3, -1)));

// ---- 套用到 index.html 外殼 ----
const tpl = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const attr = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const setMeta = (html, re, val) => { if (!re.test(html)) throw new Error('template missing ' + re); return html.replace(re, (m, a, _old, b) => a + attr(val) + b); };
const staticRe = new RegExp(`href="/(${STATIC_ROUTES.join('|')})((?:/[^"#?/]+)*)(/?)([#?][^"]*)?"`, 'g');

function page({ path: p, view, desc, ld = [] }, { noindex = false, shell = false } = {}) {
  let html = tpl;
  const title = view?.title || '無事Call';
  const url = SITE + p;
  html = html.replace(/<title>[^<]*<\/title>/, `<title>${attr(title)}</title>`);
  if (desc) {
    html = setMeta(html, /(<meta name="description" content=")([^"]*)(")/, desc);
    html = setMeta(html, /(<meta property="og:description" content=")([^"]*)(")/, desc);
    html = html.replace(/(<meta name="twitter:description" content=")([^"]*)(")/, (m, a, _o, b) => a + attr(desc) + b);
  }
  html = setMeta(html, /(<meta property="og:title" content=")([^"]*)(")/, title.replace(/ — 無事Call$/, ''));
  html = html.replace(/(<meta name="twitter:title" content=")([^"]*)(")/, (m, a, _o, b) => a + attr(title) + b);
  html = setMeta(html, /(<link rel="canonical" href=")([^"]*)(")/, url);
  html = setMeta(html, /(<meta property="og:url" content=")([^"]*)(")/, url);
  if (noindex) html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex">');
  if (p !== '/') {
    // FAQ 結構化資料只屬於首頁；其他頁只保留網站本身的資訊
    html = html.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'WebSite', name: '無事Call', alternateName: 'BoSuCall', url: SITE + '/', inLanguage: 'zh-TW' })}</script>`);
  }
  if (ld.length) html = html.replace('</head>', `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': ld }).replace(/</g, '\\u003c')}</script>\n</head>`);
  if (!shell) {
    // 換掉載入骨架，放入真正的內容（JS 載入後會用同一份畫面接手）
    html = html.replace(/(<main id="main"[^>]*>)[\s\S]*?(\s*<noscript>)/, (m, a, b) => `${a}\n${view.html}\n${b}`);
    // 目前頁面的導覽高亮
    const nav = { '': 'home', msg: 'home', batch: 'home', n: 'home', cc: 'home', numbers: 'home', call: 'home', intel: 'intel', guide: 'guide', help: 'help' }[p.split('/')[1]];
    if (nav) html = html.replace(new RegExp(`data-nav="${nav}"`, 'g'), `data-nav="${nav}" class="on"`);
  }
  html = html.replace(/<b id="gov-count">[^<]*<\/b>/, `<b id="gov-count">${n}</b>`)
    .replace(/<b id="db-count">[^<]*<\/b>/, `<b id="db-count">${(db.reports?._meta?.count || 0).toLocaleString('en-US')}</b>`);
  html = html.replace(/href="\/(my|report)"/g, 'href="/$1/"');
  // 內容頁連結一律用結尾斜線的正式網址，避免 301 轉址
  html = html.replace(staticRe, (m, name, rest, _slash, tail = '') => `href="/${name}${rest}/${tail}"`);
  html = html.replace(/href="\/n\/([^"\/#?]+)"/g, (m, slug) => (numberPages.has(slug) ? `href="/n/${slug}/"` : m));
  return html;
}

function write(rel, html) {
  const f = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, html);
}

fs.mkdirSync(OUT, { recursive: true });
for (const p of pages) write(p.path === '/' ? 'index.html' : p.path.slice(1) + 'index.html', page(p));
// 其他路徑（含舊版 /n/0912… 連結）由 404.html 載入單頁應用，且不讓搜尋引擎收錄
write('404.html', page({ path: '/', view: { title: '無事Call — 查詢結果' } }, { noindex: true, shell: true }).replace('<html ', '<html data-shell '));
// 查詢內容放在 # 後面（/n/#0912…），所以每種結果頁只需要一個外殼
const SHELLS = [
  ['n', '電話號碼查詢結果 — 無事Call', '這通電話是誰打來的？點開看風險分數、判斷理由與該怎麼做。'],
  ['u', '網址檢查結果 — 無事Call', '這個網址安全嗎？點開看風險分數，並比對警政署涉詐網站清單。先看結果，別急著開網址。'],
  ['line', 'LINE ID 檢查結果 — 無事Call', '這個 LINE 帳號可疑嗎？點開看判斷理由與該怎麼做。'],
  ['report', '回報可疑號碼、網址、LINE — 無事Call', '遇到可疑電話、網址或 LINE 帳號？回報給大家知道。'],
  ['my', '我的 — 無事Call', '查詢紀錄、封鎖名單與設定，只存在你的裝置。'],
];
for (const [k, title, desc] of SHELLS) write(`${k}/index.html`, page({ path: `/${k}/`, view: { title }, desc }, { noindex: true, shell: true }));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url><loc>${SITE}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.freq || 'weekly'}</changefreq><priority>${p.priority}</priority></url>`).join('\n')}
</urlset>
`;
write('sitemap.xml', xml);
console.log(`prerendered ${pages.length} pages + 404.html + sitemap.xml → ${OUT}`);
