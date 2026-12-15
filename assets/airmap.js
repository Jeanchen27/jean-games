// Render the same gallery meshes into the top-down illustrated map. Keep Canvas fallback.
(() => {
  let renderer,failed=false;
  const frames=new Map();
  window.airMap=(ctx,type,x,y,a,size,turn,tint)=>{
    if(failed)return false;
    try{
      const step=type==='rescue'?Math.floor(turn*12)%19:0;
      const key=type+':'+step+':'+!!tint;
      if(!frames.has(key)){
        if(!renderer){
          renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});
          renderer.setSize(256,256,false);
        }
        const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-6,6,6,-6,.1,120);
        cam.position.set(0,30,5);cam.lookAt(0,0,0);
        const model=IslandArt.object(type),sun=new THREE.DirectionalLight(0xffedce,1.65);
        model.rotation.y=-Math.PI/2;
        if(tint)model.material.color.set(0x9cffb0);
        if(type==='rescue')model.getObjectByName('rotor').rotation.y=step*Math.PI/38;
        sun.position.set(5,9,-6);scene.add(new THREE.HemisphereLight(0xe7f3ff,0xa98b68,1.5),sun,model);
        renderer.render(scene,cam);
        const stamp=document.createElement('canvas');stamp.width=stamp.height=256;
        stamp.getContext('2d').drawImage(renderer.domElement,0,0);
        frames.set(key,stamp);model.material.dispose();
        model.children.forEach(h=>h.children.forEach(m=>{m.material.dispose();m.geometry.dispose()}))
      }
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.shadowColor='#0007';ctx.shadowBlur=3;
      ctx.shadowOffsetX=6;ctx.shadowOffsetY=8;ctx.drawImage(frames.get(key),-size*.6,-size*.6,size*1.2,size*1.2);ctx.restore();return true
    }catch{failed=true;return false}
  };
})();
