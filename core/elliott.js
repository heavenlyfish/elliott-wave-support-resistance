/* Pure price-pattern hypotheses, not a forecast. All rule checks use intraday extremes. */
(function(root){
'use strict';
const levels=[.05,.08,.12,.15,.2,.25,.3];
function valid(p){
  const q=p.map(x=>typeof x==='number'?x:x.price);
  if(q.length<3||q.length>6||q.some(x=>!Number.isFinite(x)))return false;
  for(let j=1;j<q.length;j++)if((q[j]-q[j-1])*(j%2?1:-1)<=0)return false;
  return q[2]>q[0]&&(q.length<4||q[3]>q[1])&&(q.length<5||q[4]>q[1])&&
    (q.length<6||q[3]-q[2]>=Math.min(q[1]-q[0],q[5]-q[4]));
}
function project(points,dir='up',tail=[]){
  const sign=dir==='down'?-1:1,p=points.map(x=>sign*(typeof x==='number'?x:x.price)),n=p.length-1;
  if(!valid(p))return {scenarios:[],refs:[],invalidation:null,stage:'沒有符合規則的數法'};
  const w1=p[1]-p[0],w3=p[3]-p[2],names=['樂觀','中性','保守'],colors=['optimistic','neutral','conservative'];
  // 名稱以股價高低為準：下跌數法裡跌得淺才是樂觀。
  if(sign===-1){names.reverse();colors.reverse();}
  let scenarios=[],refs=[],invalidation={price:p[0],reason:'第2浪不能越過第1浪起點'},stage='第3浪進行中';
  const low=tail.length?Math.min(...tail.map(b=>sign===1?b.l:-b.h)):Infinity,high=tail.length?Math.max(...tail.map(b=>sign===1?b.h:-b.l)):-Infinity;
  function add(name,color,path,target,how,retrace=null){
    // 已經走到的目標不再列。
    if(n===5?low<=target[0]:n!==3&&high>=target[1])return;
    const a=path.map(x=>({label:x[0],price:sign*x[1]})),t=target.map(x=>sign*x).sort((a,b)=>a-b);
    if(a.every(x=>x.price>0)&&t.every(x=>x>0))scenarios.push({name,color,path:a,target:t,how,retrace});
  }
  if(n===2){
    [2.618,1.618,1].forEach((k,i)=>add(names[i],colors[i],[['第3浪',p[2]+k*w1]],[p[2]+k*w1,p[2]+k*w1],'第2浪終點＋第1浪長度 × '+k));
    invalidation.reason+='；採起點作規則失效價，已確認的第2浪終點若被越過也須重數';
  }else if(n===3){
    stage=points[3].confirmed===false?'假設第3浪到此結束':'第4浪進行中';
    invalidation={price:p[1],reason:'第4浪不能進入第1浪價格範圍'};
    [.236,.382,.5].forEach((r,i)=>{const l=p[3]-r*w3,t=[l+.618*w3,l+.618*(p[3]-p[0])].sort((a,b)=>a-b);
      if(l>p[1]&&low>=l)add(names[i],colors[i],[['第4浪',l],['第5浪',t[0]]],t,'第4浪回撤第3浪的 '+(+(r*100).toFixed(1))+'%；第5浪加上第3浪或起點至第3浪漲幅的 61.8%',r);});
    const neutral=p[3]-.382*w3;
    if(neutral>p[1]&&low>=neutral)refs.push({label:'第5浪＝第1浪長度',price:neutral+w1});
    if(points[3].confirmed===false)[1.618,2.618,4.236].forEach(k=>{const price=p[2]+k*w1;if(price>p[3])refs.push({label:'若第3浪還沒走完（'+k+' 倍）',price});});
  }else if(n===4){
    stage='第5浪進行中';invalidation={price:p[1],reason:'第4浪不能進入第1浪價格範圍'};
    [w1,.618*w3,.618*(p[3]-p[0])].sort((a,b)=>b-a).forEach((w,i)=>add(names[i],colors[i],[['第5浪',p[4]+w]],[p[4]+w,p[4]+w],'第4浪終點加上第1浪長度、0.618 × 第3浪長度或 0.618 × 起點至第3浪漲幅，依大小排序'));
  }else{
    stage='ABC 修正推演';invalidation={price:p[5],reason:'越過第5浪終點表示第5浪可能尚未結束'};
    [.382,.5,.618].forEach((r,i)=>{const t=p[5]-r*(p[5]-p[0]);add(names[i],colors[i],[['修正',t]],[t,t],['淺','中','深'][i]+'修正：起點至第5浪漲幅 × '+r);});
    refs.push({label:sign===1?'第4浪終點附近，常見支撐':'第4浪終點附近，常見壓力',price:p[4]});
  }
  refs=refs.map(x=>({...x,price:sign*x.price})).filter(x=>x.price>0);
  return {scenarios,refs,stage,invalidation:{...invalidation,price:sign*invalidation.price}};
}
function zigzag(bars,threshold){
  const out=[];let hi=0,lo=0,trend=0,ext=0;
  const pivot=(i,high,confirmed)=>({i,t:bars[i].t,price:bars[i][high?'h':'l'],high,confirmed});
  for(let i=1;i<bars.length;i++){
    if(!trend){
      if(bars[i].h>bars[hi].h)hi=i;if(bars[i].l<bars[lo].l)lo=i;
      if(hi>lo&&bars[hi].h/bars[lo].l-1>=threshold){out.push(pivot(lo,false,true));trend=1;ext=hi;}
      else if(lo>hi&&1-bars[lo].l/bars[hi].h>=threshold){out.push(pivot(hi,true,true));trend=-1;ext=lo;}
    }else if(trend===1){
      if(bars[i].h>=bars[ext].h)ext=i;
      // A daily bar cannot establish the order of its own high and low.
      else if(1-bars[i].l/bars[ext].h>=threshold){out.push(pivot(ext,true,true));trend=-1;ext=i;}
    }else{
      if(bars[i].l<=bars[ext].l)ext=i;
      else if(bars[i].h/bars[ext].l-1>=threshold){out.push(pivot(ext,false,true));trend=1;ext=i;}
    }
  }
  if(trend)out.push(pivot(ext,trend===1,false));
  return out.slice(-26);
}
function analyze(ohlc,full=false){
  if(!Array.isArray(ohlc))return {counts:[],note:'資料不足，沒有符合規則的數法',from:null};
  let bars=ohlc.filter(b=>b&&typeof b.t==='string'&&['o','h','l','c'].every(k=>Number.isFinite(b[k])&&b[k]>0)&&b.h>=b.l),cut=0;
  for(let i=1;i<bars.length;i++)if(Math.abs(bars[i].o/bars[i-1].c-1)>.11)cut=i;
  const from=cut?bars[cut].t:null,notice=from?from+' 前後價格不連續（可能減資、分割或除權），只用之後的資料':'';
  bars=bars.slice(cut);
  const empty=()=>({counts:[],note:[notice,'資料不足或沒有符合規則的數法'].filter(Boolean).join('；'),from});
  if(bars.length<3)return empty();
  const high=Math.max(...bars.map(b=>b.h)),low=Math.min(...bars.map(b=>b.l)),range=high-low;
  if(!range)return empty();
  const found=new Map(),segments=new Map();
  function extremes(a,b){const key=a+':'+b;if(!segments.has(key)){let lo=Infinity,hi=-Infinity;for(let i=a;i<=b;i++){lo=Math.min(lo,bars[i].l);hi=Math.max(hi,bars[i].h);}segments.set(key,{lo,hi});}return segments.get(key);}
  const fit=(v,lo,hi)=>v>=lo&&v<=hi?1:Math.exp(-Math.min(Math.abs(v-lo),Math.abs(v-hi))*4);
  for(const threshold of levels){
    const pivots=zigzag(bars,threshold);
    for(const sign of [1,-1]){
      function visit(chosen,start){
        const n=chosen.length-1,q=chosen.map(x=>sign*x.price);
        if(n>=2){
          if(!valid(q))return;
          const last=chosen[n],after=last.i+1<bars.length?extremes(last.i+1,bars.length-1):null;
          const min=after?(sign===1?after.lo:-after.hi):Infinity,max=after?(sign===1?after.hi:-after.lo):-Infinity;
          const stale=n%2?max>q[n]:min<q[n];
          const broken=n===3?min<=q[1]:n===4?(min<=q[1]||(q[3]-q[2]<q[1]-q[0]&&max-q[4]>q[3]-q[2])):n===2?min<=q[0]:false;
          if(!stale&&!broken){
            const w1=q[1]-q[0],r2=(q[1]-q[2])/w1,w3=n>=3?q[3]-q[2]:null,r3=w3/w1,r4=n>=4?(q[3]-q[4])/w3:null;
            const durations=chosen.slice(1).map((x,i)=>x.i-chosen[i].i),balance=Math.min(...durations)/Math.max(...durations);
            // 100-point soft score: retracement 14, extension 12, wave4 6,
            // alternation 4, time balance 16, price/time coverage 22/16,
            // recency 8, completed-wave preference only 2. Unknowns get half credit.
            const s2=fit(r2,.5,.618),s3=n>=3?(r3>=1?Math.exp(-Math.min(...[1.618,2.618,4.236].map(k=>Math.abs(Math.log(r3/k))))):0):.5;
            const s4=r4===null?.5:fit(r4,.236,.5),alt=r4===null?.5:Math.min(1,Math.abs(r2-r4)/.3);
            const priceCoverage=(Math.max(...q)-Math.min(...q))/range,timeCoverage=(last.i-chosen[0].i)/(bars.length-1),recency=1-(bars.length-1-last.i)/(bars.length-1);
            const score=+(14*s2+12*s3+6*s4+4*alt+16*Math.sqrt(balance)+22*priceCoverage+16*timeCoverage+8*recency+2*(n-2)/3).toFixed(2);
            const points=chosen.map((x,n)=>({n,t:x.t,i:x.i+cut,price:x.price,confirmed:x.confirmed})),dir=sign===1?'up':'down';
            const projection=project(points,dir,bars.slice(last.i+1));
            const checks=[{name:'第2浪不越過起點',ok:true,detail:'使用盤中高低價'},
              {name:'第4浪不與第1浪重疊',ok:n>=4?true:null,detail:n>=4?'成立':'尚待第4浪完成'},
              {name:'第3浪不是最短',ok:n===5?true:null,detail:n===5?'成立':'尚待第5浪完成'},
              {name:'第2浪回撤',ok:r2>=.382&&r2<=.786,detail:(r2*100).toFixed(1)+'%'},
              {name:'第3浪延伸',ok:n>=3?r3>=1:null,detail:n>=3?r3.toFixed(3)+' 倍':'尚待確認'},
              {name:'第4浪回撤',ok:r4===null?null:r4>=.236&&r4<=.5,detail:r4===null?'尚待確認':(r4*100).toFixed(1)+'%'}];
            const key=dir+points.map(x=>x.i+':'+x.price).join(',');
            if(!found.has(key))found.set(key,{dir,points,score,checks,ratios:{wave2:r2,wave3:n>=3?r3:null,wave4:r4,timeBalance:balance,priceCoverage,timeCoverage},...projection});
          }
        }
        if(chosen.length===6)return;
        for(let j=start;j<pivots.length;j++){
          const p=pivots[j],wantHigh=chosen.length%2===1?sign===1:sign===-1;
          if(p.high!==wantHigh)continue;
          if(chosen.length){const prev=chosen[chosen.length-1];if(prev.i>=p.i)continue;const e=extremes(prev.i,p.i);
            if(Math.max(prev.price,p.price)!==e.hi||Math.min(prev.price,p.price)!==e.lo)continue;}
          visit([...chosen,p],j+1);
        }
      }
      visit([],0);
    }
  }
  // full：只留 0~5 浪剛好走完整段的數法（用來拆大浪裡的小浪）。
  if(full)for(const [k,c] of found)if(c.points.length!==6||c.points[0].i!==0||c.points[5].i!==ohlc.length-1)found.delete(k);
  const counts=[];
  for(const c of [...found.values()].sort((a,b)=>b.score-a.score||b.points.length-a.points.length||a.points[0].i-b.points[0].i)){
    if(counts.some(x=>x.dir===c.dir&&x.points.slice(0,4).every((p,i)=>c.points[i]&&p.i===c.points[i].i&&p.price===c.points[i].price)))continue;
    counts.push(c);if(counts.length===3)break;
  }
  return counts.length?{counts,note:notice,from}:empty();
}
// 最後一段推動浪裡的小浪；拆不出五浪就回空陣列。
function subwaves(ohlc,count){
  const n=count.points.length-1,k=n%2?n:n-1;if(k<1)return [];
  const base=ohlc.findIndex(b=>b.t===count.points[k-1].t),end=ohlc.findIndex(b=>b.t===count.points[k].t);
  const best=analyze(ohlc.slice(base,end+1),true).counts.find(c=>c.dir===count.dir);
  return best?best.points.slice(1,5).map(p=>({...p,label:k+'-'+p.n,after:k-1})):[];
}
root.Elliott={analyze,project,valid,subwaves};
if(typeof module!=='undefined')module.exports=root.Elliott;
})(typeof window!=='undefined'?window:globalThis);
