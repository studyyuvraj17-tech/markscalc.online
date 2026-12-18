"use strict";
const el = id => document.getElementById(id);
const show = (id, value) => el(id).textContent = value;
const fmt = value => (Math.abs(value)<1e-9 ? 0 : value).toFixed(2);

const cfg=JSON.parse(el('exam-settings').textContent);
const inputs=['correct','incorrect','other'].map(k=>el('input-'+k+'-0')).filter(Boolean);
const blankState=()=>cfg.groups.map(groups=>groups.map(()=>inputs.map(()=>'')));
let data=blankState(), mode=0, active=0, report='';

function scoreGroup([name,limit,weight,cost=weight/3],values) {
  const [right,wrong,other=0]=values.map(Number);
  const attempted=right+wrong+other;
  if(!values.every(v=>Number.isInteger(Number(v))&&Number(v)>=0)||attempted>limit) return null;
  const positive=right*weight, penalty=wrong*cost;
  return {name,limit,right,wrong,other,attempted,weight,positive,penalty,net:positive-penalty,skip:limit-attempted};
}

function choose(i) {
  active=i;
  const [label,limit,weight,cost=weight/3]=cfg.groups[mode][i];
  show('current-label',label);
  el('input-total-0').value=limit;
  show('hint-pos-mark-0','+'+weight);
  show('hint-neg-mark-0','−'+(cost===.25?'0.25':cost.toFixed(4)));
  inputs.forEach((input,k)=>{
    input.max=limit;
    input.value=data[mode][i][k];
  });
  el('sections').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
  render();
}

function changeMode(next) {
  mode=next;
  cfg.modes.forEach((m,i)=>el('mode-'+i).setAttribute('aria-pressed',String(i===mode)));
  const host=el('sections'), groups=cfg.groups[mode];
  host.replaceChildren();
  host.hidden=groups.length===1;
  if(!host.hidden) {
    let row;
    groups.forEach(([name],i)=>{
      if(i%2===0 && groups.length!==3 || !i){
        row=document.createElement('div');
        row.className='ldc-tabs';
        host.append(row);
      }
      const b=document.createElement('button');
      b.type='button';
      b.textContent=name;
      b.setAttribute('aria-controls','current');
      b.onclick=()=>choose(i);
      row.append(b);
    });
  }
  choose(0);
}

function readInputs() {
  data[mode][active]=inputs.map(input=>input.validity.badInput?NaN:input.value);
  render();
}

function targetAdvice(rows,net) {
  const t=el('target');
  if(!Number.isFinite(t.valueAsNumber)||!t.validity.valid)return 'Choose a practice target from 0 to '+cfg.max+'.';
  let gap=t.valueAsNumber-net;
  if(gap<=1e-9)return 'Practice target met by '+fmt(-gap)+' marks.';
  const start=gap;
  let needed=0;
  for(const r of [...rows].sort((a,b)=>b.weight-a.weight)){
    const take=Math.min(r.skip,Math.ceil((gap-1e-9)/r.weight));
    gap-=take*r.weight;
    needed+=take;
    if(gap<=1e-9)break;
  }
  return fmt(start)+' marks short. '+(gap>1e-9?'Even all skipped answers correct would leave a gap of '+fmt(gap)+'.':'At least '+needed+' skipped '+(needed===1?'answer':'answers')+' would need to be correct, highest values first.');
}

