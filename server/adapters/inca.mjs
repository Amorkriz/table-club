import {randomInt} from 'node:crypto'
import {seatID,publicSummary,results,nameFlags} from './shared.mjs'
import {check} from '../validation.mjs'
export default async function adapter(load) {
  const {newGame,choose,advance,gameView,TREASURES,HAZARDS,ARTIFACTS}=await load('game.mjs')
  const players=s=>s.seats.map(({name,avatar,bot},i)=>({id:seatID(i),name,bot,ready:true,online:true,seat:i,avatar:avatar%8}))
  function resolve(s,now) {
    const g=s.game
    for(const p of players(s)) {
      const seat=g.seats[p.id]
      if(g.stage!=='choosing'||!seat.active||!p.bot||seat.choice)continue
      const hazards=g.path.filter(c=>c.kind==='hazard').length
      const risk=2+hazards*7+(seat.carry+g.path.reduce((n,c)=>n+(c.left||0),0))*3+
        (g.path.some(c=>c.kind==='artifact'&&!c.owner)?26:0)
      choose(g,p.id,randomInt(100)<Math.min(94,risk)?'B':'A')
    }
    if(['roundEnd','finished'].includes(g.stage)&&s.rounds.length<g.round) {
      s.rounds.push({round:g.round,hazard:g.result.hazard,turns:g.path.length,
        secured:g.order.map(id=>{
          const seat=g.seats[id]
          return {gems:seat.secured,dropped:seat.dropped,outcome:seat.outcome,
            relics:g.path.filter(c=>c.kind==='artifact'&&c.owner===id).map(c=>c.value)}
        })})
    }
    s.next=['finished','choosing'].includes(g.stage)?null:now+(g.stage==='roundEnd'?7000:3500)
  }
  function deal(s,now) {advance(s.game);s.ballot++;resolve(s,now)}
  return {
    init(s,now){s.game=newGame(players(s));s.rounds=[];s.ballot=1;resolve(s,now)},
    move(s,i,op,b,now) {
      check(op==='action' && b.ballotId===s.ballot,'stale',409)
      if(b.action==='advance'){
        check(s.host===i && s.next,'host',403)
        deal(s,now)
        return 'reveal'
      }
      check(b.action==='vote'&&['A','B'].includes(b.choice))
      choose(s.game,seatID(i),b.choice);resolve(s,now)
      return 'vote'
    },
    tick(s,now){deal(s,now);return [null,'reveal']},
    replace(s,i,now){if(s.game.stage==='choosing')resolve(s,now)},
    view(s,i,now){
      const me=seatID(i),game=gameView(s.game,me)
      game.msLeft=s.next?Math.max(0,s.next-now):null
      game.rounds=s.rounds.map(({round,hazard,turns,secured})=>({round,hazard,turns,...secured[i]}))
      return {code:s.code,version:s.version,hostId:seatID(s.host),phase:'table',me,
        deck:{mode:'classic',total:35,treasures:TREASURES,hazards:HAZARDS,artifacts:ARTIFACTS},
        game,ballot:{id:s.ballot,revealed:game.stage!=='choosing',mine:game.seats[me].choice},
        players:players(s).map((p,j)=>({...p,...nameFlags(s.seats[j])}))}
    },
    watch(s){
      const g=gameView(s.game,null)
      const rows=s.game.order.map(id=>{
        const p=g.seats[id]
        return {gems:p.carry,active:p.active,voted:p.voted,choice:p.choice,artifacts:p.artifacts,score:p.score}
      })
      return publicSummary(s,g.round,g.stage,[],rows,g.path.map(c=>({kind:c.kind,value:c.value,owner:c.owner})))
    },
    result(s){
      if(s.game.stage!=='finished')return
      const g=gameView(s.game,null)
      return results(s.game.order.map(id=>g.seats[id].score),g.winners.map(id=>s.game.order.indexOf(id)))
    }
  }
}
