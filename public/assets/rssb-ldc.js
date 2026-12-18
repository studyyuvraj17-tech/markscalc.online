"use strict";
const el = id => document.getElementById(id);
const show = (id, value) => el(id).textContent = value;
const fmt = value => (Math.abs(value)<1e-9 ? 0 : value).toFixed(2);
const fields = ['input-correct','input-incorrect','input-blank','input-deleted'];
let report = '';

function paper(i) {
  const inputs = fields.map(key => el(key+'-'+i));
  const [right,wrong,blank,deleted] = inputs.map(input => Number(input.value));
  const skips = 150-right-wrong-blank-deleted;
  const valid = inputs.every(input => input.validity.valid) && skips >= 0;
  const label = i ? 'Paper II' : 'Paper I';

  const count = 150-deleted;
  const gross = right*100/count;
  const penalty = (wrong+blank)*2/9;
  const put = (key,value) => show(key+'-'+i,valid?value:'—');
  put('valid-q-subtitle',count+' valid Qs');
  put('hint-pos-mark','+'+(100/count).toFixed(4));
  put('live-pos-badge','+'+fmt(gross));
  put('live-neg-badge','−'+fmt(wrong*2/9));
  put('stat-attempted',right+wrong);
  put('stat-unattempted',skips);
  put('stat-attempt-rate',fmt(100*(right+wrong)/count)+'%');
  put('net',fmt(gross-penalty)+' / 100');
  put('fifth-option-status',blank+' blank · −'+fmt(blank*2/9)+' marks. '+(blank>15?'Over the 15-blank limit.':'Option E has no penalty.'));
  return valid ? {label,right,wrong,blank,deleted,skips,gross,penalty,net:gross-penalty} : null;
}

function update() {
  const rows = [paper(0),paper(1)];
  report='';
  show('copy-status','');
  const bad=rows.indexOf(null);
  el('validation-warning').classList.toggle('hidden',bad<0);
  for(const id of ['copy','print','download']) el(id).disabled=bad>=0;
  if (bad>=0) {
    show('validation-text',(bad?'Paper II':'Paper I')+': use whole counts totalling at most 150. Keep at least one valid question.');
    for(const id of ['result-net-score','score-percentage-pill','result-four-decimal','result-exact-fraction','result-positive','result-negative','result-accuracy','result-pos-formula','result-neg-formula','legend-right','legend-wrong','legend-left','qualification','target-result'])show(id,'—');
    for(const id of ['bar-correct','bar-incorrect','bar-unattempted'])el(id).style.width='0%';
    return;
  }
  const sum = key => rows[0][key]+rows[1][key];
  const net=sum('net'), attempted=sum('right')+sum('wrong'), valid=300-sum('deleted');
  show('result-net-score',fmt(net));
  show('score-percentage-pill',fmt(net/2)+'% Marks');
  show('result-four-decimal','Exact: '+net.toFixed(4));
  show('result-exact-fraction',valid+' valid Qs');
  show('result-positive','+'+fmt(sum('gross')));
  show('result-negative','−'+fmt(sum('penalty')));
  show('result-pos-formula',sum('right')+' correct');
  show('result-neg-formula',(sum('wrong')+sum('blank'))+' × 2/9');
  show('result-accuracy',attempted?fmt(100*sum('right')/attempted)+'%':'—');
  for(const [bar,key,n] of [['correct','right',sum('right')],['incorrect','wrong',sum('wrong')],['unattempted','left',valid-attempted]]) {
    show('legend-'+key,n);
    el('bar-'+bar).style.width=100*n/valid+'%';
  }
  const warning = rows.map(r=>r.label+': '+r.blank+' blank'+(r.blank>15?' — exceeds the 15-blank limit (disqualification risk)':'')).join(' · ');
  show('qualification',warning);
  el('qualification').classList.toggle('text-red-600',rows.some(r=>r.blank>15));
  const gap = el('target').valueAsNumber-net;
  show('target-result',!Number.isFinite(gap)||!el('target').validity.valid?'Enter a target from 0 to 200.':
    gap>1e-9?fmt(gap)+' marks short of your target.':'Target reached by '+fmt(-gap)+' marks.');
  report = ['RSSB LDC 2026 · Phase I estimate: '+fmt(net)+' / 200',
    ...rows.map(r=>r.label+': '+fmt(r.net)+' / 100 · '+r.right+' correct, '+r.wrong+' wrong, '+r.skips+' E, '+r.deleted+' deleted'),
    warning,'https://markscalc.online/rssb-ldc-marks-calculator'].join('\n');
}

const tabs=document.querySelectorAll('.ldc-tabs button');
function selectPaper(i){
  tabs.forEach((btn,j)=>{
    btn.setAttribute('aria-pressed',String(i===j));
    el('paper-'+j).hidden=i!==j;
  });
}
tabs.forEach((btn,i)=>{
  btn.onclick=()=>selectPaper(i);
  const toggle=el('toggle-fifth-option-'+i);
  toggle.onchange=()=>{
    el('fifth-option-panel-'+i).classList.toggle('hidden',!toggle.checked);
    if(!toggle.checked)el('input-blank-'+i).value='';
    update();
  };
  el('paper-'+i).querySelectorAll('[data-step]').forEach(button=>{
    button.onclick=()=>{
      const input=el('input-'+button.dataset.field+'-'+i);
      input.value=Math.min(Number(input.max),Math.max(0,Number(input.value)+Number(button.dataset.step)));
      update();
    };
  });
});
el('calculator').oninput=update;
el('calculate').onclick=()=>{
  update();
  if(report)el('results-dashboard').focus();
  else el('validation-warning').scrollIntoView({block:'center'});
};
el('reset').onclick=()=>{
  [0,1].forEach(i=>{
    fields.forEach(key=>el(key+'-'+i).value=key==='input-deleted'?0:'');
    el('toggle-fifth-option-'+i).checked=false;
    el('fifth-option-panel-'+i).classList.add('hidden');
  });
  selectPaper(0);
  update();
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
el('sample').onclick=()=>{
  el('reset').onclick();
  el('toggle-fifth-option-0').checked=true;
  el('toggle-fifth-option-0').onchange();
  [[105,30,3,0],[120,18,0,0]].forEach((row,i)=>fields.forEach((key,j)=>el(key+'-'+i).value=row[j]));
  el('calculate').onclick();
};
el('copy').onclick = async () => {
  try { await navigator.clipboard.writeText(report);show('copy-status','Report copied.'); }
  catch { show('copy-status','Clipboard unavailable. Use Download report.'); }
};
el('download').onclick = () => {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([report],{type:'text/plain;charset=utf-8'}));
  link.download = 'rssb-ldc-score.txt';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
el('print').onclick = () => window.print();
update();
