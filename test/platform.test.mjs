import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import pg from 'pg'
import {createPool,one} from '../server/db.mjs'
import {migrate} from '../server/migrate.mjs'
import {seatRules,gameSettings,maxSeats,library,loadGames} from '../server/engines.mjs'
import {guest,me,past,editProfile,friendship,leaderboard} from '../server/players.mjs'
import {createRoom,readRoom,mutateRoom,processTick,housekeeping} from '../server/rooms.mjs'
import {getMatch,board,distinctNames} from '../server/matches.mjs'
import {diff,patch,replay,restore,recordable,canonical} from '../server/history.mjs'
import {sharedReplay} from '../server/shared-replay.mjs'
import {app} from '../server/http.mjs'
import {assignBotNames,displayBoard,displayRoster,merchantIds,merchantName} from '../dist/room/bot-names.js'

test('one table cap, legal player counts, late entry policy and variants',()=>{
  const rules=seatRules(library.ninja,3,11)
  assert.equal(rules.canStart,false)
  assert.equal(rules.min,2)
  assert.equal(rules.next,4)
  assert.equal(seatRules(library.ninja,4,8).canStart,true)
  const poker={players:[2,3,4,5,6,7,8],joinAt:'hand'}
  assert.equal(seatRules(poker,4,8).canStart,true)
  assert.equal(seatRules(poker,4,8,'playing').canSit,false)
  assert.equal(seatRules(poker,4,8,'playing','hand').canSit,true)
  assert.equal(seatRules(poker,8,8,'playing','hand').canSit,false)
  assert.equal(seatRules(library.splendor,2,4,'playing','hand').canSit,false)
  assert.equal(maxSeats('tide',gameSettings('tide',{format:'both'})),8)
  assert.equal(maxSeats('tide',gameSettings('tide')),6)
  assert.throws(()=>gameSettings('tide',{format:'oops'}),/options/)
  assert.throws(()=>gameSettings('rummy',{rounds:80}),/options/)
})
test('replays preserve nested edits, deletion, truncation and explicit nulls',()=>{
  const a={x:[1,null,2,{y:4,b:4}],z:'bye',t:[2,4,5]}
  const b={x:[null,null,4,{y:4,c:[8]},true],t:[2],v:null}
  assert.deepEqual(patch(structuredClone(a),diff(a,b)),b)
  assert.deepEqual(patch(structuredClone(b),diff(b,a)),a)
  assert.throws(()=>patch({},[[['__proto__','x'],1]]))
  assert.deepEqual(recordable({draft:[1],dirty:true,draftSeq:2,normal:3}),{normal:3})
})
test('equal names can still be identified in every engine',()=>{
  const seats=Array.from({length:11},()=>({name:'ABCDEFGHIJKL'}))
  const names=distinctNames(seats).map(x=>x.name)
  assert.equal(new Set(names).size,11)
  assert(names.every(n=>[...n].length<=12))
})

test('every game has its own bilingual bot roster, including full tables and human name collisions',()=>{
  const openings={
    splendor:[['伊莎贝拉','马尔科','萨菲雅'],['Isabella','Marco','Safiya']],
    ninja:[['月影','千鸟','雾隐'],['Moonshadow','Plover','Mist']],
    incan:[['松露','羽毛','山雀'],['Truffle','Feather','Finch']],
    tide:[['海岬','远帆','灯塔'],['Cape','Sail','Beacon']],
    rummy:[['小岚','阿洛','青禾'],['Lan','Alo','Qing']],
    wonders:[['阿基米德','希帕提娅','欧几里得'],['Archimedes','Hypatia','Euclid']]
  }
  for(const [game,info] of Object.entries(library)){
    const [zh,en]=openings[game]
    const size=info.players.at(-1)
    const group=Array.from({length:size},(_,i)=>({name:'',bot:true,seat:i+1}))
    group[0]={name:'Player',bot:false,seat:1}
    assignBotNames(game,group)
    assert.deepEqual(group.slice(1,4).map(p=>p.name),zh)
    const translated=structuredClone(group)
    displayRoster(game,translated,'en')
    assert.deepEqual(translated.slice(1,4).map(p=>p.name),en)
    for(const humanName of [zh[0],en[0].toUpperCase(),'AI 2']){
      const occupied=structuredClone(group)
      occupied[0].name=humanName
      assignBotNames(game,occupied)
      for(const lang of ['zh','en']){
        const displayed=structuredClone(occupied)
        displayRoster(game,displayed,lang)
        assert.equal(displayed[0].name,humanName)
        assert.equal(new Set(displayed.map(p=>p.name.toLowerCase())).size,size)
        assert(displayed.slice(1).every(p=>p.name&&!/^AI \d+$/.test(p.name)&&[...p.name].length<=12))
      }
    }
  }
})

