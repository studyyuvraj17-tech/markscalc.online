"use strict";
function objective(cfg,rows,stage){
 let correct=0,wrong=0,blank=0,bonus=0,total=0;
 for(let i=0;i<rows.length;i++){const r=rows[i],limit=cfg.stages?cfg.stages[stage][1]:cfg.groups[i][1];if(r.some(n=>!Number.isInteger(n)||n<0)||r.reduce((a,b)=>a+b,0)>limit)return null;correct+=r[0];wrong+=r[1];blank+=cfg.blank?r[2]:0;bonus+=cfg.bonus?r[2]:0;total+=limit;}
 const score=correct*cfg.pos-(wrong+blank)*cfg.neg+bonus*cfg.pos;
 return {score,max:total*cfg.pos,correct,wrong,blank,bonus,total,skipped:total-correct-wrong-blank-bonus,accuracy:correct+wrong?100*correct/(correct+wrong):0,disqualified:!!cfg.blank&&blank>total*.1};
}
function written(values){if(values.some(x=>!Number.isFinite(x)||x<0||x>200))return null;return {score:values.reduce((a,b)=>a+b,0),max:800};}
if(typeof document!=="undefined"){
const $=id=>document.getElementById(id),cfg=JSON.parse($("exam-config").textContent),form=$("score-form"),fmt=n=>(Math.abs(n)<1e-10?0:n).toFixed(2);let last="";
const set=(id,v)=>{$(id).textContent=v;};
function update(){const stage=$("stage")?Number($("stage").value):0;let r;
if(cfg.papers){const values=cfg.papers.map((_,i)=>Number($("paper-"+i).value||0));r=written(values);}
else{const groups=cfg.groups;const rows=groups.map((_,i)=>[Number($("c-"+i).value||0),Number($("w-"+i).value||0),Number($("extra-"+i)?.value||0)]);r=objective(cfg,rows,stage);}
if(!r){set("error","Check the inputs: marks must stay within each paper limit and answer counts must be whole numbers within the question limit.");set("score","—");set("max","");set("percentage","—");for(const id of ["correct","wrong","skipped","accuracy","penalty","qualification"])if($(id))set(id,"—");if($("bar-right")){$("bar-right").style.width="0%";$("bar-wrong").style.width="0%";}last="";return;}
set("error","");set("score",fmt(r.score));set("max"," / "+r.max);set("percentage",fmt(r.score/r.max*100)+"%");
if(!cfg.papers){set("correct",r.correct);set("wrong",r.wrong);set("skipped",r.skipped);set("accuracy",fmt(r.accuracy)+"%");set("penalty",fmt((r.wrong+r.blank)*cfg.neg));$("bar-right").style.width=(100*r.correct/r.total)+"%";$("bar-wrong").style.width=(100*r.wrong/r.total)+"%";if(cfg.qualify)set("qualification",r.score+1e-9>=cfg.qualify?"Meets the 66-mark threshold":"Below the 66-mark threshold");if(cfg.blank)set("qualification",r.disqualified?"Disqualification rule triggered: over 15 fully blank questions.":"Fully blank questions: "+r.blank+" / 15 allowed.");}
last=cfg.name+": "+fmt(r.score)+" / "+r.max+" ("+fmt(r.score/r.max*100)+"%). Independent estimate · markscalc.online";
}
form.addEventListener("input",update);form.addEventListener("submit",e=>{e.preventDefault();update();$("results").focus();});form.addEventListener("reset",()=>setTimeout(()=>{$("copy-status").textContent="";syncStage();update()},0));
function syncStage(){if(!cfg.stages)return;const q=cfg.stages[Number($("stage").value)][1];$("limit-0").textContent=q+" questions";$("c-0").max=q;$("w-0").max=q;$("banner-max").textContent=q+" marks";}
if($("stage"))$("stage").addEventListener("change",()=>{syncStage();update()});
$("copy").addEventListener("click",async()=>{if(!last){set("copy-status","Enter valid scores first.");return;}try{await navigator.clipboard.writeText(last);set("copy-status","Score copied.");}catch{set("copy-status","Copy unavailable. Select your displayed score manually.");}});
syncStage();update();
}