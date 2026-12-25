import { mount } from './game.mjs'
'use strict';
const $=s=>document.getElementById(s);
const num=x=>x.toLocaleString('en-CA');
const day=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'});
const {areas,history:records}=STAYS;
const wards=Object.keys(areas);
const options=(el,pairs)=>el.replaceChildren(...pairs.map(([label,key])=>new Option(label,key)));
const dates=records.map((v,i)=>[day(v.date),i]).reverse();
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
const show=(id,s)=>$(id).textContent=s;
const byRate=()=>$('mode').value==='rate';
const rate=(r,k)=>1000*r.counts[k]/areas[k].dwellings;
const measure=(r,k)=>byRate()?rate(r,k):r.counts[k];
const val=n=>byRate()?n.toFixed(1):num(n);
const sign=n=>n>0?'+'+num(n):num(n);
const tag=(name,s)=>{const el=document.createElement(name);el.textContent=s;return el};
const svg=(name,attrs)=>{const e=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);return e};
options($('pick'),wards.map(k=>[k+' · '+areas[k].name,k]));
$('pick').value='10';
for(const k of ['when','end','base'])options($(k),dates);
$('base').value='0';
const map=$('map');
map.setAttribute('viewBox','0 0 980 '+STAYS.height);
const paths={},labels={};
for(const k of wards){
 const a=areas[k],p=svg('path',{d:a.path,role:'button',tabindex:0}),[x,y]=a.label;
 p.append(svg('title',{}));
 p.onclick=()=>select(k);
 p.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select(k)}};
 const label=svg('text',{x,y:y+7});label.textContent=k;
 paths[k]=p;labels[k]=label;
}
map.append(...Object.values(paths),...Object.values(labels));
function select(k){$('pick').value=k;fromMap()}
function row(target,name,amount,width,action,active){
 const node=tag(action?'button':'div','');
 if(action){node.onclick=action;node.setAttribute('aria-pressed',active)}
 else node.className='barrow';
 const meter=tag('span',''),fill=tag('i','');
 meter.className='meter';fill.style.width=width+'%';meter.append(fill);
 node.append(tag('span',name),meter,tag('b',amount));$(target).append(node);
}
function ranking(){
 const r=records[+$('when').value],sort=$('sort').value,word=$('filter').value.trim().toLowerCase();
 const max=Math.max(...wards.map(k=>measure(r,k)));
 const sorted=[...wards].sort((k,j)=>sort==='ward'?k-j:(sort==='high'?1:-1)*(measure(r,j)-measure(r,k)));
 $('list').replaceChildren();
 for(const k of sorted){
  let name=k+' · '+areas[k].name;
  if(!name.toLowerCase().includes(word))continue;
  row('list',name,val(measure(r,k)),measure(r,k)/max*100,()=>{select(k);$('mapTitle').scrollIntoView({block:'start'});$('pick').focus({preventScroll:true})},$('pick').value===k);
 }
 if(!$('list').childElementCount)show('list','No matching ward. Try a different name or number.');
}
function changes(){
 const k=$('pick').value;
 $('compare').hidden=records.length===1;
 $('trend').replaceChildren();
 if(records.length===1){show('history','The archive starts on '+day(records[0].date)+' with '+num(records[0].counts[k])+' registrations in '+areas[k].name+'. A second city file date is needed to measure change.');return}
 const a=+$('base').value,b=+$('end').value;
 if(a>=b){show('history','Choose an earlier start and a later end.');return}
 show('history',areas[k].name+' went from '+num(records[a].counts[k])+' to '+num(records[b].counts[k])+' registrations ('+sign(records[b].counts[k]-records[a].counts[k])+'). The change across Toronto was '+sign(sum(records[b].counts)-sum(records[a].counts))+'.');
 const days=records.slice(a,b+1), max=Math.max(...days.map(r=>r.counts[k]));
 for(const r of days.filter((_,i)=>i%Math.ceil(days.length/10)===0||i===days.length-1))row('trend',day(r.date),num(r.counts[k]),100*r.counts[k]/max);
}
function render(){
 const r=records[+$('when').value],k=$('pick').value,total=sum(r.counts),n=r.counts[k],v=measure(r,k),a=areas[k];
 const title=byRate()?'registrations per 1,000 occupied private dwellings in 2021':'registrations';
 const thresholds=byRate()?[0,2,4,8,16]:[0,100,200,400,800];
 const palette=['#d4efcb','#98d7ab','#4ab599','#087d70','#063c3d'];
 show('total',num(total)+' citywide · '+day(r.date));
 show('rank','Ward '+k+' · Rank '+(1+wards.filter(i=>measure(r,i)>v).length)+' of '+wards.length);
 show('chosen',a.name);show('amount',val(v));show('unit',title);
 show('share',(100*n/total).toFixed(1)+'%');show('homes',num(a.dwellings));
 show('context',byRate()?num(n)+' registrations here. Toronto averages '+(1000*total/STAYS.toronto2021).toFixed(1)+' per 1,000 using the same 2021 benchmark.':'That’s '+rate(r,k).toFixed(1)+' registrations per 1,000 homes counted as occupied in 2021.');
 show('fresh','Checked '+day(STAYS.checked.slice(0,10))+' UTC');
 const key=$('key');key.replaceChildren(tag('strong',byRate()?'Per 1,000 · 2021 homes':'Count'));
 thresholds.forEach((low,i)=>{const e=tag('span',thresholds[i+1]?low+(byRate()?' to <':'–')+(thresholds[i+1]-(byRate()?0:1)):low+'+');const chip=tag('i','');chip.style.background=palette[i];e.prepend(chip);key.append(e)});
 for(const j of wards){
  const score=measure(r,j),bin=thresholds.filter(t=>(byRate()?+score.toFixed(1):score)>=t).length-1,p=paths[j];
  const label=areas[j].name+' · '+val(score)+' '+title;
  p.setAttribute('fill',palette[bin]);p.setAttribute('aria-pressed',k===j);p.setAttribute('aria-label',label);
  p.firstChild.textContent=label;labels[j].setAttribute('fill',bin>2?'white':'#052f29');
 }
 show('caption',day(r.date)+' · '+title+'. Select a row to find it on the map.');
 show('typesNote',day(r.date)+' · Toronto, all wards combined. Each bar shows a share of '+num(total)+' registrations.');
 $('types').replaceChildren();
 for(const [t,count] of Object.entries(r.types).sort((a,b)=>b[1]-a[1]))row('types',t+' · '+num(count),(100*count/total).toFixed(1)+'%',100*count/total);
 ranking();changes();
}
const fromMap=mount(STAYS,{$,day,num,options,show,render});
for(const id of ['pick','mode','when'])$(id).onchange=fromMap;
$('sort').onchange=ranking;$('filter').oninput=ranking;
$('base').onchange=changes;$('end').onchange=changes;
