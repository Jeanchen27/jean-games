function airLight(T,scene,base,baseNight,clouds){
  // Soft, layered cloud banks formed from seeded puffs on a transparent texture.
  let seed=43;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const surface=(w,h,paint)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));
    return new T.CanvasTexture(c)
  };
  for(let i=0;i<4;i++){
    const tex=surface(512,192,c=>{
      for(let j=0;j<105;j++){
        const dx=(random()-.5)*380,x=256+dx,r=15+random()*44,y=123-random()*(64-Math.abs(dx)*.28);
        const glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,j<58?'rgba(148,172,195,.45)':'rgba(255,254,245,.6)');
        glow.addColorStop(.56,j<58?'rgba(152,175,198,.24)':'rgba(255,251,242,.32)');
        glow.addColorStop(1,'rgba(225,242,255,0)');c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
      }
    });
    const mat=new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false,opacity:.82});
    for(let k=0;k<18;k++){
      const puff=new T.Sprite(mat),s=1500+2400*random();
      puff.scale.set(s,s*.345,1);puff.position.set((random()-.5)*38000,1950+random()*1900,random()*41000-26000);
      clouds.add(puff)
    }
  }
  const halo=surface(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64);
    for(const [i,a] of [[0,1],[.06,.96],[.24,.32],[1,0]])f.addColorStop(i,'rgba(255,231,169,'+a+')');
    c.fillStyle=f;c.fillRect(0,0,128,128)
  });
  const lamp=new T.SpriteMaterial({map:halo,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const wall=new T.MeshStandardMaterial({color:0x364554}),light=new T.MeshBasicMaterial({color:0xffce86}),beam=new T.MeshLambertMaterial({color:0x737d87});
  const blocks=[];
  for(let i=0;i<7;i++){
    const z=-560+i*118;
    blocks.push([-392,8,z,3,16,54,wall],[-390,15.1,z,1,1.7,49,light]);
    for(let j=-3;j<=3;j++)blocks.push([-390,8,z+j*8,1,16,.43,beam]);
    const glow=new T.Sprite(lamp);glow.scale.set(40,22,1);glow.position.set(-386,14,z);baseNight.add(glow)
  }
  for(const material of [wall,light,beam]){
    const parts=blocks.filter(b=>b[6]===material);
    const inst=new T.InstancedMesh(new T.BoxGeometry(),material,parts.length),tmp=new T.Object3D();
    parts.forEach(([x,y,z,w,h,d],i)=>{tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.updateMatrix();inst.setMatrixAt(i,tmp.matrix)});
    base.add(inst)
  }
  const moonMap=surface(512,512,c=>{
    const f=c.createRadialGradient(256,256,0,256,256,255);
    f.addColorStop(0,'#fff');f.addColorStop(.14,'#fff8d9');f.addColorStop(.145,'rgba(194,215,255,.48)');f.addColorStop(.42,'rgba(175,209,255,.13)');f.addColorStop(1,'rgba(144,194,255,0)');
    c.fillStyle=f;c.fillRect(0,0,512,512)
  });
  const moon=new T.Sprite(new T.SpriteMaterial({map:moonMap,transparent:true,fog:false,depthWrite:false}));
  moon.scale.set(10500,10500,1);scene.add(moon);
  return (cam,t,night)=>{
    moon.visible=night;moon.position.copy(cam.position);moon.position.x+=8600;moon.position.y+=6400;moon.position.z-=31000;
    clouds.position.x=520*Math.sin(t*.013);
    lamp.opacity=.88+.07*Math.sin(t*1.3)
  }
}
