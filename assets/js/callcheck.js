// 「他說了什麼？」——依對方在電話裡說的話判斷，不需要號碼、也不需要資料庫。
// 規則整理自內政部警政署刑事警察局與 165 公開宣導的常見話術。

/** stop：只要出現就是詐騙；warn：正常來電也可能說，但必須掛斷後自己查證 */
export const CALL_GROUPS = [
  { id: 'who', title: '他說他是…', items: [
    { id: 'police', t: '警察、檢察官、法院', lv: 'warn', guide: 'police', why: '檢警不會用電話、LINE 或視訊辦案、做筆錄。' },
    { id: 'bank', t: '銀行、信用卡公司', lv: 'warn', guide: 'phishing', why: '銀行來電可以掛斷，再打卡片背面的電話確認。' },
    { id: 'shop', t: '購物網站客服', lv: 'warn', guide: 'installment', why: '電商客服不會打電話要你處理付款設定。' },
    { id: 'gov', t: '健保署、電信公司等單位', lv: 'warn', guide: 'police', why: '常見開場是「證件被冒用」，接著轉接給假警察。' },
    { id: 'kin', t: '親友，說換了新號碼', lv: 'warn', guide: 'family', why: '先掛斷，打他原本的號碼確認。' },
  ] },
  { id: 'say', title: '他說…', items: [
    { id: 'hold', t: '「別掛電話，我幫你轉接 165／警察」', lv: 'stop', guide: 'police', why: '轉過去的還是同一夥人。真的 165 只能由你自己掛斷後撥打。' },
    { id: 'case', t: '「你涉及洗錢」「證件被冒用」', lv: 'stop', guide: 'police', why: '這是假檢警的標準開場。' },
    { id: 'secret', t: '「偵查不公開，不能告訴家人」', lv: 'stop', guide: 'police', why: '要你保密，是怕家人或行員拆穿。' },
    { id: 'order', t: '「訂單設錯，會重複扣款」', lv: 'stop', guide: 'installment', why: '這是解除分期詐騙。付款設定不需要你操作任何東西來「解除」。' },
    { id: 'profit', t: '「保證獲利」「老師帶你操作」', lv: 'stop', guide: 'invest', why: '沒有保證獲利的投資。' },
    { id: 'urgent', t: '「家人出事了，急需用錢」', lv: 'warn', guide: 'deepfake', why: '聲音可以用 AI 模仿。先掛斷，直接打給那位家人。' },
  ] },
  { id: 'ask', title: '他要我…', items: [
    { id: 'atm', t: '操作 ATM 或網路銀行', lv: 'stop', guide: 'installment', why: 'ATM 只能提款、存款、轉帳，沒有「解除設定」或「退款」功能。' },
    { id: 'otp', t: '唸出簡訊驗證碼', lv: 'stop', guide: 'phishing', why: '驗證碼等於你的簽名，任何客服都不會問。' },
    { id: 'transfer', t: '匯款到「安全帳戶」或面交現金', lv: 'stop', guide: 'police', why: '政府和銀行都沒有「監管帳戶」這種東西。' },
    { id: 'card', t: '交出存摺、提款卡或密碼', lv: 'stop', guide: 'job', why: '交出去就會變成人頭帳戶，你也會有刑責風險。' },
    { id: 'points', t: '買遊戲點數、禮物卡', lv: 'stop', guide: 'game', why: '正常單位不會用點數收款。' },
    { id: 'app', t: '下載 App 或分享手機畫面', lv: 'stop', guide: 'phishing', why: '這會讓對方看到或操作你的網銀。' },
    { id: 'line', t: '加 LINE 繼續談', lv: 'warn', guide: 'invest', why: '換到 LINE 是為了避開電話紀錄，再傳假文件給你看。' },
    { id: 'id', t: '提供身分證字號或卡號', lv: 'warn', guide: 'phishing', why: '真的客服會核對資料，但應該由你打過去時才提供。' },
  ] },
];
export const CALL_ITEMS = CALL_GROUPS.flatMap((g) => g.items);

/** @param {string[]} ids 勾選的項目 */
export function judgeCall(ids = []) {
  const picked = CALL_ITEMS.filter((x) => ids.includes(x.id));
  if (!picked.length) return null;
  const stops = picked.filter((x) => x.lv === 'stop');
  const claims = picked.filter((x) => CALL_GROUPS[0].items.includes(x));
  // 只有「自稱身分」不足以斷定；自稱之外再有一個警訊就是高度可疑
  const level = stops.length ? 'danger' : picked.length > claims.length || claims.length > 1 ? 'warn' : 'caution';
  const text = {
    danger: { label: '這是詐騙', say: '現在就掛斷。', advice: '不用道歉、不用解釋。掛斷後不要回撥這支號碼。' },
    warn: { label: '高度可疑', say: '先掛斷，再自己打回去查證。', advice: '不要用對方給的電話，自己查官方號碼。真的有事，掛斷也不會有損失。' },
    caution: { label: '還不能確定', say: '先別給資料，掛斷後自己查證。', advice: '身分很容易假冒。再看看他說了什麼、要你做什麼。' },
  }[level];
  const main = stops[0] || picked.at(-1);
  return { level, ...text, picked: [...stops, ...picked.filter((x) => x.lv !== 'stop')], guide: main.guide };
}
