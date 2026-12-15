// A miniature stage shared by the two storybooks. Coordinates are in illustration units.
const Story = (() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ink='#25213c', gold='#ffca5c', cream='#fff0bd', rose='#de524c', jade='#148581';
  const jewels=['#5acafa','#ff6f62','#ffcb45','#54dda5'];
  function illustration(c,kind,t,state={},mini=false){
    function oval(x,y,w,h,color,angle=0){
      c.beginPath(); c.ellipse(x,y,w,h,angle,0,Math.PI*2); c.fillStyle=color;c.fill()
    }
    function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
    function path(d,color,width=0){
      const p=new Path2D(d);
      if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
      else{c.fillStyle=color;c.fill(p)}
    }
    function local(x,y,scale,paint,rotation=0){
      c.save();c.translate(x,y);c.rotate(rotation);c.scale(scale,scale);paint();c.restore()
    }
    function star(x,y,r,color=cream){
      local(x,y,r,()=>path('M0 -1 Q.1 -.1 .78 0 Q.1 .1 0 1 Q-.1 .1 -.78 0 Q-.1 -.1 0 -1',color))
    }
    function blend(y,h,a,b){
      const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);return g
    }
    function face(sleep=false){
      for(const side of [-1,1]){
        const x=side*14;
        oval(x*1.45,10,6,3,'#ea856e');
        if(sleep||t%4.3>4.15)path('M'+(x-5)+' 2q5 6 10 0',ink,2.6);
        else{oval(x,1,3.7,5.2,ink);oval(x+1,-1,1.4,1.5,'white')}
      }
      path('M-5 12 Q0 17 5 12','#84333f',2.1)
    }
    function head(type,sleep){
      const dog=type==='dog',bull=type==='final',snake=type==='medusa';
      const fur=dog?'#cc6e34':bull?'#914836':snake?'#17615e':'#aa502e';
      if(!dog&&!bull){
        for(const side of [-1,1]){
          c.save();c.scale(side,1);
          if(!snake){
            local(27,15,1,()=>{
              for(let k=0;k<5;k++)local(0,0,1,()=>path('M0 12 Q46 14 50 -47 Q32 -29 0 -24Z',k%2?gold:cream),.18*k)
            },Math.sin(t*2)*.09)
          }else for(let i=0;i<3;i++){
            const y=-34+22*i+Math.sin(t*3+i)*4;
            path('M18 12 Q52 8 38 '+y+' Q32 '+(y-16)+' 53 '+y,jade,9);
            oval(53,y,7,5,'#159974');oval(55,y-1,1.3,1.3,ink)
          }
          c.restore()
        }
      }
      if(bull)for(const s of [-1,1]){
        c.save();c.scale(s,1);path('M20 -20 Q48 -11 55 -46 Q69 -4 30 2Z',cream);c.restore()
      }
      oval(0,0,39,38,ink);oval(0,-1,37,36,fur);
      for(const side of [-1,1]){
        if(dog||bull)oval(side*33,-7,12,24,dog?'#653530':fur,side*-.45);
        else oval(side*32,-24,9,10,fur)
      }
      oval(0,3,30,27,dog?'#ffc479':bull?'#ae6246':'#ffc28e');
      if(dog||bull){
        oval(0,15,20,13,'#ffca91');face(sleep);
        oval(0,10,7,4,ink);
        if(sleep)oval(0,20,4,3+Math.sin(t*4),ink)
      }else{
        path('M-35 -12 Q-31 -52 0 -37 Q34 -47 35 -12 Q14 -10 0 -24 Q-10 -8 -35 -12',fur);
        path('M-32 -25 L-20 -34 L-12 -29 L0 -46 L12 -29 L20 -34 L32 -25 Q0 -13 -32 -25',gold);
        star(0,-30,9,rose);face()
      }
    }
    function treasure(open){
      local(0,1,1,()=>{
        path('M-42 0V-14Q-42 -32 -23 -32H23Q42 -32 42 -14V0Z',rose);
        box(-41,-6,82,6,gold);box(-28,-30,6,30,gold);box(22,-30,6,30,gold)
      },-open*.22);
      box(-43,0,86,32,'#a63b43');box(-43,1,86,6,gold);box(-43,28,86,5,gold);
      box(-29,0,6,32,gold);box(23,0,6,32,gold);oval(0,8,9,10,gold);oval(0,7,3,4,ink);
      if(open)for(let i=0;i<15;i++){
        const age=(t*.53+i*.37)%1;
        star(Math.sin(i*19)*age*95,-age*71,2+(1-age)*5,jewels[i%4])
      }
    }
    function scenery(night){
      const domes=night&&!['heart','dogs','pandora'].includes(kind);
      box(-240,-85,480,170,night?blend(-85,170,'#151744','#755398'):blend(-85,170,'#ed7452','#ffd780'));
      oval(-122,-26,34,34,cream);
      if(night)oval(-110,-34,31,31,'#333061');
      for(let i=0;i<61;i++)star((i*97)%460-230,(i*31)%94-80,1.7+Math.sin(t*2+i),cream);
      for(let i=0;i<3;i++){
        const y=16+i*26;
        path('M-240 '+y+'q66 -54 150 -7 t143 5 t190 -19V85H-240Z',night?['#534780','#36316a','#191d47'][i]:['#da6947','#a54839','#582d38'][i])
      }
      for(const x of [-178,144]){
        local(x,0,1,()=>{
          const dark=night?'#21224e':'#6e3031';
          box(-32,-6,64,55,dark);
          if(domes){
            path('M-32 -5 Q-37 -24 0 -46 Q38 -24 32 -5Z',dark);
            box(-1,-56,2,17,gold);
            for(const side of [-1,1]){
              box(side*44-5,-26,10,85,dark);oval(side*44,-26,8,5,gold);
              oval(side*44,-34,6,10,dark)
            }
          }else path('M-42 -9 L0 -34 L42 -9Z',dark);
          for(let j=-2;j<=2;j++){
            box(j*12-3,0,6,32,night?'#ed9856':'#ef9860');
            if(domes)oval(j*12,1,3,5,'#ed9856')
          }
          box(-39,31,78,6,dark)
        })
      }
    }
    function storyteller(){
      oval(0,14,46,59,ink);oval(0,45,47,24,jade);
      oval(0,1,32,31,'#d98958');face();
      path('M-35 0Q-55 -49 0 -46Q51 -48 35 0Q18 -2 4 -22Q-5 -5 -35 0',ink);
      path('M-37 -27 Q0 0 37 -27',gold,4);star(0,-16,12,gold);
      for(const s of [-1,1])oval(s*33,11,4,8,gold)
    }
    function book(){
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        path('M0 24L-57 16V-32L0 -21Z','#c64142');
        path('M0 19Q-24 5 -53 10V-38Q-29 -43 0 -26Z',cream);
        for(let j=0;j<4;j++)path('M-44 '+(-27+j*8)+'q20 -2 35 5','#bb7949',2);
        c.restore()
      }
      star(0,-35,11+2*Math.sin(t*4),gold)
    }
    function lamp(){
      path('M20 3C56 -31 64 17 22 16','#f6ad29',6);
      path('M-65 -14Q-45 0 28 -2Q36 19 3 22L16 31H-22L-9 22Q-28 20 -34 1Z',blend(-14,45,'#fff192','#e58c1f'));
      oval(-2,-4,27,5,gold);oval(-2,-11,6,6,gold);star(-4,10,8,cream)
    }
    c.lineCap='round';c.lineJoin='round';
    if(!mini)scenery(['sand','ali','queen','lamp','book','binding','island','carpet','heart','dogs','pandora'].includes(kind));
    const bob=Math.sin(t*2.2)*2;
    if(kind==='crete'||kind==='sand'){
      if(kind==='crete'){
        local(-32,5,1.15,()=>head('sphinx'),-.07);
        local(49,27,.82,()=>head('dog'),.13);
        path('M-241 52Q-81 100 -30 52T95 48T242 38',rose,5);
        oval(92,42,19,19,rose);
        for(let j=-2;j<=2;j++)oval(92,42,17,4,'#ff9b69',j*.42)
      }else{
        local(0,-14+bob,1.16,storyteller);
        local(0,55+bob,.9,book);
        for(let i=0;i<2;i++)local(i?108:-88,23+12*Math.sin(t+i),.47,lamp,i?.23:-.15)
      }
    }else if(kind==='dogs'){
      for(let i=0;i<3;i++){
        const sleeping=i<state.asleep;
        local((i-1)*100,sleeping?18:Math.sin(t*3+i)*5,1.03,()=>head('dog',sleeping),sleeping?-.22:.06*Math.sin(t+i));
        if(sleeping){c.fillStyle=cream;c.font='bold 24px Georgia';c.fillText('z Z',(i-1)*100-12,-31+4*Math.sin(t*2))}
      }
    }else if(kind==='pandora')local(0,11+bob,1.3,()=>treasure(!mini));
    else if(kind==='heart'){
      const p=still?1:Math.min(1,t/1.25);
      for(let j=0;j<4;j++){
        const a=j*1.57+p*3.14;
        star((1-p)*132*Math.cos(a),(1-p)*60*Math.sin(a),15,jewels[j])
      }
      local(0,bob,1.18*p,()=>{
        c.scale(.76+.24*Math.cos(t*2),1);
        path('M0 49L-51 -6L-43 -35L-20 -44L0 -28L20 -44L43 -35L51 -6Z','#ee4366');
        path('M0 49L-26 -7L0 -28L26 -7Z','#ff8990');
        path('M-51 -6L-26 -7L0 49Z','#a52864');path('M0 49L26 -7L51 -6Z','#cc2258');
        path('M-43 -35L-20 -44L-26 -7L-51 -6Z','#ffbe9c');star(-25,-23,13,cream)
      });
      for(let i=0;i<28;i++)star(Math.sin(i*15+t*.32)*100,Math.cos(i*13+t*.32)*68,3+2*Math.sin(i+t*4),jewels[i%4])
    }else if(kind==='lamp'){
      const power=state.power||0;
      if(power>0){
        for(let j=0;j<14;j++)oval(-61+4*j+Math.sin(t*4+j*.35)*7,20-j*6,4+j*.9,9,'rgba(93,247,231,'+power*.55+')');
        if(power>=1)local(0,-19+bob,.84,()=>{
          path('M-58 58Q-6 62 -34 41Q-58 17 0 17Q58 17 34 41Q13 70 -58 58','#4dbccf');
          oval(0,0,33,30,'#89e9e1');face();
          oval(0,-25,37,14,'#2a72b8');oval(0,-34,30,13,'#4196d1');
          path('M-34 -29 Q0 -10 34 -29',gold,4);star(0,-21,12,cream);
          for(const side of [-1,1])oval(side*34,7,4,7,gold)
        })
      }
      local(0,35,1.12,lamp)
    }else if(kind==='binding'){
      for(let j=0;j<4;j++){
        const u=still?1:Math.min(1,Math.max(0,(t-j*.17)/.98));
        const d=(1-u)**2,side=j%2?1:-1;
        if(u<1)local(side*(36+142*d),(j<2?-28:35)*d-32*Math.sin(u*Math.PI),1,()=>{
          box(-20,-27,40,54,cream);box(-20,-27,40,5,jewels[j]);
          for(let y=-12;y<20;y+=8)box(-13,y,26,2,'#bd7c49')
        },side*d*.42)
      }
      const u=still?1:Math.max(0,Math.min(1,(t-.82)/.7));
      local(0,12+bob,1.54*(1-(1-u)**3),book);
      for(let i=0;i<18;i++)star(Math.cos(i*2.4)*u*126,Math.sin(i*2.4)*u*69,u*(4+2*Math.sin(i+t*4)),jewels[i%4])
    }else if(kind==='book')local(0,12+bob,1.54,book);
    else if(kind==='queen'||kind==='ali')local(0,-6+bob,1.15,storyteller);
    else if(kind==='carpet'){
      local(0,bob,1,()=>{
        path('M-84 11L-22 -32L87 -9L25 37Z',gold);
        path('M-74 9L-20 -27L77 -8L22 30Z',rose);
        path('M-43 5L-5 -14L42 -3L6 17Z',jade);star(0,1,13,gold)
      },.1*Math.sin(t*2))
    }else if(kind==='island'||kind==='whale'){
      if(kind==='island'){
        oval(0,20,48,12,gold);path('M-13 19Q-15 -4 4 -28','#7e402e',7);
        for(let i=0;i<6;i++)local(4,-26,1,()=>path('M0 0Q15 -21 37 4Q18 -3 0 0','#269773'),i*1.07)
      }else{
        oval(-7,0,39,23,'#417ac1');oval(-13,11,27,10,'#a0e9f8');oval(-26,-4,4,4,ink);
        path('M17 7Q36 7 49 -19L32 -17L23 -30Z','#417ac1')
      }
    }else local(0,bob,mini?1:1.32,()=>head(kind==='cerberus'?'dog':kind))
  }
  function stage(kind,label){
    const canvas=document.createElement('canvas');
    canvas.className='painting';canvas.width=960;canvas.height=340;
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);
    const c=canvas.getContext('2d'),start=performance.now();
    canvas.pose={asleep:0};
    function paint(now){
      if(!canvas.isConnected||!canvas.closest('.veil.show'))return;
      c.setTransform(2,0,0,2,480,170);c.save();
      illustration(c,kind,still?0:(now-start)/1000,canvas.pose);c.restore();
      if(!still)requestAnimationFrame(paint)
    }
    canvas.redraw=()=>requestAnimationFrame(paint);canvas.redraw();return canvas
  }
  function icon(c,type,x,y,r,time){
    c.save();c.translate(x,y);const scale=r/(type==='sphinx'?72:54);
    c.scale(scale,scale);illustration(c,type,time,{},true);c.restore()
  }
  return {stage,icon}
})();
