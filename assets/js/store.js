// 本機儲存：所有個人資料只存在使用者自己的瀏覽器（localStorage），不上傳。
const NS = 'bsc:';
export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(NS + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* 隱私模式或空間不足 */ } },
  del(k) { localStorage.removeItem(NS + k); },
  /** 匯出全部本機資料（備份／換手機） */
  dump() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(NS)) out[k.slice(NS.length)] = this.get(k.slice(NS.length));
    }
    return out;
  },
  restore(obj) { Object.entries(obj || {}).forEach(([k, v]) => this.set(k, v)); },
  clear() { Object.keys(localStorage).filter((k) => k.startsWith(NS)).forEach((k) => localStorage.removeItem(k)); },
};

/** 查詢紀錄：type = phone | url | line | message */
export function pushHistory(item) {
  const id = item.type + ':' + item.key;
  const h = store.get('history', []).filter((x) => (x.type || 'phone') + ':' + x.key !== id);
  h.unshift({ ...item, t: Date.now() });
  store.set('history', h.slice(0, 50));
}

export const settings = {
  get() { return store.get('settings', { theme: 'system', elder: false }); },
  set(patch) { const s = { ...this.get(), ...patch }; store.set('settings', s); applySettings(s); return s; },
};

export function applySettings(s = settings.get()) {
  const root = document.documentElement;
  const dark = s.theme === 'dark' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  if (s.elder) root.dataset.elder = ''; else delete root.dataset.elder;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#080a0e' : '#f6f7f9';
}
