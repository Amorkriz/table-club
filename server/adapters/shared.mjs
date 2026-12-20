import {randomInt} from 'node:crypto'
import {check} from '../validation.mjs'
export const rng=()=>randomInt(2**32)/2**32
export const seatID=i=>'p'+i
export const common=(s,me)=>({
  code:s.code, version:s.version, host:s.host, me, token:'club', size:s.seats.length,
  players:s.seats.map(({name,bot})=>({name,bot,online:true}))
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
  round,stage,active,rows:rows.map((r,i)=>({name:s.seats[i].name,avatar:s.seats[i].avatar,bot:s.seats[i].bot,...r})),board
})
