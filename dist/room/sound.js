// Short, original table sounds. No network requests or autoplay.
import {read,save} from './common.js'
let enabled=read('audio',true)===true,ctx,tail
const tunes={
  ninja:    [293.66,440,466.16,587.33],
  incan:    [392,523.25,659.26,783.99],
  rummy:    [349.23,440,523.25,698.46],
  tide:     [293.66,369.99,440,554.37],
  wonders:  [261.63,392,523.25,659.26],
  splendor: [493.88,622.25,739.99,987.77]
}
export const audible=()=>enabled
function unlock(){
  try{
    if(!enabled)return
    ctx??=new AudioContext()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }catch{}
}
for(const event of ['pointerdown','keydown'])window.addEventListener(event,unlock,{passive:true})
export function toggle(){
  enabled=!enabled;save('audio',enabled)
  if(!enabled&&tail&&ctx)tail.gain.setTargetAtTime(0,ctx.currentTime,.025)
  if(enabled){unlock();chime('')}
}
export function chime(game){
  if(!enabled||ctx?.state!=='running'||document.hidden)return
  const now=ctx.currentTime
  if(tail)tail.gain.setTargetAtTime(0,now,.04)
  tail=ctx.createGain()
  tail.gain.value=.15
  tail.connect(ctx.destination)
  const notes=tunes[game]||[330,493.88]
  notes.forEach((f,i)=>{
    const start=now+i*(game==='tide'?.17:.105)
    const o=ctx.createOscillator(),env=ctx.createGain()
    o.type=['ninja','rummy'].includes(game)?'triangle':'sine'
    o.frequency.setValueAtTime(f,start)
    env.gain.setValueAtTime(0,start)
    env.gain.linearRampToValueAtTime(.48,start+.009)
    env.gain.exponentialRampToValueAtTime(.001,start+(game==='rummy'?.36:1.18))
    o.connect(env).connect(tail)
    o.start(start);o.stop(start+1.3)
  })
}