test('legacy merchant numbers and reserved names are localized only for machine seats',()=>{
  const players=[{name:'AI 1',ai:true},{name:'AI 2',ai:false},{name:'AI 3',ai:true},{name:'AI 4',ai:true}]
  const ids=merchantIds(players)
  assert.deepEqual(ids.map(i=>merchantName(i,'en')),['Isabella',undefined,'Marco','Safiya'])
  const f=displayBoard('splendor',structuredClone({players,game:{players}}),'zh')
  assert.deepEqual(f.game.players.map(p=>p.name),['伊莎贝拉','AI 2','马尔科','萨菲雅'])
  assert.deepEqual(f.players.map(p=>p.name),f.game.players.map(p=>p.name))
  const taken=[{name:'马尔科',ai:true,took_over:true},{name:'萨菲雅',ai:true}]
  const b=displayBoard('splendor',{players:taken,game:{players:structuredClone(taken)}},'en')
  assert.deepEqual(b.game.players.map(p=>p.name),['马尔科','Safiya'])
  assert.deepEqual(displayBoard('splendor',{unchanged:true},'en'),{unchanged:true})
})

const run=process.env.CLUB_TEST_DATABASE==='1'
const integration=(name,fn)=>test(name,{skip:!run,timeout:240_000},fn)
let admin,pool,engines
const schema='club_test_'+randomBytes(9).toString('hex')
before(async()=>{
  if(!run)return
  engines=await loadGames()
  assert.equal(Object.keys(engines).length,6)
  admin=createPool()
  await admin.query('CREATE SCHEMA '+schema)
  pool=new pg.Pool({max:5,connectionString:process.env.DATABASE_URL||undefined,options:'-c search_path='+schema})
  assert.equal((await one(pool,'SELECT current_schema() s')).s,schema)
  await migrate(pool);await migrate(pool)
})
after(async()=>{
  if(!run)return
  await pool?.end()
  if(admin){await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');await admin.end()}
})
const user=async name=>(await guest(pool,{name})).user
const create=async(who,options={})=>(await createRoom(pool,engines,who,options)).code
const room=(who,code,op,extra={},now)=>mutateRoom(pool,engines,who,code,{op,...extra},now)
const get=(who,code)=>readRoom(pool,engines,who,code,0)
const actor=(r,u)=>r.members.find(m=>m.user_id===u.id)
integration('join before selecting, password check, racing seats, watching and stable switch',async()=>{
  const [a,b,c]=await Promise.all(['A','B','C'].map(user))
  const code=await create(a,{password:'hello',title:'围炉'})
  assert.deepEqual(await get(b,code),{code,preview:true,locked:true,game:null})
  await assert.rejects(room(c,code,'join',{password:'bad!'}),/locked/)
  await Promise.all([b,c].map(p=>room(p,code,'join',{password:'hello'})))
  const game='splendor'
  await assert.rejects(room(c,code,'game',{game}),/host/)
  await room(a,code,'game',{game})
  const race=await Promise.allSettled([b,c].map(p=>room(p,code,'seat',{game,seat:2})))
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1)
  const r=await get(a,code)
  const seated=actor(r,b).seat?b:c
  const viewer=seated===b?c:b
  assert.equal(r.capacity,20);assert.equal(r.seats,4);assert.equal(r.rules.min,2)
  await room(viewer,code,'watch')
  await room(a,code,'start',{game})
  const live=await get(viewer,code),id=live.match.id
  assert.deepEqual(await sharedReplay(pool,id,a),{shared:false})
  assert.equal(live.match.participant,false)
  await assert.rejects(room(viewer,code,'seat',{game}),/active/)
  await assert.rejects(board(pool,engines,viewer,id),/watch/)
  await assert.rejects(room(viewer,code,'turn',{match:id,command:'action',data:{}}),/watch/)
  await assert.rejects(room(a,code,'game',{match:id,game:'wonders'}),/active/)
  await room(viewer,code,'queue',{match:id})
  await room(a,code,'stop',{match:id,confirm:true})
  const after=await get(a,code)
  assert.equal(actor(after,viewer).seat,3)
  await room(viewer,code,'watch')
  await room(a,code,'chat',{body:'Same table. 新游戏'})
  await room(a,code,'game',{game:'ninja'})
  const switched=await get(a,code)
  assert.equal(switched.code,code)
  assert.equal(switched.messages[0].body,'Same table. 新游戏')
  assert.equal(switched.members.length,3)
  assert.equal(switched.members.filter(x=>x.seat).length,0)
  assert.equal(actor(switched,viewer).mode,'watching')
  assert.equal((await past(pool,a,{}))[0].status,'aborted')
  assert.deepEqual(await sharedReplay(pool,id),{shared:false})
  await assert.rejects(replay(pool,engines,viewer,id,0),/missing/)
  assert.equal((await me(pool,a)).stats.length,0)
  await friendship(pool,a,{other:b.id})
  assert(!(await me(pool,a)).friends[0].accepted)
  await friendship(pool,b,{other:a.id})
  assert((await me(pool,a)).friends[0].accepted)
  await room(a,code,'leave')
  assert((await get(b,code)).host!==a.id)
})
integration('the last active human aborts safely, both guests and credentials expire independently',async()=>{
  const a=await user('A'),b=await user('B')
  const game='splendor',code=await create(a,{game})
  await room(b,code,'join')
  await room(a,code,'bots',{game,count:1})
  await room(a,code,'start',{game})
  const match=(await get(a,code)).match.id
  await room(a,code,'watch',{match,confirm:true})
  const watched=await get(a,code)
  assert(!watched.match&&!actor(watched,a).seat)
  await pool.query("UPDATE rooms SET updated_at=now()-interval '25 hours' WHERE code=$1",[code])
  await housekeeping(pool)
  assert((await get(b,code)).code===code)
  await pool.query("UPDATE room_members SET last_seen=now()-interval '25 hours' WHERE room_code=$1",[code])
  await housekeeping(pool)
  await assert.rejects(get(a,code),/missing/)
})
async function humanMove(id,s){
  const load=key=>import(pathToFileURL(join(engines[id].root,key)).href)
  const {version,game:g}=s
  const frame=engines[id].view(s,0,Date.now())
  if(id==='ninja'){
    const {chooseAction}=await load('bot.js')
    assert(frame.game.actions.length)
    return ['act',chooseAction(frame.game)]
  }
  if(id==='rummy'){
    const {chooseMove}=await load('bot.js')
    return ['action',{version,action:g.over?{type:'next'}:chooseMove(g)}]
  }
  if(id==='splendor')return ['action',{version,action:(await load('engine.js')).chooseAI(g)}]
  if(id==='wonders')return ['act',{version,action:(await load('bot.js')).default.choose(frame.game)}]
  if(id==='tide')return ['play',{step:version,move:(await load('bot.mjs')).choose(frame)||frame.moves.find(x=>!['give','show'].includes(x.op))}]
  if(id==='incan')return ['action',{ballotId:s.ballot,action:'vote',choice:version%3?'A':'B'}]
}
function verifyPublic(id,watch,personal){
  assert.equal(watch.rows.length,library[id].players[0])
  for(const key of ['deck','hand','banked','self','secrets','token','dirty','draft','seed','identity','receipts','options','choices','user_id','rack','moves']){
    assert(!JSON.stringify(watch).includes('"'+key+'":'),key+' leaked in '+id)
  }
  assert(!JSON.stringify(personal).includes('"user_id":'))
  if(id==='splendor'){
    assert(personal.game.decks.flat().every(x=>x===null))
    for(const p of personal.game.players.slice(1))assert(p.reserved.every(c=>Object.keys(c).length===1))
  }
  if(id==='rummy')assert(personal.game.players.slice(1).every(p=>!p.rack.length))
  if(id==='incan'&&watch.stage==='choosing')assert(watch.rows.every(x=>x.choice===null))
  if(id==='wonders')assert(personal.game.players.every(p=>p.hand===undefined))
}
for(const game of ['incan','tide','wonders','ninja','splendor','rummy'])integration(game+' completes with bots, restores every recorded step and respects visibility',async t=>{
  const a=await user('Oak'),v=await user('Spectator')
  const code=await create(a,{game})
  await room(v,code,'join')
  const cap=library[game].players[0]
  await room(a,code,'bots',{count:cap-1,game})
  const seats=(await get(a,code)).members.filter(p=>p.seat).sort((a,b)=>a.seat-b.seat)
  const names=seats.map(p=>p.name)
  assert(names.slice(1).every(name=>!/^AI \d+$/.test(name)))
  let now=Date.now()
  await room(a,code,'start',{game},now)
  const match=(await get(a,code)).match.id
  await room(v,code,'queue',{match})
  assert.deepEqual((await get(v,code)).match.watch.rows.map(p=>p.name),names)
  const opening=await board(pool,engines,a,match)
  const players=game==='rummy'?opening.seats:opening.players
  assert.deepEqual(players.map(p=>p.name).sort(),names.slice().sort())
  await assert.rejects(replay(pool,engines,a,match,0),/missing/)
  await assert.rejects(room(v,code,'seat',{game}),/active/)
  const captures=[]
  for(let turn=0;turn<1100;turn++){
    const m=await getMatch(pool,match)
    assert.equal(m.seq,turn)
    const s=m.state
    captures.push(recordable(s))
    verifyPublic(game,engines[game].watch(s),engines[game].view(s,0,now))
    if(m.status==='finished')break
    if(s.next&&!(game==='rummy'&&s.game.turn===0)){
      now=s.next+1
      assert(await processTick(pool,engines,code,now))
    }else{
      const [command,data]=await humanMove(game,s)
      await room(a,code,'turn',{match,command,data},now+=5)
    }
  }
  const end=await get(a,code)
  assert.equal(end.match.status,'finished')
  assert.equal(end.match.results.length,cap)
  assert(end.match.results.some(x=>x.won))
  const last=await replay(pool,engines,a,match,end.match.seq,true)
  assert.equal(last.timeline.length,captures.length)
  assert.deepEqual(last.watch.rows.map(p=>p.name),names)
  assert.deepEqual(end.match.results.filter(p=>p.bot).map(p=>p.name).sort(),names.slice(1).sort())
  assert.deepEqual((await past(pool,a,{}))[0].roster.map(p=>p.name),names)
  for(const e of last.timeline)if(e.actor!=null)assert.equal(e.name,names[e.actor])
  await assert.rejects(replay(pool,engines,v,match,0),/missing/)
  const shared=await sharedReplay(pool,match)
  if(game!=='splendor')assert.deepEqual(shared,{shared:false})
  else{
    assert.equal(shared.frames.length,captures.length)
    assert.equal(shared.participant,false)
    assert.equal((await sharedReplay(pool,match,a)).participant,true)
    for(const [i,{game:g}] of captures.entries()){
      const f=shared.frames[i]
      assert.equal(f.turn,g.turn)
      assert.equal(f.round,g.round)
      assert.equal(f.move.type,i?g.log.at(-1).action.type:'start')
      assert.deepEqual(f.winners,g.winners)
      assert.deepEqual(f.bank,g.bank)
      assert.deepEqual(f.nobles,g.nobles.map(x=>x.id))
      assert.deepEqual(f.market,g.market.map(row=>row.map(c=>c?.id??null)))
      assert.deepEqual(f.decks,g.decks.map(row=>row.map(c=>c.id).reverse()))
      for(const [seat,p] of g.players.entries()){
        for(const key of ['gems','bonus','score'])assert.deepEqual(f.players[seat][key],p[key])
        for(const key of ['reserved','cards','nobles'])assert.deepEqual(f.players[seat][key],p[key].map(c=>c.id))
      }
    }
  }
  for(const [i,state] of captures.entries()){
    assert.deepEqual(await restore(pool,match,i),state)
  }
  const stats=await me(pool,a)
  assert(stats.awards.find(x=>x.id==='first').won_at)
  assert.equal(stats.stats[0].games,1)
  assert.equal((await leaderboard(pool,a,{game,opponents:'bot'})).length,0)
  await editProfile(pool,a,{name:a.name,avatar:a.avatar,public_scores:true})
  assert.equal((await leaderboard(pool,a,{game,period:'month',opponents:'bot'})).length,1)
  assert.equal((await leaderboard(pool,a,{game,opponents:'human'})).length,0)
  await room(a,code,'return',{match})
  assert(actor(await get(a,code),v).seat)
  t.diagnostic(game+' '+captures.length+' replay frames verified')
})

