import {publicSummary,turn,results,rng,nameFlags} from './shared.mjs'
import {check} from '../validation.mjs'
export default async function adapter(load) {
  const {createGame,advance,tile}=await load('engine.js'), {chooseMove}=await load('bot.js')
  function schedule(s,now) {
    // Old saved games retain their original minute. A bot still needs a scheduled move.
    const seconds=s.settings.turnSeconds??60
    s.deadline=s.game.over||!seconds?0:now+seconds*1000
    s.next=s.game.over?null:s.seats[s.game.turn].bot?now+2350:(s.deadline||null)
    s.draft=null;s.draftSeq=0;s.dirty=false
  }
  // Drafts are private, temporary and never enter the public move history.
  function draft(s,i,b) {
    check(s.game.turn===i&&b.version===s.version&&!s.game.over,'stale',409)
    check(Number.isSafeInteger(b.seq)&&b.seq>0&&typeof b.dirty==='boolean')
    if(b.seq<=s.draftSeq)return
    s.draftSeq=b.seq;s.dirty=b.dirty;s.draft=null
    if(!b.dirty||!Array.isArray(b.table)||b.table.length>160)return
    const table=new Set(s.game.table.flat()), rack=new Set(s.game.players[i].rack)
    for(const row of b.table){
      if(!Array.isArray(row)||!row.length||row.length>160)return
      for(const id of row)if(!table.delete(id)&&!rack.delete(id))return
    }
    if(!table.size)s.draft=b.table
  }
  return {
    init(s,now){s.game=createGame(s.seats.map(p=>p.name),s.settings.rounds,rng);schedule(s,now)},
    draft,
    move(s,i,op,b,now) {
      check(op==='action'&&b.version===s.version,'stale',409)
      const a=b.action
      if(a?.type==='next') check(i===s.host&&s.game.over&&!s.game.finished,'host',403)
      else {
        turn(s,i,op,b)
        check(a?.type==='draw'||a?.type==='play')
        if(a.type==='play')check(Array.isArray(a.table)&&a.table.length<=53&&a.table.every(row=>Array.isArray(row)&&row.length<=13))
      }
      s.game=advance(s.game,a,rng);schedule(s,now)
      return a.type
    },
    tick(s,now){
      const g=s.game,i=g.turn
      const a=s.seats[i].bot?chooseMove(g):{type:'timeout',table:s.draft,dirty:s.dirty}
      s.game=advance(g,a,rng);schedule(s,now)
      return [i,a.type]
    },
    replace(s,i,now){if(s.game.turn===i&&!s.game.over)schedule(s,now)},
    view(s,i,now) {
      const g=s.game,{pool,players,...fields}=g
      return {code:s.code,token:'club',me:i,host:s.host,version:s.version,capacity:s.seats.length,
        rounds:g.rounds,deadline:s.deadline,now,autoPlay:true,
        turnSeconds:s.settings.turnSeconds??60,hints:s.settings.hints??true,
        ...(g.turn===i?{draft:s.draft,draftSeq:s.draftSeq}:{}),
        seats:s.seats.map(p=>({name:p.name,...nameFlags(p)})),
        game:{...fields,pool:[],poolCount:pool.length,players:players.map(({name,rack,opened,score,wins},j)=>({
          name,rack:j===i?rack:[],rackCount:rack.length,opened,score,wins
        }))}}
    },
    watch(s){
      const g=s.game
      return publicSummary(s,g.gameNo,g.over?'end':'tiles',g.over?[]:[g.turn],
        g.players.map(p=>({score:p.score,wins:p.wins,count:p.rack.length,opened:p.opened})),
        {remaining:g.pool.length,table:g.table.map(row=>row.map(id=>tile(id))),last:g.last})
    },
    result(s){const g=s.game;if(g.finished)return results(g.players.map(p=>p.score),g.winners)}
  }
}
