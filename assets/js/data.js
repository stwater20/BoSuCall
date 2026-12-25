// 資料載入：小檔案（已驗證號碼、社群回報、政府統計、闢謠）啟動時載入；
// 10 萬筆涉詐網域依主機雜湊分片，只在檢查網址時抓需要的那幾片。
import { setGovDomains, mergeGovDomains, govCandidates, govShard } from './scan.js';
import { store } from './store.js';

export const db = {
  known: {}, reports: {}, govMeta: null, rumors: null, ready: false,
  get local() { return store.get('reports', []); },
};

/** 手機網路偶爾會斷一下：失敗時再試一次，仍失敗回傳 null（和「查過了、沒有」不同） */
const once = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} ${r.status}`); return r.json(); });
export const getJSON = (u, wait = 400) => once(u).catch(() => new Promise((r) => { setTimeout(r, wait); }).then(() => once(u))).catch(() => null);

/** 涉詐網站筆數；資料沒載到時不顯示 0，以免誤會清單是空的 */
export const govCount = (fallback = '10 萬多') => { const n = db.govMeta?._meta?.count; return n ? n.toLocaleString('en-US') : fallback; };

export async function loadData() {
  const [known, reports, govMeta, rumors] = await Promise.all([
    getJSON('/data/known.json'), getJSON('/data/reports.json'), getJSON('/data/gov/meta.json'), getJSON('/data/gov-rumors.json'),
  ]);
  db.known = known || {}; db.reports = reports || {}; db.govMeta = govMeta; db.rumors = rumors; db.ready = true;
  setGovDomains({ items: [] });
  return db;
}

const loaded = new Set();
const inflight = new Map();
/** 確保這些主機（含所有上層網域）所在的分片都已載入。
 *  回傳 false 代表有分片沒載到：這次沒有完整比對，畫面不能說「不在清單中」。 */
export async function ensureGov(hosts) {
  const shards = new Set();
  for (const h of hosts) for (const c of govCandidates(h)) shards.add(govShard(c));
  await Promise.all([...shards].filter((s) => !loaded.has(s)).map((s) => {
    if (!inflight.has(s)) {
      inflight.set(s, getJSON(`/data/gov/d/${s}.json`).then((items) => {
        if (items) { mergeGovDomains(items); loaded.add(s); }
        inflight.delete(s);
      }));
    }
    return inflight.get(s);
  }));
  return [...shards].every((s) => loaded.has(s));
}

/** 社群回報（雲端彙整＋本機），key 為 E.164 / url:host / line:id */
export function reportsFor(key) {
  const cloud = db.reports?.[key]?.reports || [];
  const local = db.local.filter((r) => r.key === key).map((r) => ({ ...r, local: true }));
  return [...cloud, ...local];
}