integration('two queued people fill one empty place and one AI place without displacing a person',async()=>{
  const [a,b,c,d]=await Promise.all(['Host','B','C','D'].map(user))
  const game='splendor',code=await create(a,{game})
  for(const u of [b,c,d])await room(u,code,'join')
  await room(b,code,'seat',{game})
  await room(a,code,'bots',{game,count:1})
  await room(a,code,'start',{game})
  const {id:match}= (await get(a,code)).match
  for(const u of [c,d])await room(u,code,'queue',{match})
  await room(a,code,'stop',{match,confirm:true})
  const r=await get(a,code)
  assert.equal(r.members.length,4)
  assert.deepEqual([a,b,c,d].map(u=>actor(r,u).seat),[1,2,4,3])
  await assert.rejects(room(a,code,'game',{game:'ninja',previous:'incan'}),/stale/)
})
integration('lost seat cannot see a bot’s new cards in a replay or send a stale move',async()=>{
  const [a,b]=await Promise.all(['A','B'].map(user))
  const game='splendor',code=await create(a,{game})
  await room(b,code,'join')
  await room(b,code,'seat',{game})
  await room(a,code,'start',{game})
  const {id:match}=(await get(a,code)).match
  await room(a,code,'watch',{match,confirm:true})
  await assert.rejects(board(pool,engines,a,match),/watch/)
  await assert.rejects(room(a,code,'turn',{match,command:'action',data:{}}),/watch/)
  const m=await getMatch(pool,match)
  assert(await processTick(pool,engines,code,m.state.next+1))
  await room(a,code,'stop',{match,confirm:true})
  const partial=await replay(pool,engines,a,match,0,true)
  assert.equal(partial.info.seq,0)
  assert.equal(partial.timeline.length,1)
  await assert.rejects(replay(pool,engines,a,match,2))
  assert((await replay(pool,engines,b,match,2,true)).info.seq>1)
})
integration('room capacity counts people, seats count players, observers can host and invite',async()=>{
  const a=await user('Viewer')
  const game='ninja',code=await create(a,{game})
  await room(a,code,'watch')
  const people=await Promise.all(Array.from({length:20},(_,i)=>user('P'+i)))
  for(const p of people.slice(0,19))await room(p,code,'join')
  await room(people[0],code,'seat',{game})
  await room(a,code,'bots',{game,count:2})
  const state=await get(a,code)
  assert.equal(state.members.length,22)
  assert.equal(state.rules.canStart,false)
  await assert.rejects(room(people.at(-1),code,'join'),/full/)
  await assert.rejects(room(a,code,'start',{game}),/count/)
  await room(a,code,'bots',{game,count:1})
  await room(a,code,'start',{game})
  const {match}=await get(a,code)
  assert(!match.participant)
  await assert.rejects(board(pool,engines,a,match.id),/watch/)
  await room(a,code,'stop',{match:match.id,confirm:true})
})

