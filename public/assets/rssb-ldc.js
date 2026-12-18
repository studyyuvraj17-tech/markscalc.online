"use strict";
const el = id => document.getElementById(id);
const show = (id, value) => el(id).textContent = value;
const fmt = value => (Math.abs(value)<1e-9 ? 0 : value).toFixed(2);
const fields = ['c','w','extra','d'];
let report = '';

function paper(i) {
  const inputs = fields.map(key => el(key+'-'+i));
  const [right,wrong,blank,deleted] = inputs.map(input => Number(input.value));
  const skips = 150-right-wrong-blank-deleted;
  const valid = inputs.every(input => input.validity.valid) && skips >= 0;
  const label = i ? 'Paper II' : 'Paper I';
  show('status-'+i, valid ? skips+' marked E · '+(150-deleted)+' valid questions' :
    'Use whole counts totalling at most 150, with at least one valid question.');
  el('status-'+i).classList.toggle('invalid',!valid);
  if (!valid) return null;
  const gross = right*100/(150-deleted);
  const penalty = (wrong+blank)*2/9;
  return {label,right,wrong,blank,deleted,skips,gross,penalty,net:gross-penalty};
}

function update() {
  const rows = [paper(0),paper(1)];
  report = '';
  show('copy-status','');
  el('breakdown-body').replaceChildren();
  const invalid = rows.includes(null);
  show('error',invalid?'Check the highlighted counts.':'');
  for(const id of ['copy','print','download']) el(id).disabled = invalid;
  if (invalid) {
    for(const id of ['score','mini-score','percentage','correct','wrong','skipped','accuracy','penalty','gross','attempted','extra-value','qualification','target-result']) show(id,'—');
    for(const id of ['bar-right','bar-wrong']) el(id).style.width='0%';
    return;
  }
  const sum = key => rows[0][key]+rows[1][key];
  const net = sum('net'), attempted = sum('right')+sum('wrong');
  show('score',fmt(net));
  el('score').classList.toggle('negative',net<0);
  show('mini-score',fmt(net)+' / 200');
  show('percentage',fmt(net/2)+'%');
  show('correct',sum('right'));
  show('wrong',sum('wrong'));
  show('skipped',sum('skips'));
  show('accuracy',attempted?fmt(100*sum('right')/attempted)+'%':'—');
  show('penalty',fmt(sum('penalty')));
  show('gross',fmt(sum('gross')));
  show('attempted',attempted);
  show('extra-value',sum('blank'));
  el('bar-right').style.width=sum('right')/3+'%';
  el('bar-wrong').style.width=sum('wrong')/3+'%';
  const warning = rows.map(r=>r.label+': '+r.blank+' blank'+(r.blank>15?' — exceeds the 15-blank limit (disqualification risk)':'')).join(' · ');
  show('qualification',warning);
  el('qualification').classList.toggle('error',rows.some(r=>r.blank>15));
  for(const r of rows) {
    const tr = el('breakdown-body').insertRow();
    for(const v of [r.label,r.right,r.wrong,r.blank,r.skips,fmt(r.net)+' / 100']) tr.insertCell().textContent=v;
  }
  const gap = el('target').valueAsNumber-net;
  show('target-result',!Number.isFinite(gap)||!el('target').validity.valid?'Enter a target from 0 to 200.':
    gap>1e-9?fmt(gap)+' marks short of your target.':'Target reached by '+fmt(-gap)+' marks.');
  report = ['RSSB LDC 2026 · Phase I estimate: '+fmt(net)+' / 200',
    ...rows.map(r=>r.label+': '+fmt(r.net)+' / 100 · '+r.right+' correct, '+r.wrong+' wrong, '+r.skips+' E, '+r.deleted+' deleted'),
    warning,'https://markscalc.online/rssb-ldc-marks-calculator'].join('\n');
}
el('score-form').oninput = el('target').oninput = update;
el('score-form').onsubmit = event => {event.preventDefault();update();el('results').focus();};
el('score-form').onreset = () => setTimeout(update,0);
el('sample').onclick = () => {
  [[105,30,3,0],[120,18,0,0]].forEach((row,i)=>fields.forEach((key,j)=>el(key+'-'+i).value=row[j]));
  update();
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
