// 核心輸入框：一個框搞定電話、簡訊、網址、LINE ID（自動判斷）
import { $, $$, esc, icon, toast, sheet, phoneLevel, nav, resultHref } from './ui.js';
import { detect } from './detect.js';
import { parseNumber, sanitize } from './numbering.js';
import { analyze } from './engine.js';
import { db } from './data.js';

const MODES = {
  auto: { label: '自動', icon: 'sparkles', ph: '貼上電話、簡訊、網址或 LINE ID', phs: '貼上號碼、簡訊或網址', phe: '貼上可疑的內容', im: 'text' },
  phone: { label: '電話', icon: 'phone', ph: '例如 0912-345-678 或 +855 12 345 678', phs: '例如 0912-345-678', im: 'tel' },
  message: { label: '簡訊', icon: 'message', ph: '把可疑的簡訊、LINE 訊息整段貼上', phs: '整段貼上可疑訊息', im: 'text' },
  url: { label: '網址', icon: 'link', ph: '例如 https://shopee-tw.top/refund', phs: '例如 shopee-tw.top', im: 'url' },
  line: { label: 'LINE', icon: 'chat', ph: 'LINE ID，例如 @abc123 或 invest888', phs: '例如 @abc123', im: 'text' },
};
const phOf = (m) => (!matchMedia('(max-width: 560px)').matches ? m.ph : 'elder' in (document.documentElement.dataset || {}) && m.phe ? m.phe : m.phs);

export function checkerHTML({ mode = 'auto', value = '', autofocus = false } = {}) {
  const m = MODES[mode] || MODES.auto;
  return `<form class="checker" data-checker data-mode="${mode}" autocomplete="off">
    <div class="checker-tabs">
      <div class="seg" role="group" aria-label="檢查類型">${Object.entries(MODES).map(([k, v]) => `<button type="button" data-mode="${k}" aria-pressed="${k === mode}">${icon(v.icon)}<span>${v.label}</span></button>`).join('')}</div>
      <span class="hint tiny faint only-desktop">按 <kbd>/</kbd> 快速輸入</span>
    </div>
    <div class="checker-box">
      <span class="ci">${icon('search')}</span>
      <textarea class="checker-input" name="q" rows="1" inputmode="${m.im}" enterkeyhint="search" spellcheck="false" placeholder="${esc(phOf(m))}" aria-label="${esc(m.ph)}" ${autofocus ? 'data-autofocus' : ''}>${esc(value)}</textarea>
      <div class="checker-actions"><button class="btn btn-brand checker-go" type="submit" aria-label="檢查">${icon('arrow')}<span class="lbl">檢查</span></button></div>
    </div>
    <div class="checker-foot">
      <div class="checker-preview" aria-live="polite"></div>
      <div class="checker-tools">
        <button type="button" class="tool-btn" data-paste>${icon('paste')}貼上</button>
        <button type="button" class="tool-btn" data-qr>${icon('qr')}掃 QR</button>
      </div>
    </div>
  </form>`;
}

/** 依類型導向對應頁面 */
export function go(raw, mode = 'auto') {
  let d = detect(raw);
  if (mode !== 'auto' && d.type !== 'empty') {
    const v = String(raw).trim();
    d = mode === 'phone' ? { type: 'phone', value: sanitize(v) } : mode === 'url' ? { type: 'url', value: v } : mode === 'line' ? { type: 'line', value: detect('line:' + v.replace(/^line\s*(id)?\s*[:：]?\s*/i, '')).value } : { type: 'message', value: v };
  }
  switch (d.type) {
    case 'phone': nav(resultHref('n', d.value)); break;
    case 'url': nav(resultHref('u', d.value)); break;
    case 'line': nav(resultHref('line', d.value)); break;
    case 'message': sessionStorage.setItem('bsc:msg', d.value); nav('/msg/'); break;
    default: toast('請先輸入要檢查的內容', 'info');
  }
}

function preview(form) {
  const el = $('.checker-preview', form); const v = form.q.value.trim(); const mode = form.dataset.mode;
  if (!v) { el.innerHTML = '<span class="faint">所有分析都在你的手機裡完成，不會上傳。</span>'; return; }
  const d = mode === 'auto' ? detect(v) : { type: mode };
  if (d.type === 'phone') {
    const p = parseNumber(v);
    const s = analyze(v, db).score;
    el.innerHTML = `<span class="dotlv lv-${phoneLevel(s)}"></span><span>${esc(p.kindLabel)}${p.region ? '・' + esc(p.region) : ''}${p.country ? '・' + esc(p.country.name) : ''}${p.valid ? '' : '・<b style="color:var(--danger-t)">格式可疑</b>'}</span>`;
  } else {
    const label = { url: '網址', line: 'LINE ID', message: `訊息・${v.length} 字` }[d.type] || '';
    el.innerHTML = `${icon(MODES[d.type]?.icon || 'search', 'i-sm')}<span>將以「${label}」檢查</span>`;
  }
}

