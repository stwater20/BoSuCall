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

  // 國碼頁、號碼頁、號碼總覽
  const cc = page('cc/855/index.html');
  assert.match(cc, /<title>\+855 是哪裡的電話？柬埔寨/);
  assert.match(cc, /<link rel="canonical" href="https:\/\/bosucall\.sectools\.tw\/cc\/855\/">/);
  assert.match(cc, /"@type":"FAQPage"/);
  assert.match(page('cc/422/index.html'), /不存在的國碼/);
  assert.match(page('cc/index.html'), /href="\/cc\/95\/"/);
  const n165 = page('n/165/index.html');
  assert.match(n165, /<title>165 是什麼電話？反詐騙諮詢專線/);
  assert.match(n165, /會打電話給你嗎/);
  assert.doesNotMatch(n165, /name="robots"/, '官方號碼頁要能被收錄');
  assert.match(page('numbers/index.html'), /href="\/n\/165\/"/);
  assert.match(sitemap, /\/cc\/855\/<\/loc>/);
  assert.match(sitemap, /\/n\/165\/<\/loc>/);
  assert.doesNotMatch(sitemap, /\/n\/09/, '沒有回報的手機號碼不能產生頁面');
  fs.rmSync(out, { recursive: true, force: true });
});

test('號碼頁代稱：台灣號碼用國內格式、國際號碼用 00 開頭', async () => {
  const { numberSlug, parseNumber } = await import('../assets/js/numbering.js');
  assert.equal(numberSlug('+886912345678'), '0912345678');
  assert.equal(numberSlug('+85512345678'), '0085512345678');
  assert.equal(numberSlug('165'), '165');
  // 代稱必須能被解析回同一個號碼
  assert.equal(parseNumber(numberSlug('+85512345678')).e164, '+85512345678');
  assert.equal(parseNumber(numberSlug('+886912345678')).e164, '+886912345678');
});