integration('a late spectator never sees the previous match with a seat from the next lineup',async()=>{
  const a=await user('Host'),b=await user('Next')
  const game='splendor',code=await create(a,{game,seats:2})
  await room(a,code,'bots',{game,count:1})
  await room(b,code,'join')
  await room(a,code,'start',{game})
  const match=(await get(a,code)).match.id
  await room(b,code,'queue',{match})
  // Finish on a different connection after the poll reads its first row,
  // before it has had a chance to fetch the members or the game state.
  let finished=false
  const intercept=conn=>async (sql,params)=>{
    const response=await conn.query(sql,params)
    if(!finished&&response.rows[0]?.match_id===match){
      finished=true
      await room(a,code,'stop',{match,confirm:true})
    }
    return response
  }
  const reads={query:intercept(pool),connect:async()=>{
    const conn=await pool.connect()
    return {query:intercept(conn),release:()=>conn.release()}
  }}
  const before=await readRoom(reads,engines,b,code,0)
  assert(finished)
  assert.equal(before.match.status,'playing')
  assert.equal(before.match.participant,false)
  assert.equal(actor(before,b).mode,'queued')
  const after=await readRoom(pool,engines,b,code,before.revision)
  assert.equal(after.match,null)
  assert.equal(actor(after,b).mode,'seated')
  assert(after.revision>before.revision)
})

