(() => {
  const dialog=document.getElementById('exhibit'),canvas=dialog.querySelector('canvas'),list=dialog.querySelector('select');
  const labels={A6M:'A6M2 · 零式舰战',F4F:'F4F-4 · 野猫',SBD:'SBD · 无畏',D3A:'D3A1 · 九九式舰爆',B5N:'B5N2 · 九七式舰攻'};
  const gear=document.createElement('button');
  let extended=true;
  gear.onclick=()=>{extended=!extended;choose()};
  dialog.querySelector('.angles').append(gear);
  const groups=[
    ['中途岛 · 航母',[
      ['CV','企业号 · CV-6',false,1,'企业'],['CV','约克城号 · CV-5',false,1,'约克城'],['CV','大黄蜂号 · CV-8',false,1,'大黄蜂'],
      ['CV','赤城号',true,-1,'赤城'],['CV','加贺号',true,1,'加贺'],['CV','苍龙号',true,1,'苍龙'],['CV','飞龙号',true,-1,'飞龙']
    ]],
    ['战列舰与巡洋舰',[
      ['BB','金刚级 · 榛名',true],['CA','利根级 · 利根',true,1,'tone'],['CA','最上级 · 最上',true,1,'mogami'],
      ['CA','新奥尔良级 · 新奥尔良'],['CA','彭萨科拉级 · 彭萨科拉',false,1,'pensacola'],['CL','轻巡洋舰']
    ]],
    ['驱逐舰与潜艇',[
      ['DD','阳炎级 · 谷风',true],['DD','西姆斯级 · 哈曼',false,1,'sims'],['SS','伊-168',true],['SS','鹦鹉螺号 · SS-168'],['SS','坦博尔号 · SS-198',false,1,'tambor'],['DD','绿鹃号 · 拖船',false,1,'tug']
    ]],
    ['中途岛 · 飞机',['F4F','A6M','SBD','D3A','TBD','B5N','PBY','E13','F2A','TBF','SB2U','B17'].map(t=>[t,labels[t]||t,['A6M','D3A','B5N','E13'].includes(t)])],
    ['午夜之锤',[['wing','飞翼'],['jet','双垂尾飞机'],['liner','大型加油机']]],
    ['敌后 48 小时',[['rescue','救援直升机'],['twin','双发飞机'],['cargo','运输机']]]
  ];
  const items=[];
  for(const [name,rows] of groups){
    const group=document.createElement('optgroup');group.label=name;
    rows.forEach(row=>{group.append(new Option(row[1],items.length));items.push(row)});
    list.append(group)
  }
  const load=src=>new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src='assets/'+src+'.js?v=9';tag.onload=resolve;tag.onerror=reject;document.head.append(tag)});
  let sun,fill,floor,renderer,scene,camera,model,drag,yaw,pitch,zoom,frame,last,init;
  const spin=dialog.querySelector('#spin'),caption=dialog.querySelector('output');
  function rotation(v){spin.setAttribute('aria-pressed',v);spin.textContent=v?'暂停旋转':'自动旋转'}
  // A stationary exhibit only needs a new frame on interaction or resize.
  let eco=false;
  function invalidate(){
    if(!frame&&model&&dialog.open)frame=requestAnimationFrame(render)
  }
  for(const event of ['click','change','wheel','pointermove']){
    dialog.addEventListener(event,()=>{if(event!=='pointermove'||drag)invalidate()},true)
  }
  function resize(){
    if(!renderer||!dialog.open)return;
    invalidate();
    const w=canvas.clientWidth,h=canvas.clientHeight;
    renderer.setPixelRatio(Island.ratio(w,h));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
  }
  function render(now){
    frame=0;
    if(!dialog.open)return;
    const moving=spin.getAttribute('aria-pressed')==='true';
    if(moving){invalidate();if(eco&&now-last<32)return}
    const dt=Math.min(.05,(now-last)*.001);last=now;
    if(moving){yaw+=dt*.26;model.material.userData.propAngle.value+=dt*5;const rotor=model.getObjectByName('rotor');if(rotor)rotor.rotation.y+=dt*3}
    const distance=14.5/Math.min(1,camera.aspect)/zoom;
    camera.position.set(distance*Math.sin(yaw)*Math.cos(pitch),distance*Math.sin(pitch),distance*Math.cos(yaw)*Math.cos(pitch));
    camera.lookAt(0,0,0);
    floor.visible=pitch>.02;renderer.render(scene,camera)
  }
  function reset(){
    const ship=['CV','BB','CA','CL','DD','SS'].includes(items[list.selectedIndex][0]);
    yaw=ship?2.13:2.45;pitch=ship?.38:.49;
    zoom=camera.aspect>1.3?(ship?1.62:1.34):1.04
  }
  function choose(){
    if(!renderer)return;
    invalidate();
    if(model){scene.remove(model);model.material.dispose();model.children.forEach(h=>h.children.forEach(m=>{m.geometry.dispose();m.material.dispose()}))}
    const [type,title,jp,side,name]=items[list.selectedIndex];
    const plane=!!labels[type];
    const ships=['CV','BB','CA','CL','DD','SS'];
    const compare=(ships.includes(model?.name)&&ships.includes(type))||(plane&&labels[model?.name]);
    gear.hidden=!plane;
    gear.disabled=type==='D3A';
    gear.textContent=gear.disabled?'固定轮架':extended?'收起轮架':'放下轮架';
    dialog.querySelectorAll('.angles button:not(:first-child)').forEach((button,i)=>{
      button.textContent=(plane?['左侧','右侧','俯视']:['左舷','右舷','俯视'])[i]
    });
    model=IslandArt.object(type,10,jp,side,plane&&extended?"gear":name);
    model.name=type;
    const center=model.geometry.boundingBox.getCenter(new THREE.Vector3());model.position.copy(center).negate();
    model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    floor.position.y=model.geometry.boundingBox.min.y-center.y-.14;
    scene.add(model);if(!compare)reset();
    caption.textContent=(list.selectedIndex+1)+' / '+items.length+'　'+title+(type==='CV'?(side<0?' · 左舷舰岛':' · 右舷舰岛'):'');
  }
  function setup(){
    const T=THREE;
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true});
    renderer.outputColorSpace=T.LinearSRGBColorSpace;scene=new T.Scene();camera=new T.PerspectiveCamera(43,1,.05,180);
    const key=new T.DirectionalLight(0xffedd2,2.16),rim=new T.DirectionalLight(0xb6dcff,1.62);
    key.position.set(4,6,-3);rim.position.set(-4,1,2);
    sun=key;fill=new T.HemisphereLight(0xdfedff,0x9fa9bb,1.1);
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    key.castShadow=true;key.shadow.mapSize.set(1024,1024);
    Object.assign(key.shadow.camera,{left:-6,right:6,top:6,bottom:-6,near:.1,far:38});
    key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=.021;
    floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:.26}));
    floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
    const softbox=new T.DirectionalLight(0xd1e6ff,.69);
    softbox.position.set(0,1,2);
    camera.add(softbox);
    scene.add(camera,key,rim,fill,floor);
    const lights=document.createElement('button');
    lights.textContent='光照 · 晴昼';dialog.querySelector('.tools').append(lights);
    let phase=0;
    lights.onclick=()=>{
      phase=(phase+1)%3;
      const [label,hex,sky,x,y,bg]=[['晴昼',0xffedd2,0xdfedff,4,6,'#587996'],['暮光',0xffaa65,0xb4bcf9,-8,4,'#996248'],['冷月',0x93c0ff,0x6489ad,4,9,'#1e4065']][phase];
      sun.position.set(x,y,-6);sun.color.setHex(hex);fill.color.setHex(sky);
      canvas.style.background='radial-gradient(ellipse at center,'+bg+',#12263a 80%)';
      lights.textContent='光照 · '+label
    };
  }
  function scale(f){zoom=Math.min(2.7,Math.max(.55,zoom*f))}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e;rotation(false)};
  canvas.onpointermove=e=>{if(!drag)return;yaw-=(e.clientX-drag.clientX)*.012;pitch=Math.min(1.55,Math.max(-1.4,pitch+(e.clientY-drag.clientY)*.012));drag=e};
  canvas.onlostpointercapture=()=>drag=null;
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.0015))};
  dialog.querySelector('#larger').onclick=()=>scale(1.2);
  dialog.querySelector('#smaller').onclick=()=>scale(1/1.2);
  dialog.querySelector('#center').onclick=reset;
  spin.onclick=()=>rotation(spin.getAttribute('aria-pressed')!=='true');
  for(const [label,a,h] of [['左舷',-1.57,.105],['右舷',1.57,.105],['俯视',1.57,1.569]]){
    const button=document.createElement('button');button.textContent=label;
    button.onclick=()=>{rotation(false);yaw=a;pitch=h;zoom=labels[model.name]?1.04:Math.min(1.78,Math.max(1.02,camera.aspect*1.02));invalidate()};
    dialog.querySelector('.angles').append(button)
  }
  list.onchange=choose;
  dialog.onclose=()=>{
    cancelAnimationFrame(frame);frame=0;drag=null;
    if(location.hash==='#gallery')history.replaceState(null,'',location.pathname+location.search)
  };
  addEventListener('resize',resize);
  document.getElementById('museum').onclick=async()=>{
    dialog.showModal();
    try{
      init??=load('three.min').then(()=>load('models')).then(setup);
      await init;if(!dialog.open)return;
      eco=Island.load().quality==='eco';resize();choose();rotation(!Island.load().still&&!matchMedia('(prefers-reduced-motion: reduce)').matches);last=performance.now()-34;invalidate()
    }catch{caption.textContent='暂时无法显示 3D 模型，请检查 WebGL 或刷新重试。'}
  }
  if(location.hash==='#gallery')document.getElementById('museum').click();
})();
