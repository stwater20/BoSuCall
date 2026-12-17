# BoSuCall 不速Call

**網頁版來電風險查詢**：不用裝 App、不上傳通訊錄、每一分都講理由。

🔗 線上版：https://stwater20.github.io/BoSuCall/

## 功能

- **號碼風險分析**：台灣電信編碼規則引擎（市話區碼、09 手機、0800、070 VoIP、020X 付費語音）＋國碼風險表＋未分配國碼／格式竄改偵測。沒人回報過的號碼也能判斷。
- **可解釋分數**：逐條列出加減分原因。
- **簡訊／網址照妖鏡**：16 類台灣常見詐騙話術、短網址、假冒品牌網域、Punycode、假 gov 網域。
- **透明社群回報**：回報存在本機，也可送到 GitHub Issue 公開審核；加上 `verified` 標籤後自動彙整進 `data/reports.json`。
- **封鎖名單匯出**：vCard／CSV，匯入手機即可封鎖。
- **政府開放資料**：每日同步警政署「遭停止解析涉詐網站」與「165 詐騙闢謠」（data.gov.tw），網址命中即判定涉詐。
- **PWA**：可加到主畫面、離線可用、支援從其他 App 分享號碼進來。
- **隱私**：純靜態網站，所有分析在瀏覽器完成，無追蹤器、無第三方廣告。

競品分析與商業模式：[docs/competitive-analysis.md](docs/competitive-analysis.md)

## 開發

```bash
npm run dev     # http://localhost:8000
npm test        # 單元測試（Node 20+）
```

不需要任何建置工具，原生 ES Modules。

## 架構

```
index.html              單頁應用外殼
assets/js/numbering.js  號碼解析（台灣編碼計畫、國碼表）
assets/js/engine.js     可解釋風險評分
assets/js/scan.js       簡訊／網址分析
assets/js/app.js        路由與 UI
data/known.json         已查核官方號碼
data/reports.json       社群回報（自動產生）
scripts/build-reports.mjs  GitHub Issues → reports.json
scripts/fetch-gov.mjs      data.gov.tw → data/gov-*.json
.github/workflows/pages.yml 部署 GitHub Pages（push、verified 標籤變動、每日）
```

## 社群回報審核流程

1. 使用者在網站回報 → 開啟預填的 GitHub Issue（標籤 `report`）。
2. 維護者確認後加上 `verified` 標籤。
3. Actions 自動重建 `reports.json` 並重新部署。

## 免責聲明

風險分數僅供參考，不代表對任何號碼持有人的指控。來電顯示可被竄改，請以 [165 反詐騙專線](https://165dashboard.tw/) 查證為準。

---

🧰 更多免費資安工具：[sectools.tw](https://sectools.tw/?utm_source=bosucall&utm_medium=referral&utm_campaign=github_readme)
