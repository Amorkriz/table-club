import {one,rows} from './db.mjs'
import {library,seatRules} from './engines.mjs'
import {check,InputError} from './validation.mjs'
import {record,canonical} from './history.mjs'
import {earn} from './players.mjs'

const due=state=>state.next?new Date(state.next):null
export function distinctNames(lineup){
  const used=new Set()
  return lineup.map(p=>{
    let name=p.name
    for(let i=2;used.has(name);i++)name=[...p.name].slice(0,12-String(i).length).join('')+i
    used.add(name)
    return {name,avatar:p.avatar,bot:p.bot}
  })
}
export async function start(db,engines,r,members,now) {
  check(!r.match_id,'active',409)
  const a=engines[r.game_id]
  check(a,'game',409)
  const lineup=members.filter(p=>p.seat).sort((a,b)=>a.seat-b.seat)
  check(seatRules(library[r.game_id],lineup.length,r.seats).canStart,'count',409)
  check(lineup.some(p=>!p.bot)&&lineup.every(p=>p.online),'absent',409)
  let host=lineup.findIndex(p=>p.user_id===r.host_id)
  if(host===-1)host=lineup.findIndex(p=>!p.bot)
  const state={code:r.code,version:1,settings:r.settings,host,seats:distinctNames(lineup),next:null}
  a.init(state,now,lineup.map(p=>p.seat))
  const {id}=await one(db,`INSERT INTO matches(room_code,game_id,settings,engine_version,status,state,next_at)
    VALUES($1,$2,$3,$4,'playing',$5,$6) RETURNING id`,[r.code,r.game_id,r.settings,a.hash,state,due(state)])
  for(const [i,p] of lineup.entries())await db.query(`INSERT INTO match_players(match_id,seat,user_id,name,avatar)
    VALUES($1,$2,$3,$4,$5)`,[id,i,p.user_id,state.seats[i].name,p.avatar])
  await record(db,id,0,null,state,null,'start')
  r.match_id=id
}
export async function getMatch(db,id){
  return id?one(db,'SELECT * FROM matches WHERE id=$1',[id]):null
}
export async function abort(db,r,m){
  if(m?.status==='playing'){
    await db.query(`UPDATE matches SET status='aborted',ended_at=now(),next_at=NULL WHERE id=$1`,[m.id])
    await record(db,m.id,m.seq+1,m.state,m.state,null,'abort')
    await db.query('UPDATE matches SET seq=seq+1 WHERE id=$1',[m.id])
  }
  r.match_id=null
}
export async function player(db,m,user) {
  const p=await one(db,'SELECT seat,took_over FROM match_players WHERE match_id=$1 AND user_id=$2',[m.id,user.id])
  check(p&&!p.took_over,'watch',403)
  return p.seat
}
// The room row is locked before any of these paths, including a scheduler tick.
// A turn, its replay patch, the result and all associated awards commit together.
export async function change(db,engines,r,m,now,event){
  check(m?.status==='playing','stale',409)
  const a=engines[m.game_id], state=m.state
  check(a && a.hash===m.engine_version,'engine',409)
  const prev=structuredClone(state)
  let {seat,op,data}=event,action
  if(op==='clock'){
    check(state.next && now>=state.next,'stale',409)
    ;[seat,action]=a.tick(state,now,event.decision)
  }else if(op==='takeover'){
    check(state.seats[seat]&&!state.seats[seat].bot)
    state.seats[seat].bot=true
    state.seats[seat].took_over=true
    if(state.host===seat)state.host=state.seats.findIndex(p=>!p.bot)
    if(state.host===-1){await abort(db,r,m);return}
    a.replace(state,seat,now)
    await db.query('UPDATE match_players SET took_over=true WHERE match_id=$1 AND seat=$2',[m.id,seat])
    action='takeover'
  }else if(op==='dirty'&&a.draft) {
    check(!state.next||now<state.next||m.game_id!=='rummy','stale',409)
    a.draft(state,seat,data)
    await db.query('UPDATE matches SET state=$2 WHERE id=$1',[m.id,state])
    return
  }else{
    check(!state.next||now<state.next||m.game_id!=='rummy','stale',409)
    try{action=a.move(state,seat,op,data,now)}
    catch(err){if(err instanceof InputError)throw err;throw new InputError('stale',409)}
  }
  state.version++
  const scores=a.result(state)
  if(scores)state.next=null
  m.state=canonical(state)
  m.seq++
  await record(db,m.id,m.seq,prev,m.state,seat,action)
  m.status=scores?'finished':'playing'
  await db.query(`UPDATE matches SET state=$2,seq=$3,status=$4,ended_at=CASE WHEN $4='finished' THEN now() END,
    next_at=$5 WHERE id=$1`,[m.id,m.state,m.seq,m.status,due(state)])
  if(scores){
    for(const [i,x] of scores.entries())await db.query(
      'UPDATE match_players SET score=$3,won=$4,place=$5 WHERE match_id=$1 AND seat=$2',[m.id,i,x.score,x.won,x.place])
    const roster=await rows(db,'SELECT * FROM match_players WHERE match_id=$1 ORDER BY user_id',[m.id])
    await earn(db,m,roster,r.host_id)
  }
}
export async function board(db,engines,user,id,since){
  const m=await getMatch(db,id)
  check(m&&m.status!=='aborted','missing',404)
  const seat=await player(db,m,user)
  if(since===m.state.version)return {unchanged:true,version:since}
  return engines[m.game_id].view(m.state,seat,Date.now())
}
