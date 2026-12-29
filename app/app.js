(function(){
'use strict';
const $=id=>document.getElementById(id),params=new URLSearchParams(location.search);let request=0;
async function timed(task){let timer;try{return await Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('讀取資料等候過久，請檢查網路或稍後再試。')),30000);})]);}finally{clearTimeout(timer);}}
window.App={data:null,levels:null,panels:[],
 // 自訂區塊：custom/custom.js 用 App.addPanel('標題',(容器,{data,levels,wave})=>{...}) 加在頁面下方；單一區塊出錯不影響其他畫面。
 addPanel(title,render){App.panels.push({title,render});if(App.data)App.renderPanels();},
 async renderPanels(){
  const box=$('custom'),data=App.data;box.replaceChildren();
  for(const p of App.panels){const sec=document.createElement('section'),h=document.createElement('h2'),el=document.createElement('div');sec.className='panel';h.textContent=p.title;sec.append(h,el);box.append(sec);
   try{await p.render(el,{data,levels:App.levels,wave:ChartTwo.current});}catch(e){el.textContent='這個區塊顯示失敗：'+(e.message||e);console.warn(e);}
   if(App.data!==data)return;}
 },
async load(value){
 const run=++request;$('status').className='';$('status').textContent='正在讀取資料，請稍候…';$('results').hidden=true;
 try{
  const end=params.get('end');if(end&&(!/^\d{4}-\d{2}-\d{2}$/.test(end)||!Number.isFinite(Date.parse(end))))throw Error('截止日格式請使用西元年-月-日。');
  if(!navigator.onLine)throw Error('目前沒有網路連線，請連上網路後再按套用。');
  const stock=await timed(StockData.find(value));if(!stock)throw Error('找不到這檔股票；只支援上市櫃個股，不支援 ETF、興櫃或權證。');
  const d=await timed(StockData.load(stock.id,{endDate:end}));if(run!==request)return;
  App.data=d;App.levels=Levels.analyze(d.bars,[]);$('stock').value=d.id;
  document.title=d.id+' '+d.name+'｜Elliott Wave & Support/Resistance Chart';$('title1').textContent=d.id+' '+d.name+'　壓力與支撐';$('title2').textContent=d.name+'（'+d.id+'）艾略特波浪推演圖';
  $('results').hidden=false;await ChartOne.render(d,App.levels);if(run!==request)return;ChartTwo.render(d,+$('period').value);App.renderPanels();
  const age=(Date.parse(end||new Date().toISOString().slice(0,10))-Date.parse(d.asOf))/864e5;
  $('status').textContent=(end?'這是截至 '+end+' 的畫面。':'')+'資料讀取完成：'+d.id+' '+d.name+'，最後交易日 '+d.asOf+'，收盤 '+d.bars.at(-1).c+' 元。'+(age>10?' 最後交易日已超過 10 天，可能停牌或下市。':'');
  const url=new URL(location.href);url.searchParams.set('id',d.id);try{history.replaceState(null,'',url);}catch{}
 }catch(e){if(run!==request)return;App.data=null;$('results').hidden=true;$('status').className='error';$('status').textContent=e.message||'讀取失敗，請檢查網路後再試。';}
 }};
try{$('token').value=localStorage.getItem('finmind-token')||'';}catch{}
$('token-form').addEventListener('submit',e=>{e.preventDefault();const v=$('token').value.trim();try{v?localStorage.setItem('finmind-token',v):localStorage.removeItem('finmind-token');$('token-message').textContent=v?'已儲存':'已清除';}catch{$('token-message').textContent='瀏覽器不允許儲存';}});
$('search').addEventListener('submit',e=>{e.preventDefault();App.load($('stock').value.trim());});
if(params.get('id')){$('stock').value=params.get('id');App.load(params.get('id'));}
})();
