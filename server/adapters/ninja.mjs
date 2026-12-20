import {common,publicSummary,results} from './shared.mjs'
import {check} from '../validation.mjs'
export default async function adapter(load) {
  const {createGame,view,act,pending}=await load('engine.js')
  const {chooseAction}=await load('bot.js')
  function nextBot(s){return pending(s.game).find(i=>s.seats[i].bot)}
  function schedule(s,now) {
    const g=s.game
    if(g.log.length>1200){
      const removed=g.log.splice(0,400)
      s.offset=s.offset.map((n,i)=>n+removed.filter(e=>e.to==null||e.to===i).length)
    }
    s.next=g.phase!=='over' && nextBot(s)!=null ? now+650 : null
  }
  function move(s,i,op,b,now) {
    check(op==='act'&&typeof b.id==='string')
    act(s.game,i,b.id);schedule(s,now)
    return 'decide'
  }
  return {
    init(s,now){s.game=createGame(s.seats.map(p=>p.name));s.offset=s.seats.map(()=>0);schedule(s,now)},
    move,
    tick(s,now){
      const i=nextBot(s)
      return [i,move(s,i,'act',chooseAction(view(s.game,i)),now)]
    },
    replace(s,i,now){schedule(s,now)},
    view(s,i){
      const game=view(s.game,i)
      for(const e of game.log)e.id+=s.offset[i]
      return {...common(s,i),game,solo:false,chat:s.chat||[]}
    },
    watch(s){
      const g=s.game
      // Pending reactions, private prompts, card choices and secret houses never leave the engine.
      return publicSummary(s,g.round,g.phase,[],g.players.map(p=>({honor:p.tokens.length})),
        {seats:g.seats.map(p=>({owner:p.owner,alive:p.alive,house:p.public?p.house:null,played:p.played})),
          log:g.log.filter(e=>e.to==null).slice(-6).map(e=>({text:e.text,type:e.type}))})
    },
    result(s){
      const g=s.game
      if(g.phase==='over')return results(g.players.map(p=>p.tokens.reduce((a,b)=>a+b,0)),g.result.winners)
    }
  }
}
