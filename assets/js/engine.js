// BoSuCall — 可解釋的風險評分引擎
// 原則：每一分都要有理由；沒有資料就說沒有資料，絕不灌假「查詢次數」。

import { parseNumber, toKey } from './numbering.js';

export const CATEGORIES = {
  scam_police: '假冒公檢法',
  scam_shopping: '假網購／解除分期',
  scam_invest: '假投資',
  scam_family: '假親友借錢',
  scam_bank: '假冒銀行／客服',
  scam_job: '求職詐騙／人頭帳戶',
  scam_romance: '假交友',
  scam_other: '其他詐騙',
  wangiri: '一響即掛（誘騙回撥）',
  telemarketing: '電話行銷／推銷',
  debt: '催收',
  survey: '民調／問卷',
  robocall: '語音機器人',
  harassment: '騷擾',
  delivery: '物流／外送',
  business: '一般商家',
  safe: '安全／認識的號碼',
};

const SCAM_CATS = new Set(Object.keys(CATEGORIES).filter((k) => k.startsWith('scam_') || k === 'wangiri'));

export function verdictOf(score) {
  if (score >= 80) return { level: 'danger', label: '極高風險', say: '不要接，也不要回撥。', advice: '若已通話並被要求操作 ATM、網銀或給驗證碼，立刻掛斷並撥打 165。' };
  if (score >= 55) return { level: 'warn', label: '高風險', say: '先不要接。', advice: '若接聽，絕不提供個資、驗證碼，也不要依指示操作任何轉帳。' };
  if (score >= 30) return { level: 'caution', label: '需留意', say: '可以接，但別急著給資料。', advice: '可能是推銷或陌生來電。接聽時先問清楚對方身分，再自行用官方管道回撥確認。' };
  if (score >= 10) return { level: 'neutral', label: '資訊不足', say: '看不出問題，但也不能保證安全。', advice: '陌生號碼建議「一聽、二掛、三查證」。' };
  return { level: 'safe', label: '低風險', say: '看起來是正常號碼。', advice: '仍要注意：來電顯示可以被竄改，只要對方要求轉帳就掛斷。' };
}

/**
 * @param {string} raw 使用者輸入
 * @param {{known:object, reports:object, local:object[]}} db
 */
export function analyze(raw, db) {
  const p = parseNumber(raw);
  const key = toKey(raw);
  const signals = []; // {delta, text, kind:'risk'|'safe'|'info'}
  let score = 15; // 陌生號碼的基準

  const add = (delta, text, kind) => { score += delta; signals.push({ delta, text, kind: kind || (delta > 0 ? 'risk' : delta < 0 ? 'safe' : 'info') }); };

  // 1. 官方 / 已驗證名單
  const known = db.known?.[key];
  if (known) {
    if (known.verified) add(-60, `已驗證：${known.name}（${known.source || 'BoSuCall 人工查核'}）`, 'safe');
    if (known.warning) add(0, known.warning, 'info');
  }

  // 2. 格式本身
  if (!p.valid) add(25, '號碼格式不合法：真實電信網路不會發出這種號碼，極可能是竄改的來電顯示');
  p.issues.forEach((t) => add(p.kind === 'unassigned' ? 0 : 5, t, 'risk'));

  switch (p.kind) {
    case 'unassigned': add(60, '使用不存在的國碼 → 來電顯示被竄改'); break;
    case 'emergency': add(-40, `緊急服務號碼：${p.name}`, 'safe');
      add(0, '注意：真的 110/119 不會打來要求你轉帳或提供帳戶', 'info'); break;
    case 'gov': add(-30, `政府服務短碼：${p.name}`, 'safe');
      if (key === '165') add(0, '165 是「你打過去」的專線。若有人自稱 165 打來並要求轉帳、監管帳戶，就是詐騙', 'info'); break;
    case 'smscode': add(0, `${p.kindLabel}${p.name === '金融機構' || p.name === '政府機關' ? '' : `，代碼對應${p.name}`}`, 'info');
      add(0, '這種代碼只用來傳簡訊，不會打電話給你。如果是「來電」顯示這個號碼，就是竄改的', 'info');
      add(0, '寄件號碼仍可能被偽基地台冒用：簡訊要你點連結、輸入密碼或驗證碼時，改從官方 App 確認', 'info'); break;
    case 'premium': add(35, '020X 是付費語音號碼，回撥會被收取高額費用'); break;
    case 'voip': add(12, '070 網路電話申請門檻低、可跨境使用，是詐騙常用號段之一（但也有正常企業使用）'); break;
    case 'tollfree': add(-10, '0800/0809 免付費號碼多為企業客服，申請需公司資料', 'safe');
      add(0, '0800 通常只用於「客人打進去」，若 0800 主動打來推銷或要你操作 ATM，要特別小心', 'info'); break;
    case 'landline': add(0, `市話，地區：${p.region}`, 'info'); break;
    case 'mobile': add(0, '台灣行動電話門號（個人或企業皆有可能）', 'info'); break;
    case 'international': {
      add(20, '國際來電：台灣政府機關、警察、法院、銀行都「不會」用國際號碼打給你');
      const c = p.country;
      if (c) {
        const map = [0, 8, 20, 35];
        if (c.risk) add(map[c.risk], `${c.name}（+${p.cc}）${c.note ? '：' + c.note : '屬詐騙來電較常見的國碼'}`);
        else add(0, `來自 ${c.name}（+${p.cc}）`, 'info');
      } else add(10, '國碼不在常見名單中');
      break;
    }
    default: break;
  }
  if (p.shownAsIntl && p.scope === 'tw') add(5, '台灣號碼以「+886」國際格式顯示：可能經由國際線路轉接（部分詐騙會這樣偽裝）');

  // 3. 社群回報（雲端彙整 + 本機）
  const community = db.reports?.[key];
  const local = (db.local || []).filter((r) => r.key === key);
  const all = [...(community?.reports || []), ...local];
  const tally = {};
  all.forEach((r) => { tally[r.category] = (tally[r.category] || 0) + (r.weight || 1); });
  const total = Object.values(tally).reduce((a, b) => a + b, 0);
  if (total) {
    const scamVotes = Object.entries(tally).filter(([k]) => SCAM_CATS.has(k)).reduce((a, [, v]) => a + v, 0);
    const safeVotes = (tally.safe || 0) + (tally.business || 0) + (tally.delivery || 0);
    const nuisanceVotes = total - scamVotes - safeVotes;
    if (scamVotes) add(Math.min(55, 25 + scamVotes * 6), `${scamVotes} 則回報為詐騙類`);
    if (nuisanceVotes) add(Math.min(25, 8 + nuisanceVotes * 3), `${nuisanceVotes} 則回報為推銷／騷擾類`);
    if (safeVotes) add(-Math.min(30, safeVotes * 8), `${safeVotes} 則回報為正常商家／安全`, 'safe');
  } else if (!known) {
    add(0, '目前沒有任何社群回報。我們不會像某些網站一樣編造「已有 N 人查詢」', 'info');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
  return {
    parsed: p, key, score, verdict: verdictOf(score), signals, known,
    reports: all, tally, topCategory: top ? top[0] : null,
  };
}
