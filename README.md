# 氣體洩漏資訊查詢（獨立單檔網頁）

來源：原 LYWU 入口主線 705866f6d8a887d301d3ecd13ff5c8558a97aa25 的 gas-leak-response-app/index.single.html。保留原自含 HTML、同網站來源 LocalStorage/IndexedDB、資料查詢、欄位、照片、匯入/匯出與手動確認後還原預設。原先已公開且經使用者確認可公開的完整預設資料原樣移植：35 筆、9 紙帶對照、6 偵測器、26 非空備註及6原圖；PRESET exact SHA256 7ef66ba7e628f8194d452d0abccd84377529b86f6f90cb5ffad23fb2198c744d。無額外資料來源，沒有新增實際個人或公司作業紀錄。新裝置可直接使用內嵌預設；優先讀取既有同源儲存，不會在開啟時自動覆寫或清空。本工具內容是查詢資料介面，不提供安全核准或事故處置作業指引。

獨立單檔為 site/index.html，無需另行模型或遠端資料下載。部署目標 GitHub Pages，最新 PR 全部必要 CI 和實際發布驗收後啟用；原入口目前保留。網頁操作圖文 SOP 位於 site/sop/，現行公開 SOP 圖示採用實際已核准公開預設；下列早期合成測試紀錄僅為歷史回歸，不是現行圖示來源。

完整預設移植後桌面實際合成圖來源：GitHub Actions 52093277402（原資料完整查詢通過）。

Mobile real iPhone 13 viewport WebKit 26.0 synthetic captures: Actions run 52094091925, head 5644ec4059ce3ad832a2e547b2b711a11e879fc6, artifact 17969942743 ZIP SHA256 89dfcceba8a9dcd9a7d1a72482771d1a9ef52cbd7c522c5ee27b1513e557d427. Desktop/mobile red boxes are CSS overlays on unmodified actual PNGs.

圖文 SOP：原始桌面與手機合成實測 PNG 不變；以實際截圖像素範圍裁切並以 5px 紅框標註各自操作項目。電腦操作／手機操作直接顯示，手機 375、390、430px 寬度以實際 WebKit 驗證裁切、紅框位置、厚度、可讀尺寸和整頁無橫向溢出；完整原圖可另開。

手機相容性驗收：實際 Playwright iPhone WebKit 與 Android Pixel Chromium 模擬裝置，沿用完整操作測試，另外在 320、375、390、430px 直向及 844×390 橫向實際操作，確認頁面、對話框、圖片或表格內部捲動；清楚區分裝置模擬與實體手機。

手機 Safari 相容性使用 Playwright 1.58.2 WebKit、macOS Intel hosted runner 與 iPhone 13 模擬視窗，並非實體手機。原 ARM runner 排隊後取消（run 52101903032，0 steps）；保留全部原有查詢、匯入/匯出、離線、資料、responsive、CSP 圖文測試。
