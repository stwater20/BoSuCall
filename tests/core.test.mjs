import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseNumber, toKey } from '../assets/js/numbering.js';
import { analyze } from '../assets/js/engine.js';
import { analyzeText, analyzeUrl } from '../assets/js/scan.js';
import { parseIssueBody, build } from '../scripts/build-reports.mjs';

const db = { known: { '165': { name: '反詐騙諮詢專線', verified: true } }, reports: {}, local: [] };

test('台灣手機各種寫法都正規化成同一個 key', () => {
  for (const n of ['0912-345-678', '0912 345 678', '+886 912 345 678', '+8860912345678', '886912345678'.replace(/^/, '+'), '００９１２３４５６７８'.slice(1)]) {
    assert.equal(toKey(n), '+886912345678', n);
  }
});

test('號段辨識', () => {
  assert.equal(parseNumber('02-2345-6789').kind, 'landline');
  assert.equal(parseNumber('0800-123-456').kind, 'tollfree');
  assert.equal(parseNumber('070-1234-5678').kind, 'voip');
  assert.equal(parseNumber('0204-123-456').kind, 'premium');
  assert.equal(parseNumber('002-855-12345678').cc, '855');
  assert.equal(parseNumber('+422 1234567').kind, 'unassigned');
  assert.equal(parseNumber('02-234-567').valid, false);
});

test('風險排序合理', () => {
  const s = (n) => analyze(n, db).score;
  assert.ok(s('165') < 10);
  assert.ok(s('+422 1234567') >= 80);
  assert.ok(s('+855 12 345 678') > s('+81 3 1234 5678'));
  assert.ok(s('0204123456') > s('0912345678'));
});

test('社群回報會影響分數', () => {
  const key = '+886912345678';
  const base = analyze(key, db).score;
  const withReports = analyze(key, { ...db, reports: { [key]: { reports: [{ category: 'scam_police' }, { category: 'scam_police' }] } } }).score;
  assert.ok(withReports >= base + 30);
});

test('詐騙簡訊與正常訊息', () => {
  assert.equal(analyzeText('您的帳戶涉及洗錢案，地檢署將凍結資產，請配合監管帳戶，偵查不公開不要告訴家人').level, 'danger');
  assert.equal(analyzeText('晚上一起吃飯嗎？七點在捷運站').level, 'safe');
});

test('網址分析', () => {
  assert.ok(analyzeUrl('https://www.gov.tw').score === 0);
  assert.ok(analyzeUrl('http://gov-tw-etax.top/login').score >= 60);
  assert.ok(analyzeUrl('https://reurl.cc/abc').score >= 25);
});

test('Issue 表單解析與彙整', () => {
  const body = '### 號碼\n\n0912-345-678\n\n### 類型\n\nscam_shopping\n\n### 說明\n\n假蝦皮客服';
  assert.deepEqual(parseIssueBody(body), { number: '0912-345-678', category: 'scam_shopping', note: '假蝦皮客服' });
  const out = build([{ body, created_at: '2026-12-01T00:00:00Z', html_url: 'x' }, { body: '### 號碼\n\nabc\n\n### 類型\n\nnope' }]);
  assert.equal(out._meta.count, 1);
  assert.equal(out['+886912345678'].reports[0].category, 'scam_shopping');
});

import { parseCSV, hostOf, buildDomains, buildRumors } from '../scripts/fetch-gov.mjs';
import { setGovDomains } from '../assets/js/scan.js';

test('政府 CSV 解析：自動找網域欄位、去重、正規化', () => {
  const csv = '\uFEFF序號,網站名稱,網址,停止解析日期\n1,假投資A,https://www.fake-invest.top/login,2026/11/02\n2,"假客服,B",shopee-help[.]cc,2026/11/03\n3,重複,http://fake-invest.top,2026/11/04\n';
  const rows = parseCSV(csv);
  assert.equal(rows[1]['網站名稱'], '假客服,B');
  assert.equal(hostOf('https://WWW.Example.COM/x'), 'example.com');
  const items = buildDomains(rows);
  assert.deepEqual(items.map((x) => x[0]), ['fake-invest.top', 'shopee-help.cc']);
  assert.equal(buildRumors(parseCSV('標題,內容,發布日期\n舊,a,2025-01-01\n新,b,2026-01-01'))[0].title, '新');
});

test('網址比對警政署停止解析清單（含子網域）', () => {
  setGovDomains({ items: [['fake-invest.top', '2026/11/02']] });
  const r = analyzeUrl('https://m.fake-invest.top/app');
  assert.equal(r.gov.host, 'fake-invest.top');
  assert.equal(r.score, 100);
  assert.equal(analyzeText('快來 https://m.fake-invest.top 看看').level, 'danger');
  setGovDomains({ items: [] });
});

test('實際的 176455 欄位格式', () => {
  const rows = parseCSV('民國年月,網域,網站性質,法律依據,聲請單位\n11511,abc-invest.vip,假投資,詐欺犯罪危害防制條例第42條,刑事警察局\n');
  assert.deepEqual(buildDomains(rows), [['abc-invest.vip', '11511', '假投資']]);
  assert.equal(buildRumors(parseCSV('編號,標題,發佈時間,發佈內容\n1,闢謠A,2026/12/01,內容A'))[0].body, '內容A');
});

import { govShard, govCandidates, mergeGovDomains, govLookup, analyzeLine, rocMonth, defang } from '../assets/js/scan.js';
import { detect, reportKey } from '../assets/js/detect.js';
import { buildGovStats, shardDomains } from '../scripts/fetch-gov.mjs';

