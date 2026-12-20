import {randomInt} from 'node:crypto'
import {check} from '../validation.mjs'
export const rng=()=>randomInt(2**32)/2**32
export const seatID=i=>'p'+i
export const takeover=p=>p.took_over?{took_over:true}:{}
// Native name formatters use "bot" to decide whether to translate a name.
// A person whose seat is on autopilot keeps their own nickname.
export const nameFlags=p=>p.took_over?{bot:false,auto:true}:{bot:p.bot}
export const common=(s,me)=>({
  code:s.code, version:s.version, host:s.host, me, token:'club', size:s.seats.length,
  players:s.seats.map(p=>({name:p.name,bot:p.bot,online:!p.took_over,...takeover(p)}))
})
export const turn=(s,me,op,b)=>{
  check(op==='action' && s.game.turn===me && b.version===s.version,'stale',409)
}
export function results(scores,winners){
  return scores.map((score,i)=>({
    score, won:winners.includes(i),
    place:winners.includes(i)?1:1+scores.filter((v,j)=>v>score||winners.includes(j)).length
  }))
}
export const publicSummary=(s,round,stage,active,rows,board)=>({
  round,stage,active,rows:rows.map((r,i)=>({name:s.seats[i].name,avatar:s.seats[i].avatar,bot:s.seats[i].bot,...takeover(s.seats[i]),...r})),board
})
