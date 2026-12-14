"use strict";
function calculate(cfg,rows,stage=0,quick=false){
 const limits=cfg.papers?cfg.papers.map(()=>200):quick?[cfg.groups.reduce((s,g)=>s+g[1],0)]:cfg.stages?[cfg.stages[stage][1]]:cfg.groups.map(g=>g[1]);
 if(rows.length!==limits.length)return null;
 const breakdown=[];let score=0,max=0,correct=0,wrong=0,blank=0,bonus=0,total=0;
 for(let i=0;i<rows.length;i++){const lim=limits[i],r=rows[i];if(cfg.papers){if(r.length!==1||!Number.isFinite(r[0])||r[0]<0||r[0]>lim)return null;score+=r[0];max+=lim;breakdown.push({label:cfg.papers[i],score:r[0],max:lim});continue;}
 if(r.length!==3||r.some(n=>!Number.isInteger(n)||n<0)||r.reduce((a,b)=>a+b,0)>lim||(!cfg.blank&&!cfg.bonus&&r[2]!==0))return null;
 const b=cfg.blank?r[2]:0,d=cfg.bonus?r[2]:0,s=r[0]*cfg.pos-(r[1]+b)*cfg.neg+d*cfg.pos;score+=s;max+=lim*cfg.pos;total+=lim;correct+=r[0];wrong+=r[1];blank+=b;bonus+=d;
 breakdown.push({label:quick?"All subjects":cfg.stages?cfg.stages[stage][0]:cfg.groups[i][0],score:s,max:lim*cfg.pos,correct:r[0],wrong:r[1],blank:b,bonus:d,skipped:lim-r[0]-r[1]-r[2]});
 }
 return {score,max,correct,wrong,blank,bonus,total,skipped:total-correct-wrong-blank-bonus,accuracy:correct+wrong?100*correct/(correct+wrong):null,disqualified:!!cfg.blank&&blank>total*.1,breakdown};
}
function targetInfo(cfg,r,target){
 if(!r||!Number.isFinite(target)||target<0||target>r.max)return null;
 const gap=target-r.score;
 if(gap<=1e-9)return {gap:0,needed:0,possible:true};
 if(cfg.papers)return {gap,needed:null,possible:true};
 const needed=Math.ceil((gap-1e-9)/cfg.pos);return {gap,needed,possible:needed<=r.skipped};
}
if(typeof document!=="undefined"){
 const $=id=>document.getElementById(id),cfg=JSON.parse($("exam-config").textContent),form=$("score-form"),fmt=n=>(Math.abs(n)<1e-10?0:n).toFixed(2);let current=null,last="",animation,previous="";
 const set=(id,v)=>{const x=$(id);if(x)x.textContent=v;};
 const num=id=>{const el=$(id);return !el?0:el.validity&&el.validity.badInput?NaN:el.value===""?0:Number(el.value);};
 const stage=()=>$("stage")?Number($("stage").value):0,quick=()=>$("entry-mode")?.value==="quick";
 function activeGroups(){return cfg.papers?cfg.papers.map((p,i)=>({name:p,limit:200,ids:["paper-"+i],status:"status-"+i})):quick()?[{name:"All subjects",limit:cfg.groups.reduce((a,g)=>a+g[1],0),ids:["qc","qw","qe"],status:"quick-status"}]:cfg.groups.map((g,i)=>({name:g[0],limit:cfg.stages?cfg.stages[stage()][1]:g[1],ids:["c-"+i,"w-"+i,"extra-"+i],status:"status-"+i}));}
 function targetUpdate(){const t=$("target"),out=$("target-result");if(!t||!out)return;const value=t.value.trim()===""?NaN:num("target"),info=targetInfo(cfg,current,value);if(!info){out.textContent="Enter a target between 0 and the maximum marks.";return;}if(!info.gap){out.textContent="Personal target met or exceeded by "+fmt(current.score-value)+" marks.";}
 else if(cfg.papers){out.textContent=fmt(info.gap)+" additional marks needed across the four papers.";}
 else{out.textContent=fmt(info.gap)+" marks short. If only currently skipped questions change to correct answers, "+info.needed+" additional correct "+(info.needed===1?"answer is":"answers are")+" needed. "+(info.possible?"This fits within your skipped questions.":"Not enough skipped questions; you would also need to improve other answers.")+(current.disqualified?" The blank-question disqualification warning still applies.":"");}}
 function update(){const groups=activeGroups(),rows=groups.map(g=>g.ids.map(num));let errors=[];
 for(let i=0;i<groups.length;i++){const g=groups[i],v=rows[i],sum=v.reduce((a,b)=>a+b,0),valid=v.every(n=>Number.isFinite(n)&&n>=0&&(cfg.papers||Number.isInteger(n)))&&sum<=g.limit;
 for(const id of g.ids){const el=$(id);if(el)el.setAttribute("aria-invalid",String(!valid));}
 const status=$(g.status);if(status){status.classList.toggle("invalid",!valid);status.textContent=valid?(cfg.papers?fmt(sum/200*100)+"% of this paper":(g.limit-sum)+" "+(cfg.blank?"E-marked skips":"skipped / remaining")+" out of "+g.limit):"Enter "+(cfg.papers?"marks":"whole answer counts")+" within "+g.limit+".";}
 if(!valid)errors.push(g.name);}
 current=errors.length?null:calculate(cfg,rows,stage(),quick());
 if(!current){set("error","Check: "+(errors.join(", ")||"input values")+".");set("score","—");set("max","");set("percentage","—");set("mini-score","Invalid inputs");for(const id of ["correct","wrong","skipped","accuracy","penalty","qualification","attempted","gross","extra-value"])set(id,"—");$("breakdown-body").replaceChildren();if($("bar-right")){$("bar-right").style.width="0%";$("bar-wrong").style.width="0%";}last="";targetUpdate();return;}
 const r=current;
 set("error","");set("score",fmt(r.score));set("max"," / "+r.max);set("mini-score",fmt(r.score)+" / "+r.max);set("percentage",fmt(r.score/r.max*100)+"%");
 $("score").classList.toggle("negative",r.score<0);
 if(previous!==fmt(r.score)&&typeof $("score").animate==="function"&&!window.matchMedia("(prefers-reduced-motion:reduce)").matches){if(animation)animation.cancel();animation=$("score").animate([{opacity:.65,transform:"translateY(2px)"},{opacity:1,transform:"translateY(0)"}],{duration:170,easing:"ease-out"});}previous=fmt(r.score);
 if(!cfg.papers){set("correct",r.correct);set("wrong",r.wrong);set("skipped",r.skipped);set("accuracy",r.accuracy===null?"—":fmt(r.accuracy)+"%");set("penalty",fmt((r.wrong+r.blank)*cfg.neg));set("attempted",r.correct+r.wrong);set("gross",fmt((r.correct+r.bonus)*cfg.pos));set("extra-value",cfg.bonus?r.bonus:r.blank);$("bar-right").style.width=(100*r.correct/r.total)+"%";$("bar-wrong").style.width=(100*r.wrong/r.total)+"%";
 if(cfg.qualify)set("qualification",r.score+1e-9>=cfg.qualify?"Meets the 66-mark threshold by "+fmt(r.score-cfg.qualify)+" marks.":"Below the 66-mark threshold by "+fmt(cfg.qualify-r.score)+" marks.");
 if(cfg.blank)set("qualification",r.disqualified?"Disqualification rule triggered: over 15 fully blank questions.":"Fully blank questions: "+r.blank+" / 15 allowed.");}
 const tbody=$("breakdown-body");tbody.replaceChildren();for(const b of r.breakdown){const tr=document.createElement("tr"),values=cfg.papers?[b.label,fmt(b.score),b.max]:[b.label,b.correct,b.wrong,b.skipped,fmt(b.score)+" / "+b.max];for(const v of values){const td=document.createElement("td");td.textContent=v;tr.appendChild(td);}tbody.appendChild(tr);}
 last=cfg.name+(cfg.stages?" — "+cfg.stages[stage()][0]:"")+"\nScore: "+fmt(r.score)+" / "+r.max+" ("+fmt(r.score/r.max*100)+"%)"+(cfg.papers?"":"\nCorrect: "+r.correct+" | Wrong: "+r.wrong+" | Skipped: "+r.skipped+" | Penalty: "+fmt((r.wrong+r.blank)*cfg.neg))+(cfg.blank?"\nFully blank: "+r.blank+(r.disqualified?" — Disqualification rule triggered":""):"")+(cfg.bonus?"\nOfficially credited questions: "+r.bonus:"")+"\n"+r.breakdown.map(b=>b.label+": "+fmt(b.score)+" / "+b.max).join("\n")+"\nIndependent estimate · markscalc.online";
 targetUpdate();
 }
 function sync(){if(cfg.stages){const q=cfg.stages[stage()][1];set("limit-0",q+" questions");$("c-0").max=q;$("w-0").max=q;set("banner-max",q+" marks");$("target").max=q;}if($("entry-mode")){$("quick-fields").hidden=!quick();$("detailed-fields").hidden=quick();for(const x of $("quick-fields").querySelectorAll("input"))x.disabled=!quick();for(const x of $("detailed-fields").querySelectorAll("input"))x.disabled=quick();}}
 form.addEventListener("input",()=>{sync();update();});form.addEventListener("change",()=>{sync();update();});form.addEventListener("submit",e=>{e.preventDefault();update();$("results").focus();});form.addEventListener("reset",()=>setTimeout(()=>{set("copy-status","");sync();update()},0));
 $("target").addEventListener("input",targetUpdate);
 $("sample").addEventListener("click",()=>{if($("stage"))$("stage").value="0";if($("entry-mode"))$("entry-mode").value="detail";sync();activeGroups().forEach((g,i)=>g.ids.forEach((id,j)=>{const el=$(id);if(el)el.value=cfg.papers?cfg.sample[i]:cfg.sample[i][j];}));update();});
 $("copy").addEventListener("click",async()=>{if(!last){set("copy-status","Enter valid scores first.");return;}try{await navigator.clipboard.writeText(last);set("copy-status","Score copied.");}catch{set("copy-status","Clipboard unavailable; use Download report.");}});
 $("download").addEventListener("click",()=>{if(!last){set("copy-status","Enter valid scores first.");return;}const url=URL.createObjectURL(new Blob([last],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=cfg.slug+"-score.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);set("copy-status","Report prepared.");});
 $("print").addEventListener("click",()=>{if(current)window.print();else set("copy-status","Enter valid scores first.");});
 sync();update();
}