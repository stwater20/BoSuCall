// 清單沒載到，不能當成「不在清單中」
import { test } from 'node:test';
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { ensureGov, getJSON, govCount } = await import('../assets/js/data.js');

test('分片載入失敗時回報未比對，恢復後會重新載入', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error('offline'); };
  assert.equal(await ensureGov(['fake.example']), false);
  assert.ok(calls >= 2, '會再試一次');
  globalThis.fetch = async () => new Response('[]');
  assert.equal(await ensureGov(['fake.example']), true);
});

test('短暫失敗會自動重試；伺服器錯誤不當成資料', async () => {
  let n = 0;
  globalThis.fetch = async () => (n++ ? new Response('{"ok":1}') : new Response('', { status: 503 }));
  assert.deepEqual(await getJSON('/x', 1), { ok: 1 });
  globalThis.fetch = async () => new Response('', { status: 404 });
  assert.equal(await getJSON('/x', 1), null);
});

test('筆數沒載到時不顯示 0', () => { assert.equal(govCount(), '10 萬多'); });
