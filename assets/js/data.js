// 資料載入：小檔案（已驗證號碼、社群回報、政府統計、闢謠）啟動時載入；
// 10 萬筆涉詐網域依主機雜湊分片，只在檢查網址時抓需要的那幾片。
import { setGovDomains, mergeGovDomains, govCandidates, govShard } from './scan.js';
import { store } from './store.js';

export const db = {
  known: {}, reports: {}, govMeta: null, rumors: null, ready: false,
  get local() { return store.get('reports', []); },
};

const getJSON = (u, opt = {}) => fetch(u, { cache: 'no-cache', ...opt }).then((r) => (r.ok ? r.json() : null)).catch(() => null);

export async function loadData() {
  const [known, reports, govMeta, rumors] = await Promise.all([
    getJSON('data/known.json'), getJSON('data/reports.json'), getJSON('data/gov/meta.json'), getJSON('data/gov-rumors.json'),
  ]);
  db.known = known || {}; db.reports = reports || {}; db.govMeta = govMeta; db.rumors = rumors; db.ready = true;
  setGovDomains({ items: [] });
  return db;
}

const loaded = new Set();
const inflight = new Map();
/** 確保這些主機（含所有上層網域）所在的分片都已載入 */
export async function ensureGov(hosts) {
  const shards = new Set();
  for (const h of hosts) for (const c of govCandidates(h)) shards.add(govShard(c));
  await Promise.all([...shards].filter((s) => !loaded.has(s)).map((s) => {
    if (!inflight.has(s)) {
      inflight.set(s, fetch(`data/gov/d/${s}.json`).then((r) => (r.ok ? r.json() : [])).catch(() => []).then((items) => {
        mergeGovDomains(items); loaded.add(s); inflight.delete(s);
      }));
    }
    return inflight.get(s);
  }));
}

/** 社群回報（雲端彙整＋本機），key 為 E.164 / url:host / line:id */
export function reportsFor(key) {
  const cloud = db.reports?.[key]?.reports || [];
  const local = db.local.filter((r) => r.key === key).map((r) => ({ ...r, local: true }));
  return [...cloud, ...local];
}
