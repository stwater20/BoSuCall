#!/usr/bin/env node
// 抓取政府開放資料 → data/gov-*.json（在 GitHub Actions 建置時執行，網站本身仍是純靜態）
//
// 來源（政府資料開放授權條款－第 1 版，可商用，須標示出處）：
//  - 176455 165反詐騙諮詢專線_遭停止解析涉詐網站（每月更新）→ 網址檢查比對
//    10 萬筆以上，輸出成 data/gov/meta.json（統計）＋ data/gov/d/00..ff.json（依主機雜湊分片，網站查詢時才載入）
//  - 38262  165反詐騙諮詢專線－詐騙闢謠專區（不定期）      → 首頁「最新闢謠」
//
// 用法：node scripts/fetch-gov.mjs              （連網抓取）
//       node scripts/fetch-gov.mjs --from dir/  （離線：dir/176455.csv、dir/38262.csv）
// 任何一個來源失敗都不會讓建置失敗，會保留上一版資料。
import fs from 'node:fs';
import path from 'node:path';
import { govShard, GOV_SHARDS, rocMonth } from '../assets/js/scan.js';

const ROOT = new URL('..', import.meta.url).pathname;
const UA = { 'User-Agent': 'BoSuCall-opendata-fetcher (+https://github.com/stwater20/BoSuCall)' };

export const SOURCES = {
  domains: { id: '176455', name: '165反詐騙諮詢專線_遭停止解析涉詐網站', out: 'data/gov/meta.json' },
  rumors: { id: '38262', name: '165反詐騙諮詢專線－詐騙闢謠專區', out: 'data/gov-rumors.json' },
};

/** 簡易 CSV 解析（支援引號、逗號、換行、BOM） */
export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f); f = ''; if (row.some((x) => x.trim())) rows.push(row); row = [];
    } else f += c;
  }
  row.push(f); if (row.some((x) => x.trim())) rows.push(row);
  const [head = [], ...body] = rows;
  const h = head.map((x) => x.trim());
  return body.map((r) => Object.fromEntries(h.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/** 從網址或文字取出正規化的主機名稱 */
export function hostOf(s) {
  s = String(s || '').trim().replace(/^\*\./, '').replace(/\[\.\]/g, '.');
  if (!s || !/[a-z0-9]\.[a-z\u00a1-\uffff]{2,}/i.test(s)) return null;
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(s) ? s : 'http://' + s);
    return u.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '') || null;
  } catch { return null; }
}

/** 欄位名稱不固定，用名稱關鍵字＋內容樣式自動找出網域欄與日期欄 */
export function buildDomains(rows) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  const domainKey = keys.find((k) => /網域|網址|域名|domain|url|網站/i.test(k) && rows.slice(0, 20).some((r) => hostOf(r[k])))
    || keys.find((k) => rows.slice(0, 20).filter((r) => hostOf(r[k])).length >= Math.min(5, rows.length));
  const dateKey = keys.find((k) => /年月|日期|時間|date/i.test(k));
  const nameKey = keys.find((k) => k !== domainKey && /性質|名稱|name|標題/i.test(k));
  if (!domainKey) throw new Error('找不到網域欄位，欄位為：' + keys.join(','));
  const seen = new Map();
  for (const r of rows) {
    const h = hostOf(r[domainKey]);
    if (!h || seen.has(h)) continue;
    seen.set(h, { d: r[dateKey] || '', n: nameKey ? r[nameKey] : '' });
  }
  return [...seen.entries()].map(([host, v]) => [host, v.d, v.n].filter((x, i) => i === 0 || x));
}

export function buildRumors(rows) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  const t = keys.find((k) => /標題|title|主旨/i.test(k)) || keys[0];
  const c = keys.find((k) => /內容|content|說明|本文/i.test(k));
  const d = keys.find((k) => /日期|時間|date|發布/i.test(k));
  return rows
    .map((r) => ({ title: r[t], body: c ? r[c].replace(/\s+/g, ' ').slice(0, 280) : '', date: d ? r[d] : '' }))
    .filter((x) => x.title)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 30);
}