test('分片：雜湊穩定、所有後綴都能找到', () => {
  assert.equal(govShard('fake-invest.top'), govShard('FAKE-INVEST.TOP'));
  assert.match(govShard('a.b'), /^[0-9a-f]{2}$/);
  assert.deepEqual(govCandidates('www.m.fake.top'), ['m.fake.top', 'fake.top']);
  const shards = shardDomains([['fake.top', '11511', '假投資'], ['x.cc', '11510', '']]);
  assert.equal(shards.length, 256);
  assert.deepEqual(shards[parseInt(govShard('fake.top'), 16)][0][0], 'fake.top');
  setGovDomains({ items: [] });
  mergeGovDomains([['fake.top', '11511', '假投資']]);
  assert.equal(govLookup('m.fake.top').n, '假投資');
  setGovDomains({ items: [] });
});

test('政府資料統計', () => {
  const s = buildGovStats([['a.shop', '11511', '電子商務'], ['b.top', '11511', '金融保險'], ['c.shop', '11412', '電子商務']]);
  assert.deepEqual(s.months, [['2025-12', 1], ['2026-11', 2]]);
  assert.deepEqual(s.categories[0], ['電子商務', 2]);
  assert.deepEqual(s.tlds[0], ['shop', 2]);
  assert.equal(s.latestMonth, '2026-11');
  assert.equal(rocMonth('11501'), '2026-01');
  assert.equal(defang('https://a.b'), 'hxxps://a[.]b');
});

test('自動判斷輸入類型', () => {
  const t = (s) => detect(s).type;
  assert.equal(t('0912-345-678'), 'phone');
  assert.equal(t('+855 12 345 678'), 'phone');
  assert.equal(t('(02) 2345-6789'), 'phone');
  assert.equal(t('165'), 'phone');
  assert.equal(t('https://shopee-tw.top/refund'), 'url');
  assert.equal(t('reurl.cc/abc'), 'url');
  assert.equal(t('@shopee886'), 'line');
  assert.equal(t('LINE ID: invest888'), 'line');
  assert.equal(t('https://line.me/ti/p/~abc123'), 'line');
  assert.equal(t('【蝦皮】您的訂單設定錯誤 請點 https://x.top'), 'message');
  assert.equal(t('  '), 'empty');
  assert.equal(detect('LINE ID: Invest888').value, 'invest888');
});

test('回報 key：電話、網址、LINE', () => {
  assert.equal(reportKey('0912 345 678'), '+886912345678');
  assert.equal(reportKey('https://www.Fake.top/x'), 'url:fake.top');
  assert.equal(reportKey('line:@Shopee886'), 'line:@shopee886');
  assert.equal(reportKey('晚上一起吃飯'), null);
});

test('LINE ID 風險規則', () => {
  assert.ok(analyzeLine('invest888').score >= 40);
  assert.ok(analyzeLine('shopee_service01').score >= 40);
  assert.ok(analyzeLine('amy.chen').score < 25);
});

test('新增話術：遠端 App、假票券', () => {
  assert.ok(analyzeText('請下載 AnyDesk 讓專員協助').hits.some((h) => h.id === 'remote'));
  assert.ok(analyzeText('五月天演唱會門票原價轉讓私訊').hits.some((h) => h.id === 'ticket'));
  assert.equal(typeof analyzeText('請到ATM操作').hits[0].i, 'number');
});

test('官方簡訊代碼不會被當成假號碼', async () => {
  const { analyze } = await import('../assets/js/engine.js');
  for (const n of ['111', '68006', '680041', '68824']) {
    const a = analyze(n, {});
    assert.equal(a.parsed.kind, 'smscode', n); assert.ok(a.score < 30, `${n} ${a.score}`);
  }
  assert.notEqual(analyze('6812345', {}).parsed.kind, 'smscode'); // 沒有區碼的市話
});

test('寄件號碼與內容對不上會加分，對得上不減分', async () => {
  const { analyzeText } = await import('../assets/js/scan.js');
  const t = '【監理站】您有一筆交通罰單未繳，請至 https://example.com 繳納';
  const base = analyzeText(t).score;
  assert.ok(analyzeText(t, '0912345678').score >= base + 35);
  assert.ok(analyzeText(t, '+639171234567').score >= base + 35);
  assert.ok(analyzeText(t, '68006').score > base);
  assert.equal(analyzeText(t, '111').score, base);
  assert.equal(analyzeText(t, '0912345678').level, 'danger'); // 冒名機關＋手機門號＋網址
  assert.notEqual(analyzeText('我在銀行，地圖給你 https://maps.google.com', '0912345678').level, 'danger'); // 朋友閒聊提到銀行
  assert.equal(analyzeText('媽，我晚點到家', '0912345678').score, analyzeText('媽，我晚點到家').score);
});

test('他說了什麼：要錢要密碼就是詐騙，只有自稱身分不下定論', async () => {
  const { judgeCall, CALL_ITEMS } = await import('../assets/js/callcheck.js');
  const { GUIDE } = await import('../assets/js/content.js');
  assert.equal(judgeCall([]), null);
  assert.equal(judgeCall(['bank']).level, 'caution');
  assert.equal(judgeCall(['bank', 'line']).level, 'warn');
  assert.equal(judgeCall(['bank', 'otp']).level, 'danger');
  for (const x of CALL_ITEMS) assert.ok(GUIDE.some((g) => g.id === x.guide), x.id);
  assert.equal(new Set(CALL_ITEMS.map((x) => x.id)).size, CALL_ITEMS.length);
});
