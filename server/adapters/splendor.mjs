import {randomInt} from 'node:crypto'
import {turn,publicSummary,results} from './shared.mjs'
export default async function adapter(load) {
  const {createGame,chooseAI,applyAction}=await load('engine.js')
  const players=s=>s.seats.map(({name,bot})=>bot?{name,ai:true,difficulty:s.settings.difficulty}:{name,ai:false})
  function schedule(s,now) {
    const g=s.game
    if(g.log.length>256)g.log=g.log.slice(-256)
    s.next=!g.over&&s.seats[g.turn].bot?now+2050:null
  }
  function apply(s,a,now) {s.game=applyAction(s.game,a);schedule(s,now);return a.type}
  return {
    init(s,now) {
      s.game=createGame({players:players(s),difficulty:s.settings.difficulty,
        firstPlayer:s.settings.first==='random'?randomInt(s.seats.length):0,seed:randomInt(2**32)})
      schedule(s,now)
    },
    move(s,i,op,b,now){turn(s,i,op,b);return apply(s,b.action,now)},
    tick(s,now){return [s.game.turn,apply(s,chooseAI(s.game),now)]},
    replace(s,i,now){Object.assign(s.game.players[i],players(s)[i]);schedule(s,now)},
    view(s,i) {
      const {seed,decks,players:all,publicReservations,log,...g}=s.game
      g.decks=decks.map(d=>Array(d.length).fill(null))
      g.players=all.map((p,j)=>i===j?p:{...p,reserved:p.reserved.map(({level})=>({level}))})
      g.log=log.map(e=>{
        if(e.player===i||e.action.type!=='reserve'||e.blind)return e
        const {card,action:{id,...action},...rest}=e
        return {...rest,action,text:'预留 '+card.level+' 级发展卡'}
      })
      return {code:s.code,version:s.version,host:s.host,me:i,capacity:s.seats.length,players:players(s),game:g}
    },
    watch(s){
      const g=s.game
      return publicSummary(s,g.round,g.over?'end':'market',g.over?[]:[g.turn],
        g.players.map(p=>({score:p.score,gems:p.gems,bonus:p.bonus,reserve:p.reserved.length,cards:p.cards.length})),
        {bank:g.bank,market:g.market,nobles:g.nobles,last:g.log.at(-1)?.action.type})
    },
    result(s){if(s.game.over)return results(s.game.players.map(p=>p.score),s.game.winners)}
  }
}
