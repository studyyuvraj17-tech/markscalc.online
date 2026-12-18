"use strict";
const el = id => document.getElementById(id);
const show = (id, value) => el(id).textContent = value;
const fmt = value => (Math.abs(value)<1e-9 ? 0 : value).toFixed(2);

const cfg=JSON.parse(el('exam-settings').textContent);
const inputs=['correct','incorrect','other'].map(k=>el('input-'+k+'-0')).filter(Boolean);
const blankState=()=>cfg.groups.map(groups=>groups.map(()=>inputs.map(()=>'')));
let data=blankState(), mode=0, active=0, report='';

function scoreGroup([name,limit,weight,cost=weight/3],values) {
  const [right,wrong,blank=0]=values.map(Number);
  const attempted=right+wrong;
  if(!values.every(v=>Number.isInteger(Number(v))&&Number(v)>=0)||attempted+blank>limit) return null;
  const positive=right*weight, penalty=(wrong+blank)*cost;
  return {name,limit,right,wrong,blank,attempted,weight,positive,penalty,net:positive-penalty,skip:limit-attempted-blank};
}

function choose(i) {
  active=i;
  loadSheet();
  const [label,limit,weight,cost=weight/3]=cfg.groups[mode][i];
  show('current-label',label);
  el('input-total-0').value=limit;
  show('hint-pos-mark-0',weight===1?'+1':'+5/3');
  show('hint-neg-mark-0',weight===1?'−1/3':'−5/9');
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
  const current=inputs.map(input=>input.validity.badInput?NaN:input.value);
  if(current.some((v,i)=>Number(v)!==Number(data[mode][active][i])))sheet().applied=null;
  data[mode][active]=current;
  preview();
  render();
}

function targetAdvice(rows,net) {
  const t=el('target');
  if(!Number.isFinite(t.valueAsNumber)||!t.validity.valid)return 'Choose a practice target from 0 to '+cfg.max+'.';
  const gap=t.valueAsNumber-net;
  if(gap<=1e-9)return 'Practice target met by '+fmt(-gap)+' marks.';
  // Recover the penalty as well as the positive marks when fixing a wrong answer.
  const options=rows.flatMap((r,i)=>[
    {n:r.wrong,gain:r.weight+(cfg.groups[mode][i][3]??r.weight/3),label:r.name+' wrong'},
    {n:r.blank,gain:r.weight*4/3,label:r.name+' blank'},
    {n:r.skip,gain:r.weight,label:r.name+' remaining'}
  ]).sort((a,b)=>b.gain-a.gain);
  let left=gap;
  const plan=[];
  for(const o of options){
    if(left<=1e-9)break;
    const n=Math.min(o.n,Math.ceil((left-1e-9)/o.gain));
    if(n){plan.push(n+' × '+o.label);left-=n*o.gain;}
  }
  return fmt(gap)+' marks short. One way to reach '+fmt(net+gap-left)+' is to get these right: '+plan.join(', ')+'.';
}

