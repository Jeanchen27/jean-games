// Geometry is expressed in maze units. Passages are two units wide.
const Palace=(()=>{
  const T=window.THREE;
  const blue=0x194577,gold=0xffb236,turquoise=0x20bdb3,ruby=0xcc3e56,cream=0xffe5ad;
  function mesh(parent,geometry,color,x,y,z){
    const material=new T.MeshPhongMaterial({color,shininess:40,emissive:color,emissiveIntensity:.16});
    const obj=new T.Mesh(geometry,material);
    obj.position.set(x,y,z);parent.add(obj);return obj
  }
  function round(parent,x,y,z,w,h,d,color){
    const obj=mesh(parent,new T.SphereGeometry(1,16,12),color,x,y,z);
    obj.scale.set(w,h,d);return obj
  }
  function block(parent,x,y,z,w,h,d,color){
    return mesh(parent,new T.BoxGeometry(w,h,d),color,x,y,z)
  }
  function character(parent,coat,hat){
    const body=new T.Group();parent.add(body);
    mesh(body,new T.CylinderGeometry(.13,.24,.41,14),coat,0,-.16,0);
    round(body,0,-.26,0,.223,.035,.223,gold);
    round(body,0,.12,0,.255,.255,.239,0x402141);
    round(body,0,.11,.064,.228,.213,.226,0xe99a59);
    round(body,0,.28,0,.28,.138,.28,hat);
    round(body,0,.365,0,.189,.101,.198,hat);
    round(body,0,.28,.279,.057,.075,.032,gold);
    const jewel=mesh(body,new T.OctahedronGeometry(.041),ruby,0,.285,.31);
    jewel.scale.y=1.3;
    const arms=[];
    for(const side of [-1,1]){
      round(body,.092*side,.13,.273,.023,.033,.015,0x241638);
      round(body,.087*side,.141,.286,.008,.008,.008,0xffffff);
      round(body,.21*side,.043,.112,.031,.047,.035,gold);
      const arm=new T.Group();body.add(arm);arm.position.set(side*.147,-.054,0);
      round(arm,.105*side,0,0,.169,.073,.074,coat);
      round(arm,.245*side,0,0,.073,.073,.073,0xffb06c);
      arm.rotation.z=-side*.85;arms.push(arm)
    }
    const smile=mesh(body,new T.TorusGeometry(.044,.009,6,14,Math.PI),0x8e3543,0,.063,.278);
    smile.rotation.z=Math.PI;
    return t=>{arms[1].rotation.z=.42+.5*Math.sin(3*t);body.rotation.z=.045*Math.sin(t*2)}
  }
  function station(type){
    const group=new T.Group(),root=new T.Group();group.add(root);
    let animate=()=>{};
    if(type==='ali'){
      const doors=[];
      for(const side of [-1,1]){
        const hinge=new T.Group();root.add(hinge);hinge.position.set(.55*side,-.25,0);
        block(hinge,-side*.27,0,0,.54,1.32,.1,blue);
        for(let i=0;i<3;i++)block(hinge,-side*(.03+i*.24),0,.063,.027,1.32,.04,gold);
        for(const y of [-.57,0,.57])block(hinge,-side*.27,y,.079,.54,.05,.026,gold);
        round(hinge,-side*.41,-.09,.11,.052,.052,.04,gold);doors.push(hinge)
      }
      const arch=mesh(root,new T.TorusGeometry(.55,.063,8,32,Math.PI),gold,0,.41,0);
      arch.scale.y=.82;
      const fan=mesh(root,new T.CircleGeometry(.55,32,0,Math.PI),turquoise,0,.41,0);fan.scale.y=.82;
      mesh(root,new T.OctahedronGeometry(.12),gold,0,.6,.03);
      animate=(t,p)=>doors.forEach((d,i)=>d.rotation.y=(i?1:-1)*p*1.45)
    }else if(type==='aladdin'){
      const lamp=new T.Group();root.add(lamp);lamp.position.y=-.39;
      round(lamp,0,0,0,.33,.126,.17,gold);
      round(lamp,0,.106,0,.22,.045,.14,cream);
      round(lamp,0,.158,0,.049,.058,.048,gold);
      mesh(lamp,new T.TorusGeometry(.134,.024,8,24),gold,.309,.064,0);
      const spout=mesh(lamp,new T.ConeGeometry(.095,.39,10),gold,-.355,.065,0);spout.rotation.z=1.12;
      const spirit=new T.Group();root.add(spirit);spirit.position.y=.17;
      const wave=character(spirit,turquoise,blue);
      animate=(t,p)=>{wave(t);spirit.position.y=.21+.055*Math.sin(t*2)+p*.5;lamp.rotation.z=Math.sin(t*2)*.08}
    }else if(type==='carpet'){
      const rug=mesh(root,new T.PlaneGeometry(1.38,.96,22,10),ruby,0,0,0);
      rug.material.side=T.DoubleSide;rug.rotation.x=-1.02;
      const pos=rug.geometry.attributes.position;
      const design=block(root,0,.04,.03,.51,.018,.51,gold);
      design.rotation.set(.54,.78,0);
      const gem=mesh(root,new T.OctahedronGeometry(.16),turquoise,0,.15,0);
      for(const sign of [-1,1])for(let k=0;k<6;k++)block(root,sign*.72,(k-2.5)*.08,-(k-2.5)*.14,.115,.032,.032,gold);
      animate=(t,p)=>{
        for(let j=0;j<pos.count;j++)pos.setZ(j,.072*Math.sin(pos.getX(j)*6+t*3));
        pos.needsUpdate=true;gem.rotation.y=t;root.rotation.z=.12*Math.sin(t*1.8);root.position.y=p*.73
      }
    }else if(type==='sinbad'){
      const wave=character(root,blue,cream);
      round(root,0,-.42,0,.65,.18,.29,0x93422b);
      round(root,0,-.36,0,.65,.043,.3,gold);
      animate=t=>{wave(t);root.rotation.z=Math.sin(t*2)*.105}
    }else{
      const wave=character(root,ruby,turquoise);
      for(const side of [-1,1]){
        const page=block(root,.151*side,-.183,.28,.32,.063,.32,cream);
        page.rotation.set(.45,0,side*.22);
        mesh(root,new T.OctahedronGeometry(.1),gold,side*.44,-.53,.17)
      }
      animate=wave
    }
    group.userData.animate=(t,camera,p)=>{
      group.rotation.y=Math.atan2(camera.position.x-group.position.x,camera.position.z-group.position.z);
      group.position.y=.94+(type==='ali'?0:.063*Math.sin(2*t));
      animate(t,p)
    };
    return group
  }
  function arches(world,cells,n){
    const openings=[];
    cells.forEach((cell,k)=>{
      const x=k%n*2+1,z=Math.floor(k/n)*2+1;
      if(!(cell&2))openings.push([x+1,z,Math.PI/2]);
      if(!(cell&4))openings.push([x,z+1,0])
    });
    const curve=new T.CatmullRomCurve3([[-.94,1.34],[-.79,1.67],[-.48,1.91],[0,2.17],[.48,1.91],[.79,1.67],[.94,1.34]].map(([x,y])=>new T.Vector3(x,y,0)));
    function instances(geometry,color,offset,dy){
      const item=new T.InstancedMesh(geometry,new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.13}),openings.length);
      const node=new T.Object3D();
      openings.forEach(([x,z,a],i)=>{
        node.rotation.y=a;node.position.set(x,dy,z);node.translateZ(offset);node.updateMatrix();item.setMatrixAt(i,node.matrix)
      });
      world.add(item);return item
    }
    instances(new T.TubeGeometry(curve,30,.106,8),blue,0,.052);
    for(const side of [-1,1])instances(new T.TubeGeometry(curve,30,.026,6),gold,.09*side,.01);
    instances(new T.OctahedronGeometry(.094),turquoise,0,2.015)
  }
  function release(group){
    const resources=new Set();
    group.traverse(o=>{
      if(o.geometry)resources.add(o.geometry);
      if(o.isInstancedMesh)resources.add(o);
      for(const m of [o.material].flat())if(m){resources.add(m);if(m.map)resources.add(m.map)}
    });
    resources.forEach(r=>r.dispose())
  }
  return {station,arches,release}
})();
