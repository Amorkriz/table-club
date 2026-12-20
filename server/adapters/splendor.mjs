import {randomInt} from 'node:crypto'
import {resolve} from 'node:path'
import {Worker} from 'node:worker_threads'
import {setTimeout as delay} from 'node:timers/promises'
import {seatLevel} from '../../dist/room/splendor-options.js'
import {check} from '../validation.mjs'
import {turn,publicSummary,results,takeover} from './shared.mjs'

// Use the same worker and adaptive search budget as the original online table.
// Only a failed turn falls back to Hard. The player's level stays unchanged.
function search(file,game){
  return new Promise((finish,reject)=>{
    const worker=new Worker(file,{workerData:{game},
      resourceLimits:{maxOldGenerationSizeMb:80,maxYoungGenerationSizeMb:12}})
    let action,error
    const timeout=setTimeout(()=>worker.terminate(),14000)
    worker.once('message',value=>{action=value})
    worker.once('error',err=>{error=err})
    worker.once('exit',code=>{
      clearTimeout(timeout)
      if(code===0&&action)finish(action)
      else reject(error||Error('Master worker ended without a move'))
    })
  }).catch(err=>{console.error('Master search failed',err.code||err.message);return null})
}
export default async function adapter(load,root) {
  const {createGame,chooseAI,applyAction,difficultyFor}=await load('engine.js')
  const needsSearch=s=>difficultyFor(s.game)==='master'
  function schedule(s,now) {
    const g=s.game
    if(g.log.length>256)g.log=g.log.slice(-256)
    s.next=!g.over&&s.seats[g.turn].bot?now+(needsSearch(s)?1:2050):null
  }
  function apply(s,a,now) {s.game=applyAction(s.game,a);schedule(s,now);return a.type}
  return {
    init(s,now,seats=s.seats.map((_,i)=>i+1)) {
      const {first,difficulty}=s.settings
      const firstPlayer=first==='random'?randomInt(seats.length):typeof first==='number'?seats.indexOf(first):0
      check(firstPlayer>=0,'firstSeat',409)
      const players=s.seats.map(({name,bot},i)=>bot
        ?{name,ai:true,difficulty:seatLevel(s.settings,seats[i])}:{name,ai:false})
      s.game=createGame({players,difficulty,firstPlayer,seed:randomInt(2**32)})
      schedule(s,now)
    },
    move(s,i,op,b,now){turn(s,i,op,b);return apply(s,b.action,now)},
    needsSearch,
    async search(s){
      // Forced moves can finish early. Leave time to see the preceding move.
      const [action]=await Promise.all([search(resolve(root,'server-master-worker.js'),s.game),delay(2050)])
      return action
    },
    tick(s,now,decision){
      const i=s.game.turn
      if(!needsSearch(s))return [i,apply(s,chooseAI(s.game),now)]
      if(decision){
        try{return [i,apply(s,decision,now)]}
        catch{console.error('Invalid Master move')}
      }
      return [i,apply(s,chooseAI(s.game,'hard'),now)]
    },
    replace(s,i,now){Object.assign(s.game.players[i],{ai:true,difficulty:s.settings.difficulty});schedule(s,now)},
    view(s,i) {
      const {seed,decks,players:all,publicReservations,log,...g}=s.game
      g.decks=decks.map(d=>Array(d.length).fill(null))
      g.players=all.map((p,j)=>i===j?p:{...p,reserved:p.reserved.map(({level})=>({level}))})
      g.log=log.map(e=>{
        if(e.player===i||e.action.type!=='reserve'||e.blind)return e
        const {card,action:{id,...action},...rest}=e
        return {...rest,action,text:'预留 '+card.level+' 级发展卡'}
      })
      const players=all.map(({name,ai},j)=>ai?{name,ai,difficulty:difficultyFor(s.game,j),...takeover(s.seats[j])}:{name,ai})
      return {code:s.code,version:s.version,host:s.host,me:i,capacity:s.seats.length,players,game:g}
    },
    watch(s){
      const g=s.game
      return publicSummary(s,g.round,g.over?'end':'market',g.over?[]:[g.turn],
        g.players.map((p,i)=>({score:p.score,gems:p.gems,bonus:p.bonus,reserve:p.reserved.length,cards:p.cards.length,
          ...(p.ai?{difficulty:difficultyFor(g,i)}:{})})),
        {bank:g.bank,market:g.market,nobles:g.nobles,last:g.log.at(-1)?.action.type})
    },
    result(s){if(s.game.over)return results(s.game.players.map(p=>p.score),s.game.winners)}
  }
}
