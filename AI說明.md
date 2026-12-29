# 給 AI 的說明：怎麼維護和客製化這個工具

- **範本網址**：https://github.com/heavenlyfish/elliott-wave-support-resistance
- **範本成品**：https://heavenlyfish.github.io/elliott-wave-support-resistance/ （不確定畫面該長怎樣時，以它為準）
- 你手上的資料夾就是範本的完整副本，已經可以用。**工作是在它上面加功能，不是從零重寫。**

使用者可能沒有程式背景。說明要白話；需求不清楚就先問，一次問完；只是小細節（擺哪裡、多大、參數）沒說，就採市場最常見的做法，做完再告訴使用者你選了什麼。

## 不可違反
1. **不編造資料。** 抓不到就在畫面寫明原因，不能用假股價或舊股價代替。
2. **新功能優先寫在 `custom/`。** 這樣更新範本時不會被蓋掉。非改 `app/` 不可時，先告訴使用者以後更新要重新合併。
3. **`core/` 除非使用者要求改變計算規則，否則不要動。** 改了以後 `驗收/檢查.html` 會不通過，這是正常的提醒：要向使用者說明哪些數字變了、為什麼。
4. **雙擊 `index.html` 就要能用。** 只用一般 `<script src>`；不要用 `type="module"`、不要用 `fetch` 讀本機檔案、不要加需要安裝或編譯的東西。
5. 不要把 token、密碼寫進檔案。FinMind 原始資料不可存成檔案公開。
6. 不寫「建議買進／賣出」、勝率或保證獲利；只寫條件和價位。
7. 沒測過的要直說。

## 檔案分工
| 檔案 | 內容 |
|---|---|
| `index.html` | 頁面結構 |
| `custom/custom.js` | **自訂功能寫這裡**，最後載入 |
| `app/app.js` | 輸入、流程、自訂區塊的入口 |
| `app/chart1.js` | 支撐壓力圖、結論框、均線 |
| `app/chart2.js` | 波浪推演圖 |
| `app/style.css` | 樣式 |
| `core/data.js` | 抓資料、還原減資與分割、暫存 |
| `core/levels.js` | 支撐壓力計算 |
| `core/elliott.js` | 數浪與推演計算 |
| `vendor/` | Lightweight Charts 4.2.0，不要升級到 5.x（寫法不同） |
| `規格.md` | 函式用法、畫面規則、計算公式 |

流程：`StockData.load()` → `Levels.analyze()`、`Elliott.analyze()` → `ChartOne`、`ChartTwo` 畫圖 → `App.panels` 的自訂區塊。

## 加功能的方法
**A. 加一個區塊（最常用）**，寫在 `custom/custom.js`：
```js
App.addPanel('標題', async (el, {data, levels, wave}) => {
  // data.bars 是日 K（由舊到新、已還原）；levels 是支撐壓力；wave 是目前的數法，可能是 null
  el.textContent = '最近收盤 ' + data.bars.at(-1).c;
});
```
每次換股票都會重新執行。`await` 之後要先確認 `App.data === data`，避免把上一檔的結果畫到新的股票。

**B. 在主圖加線**：主圖每次換股票都會重建，所以也寫在 `addPanel` 裡，用 `ChartOne.chart.addLineSeries({...})`，資料格式是 `[{time:'2026-12-28', value:123}]`。

**C. 加新的支撐壓力依據**：要改 `core/levels.js` 的 `add(下緣, 上緣, 原因, 種類, 權重)`，屬於計算規則變更，見上方第 3 條。

**D. 加新資料**：FinMind 免費資料集用
`https://api.finmindtrade.com/api/v4/data?dataset=資料集&data_id=代號&start_date=YYYY-MM-DD`
（清單：https://finmind.github.io/ ）。動工前先實際打一次，確認：免費版能用（付費的會回 400）、瀏覽器能直接讀。證交所多數網址可以從瀏覽器讀，櫃買中心不行。免費次數用完時，瀏覽器只會顯示連線失敗，不會顯示原因；測試中突然全部讀不到，先等一小時，不要改程式。遇到不能讀的來源，請使用者選擇手動填入或放棄，不要改用來路不明的轉接服務。每小時約 300 次，資料要暫存，不要一次抓全市場。

**E. 記住使用者設定**：用 `localStorage`，名稱以 `custom-` 開頭，存取都要包 `try/catch`。

**已知做不到（沒有免費來源）**：券商分點、盤中即時報價。

## 常見需求的做法
- KD、RSI、MACD、布林通道：A＋另開一個 Lightweight Charts 小圖，用 `data.bars` 計算。資料已還原減資，不用再處理。參數採常見值：RSI 14 日（Wilder 平滑，參考線 30／70）、KD 9-3-3、MACD 12-26-9、布林 20 日 2 倍標準差。
- 自選股清單：A＋E，點代號時呼叫 `App.load('2330')`。
- 換顏色或深色模式：改 `app/style.css`；圖上的顏色在 `app/chart1.js`、`app/chart2.js` 開頭。
- 月營收：D，資料集 `TaiwanStockMonthRevenue`。

## 做完一定要驗收
1. 雙擊 `驗收/檢查.html` 要顯示「全部通過」（確認計算沒被改壞）。
2. 至少看 5 檔：`index.html?id=4174`、2330、8932（做過分割）、1101，再加一檔新股。
3. 寬 1280 和手機寬 390 都沒有橫向捲動、文字重疊、`undefined`、`NaN`。
4. 沒有瀏覽器工具時，用電腦裡的 Chrome 在背景截圖，不用安裝任何東西：

macOS
```
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --user-data-dir="/tmp/wave-test" --hide-scrollbars --window-size=1280,4000 --virtual-time-budget=20000 --screenshot="/tmp/wave.png" "file:///完整路徑/index.html?id=4174"
```
Windows（PowerShell）
```
& "C:\Program Files\Google\Chrome\Application\chrome.exe" --headless=new --disable-gpu --user-data-dir="$env:TEMP\wave-test" --hide-scrollbars --window-size=1280,4000 --virtual-time-budget=20000 --screenshot="$env:TEMP\wave.png" "file:///C:/完整路徑/index.html?id=4174"
```
   - 路徑有中文或空格要先做網址編碼。把 `--screenshot=...` 換成 `--dump-dom` 會印出頁面內容。
   - 固定用同一個 `--user-data-dir`，才會沿用暫存，不會很快用完免費次數。
   - 背景視窗最窄約 500px；要看 390px，另做一個暫時的頁面，用寬 390 的 iframe 載入，測完刪掉。
5. 你的執行環境不能連網時：先用人工數列檢查計算和版面，但要標明「不是真實行情」，測完刪掉；再請使用者開啟 `驗收/檢查.html` 確認。
6. 還是看不到畫面，就請使用者開啟並貼截圖；沒看過畫面的項目要列出來，不能說已通過。

## 更新範本、放上網路
- **拿新版範本**：從範本網址重新下載，用新檔案覆蓋，但保留自己的 `custom/`，再驗收一次。
- **放上自己的網址**：在範本頁按「Use this template」建立自己的公開專案，到 Settings → Pages，選 `main` 分支的根目錄。上傳前確認沒有 token 或個人資料，並先取得使用者同意。
