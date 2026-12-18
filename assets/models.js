// Visual models in local art coordinates. The games supply their own display scales.
const IslandArt=(()=>{
  const T=THREE,tau=Math.PI*2,cache=new Map(),black=0x1d2831,glass=0x275574,ivory=0xf1eee0;
  const mix=(a,b,t)=>[16,8,0].reduce((v,n)=>v+(Math.round((a>>n&255)*(1-t)+(b>>n&255)*t)<<n),0);
  class Form{
    p=[];c=[];ix=[];finishes=[];
    point(p,c){
      const r=c>>16&255,b=c&255;
      this.finishes.push(b-r>57?1:0,r-b>42?1:0,this.prop?-1:c===black?.83:0);
      this.p.push(...p);this.c.push((c>>16&255)/255,(c>>8&255)/255,(c&255)/255);return this.p.length/3-1}
    face(points,c){
      const i=this.point(points[0],c);
      for(let j=1;j<points.length;j++){this.point(points[j],c);if(j>1)this.ix.push(i,i+j-1,i+j)}
    }
    strip(rows,c,wrap=false){
      const n=rows[0].length;
      rows.forEach((row,j)=>row.forEach((p,i)=>{
        const a=this.point(p,typeof c==='function'?c(i,j):c);
        if(j&&(i||wrap)){const b=i?a-1:a+n-1;this.ix.push(b-n,a-n,a,b-n,a,b)}
      }))
    }
    // Elliptical cross sections along the local longitudinal axis.
    body(rows,c,x=0,n=18){
      this.strip(rows.map(([z,r,h,y=0])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(tau*i/n),y+h*Math.sin(tau*i/n),z])),c,true)
    }
    brace(a,b,r,c){
      const d=new T.Vector3(...b).sub(new T.Vector3(...a)).normalize();
      const u=d.clone().cross(Math.abs(d.y)>.95?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize().multiplyScalar(r);
      const v=d.clone().cross(u);
      this.strip([a,b].map(p=>[u,v,u.clone().negate(),v.clone().negate()].map(q=>q.clone().add(new T.Vector3(...p)).toArray())),c,true)
    }
    box(x,y,z,w,h,l,c){
      const a=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>[x+i*w/2,y,z+j*l/2]),b=a.map(([u,v,w])=>[u,v+h,w]);
      for(let i=0;i<4;i++){let j=(i+1)%4;this.face([a[i],a[j],b[j],b[i]],c)}
      this.face(b,mix(c,ivory,.08));this.face(a,c)
    }
    disc(x,y,z,r,c,n=20){this.face(Array.from({length:n},(_,i)=>[x+r*Math.cos(tau*i/n),y,z+r*Math.sin(tau*i/n)]),c)}
    fin(x,y,z,h,w,c,s=0){
      const poly=[[-.58,0],[.05,.96],[.38,1],[.52,.82],[.57,0]];
      let rows=[-.04,.04].map(q=>poly.map(([a,b])=>[x+q*w+b*s,y+b*h,z+a*w]));
      this.strip(rows,c,true);rows.forEach(r=>this.face(r,c))
    }
    wing(shape,c,belly){
      for(const sign of [-1,1])for(const side of [-1,1]){
        const rows=shape.map(([x,y,a,b,h])=>Array.from({length:13},(_,i)=>{
          const u=(1-Math.cos(Math.PI*i/12))/2;
          return [x*sign,y+side*h*Math.sin(Math.PI*Math.pow(u,.69)),a+u*(b-a)]
        }));
        this.strip(rows,(i,j)=>mix(side===1?c:belly,black,(i===0?.16:i===10?.12:0)+(j%2)*.028))
      }
    }
    mesh(size){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
      g.setAttribute('finish',new T.Float32BufferAttribute(this.finishes,3));g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingBox();
      const box=g.boundingBox.getSize(new T.Vector3()),k=size/Math.max(box.x,box.z);
      g.scale(k,k,k);g.computeBoundingSphere();return g
    }
  }
  const paint={A6M:0xbabdb0,D3A:0x65715e,B5N:0x465547,E13:0x637268,F4F:0x536f87,SBD:0x587792,TBD:0x667f96,F2A:0x728897,SB2U:0x58738e,TBF:0x526e88,B17:0x626550,PBY:0x8496a8};
  function cockpit(g,y,z,w,l){
    const rows=[[-1,.08],[-.6,.83],[-.25,1],[.36,.96],[.88,.4],[1,.02]];
    const arc=(a,b)=>Array.from({length:11},(_,i)=>[Math.cos(i*Math.PI/10)*w*b,y+Math.sin(i*Math.PI/10)*w*b,z+a*l]);
    g.strip(rows.map(r=>arc(...r)),(i,j)=>i===0||i===10?black:mix(glass,0xa0e2ef,Math.sin(i*.314)*.76));
    for(const [a,b] of rows.slice(1,4))g.strip([arc(a,b*1.04),arc(a+.045,b*1.04)],0x475661)
  }
  function nacelle(g,x,y,z,w,c){
    g.body([[-1,0],[-.99,.91],[-.85,1],[.48,.97],[1.45,.19],[1.52,0]].map(([a,b])=>[z+a*w*1.6,w*b,w*b,y]),(i,j)=>j<2?black:c,x);
    g.body([[z-w*2,0,0,y],[z-w*1.62,w*.28,w*.28,y],[z-w*1.51,w*.28,w*.28,y]],0x889196,x,10)
  }
  function classic(type,jp){
    const g=new Form(),c=paint[type]||0x677d93,lower=mix(c,ivory,.56);
    const big=type==='B17'||type==='PBY',high=type==='PBY',round=jp||type==='SBD';
    const span=({A6M:6.3,F4F:5.75,TBF:5.9,SBD:6.1,B5N:6.9,PBY:8.5,B17:7.1})[type]||6.35;
    const w=({PBY:.51,B17:.6,F4F:.91,D3A:.72,B5N:.69,TBF:.94,F2A:.97,A6M:.74})[type]||.79;
    g.body([[-4.7,.01],[-4.53,.82],[-4.2,1],[-3.4,1],[-2.8,.95],[-1,.88],[.3,.74],[2,.5],[4.6,.16],[4.9,0]].map(([z,r])=>[z,w*r,w*r*1.1,.16+z*.025]),(i,j)=>j<3&&!big?black:i>9?lower:c);
    cockpit(g,w*.88,big?-2.8:-1.13,w*.69,big?.93:type==='F4F'||type==='A6M'?1.13:1.97);
    const y=high?1.38:big?.04:type==='F4F'?.04:-.18;
    const taper=({F4F:.36,A6M:.52,TBD:.22,D3A:.65,SBD:.7,SB2U:.3,B5N:.43,PBY:0})[type]??.34;
    if(high)g.box(0,.3,-1,.34,1.1,1.6,c);
    g.wing([[.04,y,-2.61,1.01,.25],[span*.42,y,-2.43,.69,.18],[span*.82,y+.23,-2.53+taper,.62-taper,.11],[span*.95,y+.31,-1.96,.08,.086],[span,y+.36,round?-1.43:-1.83,round?-.4:-.1,.01]],c,lower);
    g.wing([[0,.31,2.74,4.71,.13],[2,.4,3.46,4.57,.06],[2.19,.41,3.9,4.32,.01]],c,lower);
    g.fin(0,.24,3.86,big?2.16:1.65,1.85,c);
    for(const s of [-1,1]){
      const x=s*span*.74;
      for(const z of [1.26,1.6,1.94]){
        const r=w*(.74-(z-.3)*.24/1.7);
        g.face([[s*r,.19,z],[s*r,.21,z+.1],[s*r*.95,.46,z+.1],[s*r*.95,.46,z]],mix(c,black,.39));
      }
      g.disc(x,y+.355,-1,.72,jp?0xb82e26:0x162d4c);
      if(!jp)for(let i=0;i<10;i++){
        const v=k=>[x+Math.sin(k*.6283)*(k%2?.265:.64),y+.364,-1-Math.cos(k*.6283)*(k%2?.265:.64)];
        g.face([[x,y+.365,-1],v(i),v(i+1)],ivory)
      }
      if(big)nacelle(g,s*2.25,y,-2.53,.46,c);
      if(type==='B17')nacelle(g,s*4.54,y+.1,-2.32,.42,c);
      if(type==='E13'){
        g.box(s*1.63,-1.24,-.9,.11,1.2,.18,c);
        g.body([[-3.4,0,0,-1],[-2,.33,.37,-1.3],[.65,.23,.27,-1.22],[1.8,0,0,-1.12]],c,s*1.63)
      }
    }
    if(!big){
      // Recessed radial engine, cooling flaps and cowling lip.
      for(let j=0;j<16;j++){
        const a=tau*j/16,at=(r,z,da=0)=>[w*r*Math.cos(a+da),.055+w*r*1.1*Math.sin(a+da),z];
        g.face([at(.8,-4.53),at(.8,-4.53,.395),at(.78,-4.69,.395),at(.78,-4.69)],mix(c,black,.27));
        g.face([at(.79,-4.69),at(.79,-4.69,.395),at(.71,-4.69,.395),at(.71,-4.69)],mix(c,ivory,.21));
        g.face([at(.35,-4.68),at(.67,-4.68),at(.67,-4.68,.24),at(.35,-4.68,.24)],0x45494a);
        g.face([at(1.007,-3.67),at(1.007,-3.67,.35),at(1.065,-3.34,.35),at(1.065,-3.34)],mix(c,black,.28));
      }
      for(const side of [-1,1]){
        // Wrap the fuselage roundel over its tapered cross section.
        const patch=(a,r)=>{
          const z=1.37+Math.cos(a)*r,dy=Math.sin(a)*r;
          const rx=w*(.74-(z-.3)*.24/1.7);
          return [side*(.018+Math.sqrt(Math.max(0,rx*rx-dy*dy/1.21))),.16+z*.025+dy,z]
        };
        for(let i=0;i<30;i++){
          const a=tau*i/30;
          g.face([patch(a,0),patch(a,.39),patch(a+tau/30,.39)],jp?0xbd322b:0x162d4c)
        }
        if(!jp)for(let i=0;i<10;i++){
          const star=j=>{const v=patch(tau*j/10+Math.PI/2,j%2?.14:.34);v[0]+=side*.028;return v};
          const center=patch(0,0);center[0]+=side*.028;
          g.face([center,star(i),star(i+1)],ivory)
        }

      }
      g.brace([0,.83,.23],[0,1.68,.26],.044,black);
      g.brace([0,1.67,.26],[0,1.86,4.05],.012,black);
      g.body([[-5.22,0,0],[-4.86,.32,.32],[-4.49,.34,.34]],jp?0x979991:0x606976);
      g.prop=true;
      for(let i=0;i<3;i++){
        const p=(x,y)=>[x*Math.cos(i*tau/3)-y*Math.sin(i*tau/3),x*Math.sin(i*tau/3)+y*Math.cos(i*tau/3),-4.77];
        g.face([p(0,.15),p(.14,.9),p(.04,1.61),p(-.09,1.55),p(-.1,.5)],black);
        g.face([p(.04,1.61),p(-.09,1.55),p(-.1,1.7),p(.025,1.72)],0xfac454)
      }
    }
    return g
  }
  // Art proportions in hundredths of hull length. Negative Z points forward.
  const carriers={
    企业:{beam:5.85,deck:6.68,bridge:-7,levels:4,stack:6.3,steel:0x445d73},
    约克城:{beam:5.85,deck:6.68,bridge:-7.6,levels:4,stack:6.1,steel:0x50657a},
    大黄蜂:{beam:5.85,deck:6.68,bridge:-6.7,levels:4,stack:6.45,steel:0x61707c},
    赤城:{beam:6.04,deck:5.91,bridge:-2,levels:3,ports:[-7],steel:0x51585f},
    加贺:{beam:6.48,deck:6.28,bridge:-15,levels:3,ports:[-3],steel:0x63696c},
    苍龙:{beam:5.04,deck:5.84,bridge:-16,levels:3,ports:[-6,1],steel:0x616b72},
    飞龙:{beam:5.24,deck:6.04,bridge:-1,levels:3,ports:[-10,-3],steel:0x59636b}
  };
  function tower(g,name,v,x,y,c,sup){
    const z=v.bridge,top=y+v.levels*1.18;
    const length=v.ports?6.6:name==='大黄蜂'?11:9.5;
    for(let i=0;i<v.levels;i++){
      const level=y+i*1.18,l=length-i*1.12,w=2.31-i*.16;
      g.box(x,level,z,w,1.05,l,sup);
      g.box(x,level+1.05,z,w+.35,.13,l+.31,c);
      for(const sign of [-1,1]){
        for(let j=0;j<5;j++)g.box(x+sign*w*.5,level+.49,z+l*(j-2)*.18,.07,.35,l*.12,black);
        g.box(x+sign*.45,level+.49,z-l*.5,.71,.35,.09,black)
      }
    }
    const mast=z+1.1,H=v.ports?4.6:6.3;
    g.box(x,top,mast,.2,H,.2,c);
    for(const sign of [-1,1]){
      g.box(x+sign*1.11,top-1.2,z-1.5,1.26,.19,2.6,c);
      g.brace([x+sign*.94,top-1,z-.94],[x,top+H*.77,mast],.105,sup);
      g.brace([x+sign*2,top+H*.58,mast],[x,top+H,mast],.037,black);
      g.brace([x,top+H,mast],[x,top-.8,z+sign*length*.44],.03,black)
    }
    g.box(x,top+H*.58,mast,4,.14,.19,sup);
    g.box(x,top+.76,mast,1.35,.2,1.88,black);
    if(v.ports){
      // Downturned starboard uptakes, independent of island side.
      for(const at of v.ports){
        const width=v.ports.length===1?3.86:2.05;
        const lip=v.deck+1.87;
        const ring=(cx,cy,t,r)=>Array.from({length:16},(_,i)=>{
          const a=i*tau/16,k=Math.cos(a)*r;
          return [cx+k*Math.sin(t),cy+k*Math.cos(t),at+width*r*Math.sin(a)]
        });
        g.strip([ring(v.beam-.5,y-2.05,0,1),ring(lip-1,y-2.05,.36,1),ring(lip-.2,y-2.58,.93,.98),ring(lip,y-3.2,1.29,.94)],c,true);
        g.strip([ring(lip,y-3.2,1.29,.97),ring(lip+.1,y-3.61,1.29,.96)],black,true);
        g.face(ring(lip+.1,y-3.61,1.29,.96),0x0c1921)
      }
    }else{
      // Rounded stack casing and lattice aerial.
      const stackZ=z+8,cap=y+v.stack;
      const oval=(h,r)=>Array.from({length:24},(_,i)=>[x+r*1.34*Math.cos(i*tau/24),h,stackZ+r*3.13*Math.sin(i*tau/24)]);
      g.strip([oval(y,1),oval(cap-.52,.95)],c,true);
      g.strip([oval(cap-.52,1),oval(cap,1)],black,true);g.face(oval(cap,1),0x141e25);
      for(let j=-2;j<=2;j++)g.box(x,cap,stackZ+j,2.04,.09,.12,sup);
      const az=mast,ay=top+H;
      if(name==='约克城'){
        g.box(x,ay-.42,az,2.23,.38,1.75,c);
        g.box(x,ay,az+.64,.11,2.86,.12,sup)
      }
      const width=name==='大黄蜂'?1.46:1.87;
      for(let k=-4;k<=4;k++)g.box(x+k*width/4,ay,az,.063,1.72,.07,black);
      for(let k=0;k<=4;k++)g.box(x,ay+k*.42,az,width*2,.07,.07,black);
      g.box(x,y,stackZ+4.6,1.84,2.9,2.44,sup)
    }
  }
  function vessel(type,jp,side,name){
    const v=type==='CV'?(carriers[name]||carriers[jp?(side<0?'赤城':'加贺'):'企业']):null;
    const g=new Form(),carrier=type==='CV',sub=type==='SS',w=v?.beam||({SS:4.2,BB:6.65,CA:5.4,CL:5.1,DD:4.9})[type]||5;
    const c=v?.steel||(jp?0x61686b:0x455e76),sup=mix(c,ivory,.21),h=carrier?6.3:sub?1.6:4.2;
    if(sub){
      g.body([[-50,0],[-44,.74],[-35,.95],[-23,1],[24,1],[42,.56],[50,0]].map(([z,r])=>[z,w*r,w*r,-1.6]),c);
      g.box(0,h,-3,3.7,4,12,sup);g.box(0,h+4,-3,2.9,.5,11,c);g.box(0,h+4,-5,.48,4,.46,black);return g
    }
    const hull=[[-50,.01],[-46,.37],[-38,.7],[-25,.94],[-15,1],[23,1],[36,.94],[46,.74],[49,.54],[50,.02]];
    for(const s of [-1,1]){
      const rows=hull.map(([z,r])=>[[s*w*r*.56,-3,z*.93],[s*w*r*.84,.03,z*.975],[s*w*r*.88,.46,z*.98],[s*w*r,h*.79,z],[s*w*r,h,z]]);
      g.strip(rows,(i,j)=>i===0?0x814039:i===1?black:mix(c,black,j%2*.045));
      for(let i=1;i<17;i++)g.box(s*w*.994,h*.68,-15+i*2.35,.1,.32,.6,black);
    }
    const outline=hull.map(([z,r])=>[w*r,h,z]);g.face([...outline,...outline.slice().reverse().map(([x,y,z])=>[-x,y,z])],c);
    if(!sub)for(const sign of [-1,1]){
      const w1=carrier?w*1.08:w*.92;
      g.box(sign*w1,h+.17,-.5,.095,.12,51,mix(c,ivory,.34));
      for(let i=0;i<20;i++)g.box(sign*w1,h-.34,i*2.6-25,.09,.74,.09,sup);
    }
    if(carrier){
      const deck=jp?0xba9766:0x465970,b=v.deck;
      for(const s of [-1,1]){
        g.box(s*b*.86,h,-1,.43,1,90,sup);
        for(let j=0;j<12;j++)g.box(s*b*.93,h-.68,-41+j*7.4,.72,1.53,.53,sup);
      }
      for(let i=0;i<96;i++){
        const half=b*Math.min(1,(jp?.64:.78)+Math.min(i,95-i)*(name==="加贺"?.038:.055));
        g.box(0,h+.68,i-47.5,half*2,.42,1,mix(deck,black,(i*7%11)*.013));
      }
      const y=h+1.11;
      for(const s of [-1,1])g.box(s*b*.88,y,0,.15,.04,90,ivory);
      for(let i=-8;i<=8;i++)g.box(0,y,i*5.2,.23,.05,2.94,ivory);
      for(const z of [-26,4,29])for(const s of [-1,1]){
        g.box(s*2.46,y,z,.1,.04,5.5,black);g.box(0,y,z+s*2.75,5,.04,.1,black)
      }
      if(jp)g.disc(0,y+.09,-36,3.95,0xb42d26);
      tower(g,name,v,(side||1)*b*.94,y,c,sup);
      for(const s of [-1,1]){
        for(let i=0;i<9;i++){
          g.box(s*b*.93,h-.39,i*8.1-32,.76,.39,6.7,c);
          g.box(s*b*.975,h+.01,i*8.1-32,.12,.13,6.64,ivory);
        }
        for(let i=0;i<5;i++)g.box(s*b*.52,y+.03,40+i*1.17,b*.64,.05,.49,ivory);
      }
      for(const sign of [-1,1]){
        for(let i=0;i<8;i++){
          const z=-19+i*6.1;
          g.box(sign*w,4.18,z,.24,1.51,5.33,0x192c38);
          g.box(sign*(w+.14),4.02,z,.54,.18,5.54,sup);
          g.brace([sign*(w+.19),4.18,z-2.6],[sign*(w+.19),5.69,z+2.6],.084,c)
        }
      }
      for(let i=0;i<7;i++)g.box(0,y+.074,31+i*1.26,11,.045,.066,black);
      // Keep aircraft last so the draw range can reflect ready aircraft.
      g.deckStarts=[];
      for(let i=0;i<3;i++)for(const side of [-1,1]){
        g.deckStarts.push(g.ix.length);
        const px=side*2.91,z=10+i*5.4+(side+1)*.56,py=y+.67;
        const paint=jp?0xb8bdab:0x7893a6;
        g.disc(px,y+.061,z,1.12,mix(deck,black,.39),10);
        g.body([[-1.8,.16],[-1.64,.34],[-.48,.32],[1.55,.09],[1.9,0]].map(([a,b])=>[z+a,b,b,py-a*.104]),paint,px,8);
        g.box(px,py+.24,z-.49,.4,.31,.81,glass);
        g.fin(px,py-.14,z+1.38,.67,.81,paint);
        g.box(px,py-.12,z+1.41,1.58,.07,.44,paint);
        for(const k of [-1,1]){
          g.face([[px,py,z-1],[px+k*2.24,py+.15,z-.84],[px+k*2.15,py+.15,z-.19],[px,py,z+.28]],paint);
          g.disc(px+k*1.68,py+.14,z-.53,.235,jp?0xbe3022:0x203655,10);
          g.box(px+k*.35,y+.09,z-.82,.13,.62,.21,black)
        }
      }

    }
    return g
  }
  function modern(type){
    const g=new Form(),charcoal=0x343a45,gray=0x88939e;
    if(type==='wing'){
      const shape=[[0,0,-10.6,9.8,1.7],[1.4,0,-9.66,9.05,1.59],[3.8,0,-8.05,7.4,1],[5,0,-7.24,6.68,.88],[9,0,-4.6,9.38,.67],[15.4,0,-.32,5.08,.45],[23.4,0,5.02,10.4,.22],[26,0,6.76,6.96,.02]];
      g.wing(shape,charcoal,0x282d35);
      cockpit(g,1.32,-5.38,1.89,2.62);
      for(const s of [-1,1]){
        g.body([[-3.85,0,0,.84],[-3,1.44,.55,.8],[-1,1.74,.84,.74],[2,1.66,.45,.68],[5.3,.1,.1,.51]],(i,j)=>j<2?black:charcoal,s*5.2);
        for(let i=0;i<6;i++){
          const [x,y,a,b,h]=shape[i], [X,Y,A,B,H]=shape[i+1];
          const v=(u,f)=>[s*(x+u*(X-x)),(h+u*(H-h))*Math.sin(Math.PI*Math.pow(f,.69))+.024,a+u*(A-a)+f*((b-a)+u*(B-A-b+a))];
          for(const f of [.06,.79,.9])g.face([v(0,f),v(1,f),v(1,f+.014),v(0,f+.014)],0x484f59)
        }
      }
    }else if(type==='rescue'){
      const c=0x50594a;
      g.body([[-5.7,0,0],[-5.2,1,.92],[-4.5,1.27,1.3],[-3,1.42,1.54],[1.9,1.35,1.44],[3.7,.68,.94,.37],[4,.14,.1,.8]],(i,j)=>j>=2&&j<=3&&i<9?glass:c);
      g.body([[1,1,1],[4,.62,.53,.7],[10,.22,.24,1.5],[10.6,0,0,1.51]],c);
      g.fin(0,1.33,9.76,2.21,1.58,c);g.box(0,1.4,9.2,3.8,.16,.83,c);
      for(const s of [-1,1]){
        for(let j=0;j<3;j++)g.box(s*1.37,.03,-2.68+j*1.41,.08,.74,1.04,black);
        g.box(s*1.14,-1.96,-2.57,.12,1.53,.15,black);g.box(s*1.16,-2.17,-2.57,.26,.62,.68,black);
        g.body([[-2,0,0,1.32],[-1,.53,.56,1.32],[2,.5,.48,1.3],[2.41,0,0,1.3]],c,.71*s)
      }
      g.box(0,1.47,0,.26,1,.26,black);
    }else{
      const cargo=type==='cargo',liner=type==='liner',jet=type==='jet',long=cargo||liner,w=long?1.05:.85,body=liner?0xa9b4c1:gray;
      const rows=jet?[[-8,0],[-6,.62],[-3,.94],[1,1],[5,1],[7,.6],[7.2,0]]:[[-8,0],[-7.6,.62],[-6.75,.95],[-5,1],[3.5,1],[5,.87],[7.8,.28],[8.2,0]];
      g.body(rows.map(([z,r])=>[z,r*w,r*w*1.08,z>4&&!jet?.16*(z-4):0]),(i,j)=>i>9?mix(body,black,.2):body);
      if(long){
        for(const sign of [-1,1]){
          for(let j=0;j<(liner?11:4);j++){
            const z=-4.56+j*(liner?.76:1.68);
            g.box(sign*w*.985,.18,z,.047,.186,.19,0x374957);
          }
          g.box(sign*w,.06,-.65,.033,.055,8.14,0x56606a)
        }
        for(let i=-3;i<3;i++){
          const corner=(a,t)=>{
            const z=-7.38+Math.abs(a)*.27+t*.43,angle=a*.448;
            const r=w*(z<-6.75?.62+(z+7.6)*.33/.85:.95+(z+6.75)*.05/1.75)+.037;
            const h=.36+.40*t,l=Math.sqrt(1-h*h);
            return [Math.sin(angle)*r*l,h*r*1.08,z-Math.cos(angle)*r*l*.29-.035]
          };
          g.face([corner(i,0),corner(i+.94,0),corner(i+.94,1),corner(i,1)],glass);
        }
      }else cockpit(g,w*.77,-4.11,w*.87,1.94);
      const y=cargo?.79:jet?.04:-.48;
      g.wing(cargo?[[0,y,-2.51,1.3,.27],[5,y,-2.34,1.06,.21],[10.6,y,-1.68,.17,.04]]:
        liner?[[0,y,-3.6,1.4,.24],[2.8,y,-2.02,2.1,.2],[8,y+.65,1.8,3.1,.05]]:
        jet?[[0,y,-3.6,3.7,.26],[2.1,y,-1.71,3.57,.13],[5.46,y,2.1,3.39,.04]]:
        [[0,y,-2.21,1.3,.22],[5.7,y,-2.01,1,.13],[9.3,y+.53,-1.5,.5,.06]],body,0x66727b);
      g.wing([[0,.42,4.68,7.71,.12],[long?4:3.63,.46,long?6.2:5.79,7.32,.04]],body,gray);
      if(long)g.fin(0,.49,6.21,3.92,3.46,body);
      for(const s of [-1,1]){
        if(!long)g.fin(s*(jet?1.45:3.14),.26,5.91,jet?2.82:2.25,2.84,gray,jet?s*.57:0);
        if(!jet&&!long)nacelle(g,1.54*s,1.01,2.66,.85,body);
        if(jet)g.body([[-2,.4,.31],[1,.62,.59],[5,.63,.61],[6.33,.5,.48],[6.34,0,0]],(i,j)=>j>2?black:body,s*.81);
        if(long)for(const x of (cargo?[2.9,6.35]:[2.96,5.56])){
          const z=cargo?-2.44:x*.54-3.71;
          nacelle(g,x*s,y-.73,z,.46,body);
          g.box(x*s,y-.77,z+.6,.1,.8,1.26,gray)
        }
      }
    }
    return g
  }
  function geometry(type,size=10,jp=false,side=1,kids=false,name=""){
    const key=[type,size,jp,side,kids,name].join(':');
    if(cache.has(key))return cache.get(key);
    const boat=['CV','SS','DD','CL','CA','BB'].includes(type);
    const g=boat?vessel(type,jp,side,name):paint[type]?classic(type,jp):modern(type);
    if(boat&&type!=='CV'&&type!=='SS'){
      const c=jp?0x757674:0x586f85,upper=mix(c,ivory,.24);
      const [beam,tiers,funnels,bridge]=({BB:[9,5,2,-10],CA:[7,4,2,-14],CL:[6.2,3,3,-18],DD:[5.4,2,2,-17]})[type];
      g.box(0,4,-6,beam,2.6,42,c);
      for(let i=0;i<tiers;i++){
        const w=beam*(.87-i*.095),z=bridge+i*.48,y=6.6+i*1.53;
        g.box(0,y,z,w,1.23,10-i,upper);
        g.box(0,y+1.12,z,w+.16,.38,10.4-i,c);
        for(let k=-2;k<=2;k++)g.box(k*w*.164,y+.47,z-(10-i)/2-.07,w*.097,.39,.15,black);
      }
      const height=6.6+tiers*1.53;
      g.box(0,height,bridge+2,.3,5.5,.3,black);g.box(0,height+3.7,bridge+2,4,.15,.16,c);
      for(let i=0;i<funnels;i++){
        const z=bridge+11+i*8,h=(type==='BB'?7:5)-i*.58;
        g.box(0,6.53,z,beam*.58,h,4.57,c);g.box(0,6.5+h,z,beam*.6,.82,4.68,black)
      }
      g.box(0,4,18,beam*.76,3,15,upper);
      g.box(0,7,17,beam*.58,1.58,9,c);
      for(const sign of [-1,1]){
        for(let i=0;i<4;i++)g.box(sign*beam*.52,5.1,-8+i*6,.59,.61,4.63,upper);
        for(let i=0;i<10;i++)g.box(sign*beam*.46,5.75,-21+i*3.6,.1,.46,1.12,black)
      }
    }
    if(kids)for(let i=0;i<g.c.length;i+=3){
      const accent=jp?[1,.31,.22]:[.15,.48,1];
      for(let j=0;j<3;j++)g.c[i+j]=g.c[i+j]*.63+accent[j]*.37;
    }
    const geo=g.mesh(size);if(g.deckStarts)geo.userData.deckStarts=g.deckStarts;cache.set(key,geo);return geo
  }
  // Finish channels distinguish painted skins, glazing, timber and dark trim.
  function material(kids=false){
    const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:kids?15:44,specular:0x24282c});
    mat.userData.propAngle={value:0};
    mat.extensions={derivatives:true};
    mat.onBeforeCompile=shader=>{
      shader.uniforms.propAngle=mat.userData.propAngle;
      shader.vertexShader='uniform float propAngle;attribute vec3 finish;varying vec3 vFinish,vLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vFinish=finish;
        if(finish.z<0.){
          float cs=cos(propAngle),sn=sin(propAngle);
          transformed.xy=mat2(cs,sn,-sn,cs)*transformed.xy;
          vFinish.z=.45;
        }
        vLocal=position;
      `);
      shader.fragmentShader='varying vec3 vFinish,vLocal;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 bounce=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
        float rim=pow(1.-clamp(dot(eye,normal),0.,1.),3.);
        float above=smoothstep(-.14,.15,bounce.y);
        vec3 reflected=mix(vec3(.036,.076,.098),mix(vec3(.91,.94,.99),vec3(.17,.39,.64),abs(bounce.y)),above);
        float glint=pow(max(dot(bounce,normalize(vec3(-.6,.48,.45))),0.),88.);
        float energy=clamp(.12+dot(outgoingLight,vec3(.42,.94,.43)),.16,1.);
        float timber=vFinish.y,windowPane=vFinish.x;
        float shine=mix(.064+.22*rim,.42+.51*rim,windowPane)*(1.-.94*timber)*(1.-vFinish.z);
        float grain=sin(96.*vLocal.z+2.*sin(4.*vLocal.x)+sin(23.*vLocal.z));
        float fade=1.-smoothstep(.02,.17,length(fwidth(vLocal)));
        outgoingLight*=1.+fade*(timber*.072*grain+.017*sin(vLocal.x*17.+vLocal.z*7.));
        outgoingLight=mix(outgoingLight,reflected*energy,shine)+energy*glint*shine;
        #include <opaque_fragment>
      `);
    };
    return mat
  }
  function object(type,size=10,jp=false,side=1,name=""){
    const m=new T.Mesh(geometry(type,size,jp,side,false,name),material());
    if(type==='rescue'){
      const hub=new T.Group();hub.position.y=size*.147;hub.name='rotor';
      const blade=new T.BoxGeometry(size*.95,size*.006,size*.025),dark=new T.MeshPhongMaterial({color:0x353c43});
      for(const a of [0,Math.PI/2]){const b=new T.Mesh(blade,dark);b.rotation.y=a;hub.add(b)}
      m.add(hub)
    }
    return m
  }
  return {geometry,object,material}
})();
