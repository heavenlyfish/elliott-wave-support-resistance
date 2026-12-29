(function(){
'use strict';
const $=id=>document.getElementById(id),fmt=n=>Number(n.toFixed(Math.abs(n)>=100?1:2)).toLocaleString('zh-TW'),lots=n=>Math.round(n).toLocaleString('zh-TW'),COLORS=['#555','#aaa','#3b82b8','#b07d3a','#7a9a4a'];
let chart,candle,volume,lines=[],observer,data,levels,periods=[5,20],disposal=null,manual=[],overlay;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const band=x=>fmt(x.lo)+(x.hi!==x.lo?"～"+fmt(x.hi):"");
const selected=(rows,n)=>{let k=0;return rows.filter(x=>String(x.kind).includes("cost")||k++<n);};
function averages(){
 for(const s of lines)chart.removeSeries(s);lines=[];
 const colors=COLORS;
 periods.forEach((period,i)=>{
  const series=chart.addLineSeries({color:colors[i],lineWidth:2,priceLineVisible:false,lastValueVisible:false,title:''});let sum=0;
  const values=[];data.bars.forEach((b,j)=>{sum+=b.c;if(j>=period)sum-=data.bars[j-period].c;if(j>=period-1)values.push({time:b.t,value:sum/period});});series.setData(values);lines.push(series);
 });
 $('ma-legend').innerHTML=periods.map((n,i)=>{const v=lines[i].dataByIndex(data.bars.length-1);return '<span><i style="background:'+COLORS[i]+'"></i>'+n+' 日線'+(v?' '+fmt(v.value):'')+'</span>';}).join('');ChartOne.maPeriods=periods.slice();const unavailable=periods.filter(n=>n>data.bars.length);$('ma-error').textContent=unavailable.length?'資料只有 '+data.bars.length+' 天，無法畫出 '+unavailable.join('、')+' 日線。':'';
}
function updateMA(){
 const value=$('ma').value==='custom'?$('custom-ma').value:$('ma').value,parts=value.split(',').map(s=>s.trim());
 if(!parts.length||parts.length>5||parts.some(s=>!/^\d+$/.test(s)||+s<2||+s>500)){$('ma-error').textContent='請填 1～5 個 2～500 的整數，以逗號分隔；原本的線已保留。';return;}
 periods=[...new Set(parts.map(Number))];$('ma-error').textContent='';if(chart)averages();
}
$('ma').addEventListener('change',()=>{$('custom-wrap').hidden=$('ma').value!=='custom';if($('ma').value!=='custom')updateMA();});$('ma-apply').addEventListener('click',updateMA);
function destroy(){if(observer)observer.disconnect();if(chart)chart.remove();chart=null;lines=[];}
function summary(){
 const strong=rows=>[...rows.filter(x=>x.strong),...rows.filter(x=>!x.strong)].slice(0,2).map(band).join(' 和 ');
 const empty=type=>'現有資料裡，'+(type==='壓力'?'上':'下')+'方沒有明顯'+type;
 $('headline').textContent=(levels.resistance.length?'壓力看 '+strong(levels.resistance):empty('壓力'))+'，'+(levels.support.length?'支撐看 '+strong(levels.support):empty('支撐'));
 const row=(title,content)=>'<p><b>'+title+'：</b>'+content+'</p>';
 const chain=(rows,type)=>rows.length?rows.map(x=>x.strong?'<b>'+band(x)+'</b>':band(x)).join(' → '):empty(type);
 const net=x=>x==null?'尚未公布':(x>=0?'淨買 ':'淨賣 ')+lots(Math.abs(x))+' 張';
 const all=[...(disposal||[]),...manual],periodText=all.map(x=>esc(x.from)+' ～ '+esc(x.to)+(manual.includes(x)?'（自行填入）':'')).join('；');
 const link=data.market==='上櫃'?'<a href="https://www.tpex.org.tw/zh-tw/announce/market/disposal.html" target="_blank" rel="noopener">請到櫃買中心查詢</a>':'<a href="https://www.twse.com.tw/zh/announcement/punish.html" target="_blank" rel="noopener">暫時讀不到，請到證交所查詢</a>';
 const next=[],R=levels.resistance,P=levels.support;if(R.length){const z=R.find(x=>x.lo>R[0].hi);next.push('收盤站上 '+fmt(R[0].hi)+(z?'，下一個看 '+band(z):'，更上方沒有明顯價位'));}if(P.length){const z=P.find(x=>x.hi<P[0].lo);next.push('收盤跌破 '+fmt(P[0].lo)+(z?'，下一個看 '+band(z):'，更下方沒有明顯價位'));}
 $('conclusion').innerHTML=row('位置','收盤 '+fmt(data.bars.at(-1).c)+' 元；'+esc(levels.facts.join('；')||'資料不足，暫無位置描述'))+row('籌碼（近 60 日）',levels.chips.length?levels.chips.map(x=>esc(x.name)+' '+net(x.net)+'，最近一天 '+net(x.today)+(x.used&&x.cost!=null?'；平均買進成本 '+fmt(x.cost)+' 元（估算）':'')).join('。'):'尚未公布')+row('壓力',chain(levels.resistance,'壓力'))+row('支撐',chain(levels.support,'支撐'))+row('處置',(disposal===null?link:'')+(periodText?(disposal===null?'；':'')+periodText:disposal!==null?'目前沒有':''))+row('接下來看什麼',next.join('；')||'沒有足夠價位可供比較，請等待更多交易資料');
 $('disposal-input').hidden=disposal!==null;
 $('levels').innerHTML=['resistance','support'].map((key,i)=>'<h4 class="'+key+'">'+(i?'支撐':'壓力')+'完整依據</h4>'+(levels[key].length?'<table><thead><tr><th>價位（元）</th><th>距現價</th><th>完整依據</th><th>較強</th></tr></thead><tbody>'+levels[key].map(x=>{const close=data.bars.at(-1).c,near=x.lo<=close&&x.hi>=close?null:((x.lo>close?x.lo:x.hi)/close-1)*100;return '<tr><td>'+band(x)+'</td><td>'+(near===null?'現價':(near>0?'+':'')+near.toFixed(1)+'%')+'</td><td>'+esc(x.reason)+'</td><td>'+(x.strong?'是':'—')+'</td></tr>';}).join('')+'</tbody></table>':'<p>'+empty(i?'支撐':'壓力')+'</p>')).join('');
}
$('disposal-form').addEventListener('submit',e=>{e.preventDefault();const from=$('disposal-from').value,to=$('disposal-to').value;if(from>to){$('disposal-message').textContent='起日不能晚於迄日。';return;}if(!manual.some(x=>x.from===from&&x.to===to))manual.push({from,to});saveDisposal();});
$('disposal-clear').onclick=()=>{manual=[];saveDisposal();};
function saveDisposal(){try{localStorage.setItem('disposals-'+data.id,JSON.stringify(manual));$('disposal-message').textContent='已更新此股票的自行填入期間。';}catch{$('disposal-message').textContent='瀏覽器不允許儲存，這次顯示有效，關閉後不會保留。';}summary();overlay.refresh?.();}
function makeOverlay(){
 const obj={attached(p){obj.refresh=p.requestUpdate;},detached(){obj.refresh=null;},paneViews(){return ['bottom','top'].map(layer=>({zOrder:()=>layer,renderer:()=>({draw(target){target.useMediaCoordinateSpace(({context:ctx,mediaSize:size})=>{
 const W=size.width,H=size.height,mobile=window.innerWidth<700,ts=chart.timeScale(),range=ts.getVisibleLogicalRange(),bars=data.bars;
 const at=t=>{let x=ts.timeToCoordinate(t);if(x!==null)return x;let i=bars.findIndex(b=>b.t>=t);if(i<0)i=bars.length;return ts.logicalToCoordinate(i);};
 const col=mobile?W:W*.6;ctx.save();ctx.font='12px sans-serif';
 if(layer==='bottom'){ // 灰底畫在 K 線後面
 for(const g of levels.gaps){const a=candle.priceToCoordinate(g.hi),b=candle.priceToCoordinate(g.lo),x=at(g.from);if(a===null||b===null||x===null||b<0||a>H*.8||x>col)continue;ctx.fillStyle='#eeeeee';ctx.fillRect(Math.max(0,x),Math.max(0,a),Math.max(0,col-Math.max(0,x)),Math.min(H*.8,b)-Math.max(0,a));if(b-a>14&&col-Math.max(0,x)>45){ctx.fillStyle='#888';ctx.fillText('缺口',Math.max(0,x)+5,(a+b)/2+4);}}
 for(const p of [...(disposal||[]),...manual]){let x=at(p.from),end=at(p.to);if(x===null||end===null)continue;const spacing=ts.logicalToCoordinate(1)-ts.logicalToCoordinate(0);end+=spacing/2;x-=spacing/2;ctx.fillStyle='#ddd';ctx.globalAlpha=.5;ctx.fillRect(Math.max(0,x),H*.82,Math.min(W,end)-Math.max(0,x),H*.18);ctx.globalAlpha=1;if(end-x>30&&end>0&&x<W){ctx.fillStyle='#666';ctx.fillText('處置',Math.max(3,x+3),H*.82+14);}}
 ctx.restore();return;}
 const rows=[...selected(levels.resistance,3).map(x=>({...x,type:'resistance'})),...selected(levels.support,8).map(x=>({...x,type:'support'}))].map(x=>({...x,y:candle.priceToCoordinate((x.lo+x.hi)/2)})).filter(x=>x.y!==null&&x.y>=24&&x.y<H*.78).sort((a,b)=>a.y-b.y);
 if(mobile)rows.length=0; // 手機改用價格軸標價，避免文字蓋住 K 線
 const max=H*.78,min=32,gap=mobile?17:19;let prev=min-gap;rows.forEach(r=>{r.labelY=Math.max(r.y,prev+gap);prev=r.labelY;});if(rows.length&&rows.at(-1).labelY>max){rows.at(-1).labelY=max;for(let i=rows.length-2;i>=0;i--)rows[i].labelY=Math.min(rows[i].labelY,rows[i+1].labelY-gap);}
 ChartOne.annotationLabels=rows.map(r=>({y:r.y,labelY:r.labelY}));
 rows.forEach(r=>{const color=r.type==='resistance'?(r.strong?'#be5f2d':'#e07b45'):(r.strong?'#2b62b4':'#3f78cf'),a=candle.priceToCoordinate(r.hi),b=candle.priceToCoordinate(r.lo);ctx.strokeStyle=color;ctx.fillStyle=color;
 if(mobile){ctx.globalAlpha=.35;ctx.beginPath();ctx.moveTo(0,r.y);ctx.lineTo(W,r.y);ctx.stroke();ctx.globalAlpha=1;}else if(r.hi===r.lo){ctx.fillRect(col,r.y-2,30,4);}else{ctx.globalAlpha=.25;ctx.fillRect(col,a,30,Math.max(2,b-a));ctx.globalAlpha=1;}
 const x=mobile?col:col+38;ctx.lineWidth=.7;if(Math.abs(r.labelY-r.y)>2){ctx.beginPath();ctx.moveTo(mobile?col-6:col+30,r.y);ctx.lineTo(x,r.labelY);ctx.stroke();}
 ctx.font=(r.strong?'bold ':'')+'12px sans-serif';let label=band(r);if(!mobile){const reasons=r.reason.split('；').slice(0,2);while(reasons.length&&ctx.measureText(label+'　'+reasons.join('、')).width>W-x-4)reasons.pop();if(reasons.length)label+='　'+reasons.join('、');}if(mobile){ctx.fillStyle='rgba(255,255,255,.92)';ctx.fillRect(x-2,r.labelY-10,Math.min(W-x,ctx.measureText(label).width+4),16);ctx.fillStyle=color;}ctx.fillText(label,x,r.labelY+4,W-x-3);
 });if(!mobile){ctx.font='bold 13px sans-serif';ctx.fillStyle='#b76a3d';ctx.fillText('壓力',col,17);ctx.fillStyle='#3f78cf';ctx.fillText('支撐',col,H*.78+12);}
 ctx.restore();
 });}})}));}};return obj;
}
window.ChartOne={destroy,async render(d,lv){
 destroy();data=d;levels=lv;const host=$('chart1'),mobile=window.innerWidth<700;
 chart=LightweightCharts.createChart(host,{width:host.clientWidth,height:host.clientHeight,layout:{background:{color:'#fff'},textColor:'#6b7075',fontFamily:'PingFang TC, Microsoft JhengHei, sans-serif',attributionLogo:true},grid:{vertLines:{visible:false},horzLines:{color:'#eceef0'}},rightPriceScale:{borderVisible:false,scaleMargins:{top:.08,bottom:.24}},timeScale:{borderColor:'#ccc',timeVisible:false},localization:{locale:'zh-TW'}});
 candle=chart.addCandlestickSeries({upColor:'#fff',downColor:'#2f7d32',borderUpColor:'#b5322d',borderDownColor:'#2f7d32',wickUpColor:'#b5322d',wickDownColor:'#2f7d32',priceLineVisible:false,priceFormat:{type:'custom',minMove:.01,formatter:p=>p<0?'':fmt(p)},autoscaleInfoProvider:base=>{const info=base();if(info){info.priceRange.minValue=Math.max(.001,info.priceRange.minValue);info.priceRange.maxValue=Math.max(info.priceRange.maxValue,...lv.resistance.slice(0,3).map(x=>x.hi));}return info;}});
 candle.setData(d.bars.map(b=>({time:b.t,open:b.o,high:b.h,low:b.l,close:b.c})));
 volume=chart.addHistogramSeries({priceScaleId:'vol',priceFormat:{type:'volume'},priceLineVisible:false,lastValueVisible:false});volume.priceScale().applyOptions({scaleMargins:{top:.82,bottom:0},visible:false});volume.setData(d.bars.map((b,i)=>({time:b.t,value:b.lots,color:i===d.bars.length-1?'#555':'#b8b8b8'})));
 if(mobile)[['resistance','#d9773f'],['support','#3f78cf']].forEach(([key,color])=>lv[key].slice(0,3).forEach(x=>candle.createPriceLine({price:key==='support'?x.hi:x.lo,color,lineWidth:1,lineStyle:x.strong?0:2,axisLabelVisible:true,title:''})));
 candle.attachPrimitive({paneViews(){return [{zOrder:()=> 'top',renderer:()=>({draw(target){target.useMediaCoordinateSpace(({context:ctx,mediaSize})=>{const last=d.bars.at(-1),x=chart.timeScale().timeToCoordinate(last.t),y=volume.priceToCoordinate(last.lots);if(x!==null&&y!==null){ctx.font='12px sans-serif';ctx.fillStyle='#555';ctx.fillText(lots(last.lots)+' 張',Math.max(4,Math.min(x+8,mediaSize.width-100)),Math.max(mediaSize.height*.86,y-5));}});}})}];}});
 averages();
 const setRange=()=>{const count=Math.min(30,d.bars.length),blank=window.innerWidth>=700?count*.4/.6:2;chart.timeScale().setVisibleLogicalRange({from:Math.max(0,d.bars.length-count)-.5,to:d.bars.length-1+blank});};setRange();
 let wasMobile=window.innerWidth<700;
 observer=new ResizeObserver(()=>{if(chart){chart.resize(host.clientWidth,host.clientHeight);if(wasMobile!==(window.innerWidth<700)){wasMobile=!wasMobile;setRange();}}});observer.observe(host);
 const last=d.bars.at(-1),lim=StockData.limits(last.c),date=new Date(d.asOf+'T00:00:00');
 $('subtitle').textContent=d.market+' ｜ 資料到 '+d.asOf.replaceAll('-','/')+'（週'+['日','一','二','三','四','五','六'][date.getDay()]+'）'+(d.bars.length>=6?' ｜ 次一交易日漲停價 '+fmt(lim.up)+'、跌停價 '+fmt(lim.down):' ｜ 交易天數不足 6 天，不顯示漲跌停');
 if(d.bars.length>=6){const note=document.createElement('span');note.textContent=' ⓘ';note.title='遇到除權息或減資恢復買賣時不適用（工具無法事先判斷）。';note.tabIndex=0;$('subtitle').append(note);const explanation=document.createElement('small');explanation.textContent='（遇到除權息或減資恢復買賣時不適用）';$('subtitle').append(explanation);}
 $('units').textContent='股價單位：元；成交數量：張。紅漲、綠跌。'+d.adjustments.map(a=>a.t.replaceAll('-','/')+' '+a.reason+'，以前的股價都已乘 '+fmt(a.ratio)).join('；');
 host.dataset.lastDate=last.t;host.dataset.lastClose=last.c;
 ChartOne.chart=chart;ChartOne.candle=candle;ChartOne.volume=volume;ChartOne.data=d;
 disposal=null;manual=[];try{manual=JSON.parse(localStorage.getItem('disposals-'+d.id)||'[]');if(!Array.isArray(manual))manual=[];}catch{}manual=manual.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.from)&&/^\d{4}-\d{2}-\d{2}$/.test(x.to)&&x.from<=x.to);
 overlay=makeOverlay();candle.attachPrimitive(overlay);summary();
 let timer;const found=await Promise.race([StockData.disposals(d,new Date(Date.parse(d.asOf)-90*864e5).toISOString().slice(0,10),new Date(Date.parse(d.asOf)+30*864e5).toISOString().slice(0,10)),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),8000);})]);clearTimeout(timer);if(data!==d)return;disposal=found;summary();overlay.refresh?.();
 },get averages(){return lines;}};
})();
