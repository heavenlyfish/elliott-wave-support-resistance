/* 你的自訂功能都寫在這裡。更新範本時，只要保留 custom/ 資料夾，功能就不會被蓋掉。
   怎麼寫請看 AI說明.md。把下面的範例取消註解，重新整理頁面就會看到。

App.addPanel('近 5 日成交', (el, {data}) => {
  const rows = data.bars.slice(-5).reverse();
  el.innerHTML = '<table><tr><th>日期</th><th>收盤</th><th>張數</th></tr>' +
    rows.map(b => `<tr><td>${b.t}</td><td>${b.c}</td><td>${Math.round(b.lots).toLocaleString()}</td></tr>`).join('') + '</table>';
});
*/
