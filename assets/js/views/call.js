// /call/ 「他說了什麼？」：正在講電話、或剛掛斷時用的檢查
import { icon, esc, crumbs, badge, sectoolsCard, speakBtn, $, $$ } from '../ui.js';
import { CALL_GROUPS, judgeCall } from '../callcheck.js';
import { GUIDE } from '../content.js';
import { guideCard } from './home.js';

const EMPTY = `<div class="empty call-empty"><span class="ico-tile t-ink">${icon('phoneIn', 'i-lg')}</span><b>勾選後，這裡會告訴你怎麼做</b>
  <p class="small">都沒有，但還是覺得怪？先掛斷，不會有損失。</p><a class="btn btn-ghost btn-sm" href="tel:165">${icon('phone', 'i-sm')}撥打 165</a></div>`;

function result(r) {
  const g = GUIDE.find((x) => x.id === r.guide);
  return `<section class="card call-card lv-${r.level}">${badge(r.level, r.label)}
      <p class="call-say">${esc(r.say)}</p><p class="muted" style="margin:0">${esc(r.advice)}</p>
      <div class="row" style="margin-top:14px"><a class="btn" href="tel:165">${icon('phone')}掛斷後撥 165</a>${speakBtn(`${r.label}。${r.say}${r.advice}`)}</div>
      <h2 class="call-why">為什麼</h2>
      <ul class="flags">${r.picked.map((x) => `<li>${icon(x.lv === 'stop' ? 'xCircle' : 'alert')}<span><b>${esc(x.t)}</b><br>${esc(x.why)}</span></li>`).join('')}</ul>
      <a class="link-u small" style="display:inline-block;margin-top:14px" href="/help/">已經給了資料或匯款？看緊急處理步驟</a></section>
    ${g ? `<div style="margin-top:16px"><div class="tiny faint" style="margin:0 4px 8px">可能是這種手法</div>${guideCard(g)}</div>` : ''}`;
}

export function call() {
  return {
    title: '接到可疑電話？勾選他說的話，馬上知道是不是詐騙 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '他說了什麼']])}
        <h1 class="h1">他在電話裡說了什麼？</h1>
        <p class="lead">正在講電話也能用。勾選符合的，馬上告訴你該不該掛斷。號碼沒人回報過也沒關係。</p></div>
      <div class="split call-split">
        <div class="stack" style="--gap:24px" data-call>
          ${CALL_GROUPS.map((g) => `<fieldset class="call-group"><legend>${esc(g.title)}</legend>
            <div class="call-opts">${g.items.map((x) => `<button type="button" class="call-opt" aria-pressed="false" data-id="${x.id}"><span class="call-tick">${icon('check')}</span><span>${esc(x.t)}</span></button>`).join('')}</div></fieldset>`).join('')}
          <button type="button" class="btn btn-ghost btn-sm call-reset" data-call-reset hidden>${icon('refresh', 'i-sm')}全部清除</button>
        </div>
        <aside class="sticky-col" id="call-out">${EMPTY}</aside>
      </div>
      <a class="call-bar" href="#call-out" data-call-bar role="status" hidden></a>
      <div style="margin-top:32px">${sectoolsCard('call', '想先練習怎麼拒絕詐騙？', 'SecTools.tw 有防詐演練小遊戲與資安教學')}</div>
    </div>`,
    mount(root) {
      const out = $('#call-out', root); const bar = $('[data-call-bar]', root); const reset = $('[data-call-reset]', root);
      const update = () => {
        const r = judgeCall($$('.call-opt[aria-pressed="true"]', root).map((b) => b.dataset.id));
        out.innerHTML = r ? result(r) : EMPTY;
        $$('.reveal', out).forEach((e) => e.classList.add('in'));
        bar.hidden = reset.hidden = !r;
        if (r) { bar.className = `call-bar lv-${r.level}`; bar.innerHTML = `<span><small>${esc(r.label)}</small><b>${esc(r.say)}</b></span>${icon('down')}`; }
      };
      $('[data-call]', root).addEventListener('click', (e) => {
        const b = e.target.closest('.call-opt');
        if (b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); update(); }
        if (e.target.closest('[data-call-reset]')) { $$('.call-opt', root).forEach((x) => x.setAttribute('aria-pressed', 'false')); update(); }
      });
      bar.addEventListener('click', (e) => { e.preventDefault(); out.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }); });
      // 結果卡已經在畫面上時，不需要底部提示列
      new IntersectionObserver(([en]) => bar.classList.toggle('off', en.isIntersecting), { rootMargin: '0px 0px -120px 0px' }).observe(out);
    },
  };
}