/** 首頁與「詐騙情報」用的統計：每月數量、網站性質、頂級網域、最新一批 */
export function buildGovStats(items) {
  const months = {}; const cats = {}; const tlds = {};
  for (const [h, d, n] of items) {
    const m = rocMonth(d);
    if (/^\d{4}-\d{2}$/.test(m)) months[m] = (months[m] || 0) + 1;
    const c = n || '未分類'; cats[c] = (cats[c] || 0) + 1;
    const t = h.split('.').pop(); tlds[t] = (tlds[t] || 0) + 1;
  }
  const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
  const monthList = Object.entries(months).sort((a, b) => a[0].localeCompare(b[0]));
  const latest = monthList.at(-1)?.[0];
  const recent = latest ? items.filter(([, d]) => rocMonth(d) === latest).slice(0, 12).map(([h, , n]) => [h, n || '']) : [];
  return { months: monthList, categories: top(cats, 10), tlds: top(tlds, 10), latestMonth: latest || null, recent };
}

/** 依主機雜湊分片 */
export function shardDomains(items) {
  const shards = Array.from({ length: GOV_SHARDS }, () => []);
  for (const it of items) shards[parseInt(govShard(it[0]), 16)].push(it);
  return shards;
}

function writeDomains(items, meta) {
  const dir = path.join(ROOT, 'data/gov/d');
  fs.mkdirSync(dir, { recursive: true });
  shardDomains(items).forEach((sh, i) => fs.writeFileSync(path.join(dir, i.toString(16).padStart(2, '0') + '.json'), JSON.stringify(sh) + '\n'));
  fs.writeFileSync(path.join(ROOT, 'data/gov/meta.json'), JSON.stringify({ _meta: { ...meta, shards: GOV_SHARDS }, stats: buildGovStats(items) }) + '\n');
}

async function getText(url) {
  const res = await fetch(url, { headers: UA, redirect: 'follow' });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  // 政府 CSV 偶爾是 Big5
  const utf8 = buf.toString('utf8');
  if (!utf8.includes('\uFFFD')) return utf8;
  return new TextDecoder('big5').decode(buf);
}

/** 透過 data.gov.tw API 找到資料集的 CSV 下載網址 */
async function resolveCsv(id) {
  const meta = JSON.parse(await getText(`https://data.gov.tw/api/v2/rest/dataset/${id}`));
  const dist = meta?.result?.distribution || [];
  const csv = dist.find((d) => /csv/i.test(d.resourceFormat || d.format || '')) || dist[0];
  const url = csv?.resourceDownloadUrl || csv?.downloadURL || csv?.accessURL;
  if (!url) throw new Error('資料集沒有可下載的資源');
  return url;
}

async function main() {
  const i = process.argv.indexOf('--from');
  const local = i > 0 ? process.argv[i + 1] : null;
  const builders = { domains: buildDomains, rumors: buildRumors };
  let failed = 0;
  for (const [k, src] of Object.entries(SOURCES)) {
    try {
      const url = local ? null : await resolveCsv(src.id);
      const text = local ? fs.readFileSync(path.join(local, src.id + '.csv'), 'utf8') : await getText(url);
      const items = builders[k](parseCSV(text));
      if (!items.length) throw new Error('解析結果為空');
      const meta = { source: src.name, dataset: `https://data.gov.tw/dataset/${src.id}`, license: '政府資料開放授權條款－第1版', fetched: new Date().toISOString(), count: items.length };
      if (k === 'domains') writeDomains(items, meta);
      else fs.writeFileSync(path.join(ROOT, src.out), JSON.stringify({ _meta: meta, items }) + '\n');
      console.log(`✔ ${src.name}: ${items.length} 筆 → ${src.out}`);
    } catch (e) {
      failed++;
      console.warn(`⚠ ${src.name} 失敗，保留舊資料：${e.message}`);
    }
  }
  if (failed === Object.keys(SOURCES).length && process.env.STRICT) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
