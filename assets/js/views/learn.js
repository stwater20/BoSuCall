import { icon, esc, enc, crumbs, badge, todoList, sectoolsCard, shareLink, SITE, $, $$ } from '../ui.js';
import { GUIDE, CHANNEL, QUIZ, HELP } from '../content.js';
import { guideCard } from './home.js';
import { store } from '../store.js';

const CHECK = { phone: ['phone', '查可疑號碼', '/'], message: ['message', '檢查可疑簡訊', '/msg'], url: ['link', '檢查網址', '/'], line: ['chat', '查 LINE ID', '/'] };

// ---------- 詐騙手法圖鑑 ----------
export function guideList() {
  const chs = Object.entries(CHANNEL);
  return {
    title: '詐騙手法圖鑑：台灣最常見的 16 種詐騙 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '詐騙手法圖鑑']])}
        <span class="kicker">${icon('book', 'i-sm')}詐騙手法圖鑑</span>
        <h1 class="h1">知道套路，就不會上當。</h1>
        <p class="lead">${GUIDE.length} 種台灣最常見的詐騙手法：他們會怎麼說、破綻在哪、遇到了該怎麼做。</p></div>
      <div class="seg seg-wrap" role="tablist" style="margin:18px 0 20px" data-guide-filter>
        <button role="tab" aria-selected="true" data-ch="">全部</button>${chs.map(([k, [ic, l]]) => `<button role="tab" aria-selected="false" data-ch="${k}">${icon(ic)}${l}</button>`).join('')}
      </div>
      <div class="grid g3 guide-list" data-guide-grid>${GUIDE.map((g) => `<div data-chs="${g.channels.join(' ')}">${guideCard(g)}</div>`).join('')}</div>
      <div style="margin-top:28px">${sectoolsCard('guide', '想親身練習辨識詐騙？', 'SecTools.tw 有防詐演練小遊戲與更多資安教學')}</div>
    </div>`,
    mount(root) {
      $('[data-guide-filter]', root).addEventListener('click', (e) => {
        const b = e.target.closest('[data-ch]'); if (!b) return;
        $$('[data-ch]', root).forEach((x) => x.setAttribute('aria-selected', x === b));
        $$('[data-chs]', root).forEach((c) => { c.hidden = b.dataset.ch && !c.dataset.chs.split(' ').includes(b.dataset.ch); });
      });
    },
  };
}

export function guideDetail(id) {
  const g = GUIDE.find((x) => x.id === id);
  if (!g) return guideList();
  const [ci, cl, ch] = CHECK[g.check] || CHECK.phone;
  const related = GUIDE.filter((x) => x.id !== g.id && x.channels.some((c) => g.channels.includes(c))).slice(0, 3);
  return {
    title: `${g.title}詐騙怎麼辨識？台詞、破綻與處理方式 — 無事Call`,
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], ['/guide', '詐騙手法圖鑑'], [null, g.title]])}
        <div class="row" style="gap:14px;margin-top:6px"><span class="ico-tile ${g.lv === 'danger' ? 't-danger' : g.lv === 'warn' ? 't-warn' : ''}" style="width:56px;height:56px;border-radius:16px">${icon(g.icon, 'i-lg')}</span>
          <div><h1 class="h1">${esc(g.title)}</h1><div class="row" style="gap:6px;margin-top:6px">${badge(g.lv, g.lv === 'danger' ? '常見・損失大' : g.lv === 'warn' ? '常見' : '留意')}${g.channels.map((c) => `<span class="tag">${icon(CHANNEL[c][0], 'i-sm')}${CHANNEL[c][1]}</span>`).join('')}</div></div></div>
        <p class="lead" style="margin-top:8px">${esc(g.short)}</p></div>
      <div class="split" style="margin-top:20px">
        <div class="stack" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('info')}他們怎麼騙</h2></div><p class="muted" style="margin:0">${esc(g.how)}</p></section>
          <section class="card"><div class="card-head"><h2>${icon('message')}常見台詞</h2></div>${g.quotes.map((q) => `<blockquote class="quote">${esc(q)}</blockquote>`).join('')}</section>
          <section class="card"><div class="card-head"><h2>${icon('alert')}破綻在這裡</h2></div><ul class="flags">${g.flags.map((f) => `<li>${icon('alert')}<span>${esc(f)}</span></li>`).join('')}</ul></section>
        </div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('shieldCheck')}遇到了怎麼做</h2></div>${todoList(g.todo.map((t) => [true, esc(t)]))}
            <div class="row" style="margin-top:16px"><a class="btn btn-brand" href="${ch}">${icon(ci)}${cl}</a><a class="btn btn-ghost" href="/help">${icon('lifebuoy')}已經被騙了</a></div></section>
          <button class="btn btn-ghost btn-block" data-share-guide>${icon('share')}分享給家人</button>
        </aside>
      </div>
      ${related.length ? `<section style="margin-top:36px"><h2 class="h3" style="margin-bottom:16px">相關手法</h2><div class="grid g3 guide-list">${related.map(guideCard).join('')}</div></section>` : ''}
    </div>`,
    mount(root) {
      $('[data-share-guide]', root).onclick = () => shareLink({ title: `小心「${g.title}」詐騙`, text: `${g.short}\n`, url: SITE + '/guide/' + g.id });
    },
  };
}

