(() => {
  const $=id=>document.getElementById(id),cards=[...document.querySelectorAll('article.card')];
  const games={}, ids=[],keys=[Island.key,'gem-v1','cave-v1','deepblue-sub','mwkids'];
  const mascots={鲸:'🐋',星:'⭐',岛:'🏝️',月:'🌙'};
  const node=(tag,text,cl)=>{let n=document.createElement(tag);n.textContent=text;if(cl)n.className=cl;return n};
  const filters=[...document.querySelectorAll('[data-filter]')];
  let data,index=0,tab='all',progress,medals,last,storage=true;
  const report=t=>{$('notice').hidden=false;$('notice').textContent=t};
  try{localStorage.setItem('jean-test','1');localStorage.removeItem('jean-test')}catch{storage=false;report('浏览器未开放本机存储，收藏和存档暂时不可用。')}
  if(location.protocol==='file:')report('离线打开时，浏览器可能会隔离各页面的存档。请在同一网站地址使用完整护照功能。');
  function update(fn){
    if(!Island.update(fn)){report('浏览器无法保存，请检查存储设置或剩余空间。');return false}
    render();return true
  }
  for(const el of cards){
    const id=el.querySelector('.btn-play').getAttribute('href').split('/')[1];
    ids.push(id);
    const star=node('button','☆','favorite'),stat=node('p','','stat');
    el.querySelector('.card-cover').append(star);el.querySelector('.card-title').after(stat);
    games[id]={el,star,stat,name:el.querySelector('h2').textContent,img:el.querySelector('img').src,
      link:el.querySelector('.preview').href,desc:el.querySelector('.card-desc').textContent};
    star.onclick=()=>update(d=>{d.favorites=d.favorites.includes(id)?d.favorites.filter(x=>x!==id):[...d.favorites,id]});
  }
  const kid=games['midway-kids'].el,anchor=document.createComment('儿童版');kid.before(anchor);
  function filter(){
    if(tab==='kids')document.querySelector('[data-section="kids"] .grid').append(kid);else anchor.after(kid);
    filters.forEach(f=>{const on=tab===f.dataset.filter;f.classList.toggle('active',on);f.setAttribute('aria-pressed',on)});
    for(const id of ids)games[id].el.hidden=tab==='favorites'&&!data.favorites.includes(id);
    document.querySelectorAll('section[data-section]').forEach(el=>{
      el.hidden=tab==='favorites'?!el.querySelector('article:not([hidden])'):tab!=='all'&&tab!==el.dataset.section
    });
    $('empty').hidden=tab!=='favorites'||data.favorites.length>0;
    filters[3].textContent='我的收藏 '+data.favorites.length;
  }
  filters.forEach(b=>b.onclick=()=>{tab=b.dataset.filter;filter()});
  function feature(){
    const id=ids[index],g=games[id],resume=progress[id]?.resume;
    $('eyebrow').textContent=resume?'存档待续':last[0]===id?'最近玩过':'本期精选';
    $('panorama').src=g.img;$('headline').textContent=g.name;$('intro').textContent=g.desc;
    $('enter').href=g.link+(resume?'#resume':'');$('enter').textContent=resume?'继续存档 →':'进入游戏 →';
    $('position').textContent=(index+1)+' / '+ids.length;
  }
  for(const [btn,dir] of [['prev',-1],['next',1]])$(btn).onclick=()=>{index=(index+dir+ids.length)%ids.length;feature()};
  function render(reset=false){
    data=Island.load();
    const deep=Island.read('deepblue-sub',{}),kids=Island.read('mwkids',{});
    const maxStars=Math.max(...['US','JP'].map(t=>(kids[t]||[]).reduce((a,b)=>a+b,0)));
    last=ids.filter(id=>data.plays[id]).sort((a,b)=>data.plays[b].time-data.plays[a].time);
    progress={deepblue:{text:'图鉴 '+(deep.found?.length||0)+'/9 · 任务 '+(deep.stars||[]).filter(Boolean).length+'/5'},
      'midway-kids':{text:'最佳队伍 '+maxStars+'/12 星'}};
    for(const [id,k] of [['maze-gem','gem-v1'],['maze-3d','cave-v1']]){
      const save=Island.read(k);
      if(save?.st&&Array.isArray(save.st)&&!save.won)progress[id]={resume:true,text:'已走 '+save.steps+' 步 · 挑战 '+save.st.slice(0,4).filter(x=>x.solved).length+'/4'};
      else if(data.wins.includes(id))progress[id]={text:'已通关'};
    }
    medals=[['深海探险家','进入三片自由探索海域',data.tours.length===3],['智慧守护者','找到心之宝石',data.wins.includes('maze-gem')],
      ['故事收藏家','带回一千零一夜',data.wins.includes('maze-3d')],['小小英雄','同一支队伍获得 12 星',maxStars===12],['全能探险家','开始全部七款游戏',last.length===7]];
    const earned=medals.filter(x=>x[2]).length;
    $('profile').textContent=mascots[data.avatar]+' '+data.name+' · 护照 '+earned+'/5';
    $('shelf').replaceChildren();
    const saved=ids.filter(id=>progress[id]?.resume);
    for(const id of [...new Set([...saved,...last])].slice(0,3)){
      const a=node('a',(progress[id]?.resume?'继续存档':'最近玩过')+'　'+games[id].name);
      a.href=games[id].link+(progress[id]?.resume?'#resume':'');$('shelf').append(a);
    }
    for(const id of ids){
      const {star,stat,name}=games[id],on=data.favorites.includes(id);
      star.textContent=on?'★':'☆';star.setAttribute('aria-pressed',on);star.setAttribute('aria-label',(on?'取消收藏':'收藏')+name);
      stat.textContent=progress[id]?.text|| (data.plays[id]?'已玩 '+data.plays[id].count+' 次':'');
    }
    if(reset)index=ids.indexOf(last[0]||saved[0]||ids[0]);
    filter();feature();
    $('quality').value=data.quality||'auto';$('silence').checked=!!data.muted;$('still').checked=!!data.still;
    document.documentElement.classList.toggle('island-still',!!data.still);
    if(!$('journal').open||reset){$('nick').value=data.name;$('avatar').value=data.avatar}
    $('rank').textContent='探索等级 '+(earned+1)+'　·　勋章 '+earned+'/5';
    $('badges').replaceChildren(...medals.map(([title,desc,on])=>{
      const row=node('div',(on?'★ ':'☆ ')+title,on?'earned':'locked');row.append(node('small',desc));return row
    }));
    $('historyList').replaceChildren(...last.map(id=>{
      const p=data.plays[id],row=node('p',games[id].name+' · '+p.count+' 次');
      row.append(node('small',new Date(p.time).toLocaleString('zh-CN')+'　'+(progress[id]?.text||'')));return row
    }));
    if(!last.length)$('historyList').textContent='开始游戏后，这里会留下你的足迹。';
  }
  for(const [id,pref] of [['silence','muted'],['still','still']])$(id).onchange=()=>{if(update(d=>d[pref]=$(id).checked))$('message').textContent='偏好已保存'};
  $('quality').onchange=()=>{if(update(d=>d.quality=$('quality').value))$('message').textContent='下一次打开游戏时生效'};
  $('profile').onclick=()=>{render();$('message').textContent='';$('journal').showModal()};
  $('identity').onsubmit=e=>{e.preventDefault();$('message').textContent=update(d=>{d.name=$('nick').value.trim()||'探险家';d.avatar=$('avatar').value})?'护照已保存':'保存失败'};
  const snapshot=()=>Object.fromEntries(keys.map(k=>[k,Island.read(k)]));
  $('backup').onclick=()=>{
    const link=node('a','');link.download='Jean-Island-'+Date.now()+'.json';
    link.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,saves:snapshot()})],{type:'application/json'}));
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
  };
  function validate({version,saves}){
    const check=b=>{if(!b)throw Error('格式或版本不匹配')};
    check(version===1&&saves&&keys.every(k=>Object.hasOwn(saves,k)));
    const [d,gem,cave,o,k]=keys.map(key=>saves[key]);
    const list=(a,options)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(x=>options.includes(x));
    const num=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
    if(d!==null){
      check(!('quality' in d)||['eco','auto','high'].includes(d.quality));
      check(['still','muted'].every(k=>!(k in d)||typeof d[k]==='boolean'));
      check(typeof d.name==='string'&&d.name.length<=16&&Object.hasOwn(mascots,d.avatar)&&list(d.favorites,ids)&&list(d.tours,[0,1,2])&&list(d.wins,['maze-gem','maze-3d']));
      check(d.plays&&typeof d.plays==='object'&&!Array.isArray(d.plays)&&Object.entries(d.plays).every(([id,p])=>ids.includes(id)&&num(p.time,9e12)&&num(p.count,1e8)))
    }
    const grades=(a,n)=>Array.isArray(a)&&a.length<=n&&a.every(x=>x===null||num(x,3));
    if(o!==null)check(grades(o.stars,5)&&Array.isArray(o.found)&&o.found.length<=9&&list(o.found,['coral','fish','turtle','jelly','wreck','angler','vent','worm','whale']));
    if(k!==null)for(const team of ['US','JP'])check(grades(k[team],4)&&k[team].length===4);
    for(const [s,isCave] of [[gem,false],[cave,true]]){
      if(s===null)continue;
      const n=s.n,coord=x=>num(x,n-1),idx=x=>num(x,n*n-1);
      check((isCave?[6,8,10]:[7,9,11]).includes(n)&&coord(s.px)&&coord(s.py)&&num(s.hints,3)&&num(s.steps,1e8)&&s.won===false);
      check(Array.isArray(s.cells)&&s.cells.length===n*n&&s.cells.every((v,i)=>num(v,15)&&[i>=n,i%n<n-1,i<n*n-n,i%n>0].every((inside,j)=>inside||(v&(1<<j)))));
      const types=isCave?['ali','aladdin','carpet','sinbad','final']:['sphinx','medusa','cerberus','pandora','final'];
      check(Array.isArray(s.st)&&s.st.length===5&&s.st.every((a,i)=>coord(a.x)&&coord(a.y)&&a.type===types[i]&&typeof a.solved==='boolean'));
      if(isCave)check(num(s.dir,3)&&s.seen.every(idx)&&s.coins.every(idx)&&num(s.got,n*n)&&s.coinsAll===s.coins.length+s.got);
      else check(s.trail.length&&s.trail.every(a=>Array.isArray(a)&&coord(a[0])&&coord(a[1])));
    }
    return saves;
  }
  $('restore').onclick=()=>$('upload').click();
  $('upload').onchange=async e=>{
    const f=e.target.files[0];if(!f)return;e.target.value='';
    try{
      if(!storage||f.size>500000)throw Error();
      const incoming=validate(JSON.parse(await f.text())),before=snapshot();
      if(!confirm('导入会替换本机护照和四款游戏的进度，包括备份里的空存档。请先导出现有记录。确定替换？'))return;
      const apply=obj=>keys.forEach(k=>obj[k]===null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(obj[k])));
      try{apply(incoming);render(true)}catch(err){apply(before);render(true);throw err}
      $('message').textContent='备份已恢复，请重新打开已在运行的游戏。'
    }catch{$('message').textContent='无法导入，请检查备份版本、内容和本机存储权限。'}
  };
  let timer;
  function autoplay(){
    clearInterval(timer);
    if(!document.hidden&&!Island.load().still&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&!last.length&&!ids.some(id=>progress[id]?.resume)){
      timer=setInterval(()=>{
        if(document.querySelector('dialog[open]')||$('feature').matches(':hover,:focus-within'))return;
        index=(index+1)%ids.length;feature()
      },9500)
    }
  }
  $('feature').addEventListener('pointerdown',()=>clearInterval(timer));
  $('still').addEventListener('change',autoplay);
  document.addEventListener('visibilitychange',autoplay);
  window.addEventListener('pageshow',()=>render(true));
  window.addEventListener('storage',()=>{if(!$('journal').open)render(true)});
  render(true);autoplay();
})();
