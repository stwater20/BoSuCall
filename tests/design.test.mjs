// 設計規則：風險文字要看得清楚、格狀版面要對齊
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../assets/css/style.css', import.meta.url), 'utf8');
const root = css.match(/:root \{([\s\S]*?)\n\}/)[1];
const v = (n) => { const h = root.match(new RegExp(`--${n}: #([0-9a-f]{6})`))[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = (c) => c.map((x) => x / 255).map((x) => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)).reduce((a, x, i) => a + x * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };

test('淺色模式：風險文字在淡色標籤上的對比至少 4.5', () => {
  for (const lv of ['danger', 'warn', 'caution', 'neutral', 'safe']) for (const bg of ['surface', 'surface-2', 'bg']) {
    const tint = v(lv).map((x, i) => x * .13 + v(bg)[i] * .87);
    assert.ok(ratio(v(lv + '-t'), tint) >= 4.5, `${lv} on ${bg}: ${ratio(v(lv + '-t'), tint).toFixed(2)}`);
  }
});

test('文字不直接使用圖形用的風險色', () => {
  const body = css.slice(css.indexOf('/* ---------- Base')).replace(/^\.wm \{.*$/m, ''); // .wm 是裝飾浮水印
  assert.doesNotMatch(body, /(?<![-\w])color: ?var\(--(lv|danger|warn|caution|safe)[,)]/);
});

test('格狀版面裡的卡片沒有額外外距', () => {
  assert.match(css, /:is\(\.grid, \.bento, \.split, \.kpi-row\) > \.card \+ \.card \{ margin-top: 0; \}/);
});
