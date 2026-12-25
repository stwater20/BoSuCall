// BoSuCall — 號碼解析：台灣電信編碼計畫 + 國際冠碼/國碼
// 純前端運算，號碼不會離開使用者的瀏覽器。

/** 台灣境內撥號的國際冠碼（00 + 電信業者代碼） */
const TW_IDD_PREFIXES = ['002', '005', '006', '007', '009', '012', '015', '016', '017', '018', '019', '00'];

/** 台灣市話區碼（長的放前面，才能做最長前綴比對） */
const TW_AREA_CODES = [
  { code: '0836', region: '連江縣（馬祖）', len: [5] },
  { code: '0826', region: '金門縣烏坵', len: [5] },
  { code: '082', region: '金門縣', len: [6] },
  { code: '089', region: '臺東縣', len: [6] },
  { code: '049', region: '南投縣', len: [7] },
  { code: '037', region: '苗栗縣', len: [6] },
  { code: '02', region: '臺北市／新北市／基隆市', len: [8] },
  { code: '03', region: '桃園市／新竹縣市／宜蘭縣／花蓮縣', len: [7] },
  { code: '04', region: '臺中市／彰化縣', len: [7, 8] },
  { code: '05', region: '嘉義縣市／雲林縣', len: [7] },
  { code: '06', region: '臺南市／澎湖縣', len: [7] },
  { code: '07', region: '高雄市', len: [7] },
  { code: '08', region: '屏東縣', len: [7] },
];

/** 特殊短碼（只收錄公開、常見的公共服務號碼） */
export const SHORT_CODES = {
  '110': { name: '警察局報案', type: 'emergency' },
  '112': { name: '行動電話緊急求救', type: 'emergency' },
  '119': { name: '消防救護', type: 'emergency' },
  '113': { name: '保護專線（家暴、性侵害、兒少保護）', type: 'gov' },
  '165': { name: '反詐騙諮詢專線（刑事警察局）', type: 'gov' },
  '1999': { name: '各縣市政府市民服務熱線', type: 'gov' },
  '1955': { name: '勞動部外籍勞工諮詢保護專線', type: 'gov' },
  '1957': { name: '衛福部福利諮詢專線', type: 'gov' },
  '1925': { name: '衛福部安心專線（心理諮詢）', type: 'gov' },
  '1922': { name: '疾管署防疫專線', type: 'gov' },
  '1950': { name: '行政院消費者服務專線', type: 'gov' },
  '1966': { name: '衛福部長照專線', type: 'gov' },
};

/**
 * 國碼表：name 中文名稱；risk 0~3 代表「來電給台灣用戶時常見詐騙/騷擾的程度」
 * 依公開新聞、165 宣導常見案例與國際 Wangiri（一響即掛）回撥詐騙通報整理，僅作為風險參考。
 */
