# MedStat Atlas

可完全離線使用的醫學統計、R 範例與分析流程速查網站。

## 開啟方式

1. 解壓縮整個資料夾。
2. 直接雙擊 `index.html`。
3. 不需要安裝 R、Node.js、網頁伺服器或任何套件。

請保留 `index.html`、`styles.css`、`data.js` 與 `app.js` 在同一個資料夾。

## 內建功能

- 依主題、套件或錯誤訊息搜尋。
- 分類篩選、收藏及深色模式。
- Cox、Fine–Gray、競爭風險 RSF、calibration、Brier score、ROC/AUC、GEE、meta-analysis、XGBoost/SHAP 與 R 常見錯誤。
- 可複製的 R 範例與分析檢查清單。
- 依結果型態切換的分析流程圖。
- β 與 SE 轉 exp(β) 及 95% CI 計算器。
- 每個主題的個人筆記與自訂主題。
- JSON 匯出／匯入備份。

## 資料儲存

收藏、筆記、檢查清單與自訂主題使用瀏覽器的 `localStorage` 儲存，只存在目前瀏覽器／裝置中。若要換電腦或備份，請使用網站右上角的「匯出資料」，再於另一個瀏覽器使用「匯入備份」。

## 擴充方式

- 一般使用者：在網站右上角選擇「新增主題」。
- 熟悉程式者：依照 `data.js` 既有格式新增 topic 或 workflow。

網站沒有引用 CDN、線上字型、分析追蹤或遠端 API；開啟後不需要網路連線。