function grow(t) { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 220) + 'px'; }

export function bindChecker(root = document) {
  $$('[data-checker]', root).forEach((form) => {
    const t = form.q;
    t.placeholder = phOf(MODES[form.dataset.mode] || MODES.auto); // 預先產生的 HTML 是桌機版文字，手機會被切掉
    const setMode = (mode) => {
      form.dataset.mode = mode; const m = MODES[mode];
      $$('.seg [data-mode]', form).forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
      t.placeholder = phOf(m); t.setAttribute('aria-label', m.ph); t.inputMode = m.im;
      t.enterKeyHint = mode === 'message' ? 'enter' : 'search';
      preview(form); t.focus();
    };
    form.addEventListener('click', async (e) => {
      const tab = e.target.closest('.seg [data-mode]'); if (tab) return setMode(tab.dataset.mode);
      if (e.target.closest('[data-paste]')) {
        try {
          const txt = await navigator.clipboard.readText();
          if (!txt) return toast('剪貼簿是空的', 'info');
          t.value = txt.trim(); grow(t); preview(form);
          if (form.dataset.mode === 'auto' && detect(txt).type !== 'message') go(txt);
        } catch { toast('請長按輸入框，選「貼上」', 'info'); t.focus(); }
      }
      if (e.target.closest('[data-qr]')) openQR();
    });
    t.addEventListener('input', () => { grow(t); preview(form); });
    t.addEventListener('paste', () => setTimeout(() => {
      const d = detect(t.value);
      if (form.dataset.mode === 'auto' && d.type === 'message') { grow(t); preview(form); }
    }, 0));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && form.dataset.mode !== 'message') { e.preventDefault(); form.requestSubmit(); }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); go(t.value, form.dataset.mode); });
    grow(t); preview(form);
    if (t.dataset.autofocus !== undefined && matchMedia('(hover: hover)').matches) t.focus();
  });
}

// ---------- QR Code ----------
export async function openQR() {
  const supported = 'BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats?.().catch(() => []))?.includes('qr_code');
  if (!supported) {
    sheet(`<div class="stack" style="--gap:14px">
      <p class="muted" style="margin:0">這個瀏覽器還不能直接掃 QR Code。用手機內建相機一樣很快：</p>
      <ol class="steps">
        <li><div><h4>打開「相機」對準 QR Code</h4><p>iPhone 與大部分 Android 都會在畫面上跳出網址。</p></div></li>
        <li><div><h4>先別點開！長按網址 →「拷貝」</h4><p>停車單、貼紙、傳單上的 QR Code 都可能被換成假網址。</p></div></li>
        <li><div><h4>回到無事Call 按「貼上」</h4><p>我們會比對 10 萬筆警政署公告的涉詐網站。</p></div></li>
      </ol>
      <button class="btn btn-block" data-close>知道了</button></div>`, { title: '掃描 QR Code' });
    return;
  }
  const det = new window.BarcodeDetector({ formats: ['qr_code'] });
  let stream; let stop = false;
  const s = sheet(`<div class="stack" style="--gap:14px">
    <div class="qr-frame"><video class="qr-video" playsinline muted></video></div>
    <p class="small muted center" style="margin:0">把 QR Code 放進框內。掃到後只會分析，不會自動打開網址。</p>
    <label class="btn btn-ghost btn-block">${icon('image')}從相簿選圖片<input type="file" accept="image/*" hidden data-qr-file></label></div>`,
  { title: '掃描 QR Code', onClose: () => { stop = true; stream?.getTracks().forEach((tr) => tr.stop()); } });
  const found = (val) => { if (stop) return; s.close(); toast('已讀取 QR Code'); go(val); };
  $('[data-qr-file]', s.el).addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const r = await det.detect(await createImageBitmap(f)); r[0] ? found(r[0].rawValue) : toast('圖片中找不到 QR Code', 'alert'); } catch { toast('無法讀取這張圖片', 'alert'); }
  });
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = $('video', s.el); v.srcObject = stream; await v.play();
    const loop = async () => {
      if (stop) return;
      try { const r = await det.detect(v); if (r[0]) return found(r[0].rawValue); } catch { /* 下一格再試 */ }
      setTimeout(loop, 250);
    };
    loop();
  } catch { $('.qr-frame', s.el).innerHTML = `<div class="empty">${icon('scan', 'i-lg')}<p class="small">無法使用相機（可能未授權）。可以改從相簿選圖片。</p></div>`; }
}