test('rummy defaults to 90 seconds with optional hints and rejects unsupported settings',()=>{
  assert.deepEqual(gameSettings('rummy'),{rounds:1,turnSeconds:90,hints:true})
  for(const settings of [{turnSeconds:30},{turnSeconds:'90'},{hints:1},{turnSeconds:null}])
    assert.throws(()=>gameSettings('rummy',settings),/options/)
})

integration('rummy settings are host-only, locked at start and persisted across both seats',async()=>{
  const [a,b]=await Promise.all(['A','B'].map(user))
  const game='rummy',code=await create(a,{game,settings:{turnSeconds:150}})
  await room(b,code,'join')
  await room(b,code,'seat',{game,seat:2})
  assert.equal((await get(b,code)).settings.turnSeconds,150)
  const opts={game,settings:{rounds:2,turnSeconds:0,hints:false}}
  await assert.rejects(room(b,code,'settings',opts),/host/)
  await room(a,code,'settings',opts)
  assert.deepEqual((await get(b,code)).settings,opts.settings)
  await room(a,code,'start',{game})
  const id=(await get(a,code)).match.id
  await assert.rejects(room(a,code,'settings',{game,match:id,settings:{turnSeconds:60}}),/active/)
  for(const who of [a,b]){
    const view=await board(pool,engines,who,id)
    assert.equal(view.hints,false)
    assert.equal(view.turnSeconds,0)
    assert.equal(view.deadline,0)
  }
  const state=(await getMatch(pool,id)).state
  assert.equal(state.next,null)
  const active=[a,b][state.game.turn], other=active===a?b:a
  const table=[[state.game.players[state.game.turn].rack[0]]]
  const now=Date.now()+600_000
  await room(active,code,'turn',{match:id,command:'dirty',data:{version:state.version,seq:1,dirty:true,table}},now)
  assert.deepEqual((await board(pool,engines,active,id)).draft,table)
  assert.equal('draft' in await board(pool,engines,other,id),false)
  await room(active,code,'leave',{match:id,confirm:true},now)
  assert(await processTick(pool,engines,code,now+2400))
  const resumed=await board(pool,engines,other,id)
  assert.equal(resumed.game.turn,resumed.me)
  assert.equal(resumed.deadline,0)
})

