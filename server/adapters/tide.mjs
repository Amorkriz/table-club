import {publicSummary,seatID,results,nameFlags} from './shared.mjs'
import {check} from '../validation.mjs'
export default async function adapter(load) {
  const {setup,move,viewGame}=await load('game.mjs')
  const {choose}=await load('bot.mjs')
  const {awake}=await load('public/data.js')
  const player=(s,i)=>s.game.players.find(p=>p.id===seatID(i))
  function nextBot(s){
    const g=s.game
    return !g.results && g.players.find(p=>p.bot&&awake(p)&&(g.active?g.active===p.id:!g.done.includes(p.id)))
  }
  function schedule(s,now){s.next=nextBot(s)?now+1400:null}
  return {
    init(s,now) {
      s.game={format:s.settings.format,seq:0,log:[],players:s.seats.map(({name,avatar,bot},i)=>({
        name,avatar:avatar%8,bot,id:seatID(i)
      }))}
      setup(s.game);schedule(s,now)
    },
    move(s,i,op,b,now){
      check(op==='play' && b.step===s.version && b.move,'stale',409)
      move(s.game,player(s,i),b.move);schedule(s,now)
      return b.move.op
    },
    tick(s,now) {
      const p=nextBot(s),v=viewGame(s.game,p)
      const a=choose(v)||v.moves.find(x=>!['give','show'].includes(x.op))
      move(s.game,p,a);schedule(s,now)
      return [Number(p.id.slice(1)),a.op]
    },
    replace(s,i,now){player(s,i).bot=true;schedule(s,now)},
    view(s,i){
      const g=s.game, v=viewGame(g,player(s,i))
      // Players can trade places on the boat. Identity follows the player id.
      for(const q of v.players)Object.assign(q,{online:true},nameFlags(s.seats[Number(q.id.slice(1))]))
      return {...v,code:s.code,format:g.format,host:seatID(s.host),started:true,rev:s.version,step:s.version,log:g.log}
    },
    watch(s){
      const g=s.game
      return publicSummary(s,g.day,g.phase,g.active?[+g.active.slice(1)]:[],
        s.seats.map((_,i)=>{const p=player(s,i);return {role:p.role,wounds:p.wounds,count:p.hand.length,
          face:p.face.map(c=>c.kind),lost:p.lost}}),
        {birds:g.birds,remaining:g.pile.length,log:g.log.slice(-6).map(x=>x.text),order:g.players.map(p=>+p.id.slice(1))})
    },
    result(s) {
      const g=s.game
      if(g.results)return results(s.seats.map((_,i)=>g.results.find(q=>q.id===seatID(i)).total),
        g.results.filter(q=>q.total===g.results[0].total).map(q=>+q.id.slice(1)))
    }
  }
}