function render(){
  const groups=cfg.groups[mode], rows=groups.map((g,i)=>scoreGroup(g,data[mode][i]));
  const r=rows[active], bad=rows.indexOf(null);
  show('copy-status','');
  show('live-pos-badge-0',r?'+'+fmt(r.positive):'—');
  show('live-neg-badge-0',r?'−'+fmt(r.wrong*r.weight/3):'—');
  show('stat-attempted-0',r?r.attempted:'—');
  show('stat-unattempted-0',r?(sheet().applied?.size??r.limit)-r.attempted-r.blank:'—');
  show('stat-attempt-rate-0',r?fmt(100*r.attempted/r.limit)+'%':'—');
  el('validation-warning').classList.toggle('hidden',bad<0);
  for(const id of ['copy','print','download'])el(id).disabled=bad>=0;
  el('breakdown').replaceChildren();
  report='';
  snapshot=null;
  el('save-mock').disabled=true;
  for(const id of ['review-note','progress-note','mock-message'])show(id,'');
  if(bad>=0){
    show('validation-text',groups[bad][0]+': enter non-negative whole counts totalling at most '+groups[bad][1]+'.');
    for(const id of ['result-net-score','score-percentage-pill','result-four-decimal','result-positive','result-negative','result-accuracy','result-pos-formula','result-neg-formula','legend-right','legend-wrong','legend-left','qualification','target-result'])show(id,'—');
    for(const id of ['bar-correct','bar-incorrect','bar-unattempted'])el(id).style.width='0%';
    return;
  }
  const sum=key=>rows.reduce((s,row)=>s+row[key],0);
  const net=sum('net'), attempted=sum('attempted'), wrong=sum('wrong'), blanks=sum('blank');
  show('result-net-score',fmt(net));
  show('score-percentage-pill',fmt(net*100/cfg.max)+'% Marks');
  show('result-four-decimal','Raw: '+(Math.abs(net)<1e-9?0:net).toFixed(4));
  show('result-positive','+'+fmt(sum('positive')));
  show('result-negative','−'+fmt(sum('penalty')));
  show('result-pos-formula',sum('right')+' correct');
  show('result-neg-formula',wrong+' wrong + '+blanks+' blank');
  show('result-accuracy',attempted?fmt(sum('right')*100/attempted)+'%':'—');
  for(const [bar,key,n] of [['correct','right',sum('right')],['incorrect','wrong',wrong+blanks],['unattempted','left',sum('skip')]]){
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
  rows.forEach(x=>line(x.name,fmt(x.net)+' / '+Number(fmt(x.limit*x.weight))));
  line('Fully blank',blanks+' / 12');
  let note=blanks>12?'Disqualification warning: more than 12 fully blank questions across the paper.':'Fully blank deduction: −'+fmt(blanks*cfg.max/360)+' marks. Marked E costs zero.';
  el('qualification').classList.toggle('text-red-600',blanks>12);
  const applied=sheets[mode].map(d=>d.applied);
  const missing=rows.filter((x,i)=>!applied[i]&&data[mode][i].every(v=>v==='')).map(r=>r.name);
  const incomplete=rows.reduce((a,x,i)=>a+(applied[i]?x.limit-applied[i].size:0),0);
  const progress=[missing.length?'No counts yet: '+missing.join(', '):'',incomplete?incomplete+' positions outside the pasted lists.':''].filter(Boolean).join('. ');
  if(!progress&&cfg.max===120&&blanks<=12)note+=' '+(net>=48-1e-9?'At or above':'Below')+' the 48/120 written minimum. Selection depends on the official result.';
  show('qualification',note);
  show('progress-note',progress&&(attempted||applied.some(Boolean))?'Partial score · '+progress:'');
  show('left-label',progress?'Remaining':'Option E');
  show('stat-left-label',!applied[active]&&missing.includes(r.name)?'Remaining':'Option E');
  const focus=rows.map((x,i)=>({label:x.name,mistakes:x.wrong+x.blank,loss:(x.wrong+x.blank)*x.weight+x.penalty})).sort((a,b)=>b.loss-a.loss)[0];
  const review=focus.mistakes?(rows.length>1?'Review '+focus.label+' first. ':'')+'Correcting '+focus.mistakes+' wrong or blank response'+(focus.mistakes===1?'':'s')+' would add '+fmt(focus.loss)+' marks including recovered penalties.':attempted?'All attempted answers are correct.':'';
  const detail=rows.length>1?rows.map(x=>x.name+': '+x.attempted+' attempted, '+(x.attempted?fmt(100*x.right/x.attempted)+'% accuracy':'no attempts')).join(' · '):'';
  show('review-note',[review,detail].filter(Boolean).join(' '));
  const target=targetAdvice(rows,net);
  show('target-result',target);
  const corrections=applied.flatMap((a,i)=>a?a.items.map(item=>rows[i].name+' '+reviewLine(item)):[]);
  if(!progress&&(attempted||blanks||applied.some(Boolean))){
    snapshot={score:net,accuracy:el('result-accuracy').textContent,sections:rows.map(x=>x.name+' '+fmt(x.net)).join(' · ')+' · '+blanks+' blank'+(blanks>12?' (over limit)':'')};
    el('save-mock').disabled=false;
  }else show('mock-message','Complete all groups to save a comparable mock. Enter 0 for a section you skipped.');

  report=[cfg.name+' · '+cfg.modes[mode], 'Estimated raw marks: '+fmt(net)+' / '+cfg.max,
    ...rows.map(x=>x.name+': '+fmt(x.net)+' · '+x.right+' correct, '+x.wrong+' wrong, '+x.blank+' fully blank, '+x.skip+(progress?' remaining':' marked E')),
    'Penalty: '+fmt(sum('penalty')),note,progress,review,detail,target,...corrections,'https://markscalc.online/'+cfg.slug].join('\n');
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
el('calculate').onclick=()=>{
  readInputs();
  if(report)el('results-dashboard').focus();
  else el('validation-warning').scrollIntoView({block:'center'});
};
el('reset').onclick=()=>{
  data=blankState();
  sheets=drafts();
  el('key-check').open=false;
  el('target').value=cfg.target;
  changeMode(0);
};
el('sample').onclick=()=>{
  const i=cfg.sample.length===cfg.groups[0].length?0:1;
  if(data[i].some(row=>row.some(v=>Number(v)))&&!confirm('Replace counts in '+cfg.modes[i]+' with the example?'))return;
  sheets[i].forEach(d=>d.applied=null);
  data[i]=cfg.sample.map(row=>row.slice());
  changeMode(i);
  el('calculate').onclick();
};


const drafts=()=>cfg.groups.map(groups=>groups.map(()=>({key:'',answers:'',applied:null})));
let sheets=drafts(), snapshot=null;
const sheet=()=>sheets[mode][active];

function checkList(keyText,answerText,limit){
  const tokens=s=>{
    const clean=s.trim().toUpperCase().replace(/[−–—]/g,'-');
    if(!clean)return [];
    if(/^[,;]|[,;]$|[,;]\s*[,;]/.test(clean))throw Error('Missing position. Use E for a skip or - for a fully blank question.');
    if(/^[A-E\s-]+$/.test(clean))return [...clean.replace(/\s/g,'')];
    return clean.split(/[\s,;]+/).map(x=>/^[1-5]$/.test(x)?'ABCDE'[+x-1]:x);
  };
  const keys=tokens(keyText),answers=tokens(answerText);
  if(!keys.length||keys.length!==answers.length)throw Error(keys.length+' key entries and '+answers.length+' responses. Include E and blank positions.');
  if(keys.length>limit)throw Error('Only '+limit+' questions in this section.');
  const result={counts:[0,0,0],items:[],size:keys.length};
  keys.forEach((key,i)=>{
    const answer=answers[i], number=i+1;
    if(!/^[A-D]$/.test(key))throw Error('Position '+number+': key must be A–D or 1–4.');
    if(!/^[A-E-]$/.test(answer))throw Error('Position '+number+': use A–E, 1–5 or -.');
    if(answer===key){result.counts[0]++;return;}
    if(answer==='-')result.counts[2]++;
    else if(answer!=='E')result.counts[1]++;
    result.items.push({number,key,answer});
  });
  return result;
}
function reviewLine(x){
  return '#'+x.number+' · '+(x.answer==='-'?'Fully blank':x.answer==='E'?'Marked E':'You: '+x.answer)+' · Key: '+x.key;
}
function preview(){
  const d=sheet(), group=cfg.groups[mode][active], box=el('mistakes');
  d.key=el('key').value;
  d.answers=el('answers').value;
  box.replaceChildren();
  el('apply-key').disabled=true;
  show('apply-key','Use these counts');
  if(!d.key.trim()&&!d.answers.trim()){
    show('key-preview','Paste both lists to preview your marks.');
    return;
  }
  try {
    const result=checkList(d.key,d.answers,group[1]);
    const r=scoreGroup(group,result.counts);
    const before=scoreGroup(group,data[mode][active]);
    const diff=before?r.net-before.net:0;
    const change=before&&Math.abs(diff)>1e-9?' ('+(diff>0?'+':'')+fmt(diff)+' vs current section)':'';
    show('key-preview',result.size+'/'+group[1]+' checked · '+r.right+' correct · '+r.wrong+' wrong · '+r.blank+' blank · '+(result.size-r.attempted-r.blank)+' marked E · '+fmt(r.net)+' marks'+change);
    for(const item of result.items){
      const p=document.createElement('p');
      p.textContent=reviewLine(item);
      box.append(p);
    }
    const unchanged=d.applied&&d.applied.keyText===d.key&&d.applied.responseText===d.answers;
    if(unchanged)show('apply-key','Counts applied');
    el('apply-key').disabled=!!unchanged;
    return result;
  } catch(error){show('key-preview',error.message);}
}
function loadSheet(){
  const d=sheet();
  el('key').value=d.key;
  el('answers').value=d.answers;
  show('key-scope',cfg.groups[mode][active][0]+' · '+cfg.groups[mode][active][1]+' questions');
  preview();
}
el('key').oninput=el('answers').oninput=preview;
el('key-demo').onclick=()=>{
  if((el('key').value||el('answers').value)&&!confirm('Replace these two lists with five example questions?'))return;
  el('key').value=el('key').placeholder;
  el('answers').value=el('answers').placeholder;
  preview();
};
el('apply-key').onclick=()=>{
  const result=preview();
  if(!result)return;
  const current=data[mode][active];
  if(current.some(v=>Number(v))&&!confirm('Replace this section’s current counts with the preview?'))return;
  sheet().applied={...result,keyText:sheet().key,responseText:sheet().answers};
  data[mode][active]=result.counts.slice();
  choose(active);
  show('key-preview',el('key-preview').textContent+' · Applied');
};

const historyKey='mc-practice-'+cfg.slug;
function historyRows(){
  try{
    const saved=JSON.parse(localStorage.getItem(historyKey)||'[]');
    return Array.isArray(saved)?saved.filter(x=>x&&Number.isFinite(x.score)&&typeof x.name==='string').slice(0,10):[];
  }catch{return [];}
}
function saveHistory(rows){
  try{localStorage.setItem(historyKey,JSON.stringify(rows));return true;}
  catch{show('mock-message','Storage unavailable. Download your report instead.');return false;}
}
function displayHistory(){
  const entries=historyRows(), host=el('mock-history');
  host.replaceChildren();
  if(!entries.length)return;
  const summary=document.createElement('p');
  const diff=entries.length>1?entries[0].score-entries[1].score:0;
  summary.textContent='Best: '+fmt(Math.max(...entries.map(x=>x.score)))+' / '+cfg.max+(entries.length>1?' · Latest change: '+(diff>0?'+':'')+fmt(diff):'');
  host.append(summary);
  entries.forEach((x,i)=>{
    const item=document.createElement('div'), heading=document.createElement('strong'), detail=document.createElement('p'), remove=document.createElement('button');
    heading.textContent=x.name+' · '+fmt(x.score)+' / '+cfg.max;
    detail.textContent=x.date+' · '+x.accuracy+' accuracy · '+x.sections;
    remove.type='button';
    remove.className='text-xs text-indigo-600';
    remove.textContent='Remove';
    remove.onclick=()=>{
      if(!confirm('Remove '+x.name+' from this browser?'))return;
      const current=historyRows();
      if(JSON.stringify(current[i])!==JSON.stringify(x)){displayHistory();return;}
      current.splice(i,1);
      if(saveHistory(current)){show('mock-message','Removed.');displayHistory();}
    };
    item.append(heading,detail,remove);
    host.append(item);
  });
}
el('save-mock').onclick=()=>{
  if(!snapshot)return;
  const rows=historyRows();
  const name=el('mock-name').value.trim()||'Mock test';
  if(rows.length>=10&&!confirm('Replace the oldest saved mock with this score?'))return;
  rows.unshift({...snapshot,name,date:new Date().toLocaleDateString('en-IN')});
  if(saveHistory(rows.slice(0,10))){
    show('mock-message','Saved on this device.');
    el('mock-name').value='';
    displayHistory();
  }
};
displayHistory();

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
