// Shared Pacific sky and sea. A periodic noise field keeps the waves anchored to world space.
const Pacific = (() => {
  const T=THREE, still=Island.still;
  const data=new Uint8Array(256*256*4);
  let seed=1942;
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
  const grain=new T.DataTexture(data,256,256);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipMapLinearFilter;
  grain.generateMipmaps=true;grain.needsUpdate=true;
  const noise=`
    uniform sampler2D grain;
    float noiseAt(vec2 p){
      vec2 i=floor(p), f=fract(p);
      return texture2D(grain,(i+f*f*(3.-2.*f)+.5)/256.).r;
    }
    float vapor(vec2 p){
      mat2 r=mat2(1.63,-1.24,1.24,1.63);
      float f=.54*noiseAt(p);p=r*p;
      f+=.27*noiseAt(p);p=r*p;
      return f+.13*noiseAt(p)+.06*noiseAt(r*p);
    }`;
  function skyMesh(){
    const sky=new T.Mesh(new T.SphereGeometry(1,32,18),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,depthTest:false,
      uniforms:{grain:{value:grain},time:{value:0},zen:{value:new T.Color()},hor:{value:new T.Color()},
        sunDir:{value:new T.Vector3()},sunCol:{value:new T.Color()}},
      vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:noise+`
        uniform vec3 zen,hor,sunDir,sunCol;
        uniform float time;varying vec3 ray;
        void main(){
          vec3 n=normalize(ray);float h=max(0.,n.y),s=max(0.,dot(n,sunDir));
          vec3 c=mix(hor,zen,smoothstep(0.,.92,sqrt(h)));
          float light=smoothstep(-.16,.08,sunDir.y);
          c+=sunCol*light*(.28*pow(s,13.)+.72*pow(s,340.)+1.4*smoothstep(.99936,.99955,s));
          vec2 p=n.xz/(h+.045)*1.1+vec2(time*.021,3.);
          float f=vapor(p),edge=vapor(p+sunDir.xz*.13);
          float silk=noiseAt(p*vec2(1.3,5.)+vec2(time*.012,6.));
          c+=sunCol*.085*smoothstep(.51,.94,silk)*light*smoothstep(.02,.25,h);
          float scud=vapor(p*1.83+vec2(-time*.062,time*.011));
          f+=.072*(silk-.5)+.24*(scud-.5);
          edge+=.15*(scud-.5);
          vec3 shade=mix(zen,hor,.48)+.07*light;
          vec3 cloud=mix(shade,mix(hor,sunCol,.65)+.11,clamp(.46+3.*(f-edge)+.34*s,.0,1.));
          c=mix(c,cloud,smoothstep(.49,.69,f)*smoothstep(.015,.145,h)*.94);
          c+=sunCol*light*.24*pow(s,6.)*smoothstep(.42,.56,f)*(1.-smoothstep(.54,.7,f));
          float stars=texture2D(grain,n.xz/(h+.45)*1.75).b;
          c+=smoothstep(.935,1.,stars)*(1.-light)*smoothstep(.015,.21,h);
          gl_FragColor=vec4(c,1.);
        }`
    }));
    sky.renderOrder=-10;sky.frustumCulled=false;return sky;
  }
  // Use the same world-space surface for the ocean and the foam strips.
  const swellGLSL=`
    float waveHeight(vec2 p,float t){
      return .084*sin(dot(p,vec2(.39,.61))-t*1.48)
           + .049*sin(dot(p,vec2(-.91,.42))-t*1.94)
           + .022*sin(dot(p,vec2(1.55,.87))-t*2.57);
    }`;
  function water(kids=false){
    const segments=Island.load().quality==='eco'?80:144;
    const water=new T.Mesh(new T.PlaneGeometry(1,1,segments,segments),new T.ShaderMaterial({
      uniforms:{mirror:{value:null},reflection:{value:0},grain:{value:grain},time:{value:0},camPos:{value:new T.Vector3()},sunDir:{value:new T.Vector3()},
        sunCol:{value:new T.Color()},deep:{value:new T.Color()},hor:{value:new T.Color()},
        fogD:{value:.0003},storybook:{value:kids?1:0}},
      vertexShader:swellGLSL+`
        uniform float time;
        varying vec3 wp;varying vec4 clipPos;
        void main(){
          // Dense within 60 units of the camera, sparse out to the horizon.
          vec2 q=position.xy*2.;
          float r=max(abs(q.x),abs(q.y));
          float extent=.5*length(modelMatrix[0].xyz);
          vec2 offset=q*(min(46.,extent)+(extent-min(46.,extent))*pow(r,15.));
          wp=vec3(cameraPosition.x+offset.x,0.,cameraPosition.z-offset.y);
          wp.y=waveHeight(wp.xz,time)*(1.-smoothstep(35.,83.,length(cameraPosition-wp)));
          clipPos=projectionMatrix*viewMatrix*vec4(wp,1.);
          gl_Position=clipPos;
        }`,
      fragmentShader:noise+`
      uniform float time,fogD,storybook,reflection;
      uniform sampler2D mirror;varying vec4 clipPos;
      uniform vec3 camPos,sunDir,sunCol,deep,hor;varying vec3 wp;
      void main(){
        vec3 v=camPos-wp;float d=length(v);v/=max(d,.01);
        vec2 p=wp.xz;float t=time;
        vec2 a=texture2D(grain,(p*vec2(.17,.53)+vec2(t*.29,-t*.49))/256.).rg-.5;
        vec2 b=texture2D(grain,(p*vec2(.64,1.32)+vec2(-t*.61,t*.55))/256.).gb-.5;
        vec2 q=p*.031;
        float m=sin(q.x*1.5+q.y*1.2+t*.67+2.*a.x)+sin(q.y*2.7-q.x-t*.78);
        vec2 g=(a*.32+b*.16+vec2(.05*m,.074*cos(q.y*3.+m+t*.48)))/(1.+d*.0013);
        // Long swell and crosswind ripples travel at different phase speeds.
        float swell=dot(p,vec2(.083,.145))-t*1.28+.45*m;
        float chop=dot(p,vec2(-.45,.31))-t*2.34+.65*sin(swell);
        float ridge=sin(swell)+.36*sin(chop);
        g+=(vec2(.046,.083)*cos(swell)+vec2(-.052,.037)*cos(chop))/(1.+d*.003);
        vec2 capillary=texture2D(grain,(p*vec2(3.9,8.2)+vec2(-t*1.4,t*2.3))/256.).rg-.5;
        g+=capillary*.19/(1.+d*.027);
        float nearSea=1.-smoothstep(35.,83.,d);
        vec2 slope=vec2(.0328,.0512)*cos(dot(p,vec2(.39,.61))-t*1.48)
                  +vec2(-.0446,.0206)*cos(dot(p,vec2(-.91,.42))-t*1.94)
                  +vec2(.0341,.0191)*cos(dot(p,vec2(1.55,.87))-t*2.57);
        g-=nearSea*slope;
        vec3 n=normalize(vec3(g.x,1.,g.y));
        float fr=pow(1.-clamp(dot(n,v),0.,1.),4.);
        float s=max(dot(reflect(-v,n),sunDir),0.);
        float sun=smoothstep(-.07,.08,sunDir.y);
        float shadow=noiseAt(p*.007+vec2(.025*t,11.));
        shadow=mix(shadow,noiseAt(p*.0014+vec2(t*.014,17.)),.38);
        float cloudShade=smoothstep(.16,.88,shadow);
        vec3 c=deep*(.7+.58*cloudShade+.14*m);
        c+=vec3(.008,.12,.104)*smoothstep(-1.,1.7,m)*(deep.g+.16)*1.4;
        c=mix(c,hor,.05+.74*fr);
        if(reflection>.001){
          vec2 uv=clipPos.xy/clipPos.w*.5+.5+g*vec2(.047,.071);
          vec4 reflected=texture2D(mirror,clamp(uv,.001,.999));
          c=mix(c,reflected.rgb+deep*.18,reflection*reflected.a*(.53+.37*fr));
        }
        float froth=smoothstep(.85,1.35,ridge)*smoothstep(.32,.84,a.x+.5+b.y*.6);
        c=mix(c,hor*.78+vec3(.18),froth*.62/(1.+d*.005));
        float crest=m+a.y*.95+b.x*.63;
        c+=mix(hor,vec3(1.),storybook)*smoothstep(2.08,2.55,crest)*(.29+.42*storybook)/(1.+d*.006);
        c+=sunCol*sun*(pow(s,540.)*1.45+pow(s,80.)*.32+pow(s,8.)*.06);
        c=mix(c,hor,1.-exp(-d*fogD));gl_FragColor=vec4(c,1.);
      }`
    }));
    water.rotation.x=-Math.PI/2;water.frustumCulled=false;water.renderOrder=-5;return water;
  }
  const palettes=[
    [0x344d91,0xffb579,0xffd99b,0x154b69,.10],
    [0x207bc7,0xc5efff,0xfff8cd,0x0c81ad,.41],
    [0x543c8d,0xfa815b,0xffb361,0x26365d,.065]
  ];
  function color(sky,sea,phase,amount=1){
    const [z,h,s,d,y]=palettes[phase],u=sky.material.uniforms,w=sea.material.uniforms;
    u.zen.value.lerp(new T.Color(z),amount);u.hor.value.lerp(new T.Color(h),amount);
    u.sunCol.value.lerp(new T.Color(s),amount);
    u.sunDir.value.lerp(new T.Vector3(.27,y,-1).normalize(),amount).normalize();
    w.deep.value.lerp(new T.Color(d),amount);
    for(const k of ['sunDir','sunCol','hor'])w[k].value.copy(u[k].value);
  }
  function place(sky,sea,cam,t){
    sky.position.copy(cam.position);sky.scale.setScalar(cam.far*.88);
    sea.position.set(cam.position.x,0,cam.position.z);sea.scale.setScalar(cam.far*2.2);
    sea.material.uniforms.camPos.value.copy(cam.position);
    sky.material.uniforms.time.value=sea.material.uniforms.time.value=still?0:t;
  }
  function pixelRatio(){
    return Island.ratio();
  }
  return {swellGLSL,skyMesh,water,color,place,still,pixelRatio};
})();

