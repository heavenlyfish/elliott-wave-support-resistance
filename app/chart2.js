(function(){
'use strict';
const $=id=>document.getElementById(id),colors={optimistic:'#3f9f55',neutral:'#cf7d2e',conservative:'#cc3a30'},esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),fmt=n=>String(+n.toFixed(Math.abs(n)>=100?1:2)),target=a=>a[0]===a[1]?fmt(a[0]):a.map(fmt).join('～');
let data,range,analysis,index=0,changed=null;
function draw(){
 const original=analysis.counts[index],count=changed||original;$('endpoint-error').textContent='';
 $('counts').innerHTML=analysis.counts.map((c,i)=>'<button type="button" aria-pressed="'+(i===index)+'" data-count="'+i+'">數法 '+(i+1)+'</button>').join('');
 $('counts').querySelectorAll('button').forEach(b=>b.onclick=()=>{index=+b.dataset.count;changed=null;draw();});
 $('endpoint-form').hidden=!(original&&original.points.length===4&&original.points.at(-1).confirmed===false);
 if(!count){$('stage').textContent='這段期間沒有符合規則的數法。'+analysis.note;$('chart2').innerHTML='';$('scenarios').innerHTML='<p>沒有符合規則的數法，因此不提供情境價位。</p>';$('checks').textContent='參考分數：沒有可評分的數法。';ChartTwo.current=null;return;}
 ChartTwo.current=count;
 const flip=count.points.length===6,word=(count.dir==='up')!==flip?'跌破':'突破';
 $('stage').textContent=count.stage+' ｜ '+word+' '+fmt(count.invalidation.price)+'，這個數法就不成立。'+count.invalidation.reason+(analysis.note?'；'+analysis.note:'');
 if(!$('endpoint-form').hidden){$('endpoint').value=count.points[3].price;$('endpoint').min=count.dir==='up'?original.points[3].price:'';$('endpoint').max=count.dir==='down'?original.points[3].price:'';}
 const subs=Elliott.subwaves(range,count),points=[];
 count.points.forEach((p,i)=>{points.push({...p,label:p.n===0?'起點':'第'+p.n+'浪'+(p.confirmed===false?'（假設終點）':''),major:true});points.push(...subs.filter(s=>s.after===i).sort((a,b)=>a.t.localeCompare(b.t)));});
 const values=[...points.map(p=>p.price),...count.scenarios.flatMap(s=>[...s.path.map(p=>p.price),...s.target])],min=Math.min(...values),max=Math.max(...values),span=Math.max(max-min,max*.12),unit=10**Math.floor(Math.log10(span/6)),step=[1,2,2.5,5,10].find(k=>k*unit>=span/6)*unit,bottom=Math.max(0,Math.floor((min-span*.12)/step)*step),top=Math.ceil((max+span*.18)/step)*step;
 const W=1040,H=650,Y=p=>555-(p-bottom)/(top-bottom)*460,X=i=>80+i*470/Math.max(1,points.length-1),parts=[],labels=[],boxes=[];
 const line=(x1,y1,x2,y2,color,dash=false,width=3)=>parts.push('<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-width="'+width+'"'+(dash?' stroke-dasharray="8 6"':'')+'/>');
 const text=(x,y,value,color='#626970',size=14,anchor='start',weight='normal')=>parts.push('<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'" stroke="#fff" stroke-width="4" paint-order="stroke" stroke-linejoin="round">'+esc(value)+'</text>');
 const dots=[],dot=(x,y,color,r=5)=>dots.push('<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+color+'"/>');
 parts.push('<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="既有波浪與未來情境推演，橫軸只代表順序"><rect x="575" y="48" width="450" height="545" rx="14" fill="#f6f7f9"/>');
 text(270,30,'已走過的波浪','#272b30',18,'middle','bold');text(800,30,'未來情境推演','#272b30',18,'middle','bold');
 for(let p=bottom;p<=top+.001;p+=step){const y=Y(p);line(65,y,1010,y,'#e0e3e6',true,1);text(54,y+5,String(+p.toFixed(2)),'#777',14,'end');}
 points.forEach((p,i)=>{const x=X(i),y=Y(p.price);if(i)line(X(i-1),Y(points[i-1].price),x,y,'#64748b',p.confirmed===false,4);dot(x,y,'#64748b',p.major?6:4);const high=i===0?p.price>points[1]?.price:p.price>points[i-1].price;labels.push({x,y:y+(high?-46:28),high,anchor:'middle',lines:[fmt(p.price),p.label],color:'#30363d',point:{x,y},size:16});});
 const last=points.at(-1),start={x:X(points.length-1),y:Y(last.price)};
 count.scenarios.forEach(s=>{const color=colors[s.color];let prior=start;s.path.forEach((p,i)=>{const final=i===s.path.length-1,x=final?866:710,y=Y(p.price);line(prior.x,prior.y,x,y,color,true,3);dot(x,y,color,6);if(!final)labels.push({x:x+17,y:y+20,anchor:'start',lines:[fmt(p.price)],color,point:{x,y},size:17});prior={x,y};});
 const a=Y(s.target[1]),b=Y(s.target[0]);parts.push('<rect x="855" y="'+(a===b?a-3:a)+'" width="160" height="'+Math.max(6,b-a)+'" rx="4" fill="'+color+'" opacity=".15"/>');labels.push({x:1010,y:a-13,anchor:'end',lines:[target(s.target)],color,point:prior,size:17});
 });
 // 將標籤當成矩形，保留上下 16px 的閱讀距離；移開時連回原點。
 labels.forEach(l=>{const widths=l.lines.map((s,i)=>Array.from(s).reduce((n,c)=>n+(/[\u2e80-\uffff]/.test(c)?(i?13:l.size):(i?7:9)),0)),width=Math.max(...widths),height=l.lines.length===1?20:46;
 let x=l.anchor==='middle'?l.x-width/2:l.anchor==='end'?l.x-width:l.x;x=Math.max(65,Math.min(W-12-width,x));let y=Math.max(62,Math.min(572-height,l.y-16)),chosen=y;
 const hit=(yy)=>boxes.some(b=>x<b.x+b.w+8&&x+width+8>b.x&&yy<b.y+b.h+20&&yy+height+20>b.y);
 if(hit(y)){for(let n=1;n<40;n++){let a=y-n*8,b=y+n*8;if(a>=62&&!hit(a)){chosen=a;break;}if(b+height<=585&&!hit(b)){chosen=b;break;}}}
 if(Math.abs(chosen-y)>16)line(l.point.x,l.point.y,x+width/2,chosen+height/2,l.color,false,.7);
 const box={x,y:chosen,w:width,h:height};boxes.push(box);l.lines.forEach((t,i)=>text(x,chosen+16+i*24,t,i?'#68717b':l.color,i?13:l.size,'start',i?'normal':'bold'));
 });
 if(!count.scenarios.length)text(790,300,'推演的價位都已經走過，請看其他數法','#68717b',16,'middle');
 const stage=count.points.length===3?'第 3 浪目標':count.points.length===6?'修正目標':'第 5 浪目標';
 if(count.scenarios.some(s=>s.path.length===2))text(710,620,'第 4 浪回撤','#272b30',18,'middle','bold');text(895,620,stage,'#272b30',18,'middle','bold');
 parts.push(...dots,'</svg>');$('chart2').innerHTML=parts.join('');ChartTwo.labelBoxes=boxes;ChartTwo.axis={bottom,top};
 const paired=count.scenarios.some(s=>s.path.length===2);
 $('scenarios').innerHTML=count.scenarios.length?'<table><thead><tr><th>情境</th>'+(paired?'<th>第 4 浪回撤</th><th>第 4 浪'+(count.dir==='up'?'低':'高')+'點</th>':'')+'<th>'+stage+'</th></tr></thead><tbody>'+count.scenarios.map(s=>'<tr><td class="'+s.color+'"><b>'+esc(s.name)+'</b></td>'+(paired?'<td>'+(s.retrace==null?'不適用':(s.retrace*100).toFixed(1)+'%')+'</td><td class="'+s.color+'">'+fmt(s.path[0].price)+'</td>':'')+'<td class="'+s.color+'"><b>'+target(s.target)+'</b></td></tr>').join('')+'</tbody></table><p class="muted">虛線為假設情境，橫軸只代表順序，不代表時間。</p>':'<p>推演的價位都已經走過，請看其他數法。</p>';
 $('checks').innerHTML='<p><b>規則檢查</b>（'+(changed?'依你假設的 '+fmt(count.points[3].price)+' 推演，所以不顯示參考分數':'參考分數 '+count.score+'，不是機率')+'）</p>'+count.checks.map(c=>'<p>'+(c.ok===true?'✓ 成立':c.ok===false?'△ 不在常見範圍':'○ 尚待確認')+'：'+esc(c.name)+'，'+esc(c.detail)+'</p>').join('')+'<p><b>其他參考價位：</b>'+ (count.refs.length?count.refs.map(r=>esc(r.label)+' '+fmt(r.price)).join('；'):'這個階段沒有其他參考價位。')+'</p>'+count.scenarios.map(s=>'<p><span class="'+s.color+'">'+esc(s.name)+'</span>：'+esc(s.how)+'</p>').join('');
}
$('endpoint-form').addEventListener('submit',e=>{e.preventDefault();const original=analysis.counts[index],value=Number($('endpoint').value),actual=original.points[3].price;
 if(!$('endpoint').value||!Number.isFinite(value)||value<=0||(original.dir==='up'?value<actual:value>actual)){$('endpoint-error').textContent='請輸入'+(original.dir==='up'?'大於或等於 ':'小於或等於 ')+actual+' 的正數。';return;}
 const pts=original.points.map((p,i)=>i===3?{...p,price:value}:p);changed={...original,points:pts,...Elliott.project(pts,original.dir)};draw();
});
$('endpoint-reset').onclick=()=>{changed=null;draw();};
window.ChartTwo={render(d,period){data=d;range=d.bars.slice(-period);analysis=Elliott.analyze(range);let used=period;if(!analysis.counts.length&&period!==252){range=d.bars.slice(-252);analysis=Elliott.analyze(range);used=252;}
 index=0;changed=null;$('wave-period').textContent='波浪期間：'+({63:'3 個月',126:'6 個月',252:'1 年'}[used])+(used!==period?'（原選期間沒有數法，已自動改試 1 年）':'')+'；實際資料 '+range[0].t+' ～ '+range.at(-1).t+'，共 '+range.length+' 個交易日。';ChartTwo.analysis=analysis;draw();}};
})();
