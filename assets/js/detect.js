// 判斷使用者貼進來的是「電話、網址、LINE ID 還是一段訊息」——首頁只需要一個輸入框。
import { sanitize, toKey } from './numbering.js';
import { normalizeLineId } from './scan.js';

const URL_RE = /^(?:https?:\/\/)?(?:[a-z0-9¡-￿-]+\.)+[a-z¡-￿]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;
const PHONE_RE = /^[+＋(（]?[\d０-９][\d０-９\s().（）\-–—]{1,24}$/;

/** @returns {{type:'empty'|'phone'|'url'|'line'|'message', value:string}} */
export function detect(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return { type: 'empty', value: '' };
  const oneToken = !/\s/.test(s);
  if (/line\.me\/(?:R\/)?ti\/p\//i.test(s) && oneToken) return { type: 'line', value: normalizeLineId(s) };
  if (/^line\s*(id)?\s*[:：]/i.test(s) && s.length < 40) return { type: 'line', value: normalizeLineId(s) };
  if (/^@[\w.\-]{2,30}$/.test(s)) return { type: 'line', value: normalizeLineId(s) };
  if (PHONE_RE.test(s)) {
    const d = sanitize(s);
    if (d.replace('+', '').length >= 3) return { type: 'phone', value: d };
  }
  if (oneToken && URL_RE.test(s) && /[a-z¡-￿]/i.test(s.split(/[/?#]/)[0].split('.').pop())) {
    if (!/^[\d.]+$/.test(s.split(/[/?#:]/)[0]) || /^https?:/i.test(s)) return { type: 'url', value: s };
  }
  if (/^https?:\/\/\d{1,3}(\.\d{1,3}){3}/.test(s) && oneToken) return { type: 'url', value: s };
  if (oneToken && /^[a-z0-9._\-]{4,20}$/i.test(s) && /[a-z]/i.test(s)) return { type: 'line', value: normalizeLineId(s) };
  return { type: 'message', value: s };
}

/** 主機名稱（去掉 www.），解析失敗回傳 null */
export function hostOfUrl(raw) {
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : 'http://' + raw);
    return u.hostname.toLowerCase().replace(/^www\./, '') || null;
  } catch { return null; }
}

/** 社群回報用的資料庫 key：電話 → E.164；網址 → url:主機；LINE → line:id */
export function reportKey(raw) {
  const s = String(raw ?? '').trim();
  if (/^url:/i.test(s)) return 'url:' + (hostOfUrl(s.slice(4)) || '');
  if (/^line:/i.test(s)) return 'line:' + normalizeLineId(s.slice(5));
  const d = detect(s);
  if (d.type === 'phone') { const k = toKey(d.value); return k && k !== '+' ? k : null; }
  if (d.type === 'url') { const h = hostOfUrl(d.value); return h ? 'url:' + h : null; }
  if (d.type === 'line') return d.value ? 'line:' + d.value : null;
  return null;
}
