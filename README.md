# Elliott Wave & Support/Resistance Chart
**台股艾略特波浪與支撐壓力圖**

輸入任何一檔台股上市或上櫃個股，自動畫出支撐壓力和艾略特波浪推演。

**直接使用：https://heavenlyfish.github.io/elliott-wave-support-resistance/**

電腦、手機都能開，不用安裝、不用註冊。

![支撐壓力](畫面/1_支撐壓力圖.png)
![波浪推演](畫面/2_波浪推演圖.png)

## 想改成自己的版本
1. 按本頁的 **Code → Download ZIP**，解壓縮。雙擊 `index.html` 就能在自己電腦上使用，Windows、macOS 都可以。
2. 用能讀寫檔案的 AI（Claude Code、Codex、Cursor 等）打開這個資料夾，貼上這段話，把最後一行換成你想要的功能：

> 請先讀完 `AI說明.md`，再幫我客製化這個工具。用繁體中文、不用技術術語跟我說明。
> 我想要的功能是：（例如：加上 KD 指標、做一份自選股清單）

## 使用前要知道
- 股價來自 [FinMind](https://finmindtrade.com/) 免費服務，由你的瀏覽器直接讀取。**限非商業用途，不可轉發原始資料。** 每小時約可查 300 次，看一檔約用 4 次。
- 股價約 17:30、投信外資約 20:00 後更新。
- 上櫃的處置期間要自己查詢後填入，因為櫃買中心不開放網頁直接讀取。
- 價位和波浪由固定規則算出，同一段走勢常有好幾種數法。這是輔助工具，不是預測，也不是投資建議。

圖表使用 [TradingView Lightweight Charts](https://www.tradingview.com/)（Apache 2.0）。
