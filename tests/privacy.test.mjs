// 查詢內容不能出現在網址列：直接執行 index.html 的第一段程式來驗證
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const code = html.match(/<script>(\(function\(l,h,r\)[\s\S]*?)<\/script>/)[1];
function open(url, shell = false) {
  const u = new URL(url, 'https://x.test'); const out = { url: u.pathname + u.search + u.hash, state: null };
  const history = { replaceState(s, _t, to) { out.state = s; out.url = to; } };
  new Function('location', 'history', 'document', code)(u, history, { documentElement: { hasAttribute: (a) => shell && a === 'data-shell' } });
  return out;
}

test('這段程式是頁面上第一段執行的程式', () => {
  assert.ok(html.indexOf('<script') === html.indexOf('<script>(function(l,h,r)'));
});

test('查詢內容收進 history.state，網址列只留路徑', () => {
  for (const [from, q, to, shell] of [
    ['/n/#0912345678', '0912345678', '/n/'],
    ['/n/#%2B85512345678', '+85512345678', '/n/'],
    ['/n#0912345678', '0912345678', '/n/'],
    ['/u/#https%3A%2F%2Ffake.top%2Fa%3Fb%3D1%23c', 'https://fake.top/a?b=1#c', '/u/'],
    ['/line/#%40invest888', '@invest888', '/line/'],
    ['/report/#url%3Afake.top', 'url:fake.top', '/report/'],
    ['/?n=0912345678', '0912345678', '/n/'],
    ['/?u=fake.top%2Fx', 'fake.top/x', '/u/'],
    ['/n/%2B85512345678', '+85512345678', '/n/', true],
    ['/line/%40abc/', '@abc', '/line/', true],
    ['/#/n/0912345678', '0912345678', '/n/'],
  ]) assert.deepEqual(open(from, shell), { url: to, state: { q } }, from);
  assert.deepEqual(open('/?text=' + encodeURIComponent('您的包裹 fake.top')), { url: '/', state: { s: '您的包裹 fake.top' } });
  assert.deepEqual(open('/#q=' + encodeURIComponent('您好')), { url: '/', state: { s: '您好' } });
});

test('公開頁面、頁內錨點與 Google 廣告的錨點不受影響', () => {
  for (const u of ['/n/165/', '/about/#method', '/n/#google_vignette', '/guide/otp/', '/?source=pwa']) assert.deepEqual(open(u), { url: u, state: null }, u);
});

test('程式裡沒有把查詢內容寫進路徑的連結', () => {
  const dir = new URL('../assets/js/', import.meta.url);
  for (const f of fs.readdirSync(dir, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const s = fs.readFileSync(new URL(f, dir), 'utf8');
    assert.doesNotMatch(s, /\/(n|u|line|report)\/(\$\{enc|' ?\+ ?enc)/, f);
  }
});
