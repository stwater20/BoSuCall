import { icon, esc, enc, fmt, crumbs, badge, empty, $, $$ } from '../ui.js';
import { db } from '../data.js';
import { defang } from '../scan.js';
import { COUNTRY_CODES } from '../numbering.js';

const kfmt = (n) => (n >= 10000 ? (n / 10000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + ' 萬' : n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n));

/** 單一數列長條圖：單色、4px 圓角頂端、hover 提示、附表格檢視 */
export function monthlyChart(months) {
  const narrow = matchMedia('(max-width: 640px)').matches;
  const W = narrow ? 380 : 720; const H = narrow ? 230 : 240; const L = 44; const B = 28; const T = 22; const plotH = H - B - T; const plotW = W - L - 6;
  const max = Math.max(...months.map((m) => m[1]));
  const nice = Math.pow(10, Math.floor(Math.log10(max))); const top = Math.ceil(max / nice) * nice;
  const ticks = [0, top / 2, top];
  const slot = plotW / months.length; const bw = Math.max(6, Math.min(36, slot - 8));
  const y = (v) => T + plotH - (v / top) * plotH;
  const maxI = months.findIndex((m) => m[1] === max); const lastI = months.length - 1;
  const bars = months.map(([m, v], i) => {
    const x = L + i * slot + (slot - bw) / 2; const yy = y(v); const r = Math.min(4, bw / 2, T + plotH - yy);
    const d = `M${x},${T + plotH} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + bw - r} Q${x + bw},${yy} ${x + bw},${yy + r} V${T + plotH} Z`;
    const showLabel = !narrow || i % 2 === lastI % 2;
    const label = !showLabel ? '' : +m.slice(5) === 1 || i === 0 ? `${m.slice(2, 4)}/${+m.slice(5)}` : `${+m.slice(5)}月`;
    return `<path class="bar ${i === lastI ? 'hl' : ''}" d="${d}" data-i="${i}"/>
      <text class="axis-label" x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${label}</text>
      ${i === maxI || i === lastI ? `<text class="val-label" x="${x + bw / 2}" y="${yy - 7}" text-anchor="middle">${kfmt(v)}</text>` : ''}
      <rect class="hit" x="${L + i * slot}" y="${T}" width="${slot}" height="${plotH}" data-i="${i}" data-tip="${m.slice(0, 4)} 年 ${+m.slice(5)} 月：<b>${fmt(v)}</b> 個網站" data-x="${x + bw / 2}" data-y="${yy}"/>`;
  }).join('');
  return `<div class="chart" data-chart data-w="${W}" data-h="${H}">
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="每月停止解析涉詐網站數量長條圖，最高 ${fmt(max)}">
      ${ticks.map((t) => `<line class="grid-line" x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}"/><text class="axis-label" x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${kfmt(t)}</text>`).join('')}
      ${bars}
    </svg><div class="chart-tip"></div>
    <details class="tiny" style="margin-top:8px"><summary class="faint" style="cursor:pointer">以表格檢視</summary>
      <div class="table-wrap"><table class="table"><thead><tr><th>月份</th><th>停止解析網站數</th></tr></thead><tbody>${months.map(([m, v]) => `<tr><td>${m}</td><td class="tnum">${fmt(v)}</td></tr>`).join('')}</tbody></table></div></details>
  </div>`;
}

export function bindCharts(root = document) {
  $$('[data-chart]', root).forEach((c) => {
    const svg = $('svg', c); const tip = $('.chart-tip', c); const W = +c.dataset.w;
    const show = (el) => {
      const scale = svg.getBoundingClientRect().width / W;
      tip.innerHTML = el.dataset.tip; tip.style.left = el.dataset.x * scale + 'px'; tip.style.top = el.dataset.y * scale + 'px'; tip.classList.add('show');
      $$('.bar', c).forEach((b) => b.classList.toggle('dim', b.dataset.i !== el.dataset.i));
    };
    const hide = () => { tip.classList.remove('show'); $$('.bar', c).forEach((b) => b.classList.remove('dim')); };
    $$('.hit', c).forEach((h) => { h.addEventListener('pointerenter', () => show(h)); h.addEventListener('click', () => show(h)); });
    svg.addEventListener('pointerleave', hide);
  });
}

function hbars(rows, total) {
  const max = rows[0]?.[1] || 1;
  return `<div class="hbars">${rows.map(([k, v]) => `<div class="hbar"><span>${esc(k)}</span><div class="hbar-track"><i style="width:${(v / max) * 100}%"></i></div><b>${fmt(v)}<span class="faint" style="font-weight:500"> ${total ? Math.round((v / total) * 100) + '%' : ''}</span></b></div>`).join('')}</div>`;
}

export function intel() {
  const gm = db.govMeta; const s = gm?.stats; const total = gm?._meta?.count || 0;
  const months = s?.months || []; const last = months.at(-1); const prev = months.at(-2);
  const rumors = db.rumors?.items || [];
  const risky = Object.entries(COUNTRY_CODES).filter(([, c]) => c.risk >= 2).sort((a, b) => b[1].risk - a[1].risk || a[0].localeCompare(b[0]));
  const fetched = gm?._meta?.fetched ? new Date(gm._meta.fetched).toLocaleDateString('zh-TW') : '—';
  return {
    title: '詐騙情報中心：警政署涉詐網站統計、165 闢謠 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['#/', '首頁'], [null, '詐騙情報']])}
        <span class="kicker">${icon('chart', 'i-sm')}詐騙情報中心</span>
        <h1 class="h1">台灣詐騙情報，一頁看懂。</h1>
        <p class="lead">整理內政部警政署公開的涉詐網站與 165 闢謠資料，每天自動同步。資料更新：${fetched}</p></div>
      ${!total ? `<div class="card" style="margin-top:16px">${empty('database', '資料同步中', '政府開放資料尚未完成第一次同步，請稍後再來。')}</div>` : `
      <div class="kpi-row" style="margin-top:20px">
        <div class="card kpi"><span class="kpi-v" data-count="${total}">0</span><span class="kpi-l">涉詐網站已停止解析</span><span class="kpi-s">近 ${months.length} 個月累計</span></div>
        <div class="card kpi"><span class="kpi-v" data-count="${last?.[1] || 0}">0</span><span class="kpi-l">${last ? last[0].slice(0, 4) + ' 年 ' + +last[0].slice(5) + ' 月新增' : '最新月份'}</span><span class="kpi-s">${prev ? (last[1] >= prev[1] ? '▲ ' : '▼ ') + fmt(Math.abs(last[1] - prev[1])) + ' 較上月' : ''}</span></div>
        <div class="card kpi"><span class="kpi-v" data-count="${Math.round(total / Math.max(1, months.length) / 30)}">0</span><span class="kpi-l">平均每天新增</span><span class="kpi-s">個涉詐網站</span></div>
        <div class="card kpi"><span class="kpi-v" data-count="${rumors.length}">0</span><span class="kpi-l">165 最新闢謠</span><span class="kpi-s">官方澄清</span></div>
      </div>
      <section class="card" style="margin-top:16px"><div class="card-head"><h2>${icon('chart')}每月停止解析的涉詐網站數</h2><span class="tiny faint">單位：個網站</span></div>${monthlyChart(months)}</section>
      <div class="grid g2" style="margin-top:16px">
        <section class="card"><div class="card-head"><h2>${icon('grid')}詐騙網站假冒的產業</h2></div>${hbars(s.categories.slice(0, 8), total)}
          <p class="tiny faint" style="margin:14px 0 0">「金融保險」多為假投資、假銀行；「電子商務」多為一頁式詐騙與假購物網站。</p></section>
        <section class="card"><div class="card-head"><h2>${icon('globe')}最常被濫用的網域結尾</h2></div>${hbars(s.tlds.slice(0, 8).map(([t, v]) => ['.' + t, v]), total)}
          <p class="tiny faint" style="margin:14px 0 0">.shop、.top、.xyz 等網域註冊便宜、審核寬鬆。看到這些結尾的「官方」網站要特別小心。</p></section>
      </div>
      <div class="grid g2" style="margin-top:16px">
        <section class="card"><div class="card-head"><h2>${icon('siren')}最新一批停止解析</h2><span class="count">${esc(s.latestMonth || '')}</span></div>
          <ul class="plain ticker">${s.recent.map(([h, n]) => `<li><span>${esc(defang(h))}</span><span>${esc(n)}</span></li>`).join('')}</ul>
          <p class="tiny faint" style="margin:12px 0 0">網址已改成 [.] 格式，無法直接點開。</p>
          <a class="btn btn-soft btn-sm" style="margin-top:12px" href="#/" data-focus-check>${icon('link', 'i-sm')}檢查一個網址</a></section>
        <section class="card"><div class="card-head"><h2>${icon('phoneIn')}高風險國碼</h2></div>
          <div class="table-wrap" style="max-height:380px;overflow:auto"><table class="table"><thead><tr><th>國碼</th><th>國家／地區</th><th>風險</th></tr></thead><tbody>
          <tr class="lv-danger"><td class="tnum"><b>+422 等</b></td><td>不存在的國碼<div class="tiny faint">來電顯示一定被竄改</div></td><td>${badge('danger', '極高')}</td></tr>
          ${risky.map(([cc, c]) => `<tr><td class="tnum"><a class="link" href="#/n/${enc('+' + cc + '12345678')}">+${cc}</a></td><td>${esc(c.name)}${c.note ? `<div class="tiny faint">${esc(c.note)}</div>` : ''}</td><td>${badge(c.risk >= 3 ? 'danger' : 'warn', c.risk >= 3 ? '很高' : '高')}</td></tr>`).join('')}
          </tbody></table></div></section>
      </div>`}
      ${rumors.length ? `<section class="card" style="margin-top:16px"><div class="card-head"><h2>${icon('info')}165 詐騙闢謠</h2><span class="count">${rumors.length}</span></div>
        <input class="input" type="search" placeholder="搜尋闢謠，例如：投資、包裹、ETC" data-rumor-q style="margin-bottom:8px">
        <div class="acc" data-rumors>${rumors.map((r, i) => `<details data-r="${esc((r.title + r.body).toLowerCase())}" ${i > 7 ? 'hidden data-more' : ''}><summary><span>${esc(r.title)}<span class="tiny faint" style="display:block;font-weight:500">${esc(String(r.date).slice(0, 10))}</span></span>${icon('plus')}</summary><div class="acc-body"><p>${esc(r.body)}</p></div></details>`).join('')}</div>
        ${rumors.length > 8 ? '<button class="btn btn-soft btn-sm" style="margin-top:14px" data-rumor-more>顯示全部</button>' : ''}</section>` : ''}
      <p class="tiny faint" style="margin-top:20px">資料來源：內政部警政署「<a href="https://data.gov.tw/dataset/176455" target="_blank" rel="noopener">165反詐騙諮詢專線_遭停止解析涉詐網站</a>」、「<a href="https://data.gov.tw/dataset/38262" target="_blank" rel="noopener">165反詐騙諮詢專線－詐騙闢謠專區</a>」，依政府資料開放授權條款－第 1 版使用。高風險國碼依 165 宣導與公開新聞整理，僅供參考。</p>
    </div>`,
    mount(root) {
      bindCharts(root);
      const q = $('[data-rumor-q]', root);
      q?.addEventListener('input', () => {
        const v = q.value.trim().toLowerCase();
        $$('[data-r]', root).forEach((d) => { d.hidden = v ? !d.dataset.r.includes(v) : d.hasAttribute('data-more'); });
      });
      $('[data-rumor-more]', root)?.addEventListener('click', (e) => { $$('[data-more]', root).forEach((d) => { d.hidden = false; d.removeAttribute('data-more'); }); e.target.remove(); });
    },
  };
}