// ---------- 被騙了怎麼辦 ----------
export function help(sc = '') {
  const key = HELP[sc] ? sc : 'paid';
  return {
    title: HELP[sc] ? `${HELP[sc].label}怎麼辦？被騙緊急處理步驟 — 無事Call` : '被騙了怎麼辦？緊急處理步驟 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '被騙了怎麼辦']])}</div>
      <section class="sos" style="margin-top:12px">
        <div><span class="kicker" style="color:var(--danger-t)">${icon('lifebuoy', 'i-sm')}緊急處理</span>
          <h1 class="h1" style="margin-top:8px">先深呼吸。現在處理，還來得及。</h1>
          <p class="lead" style="margin-top:8px">被騙不是你的錯，詐騙集團是專業的。越快行動，越有機會止血。</p></div>
        <div class="grid g3" style="gap:12px">
          <a class="call-big" href="tel:165"><span class="ico-tile t-danger">${icon('phone')}</span><span><b>165</b><small>反詐騙諮詢專線・24 小時</small></span></a>
          <a class="call-big" href="tel:110"><span class="ico-tile t-blue">${icon('siren')}</span><span><b>110</b><small>報案・緊急情況</small></span></a>
          <div class="call-big"><span class="ico-tile t-ink">${icon('card')}</span><span><b style="font-size:1.1rem">銀行客服</b><small>撥卡片背面或官網上的電話</small></span></div>
        </div>
      </section>
      <h2 class="h3" style="margin:32px 0 14px">你遇到的是哪種情況？</h2>
      <div class="seg seg-wrap" role="tablist" data-help-tabs>${Object.entries(HELP).map(([k, v]) => `<button role="tab" data-sc="${k}" aria-selected="${k === key}">${icon(v.icon)}${esc(v.label)}</button>`).join('')}</div>
      <div class="split" style="margin-top:18px">
        <section class="card" data-help-steps>${steps(key)}</section>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('file')}報案前準備</h2></div>
            ${todoList([[true, '對方的電話、LINE ID、帳號、網址'], [true, '對話紀錄、簡訊截圖（含時間）'], [true, '匯款單、轉帳明細、交易紀錄'], [true, '你的身分證件']])}</section>
          <section class="card" style="border-color:color-mix(in srgb,var(--danger) 30%,var(--line))"><div class="card-head"><h2>${icon('alert')}小心二次詐騙</h2></div>
            <p class="small muted" style="margin:0">被騙後常會接到「律師」「駭客」「警察」說可以幫你追回款項，只要先付費。<b style="color:var(--text)">這些全部都是詐騙。</b>追討只能透過警方與法院。</p></section>
          ${sectoolsCard('help', '帳號被盜、電腦中毒？', 'SecTools.tw 資安手冊與免費檢測工具')}
        </aside>
      </div>
    </div>`,
    mount(root) {
      $('[data-help-tabs]', root).addEventListener('click', (e) => {
        const b = e.target.closest('[data-sc]'); if (!b) return;
        $$('[data-sc]', root).forEach((x) => x.setAttribute('aria-selected', x === b));
        $('[data-help-steps]', root).innerHTML = steps(b.dataset.sc);
        history.replaceState(null, '', '/help/' + b.dataset.sc);
      });
    },
  };
}
function steps(k) {
  const h = HELP[k];
  return `<div class="card-head"><h2>${icon(h.icon)}${esc(h.label)}：照這個順序做</h2></div>
    <ol class="steps">${h.steps.map(([t, d]) => `<li><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ol>`;
}

// ---------- 防詐測驗 ----------
export function quiz() {
  return {
    title: '防詐小測驗：你能分辨幾則詐騙訊息？— 無事Call',
    html: `<div class="page wrap wrap-narrow">
      <div class="page-head center" style="justify-items:center">${crumbs([['/', '首頁'], [null, '防詐測驗']])}
        <span class="kicker">${icon('star', 'i-sm')}防詐小測驗</span><h1 class="h1">這則訊息，是詐騙嗎？</h1>
        <p class="lead">${QUIZ.length} 則真實改寫的情境。兩分鐘測出你的防詐力，也很適合跟爸媽一起玩。</p></div>
      <section class="card" style="margin-top:20px" data-quiz></section></div>`,
    mount(root) {
      const box = $('[data-quiz]', root); let i = 0; let right = 0;
      const render = () => {
        if (i >= QUIZ.length) return done();
        const q = QUIZ[i];
        box.innerHTML = `<div class="row-between small faint"><span>第 ${i + 1} / ${QUIZ.length} 題</span><span>答對 ${right}</span></div>
          <div class="progress" style="margin:10px 0 22px"><i style="width:${(i / QUIZ.length) * 100}%"></i></div>
          <div class="quiz-msg"><small>${esc(q.from)}</small>${esc(q.text)}</div>
          <p class="quiz-q" style="margin:22px 0 14px;font-weight:700">你覺得這是？</p>
          <div class="quiz-opts"><button class="quiz-opt" data-a="1">${icon('alert')}詐騙</button><button class="quiz-opt" data-a="0">${icon('checkCircle')}正常</button></div>
          <div data-explain></div>`;
      };
      const done = () => {
        const pct = right / QUIZ.length;
        const [t, d, lv] = pct >= 0.9 ? ['防詐達人', '詐騙集團看到你都要繞路。把測驗分享給家人，一起提升防詐力！', 'safe'] : pct >= 0.7 ? ['警覺性不錯', '大部分都看穿了。再看看詐騙手法圖鑑，補上最後幾個盲點。', 'caution'] : ['需要加強', '別擔心，詐騙集團就是專業騙人的。花五分鐘看看詐騙手法圖鑑，下次就不怕了。', 'warn'];
        store.set('quizBest', Math.max(store.get('quizBest', 0), right));
        box.innerHTML = `<div class="empty" style="padding:12px 0"><span class="ico-tile lv-${lv}" style="background:color-mix(in srgb,var(--lv) 12%,transparent);color:var(--lv)">${icon('star', 'i-lg')}</span>
          <div class="display tnum" style="font-size:3.4rem">${right}<span class="faint" style="font-size:1.4rem"> / ${QUIZ.length}</span></div>
          <h2 class="h2">${t}</h2><p>${d}</p>
          <div class="row" style="justify-content:center;margin-top:8px"><button class="btn btn-brand" data-quiz-share>${icon('share')}分享測驗</button><button class="btn btn-ghost" data-quiz-again>${icon('refresh')}再玩一次</button><a class="btn btn-ghost" href="/guide">${icon('book')}詐騙手法圖鑑</a></div></div>`;
      };
      box.addEventListener('click', (e) => {
        const o = e.target.closest('[data-a]');
        if (o && !box.dataset.locked) {
          const q = QUIZ[i]; const ok = (o.dataset.a === '1') === q.scam; if (ok) right++;
          box.dataset.locked = '1';
          $$('[data-a]', box).forEach((b) => { if ((b.dataset.a === '1') === q.scam) b.classList.add('right'); else if (b === o) b.classList.add('wrong'); b.disabled = true; });
          $('[data-explain]', box).innerHTML = `<div class="explain" style="margin-top:16px"><b style="color:${ok ? 'var(--safe)' : 'var(--danger)'}">${ok ? '答對了！' : '答錯了'}</b>　這是<b>${q.scam ? '詐騙' : '正常訊息'}</b>。${esc(q.why)}</div>
            <button class="btn btn-block" style="margin-top:14px" data-next>${i + 1 < QUIZ.length ? '下一題' : '看結果'} ${icon('arrow', 'i-sm')}</button>`;
          $('[data-next]', box).focus();
        }
        if (e.target.closest('[data-next]')) { i++; delete box.dataset.locked; render(); }
        if (e.target.closest('[data-quiz-again]')) { i = 0; right = 0; render(); }
        if (e.target.closest('[data-quiz-share]')) shareLink({ title: '防詐小測驗', text: `我在無事Call 防詐測驗答對 ${right}/${QUIZ.length} 題，你也來試試！`, url: SITE + '/quiz' });
      });
      render();
    },
  };
}

// ---------- 手機使用教學 ----------
export function howto(os = '') {
  const isIOS = os ? os === 'ios' : /iphone|ipad|ipod/i.test(navigator.userAgent);
  const ios = `
    <section class="card"><div class="card-head"><h2>${icon('download')}1. 加到主畫面</h2></div><ol class="steps">
      <li><div><h3>用 Safari 打開無事Call</h3><p>bosucall.sectools.tw</p></div></li>
      <li><div><h3>點下方的「分享」按鈕</h3><p>方框加向上箭頭的圖示。</p></div></li>
      <li><div><h3>選「加入主畫面」</h3><p>之後就像 App 一樣，一點就開，還能離線使用。</p></div></li></ol></section>
    <section class="card"><div class="card-head"><h2>${icon('phone')}2. 查通話紀錄裡的號碼</h2></div><ol class="steps">
      <li><div><h3>打開「電話」→「最近通話」</h3><p>點號碼右邊的 ⓘ 進入詳細資料。</p></div></li>
      <li><div><h3>長按號碼 →「拷貝」</h3><p></p></div></li>
      <li><div><h3>打開無事Call，按「貼上」</h3><p>會自動判斷是電話並立即分析。</p></div></li></ol></section>
    <section class="card"><div class="card-head"><h2>${icon('message')}3. 檢查可疑簡訊</h2></div><ol class="steps">
      <li><div><h3>長按簡訊 →「拷貝」</h3><p>不要點簡訊裡的連結。</p></div></li>
      <li><div><h3>打開無事Call，按「貼上」→「檢查」</h3><p>會標出可疑字句、拆出網址和電話。</p></div></li></ol></section>
    <section class="card"><div class="card-head"><h2>${icon('zap')}進階：建立「分享到無事Call」捷徑</h2></div>
      <p class="muted small" style="margin:0 0 14px">設定一次，之後在簡訊、Safari、LINE 選取文字後按「分享」就能直接檢查。</p><ol class="steps">
      <li><div><h3>打開「捷徑」App → 右上角「＋」</h3><p></p></div></li>
      <li><div><h3>點最上方的捷徑名稱旁的 ⓘ，開啟「在分享表單中顯示」</h3><p>類型只勾「文字」與「URL」。</p></div></li>
      <li><div><h3>加入動作「URL 編碼」</h3><p>輸入選「捷徑輸入」。</p></div></li>
      <li><div><h3>加入動作「打開 URL」</h3><p>網址填：<code>https://bosucall.sectools.tw/#q=</code>，後面接上「URL 編碼後的文字」。</p></div></li>
      <li><div><h3>命名為「無事Call 檢查」</h3><p>完成！</p></div></li></ol></section>`;
  const android = `
    <section class="card"><div class="card-head"><h2>${icon('download')}1. 安裝到手機</h2></div><ol class="steps">
      <li><div><h3>用 Chrome 打開無事Call</h3><p>bosucall.sectools.tw</p></div></li>
      <li><div><h3>點「加到主畫面」或右上角 ⋮ →「安裝應用程式」</h3><p>安裝後會出現在 App 列表，像一般 App 一樣使用。</p></div></li></ol>
      <button class="btn btn-brand" style="margin-top:14px" data-install>${icon('download')}立即安裝</button></section>
    <section class="card"><div class="card-head"><h2>${icon('share')}2. 從簡訊直接「分享」給無事Call</h2></div><ol class="steps">
      <li><div><h3>長按可疑簡訊 →「分享」</h3><p>安裝後，分享選單裡會出現「無事Call」。</p></div></li>
      <li><div><h3>選「無事Call」</h3><p>自動開啟並分析內容，連結、電話一起檢查。</p></div></li></ol></section>
    <section class="card"><div class="card-head"><h2>${icon('phone')}3. 查通話紀錄裡的號碼</h2></div><ol class="steps">
      <li><div><h3>在「電話」App 的通話紀錄長按號碼 →「複製號碼」</h3><p></p></div></li>
      <li><div><h3>打開無事Call，按「貼上」</h3><p>自動判斷並分析。</p></div></li></ol></section>`;
  return {
    title: '手機使用教學：加到主畫面、從簡訊分享 — 無事Call',
    html: `<div class="page wrap">
      <div class="page-head">${crumbs([['/', '首頁'], [null, '手機使用教學']])}
        <span class="kicker">${icon('smartphone', 'i-sm')}手機使用教學</span>
        <h1 class="h1">設定一次，接到可疑電話三秒查完。</h1>
        <p class="lead">無事Call 是網頁，但可以像 App 一樣裝在主畫面、從簡訊直接分享過來。也很適合幫爸媽設定。</p></div>
      <div class="seg" role="tablist" style="margin:18px 0" data-os>
        <button role="tab" data-o="ios" aria-selected="${isIOS}">${icon('smartphone')}iPhone</button><button role="tab" data-o="android" aria-selected="${!isIOS}">${icon('smartphone')}Android</button></div>
      <div class="split"><div class="stack" style="--gap:16px" data-os-body>${isIOS ? ios : android}</div>
        <aside class="stack sticky-col" style="--gap:16px">
          <section class="card"><div class="card-head"><h2>${icon('heart')}幫爸媽設定</h2></div>
            ${todoList([[true, '把無事Call 加到主畫面第一頁'], [true, '在「我的 → 設定」開啟<b>長輩模式</b>，字更大更好讀'], [true, '一起玩一次<a href="/quiz">防詐小測驗</a>'], [true, '約好家庭「通關密語」，防 AI 假聲音']])}</section>
          <section class="card"><div class="card-head"><h2>${icon('qr')}掃 QR Code</h2></div><p class="small muted" style="margin:0">Android Chrome 可以直接在無事Call 掃描。iPhone 用相機 App 掃描後，<b>長按網址拷貝</b>，再貼到無事Call 檢查。</p></section>
        </aside></div>
    </div>`,
    mount(root) {
      $('[data-os]', root).addEventListener('click', (e) => {
        const b = e.target.closest('[data-o]'); if (!b) return;
        $$('[data-o]', root).forEach((x) => x.setAttribute('aria-selected', x === b));
        $('[data-os-body]', root).innerHTML = b.dataset.o === 'ios' ? ios : android;
      });
    },
  };
}
export { enc };
