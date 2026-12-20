import {isDeepStrictEqual} from 'node:util'
import {common,publicSummary,results,rng} from './shared.mjs'
import {check} from '../validation.mjs'
export default async function adapter(load) {
  const {default:E}=await load('engine.js'), {default:Bot}=await load('bot.js')
  function fill(s){
    const prev=s.game.step
    Bot.fill(s.game)
    if(s.game.step!==prev)s.phaseVersion=s.version+1
  }
  return {
    init(s){
      s.game=E.create(s.seats.map(({name,bot})=>({name,bot})),{random:rng,side:s.settings.side})
      s.phaseVersion=1;s.chosen=s.seats.map(()=>0);fill(s)
    },
    move(s,i,op,b){
      check(op==='act'&&Number.isInteger(b.version)&&b.version<=s.version&&
        b.version>=s.phaseVersion&&b.version>=s.chosen[i],'stale',409)
      const a=E.options(s.game,i).find(x=>isDeepStrictEqual(x,b.action))
      check(a,'stale',409)
      E.submit(s.game,i,a)
      if(s.game.step!==b.action.step)s.phaseVersion=s.version+1
      s.chosen[i]=s.version+1;fill(s)
      return 'decide'
    },
    replace(s,i){s.game.players[i].bot=true;fill(s)},
    view(s,i){return {...common(s,i),side:s.settings.side,game:E.view(s.game,i)}},
    watch(s){
      const g=E.view(s.game,0)
      return publicSummary(s,g.turn,g.phase,[],g.players.map((p,i)=>({
        coins:p.coins,wonder:p.wonder,stages:p.stages,built:p.built,ready:g.ready[i],score:g.scores[i].total
      })),{age:g.age,actions:g.history.at(-1)?.actions||[]})
    },
    result(s){
      if(s.game.phase!=='end')return
      const g=E.view(s.game,0)
      return results(g.scores.map(x=>x.total),g.winners)
    }
  }
}
