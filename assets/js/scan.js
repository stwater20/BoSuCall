// BoSuCall — 可疑簡訊／訊息／網址分析（全部在瀏覽器內執行）

import { parseNumber, smsCode } from './numbering.js';

const RULES = [
  { id: 'installment', cat: '假網購／解除分期', w: 40, re: /(解除|取消)(分期|設定|扣款)|重複扣款|(誤|被|錯)設(定)?(為|成)?(批發商|經銷商|VIP|會員|分期)|升級(成)?(VIP|高級會員)|訂單(設定)?錯誤/ },
  { id: 'atm', cat: '操作 ATM／網銀', w: 35, re: /(到|去).{0,4}ATM|ATM.{0,6}(操作|解除|設定)|網(路)?銀(行)?.{0,6}(操作|認證|解除)|無卡(提款|存款)/ },
  { id: 'otp', cat: '索取驗證碼', w: 35, re: /(提供|告訴|回傳|給).{0,8}(驗證碼|OTP|簡訊碼|認證碼)|驗證碼.{0,6}(給我|告訴|回覆)/i },
  { id: 'police', cat: '假冒公檢法', w: 40, re: /(地檢署|檢察官|法院|刑事局|警察局|調查局|書記官).{0,20}(通緝|拘票|凍結|監管|偵查不公開|洗錢|涉案)|監管帳戶|偵查不公開|公證(帳戶)?|資產(清查|凍結)/ },
  { id: 'invest', cat: '假投資', w: 30, re: /(保證|穩定|穩賺|零風險).{0,6}(獲利|收益|報酬|賺)|飆股|內線(消息)?|帶單|老師.{0,6}(報牌|帶|指導)|投資(群組|社團)|(日|月)(報酬|收益)率?.{0,3}\d+%|虛擬(貨)?幣.{0,6}(套利|保證)|USDT/i },
  { id: 'family', cat: '假親友', w: 30, re: /猜猜我是誰|我(換|是新)號碼|(這是|這個是)我(的)?新(號碼|LINE)|先借.{0,6}(我|一下)|急用.{0,6}(錢|轉)/ },
  { id: 'parcel', cat: '假包裹／物流', w: 25, re: /(包裹|貨件|快遞).{0,15}(地址|無法投遞|滯留|異常|補(繳|付))|補繳.{0,4}(運費|關稅|稅金)|(郵局|黑貓|新竹物流|海關).{0,10}(點擊|連結|更新)/ },
  { id: 'prize', cat: '假中獎', w: 25, re: /(恭喜|您已|你已).{0,8}(中獎|抽中|獲得)|(領取|兌換).{0,6}(獎金|獎品|贈品|點數)|發票.{0,4}中獎.{0,10}(連結|點)/ },
  { id: 'account', cat: '帳號釣魚', w: 25, re: /(帳(戶|號)|信用卡|會員).{0,10}(異常|停用|凍結|鎖定|即將(到期|失效))|(重新)?驗證(您的)?身分|點擊.{0,6}(連結|網址).{0,6}(更新|驗證|恢復)/ },
  { id: 'gamecard', cat: '遊戲點數／超商代碼', w: 30, re: /遊戲點數|(MyCard|GASH|Apple ?禮品卡|Google ?Play ?(禮品)?卡)|超商.{0,4}(代碼|條碼).{0,6}繳費/i },
  { id: 'job', cat: '求職詐騙／人頭帳戶', w: 30, re: /(租|借|收購|提供).{0,6}(帳戶|存摺|提款卡|金融卡)|日領.{0,6}\d{4}|在家.{0,4}(輕鬆|兼職).{0,8}(月入|日賺)|(按讚|刷單|做任務).{0,6}(賺|佣金|返利)/ },
  { id: 'romance', cat: '假交友', w: 20, re: /(寶貝|親愛的).{0,20}(投資|平台|匯款)|(軍醫|工程師|維和).{0,10}(海外|派駐)|包裹.{0,10}(禮物|關稅)/ },
  { id: 'loan', cat: '貸款詐騙', w: 25, re: /(免|不需|無須)(保人|聯徵|擔保).{0,6}(貸|借)|(先|需)(繳|付).{0,6}(保證金|手續費|代辦費).{0,6}(撥款|放款)/ },
  { id: 'lineadd', cat: '誘導加 LINE／私訊', w: 15, re: /加(入)?(我的)?(LINE|賴|Telegram|TG)|LINE ?ID|line\.me\/|t\.me\//i },
  { id: 'urgent', cat: '製造急迫感', w: 12, re: /(立即|立刻|馬上|盡快|儘速|24小時內|今日內|逾期).{0,10}(處理|辦理|繳|點|回覆|否則)|否則.{0,10}(停用|凍結|法律|罰)/ },
  { id: 'secrecy', cat: '要求保密', w: 20, re: /(不要|不能|別)(告訴|跟).{0,6}(家人|銀行|行員|任何人|警察)|保密/ },
  { id: 'remote', cat: '要求安裝 App／遠端操控', w: 30, re: /(下載|安裝).{0,10}(AnyDesk|TeamViewer|遠端|APK|專屬\s?APP|投資\s?APP)|\.apk\b/i },
  { id: 'ticket', cat: '假票券／代購', w: 25, re: /(演唱會|門票|票券|球票).{0,12}(轉讓|代購|釋出|私訊|原價|加價)/ },
  { id: 'rental', cat: '假租屋', w: 25, re: /(租屋|房東|看房).{0,15}(訂金|先匯|押金|看房前)/ },
];

const SHORTENERS = ['bit.ly', 'reurl.cc', 'tinyurl.com', 'lihi.cc', 'lihi1.com', 'lihi2.com', 'lihi3.com', 'pse.is', 't.ly', 'is.gd', 'cutt.ly', 'ppt.cc', 'goo.gl', 'shorturl.at', 'rb.gy', 'tiny.cc', 'ow.ly', 'buff.ly', 'tny.im', 'myppt.cc', '0rz.tw', 'url.cc', 's.id', 'v.gd'];
const RISKY_TLDS = ['top', 'xyz', 'icu', 'cyou', 'vip', 'click', 'buzz', 'sbs', 'shop', 'cfd', 'rest', 'work', 'fit', 'monster', 'bond', 'lol', 'mom', 'qpon', 'win', 'loan', 'bid', 'tk', 'ml', 'ga', 'cf', 'gq', 'cc', 'pw', 'ws', 'live', 'online', 'site', 'store', 'club', 'asia'];
// 常被偽冒的品牌 → 官方網域（只列網域結尾）
const BRANDS = {
  '郵局/中華郵政': { kw: ['post', 'chunghwapost', 'twpost'], official: ['post.gov.tw'] },
  '政府': { kw: ['gov-tw', 'govtw', 'gov.tw-', 'mof', 'etax', 'mvdis', 'nhi'], official: ['gov.tw'] },
  '蝦皮': { kw: ['shopee', 'shopeee', 'shope'], official: ['shopee.tw', 'shopee.com'] },
  'momo': { kw: ['momo'], official: ['momoshop.com.tw', 'momo.dm'] },
  '7-ELEVEN': { kw: ['7-11', '711', 'seven', 'ibon'], official: ['7-11.com.tw', 'ibon.com.tw', 'openpoint.com.tw'] },
  '國泰世華': { kw: ['cathay', 'cathaybk'], official: ['cathaybk.com.tw', 'cathaylife.com.tw', 'cathay-ins.com.tw'] },
  '中國信託': { kw: ['ctbc'], official: ['ctbcbank.com', 'ctbcholding.com'] },
  '玉山銀行': { kw: ['esun'], official: ['esunbank.com', 'esunbank.com.tw'] },
  '台新銀行': { kw: ['taishin'], official: ['taishinbank.com.tw'] },
  '黑貓宅急便': { kw: ['t-cat', 'tcat', 'takkyubin'], official: ['t-cat.com.tw'] },
  'LINE': { kw: ['line-', 'linepay', 'line.me-'], official: ['line.me', 'linecorp.com', 'line-apps.com'] },
  'Apple': { kw: ['apple', 'icloud'], official: ['apple.com', 'icloud.com'] },
  '台電/自來水': { kw: ['taipower', 'water'], official: ['taipower.com.tw', 'water.gov.tw', 'twd.gov.tw'] },
  'ETC/遠通': { kw: ['fetc', 'etc'], official: ['fetc.net.tw'] },
};

// 警政署「遭停止解析涉詐網站」清單
// 10 萬筆以上，網站不整包載入：依主機名稱雜湊分成 256 片（data/gov/d/xx.json），查詢時才抓需要的那幾片。
const GOV = { map: new Map(), meta: null };
export const GOV_SHARDS = 256;
/** FNV-1a 32-bit → 兩位十六進位分片代號（瀏覽器與建置腳本共用） */
export function govShard(host) {
  let h = 0x811c9dc5;
  const s = String(host || '').toLowerCase();
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return ((h >>> 0) % GOV_SHARDS).toString(16).padStart(2, '0');
}
/** 一個主機名稱需要比對的所有後綴（m.fake.top → m.fake.top、fake.top） */
export function govCandidates(host) {
  const labels = String(host || '').toLowerCase().replace(/^www\./, '').replace(/\.$/, '').split('.');
  const out = [];
  for (let i = 0; i < labels.length - 1; i++) out.push(labels.slice(i).join('.'));
  return out;
}
export function setGovDomains(json) {
  GOV.map = new Map((json?.items || []).map(([h, d, n]) => [h, { d, n }]));
  GOV.meta = json?._meta || null;
}
/** 分片載入後合併進查詢表 */
export function mergeGovDomains(items = []) {
  for (const [h, d, n] of items) GOV.map.set(h, { d, n });
}
export function govLookup(host) {
  for (const h of govCandidates(host)) if (GOV.map.has(h)) return { host: h, ...GOV.map.get(h) };
  return null;
}
/** 把網址「去武裝」以便安全顯示：fake.top → fake[.]top */
export const defang = (s) => String(s || '').replace(/\./g, '[.]').replace(/^http/i, 'hxxp');

/** 民國年月 11412 → 2025-12；其他格式原樣回傳 */
export function rocMonth(s) {
  const m = String(s || '').match(/^(\d{2,3})(\d{2})$/);
  return m ? `${+m[1] + 1911}-${m[2]}` : String(s || '');
}
const rocMonthLabel = (s) => { const m = rocMonth(s); return /^\d{4}-\d{2}$/.test(m) ? `${m.slice(0, 4)} 年 ${+m.slice(5)} 月` : m; };

export function extractUrls(text) {
  const re = /\b((?:https?:\/\/)?(?:[a-z0-9\u00a1-\uffff-]+\.)+[a-z\u00a1-\uffff]{2,}(?::\d+)?(?:\/[^\s<>"'，。）)]*)?)/gi;
  const found = new Set();
  let m;
  while ((m = re.exec(text))) {
    const u = m[1];
    if (/^\d+(\.\d+)+$/.test(u)) continue; // 純數字
    if (!/[a-z]/i.test(u.split('/')[0].split('.').slice(-1)[0])) continue;
    found.add(u);
  }
  // IP 網址
  (text.match(/https?:\/\/\d{1,3}(?:\.\d{1,3}){3}[^\s]*/g) || []).forEach((u) => found.add(u));
  return [...found];
}

export function analyzeUrl(raw) {
  const signals = [];
  let score = 0;
  const add = (w, t) => { score += w; signals.push({ delta: w, text: t, kind: w > 0 ? 'risk' : w < 0 ? 'safe' : 'info' }); };
  let url;
  try { url = new URL(/^https?:\/\//i.test(raw) ? raw : 'http://' + raw); } catch { return { raw, score: 30, signals: [{ delta: 30, text: '網址格式異常，無法解析', kind: 'risk' }] }; }
  const host = url.hostname.toLowerCase();
  const labels = host.split('.');
  const tld = labels[labels.length - 1];

  const gov = govLookup(host);
  if (gov) add(100, `警政署刑事局已依詐欺犯罪危害防制條例「停止解析」此涉詐網站（${gov.host}${gov.n ? '・' + gov.n : ''}${gov.d ? '・' + rocMonthLabel(gov.d) : ''}）。資料來源：政府資料開放平臺`);
  if (/^\d+(\.\d+){3}$/.test(host)) add(35, '直接使用 IP 位址，正規企業網站不會這樣');
  if (host.includes('xn--')) add(35, '使用 Punycode（國際化網域），可能是用相似字元假冒知名網站');
  if (SHORTENERS.some((s) => host === s || host.endsWith('.' + s))) add(25, `短網址（${host}）會隱藏真正目的地，政府與銀行簡訊不會用短網址`);
  if (RISKY_TLDS.includes(tld)) add(20, `.${tld} 網域註冊便宜、常被大量用於詐騙`);
  if (raw.includes('@')) add(25, '網址中含有 @，瀏覽器會忽略 @ 前面的內容，常用來偽裝');
  if (labels.length >= 5) add(10, '子網域層數過多');
  if (/^http:\/\//i.test(raw)) add(8, '未使用 HTTPS 加密');
  if (url.port && !['80', '443'].includes(url.port)) add(10, `使用非標準連接埠 :${url.port}`);
  if (/(login|signin|verify|update|secure|account|confirm|pay|refund)/i.test(url.pathname + host)) add(8, '網址含有「登入／驗證／付款／退款」等釣魚常見字');
  if ((host.match(/-/g) || []).length >= 3) add(8, '網域中有大量連字號');

  if (host.endsWith('.gov.tw')) add(-40, '政府網域 .gov.tw（僅政府機關可申請）');
  else if (/gov/i.test(host)) add(35, '網域含「gov」但不是 .gov.tw 結尾 → 假冒政府');

  for (const [brand, { kw, official }] of Object.entries(BRANDS)) {
    const isOfficial = official.some((o) => host === o || host.endsWith('.' + o));
    if (isOfficial) { add(-30, `${brand} 官方網域`); break; }
    if (kw.some((k) => host.includes(k))) { add(30, `網域含有「${brand}」字樣，但不是其官方網域（${official.join('、')}）`); break; }
  }
  return { raw, host, gov, score: Math.max(0, Math.min(100, score)), signals };
}

/** 照妖鏡會辨識的話術類別（顯示在頁面上） */
export const RULE_CATS = [...new Set(RULES.map((r) => r.cat))];

const CLAIM_GOV = /監理(站|所|服務)|健保(署|局)|國稅局|稅務|(交通)?罰(單|鍰)|政府|內政部|衛福部|勞保局|普發|補助款/;
const CLAIM_BANK = /銀行|信用卡|網銀|金控|刷卡|帳戶/;
/** 寄件號碼和內容對不對得上 */
export function checkSender(sender, text) {
  const raw = String(sender || '').trim(); const out = [];
  if (!raw) return out;
  const add = (w, t) => out.push({ delta: w, text: t, kind: w > 0 ? 'risk' : 'info' });
  const gov = CLAIM_GOV.test(text); const bank = !gov && CLAIM_BANK.test(text); const link = extractUrls(text).length > 0;
  // 署名成機關或銀行、又要你做事：不是朋友閒聊提到，而是冒名
  const posing = link && (/^\s*[【\[〔]/.test(text) || /繳|更新|驗證|補件|登入|點(擊|選|此)|逾期|停用|凍結|異常/.test(text));
  const code = smsCode(raw); const p = parseNumber(raw);
  if (code) {
    if (code.type === 'gov' && bank) add(20, '111 是政府專用代碼，不會用來發銀行簡訊');
    else if (code.type === 'bank' && gov) add(20, `${raw} 是金融業代碼，不會用來發政府通知`);
    else add(0, `${raw} 是${code.label}${code.type === 'bank' && code.name !== '金融機構' ? `（${code.name}）` : ''}。但寄件號碼可能被偽基地台冒用，有連結仍要從官方 App 確認`);
    return out;
  }
  const from = /@/.test(raw) ? '電子郵件帳號' : p.scope === 'intl' ? '國際號碼' : p.kind === 'mobile' ? '個人手機門號' : null;
  if (from && gov) add(posing ? 65 : 35, `自稱政府機關，卻用${from}傳送。政府專屬簡訊代碼是 111`);
  else if (from && bank) add(posing ? 65 : 35, `自稱銀行，卻用${from}傳送。銀行專屬簡訊代碼是 68 開頭`);
  else if (from && link) add(20, `用${from}傳送網址，是詐騙簡訊常見的方式`);
  else if (from && from !== '個人手機門號') add(15, `寄件者是${from}`);
  else if (gov) add(10, '自稱政府機關，但寄件號碼不是政府專屬的 111');
  else add(0, '寄件號碼看不出明顯問題，請以內容判斷為主');
  return out;
}

export function analyzeText(text, sender = '') {
  const hits = [];
  let score = 0;
  for (const r of RULES) {
    const m = text.match(r.re);
    if (m) { hits.push({ id: r.id, cat: r.cat, w: r.w, match: m[0], i: m.index }); score += r.w; }
  }
  const urls = extractUrls(text).map(analyzeUrl);
  const urlMax = urls.reduce((a, u) => Math.max(a, u.score), 0);
  if (urls.length) score += Math.round(urlMax * 0.6) + 5;
  const phones = (text.match(/(\+?\d[\d\s-]{6,}\d)/g) || []).map((s) => s.trim()).filter((s) => s.replace(/\D/g, '').length >= 7);
  const from = checkSender(sender, text);
  score += from.reduce((a, x) => a + x.delta, 0);
  if (urls.some((u) => u.gov)) score = Math.max(score, 95);
  const ids = new Set(hits.map((h) => h.cat));
  if (ids.size >= 3) score += 15;
  score = Math.min(100, score);
  let label = '沒有發現明顯詐騙特徵';
  let level = 'safe';
  if (score >= 70) { label = '極可能是詐騙'; level = 'danger'; }
  else if (score >= 45) { label = '高度可疑'; level = 'warn'; }
  else if (score >= 20) { label = '有可疑特徵'; level = 'caution'; }
  return { score, level, label, hits, urls, sender: from, phones: [...new Set(phones)] };
}

// ---------- LINE ID ----------
// 警政署的涉詐 LINE ID 資料集已於 2024 年下架（改由 LINE 直接處置），沒有官方清單可比對，
// 這裡只用「帳號長相」的規則提示風險，並引導使用者到 165 打詐儀錶板查詢。
const LINE_RULES = [
  { w: 30, re: /invest|stock|fund|trade|profit|usdt|btc|crypto|forex|money|rich|wealth|股|財|金融|投資|飆|獲利|老師|助理|分析師/i, t: '帳號名稱帶有投資、理財字樣：「加 LINE 投資」幾乎都是詐騙' },
  { w: 25, re: /shopee|momo|pchome|ruten|711|7-11|family|post|cathay|ctbc|esun|taishin|fubon|bank|銀行|蝦皮|郵局|客服/i, t: '帳號名稱帶有品牌或銀行字樣：正牌客服不會用 LINE 個人帳號要你轉帳或解除設定' },
  { w: 20, re: /service|support|help|cs\d|kefu|refund|vip|官方|專員|退款/i, t: '自稱客服、專員或退款：常見於解除分期、假退款詐騙' },
  { w: 15, re: /love|baby|honey|寶貝|交友|約會/i, t: '帳號名稱像交友帳號：留意「先聊感情再談投資或匯款」' },
  { w: 8, re: /\d{4,}$/, t: '名稱結尾一長串數字，常見於大量申請的拋棄式帳號' },
  { w: 8, re: /(.)\1{3,}|888|666|168/, t: '吉祥數字或重複字元，常見於投資群組帳號' },
];

export function normalizeLineId(raw) {
  let s = String(raw || '').trim();
  const url = s.match(/line\.me\/(?:R\/)?ti\/p\/([^\s/?#]+)/i);
  if (url) s = decodeURIComponent(url[1]);
  s = s.replace(/^line\s*(id)?\s*[:：]?\s*/i, '').replace(/^~/, '').trim().toLowerCase();
  return s;
}

export function analyzeLine(raw) {
  const id = normalizeLineId(raw);
  const signals = [];
  let score = 10;
  const add = (w, t, kind) => { score += w; signals.push({ delta: w, text: t, kind: kind || (w > 0 ? 'risk' : w < 0 ? 'safe' : 'info') }); };
  if (!id) return { id, score: 0, level: 'neutral', label: '請輸入 LINE ID', signals };
  if (id.startsWith('@')) add(0, '「@」開頭是 LINE 官方帳號格式。任何人都能申請：有藍色或綠色盾牌的才經過 LINE 審核，灰色盾牌是一般帳號', 'info');
  else add(5, '一般個人帳號。銀行、電商、政府機關的客服不會用個人帳號聯絡你');
  for (const r of LINE_RULES) if (r.re.test(id)) add(r.w, r.t);
  add(0, '警政署已不再公開涉詐 LINE ID 清單，建議再到 165 打詐儀錶板用 ID 搜尋案例', 'info');
  score = Math.max(0, Math.min(100, score));
  let level = 'neutral'; let label = '資訊不足';
  if (score >= 60) { level = 'danger'; label = '極可能是詐騙帳號'; }
  else if (score >= 40) { level = 'warn'; label = '高度可疑'; }
  else if (score >= 25) { level = 'caution'; label = '需留意'; }
  return { id, score, level, label, signals };
}
