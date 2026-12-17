// 分享圖卡：把查詢結果畫成一張 1080×1350 的圖片，方便傳到 LINE 家族群組。
import { sheet, icon, download, toast, $ } from './ui.js';

const COLORS = { danger: '#e5484d', warn: '#ef6a17', caution: '#d69e00', neutral: '#7c8394', safe: '#2b9a66' };
const FONT = '-apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';

function wrapText(ctx, text, maxW, maxLines) {
  const lines = []; let cur = '';
  for (const ch of String(text)) {
    if (ctx.measureText(cur + ch).width > maxW) { lines.push(cur); cur = ch; if (lines.length === maxLines) break; } else cur += ch;
  }
  if (lines.length < maxLines && cur) lines.push(cur);
  if (lines.length === maxLines && (lines.join('').length < String(text).length)) lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  return lines;
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }

/**
 * @param {{kind:string, title:string, sub:string, score:number, level:string, label:string, reasons:string[], advice:string}} d
 */
export async function makeCard(d) {
  const W = 1080; const H = 1350; const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d'); const col = COLORS[d.level] || COLORS.neutral;
  // 背景
  ctx.fillStyle = '#f6f7f9'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(200, 0, 0, 200, 0, 900); g.addColorStop(0, col + '33'); g.addColorStop(1, '#f6f7f900');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 品牌
  const lg = ctx.createLinearGradient(80, 80, 152, 152); lg.addColorStop(0, '#14c08a'); lg.addColorStop(1, '#0a7f8f');
  ctx.fillStyle = lg; rr(ctx, 80, 80, 72, 72, 20); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.font = `800 40px ${FONT}`; ctx.textBaseline = 'middle'; ctx.fillText('✓', 98, 118);
  ctx.fillStyle = '#0b1220'; ctx.font = `800 44px ${FONT}`; ctx.fillText('無事', 172, 118);
  const w1 = ctx.measureText('無事').width; ctx.fillStyle = '#0b9b6f'; ctx.fillText('Call', 172 + w1, 118);
  ctx.fillStyle = '#8790a2'; ctx.font = `600 28px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('接之前，先問一下', W - 80, 118); ctx.textAlign = 'left';
  // 主卡
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(16,24,40,.12)'; ctx.shadowBlur = 60; ctx.shadowOffsetY = 20;
  rr(ctx, 60, 210, W - 120, 1000, 48); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#8790a2'; ctx.font = `600 32px ${FONT}`; ctx.textBaseline = 'alphabetic'; ctx.fillText(d.kind, 120, 300);
  ctx.fillStyle = '#0b1220'; ctx.font = `800 76px ${FONT}`;
  const tl = wrapText(ctx, d.title, W - 240, 2); tl.forEach((l, i) => ctx.fillText(l, 120, 390 + i * 86));
  let y = 390 + tl.length * 86;
  ctx.fillStyle = '#475266'; ctx.font = `500 32px ${FONT}`; ctx.fillText(d.sub || '', 120, y); y += 70;
  // 分數圈
  const cx = W - 230; const cy = y + 120; const R = 105;
  ctx.lineWidth = 22; ctx.lineCap = 'round'; ctx.strokeStyle = '#e8ebf0'; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
  ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(cx, cy, R, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * Math.max(0.01, d.score / 100))); ctx.stroke();
  ctx.fillStyle = '#0b1220'; ctx.font = `800 84px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(d.score), cx, cy - 6);
  ctx.fillStyle = '#8790a2'; ctx.font = `600 24px ${FONT}`; ctx.fillText('風險分數', cx, cy + 52); ctx.textAlign = 'left';
  // 等級標籤
  ctx.font = `800 52px ${FONT}`; const lw = ctx.measureText(d.label).width;
  ctx.fillStyle = col + '1f'; rr(ctx, 120, y + 40, lw + 64, 96, 48); ctx.fill();
  ctx.fillStyle = col; ctx.textBaseline = 'middle'; ctx.fillText(d.label, 152, y + 90);
  ctx.fillStyle = '#475266'; ctx.font = `500 30px ${FONT}`;
  wrapText(ctx, d.advice, 560, 3).forEach((l, i) => ctx.fillText(l, 120, y + 180 + i * 44));
  y += 340;
  // 理由
  ctx.fillStyle = '#e8ebf0'; ctx.fillRect(120, y, W - 240, 2); y += 60;
  ctx.fillStyle = '#0b1220'; ctx.font = `700 32px ${FONT}`; ctx.fillText('為什麼？', 120, y); y += 56;
  ctx.font = `500 30px ${FONT}`;
  for (const r of d.reasons.slice(0, 3)) {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(132, y, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b1220';
    const ls = wrapText(ctx, r, W - 300, 2); ls.forEach((l, i) => ctx.fillText(l, 160, y + i * 42)); y += ls.length * 42 + 26;
    if (y > 1160) break;
  }
  // 頁尾
  ctx.fillStyle = '#0b1220'; ctx.font = `700 34px ${FONT}`; ctx.textBaseline = 'middle';
  ctx.fillText('有疑慮請撥 165 反詐騙專線', 80, 1270);
  ctx.fillStyle = '#0b9b6f'; ctx.font = `700 30px ${FONT}`; ctx.textAlign = 'right'; ctx.fillText('bosucall.sectools.tw', W - 80, 1270);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

/** 產生圖卡 → 系統分享（LINE 等）或預覽下載 */
export async function shareCard(data, url) {
  const blob = await makeCard(data);
  const file = new File([blob], 'bosucall.png', { type: 'image/png' });
  const src = URL.createObjectURL(blob);
  const s = sheet(`<div class="stack" style="--gap:14px">
    <div class="share-preview"><img src="${src}" alt="分享圖卡預覽"></div>
    <div class="grid g2" style="gap:10px">
      <button class="btn btn-brand" data-do-share>${icon('share')}分享圖片</button>
      <button class="btn btn-ghost" data-do-save>${icon('download')}存到手機</button>
    </div>
    <button class="btn btn-soft btn-block" data-do-link>${icon('link')}只分享連結</button>
    <p class="tiny faint center" style="margin:0">圖片在你的裝置上產生，不會上傳。</p></div>`, { title: '分享給家人', onClose: () => URL.revokeObjectURL(src) });
  $('[data-do-save]', s.el).onclick = () => download('bosucall.png', blob);
  $('[data-do-link]', s.el).onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: '無事Call 查詢結果', url }); } catch { /* 使用者取消 */ } } else { await navigator.clipboard?.writeText(url); toast('連結已複製'); }
  };
  $('[data-do-share]', s.el).onclick = async () => {
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: '無事Call 查詢結果', text: `${data.title}：${data.label}（${data.score}/100）\n${url}` }); } catch { /* 使用者取消 */ }
    } else { download('bosucall.png', blob); toast('已下載圖片，可以傳到 LINE'); }
  };
}