export const COUNTRY_CODES = {
  '1': { name: '美國／加拿大', risk: 2, note: '165 宣導：詐騙集團常偽冒 +1 開頭號碼。' },
  '7': { name: '俄羅斯／哈薩克', risk: 1 },
  '20': { name: '埃及', risk: 1 },
  '27': { name: '南非', risk: 1 },
  '30': { name: '希臘', risk: 0 },
  '31': { name: '荷蘭', risk: 1 },
  '32': { name: '比利時', risk: 0 },
  '33': { name: '法國', risk: 1 },
  '34': { name: '西班牙', risk: 1 },
  '36': { name: '匈牙利', risk: 0 },
  '39': { name: '義大利', risk: 0 },
  '40': { name: '羅馬尼亞', risk: 1 },
  '41': { name: '瑞士', risk: 0 },
  '43': { name: '奧地利', risk: 0 },
  '44': { name: '英國', risk: 2, note: '常見偽冒國碼之一。' },
  '45': { name: '丹麥', risk: 0 },
  '46': { name: '瑞典', risk: 0 },
  '47': { name: '挪威', risk: 0 },
  '48': { name: '波蘭', risk: 0 },
  '49': { name: '德國', risk: 0 },
  '51': { name: '秘魯', risk: 1 },
  '52': { name: '墨西哥', risk: 1 },
  '55': { name: '巴西', risk: 1 },
  '56': { name: '智利', risk: 1 },
  '57': { name: '哥倫比亞', risk: 1 },
  '60': { name: '馬來西亞', risk: 2, note: '常見跨境詐騙來源之一。' },
  '61': { name: '澳洲', risk: 0 },
  '62': { name: '印尼', risk: 2 },
  '63': { name: '菲律賓', risk: 2, note: '常見跨境詐騙機房所在地之一。' },
  '64': { name: '紐西蘭', risk: 0 },
  '65': { name: '新加坡', risk: 1 },
  '66': { name: '泰國', risk: 2 },
  '81': { name: '日本', risk: 0 },
  '82': { name: '南韓', risk: 0 },
  '84': { name: '越南', risk: 2 },
  '86': { name: '中國大陸', risk: 2, note: '常見偽冒公檢法、客服之來源。' },
  '90': { name: '土耳其', risk: 1 },
  '91': { name: '印度', risk: 1 },
  '92': { name: '巴基斯坦', risk: 2 },
  '93': { name: '阿富汗', risk: 2 },
  '94': { name: '斯里蘭卡', risk: 1 },
  '95': { name: '緬甸', risk: 3, note: '緬北為已知大型詐騙園區所在地。' },
  '98': { name: '伊朗', risk: 2 },
  '212': { name: '摩洛哥', risk: 2 },
  '216': { name: '突尼西亞', risk: 3, note: 'Wangiri（一響即掛）回撥詐騙常見國碼。' },
  '222': { name: '茅利塔尼亞', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '224': { name: '幾內亞', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '225': { name: '象牙海岸', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '231': { name: '賴比瑞亞', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '232': { name: '獅子山', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '233': { name: '迦納', risk: 2 },
  '234': { name: '奈及利亞', risk: 2 },
  '243': { name: '剛果民主共和國', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '246': { name: '英屬印度洋領地（迪戈加西亞）', risk: 3, note: '高額回撥費率，Wangiri 常見。' },
  '247': { name: '阿森松島', risk: 3, note: '高額回撥費率，Wangiri 常見。' },
  '252': { name: '索馬利亞', risk: 3 },
  '257': { name: '蒲隆地', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '261': { name: '馬達加斯加', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '269': { name: '葛摩', risk: 3, note: 'Wangiri 回撥詐騙常見國碼。' },
  '355': { name: '阿爾巴尼亞', risk: 2 },
  '370': { name: '立陶宛', risk: 2 },
  '371': { name: '拉脫維亞', risk: 2 },
  '372': { name: '愛沙尼亞', risk: 1 },
  '373': { name: '摩爾多瓦', risk: 2 },
  '380': { name: '烏克蘭', risk: 1 },
  '381': { name: '塞爾維亞', risk: 2 },
  '852': { name: '香港', risk: 2, note: '常見偽冒客服、假檢警來源之一。' },
  '853': { name: '澳門', risk: 2 },
  '855': { name: '柬埔寨', risk: 3, note: '已知大型詐騙園區所在地。' },
  '856': { name: '寮國', risk: 3, note: '金三角特區為已知詐騙園區所在地。' },
  '870': { name: 'Inmarsat 衛星電話', risk: 3, note: '衛星電話回撥費率極高。' },
  '881': { name: '全球行動衛星系統', risk: 3, note: '衛星電話回撥費率極高。' },
  '882': { name: '國際網路（非地理）', risk: 3, note: '非地理號段，回撥費率高。' },
  '883': { name: '國際網路（非地理）', risk: 3, note: '非地理號段，回撥費率高。' },
  '886': { name: '台灣', risk: 0 },
  '960': { name: '馬爾地夫', risk: 2 },
  '966': { name: '沙烏地阿拉伯', risk: 1 },
  '971': { name: '阿聯酋', risk: 2 },
  '972': { name: '以色列', risk: 1 },
  '977': { name: '尼泊爾', risk: 1 },
  '992': { name: '塔吉克', risk: 2 },
  '995': { name: '喬治亞', risk: 2 },
};

/** 已知「不存在/未分配」但常被詐騙集團顯示在來電上的國碼前綴 */
export const UNASSIGNED_CC = ['422', '424', '425', '426', '427', '428', '429', '801', '802', '803', '804', '805', '806', '807', '809', '830', '831', '832', '833', '834', '835', '836', '837', '838', '839', '969', '978', '990', '997', '999'];

/** 金融機構代碼（常見銀行）→ 名稱，用來解讀 68 開頭的簡訊代碼 */
const BANKS = { '004': '臺灣銀行', '005': '土地銀行', '006': '合作金庫', '007': '第一銀行', '008': '華南銀行', '009': '彰化銀行', '012': '台北富邦', '013': '國泰世華', '017': '兆豐銀行', '050': '臺灣企銀', '700': '中華郵政', '803': '聯邦銀行', '805': '遠東銀行', '806': '元大銀行', '807': '永豐銀行', '808': '玉山銀行', '809': '凱基銀行', '810': '星展銀行', '812': '台新銀行', '822': '中國信託', '823': '將來銀行', '824': '連線銀行', '826': '樂天銀行' };
/** 官方專屬簡訊代碼；不是就回傳 null */
export function smsCode(raw) {
  const s = sanitize(raw);
  if (s === '111') return { type: 'gov', name: '政府機關', label: '政府專屬簡訊代碼' };
  const m = s.match(/^68(\d{3})\d?$/);
  return m ? { type: 'bank', name: BANKS[m[1]] || '金融機構', label: '金融業專屬簡訊代碼' } : null;
}

/** 只保留數字與開頭的 + */
export function sanitize(raw) {
  const s = String(raw || '').trim()
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/＋/g, '+');
  const plus = s.startsWith('+');
  const digits = s.replace(/\D/g, '');
  return plus ? '+' + digits : digits;
}

function formatTW(national) {
  // national 以 0 開頭
  if (/^09\d{8}$/.test(national)) return `${national.slice(0, 4)}-${national.slice(4, 7)}-${national.slice(7)}`;
  if (/^0(800|809)\d{6}$/.test(national)) return `${national.slice(0, 4)}-${national.slice(4, 7)}-${national.slice(7)}`;
  if (/^070\d{8}$/.test(national)) return `${national.slice(0, 3)}-${national.slice(3, 7)}-${national.slice(7)}`;
  if (/^020[0-9]\d{6}$/.test(national)) return `${national.slice(0, 4)}-${national.slice(4, 7)}-${national.slice(7)}`;
  const area = TW_AREA_CODES.find((a) => national.startsWith(a.code));
  if (area) {
    const rest = national.slice(area.code.length);
    const cut = rest.length === 8 ? 4 : rest.length - 4;
    return cut > 0 ? `(${area.code}) ${rest.slice(0, cut)}-${rest.slice(cut)}` : `(${area.code}) ${rest}`;
  }
  return national;
}

/**
 * 解析號碼，回傳結構化資訊。
 * @returns {{
 *  input:string, clean:string, valid:boolean, scope:'tw'|'intl'|'short'|'unknown',
 *  kind:string, kindLabel:string, region?:string, country?:object, cc?:string,
 *  e164?:string, national?:string, display:string, variants:string[], issues:string[]
 * }}
 */
export function parseNumber(raw) {
  const input = String(raw || '');
  let clean = sanitize(input);
  const out = { input, clean, valid: false, scope: 'unknown', kind: 'unknown', kindLabel: '無法辨識', display: clean, variants: [], issues: [] };
  if (!clean || clean === '+') { out.issues.push('沒有輸入任何數字'); return out; }

  // 在台灣撥國際：00X + 國碼 → 轉成 +
  if (!clean.startsWith('+')) {
    const idd = TW_IDD_PREFIXES.find((p) => clean.startsWith(p) && clean.length > p.length + 6);
    if (idd) { clean = '+' + clean.slice(idd.length); out.viaIDD = idd; }
  }

  // 國際格式
  if (clean.startsWith('+')) {
    const d = clean.slice(1);
    if (d.startsWith('886')) {
      let nat = d.slice(3);
      if (nat.startsWith('0')) { out.issues.push('+886 後面不應再接 0（常見於偽造顯示號碼）'); nat = nat.replace(/^0+/, ''); }
      const res = parseNumber('0' + nat);
      res.input = input;
      res.shownAsIntl = true;
      res.issues = [...out.issues, ...res.issues];
      return res;
    }
    for (const unassigned of UNASSIGNED_CC) {
      if (d.startsWith(unassigned)) {
        const rest = d.slice(unassigned.length);
        Object.assign(out, { scope: 'intl', kind: 'unassigned', kindLabel: '未分配／不存在的國碼', cc: unassigned, e164: clean, display: `+${unassigned} ${rest.replace(/(\d{3})(?=\d{4})/, '$1 ')}`.trim(), valid: false });
        out.issues.push(`+${unassigned} 不是任何國家實際使用的國碼，幾乎可以確定是竄改的來電顯示`);
        out.variants = [clean, '00' + d];
        return out;
      }
    }
    const cc = [3, 2, 1].map((n) => d.slice(0, n)).find((c) => COUNTRY_CODES[c]);
    if (cc) {
      const rest = d.slice(cc.length);
      Object.assign(out, {
        scope: 'intl', kind: 'international', kindLabel: '國際來電', cc, country: COUNTRY_CODES[cc],
        e164: clean, display: `+${cc} ${rest}`, valid: rest.length >= 4 && d.length <= 15,
      });
      if (d.length > 15) out.issues.push('超過國際電話 15 碼上限，不是合法號碼');
      if (rest.length < 4) out.issues.push('國碼後的號碼太短');
      out.variants = [clean, `+${cc} ${rest}`, '00' + d, '002' + d];
      return out;
    }
    Object.assign(out, { scope: 'intl', kind: 'international', kindLabel: '國際來電（國碼未收錄）', e164: clean, display: clean, valid: d.length >= 8 && d.length <= 15 });
    out.variants = [clean, '00' + d];
    return out;
  }

  // 官方簡訊代碼：111（政府）、68＋金融機構代碼（金融業）。只用來傳簡訊，不會打電話
  const sms = smsCode(clean);
  if (sms) return Object.assign(out, { scope: 'short', kind: 'smscode', kindLabel: sms.label, name: sms.name, valid: true, display: clean, variants: [clean] });

  // 短碼
  if (SHORT_CODES[clean]) {
    const sc = SHORT_CODES[clean];
    return Object.assign(out, { scope: 'short', kind: sc.type, kindLabel: sc.type === 'emergency' ? '緊急電話' : '政府服務短碼', name: sc.name, valid: true, display: clean, variants: [clean] });
  }
  if (/^1\d{2,4}$/.test(clean) && clean.length <= 5) {
    Object.assign(out, { scope: 'short', kind: 'shortcode', kindLabel: '特殊服務短碼', valid: true, display: clean, variants: [clean] });
    out.issues.push('短碼通常只用於「撥出」，若顯示在來電上而對方要求轉帳，請提高警覺');
    return out;
  }

  // 沒有 0 開頭但長度像手機（例如 912345678）
  if (/^9\d{8}$/.test(clean)) clean = '0' + clean;
  if (/^[2-8]\d{6,8}$/.test(clean)) {
    out.issues.push('沒有區碼，以下依「市話」推測');
  }

  const nat = clean;
  const e164 = nat.startsWith('0') ? '+886' + nat.slice(1) : null;
  out.national = nat;
  out.e164 = e164;
  out.scope = 'tw';
  out.display = formatTW(nat);

  if (/^09\d{8}$/.test(nat)) {
    Object.assign(out, { kind: 'mobile', kindLabel: '台灣行動電話', valid: true });
  } else if (/^0800\d{6}$/.test(nat)) {
    Object.assign(out, { kind: 'tollfree', kindLabel: '免付費電話（0800）', valid: true });
  } else if (/^0809\d{6}$/.test(nat)) {
    Object.assign(out, { kind: 'tollfree', kindLabel: '免付費電話（0809）', valid: true });
  } else if (/^070\d{8}$/.test(nat)) {
    Object.assign(out, { kind: 'voip', kindLabel: '網路電話（070 VoIP）', valid: true });
  } else if (/^020[0-9]\d{6}$/.test(nat)) {
    Object.assign(out, { kind: 'premium', kindLabel: '付費語音資訊（020X）', valid: true });
  } else if (/^0[2-8]/.test(nat)) {
    const area = TW_AREA_CODES.find((a) => nat.startsWith(a.code));
    if (area) {
      const restLen = nat.length - area.code.length;
      const ok = area.len.includes(restLen);
      Object.assign(out, { kind: 'landline', kindLabel: '台灣市話', region: area.region, valid: ok });
      if (!ok) out.issues.push(`${area.code} 區碼後應為 ${area.len.join(' 或 ')} 碼，這裡是 ${restLen} 碼`);
    }
  } else {
    out.issues.push('不符合台灣號碼格式');
  }

  if (e164) {
    const intlDigits = e164.slice(1);
    out.variants = [...new Set([nat, out.display.replace(/[()\s]/g, '').replace(/^(\d+)-/, '$1-'), out.display, e164, '+886 ' + nat.slice(1), intlDigits])];
  }
  return out;
}

/** 正規化成資料庫查詢用的 key（E.164 或短碼） */
export function toKey(raw) {
  const p = parseNumber(raw);
  return p.e164 || p.clean;
}

/** 號碼頁網址用的代稱：台灣號碼用國內格式、國際號碼用 00 開頭，避免網址裡出現 + 號 */
export function numberSlug(key) {
  const k = String(key || '');
  if (k.startsWith('+886')) return '0' + k.slice(4);
  if (k.startsWith('+')) return '00' + k.slice(1);
  return k;
}
