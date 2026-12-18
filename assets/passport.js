(() => {
  const id=document.currentScript.dataset.game;
  const read=(key,fallback=null)=>{try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}};
  const key='jean-island-v1';
  const load=()=>({name:'探险家',avatar:'鲸',favorites:[],plays:{},tours:[],wins:[],...read(key,{})});
  function update(edit){
    const data=load();edit(data);
    try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
  }
  let counted=false;
  function start(region){
    if(!id)return;
    update(d=>{
      let p=d.plays[id]||{count:0};
      if(!counted)p.count++;
      d.plays[id]={count:p.count,time:Date.now()};
      if(id==='deepblue'&&[0,1,2].includes(region)&&!d.tours.includes(region))d.tours.push(region);
    });
    counted=true;
  }
  const settings=load();
  const muted=!!settings.muted, still=!!settings.still||matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(still)document.documentElement.classList.add('island-still');
  const quality=()=> (id?settings:load()).quality||'auto';
  function ratio(w=innerWidth,h=innerHeight){
    const mode=quality(),eco=mode==='eco';
    const pixels=eco?650000:mode==='high'?4000000:matchMedia('(pointer: coarse)').matches?1250000:2400000;
    return Math.min(devicePixelRatio||1,eco?1.25:mode==='high'?3:2,Math.sqrt(pixels/Math.max(1,w*h)));
  }
  let nextFrame=0;
  function draw(now,idle=false){
    const interval=idle?50:quality()==='eco'?1000/30:0;
    if(interval&&now<nextFrame-1)return false;
    nextFrame=now+interval;
    return true
  }
  function cancel(reset){
    for(const event of ['blur','pagehide','orientationchange'])window.addEventListener(event,reset);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)reset()});
  }
  window.Island={ratio,draw,cancel,key,load,read,update,start,muted,still,win(){update(d=>{if(!d.wins.includes(id))d.wins.push(id)})}};
  if(!id)return;
  const selectors={'maze-gem':'.lvl button','maze-3d':'.lvl button',b2:'[data-act="start"]',dude44:'[data-act="start"],[data-act^="ch-"]'};
  if(selectors[id])document.addEventListener('click',e=>{if(e.target.closest(selectors[id]))start()},true);
  if(id.startsWith('maze-')&&location.hash==='#resume'){
    addEventListener('load',()=>{const b=document.querySelector('.lvl .main');if(b)b.click()},{once:true});
  }
})();