test('Splendor supports four levels, keeps legacy defaults and validates seat choices',()=>{
  assert.deepEqual(gameSettings('splendor'),{difficulty:'normal',first:'first'})
  for(const difficulty of ['easy','normal','hard','master']){
    const settings={difficulty,first:'random'}
    assert.deepEqual(gameSettings('splendor',settings),settings)
  }
  for(const settings of [{difficulty:'expert'},{first:0},{first:5},{first:'2'},
    {difficulties:'master'},{difficulties:[null,'unknown']},{difficulties:[null,1]},
    {difficulties:[null,'easy','normal','hard','master']}])
    assert.throws(()=>gameSettings('splendor',settings),/options/)
})

integration('Splendor fills bots atomically, runs the original Master worker and replays mixed levels',async()=>{
  const [a,b]=await Promise.all(['Ruby','Onyx'].map(user))
  const game='splendor',code=await create(a,{game,settings:{difficulty:'master'}})
  const settings={difficulty:'master',first:2,difficulties:[null,null,'hard','easy']}
  await room(b,code,'join')
  await assert.rejects(room(b,code,'settings',{game,settings}),/host/)
  await assert.rejects(room(b,code,'start',{game,fill:true}),/host/)
  await assert.rejects(room(a,code,'settings',{game,settings,seats:3}),/options/)
  await assert.rejects(room(a,code,'settings',{game,seats:2,settings:{first:3}}),/options/)
  await room(a,code,'settings',{game,settings})
  await room(a,code,'watch')
  await assert.rejects(room(a,code,'start',{game,fill:true}),/absent/)
  assert.equal((await get(a,code)).members.filter(p=>p.bot).length,0)
  await room(a,code,'seat',{game,seat:1})
  await room(a,code,'start',{game,fill:true})
  const id=(await get(a,code)).match.id
  await assert.rejects(room(a,code,'settings',{game,settings:{difficulty:'easy'}}),/active/)
  const start=await board(pool,engines,a,id)
  assert.equal(start.game.firstPlayer,1)
  assert.deepEqual(start.players.map(p=>p.difficulty),[undefined,'master','hard','easy'])
  assert.deepEqual(start.players.map(p=>p.name),['Ruby','伊莎贝拉','马尔科','萨菲雅'])
  assert.deepEqual(start.game.players.map(p=>p.difficulty),start.players.map(p=>p.difficulty))
  const engine=engines.splendor,load=file=>import(pathToFileURL(join(engine.root,file)))
  const {DIFFICULTIES}=await load('rules.js')
  const {levels}=await import('../dist/room/splendor-options.js')
  assert.deepEqual(levels,DIFFICULTIES)
  const initial=(await getMatch(pool,id)).state
  const now=initial.next
  const queue=new Map()
  await processTick(pool,engines,code,now,queue)
  assert.deepEqual([...queue],[[id,code]])
  assert.equal((await get(b,code)).match.watch.rows[1].difficulty,'master')
  assert.equal((await getMatch(pool,id)).seq,0)
  let picked
  const checked={...engines,splendor:{...engine,search:async s=>{
    await room(b,code,'chat',{body:'Ready'})
    return picked=await engine.search(s)
  }}}
  assert(await processTick(pool,checked,code,now))
  assert(picked,'Master must return a move without falling back to Hard')
  const next=await getMatch(pool,id)
  assert.equal(next.state.game.masterPlayed,true)
  assert.equal(next.state.game.turn,2)
  assert.equal(next.state.next,now+2050)
  const {applyAction}=await load('rules.js')
  assert.deepEqual(next.state.game,canonical(applyAction(initial.game,picked)))
  assert.equal(await processTick(pool,engines,code,now+10),undefined)
  await room(a,code,'stop',{match:id,confirm:true})
  const frame=(await replay(pool,engines,a,id,1)).frame
  assert.equal(frame.game.masterPlayed,true)
  assert.deepEqual(frame.players,start.players)
  assert.deepEqual((await get(a,code)).settings,settings)
  await room(a,code,'start',{game})
  const nextId=(await get(a,code)).match.id
  assert.deepEqual((await board(pool,engines,a,nextId)).players,start.players)
  await room(a,code,'stop',{match:nextId,confirm:true})
})

