// Model space: a deck is 100 units long, with the bow along negative Z.
const Aviation=(()=>{
  const T=THREE, ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
  function deck(t,landing){
    let z,y,pitch;
    if(landing){
      // Constant approach speed, flare, then an arrested rollout.
      const run=Math.max(0,t-4);
      z=t<4?103-18*t:31-18*run+4.5*run*run;
      y=8.32+.57*Math.pow(Math.max(0,4-t),1.68);
      pitch=-.04+.14*ease(t,3.1,4)-.085*ease(t,4,4.4)+.245*ease(t,4.7,6)
    }else{
      const climb=Math.max(0,t-3.55);
      z=31-4.65*t*t;
      y=8.32+climb*climb*2.2;
      pitch=.26*(1-ease(t,0,2.5))+.205*ease(t,3,4.45)
    }
    return {z,y,pitch,gear:landing||t<4.6}
  }
  function aircraft(type,jp,size,material){
    const geo=variant=>IslandArt.geometry(type,size,jp,1,false,variant);
    const m=new T.Mesh(geo(''),material);
    const aspect={F4F:11.58/8.8,A6M:12/9.06,SBD:12.66/10.09,D3A:14.37/10.21,B5N:15.52/10.3};
    m.userData.wheel={scale:size/(10*(aspect[type]||1.3)),z:type==='F4F'?2.73:1.95};
    m.userData.up=m.geometry;m.userData.down=geo('gear');
    return m
  }
  function onDeck(m,t,landing){
    const pose=deck(t,landing);
    m.geometry=pose.gear?m.userData.down:m.userData.up;
    // Resolve the main wheel contact in the pitched airframe.
    const spec=m.userData.wheel;
    pose.y+=7.44-8.32+spec.scale*(.4+1.76*Math.cos(pose.pitch)-spec.z*Math.sin(pose.pitch));
    m.position.set(0,pose.y,pose.z);m.rotation.set(pose.pitch,0,0);
    return pose
  }
  function viewer(renderer){
    const $=id=>document.getElementById(id),dialog=$('flightShow'),bar=$('flightTime');
    const steps=Array.from(dialog.querySelectorAll('[data-shot]'));
    let clock=0,paused=Pacific.still,jp=false,scene,camera,sky,sea,ship,planes,shadow,skin;
    const aim=new T.Vector3(),offset=new T.Vector3(),axis=new T.Vector3(0,0,1);
    function setup(){
      scene=new T.Scene();camera=new T.PerspectiveCamera(46,1,.08,3600);
      scene.fog=new T.FogExp2(0xb0dae8,.0013);
      sky=Pacific.skyMesh();sea=Pacific.water();Pacific.color(sky,sea,1);sea.material.uniforms.deep.value.setHex(0x0a3c62);
      const sun=new T.DirectionalLight(0xffe8be,1.06);sun.position.set(25,50,-40);
      scene.add(sky,sea,sun,new T.HemisphereLight(0xe7f5ff,0x507486,.85));
      skin=IslandArt.material();
      shadow=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({
        transparent:true,side:T.DoubleSide,depthFunc:T.LessDepth,
        uniforms:{fade:{value:.36},deckZ:{value:0}},
        vertexShader:`varying vec2 deck;uniform float deckZ;
          void main(){
            vec3 q=(modelMatrix*vec4(position,1.)).xyz;
            q.xz-=(q.y-7.51)*vec2(.46,-.62);
            deck=q.xz-vec2(0.,deckZ);
            gl_Position=projectionMatrix*viewMatrix*vec4(q.x,7.51,q.z,1.);
          }`,
        fragmentShader:`varying vec2 deck;uniform float fade;
          void main(){if(abs(deck.y)>47.9||abs(deck.x)>5.65)discard;
          gl_FragColor=vec4(.02,.046,.085,fade);}`
      }));
      shadow.frustumCulled=false;
      scene.add(shadow);
      load()
    }
    function load(){
      if(ship)scene.remove(ship,...planes);
      ship=new T.Mesh(IslandArt.geometry('CV',100,jp,jp?-1:1,false,jp?'赤城':'企业'),skin);
      // Empty flight deck, using a dedicated display scale in the model cache.
      ship.geometry.setDrawRange(0,ship.geometry.userData.deckStarts[0]);
      planes=Array.from({length:5},()=>aircraft(jp?'D3A':'SBD',jp,5.3,skin));
      scene.add(ship,...planes);
      $('flightSide').textContent=jp?'赤城 · D3A1':'企业 · SBD'
    }
    let status='',dirty=true;
    function controls(){
      dirty=true;
      bar.value=clock;
      const key=paused+'-'+Math.floor(clock/6);
      if(status===key)return;
      status=key;
      $('flightPause').textContent=paused?'播放':'暂停';
      for(const b of steps)b.setAttribute('aria-pressed',String(+b.dataset.shot===Math.floor(clock/6)));
    }
    $('flightBtn').onclick=()=>{
      if(!scene)setup();
      clock=0;paused=Pacific.still;controls();
      document.body.classList.add('coasting');dialog.showModal()
    };
    dialog.onclose=()=>{document.body.classList.remove('coasting');$('flightBtn').focus()};
    $('flightExit').onclick=()=>dialog.close();
    $('flightPause').onclick=()=>{paused=!paused;controls()};
    $('flightSide').onclick=()=>{jp=!jp;load();dirty=true};
    addEventListener('resize',()=>{dirty=true});
    steps.forEach(b=>b.onclick=()=>{clock=+b.dataset.shot*6;controls()});
    bar.oninput=()=>{clock=+bar.value;paused=true;controls()};
    return dt=>{
      if(!dialog.open)return false;
      if(paused&&!dirty)return true;
      if(!paused){clock=(clock+dt)%24;controls()}
      if(!Island.draw(performance.now(),paused))return true;
      dirty=false;
      const shot=Math.floor(clock/6),t=clock%6,lead=planes[0],aspect=innerWidth/innerHeight;
      camera.aspect=aspect;camera.fov=aspect<1?58:45;camera.updateProjectionMatrix();
      skin.userData.propAngle.value=clock*22;
      ship.visible=shadow.visible=shot===0||shot===3;
      ship.position.z=-clock*2.6;
      planes.forEach((m,i)=>m.visible=!i||shot===1);
      if(ship.visible){
        const pose=onDeck(lead,t,shot===3);
        lead.position.z+=ship.position.z;
        shadow.visible=Math.abs(pose.z)<51;
        shadow.geometry=lead.geometry;shadow.position.copy(lead.position);shadow.rotation.copy(lead.rotation);
        shadow.material.uniforms.deckZ.value=ship.position.z;
        shadow.material.uniforms.fade.value=.4*(1-ease(pose.y,8.3,14));
        const a=shot===0?2.4-t*.27:.48+t*.32;
        offset.set(10*Math.sin(a),3.2+Math.sin(t*.72),10*Math.cos(a));
      }else if(shot===1){
        const a=t*.18;
        const bank=-.42*Math.sin(t*.88);
        planes.forEach((m,i)=>{
          const rank=Math.ceil(i/2),side=i%2?1:-1;
          m.geometry=m.userData.up;
          m.position.set(i?rank*side*6.5:0,rank*.42+.3*Math.sin(t*1.4+i),rank*5.4);
          m.rotation.set(.025,0,bank+.04*Math.sin(t+i));
          m.position.applyAxisAngle(axis,bank);
          m.position.x+=1.7*Math.sin(a*3);m.position.y+=68;m.position.z-=t*21
        });
        offset.set(15*Math.cos(t*.45),6+2*Math.sin(a*4),-22+2*t)
      }else{
        // A differentiable flight path makes the nose follow the dive and pullout.
        const path=u=>new T.Vector3(0,74-65*ease(u,.6,5.1)+2.7*Math.max(0,u-5)**2,-10*u);
        lead.geometry=lead.userData.up;lead.position.copy(path(t));
        const tangent=path(t+.01).sub(path(t-.01));
        lead.rotation.set(Math.atan2(tangent.y,-tangent.z),0,.45*Math.sin(t*1.2));
        offset.set(10+3*Math.sin(t*.6),3.4+3*Math.sin(t*.63),5)
      }
      camera.position.copy(lead.position).addScaledVector(offset,Math.max(1,.71/aspect));
      camera.lookAt(aim.copy(lead.position));
      Pacific.place(sky,sea,camera,clock);
      renderer.render(scene,camera);return true
    }
  }
  return {aircraft,onDeck,viewer}
})();
