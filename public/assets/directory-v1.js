(() => {
  const el = id => document.getElementById(id);
  const menu = el('categories-menu');
  const mobile = el('mobile-menu');
  const toggle = el('mobile-menu-btn');
  function closeMobile() {
    mobile.classList.add('hidden');
    toggle.setAttribute('aria-expanded','false');
  }
  if (!el('calculator')) {
    toggle.onclick = () => toggle.setAttribute('aria-expanded',String(!mobile.classList.toggle('hidden')));
  }
  document.addEventListener('click', e => {
    if (!menu.contains(e.target)) menu.open = false;
    if (!mobile.contains(e.target) && !toggle.contains(e.target)) closeMobile();
  });
  document.addEventListener('keydown',e => {
    if (e.key==='Escape' && menu.open) {
      menu.open=false;
      menu.querySelector('summary').focus();
    }
  });
  const tools = JSON.parse(el('directory-data').textContent);
  const byPath = new Map(tools.map(tool=>[tool.path,tool]));
  const read = key => {
    try {
      const paths=JSON.parse(localStorage.getItem('mc-'+key)||'[]');
      return paths.filter(path=>byPath.has(path));
    } catch { return []; }
  };
  const write=(key,paths)=>{
    try {localStorage.setItem('mc-'+key,JSON.stringify(paths));return true;}
    catch {return false;}
  };
  let saved=read('saved'),recent=read('recent');
  const bookmark=el('bookmark').content;
  const grid=el('tool-grid');
  const featured=grid.innerHTML;
  let tab='featured';
  function sync(){
    document.querySelectorAll('.save-tool').forEach(button=>{
      const path=button.previousElementSibling.getAttribute('href');
      const active=saved.includes(path);
      button.setAttribute('aria-pressed',String(active));
      button.title=(active?'Unsave ':'Save ')+byPath.get(path).name;
      button.setAttribute('aria-label',button.title);
    });
  }
  function render(){
    if (!el('tool-tabs')) {sync();return;}
    document.querySelectorAll('[data-tab]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.tab===tab)));
    if(tab==='featured') grid.innerHTML=featured;
    else {
      const paths=tab==='saved'?saved:recent;
      grid.replaceChildren();
      for(const path of paths){
        const item=byPath.get(path);
        const card=document.createElement('div');
        card.className='tool';
        const link=document.createElement('a');
        link.href=path;
        const label=document.createElement('span');
        const title=document.createElement('b'),sub=document.createElement('small');
        title.textContent=item.name;
        sub.textContent=item.description;
        label.append(title,sub);
        link.append(el('icon-'+item.icon).content.cloneNode(true),label);
        card.append(link,bookmark.cloneNode(true));
        grid.append(card);
      }
      if(!paths.length){
        const note=document.createElement('p');
        note.className='hub-note';
        note.style.gridColumn='1/-1';
        note.textContent=tab==='saved'?'Select the bookmark on a calculator to save it on this device.':'Calculators you open from this directory will appear here.';
        grid.append(note);
      }
    }
    sync();
  }
  render();
  document.addEventListener('click', e=>{
    const button=e.target.closest('.save-tool');
    const link=e.target.closest('a');
    const path=link?.getAttribute('href');
    if(button){
      const key=button.previousElementSibling.getAttribute('href');
      saved=saved.includes(key)?saved.filter(p=>p!==key):[key,...saved];
      el('directory-status').textContent=write('saved',saved)?(saved.includes(key)?'Saved':'Removed from saved'):'Browser storage is unavailable. Changes last for this page only.';
      if(tab==='saved')render();else sync();
    }
    if(byPath.has(path)){
      recent=[path,...recent.filter(p=>p!==path)].slice(0,6);
      write('recent',recent);
    }
    const filter=e.target.closest('[data-tab]');
    if(filter){tab=filter.dataset.tab;render();}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted){recent=read('recent');saved=read('saved');render();}});
  const input=el('find-tool'),list=el('matches');
  if(!input)return;
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9ก-๙]+/g,' ').trim();
  let active=-1;
  function close(){
    active=-1;
    list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function search(){
    close();
    const q=norm(input.value);
    if(!q)return;
    const words=q.split(' ').filter(w=>!['calculator','calculators','marks','score','exam'].includes(w));
    const found=tools.filter(t=>{
      const terms=norm([t.name,t.description,t.keys,t.group,t.path].join(' '));
      return words.every(w=>terms.includes(w));
    }).sort((a,b)=>Number(norm(b.name).startsWith(q))-Number(norm(a.name).startsWith(q)));
    list.replaceChildren();
    for(const item of found){
      const a=document.createElement('a');
      a.href=item.path;a.className='hub-hit';a.id='hit-'+list.children.length;
      a.setAttribute('role','option');
      a.textContent=item.name;
      const small=document.createElement('small');small.textContent=item.group;
      a.append(small);list.append(a);
    }
    if(!found.length){
      const a=document.createElement('a');a.href='#calculator';a.className='hub-hit';
      a.setAttribute('role','option');a.id='hit-custom';
      a.textContent='No match. Use the custom marks calculator →';list.append(a);
    }
    list.hidden=false;input.setAttribute('aria-expanded','true');
    el('directory-status').textContent=found.length+' matching calculators';
  }
  input.addEventListener('input',search);
  input.addEventListener('focus',search);
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'){close();return;}
    if(list.hidden && e.key==='Enter') search();
    if(list.hidden)return;
    if(e.key==='Enter'){e.preventDefault();list.children[Math.max(active,0)].click();return;}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    const n=list.children.length;
    active=active<0?(e.key==='ArrowDown'?0:n-1):(active+(e.key==='ArrowDown'?1:-1)+n)%n;
    Array.from(list.children).forEach((child,i)=>child.setAttribute('aria-selected',String(i===active)));
    const option=list.children[active];
    input.setAttribute('aria-activedescendant',option.id);
    option.scrollIntoView({block:'nearest'});
  });
  document.addEventListener('click',e=>{if(!e.target.closest('.hub-search')||e.target.closest('.hub-hit'))close();});
  document.addEventListener('focusin',e=>{if(!e.target.closest('.hub-search'))close();});
  document.addEventListener('keydown',e=>{
    if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target.closest('input,select,textarea,[contenteditable]')){
      e.preventDefault();input.focus();
    }
  });
})();
