const Friends=(()=>{
  function portrait(){
    const canvas=document.createElement('canvas');canvas.className='friends';canvas.width=880;canvas.height=280;
    canvas.setAttribute('aria-label','小小航海员和海鸥阿白');canvas.setAttribute('role','img');
    const c=canvas.getContext('2d'),ink='#163650';
    const oval=(x,y,a,b,f,r=0)=>{c.fillStyle=f;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill()};
    const path=(d,f,w)=>{const p=new Path2D(d);if(w){c.strokeStyle=f;c.lineWidth=w;c.stroke(p)}else{c.fillStyle=f;c.fill(p)}};
    function draw(t){
      c.setTransform(2,0,0,2,0,0);
      const sky=c.createLinearGradient(0,0,0,140);sky.addColorStop(0,'#4abbea');sky.addColorStop(1,'#f9edb7');c.fillStyle=sky;c.fillRect(0,0,440,140);
      oval(354,51,34,34,'#fff4ad');
      for(let i=0;i<3;i++){
        const x=36+i*177+9*Math.sin(t*.5+i);
        oval(x,39,49,10,'#effcff');oval(x+7,31,28,14,'#effcff')
      }
      c.fillStyle='#198fb8';c.fillRect(0,86,440,60);
      for(let i=0;i<20;i++)oval((i*123+t*13)%460-10,90+i*7%46,6+i%13,1,'#80d7e5');
      c.save();c.translate(157,68+Math.sin(t*2)*3);
      oval(0,52,42,33,'#174d82');
      path('M-28 35L0 64L28 35','#fcfbde',8);
      oval(0,0,48,43,'#503329');oval(0,5,42,38,'#ffbd80');
      path('M-44 5Q-46 -37 0 -37Q44 -34 44 0L18 -21Q1 -7 -27 -3L-21 -14Z','#503329');
      oval(0,-32,52,20,'#fffbea');oval(0,-22,48,8,ink);oval(0,-29,8,8,'#ffc052');
      for(const s of [-1,1]){
        oval(s*27,18,8,4,'#f78d72');oval(s*17,7,4,t%3.6>3.43?1:6,ink);
        if(t%3.6<3.43)oval(s*17+1,5,1.7,2,'white')
      }
      path('M-9 20Q0 32 9 20','#9a3942',3);
      c.translate(-31,50);c.rotate(-.64+.19*Math.cos(t*6));oval(0,-16,12,25,'#174d82');oval(0,-41,12,15,'#ffbd80');c.restore();
      c.save();c.translate(271,85+5*Math.sin(t*2+1));
      oval(6,14,40,31,'#fdf8eb');oval(-7,-3,27,28,'#fffdf7');
      path('M-27 -3L-49 5L-28 10Z','#ffad39');oval(-17,-6,3.3,4,ink);
      oval(27,15,22,11,'#a4c4db',-.28+.14*Math.sin(t*4));oval(-5,-25,28,7,ink);oval(-5,-31,20,10,'#f75f40');
      c.restore();
      for(let i=0;i<34;i++)oval(i*14,135+3*Math.sin(t*2+i*.6),22,17,'#48d3ce');
      path('M0 128Q122 145 225 131T440 132V140H0Z','#fffaef')
    }
    return {canvas,draw}
  }
  // Body and tail share a local pivot, with the fins following the spine.
  function pod(scene){
    const T=THREE,bodyGeo=new T.SphereGeometry(1,20,14),pod=new T.Group();
    scene.add(pod);
    const animals=[];
    for(let i=0;i<3;i++){
      const root=new T.Group(),tail=new T.Group(),hide=new T.MeshPhongMaterial({color:i?0x426e91:0x235576}),cream=new T.MeshLambertMaterial({color:0xcaf3f4});
      function piece(parent,x,y,z,w,h,l,m=hide){
        const mesh=new T.Mesh(bodyGeo,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,l);parent.add(mesh);return mesh
      }
      piece(root,0,0,0,2.45,.91,.88);piece(root,.27,-.38,0,2.03,.62,.82,cream);
      piece(root,-.35,.77,0,.34,.75,.1).rotation.z=.46;
      if(i)piece(root,2.14,-.14,0,.89,.19,.25);
      tail.position.x=-1.35;root.add(tail);piece(tail,-.65,0,0,1.6,.5,.52);
      for(const s of [-1,1]){
        piece(tail,-2.06,0,s*.54,.45,.11,.74).rotation.y=s*.56;
        piece(root,.42,-.39,s*.86,.41,.15,.82).rotation.y=s*.69;
        piece(root,1.44,.14,s*.68,.115,.115,.115,new T.MeshBasicMaterial({color:0x0c2537}))
      }
      root.scale.setScalar(i?.62:1.32);pod.add(root);animals.push({root,tail})
    }
    return t=>animals.forEach(({root,tail},i)=>{
      const phase=t*1.5+i*1.26,arc=i?Math.sin(phase):0;
      root.position.set(10*Math.sin(t*.23+i*.22)+(i?4:-6),i?arc*1.52-.07:-.24+.29*Math.sin(t),-18-i*4);
      root.rotation.z=i?.58*Math.cos(phase):.05*Math.cos(t);
      root.rotation.y=Math.cos(t*.23+i*.22)<0?Math.PI:0;
      tail.rotation.z=.34*Math.sin(phase*1.7);
    })
  }
  return {portrait,pod}
})();
