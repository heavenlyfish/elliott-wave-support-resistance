/* 台股上市櫃日資料。來源：FinMind 免費 API（非商業用途、須標示來源、不得再散布原始資料）。
   直接在瀏覽器執行，不需要伺服器。股價單位元、lots 單位張、v 單位億元。 */
(function(root){
'use strict';
const API='https://api.finmindtrade.com/api/v4/data';
const KEEP=30*60*1000,BOX='stock-data';
const iso=d=>new Date(d.getTime()+8*3600e3).toISOString().slice(0,10); // 台北日期
const store={get(k){try{return localStorage.getItem(k);}catch{return null;}},set(k,v){try{localStorage.setItem(k,v);}catch{}}};

async function query(dataset,params={}){
  const token=store.get('finmind-token'),u=new URL(API);
  Object.entries({dataset,...params,...(token?{token}:{})}).forEach(([k,v])=>v&&u.searchParams.set(k,v));
  let r;
  try{r=await fetch(u);}catch{ // 次數用完時，FinMind 的回應會被瀏覽器擋下，看起來和斷線一樣，所以兩種原因都要講
    throw Error(root.navigator?.onLine===false?'目前沒有網路連線':'讀不到 FinMind 資料。最可能是這小時的免費次數（約 300 次）用完了，請過一小時再試；也可能是網路或 FinMind 暫時有問題');}
  if(r.status===402)throw Error('FinMind 這小時的免費次數用完了，請稍後再試，或填入免費註冊的 token');
  const d=await r.json().catch(()=>null);
  if(!r.ok||!Array.isArray(d?.data))throw Error('FinMind 沒有回傳資料（'+(d?.msg||r.status)+'）');
  return d.data;
}

// 暫存最近 8 檔，重新整理頁面不必重抓（免費次數每小時約 300 次）。過去日期的資料不會變，留一天。
function cached(key,value){
  let box={};try{box=JSON.parse(store.get(BOX)||'{}');}catch{}
  const now=Date.now(),alive=k=>now-box[k].at<(k.split('|')[1]&&k.split('|')[1]<iso(new Date())?864e5:KEEP);
  if(value===undefined)return box[key]&&alive(key)?box[key].data:null;
  box[key]={at:now,data:value};
  const keep=Object.keys(box).filter(alive).sort((a,b)=>box[b].at-box[a].at).slice(0,8);
  store.set(BOX,JSON.stringify(Object.fromEntries(keep.map(k=>[k,box[k]]))));
  return value;
}

let list=null;
// 上市櫃個股清單：[{id,name,market}]；興櫃、ETF、權證不列。
async function stocks(){
  if(list)return list;
  const saved=JSON.parse(store.get('stock-list')||'null');
  if(saved&&Date.now()-saved.at<7*864e5)return list=saved.rows;
  const seen=new Map();
  for(const r of await query('TaiwanStockInfo'))
    if(/^[1-9]\d{3}$/.test(r.stock_id)&&(r.type==='twse'||r.type==='tpex'))seen.set(r.stock_id,{id:r.stock_id,name:r.stock_name,market:r.type==='twse'?'上市':'上櫃'});
  list=[...seen.values()].sort((a,b)=>a.id<b.id?-1:1);
  store.set('stock-list',JSON.stringify({at:Date.now(),rows:list}));
  return list;
}
// 輸入代號或名稱都可以。
async function find(text){
  const q=String(text).trim(),all=await stocks();
  return all.find(s=>s.id===q)||all.find(s=>s.name===q)||all.find(s=>q&&s.name.includes(q))||null;
}

// 減資、分割、面額變更：之前的股價乘上 ratio、張數除以 ratio。面額變更已包含在 SplitPrice，不要再加 ParValueChange，否則會乘兩次。
function events(reductions,splits){
  const out=new Map();
  for(const r of reductions){const ratio=r.PostReductionReferencePrice/r.ClosingPriceonTheLastTradingDay;if(ratio>0&&Number.isFinite(ratio))out.set(r.date,{t:r.date,ratio,reason:'減資'});}
  for(const r of splits){const ratio=r.after_price/r.before_price;if(ratio>0&&Number.isFinite(ratio))out.set(r.date,{t:r.date,ratio,reason:r.type||'分割'});}
  return [...out.values()].sort((a,b)=>a.t<b.t?-1:1);
}
function shape(prices,inst,adjust){
  const chips=new Map();let lastInst='';
  for(const r of inst){
    if(r.date>lastInst)lastInst=r.date;
    const key=r.name==='Investment_Trust'?'trust':r.name==='Foreign_Investor'?'foreign':null;if(!key)continue;
    const c=chips.get(r.date)||{};c[key]=(c[key]||0)+(r.buy-r.sell)/1000;chips.set(r.date,c);
  }
  const firstInst=inst.length?inst.reduce((m,r)=>r.date<m?r.date:m,inst[0].date):'9999';
  return prices.filter(r=>r.open>0&&r.max>0&&r.min>0&&r.close>0).sort((a,b)=>a.date<b.date?-1:1).map(r=>{
    const k=adjust.reduce((x,e)=>r.date<e.t?x*e.ratio:x,1),p=x=>+(x*k).toFixed(4),c=chips.get(r.date)||{};
    // 法人資料比股價晚公布：還沒公布的日子是 null，不是 0。
    const net=key=>r.date<firstInst||r.date>lastInst?null:(c[key]||0)/k;
    return {t:r.date,o:p(r.open),h:p(r.max),l:p(r.min),c:p(r.close),lots:r.Trading_Volume/1000/k,v:r.Trading_money/1e8,trust:net('trust'),foreign:net('foreign')};
  });
}

// 主要入口。回傳 bars 已還原減資與分割，所以 Levels.analyze(bars,[]) 第二個參數給空陣列。
async function load(id,{endDate=null}={}){
  const key=id+'|'+(endDate||''),hit=cached(key);if(hit)return hit;
  const stock=(await stocks()).find(s=>s.id===id);if(!stock)throw Error('找不到這檔上市櫃個股：'+id);
  const end=endDate||iso(new Date()),start=iso(new Date(Date.parse(end)-Math.round(365.25*5.3)*864e5)),recent=iso(new Date(Date.parse(end)-130*864e5));
  const range=(start_date)=>({data_id:id,start_date,end_date:end});
  const [prices,inst,reductions,splits]=await Promise.all([query('TaiwanStockPrice',range(start)),
    query('TaiwanStockInstitutionalInvestorsBuySell',range(recent)).catch(()=>null), // 法人缺資料不影響畫圖
    query('TaiwanStockCapitalReductionReferencePrice',range(start)),query('TaiwanStockSplitPrice',range(start))]);
  const adjustments=events(reductions,splits).filter(e=>e.t<=end),bars=shape(prices,inst||[],adjustments).slice(-1250);
  if(!bars.length)throw Error(id+' 沒有股價資料');
  const data={...stock,bars,adjustments:adjustments.filter(e=>e.t>bars[0].t),asOf:bars[bars.length-1].t};
  return inst?cached(key,data):data; // 法人資料沒抓到就不暫存，下次再試
}

// 民國日期 115/12/30、115.12.30 → 2026-12-30
const roc=s=>{const m=String(s).match(/(\d{2,3})\D(\d{1,2})\D(\d{1,2})/);return m?`${+m[1]+1911}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`:null;};
// 處置期間 [{from,to}]。證交所可直接讀；櫃買中心不允許瀏覽器讀取，上櫃回傳 null（代表「查不到」，不是「沒有處置」）。
async function disposals(stock,from,to){
  if(stock.market!=='上市')return null;
  try{
    const u='https://www.twse.com.tw/rwd/zh/announcement/punish?response=json&startDate='+from.replace(/-/g,'')+'&endDate='+to.replace(/-/g,'');
    const d=await (await fetch(u)).json();if(!Array.isArray(d.data))return null;
    const a=d.fields.indexOf('證券代號'),b=d.fields.indexOf('處置起迄時間');if(a<0||b<0)return null;
    return d.data.filter(r=>String(r[a]).trim()===stock.id).map(r=>String(r[b]).split(/[～~－–]/).map(roc)).filter(x=>x[0]&&x[1]).map(([from,to])=>({from,to}));
  }catch{return null;}
}

// 次一交易日漲跌停（一般個股 10%）。除權息、減資恢復買賣、新上市前 5 日不適用。
const tick=p=>p<10?.01:p<50?.05:p<100?.1:p<500?.5:p<1000?1:5;
function limits(close){
  const up=close*1.1,down=close*.9,a=tick(up),b=tick(down);
  return {up:+(Math.floor(up/a+1e-6)*a).toFixed(2),down:+(Math.ceil(down/b-1e-6)*b).toFixed(2)};
}
root.StockData={stocks,find,load,disposals,limits,events,shape};
if(typeof module!=='undefined')module.exports=root.StockData;
})(typeof window!=='undefined'?window:globalThis);
