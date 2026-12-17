import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = new URL('..', import.meta.url).pathname;

test('prerender：每個內容頁都有獨立標題、canonical 與實際內容', () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bsc-site-'));
  execFileSync(process.execPath, [path.join(root, 'scripts/prerender.mjs'), out], { stdio: 'pipe' });
  const page = (p) => fs.readFileSync(path.join(out, p), 'utf8');

  const g = page('guide/installment/index.html');
  assert.match(g, /<title>解除分期付款[^<]*<\/title>/);
  assert.match(g, /<link rel="canonical" href="https:\/\/bosucall\.sectools\.tw\/guide\/installment\/">/);
  assert.match(g, /<h1[^>]*>解除分期付款/);
  assert.match(g, /"@type":"Article"/);
  assert.doesNotMatch(g, /FAQPage/, 'FAQ 結構化資料只能在首頁');
  assert.doesNotMatch(g, /class="skel"/, '內容頁不應該只有載入骨架');
  assert.doesNotMatch(g, /href="\/(guide|intel|help)"/, '內容頁連結要有結尾斜線');

  assert.match(page('help/otp/index.html'), /"@type":"HowTo"/);
  assert.match(page('index.html'), /FAQPage/);
  assert.match(page('404.html'), /<meta name="robots" content="noindex">/);

  const sitemap = page('sitemap.xml');
  assert.ok((sitemap.match(/<loc>/g) || []).length >= 25);
  assert.match(sitemap, /\/guide\/deepfake\/<\/loc>/);
  fs.rmSync(out, { recursive: true, force: true });
});
