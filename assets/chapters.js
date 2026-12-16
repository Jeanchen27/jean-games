// Each game owns its audio context. All chapter music follows the game's master mute.
const Chapters=(()=>{
  const melodies={
    ocean:[196,293.66,349.23,329.63,246.94,293.66],
    friends:[392,493.88,587.33,659.25,587.33,783.99],
    flight:[130.81,196,293.66,329.63,392,261.63],
    ridge:[146.83,220,293.66,261.63,164.81,196]
  };
  let mix,archive=[],start=0;
  function silence(){
    if(!mix)return;
    const {bus,ctx}=mix;
    bus.gain.setTargetAtTime(0,ctx.currentTime,.025);mix=null
  }
  function theme(ctx,output,key,finale=false){
    silence();
    if(!ctx||!output||document.hidden)return;
    try{
      const bus=ctx.createGain(),t=ctx.currentTime+.03;
      bus.gain.value=.067;bus.connect(output);mix={ctx,bus};
      const notes=melodies[key],fast=key==='friends',beat=fast?.15:.39;
      const seq=finale?[...notes,notes[1]*2,notes[0]*2]:notes;
      function bell(f,delay,amp,duration,pan){
        const o=ctx.createOscillator(),g=ctx.createGain(),when=t+delay;
        o.frequency.value=f;o.type='sine';o.connect(g);
        if(ctx.createStereoPanner){const p=ctx.createStereoPanner();p.pan.value=pan;g.connect(p);p.connect(bus)}
        else g.connect(bus);
        g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(amp,when+(fast?.018:.095));
        g.gain.exponentialRampToValueAtTime(.0001,when+duration);
        o.start(when);o.stop(when+duration+.03)
      }
      seq.forEach((f,i)=>{
        bell(f,i*beat,.52,fast?.85:1.76,Math.sin(i*1.3)*.48);
        bell(f*2.001,i*beat,.16,.73,-Math.sin(i*1.3)*.42)
      });
      bell(notes[0]*.5,0,.51,beat*seq.length+1,0);
      bell(notes[1]*.5,beat*2,.24,beat*seq.length,-.15)
    }catch{}
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)silence()});
  function record(name,desc,reset=false){
    if(reset||!start){archive=[];start=performance.now()}
    archive.push({name,desc,t:Math.round((performance.now()-start)/1000)});
  }
  function recap(host){
    if(!host||!archive.length)return;
    const block=document.createElement('details');block.className='recap';block.open=true;
    const title=document.createElement('summary');title.textContent='本局章节回顾　·　'+archive.length+' 段';block.append(title);
    for(const event of archive){
      const row=document.createElement('p'),b=document.createElement('b');
      b.textContent=[Math.floor(event.t/60),event.t%60].map(v=>String(v).padStart(2,'0')).join(':')+'　'+event.name;
      row.append(b,document.createElement('br'),event.desc);
      block.append(row)
    }
    const spot=host.querySelector('.stat')||host.querySelector('h1');
    if(spot)spot.after(block);else host.append(block)
  }
  return {theme,silence,record,recap}
})();
