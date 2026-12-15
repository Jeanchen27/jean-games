// Keep navigation available when a WebGL renderer cannot start.
function showGraphicsHelp(){
  if(document.getElementById('no3d'))return;
  const box=document.createElement('section');
  box.id='no3d';
  box.style.cssText='position:fixed;inset:0;z-index:10000;background:#081a2d;color:#fff;display:grid;align-content:center;justify-items:center;font:16px/1.7 system-ui;padding:24px;text-align:center';
  box.innerHTML='<strong>当前浏览器无法显示 3D 画面</strong><p>请开启图形加速，或换个浏览器重试。</p>';
  for(const [text,url] of [['玩 2D 迷宫','../maze-gem/index.html'],['返回合集','../index.html']]){
    const link=document.createElement('a');
    link.textContent=text;
    link.href=url;
    link.style.cssText='color:#092337;background:#88f0de;border-radius:12px;margin:7px;padding:11px 25px;text-decoration:none';
    box.append(link)
  }
  document.body.replaceChildren(box);
}
function createGameRenderer(options){
  try{
    return new THREE.WebGLRenderer(options);
  }catch(error){
    showGraphicsHelp();
    return null;
  }
}
window.addEventListener('error',event=>{
  if(event.target?.src?.endsWith('/three.min.js'))showGraphicsHelp()
},true);