// A quiet, independent scene for the title screen. It shares the WebGL context.
function coastViewer(renderer,kids){
  const T=THREE,button=document.getElementById('coastBtn');
  const panel=document.createElement('dialog');
  panel.id='coast';panel.setAttribute('aria-label','太平洋看海模式');
  panel.innerHTML='<div class="ribbon"><span>太平洋 · 中途岛</span><button>晨曦</button><button>晴昼</button><button>晚霞</button><button>返回</button></div>';
  document.body.append(panel);
  const options=panel.querySelectorAll('button');
  let phase=kids?1:0,clock=0,scene,camera,sky,sea;
  const birds=[];
  const choose=i=>{
    phase=i;
    options.forEach((b,k)=>{if(k<3)b.setAttribute('aria-pressed',String(k===phase))})
  };
  options.forEach((b,i)=>b.onclick=()=>i<3?choose(i):panel.close());
  function build(){
    scene=new T.Scene();camera=new T.PerspectiveCamera(54,1,.3,3600);
    sky=Pacific.skyMesh();sea=Pacific.water(kids);
    scene.add(sky,sea);Pacific.color(sky,sea,phase);
    sea.material.uniforms.fogD.value=.00092;
    const sand=new T.MeshBasicMaterial({color:0xc69c72});
    const leaf=new T.MeshBasicMaterial({color:0x104348,side:T.DoubleSide});
    const trunk=new T.MeshBasicMaterial({color:0x493831});
    const isle=new T.Group();scene.add(isle);
    const beach=new T.Mesh(new T.SphereGeometry(1,40,12),sand);
    beach.scale.set(56,3,21);beach.position.y=-.7;isle.add(beach);
    const bark=new T.CylinderGeometry(.17,.33,1,7);
    const frond=new T.BufferGeometry();
    frond.setAttribute('position',new T.Float32BufferAttribute([0,0,0,2,1.25,-.6,2,1.6,.1,2,1.25,.66,4,.78,-.56,4,.96,0,4,.78,.6,6,-.88,0],3));
    frond.setIndex([0,1,2,0,2,3,1,4,2,4,5,2,2,5,6,2,6,3,4,7,5,5,7,6]);
    const stems=new T.InstancedMesh(bark,trunk,19),fronds=new T.InstancedMesh(frond,leaf,19*8);
    isle.add(stems,fronds);
    for(let j=0;j<19;j++){
      const h=4+Math.sin(j*27)*2.5+(j%4)*1.55,x=j*4.5-40,z=6*Math.sin(j*7);
      const stem=new T.Mesh(bark,trunk);stem.scale.y=h;
      stem.position.set(x,h*.5+1,z);stem.rotation.z=Math.sin(j*4)*.29;stem.updateMatrix();stems.setMatrixAt(j,stem.matrix);
      for(let k=0;k<8;k++){
        const f=new T.Mesh(frond,leaf);
        f.position.set(x-h*.49*Math.sin(stem.rotation.z),1+h*.5*(1+Math.cos(stem.rotation.z)),z);
        f.rotation.order='YXZ';f.rotation.y=k*.785+j;f.rotation.z=.36*Math.sin(5*k+j);f.scale.setScalar(.58+h*.032);f.updateMatrix();fronds.setMatrixAt(j*8+k,f.matrix);
      }
    }
    const feather=new T.MeshBasicMaterial({color:0x273045,side:T.DoubleSide});
    const wing=new T.BufferGeometry();
    wing.setAttribute('position',new T.Float32BufferAttribute([0,0,.12,.64,.28,-.08,1.44,.08,.38,.54,.23,.22,0,0,.39],3));
    wing.setIndex([0,1,3,0,3,4,1,2,3]);
    for(let i=0;i<8;i++){
      const bird=new T.Group();
      for(const s of [1,-1]){const w=new T.Mesh(wing,feather);w.scale.x=s;bird.add(w)}
      scene.add(bird);birds.push(bird)
    }
    scene.userData.isle=isle;
    if(kids){
      scene.add(new T.HemisphereLight(0xfffaea,0x5585b0,1.16));
      scene.userData.swim=Friends.pod(scene)
    }
    if(!kids){
      const fleet=new T.Group(),sun=new T.DirectionalLight(0xffdeaf,1.48);
      sun.position.set(-14,17,-10);
      fleet.add(sun,new T.HemisphereLight(0xc6dbff,0x586875,1.12));
      for(const [type,size,x,z] of [['CV',34,22,-49],['DD',17,47,-96],['CL',20,64,-113]]){
        const hull=IslandArt.object(type,size);
        hull.position.set(x,0,z);hull.rotation.y=-1.04;fleet.add(hull)
      }
      scene.userData.fleet=fleet;scene.add(fleet)
    }
  }
  button.onclick=()=>{
    if(!scene)build();
    choose(phase);document.body.classList.add('coasting');panel.showModal();options[phase].focus();
  };
  panel.onclose=()=>{document.body.classList.remove('coasting');button.focus()};
  return (dt,title=false)=>{
    if(!panel.open&&!title)return false;
    if(!scene)build();
    if(!Pacific.still)clock+=dt;
    const t=clock,aspect=innerWidth/innerHeight;
    camera.aspect=aspect;camera.fov=aspect<.8?68:54;camera.updateProjectionMatrix();
    camera.position.set(5*Math.sin(t*.055),5+.34*Math.sin(t*.51),6);
    camera.lookAt(aspect<.8?12:0,8,-100);
    scene.userData.isle.position.set(aspect<.8?-45:-104,0,-149);
    scene.userData.swim?.(t);
    const fleet=scene.userData.fleet;
    if(fleet){
      fleet.visible=title&&!panel.open;
      fleet.position.set((aspect-1.6)*14+Math.sin(t*.12)*2,.065*Math.sin(t*1.27),0);
      if(fleet.visible){camera.position.y+=4+Math.sin(.18*t)*1.3;camera.lookAt(0,10,-100)}
    }
    birds.forEach((bird,i)=>{
      const a=.125*t+i*.13;
      bird.position.set(Math.sin(a)*36-9,13+i%3*2.4+Math.sin(a*3),-48-Math.cos(a)*15-i*3);
      bird.rotation.y=-Math.PI*.5-a;
      const flap=.38*Math.sin(t*4.1+i)*Math.max(.08,Math.cos(t*.84+i));
      bird.children[0].rotation.z=flap;bird.children[1].rotation.z=-flap;
    });
    Pacific.color(sky,sea,phase,Pacific.still?1:1-Math.exp(-dt*3.5));
    Pacific.place(sky,sea,camera,t);if(Island.draw(performance.now(),!panel.open))renderer.render(scene,camera);return true;
  };
}
