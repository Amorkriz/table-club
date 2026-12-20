import {one,rows} from './db.mjs'
import {check} from './validation.mjs'

// Use short forward patches between checkpoints, including the actual random
// deal. No future version of a bot or PRNG is needed to reconstruct a turn.
export const canonical=x=>JSON.parse(JSON.stringify(x))
export function diff(left,right,path=[],changes=[]) {
  if(Object.is(left,right))return changes
  if(!left||!right||typeof left!=='object'||typeof right!=='object'||Array.isArray(left)!==Array.isArray(right)){
    changes.push([path,right]);return changes
  }
  if(Array.isArray(right)){
    if(left.length>right.length)changes.push([[...path,'length'],right.length])
    for(let i=0;i<right.length;i++)diff(left[i],right[i],[...path,i],changes)
  }else{
    for(const key of Object.keys(left))if(!Object.hasOwn(right,key))changes.push([[...path,key]])
    for(const [key,value] of Object.entries(right))diff(left[key],value,[...path,key],changes)
  }
  return changes
}
export function patch(state,changes) {
  for(const [path,value] of changes){
    if(!path.length){state=value;continue}
    let obj=state
    for(let i=0;i<path.length;i++){
      const key=path[i]
      if(['__proto__','constructor','prototype'].includes(key))throw Error('Bad stored path')
      if(i<path.length-1)obj=obj[key]
      else if(value===undefined)delete obj[key]
      else obj[key]=value
    }
  }
  return state
}
export function recordable(state){
  const {dirty,draft,draftSeq,...copy}=state
  return copy
}
export async function record(db,id,seq,prev,next,seat,action) {
  const after=recordable(next)
  const checkpoint=seq%16===0
  const delta=checkpoint?[]:diff(recordable(prev),after)
  if(checkpoint)await db.query('INSERT INTO match_snapshots VALUES($1,$2,$3)',[id,seq,after])
  await db.query('INSERT INTO match_events(match_id,seq,actor,action,delta) VALUES($1,$2,$3,$4,$5)',[id,seq,seat,action,JSON.stringify(delta)])
}
export async function restore(db,id,seq) {
  const start=await one(db,'SELECT seq,state FROM match_snapshots WHERE match_id=$1 AND seq<=$2 ORDER BY seq DESC LIMIT 1',[id,seq])
  check(start,'missing',404)
  const events=await rows(db,'SELECT delta FROM match_events WHERE match_id=$1 AND seq>$2 AND seq<=$3 ORDER BY seq',[id,start.seq,seq])
  check(events.length===seq-start.seq,'missing',404)
  return events.reduce((s,e)=>patch(s,e.delta),start.state)
}
export async function replay(db,engines,user,id,seq,withTimeline=false) {
  const info=await one(db,`SELECT m.id,m.game_id,m.room_code,m.started_at,m.ended_at,
    CASE WHEN mp.took_over THEN COALESCE((SELECT min(e.seq)-1 FROM match_events e
      WHERE e.match_id=m.id AND e.actor=mp.seat AND e.action='takeover'),0) ELSE m.seq END seq,
    mp.seat,m.status
    FROM matches m JOIN match_players mp ON mp.match_id=m.id
    WHERE m.id=$1 AND mp.user_id=$2 AND m.status<>'playing'`,[id,user.id])
  check(info,'missing',404)
  check(Number.isSafeInteger(seq)&&seq>=0&&seq<=info.seq)
  const adapter=engines[info.game_id]
  check(adapter,'unavailable',503)
  const state=await restore(db,id,seq)
  const at=await one(db,'SELECT at FROM match_events WHERE match_id=$1 AND seq=$2',[id,seq])
  // Every past step is still subject to the same seat visibility rules as live play.
  const response={info,frame:adapter.view(state,info.seat,at.at.getTime()),watch:adapter.watch(state)}
  if(withTimeline){
    response.timeline=await rows(db,`SELECT e.seq,e.at,e.actor,e.action,p.name FROM match_events e
      LEFT JOIN match_players p ON p.match_id=e.match_id AND p.seat=e.actor
      WHERE e.match_id=$1 AND e.seq<=$2 ORDER BY e.seq`,[id,info.seq])
    // A timestamped list of other seats' private reactions would identify roles.
    if(info.game_id==='ninja')for(const item of response.timeline){
      if(item.actor!==info.seat&&item.action==='decide'){item.actor=null;item.name=null}
    }
  }
  return response
}