integration('Splendor handles gaps and discards Master decisions after stop and restart',async()=>{
  const game='splendor',a=await user('Topaz')
  const code=await create(a,{game,settings:{first:3,difficulties:[null,'easy','master','hard']}})
  await room(a,code,'bots',{game,count:3})
  const seat2=(await get(a,code)).members.find(p=>p.seat===2)
  await room(a,code,'remove',{target:seat2.id})
  await room(a,code,'start',{game})
  const match=(await get(a,code)).match.id
  const view=await board(pool,engines,a,match)
  assert.deepEqual(view.players.map(p=>p.difficulty),[undefined,'master','hard'])
  assert.equal(view.game.firstPlayer,1)
  const now=(await getMatch(pool,match)).state.next+100
  let newId
  const other={...engines,splendor:{...engines.splendor,search:async()=>{
    await room(a,code,'stop',{match,confirm:true})
    await room(a,code,'settings',{game,settings:{first:2}})
    await assert.rejects(room(a,code,'start',{game}),/firstSeat/)
    await room(a,code,'start',{game,fill:true},now-4000)
    newId=(await get(a,code)).match.id
    return {type:'take',gems:[1,1,1,0,0]}
  }}}
  assert.equal(await processTick(pool,other,code,now),undefined)
  assert(newId&&newId!==match)
  const next=await getMatch(pool,newId)
  assert.equal(next.state.game.log.length,0)
  assert.equal(next.seq,0)
  await room(a,code,'stop',{match:newId,confirm:true})
})

integration('only completed Splendor links expose all cards without names, room metadata or a guest session',async t=>{
  const game='splendor',credential=await guest(pool,{name:'PrivateHost'}),a=credential.user
  const b=await user('PrivatePeer'),code=await create(a,{game,title:'DoNotDisclose',password:'hidden'})
  await room(b,code,'join',{password:'hidden'})
  await room(b,code,'seat',{game,seat:2})
  await room(a,code,'chat',{body:'SecretMessage'})
  await room(a,code,'start',{game,fill:true})
  const match=(await get(a,code)).match.id
  const server=app({pool,engines,origin:'http://localhost',local:true})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>new Promise(resolve=>server.close(resolve)))
  const request=(path,headers)=>fetch('http://127.0.0.1:'+server.address().port+'/club-api/'+path,{headers})
  const path='shared-replay?id='+match
  const cookie={cookie:'club-local='+credential.key}
  assert.deepEqual(await (await request(path+'&status=finished&game=splendor',cookie)).json(),{shared:false})
  assert.equal((await request('shared-replay?id=invalid')).status,400)
  assert.deepEqual(await (await request('shared-replay?id=00000000-0000-4000-8000-000000000000')).json(),{shared:false})
  const first=await getMatch(pool,match)
  const top=first.state.game.decks[0].at(-1).id
  await room(a,code,'turn',{match,command:'action',data:{version:first.state.version,action:{type:'reserve',level:1}}})
  await room(b,code,'watch',{match,confirm:true})
  let now=Date.now()
  for(let i=0;i<400;i++){
    const m=await getMatch(pool,match)
    if(m.status==='finished')break
    if(m.state.next)await processTick(pool,engines,code,now=m.state.next+1)
    else{
      const [command,data]=await humanMove(game,m.state)
      await room(a,code,'turn',{match,command,data},now+=5)
    }
  }
  await room(a,code,'return',{match})
  await room(a,code,'game',{game:'ninja'})
  const guests=async()=>one(pool,'SELECT count(*) FROM sessions')
  const before=await guests()
  const response=await request(path)
  assert.equal(response.status,200)
  assert.equal(response.headers.get('set-cookie'),null)
  assert.match(response.headers.get('cache-control'),/no-store/)
  const data=await response.json()
  assert.equal(data.shared,true)
  assert.equal(data.participant,false)
  assert.equal(data.frames[0].decks[0][0],top)
  assert.equal(data.frames[1].move.card,top)
  assert.equal(data.frames[1].move.blind,true)
  assert.deepEqual(data.frames[1].players[0].reserved,[top])
  assert.equal(data.frames[2].move.type,'takeover')
  assert.equal(data.frames[2].players[1].ai,true)
  assert.deepEqual(data.merchants,[null,null,1,2])
  assert(data.frames.at(-1).winners.length)
  const raw=JSON.stringify(data)
  for(const secret of [a.id,b.id,match,code,a.name,b.name,'SecretMessage','DoNotDisclose','hidden',credential.key])
    assert(!raw.includes(secret))
  assert.doesNotMatch(raw,/"(name|code|avatar|id|user_id|seed|log|at|text|host|started_at|ended_at|settings|seats|room_code|messages)":/)
  assert.deepEqual(await (await request(path,cookie)).json(),{...data,participant:true})
  assert.deepEqual(await guests(),before)
  assert.equal((await request('replay?id='+match)).status,401)
  const personal=await (await request('replay?id='+match+'&step=1',cookie)).json()
  assert.equal(personal.frame.game.players[0].name,a.name)
  assert(personal.frame.game.decks.flat().every(x=>x===null))
  await assert.rejects(replay(pool,engines,b,match,2),/invalid/)
})

