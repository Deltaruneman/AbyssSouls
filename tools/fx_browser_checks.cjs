const assert=require('node:assert/strict');
module.exports=async function({evaluate,sleep,send}) {
  const layers=await evaluate(`({flash:Number(getComputedStyle(document.querySelector('#flash')).zIndex),jumpscare:Number(getComputedStyle(document.querySelector('#jumpscareOverlay')).zIndex)})`);
  assert(layers.flash>layers.jumpscare,'Jumpscare hides the red flash');
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await evaluate(`window.criticalProbe=document.createElement('div');criticalProbe.className='pkPop critical';criticalProbe.textContent='100 ✦';document.body.appendChild(criticalProbe)`);
  await sleep(100);
  assert(await evaluate(`getComputedStyle(criticalProbe).opacity==='1' && getComputedStyle(criticalProbe).transform.startsWith('matrix(1, 0, 0, 1,')`),'Reduced motion must keep critical numbers visible and centered');
  await evaluate(`criticalProbe.remove()`);
  await send('Emulation.setEmulatedMedia',{features:[]});
  // Verify the browser actually synthesizes each cue, with a real offline audio graph.
  const cues=await evaluate(`(async()=>{
    const source=${JSON.stringify(require('node:fs').readFileSync(require.resolve('../src/combat_audio.js'),'utf8'))},out=[];
    for(const event of [{type:'damage',amount:5},{type:'damage',amount:5,critical:true},{type:'parry'},{type:'heal',amount:5},{type:'heartbeat',danger:1},{type:'footsteps'}]){
      const offline=new OfflineAudioContext(1,event.type==='footsteps'?57600:24000,48000);
      const root={document:{addEventListener(){}},AudioContext:function(){
        return new Proxy(offline,{get(target,key){
          if(key==='state')return 'running';
          const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(target):value;
        }});
      }};
      new Function('window',source)(root);root.CombatAudio.init(()=>1);root.CombatAudio.play(event);
      const buffer=await offline.startRendering(),samples=buffer.getChannelData(0);
      let peak=0,energy=0,last=0;
      for(let i=0;i<samples.length;i++){const s=samples[i];peak=Math.max(peak,Math.abs(s));energy+=s*s;if(Math.abs(s)>.0001)last=i;}
      out.push({type:event.critical?'critical':event.type,peak,rms:Math.sqrt(energy/samples.length),duration:last/48000});
    }
    return out;
  })()`);
  for(const cue of cues){
    assert(cue.peak>.01&&cue.peak<.9,JSON.stringify(cue));
    if(cue.type==='footsteps')assert(cue.duration>.9&&cue.duration<1.1);
    else assert(cue.duration>0&&cue.duration<.4);
  }
  console.log('PASS: visible flash layer, combat cues, heartbeat and footsteps without clipping.',cues);
  // Noise must fade out fully instead of leaving its overlay visible between bursts.
  await evaluate(`window.staticProbe=document.createElement('div');staticProbe.id='mgStaticOverlay';staticProbe.className='show';document.body.appendChild(staticProbe)`);
  await sleep(450);
  assert(await evaluate(`getComputedStyle(staticProbe).opacity==='0'`),'Puzzle static persisted after its burst');
  await evaluate(`staticProbe.remove()`);
};
