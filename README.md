# 無事Call（BoSuCall）

**接之前，先問無事Call。** 免費的網頁版防詐工具：陌生來電、可疑簡訊、詐騙網址、LINE ID，三秒看懂風險。不用裝 App、不用註冊、不上傳通訊錄。

🌐 https://bosucall.sectools.tw

名字取自台語「無事」（bô-sū）：平安無事。

## 功能

| | |
|---|---|
| **一個輸入框查全部** | 自動辨識電話、網址、LINE ID 或整段訊息；支援貼上、掃 QR code、從其他 App 分享進來（PWA share target）。 |
| **電話風險分析** | 台灣電信編碼規則（市話區碼、09 手機、0800、070 VoIP、020X 付費語音）＋國碼風險表＋未分配國碼／格式竄改偵測。沒人回報過的號碼也能判斷。 |
| **網址檢查** | 比對警政署 10 萬筆以上涉詐網域；偵測短網址、假冒品牌、Punycode、假 gov 網域，並拆解出「真正的網域」。 |
| **他說了什麼？** | 講電話時勾選對方說的話，馬上知道該不該掛斷。不需要號碼資料。 |
| **簡訊／訊息照妖鏡** | 19 類台灣常見詐騙話術，直接在原文上標出可疑字句。可一起輸入寄件號碼，比對政府 111、金融業 68 開頭的專屬代碼。 |
| **LINE ID 檢查** | 投資群、假客服、假冒官方帳號等命名特徵。 |
| **可解釋分數** | 每一分都列出原因，不是黑箱。 |
| **詐騙情報中心** | 每月涉詐網站數、假冒產業、常用網域後綴、165 闢謠（資料每日同步）。 |
| **手法圖鑑／小測驗** | 16 種常見詐騙的台詞、破綻與處理方式；10 題情境測驗。 |
| **被騙了怎麼辦** | 依情況（已匯款、給了驗證碼、點了連結、裝了 App、接到電話）給出止血步驟與專線。 |
| **分享給家人** | 一鍵產生結果圖卡（在裝置上產生，不上傳）。 |
| **我的** | 查詢紀錄、封鎖名單（匯出 vCard／CSV）、回報、備份還原，全部只存在這台裝置。 |
| **手機優先** | 底部分頁列、長輩模式（大字大按鈕）、深色模式、可加到主畫面離線使用。 |

## 資料來源

- 內政部警政署 165 反詐騙諮詢專線「遭停止解析涉詐網站」：[data.gov.tw/dataset/176455](https://data.gov.tw/dataset/176455)
- 165 詐騙闢謠專區：[data.gov.tw/dataset/38262](https://data.gov.tw/dataset/38262)
- 社群回報：GitHub Issues，維護者加上 `verified` 標籤後才會收錄。

政府沒有公開「詐騙電話號碼」資料集，涉詐 LINE ID 資料集（78432）也已下架，所以電話與 LINE 以規則判斷加上社群回報為主。

競品分析、優勢與 SEO 策略：[docs/competitive-analysis.md](docs/competitive-analysis.md)

## 開發

```bash
npm run dev       # 開發：http://localhost:8000（任何路徑都回到 App，模擬 GitHub Pages）
npm run preview   # 產生正式版（含預先產生的 SEO 頁面）到 _site/ 並啟動
npm test          # 單元測試（Node 20+）
```

不需要打包工具，原生 ES Modules。部署時 `scripts/prerender.mjs` 會在 Node 裡執行同一份頁面程式，替每個內容頁產生完整 HTML。

## 網址與 SEO

| 網址 | 內容 | 搜尋引擎 |
|---|---|---|
| `/`、`/intel/`、`/guide/`、`/guide/<手法>/`、`/help/`、`/help/<情況>/`、`/call/`、`/msg/`、`/quiz/`、`/howto/`、`/batch/`、`/about/` | 部署時預先產生 HTML（獨立標題、描述、canonical、OG、結構化資料） | 收錄，列在 sitemap.xml |
| `/n/#<電話>`、`/u/#<網址>`、`/line/#<ID>`、`/report/#<對象>`、`/my/` | 一個共用外殼，內容在瀏覽器產生 | noindex |

**查詢內容不進網址列**：內容放在 `#` 後面，頁面一載入就由 `index.html` 的第一段程式收進 `history.state`，網址列只剩 `/n/`。實測 GA4 會送出頁面標題、AdSense 會送出包含 `#` 的完整網址，所以兩者都要處理：私人查詢的標題也不含號碼。新增頁面時請用 `resultHref()` 產生連結，不要把查詢內容寫進路徑或標題。

舊的 `/n/<電話>`、`/?n=`、`#/…` 網址會自動轉成新網址。

## 架構

```
index.html                 單頁應用外殼（CSP、SEO、JSON-LD）
assets/css/style.css       設計系統（淺色／深色、長輩模式、手機版）
assets/js/app.js           hash 路由、View Transitions、PWA、分享目標
assets/js/checker.js       智慧輸入框（自動辨識、QR 掃描）
assets/js/detect.js        輸入類型判斷、回報 key
assets/js/numbering.js     號碼解析（台灣編碼計畫、國碼表）
assets/js/engine.js        電話可解釋風險評分
assets/js/callcheck.js     「他說了什麼？」判斷規則
assets/js/scan.js          簡訊／網址／LINE ID 分析、政府資料分片查詢
assets/js/data.js          資料載入（只抓需要的分片）
assets/js/views/*.js       各頁面（首頁、查詢結果、情報、圖鑑、我的）
data/gov/d/xx.json         涉詐網域，依 FNV-1a 雜湊分成 256 片（每片約 18KB）
data/gov/meta.json         統計數字（情報頁使用）
data/gov-rumors.json       165 闢謠
data/known.json            已查核官方號碼
data/reports.json          社群回報（自動產生）
scripts/fetch-gov.mjs      data.gov.tw → data/gov/
scripts/build-reports.mjs  verified Issues → reports.json
scripts/prerender.mjs      產生內容頁 HTML、404.html、sitemap.xml
scripts/serve.py           本機開發伺服器
.github/workflows/pages.yml  測試 → 同步資料 → 部署 GitHub Pages
```

## 部署

GitHub Pages（Actions 部署）＋自訂網域 `bosucall.sectools.tw`（Cloudflare DNS：`bosucall` CNAME `stwater20.github.io`）。

`pages.yml` 會在 push 到 `main`、每天排程、Issue 加上 `verified` 標籤時執行：跑測試 → 同步政府資料與社群回報並 commit → 預先產生頁面 → 部署。

## 社群回報審核流程

1. 使用者在網站回報 → 開啟預填的 GitHub Issue（標籤 `report`）。
2. 維護者確認後加上 `verified` 標籤。
3. Actions 自動重建 `reports.json` 並重新部署。

## 隱私

純靜態網站，所有分析在瀏覽器完成。沒有帳號；查詢紀錄只存在你的裝置。網站以 Google 廣告維持營運，流量統計與廣告由 Cloudflare 在邊緣注入（因此 CSP 允許 https 外部腳本）。

## 免責聲明

風險分數僅供參考，不代表對任何號碼、網站或帳號持有人的指控。來電顯示可被竄改，請以 [165 反詐騙專線](https://165dashboard.tw/) 查證為準。

---

🧰 更多免費資安工具：[sectools.tw](https://sectools.tw/?utm_source=bosucall&utm_medium=referral&utm_campaign=github_readme)
