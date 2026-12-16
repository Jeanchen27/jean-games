// A miniature stage for story cards. A single renderer survives chapter changes.
const Valley=(()=>{
  let set,broken=false,ticket=0;
  function build(){
    const T=THREE,renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    renderer.setSize(1000,350,false);
    const canvas=renderer.domElement;canvas.className='valley';canvas.setAttribute('role','img');
    canvas.setAttribute('aria-label','山脊上远望峡谷的救援队员');
    const scene=new T.Scene(),cam=new T.PerspectiveCamera(34,1000/350,.1,200);
    scene.fog=new T.FogExp2(0xf3b37e,.024);
    const sun=new T.DirectionalLight(0xffd69e,2.35),ambient=new T.HemisphereLight(0xffe4b4,0x594259,1.24);
    sun.position.set(-5,4,-5);scene.add(sun,ambient);
    const basic=new T.BoxGeometry(),round=new T.SphereGeometry(1,14,12);
    const mats=new Map();
    function mesh(parent,geo,hex,x,y,z,w,h,d){
      if(!mats.has(hex))mats.set(hex,new T.MeshLambertMaterial({color:hex}));
      const m=new T.Mesh(geo,mats.get(hex));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
    }
    function pivot(parent,x,y,z){
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g
    }
    for(let row=0;row<5;row++){
      const geo=new T.PlaneGeometry(118,16,130,18);geo.rotateX(-Math.PI/2);
      const pos=geo.attributes.position;
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),z=pos.getZ(i),k=row*5;
        const rough=Math.sin(x*2.46+z*.38+k)*.33+Math.cos(x*.75+z*.27)*.63+Math.cos(x*9+z*7)*.15;
        const cliff=2.8*Math.sin(x*.25+k+Math.sin(z*.22))+.7*rough+Math.abs(x)*.17;
        pos.setY(i,-6.3+row*2.03+cliff*(.64+.16*row)-Math.abs(z*.91))
      }
      geo.computeVertexNormals();
      const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:[0x58423c,0x765040,0x895644,0x8f6460,0x786472][row],flatShading:true,side:T.DoubleSide}));
      m.position.z=-6-row*10;scene.add(m)
    }
    const rock=new T.DodecahedronGeometry(1);
    for(let i=0;i<62;i++){
      const x=i*.24-7;
      const m=mesh(scene,rock,i%3?0x6c5142:0x473a36,x,-.82+.043*x,1+Math.sin(i)*.48,.65,.94,.94);m.rotation.y=i*.71
    }
    const settlement=pivot(scene,5,-2.24,-10);
    for(let i=0;i<11;i++){
      const x=i*.72-3,y=.42*Math.sin(i*.62),z=Math.cos(i*8);
      mesh(settlement,rock,0x745748,x,y-1.3,z,1.8,1.22,2.4);
      mesh(settlement,basic,0xc49c79,x,y,z,.66,.54,.54);
      mesh(settlement,basic,0x684539,x,y+.32,z,.74,.11,.64);
      mesh(settlement,basic,0xfcd28b,x+.09,y,z+.28,.13,.15,.02)
    }
    const tree=new T.ConeGeometry(.37,1.54,7);
    for(let i=0;i<24;i++){
      const x=-6+i*.52;
      if(Math.abs(x)<3)continue;
      mesh(scene,tree,0x303d37,x,.45+Math.sin(i*4)*.2,.05,.8,1+.32*Math.cos(i),.8)
    }
    const actor=pivot(scene,-1.7,.92,1.24),chest=pivot(actor,0,0,0);
    const fabric=0x596050,trim=0x292d28;
    mesh(chest,round,fabric,0,.34,0,.25,.41,.177);
    mesh(chest,basic,0x8a714a,0,.38,.2,.395,.52,.23);
    mesh(chest,basic,trim,0,.48,.329,.36,.068,.034);
    mesh(chest,basic,0xd79a53,0,.28,.328,.19,.054,.035);
    const head=pivot(chest,0,.77,0);
    mesh(head,round,0xb37954,0,0,0,.148,.205,.15);
    mesh(head,round,trim,0,.069,.008,.17,.16,.173);
    mesh(head,round,0xb06839,0,.1,-.042,.19,.095,.205);
    const legs=[],arms=[];
    for(const s of [-1,1]){
      const thigh=pivot(actor,.113*s,0,0),shin=pivot(thigh,0,-.39,0);
      mesh(thigh,round,fabric,0,-.165,0,.117,.253,.124);
      mesh(shin,round,0x4e5346,0,-.18,0,.093,.246,.099);
      mesh(shin,round,trim,0,-.405,-.057,.097,.095,.174);
      const arm=pivot(chest,s*.235,.577,0),forearm=pivot(arm,0,-.31,0);
      mesh(arm,round,fabric,0,-.134,0,.092,.208,.098);
      mesh(forearm,round,fabric,0,-.135,0,.074,.208,.085);
      mesh(forearm,round,trim,0,-.33,0,.07,.103,.077);
      legs.push({thigh,shin});arms.push({arm,forearm})
    }
    const light=new T.Mesh(new T.SphereGeometry(1.35,34,20),new T.MeshBasicMaterial({color:0xfff6d5,fog:false}));light.position.set(19,11,-58);scene.add(light);
    function render(t,night,walking){
      const u=Math.min(1,t/5),w=walking?Math.sin(Math.PI*u)**2:0,step=t*4.35;
      scene.fog.color.setHex(night?0x455174:0xf6b489);
      sun.color.setHex(night?0x97cafe:0xffcb84);ambient.intensity=night?.83:1.63;
      actor.position.x=-1.84+(walking?1.65*(u-Math.sin(u*6.283)/6.283):0);
      actor.position.y=.918+actor.position.x*.043+Math.abs(Math.sin(step))*.058*w;
      actor.rotation.y=-.43-w*.96;chest.rotation.x=-.12-w*.15+.024*Math.sin(t*2);
      head.rotation.y=.37*Math.sin(t*.76);
      for(let i=0;i<2;i++){
        const a=step+Math.PI*i;
        legs[i].thigh.rotation.x=.14+.49*w*Math.sin(a);
        legs[i].shin.rotation.x=-.22-.58*w*Math.max(0,Math.cos(a));
        arms[i].arm.rotation.x=-.42*w*Math.sin(a);arms[i].arm.rotation.z=(i?1:-1)*.14;
        arms[i].forearm.rotation.x=.29+.19*w;
      }
      cam.position.set(.46*Math.sin(t*.29),1.56,6.33+.32*Math.cos(t*.27));cam.lookAt(0,1.08,-2);
      renderer.render(scene,cam)
    }
    return {canvas,render}
  }
  function card(host,night,walking){
    if(broken)return;
    try{
      set??=build();const {canvas,render}=set;host.prepend(canvas);
      canvas.style.background=night?'linear-gradient(#101e41,#805986 60%,#d59076)':'linear-gradient(#5e89b3,#fca977 65%,#ffc67b)';
      const id=++ticket,start=performance.now();
      let last=-100;
      function tick(now){
        if(id!==ticket||!canvas.isConnected||canvas.closest('.hide'))return;
        if(now-last>34){render(Island.still?0:(now-start)*.001,night,walking);last=now}
        if(!Island.still)requestAnimationFrame(tick)
      }
      tick(start)
    }catch{broken=true}
  }
  return {card}
})();