integration('merchant names persist across remove, refill, rename, rematch and switching games',async()=>{
  const host=await user('Owner'),game='splendor',code=await create(host,{game})
  const seats=async()=>(await get(host,code)).members.filter(p=>p.seat).sort((a,b)=>a.seat-b.seat)
  const names=async()=>(await seats()).map(p=>p.name)
  await room(host,code,'bots',{game,count:3})
  const first=await seats()
  assert.deepEqual(await names(),['Owner','伊莎贝拉','马尔科','萨菲雅'])
  await room(host,code,'remove',{target:first[1].id})
  assert.deepEqual(await names(),['Owner','马尔科','萨菲雅'])
  await room(host,code,'bots',{game,count:1})
  assert.deepEqual(await names(),first.map(p=>p.name))
  await editProfile(pool,host,{name:'marco',avatar:0,public_scores:false})
  const resolved=['marco','伊莎贝拉','洛伦佐','萨菲雅']
  assert.deepEqual(await names(),resolved)
  await room(host,code,'start',{game,fill:true})
  const match=(await get(host,code)).match.id
  const opening=await board(pool,engines,host,match)
  assert.deepEqual(opening.game.players.map(p=>p.name),resolved)
  const en=displayBoard(game,structuredClone(opening),'en')
  assert.deepEqual(en.game.players.map(p=>p.name),['marco','Isabella','Lorenzo','Safiya'])
  await room(host,code,'stop',{match,confirm:true})
  assert.deepEqual(await names(),resolved)
  await room(host,code,'game',{game:'incan'})
  assert.deepEqual(await names(),[])
  await room(host,code,'seat',{game:'incan'})
  await room(host,code,'bots',{game:'incan',count:2})
  assert.deepEqual(await names(),['marco','松露','羽毛'])
  assert.deepEqual((await past(pool,host,{}))[0].roster.map(p=>p.name),resolved)
})

integration('a human with a character nickname stays human in records after an AI takeover',async()=>{
  for(const [game,nickname] of Object.entries({ninja:'月影',tide:'远帆',incan:'松露',rummy:'小岚',wonders:'荷马',splendor:'马尔科'})){
    const a=await user('Host'),b=await user(nickname)
    const code=await create(a,{game})
    await room(b,code,'join')
    await room(b,code,'seat',{game})
    const count=library[game].players[0]-2
    if(count>0)await room(a,code,'bots',{game,count})
    await room(a,code,'start',{game})
    const match=(await get(a,code)).match.id
    await room(b,code,'watch',{match,confirm:true})
    const state=(await getMatch(pool,match)).state
    assert.equal(state.seats[1].bot,true)
    const publicRows=(await get(a,code)).match.watch.rows
    displayRoster(game,publicRows,'en')
    assert.equal(publicRows[1].name,nickname)
    assert.equal(publicRows[1].took_over,true)
    const frame=displayBoard(game,await board(pool,engines,a,match),'en')
    const player=game==='rummy'?frame.seats[1]:game==='tide'?frame.players.find(p=>p.id==='p1'):frame.players[1]
    assert.equal(player.name,nickname)
    if(['tide','rummy','incan'].includes(game)){
      assert.equal(player.auto,true)
      assert.equal(player.bot,false)
    }
    if(game==='ninja')assert.equal(player.online,false)
    await room(a,code,'stop',{match,confirm:true})
    const record=(await past(pool,a,{}))[0].roster
    displayRoster(game,record,'en')
    assert.equal(record[1].bot,false)
    assert.equal(record[1].name,nickname)
  }
})
