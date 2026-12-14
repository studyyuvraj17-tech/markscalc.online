/* Shared UI enhancements only: scoring logic remains in the existing calculators. */
(() => {
  "use strict";
  const doc=document, body=doc.body;
  const menu=doc.getElementById("mobile-menu"), toggle=doc.getElementById("mobile-menu-btn");
  if(menu&&toggle){
    doc.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!menu.classList.contains("hidden")){
        menu.classList.add("hidden");toggle.setAttribute("aria-expanded","false");toggle.focus();
      }
    });
  }
  const directory=doc.getElementById("exam-directory"), field=doc.getElementById("mc-tool-search"), count=doc.getElementById("mc-tool-count");
  if(directory&&field&&count){
    const links=Array.from(directory.querySelectorAll(".mc-directory-grid a"));
    const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    const filter=()=>{
      const words=normalize(field.value).split(" ").filter(Boolean);
      let visible=0;
      links.forEach(a=>{const hay=normalize(a.textContent+" "+a.getAttribute("href"));a.hidden=!words.every(w=>hay.includes(w));if(!a.hidden)visible++;});
      count.textContent=visible===0?"No matches. Try RAS, UPSC, CET or grade.":visible+" of "+links.length+" calculators";
    };
    field.closest(".mc-search").hidden=false;
    field.addEventListener("input",filter);field.addEventListener("search",filter);filter();
  }
  const score=doc.getElementById("result-net-score"),max=doc.getElementById("result-max-marks"),results=doc.getElementById("results-dashboard"),calculator=doc.getElementById("calculator");
  const bar=doc.getElementById("mc-livebar"),barScore=doc.getElementById("mc-live-score");
  if(!score||!max||!results||!calculator||!bar||!barScore||!window.MutationObserver)return;
  const mobile=window.matchMedia("(max-width:767px)"),motion=window.matchMedia("(prefers-reduced-motion:reduce)");
  let prev=score.textContent.trim(),inView=false,calculatorVisible=false,scheduled=false,scoreAnimation;
  const sync=()=>{
    scheduled=false;
    const next=score.textContent.trim(),total=max.textContent.trim();
    if(next!==prev){
      if(!motion.matches&&typeof score.animate==="function"){
        if(scoreAnimation)scoreAnimation.cancel();
        scoreAnimation=score.animate([{opacity:.72,transform:"translateY(3px)"},{opacity:1,transform:"translateY(0)"}],{duration:200,easing:"ease-out"});
      }
      prev=next;
    }
    const correct=doc.getElementById("input-correct"),wrong=doc.getElementById("input-incorrect"),blank=doc.getElementById("input-blank");
    const active=[correct,wrong,blank].some(x=>x&&Number(x.value)>0);
    const keyboard=doc.activeElement&&doc.activeElement.matches("input:not([type=checkbox]):not([type=radio]),textarea,select");
    const menuOpen=menu&&!menu.classList.contains("hidden");
    barScore.textContent=next+" / "+total;
    const visible=mobile.matches&&active&&calculatorVisible&&!inView&&!keyboard&&!menuOpen;
    bar.hidden=!visible;body.classList.toggle("mc-live-visible",visible);
  };
  const schedule=()=>{if(!scheduled){scheduled=true;window.requestAnimationFrame(sync);}};
  const observer=new MutationObserver(schedule);
  observer.observe(score,{childList:true,characterData:true,subtree:true});observer.observe(max,{childList:true,characterData:true,subtree:true});
  if(menu)observer.observe(menu,{attributes:true,attributeFilter:["class"]});
  calculator.addEventListener("input",schedule);calculator.addEventListener("click",schedule);
  doc.addEventListener("focusin",schedule);doc.addEventListener("focusout",schedule);
  if(mobile.addEventListener)mobile.addEventListener("change",schedule);
  else if(mobile.addListener)mobile.addListener(schedule);
  if(window.IntersectionObserver){
    const io=new IntersectionObserver(entries=>{entries.forEach(e=>{if(e.target===score)inView=e.isIntersecting;else if(e.target===calculator)calculatorVisible=e.isIntersecting;});schedule();},{threshold:0});
    io.observe(score);io.observe(calculator);
  }
  bar.querySelector("a").addEventListener("click",()=>{bar.hidden=true;body.classList.remove("mc-live-visible");});
  schedule();
})();