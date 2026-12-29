/* Descriptive price zones only. Pure calculation; amounts are 億元, volume is 張. */
(function(root){
'use strict';
const positive=x=>typeof x==='number'&&Number.isFinite(x)&&x>0;
const round=x=>+x.toFixed(4);
const mid=z=>(z.lo+z.hi)/2;
const md=t=>`${+t.slice(5,7)}/${+t.slice(8,10)}`;
const ym=t=>`${t.slice(0,4)}/${+t.slice(5,7)}`;

function analyze(ohlc, adjustments){
  const result={asOf:null,close:null,resistance:[],support:[],gaps:[],facts:[],chips:[]};
  const events=(Array.isArray(adjustments)?adjustments:[]).filter(a=>a&&typeof a.t==='string'&&positive(a.ratio));
  const raw=(Array.isArray(ohlc)?ohlc:[]).filter(b=>b&&typeof b.t==='string'&&
    ['o','h','l','c'].every(k=>positive(b[k]))&&b.h>=b.l).slice().sort((a,b)=>a.t.localeCompare(b.t));
  if(!raw.length)return result;
  const asOf=raw[raw.length-1].t;
  const active=events.filter(a=>a.t<=asOf), eventDates=new Set(active.map(a=>a.t));
  const bars=raw.map(b=>{
    const ratio=active.reduce((r,a)=>b.t<a.t?r*a.ratio:r,1);
    return {...b,o:b.o*ratio,h:b.h*ratio,l:b.l*ratio,c:b.c*ratio,lots:positive(b.lots)?b.lots/ratio:null};
  });
  const n=bars.length, close=bars[n-1].c, candidates=[];
  result.asOf=asOf;result.close=round(close);
  function add(lo,hi,reason,kind,weight,touches=0){
    if(positive(lo)&&positive(hi)&&hi>=lo&&hi/lo<=1.04+1e-9)
      candidates.push({lo,hi,reason,kind,weight,touches});
  }

  // A full ±10-bar pivot needs a subsequent 10% reversal before a new extreme.
  for(const high of [true,false]){
    const key=high?'h':'l', points=[];
    for(let i=10;i<n-10;i++){
      const p=bars[i][key];let pivot=true;
      for(let j=i-10;j<=i+10;j++)if((j!==i&&
        (high?bars[j][key]>p:bars[j][key]<p))||(j<i&&bars[j][key]===p)){pivot=false;break;}
      if(!pivot)continue;
      let reversed=false;
      for(let j=i+1;j<n;j++){
        if(high?bars[j].h>p:bars[j].l<p)break;
        if(high?bars[j].l<=p*.9:bars[j].h>=p*1.1){reversed=true;break;}
      }
      if(reversed)points.push({p,t:bars[i].t});
    }
    points.sort((a,b)=>a.p-b.p);
    const groups=[];
    for(const point of points){
      let g=groups[groups.length-1];
      if(!g||point.p/g[0].p>1.02){g=[];groups.push(g);}g.push(point);
    }
    for(const g of groups){
      const dates=[...new Set(g.map(x=>ym(x.t)).sort((a,b)=>{
        const aa=a.split('/').map(Number),bb=b.split('/').map(Number);return aa[0]-bb[0]||aa[1]-bb[1];
      }))];
      const count=['','一','二','三','四','五','六','七','八','九','十'][g.length]||String(g.length);
      add(g[0].p,g[g.length-1].p,`${dates.join('、')} ${g.length>1?count+'次':''}${high?'高':'低'}點`,'swing',4+g.length*2,g.length);
    }
  }

  for(let i=Math.max(1,n-120);i<n;i++){
    if(eventDates.has(bars[i].t))continue;
    const prev=bars[i-1],b=bars[i],up=b.l>prev.h,down=b.h<prev.l;
    if(!up&&!down)continue;
    const lo=up?prev.h:b.h,hi=up?b.l:prev.l;
    if(bars.slice(i+1).some(x=>up?x.l<=lo:x.h>=hi))continue;
    result.gaps.push({from:prev.t,to:asOf,lo:round(lo),hi:round(hi)});
    add(lo,lo,`${md(b.t)} 缺口下緣`,'gap',7);
    add(hi,hi,`${md(b.t)} 缺口上緣`,'gap',7);
  }

  // 投信、外資近 60 日買進成本：買超日的買超張數 × 當日成交均價。只有期間合計是淨買時，才當成支撐或壓力。
  function institutions(){
    result.chips=[];
    const sample=bars.slice(-60);
    for(const [key,name] of [['trust','投信'],['foreign','外資']]){
      const known=sample.filter(b=>typeof b[key]==='number'&&Number.isFinite(b[key]));
      if(!known.length)continue;
      const adj=b=>active.reduce((r,a)=>b.t<a.t?r/a.ratio:r,1);
      const net=Math.round(known.reduce((s,b)=>s+b[key]*adj(b),0));
      const buys=known.filter(b=>b[key]>0&&positive(b.lots)&&positive(b.v))
        .map(b=>({t:b.t,lots:b[key]*adj(b),p:b.v*1e5/b.lots})).sort((a,b)=>a.p-b.p);
      const total=buys.reduce((s,b)=>s+b.lots,0),cost=total?buys.reduce((s,b)=>s+b.lots*b.p,0)/total:null;
      const today=known[known.length-1].t===asOf?Math.round(known[known.length-1][key]):null;
      const chip={name,net,today,cost:cost==null?null:round(cost),used:false};result.chips.push(chip);
      const volume=sample.reduce((s,b)=>s+(b.lots||0),0);
      if(!cost||net<=0||net<volume*.01)continue; // 淨賣或買太少，成本沒有參考意義
      chip.used=true;
      add(cost,cost,`${name}平均買進成本`,'cost',9);
      let best=null;
      for(let i=0;i<buys.length;i++){let lots=0,j=i;while(j<buys.length&&buys[j].p/buys[i].p<=1.04)lots+=buys[j++].lots;
        if(!best||lots>best.lots)best={lots,lo:buys[i].p,hi:buys[j-1].p};}
      if(best.lots>=total*.2)add(best.lo,best.hi,`${name}買進最集中（${Math.round(best.lots).toLocaleString('en-US')} 張）`,'inst',8);
    }
  }

  // Uniform price density per candle, integrated into fixed ~1.5% log bins.
  // This is an estimate from daily volume, not observed intraday executions.
  function volumeZones(sample,label,weight){
    const bins=new Map(),step=Math.log(1.015);
    for(const b of sample){
      if(!positive(b.lots))continue;
      const first=Math.floor(Math.log(b.l)/step),last=Math.floor(Math.log(b.h)/step);
      for(let k=first;k<=last;k++){
        const lo=Math.exp(k*step),hi=Math.exp((k+1)*step);
        const share=b.h===b.l?1:Math.max(0,Math.min(hi,b.h)-Math.max(lo,b.l))/(b.h-b.l);
        bins.set(k,(bins.get(k)||0)+b.lots*share);
      }
    }
    const peaks=[...bins].filter(([k,v])=>v>0&&v>=(bins.get(k-1)||0)&&v>=(bins.get(k+1)||0))
      .sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
    const chosen=[];
    for(const [k,v] of peaks){
      if(chosen.some(j=>Math.abs(j-k)<3))continue;
      chosen.push(k);
      add(Math.exp(k*step),Math.exp((k+1)*step),`${label}成交密集區（估算）`,'volume',weight+3*v/peaks[0][1]);
      if(chosen.length===(label==='近20日'?2:6))break;
    }
  }
  volumeZones(bars.slice(-250),'近1年',3);if(n>250)volumeZones(bars,'近5年',3);if(n>=20)volumeZones(bars.slice(-20),'近20日',5);
  institutions();
  for(const period of [20,60])if(n>=period){
    const ma=bars.slice(-period).reduce((s,b)=>s+b.c,0)/period;
    add(ma,ma,`MA${period}`,'ma',period===20?6:4);
  }
  for(const period of [1,20])if(n>=period){
    const sample=bars.slice(-period);
    if(sample.every(b=>positive(b.lots)&&positive(b.v))){
      const price=sample.reduce((s,b)=>s+b.v*1e5,0)/sample.reduce((s,b)=>s+b.lots,0);
      add(price,price,period===1?'當日成交均價':'近20日成交均價','vwap',6);
    }
  }
  bars.slice(-3).forEach(b=>{
    add(b.l,b.l,`${md(b.t)} 低點`,'recent',4);
    add(b.c,b.c,`${md(b.t)} 收盤`,'recent',3);
  });

  // Merge strongest evidence first, without chaining a zone past 4% width.
  candidates.sort((a,b)=>b.weight-a.weight||a.lo-b.lo||a.reason.localeCompare(b.reason));
  const zones=[];
  for(const c of candidates){
    const matches=zones.filter(z=>Math.max(z.lo,c.lo)/Math.min(z.hi,c.hi)<=1.012&&
      Math.max(z.hi,c.hi)/Math.min(z.lo,c.lo)<=1.04+1e-9)
      .sort((a,b)=>Math.abs(mid(a)-mid(c))-Math.abs(mid(b)-mid(c)));
    let z=matches[0];
    if(!z){z={lo:c.lo,hi:c.hi,evidence:[]};zones.push(z);}
    z.lo=Math.min(z.lo,c.lo);z.hi=Math.max(z.hi,c.hi);
    if(!z.evidence.some(e=>e.reason===c.reason&&e.kind===c.kind))z.evidence.push(c);
  }
  const step=close<50?5:close<200?50:close<500?100:close<2000?500:Math.pow(10,Math.floor(Math.log10(close)));
  for(const z of zones){
    // Round prices only reinforce existing evidence; never create a zone alone.
    const p=Math.round(mid(z)/step)*step;
    if(p>0&&Math.max(p,z.lo)/Math.min(p,z.hi)<=1.012&&Math.max(p,z.hi)/Math.min(p,z.lo)<=1.04){
      z.lo=Math.min(z.lo,p);z.hi=Math.max(z.hi,p);
      z.evidence.push({kind:'round',reason:`${p} 整數關卡`,weight:.5,touches:0});
    }
    const kinds=[...new Set(z.evidence.map(e=>e.kind))];
    // Repeated evidence from one method has diminishing weight; independent
    // methods should outrank several descriptions of the same price action.
    z.weight=kinds.reduce((s,k)=>{
      const weights=z.evidence.filter(e=>e.kind===k).map(e=>e.weight).sort((a,b)=>b-a);
      return s+weights[0]+weights.slice(1).reduce((a,b)=>a+b*.25,0);
    },0);
    z.strong=kinds.filter(k=>k!=='round').length>=2||z.evidence.reduce((s,e)=>s+e.touches,0)>=3;
    z.kind=kinds.join('+');
    z.reason=z.evidence.slice(0,3).map(e=>e.reason).join('；');
    z.lo=round(z.lo);z.hi=round(z.hi);z.weight=round(z.weight);
    delete z.evidence;
  }
  function select(above,limit){
    const pool=zones.filter(z=>(mid(z)>=close)===above&&
      (above?z.hi<=close*1.4:z.lo>=close*.5));
    const distance=z=>above?Math.max(0,z.lo-close):Math.max(0,close-z.hi);
    pool.sort((a,b)=>distance(a)-distance(b)||b.weight-a.weight||a.lo-b.lo);
    if(!pool.length)return [];
    const nearest=pool.shift();pool.sort((a,b)=>b.weight-a.weight||distance(a)-distance(b)||a.lo-b.lo);
    // 法人成本不受名額限制，一定列出
    return [nearest,...pool.filter((z,i)=>i<limit-1||z.kind.includes('cost'))].sort((a,b)=>distance(a)-distance(b)||b.weight-a.weight||a.lo-b.lo);
  }
  result.resistance=select(true,5);result.support=select(false,8);
  let streak=0;
  for(let i=n-1;i>0&&bars[i].c>=bars[i-1].c*1.095;i--)streak++;
  if(streak)result.facts.push(`連續 ${streak} 根漲停或接近漲停`);
  if(n>20){const change=(close/bars[n-21].c-1)*100;result.facts.push(`近 20 個交易日${change>=0?'上漲':'下跌'} ${Math.abs(change).toFixed(1)}%`);}
  if(n>1){
    for(const high of [true,false]){
      let i=n-2;while(i>=0&&(high?bars[i].c<=close:bars[i].c>=close))i--;
      if(i>=0&&i>n-21)continue; // 不到 20 個交易日的新高低沒有參考價值
      result.facts.push(i<0?`這段資料內最${high?'高':'低'}收盤`:
        `${bars[i+1].t.replace(/-/g,'/')} 以來最${high?'高':'低'}收盤`);
    }
  }
  return result;
}
root.Levels={analyze};
if(typeof module!=='undefined')module.exports=root.Levels;
})(typeof window!=='undefined'?window:globalThis);