function render(){
  const groups=cfg.groups[mode], rows=groups.map((g,i)=>scoreGroup(g,data[mode][i]));
  const r=rows[active], bad=rows.indexOf(null);
  show('copy-status','');
  show('live-pos-badge-0',r?'+'+fmt(r.positive):'—');
  show('live-neg-badge-0',r?'−'+fmt(r.penalty):'—');
  show('stat-attempted-0',r?r.attempted:'—');
  show('stat-unattempted-0',r?r.skip:'—');
  show('stat-attempt-rate-0',r?fmt(100*r.attempted/r.limit)+'%':'—');
  el('validation-warning').classList.toggle('hidden',bad<0);
  for(const id of ['copy','print','download'])el(id).disabled=bad>=0;
  el('breakdown').replaceChildren();
  report='';
  if(bad>=0){
    show('validation-text',groups[bad][0]+': enter non-negative whole counts totalling at most '+groups[bad][1]+'.');
    for(const id of ['result-net-score','score-percentage-pill','result-four-decimal','result-positive','result-negative','result-accuracy','result-pos-formula','result-neg-formula','legend-right','legend-wrong','legend-left','qualification','target-result'])show(id,'—');
    for(const id of ['bar-correct','bar-incorrect','bar-unattempted'])el(id).style.width='0%';
    return;
  }
  const sum=key=>rows.reduce((s,row)=>s+row[key],0);
  const net=sum('net'), attempted=sum('attempted'), wrong=sum('wrong')+sum('other');
  show('result-net-score',fmt(net));
  show('score-percentage-pill',fmt(net*100/cfg.max)+'% Marks');
  show('result-four-decimal','Raw: '+(Math.abs(net)<1e-9?0:net).toFixed(4));
  show('result-positive','+'+fmt(sum('positive')));
  show('result-negative','−'+fmt(sum('penalty')));
  show('result-pos-formula',sum('right')+' correct');
  show('result-neg-formula',sum('wrong')+(inputs.length===3?' wrong MCQs':' wrong'));
  show('result-accuracy',attempted?fmt(sum('right')*100/attempted)+'%':'—');
  for(const [bar,key,n] of [['correct','right',sum('right')],['incorrect','wrong',wrong],['unattempted','left',sum('skip')]]){
    show('legend-'+key,n);
    el('bar-'+bar).style.width=100*n/cfg.count+'%';
  }
  function line(title,value){
    const div=document.createElement('div'), span=document.createElement('span');
    div.className='flex justify-between font-bold';
    div.textContent=title;
    span.textContent=value;
    div.append(span);
    el('breakdown').append(div);
  }
  rows.forEach(x=>line(x.name,fmt(x.net)+' / '+x.limit*x.weight));
  let note='Skipped answers earn zero. This is a raw estimate.';
  if(cfg.slug==='nda-marks-calculator'){
    if(mode)line('GAT total',fmt(rows[1].net+rows[2].net)+' / 600');
    note='Maths '+fmt(rows[0].net/3)+'% · GAT '+fmt((net-rows[0].net)/6)+'% · Written only';
  }
  if(inputs.length===3){
    if(mode){
      line('General Aptitude',fmt(rows[0].net+rows[1].net)+' / 15');
      line('Subject',fmt(rows[2].net+rows[3].net)+' / 85');
    }
    note=sum('other')+' wrong MSQ/NAT answers without penalty. Raw marks only.';
  }
  if(el('ncc'))note='NCC incentive: +'+fmt(Number(el('ncc').value))+' separately, subject to verification. Excluded from raw marks.';
  if(cfg.slug==='rrb-group-d-marks-calculator')note='Correcting '+wrong+' wrong responses would recover '+fmt(wrong*4/3)+' marks. No shift normalization applied.';
  show('qualification',note);
  show('target-result',targetAdvice(rows,net));
  report=[cfg.name+' · '+cfg.modes[mode], 'Estimated raw marks: '+fmt(net)+' / '+cfg.max,
    ...rows.map(x=>x.name+': '+fmt(x.net)+' · '+x.right+' correct, '+x.wrong+(inputs.length===3?' wrong MCQ, '+x.other+' wrong MSQ/NAT':' wrong')+', '+x.skip+' skipped'),
    'Penalty: '+fmt(sum('penalty')),note,'https://markscalc.online/'+cfg.slug].join('\n');
}

inputs.forEach(input=>input.oninput=readInputs);
document.querySelectorAll('[data-step]').forEach(button=>{
  button.onclick=()=>{
    const input=el('input-'+button.dataset.field+'-0');
    input.value=Math.min(Number(input.max),Math.max(0,Number(input.value)+Number(button.dataset.step)));
    readInputs();
  };
});
cfg.modes.forEach((m,i)=>el('mode-'+i).onclick=()=>changeMode(i));
el('target').oninput=render;
if(el('ncc'))el('ncc').onchange=render;
el('calculate').onclick=()=>{
  readInputs();
  if(report)el('results-dashboard').focus();
  else el('validation-warning').scrollIntoView({block:'center'});
};
el('reset').onclick=()=>{
  data=blankState();
  el('target').value=cfg.target;
  if(el('ncc'))el('ncc').value='0';
  changeMode(0);
};
el('sample').onclick=()=>{
  const i=cfg.sample.length===cfg.groups[0].length?0:1;
  if(data[i].some(row=>row.some(v=>Number(v)))&&!confirm('Replace counts in '+cfg.modes[i]+' with the example?'))return;
  data[i]=cfg.sample.map(row=>row.slice());
  changeMode(i);
  el('calculate').onclick();
};
const menu=el('categories-menu'), mobile=el('mobile-menu'), toggle=el('mobile-menu-btn');
toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(!mobile.classList.toggle('hidden')));
document.addEventListener('click',event=>{
  if(!menu.contains(event.target))menu.open=false;
  if(!mobile.contains(event.target)&&!toggle.contains(event.target)){
    mobile.classList.add('hidden');
    toggle.setAttribute('aria-expanded','false');
  }
});
document.addEventListener('keydown',event=>{if(event.key==='Escape')menu.open=false;});
el('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(report);show('copy-status','Report copied.'); }
  catch { show('copy-status','Clipboard unavailable. Use Download report.'); }
};
el('download').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
  link.download = cfg.slug+'.txt';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el('print').onclick = () => window.print();
changeMode(0);
