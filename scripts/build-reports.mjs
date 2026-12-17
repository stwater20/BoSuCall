#!/usr/bin/env node
// 把標記 verified 的 GitHub Issues 彙整成 data/reports.json
// 用法：GITHUB_TOKEN=... GITHUB_REPOSITORY=owner/repo node scripts/build-reports.mjs
//       node scripts/build-reports.mjs --from issues.json   （離線測試）
import fs from 'node:fs';
import { reportKey } from '../assets/js/detect.js';
import { CATEGORIES } from '../assets/js/engine.js';

export function parseIssueBody(body = '') {
  const sec = {};
  let cur = null;
  for (const line of body.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const h = line.match(/^###\s+(.+?)\s*$/);
    if (h) { cur = h[1]; sec[cur] = []; continue; }
    if (cur) sec[cur].push(line);
  }
  const get = (k) => (sec[k] || []).join('\n').trim().replace(/^_No response_$/, '');
  return { number: get('號碼'), category: get('類型'), note: get('說明').replace(/^（無）$/, '') };
}

export function build(issues) {
  const out = {};
  let count = 0;
  for (const is of issues) {
    if (is.pull_request) continue;
    const r = parseIssueBody(is.body);
    if (!r.number || !CATEGORIES[r.category]) continue;
    const key = reportKey(r.number); // 電話 → E.164；網址 → url:主機；LINE → line:id
    if (!key || key === '+' || /^(url|line):$/.test(key)) continue;
    (out[key] ||= { reports: [] }).reports.push({
      category: r.category,
      note: r.note.slice(0, 300),
      date: is.created_at,
      source: is.html_url,
    });
    count++;
  }
  return { _meta: { description: '社群回報彙整。由 GitHub Issues（標籤 verified）經 scripts/build-reports.mjs 自動產生，請勿手動編輯。', generated: new Date().toISOString(), count }, ...out };
}

async function fetchIssues() {
  const repo = process.env.GITHUB_REPOSITORY;
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'bosucall-build' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const all = [];
  for (let page = 1; page < 100; page++) {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues?labels=verified&state=all&per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = process.argv.indexOf('--from');
  const issues = i > 0 ? JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8')) : await fetchIssues();
  const data = build(issues);
  fs.writeFileSync(new URL('../data/reports.json', import.meta.url), JSON.stringify(data, null, 2) + '\n');
  console.log(`reports.json: ${data._meta.count} 筆回報，${Object.keys(data).length - 1} 個號碼／網址／LINE ID`);
}
