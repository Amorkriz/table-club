import {one,rows,transaction} from './db.mjs'
import {validGame,gameSettings,maxSeats,library,seatRules} from './engines.mjs'
import {check,plain,randomCode,unlock,roomSecret,validCode,uuid} from './validation.mjs'
import {start,abort,getMatch,player,change} from './matches.mjs'
import {assignBotNames} from '../dist/room/bot-names.js'

export const getMembers=(db,code)=>rows(db,`SELECT p.id,p.seat,p.mode,p.user_id,p.user_id IS NULL AS bot,
  COALESCE(u.name,p.bot_name) name,COALESCE(u.avatar,mod(p.seat+5,12)) avatar,
  p.user_id IS NULL OR p.last_seen>now()-interval '45 seconds' online,
  p.last_seen<now()-interval '90 seconds' AS away,p.queued_at,p.joined_at FROM room_members p
  LEFT JOIN users u ON u.id=p.user_id WHERE p.room_code=$1 ORDER BY p.joined_at`,[code])
function configure(r,b) {
  check(validGame(b.game),'game')
  r.game_id=b.game;r.settings=gameSettings(b.game,b.settings)
  const max=maxSeats(r.game_id,r.settings)
  r.seats=b.seats??max
  check(Number.isInteger(r.seats)&&r.seats>=library[r.game_id].players[0]&&r.seats<=max,'options')
  if(r.game_id==='splendor'){
    const {first,difficulties}=r.settings
    check(typeof first!=='number'||first<=r.seats,'options')
    check(!difficulties||difficulties.length===r.seats,'options')
  }
}
export async function createRoom(pool,engines,user,input) {
  const r={host_id:user.id,game_id:null,seats:null,settings:{}}
  if(input.game){check(Object.hasOwn(engines,input.game),'game');configure(r,input)}
  const secret=await roomSecret(input.password)
  const title=input.title??''
  check(plain(title,32),'title')
  return transaction(pool,async db=>{
    await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[user.id])
    const {count}=await one(db,'SELECT count(*)::int FROM rooms WHERE closed_at IS NULL AND host_id=$1',[user.id])
    check(count<10,'many',429)
    let code
    for(let tries=0;tries<5&&!code;tries++){
      const room=await one(db,`INSERT INTO rooms(code,host_id,title,secret,game_id,seats,settings)
        VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING RETURNING code`,
        [randomCode(),user.id,title.trim(),secret,r.game_id,r.seats,r.settings])
      code=room?.code
    }
    check(code,'many',503)
    await db.query('INSERT INTO room_members(room_code,user_id,mode,seat) VALUES($1,$2,$3,$4)',
      [code,user.id,r.game_id?'seated':'waiting',r.game_id?1:null])
    return {code}
  })
}
async function loadRoom(db,code,lock=false){
  check(validCode(code),'missing',404)
  const r=await one(db,'SELECT * FROM rooms WHERE code=$1 AND closed_at IS NULL'+(lock?' FOR UPDATE':''),[code])
  check(r,'missing',404)
  return r
}
async function save(db,r){
  await db.query(`UPDATE rooms SET host_id=$2,game_id=$3,seats=$4,settings=$5,match_id=$6,
    revision=revision+1,updated_at=now(),closed_at=$7,title=$8,secret=$9 WHERE code=$1`,
    [r.code,r.host_id,r.game_id,r.seats,r.settings,r.match_id,r.closed_at,r.title,r.secret])
}
function emptySeat(r,members){
  for(let i=1;i<=r.seats;i++)if(!members.some(p=>p.seat===i))return i
  return null
}
async function prepareBots(db,r,members,count){
  const pending=[]
  for(let j=0;j<count;j++){
    const seat=emptySeat(r,members)
    check(seat,'occupied',409)
    const p={seat,bot:true,online:true,avatar:(seat+5)%12}
    pending.push(p)
    members.push(p)
  }
  // Name a whole batch before inserting it so one-click fill and adding
  // individual computers use the same roster. Persist late nickname clashes.
  const seated=members.filter(p=>p.seat)
  const previous=new Map(seated.filter(p=>p.bot&&p.id).map(p=>[p,p.name]))
  assignBotNames(r.game_id,seated)
  for(const [p,old] of previous){
    if(old!==p.name)await db.query('UPDATE room_members SET bot_name=$1 WHERE id=$2',[p.name,p.id])
  }
  for(const p of pending){
    const row=await one(db,`INSERT INTO room_members(room_code,mode,seat,bot_name) VALUES($1,'seated',$2,$3) RETURNING *`,
      [r.code,p.seat,p.name])
    Object.assign(p,row)
  }
}
async function setMode(db,p,mode,seat=null){
  await db.query(`UPDATE room_members SET mode=$2,seat=$3,queued_at=CASE WHEN $2='queued' THEN clock_timestamp() END
    WHERE id=$1`,[p.id,mode,seat])
  p.mode=mode;p.seat=seat
}
async function fillQueue(db,r,members,replaceBots=false){
  for(const p of members.filter(m=>m.mode==='queued'&&m.online).sort((a,b)=>a.queued_at-b.queued_at)){
    let seat=emptySeat(r,members)
    if(!seat&&replaceBots){
      const bot=members.find(m=>m.bot)
      if(bot){seat=bot.seat;await remove(db,r,bot,members)}
    }
    if(!seat)return
    await setMode(db,p,'seated',seat)
  }
}
async function remove(db,r,p,members) {
  await db.query('DELETE FROM room_members WHERE id=$1',[p.id])
  members.splice(members.indexOf(p),1)
  if(p.user_id===r.host_id){
    const next=members.find(m=>!m.bot&&m.online)||members.find(m=>!m.bot)
    if(next)r.host_id=next.user_id
    else {
      r.closed_at=new Date();r.secret=null
      await db.query('DELETE FROM room_messages WHERE room_code=$1',[r.code])
      await db.query('DELETE FROM room_members WHERE room_code=$1',[r.code])
    }
  }
}
async function freeSeat(db,engines,r,m,p,now,members) {
  if(m?.status!=='playing'||!p.seat||p.bot)return
  const seat=await player(db,m,{id:p.user_id})
  await change(db,engines,r,m,now,{op:'takeover',seat})
  if(!r.match_id){
    await db.query("DELETE FROM room_members WHERE room_code=$1 AND user_id IS NULL",[r.code])
    for(let i=members.length-1;i>=0;i--)if(members[i].bot)members.splice(i,1)
  }
}
export async function message(db,code,user,text){
  check(plain(text,180)&&text.trim(),'message')
  const latest=await one(db,`INSERT INTO room_messages(room_code,user_id,name,avatar,body)
    VALUES($1,$2,$3,$4,$5) RETURNING id`,[code,user.id,user.name,user.avatar,text.trim()])
  await db.query(`DELETE FROM room_messages WHERE room_code=$1 AND id < (
    SELECT id FROM room_messages WHERE room_code=$1 ORDER BY id DESC OFFSET 59 LIMIT 1)`,[code])
  return latest.id
}
export async function mutateRoom(pool,engines,user,code,b,now=Date.now()){
  // Password verification is intentionally outside the transaction so a
  // failed guess never pins a row lock. Compare the protected value again below.
  let checked
  if(b.op==='join'){
    const room=await loadRoom(pool,code)
    const entry=await one(pool,'SELECT id FROM room_members WHERE room_code=$1 AND user_id=$2',[code,user.id])
    if(entry)return {ok:true}
    await unlock(room.secret,b.password);checked=room.secret
  }
  const secret=b.op==='edit'&&b.password!==undefined?await roomSecret(b.password):undefined
  return transaction(pool,async db=>{
    const r=await loadRoom(db,code,true)
    const members=await getMembers(db,code)
    const me=members.find(p=>p.user_id===user.id)
    const host=user.id===r.host_id
    if(b.op==='join'){
      if(me)return {ok:true}
      check(checked===r.secret,'locked',403)
      check(members.filter(p=>!p.bot).length<r.capacity,'full',409)
      await db.query(`INSERT INTO room_members(room_code,user_id,mode) VALUES($1,$2,$3)`,
        [code,user.id,r.game_id?'watching':'waiting'])
      await save(db,r);return {ok:true}
    }
    check(me,'member',403)
    await db.query('UPDATE room_members SET last_seen=now() WHERE id=$1',[me.id])
    me.online=true
    const m=await getMatch(db,r.match_id)
    const target=members.find(p=>p.id===b.target)
    const requireHost=()=>check(host,'host',403)
    const idle=()=>check(!r.match_id,'active',409)
    const current=()=>check(b.match===r.match_id,'stale',409)
    const fresh=()=>check(b.game===r.game_id,'stale',409)
    switch(b.op) {
      case 'game':{
        requireHost()
        if(m)current()
        if(Object.hasOwn(b,'previous'))check(b.previous===r.game_id,'stale',409)
        check(!m||m.status!=='playing','active',409)
        check(Object.hasOwn(engines,b.game)&&validGame(b.game),'game')
        if(r.game_id===b.game)break
        const initial=!r.game_id
        configure(r,b);r.match_id=null
        await db.query('DELETE FROM room_members WHERE room_code=$1 AND user_id IS NULL',[code])
        // Existing spectators never become players simply because the game changed.
        await db.query(`UPDATE room_members SET seat=NULL,queued_at=NULL,mode=CASE WHEN mode='watching'
          THEN 'watching' ELSE 'waiting' END WHERE room_code=$1`,[code])
        if(initial&&me.mode==='waiting')await setMode(db,me,'seated',1)
        break
      }
      case 'settings':{
        requireHost();idle();fresh();configure(r,b)
        check(members.every(p=>!p.seat||p.seat<=r.seats),'occupied',409)
        await fillQueue(db,r,members);break
      }
      case 'edit':
        requireHost()
        check(plain(b.title,32),'title');r.title=b.title.trim()
        if(secret!==undefined)r.secret=secret
        break
      case 'seat':{
        fresh();idle()
        check(r.game_id,'game')
        const seat=b.seat??emptySeat(r,members)
        check(Number.isInteger(seat)&&seat>0&&seat<=r.seats&&!members.some(p=>p.seat===seat),'occupied',409)
        await setMode(db,me,'seated',seat)
        break
      }
      case 'watch':{
        if(me.seat&&m?.status==='playing'){current();check(b.confirm===true,'confirm');await freeSeat(db,engines,r,m,me,now,members)}
        await setMode(db,me,'watching')
        if(!r.match_id)await fillQueue(db,r,members)
        break
      }
      case 'queue':
        current();check(m&&!me.seat,'active',409)
        if(me.mode!=='queued')await setMode(db,me,'queued')
        break
      case 'bots':{
        requireHost();idle();fresh();check(r.game_id,'game')
        check(Number.isInteger(b.count)&&b.count>=1&&b.count<=r.seats)
        await prepareBots(db,r,members,b.count)
        break
      }
      case 'remove':
        requireHost();idle();check(target&&target!==me,'missing',404)
        await remove(db,r,target,members);await fillQueue(db,r,members);break
      case 'transfer':
        requireHost();check(target&&target.online&&!target.bot,'absent',409)
        r.host_id=target.user_id;break
      case 'claim':
        check(members.find(p=>p.user_id===r.host_id)?.away,'absent',409)
        r.host_id=user.id;break
      case 'takeover':
        requireHost();current();check(m?.status==='playing'&&target?.away&&target.seat&&!target.bot,'absent',409)
        await freeSeat(db,engines,r,m,target,now,members)
        await setMode(db,target,'watching')
        if(!r.match_id)await fillQueue(db,r,members)
        break
      case 'start':
        requireHost();fresh();idle()
        if(b.fill===true)check(r.game_id==='splendor','options')
        await prepareBots(db,r,members,b.fill===true?r.seats-members.filter(p=>p.seat).length:0)
        await start(db,engines,r,members,now);break
      case 'return':
        requireHost();current()
        check(m&&m.status!=='playing','active',409)
        r.match_id=null
        // Waiting humans have priority over AI seats when a match finishes.
        await fillQueue(db,r,members,true)
        break
      case 'stop':
        requireHost();current();check(m?.status==='playing'&&b.confirm===true,'confirm')
        await abort(db,r,m);await fillQueue(db,r,members,true);break
      case 'leave':
        if(me.seat&&m?.status==='playing'){current();check(b.confirm===true,'confirm');await freeSeat(db,engines,r,m,me,now,members)}
        await remove(db,r,me,members)
        if(!r.match_id&&!r.closed_at)await fillQueue(db,r,members)
        break
      case 'chat':
        await message(db,code,user,b.body);break
      case 'turn':{
        current();check(m?.status==='playing','stale',409)
        const seat=await player(db,m,user)
        const {command,data}=b
        check(data&&typeof data==='object'&&!Array.isArray(data))
        check(['act','play','action','dirty'].includes(command))
        await change(db,engines,r,m,now,{seat,op:command,data})
        if(command!=='dirty')await save(db,r)
        return engines[m.game_id].view(m.state,seat,now)
      }
      default:check(false)
    }
    await save(db,r)
    return {ok:true}
  })
}
export async function readRoom(pool,engines,user,code,since) {
  check(validCode(code),'missing',404)
  // A poll must see the lineup, match and room revision at the same instant.
  // Returning to the lobby can seat a spectator while we are reading.
  let heartbeat
  const view=await transaction(pool,async db=>{
    const r=await one(db,`SELECT r.*,p.id member_id,p.last_seen<now()-interval '13 seconds' AS due
      FROM rooms r LEFT JOIN room_members p ON p.room_code=r.code AND p.user_id=$2
      WHERE r.code=$1 AND r.closed_at IS NULL`,[code,user.id])
    check(r,'missing',404)
    if(!r.member_id)return {preview:true,code,locked:!!r.secret,game:r.secret?null:r.game_id}
    if(r.due)heartbeat=r.member_id
    if(since===r.revision)return {unchanged:true,revision:r.revision}
    return roomView(db,engines,user,r)
  },{readSnapshot:true})
  if(heartbeat)await pool.query(`UPDATE room_members SET last_seen=now()
    WHERE id=$1 AND last_seen<now()-interval '13 seconds'`,[heartbeat])
  return view
}
async function roomView(db,engines,user,r){
  const {code}=r
  const members=await getMembers(db,code)
  const me=members.find(p=>p.user_id===user.id)
  check(me,'member',403)
  me.online=true;me.away=false
  const m=await getMatch(db,r.match_id)
  const game=r.game_id
  if(game&&!m)assignBotNames(game,members.filter(p=>p.seat))
  const count=members.filter(p=>p.seat).length
  const rules=game?seatRules(library[game],count,r.seats,m?.status):null
  const messages=(await rows(db,`SELECT id,name,avatar,body,user_id=$2 mine FROM room_messages
    WHERE room_code=$1 ORDER BY id DESC LIMIT 60`,[code,user.id])).reverse()
  const match=m?{id:m.id,status:m.status,seq:m.seq,started:m.started_at,participant:!!me.seat,
    watch:engines[m.game_id].watch(m.state)}:null
  if(m?.status==='finished')match.results=await rows(db,`SELECT name,score,won,place,avatar,took_over,user_id IS NULL AS bot FROM match_players
    WHERE match_id=$1 ORDER BY place,seat`,[m.id])
  return {code,revision:r.revision,title:r.title,locked:!!r.secret,host:r.host_id,game,capacity:r.capacity,
    seats:r.seats,rules,settings:r.settings,me:me.id,members,messages,match,available:Object.keys(engines)}
}
export async function processTick(pool,engines,code,now,queue,expectedMatch) {
  const advance=prepared=>transaction(pool,async db=>{
    const clock=now??Date.now()
    const lock=prepared?'FOR UPDATE':'FOR UPDATE SKIP LOCKED'
    const r=await one(db,'SELECT * FROM rooms WHERE code=$1 AND closed_at IS NULL '+lock,[code])
    if(!r?.match_id||(expectedMatch&&expectedMatch!==r.match_id))return
    const m=await getMatch(db,r.match_id)
    if(!m?.next_at||m.next_at.getTime()>clock||m.status!=='playing')return
    if(prepared){
      // The host may have stopped the match, restarted, or replaced a player.
      if(m.id!==prepared.id||m.seq!==prepared.seq)return
    }else if(engines[m.game_id]?.needsSearch?.(m.state)){
      if(queue){queue.set(m.id,code);return}
      return m
    }
    await change(db,engines,r,m,clock,{op:'clock',decision:prepared?.decision})
    await save(db,r)
    return true
  })
  const m=await advance()
  if(!m?.state)return m
  // No row lock or database connection is held while the worker thinks.
  const decision=await engines[m.game_id].search(m.state)
  return advance({id:m.id,seq:m.seq,decision})
}
export function scheduler(pool,engines){
  let running=false,n=0,searching=false,closed=false
  // Keep one slot for expensive searches on the shared host. Queue identifiers
  // only, so a replacement match in the same room can still run its timers.
  const waiting=new Map()
  async function progress(code,queue,match){
    try{await processTick(pool,engines,code,undefined,queue,match)}
    catch(err){
      console.error('Cannot progress table',err.code||err.message)
      await pool.query(`UPDATE matches SET next_at=now()+interval '15 seconds' WHERE room_code=$1 AND next_at<=now()`,[code])
    }
  }
  async function drain(){
    if(searching)return
    searching=true
    try{
      for(const [id,code] of waiting){
        if(closed)break
        try{await progress(code,null,id)}finally{waiting.delete(id)}
      }
    }finally{searching=false}
  }
  const timer=setInterval(async()=>{
    if(running)return
    running=true
    try{
      const rooms=await rows(pool,`SELECT room_code FROM matches WHERE next_at<=now()
        AND NOT(id=ANY($1::uuid[])) ORDER BY next_at LIMIT 12`,[[...waiting.keys()]])
      for(const {room_code:code} of rooms)await progress(code,waiting)
      if(waiting.size)drain().catch(err=>console.error('Search queue failure',err.code))
      if(++n%240===0)await housekeeping(pool)
    }catch(err){console.error('Clock failure',err.code)}finally{running=false}
  },400)
  timer.unref()
  return ()=>{closed=true;clearInterval(timer)}
}
export async function housekeeping(pool) {
  await pool.query('DELETE FROM sessions WHERE expires_at<now()')
  const rooms=await rows(pool,`SELECT code FROM rooms WHERE closed_at IS NULL AND updated_at<now()-interval '24 hours'
    AND NOT EXISTS(SELECT FROM room_members WHERE room_code=code AND user_id IS NOT NULL
      AND last_seen>now()-interval '24 hours') LIMIT 30`)
  for(const {code} of rooms)await transaction(pool,async db=>{
    const r=await one(db,`SELECT * FROM rooms WHERE code=$1 AND closed_at IS NULL AND updated_at<now()-interval '24 hours'
      AND NOT EXISTS(SELECT FROM room_members WHERE room_code=$1 AND user_id IS NOT NULL
      AND last_seen>now()-interval '24 hours') FOR UPDATE SKIP LOCKED`,[code])
    if(!r)return
    if(r.match_id)await abort(db,r,await getMatch(db,r.match_id))
    r.closed_at=new Date();r.secret=null
    await db.query('DELETE FROM room_members WHERE room_code=$1',[code])
    await db.query('DELETE FROM room_messages WHERE room_code=$1',[code])
    await save(db,r)
  })
}
