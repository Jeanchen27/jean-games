(()=>{
  const $=id=>document.getElementById(id),panel=$('pack'),open=$('offline'),save=$('downloadPack'),message=$('packInfo'),meter=$('packMeter'),remove=$('removePack');
  const scope=new URL('./',location.href).href;
  const supported=location.protocol!=='file:'&&window.isSecureContext&&'serviceWorker' in navigator&&'caches' in window;
  let busy=false,reg,installPrompt;
  const show=t=>message.textContent=t;
  function state(ready){
    open.textContent=ready?'✓ 已离线保存':'保存离线版';
    save.textContent=ready?'检查更新':'保存全部游戏';
    remove.hidden=!ready;
    meter.hidden=true;save.disabled=busy=false;remove.disabled=false
  }
  function fail(){
    if(reg?.active&&open.textContent.includes('已离线保存')){
      state(true);show('无法检查更新。当前离线版仍可使用，请联网后重试。');return
    }
    state(false);remove.hidden=!reg;
    show('未能完成保存。请联网重试，并检查浏览器可用空间。已有游戏存档不受影响。')
  }
  async function status(){
    if(!reg?.active)return;
    const complete=await new Promise(resolve=>{
      const channel=new MessageChannel();
      const timeout=setTimeout(()=>resolve(false),6000);
      channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data.ready)};
      reg.active.postMessage('check-pack',[channel.port2])
    });
    state(complete);remove.hidden=false;
    show(complete?'七款游戏、模型展厅和海洋讲解已保存在此浏览器。断网后可从这个地址重新打开。':'离线资源不完整。请移除离线文件后重新保存。')
  }
  const tracking=new WeakSet();
  function track(worker){
    if(tracking.has(worker))return;
    tracking.add(worker);
    busy=save.disabled=remove.disabled=true;
    meter.hidden=false;meter.removeAttribute('value');show('正在核对并保存游戏资源…');
    const check=()=>{
      if(worker.state==='activated')status().catch(fail);
      if(worker.state==='redundant')fail()
    };
    worker.addEventListener('statechange',check);check()
  }
  async function discover(){
    reg=(await navigator.serviceWorker.getRegistrations()).find(r=>r.scope===scope&&[r.active,r.installing,r.waiting].some(w=>w?.scriptURL===scope+'sw.js'));
    if(reg?.installing)track(reg.installing);
    else if(reg?.active)await status();
    if(reg)reg.onupdatefound=()=>{if(reg.installing)track(reg.installing)}
  }
  open.onclick=()=>{panel.showModal();if(supported&&!busy)discover().catch(fail)};
  if(!supported){
    open.textContent='离线说明';save.hidden=true;
    show(location.protocol==='file:'?'正在使用本地文件。浏览器可能会隔离不同页面的进度，完整离线功能请从线上大厅保存。':'此浏览器暂不支持网页离线保存。请在支持离线缓存的浏览器中访问 HTTPS 版大厅。');
    return
  }
  navigator.serviceWorker.addEventListener('message',e=>{
    if(e.data?.kind!=='island-progress'||!busy)return;
    const {done,total}=e.data;
    meter.max=total;meter.value=done;show('正在保存　'+done+' / '+total)
  });
  save.onclick=async()=>{
    if(busy)return;
    busy=save.disabled=remove.disabled=true;show('正在检查资源…');
    try{
      if(reg?.active)await reg.update();
      else reg=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'});
      if(reg.installing)track(reg.installing);
      else if(reg.waiting)track(reg.waiting);
      else if(reg.active)await status();
      else fail()
    }catch{fail()}
  };
  remove.onclick=async()=>{
    if(busy||!confirm('移除此浏览器的离线文件？护照、收藏和游戏进度会保留。'))return;
    try{
      await reg.unregister();reg=null;
      for(const name of await caches.keys())if(name.startsWith('jean-island:'+scope+':'))await caches.delete(name);
      state(false);show('离线文件已移除。下次打开游戏需要联网。')
    }catch{show('移除失败，请关闭其他游戏页面后重试。')}
  };
  addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();installPrompt=e;$('installApp').hidden=false
  });
  $('installApp').onclick=async()=>{await installPrompt.prompt();$('installApp').hidden=true};
  navigator.serviceWorker.addEventListener('controllerchange',()=>discover().catch(fail));
  discover().catch(fail)
})();
