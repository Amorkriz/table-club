import {randomBytes,randomInt,createHash} from 'node:crypto'
import {generateAuthenticationOptions,verifyAuthenticationResponse,generateRegistrationOptions,verifyRegistrationResponse} from '@simplewebauthn/server'
import {one,rows,transaction} from './db.mjs'
import {check,cleanName,uuid} from './validation.mjs'
import {validGame} from './engines.mjs'

const profile='u.id,u.name,u.avatar,u.public_scores,u.created_at'
const hash=raw=>createHash('sha256').update(raw).digest('hex')
const identity=`SELECT ${profile}, EXISTS(SELECT 1 FROM user_identities i WHERE i.user_id=u.id) AS saved
  FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.digest=$1 AND s.expires_at>now()`
export function cookieInfo(origin){
  const secure=origin.startsWith('https:')
  const name=secure?'__Host-tableclub':'club-local'
  return {
    digest(req){
      const raw=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1)
      return /^[a-zA-Z0-9_-]{43}$/.test(raw)?hash(raw):null
    },
    set(res,raw){
      res.setHeader('Set-Cookie',name+'='+raw+'; Path=/; Max-Age='+(raw?15552000:0)+'; SameSite=Lax; HttpOnly'+(secure?'; Secure':''))
    }
  }
}
async function session(db,user) {
  const key=randomBytes(32).toString('base64url')
  await db.query('INSERT INTO sessions(digest,user_id) VALUES ($1,$2)',[hash(key),user])
  return key
}
export function getUser(db,digest) {
  return digest?one(db,identity,[digest]):null
}
export async function guest(pool,input) {
  return transaction(pool,async db=>{
    const avatar=input.avatar??randomInt(12)
    check(Number.isInteger(avatar)&&avatar>=0&&avatar<12)
    const name=input.name?cleanName(input.name):(input.lang==='en'?'Meeple ':'小棋子 ')+randomInt(100,1000)
    const user=await one(db,'INSERT INTO users(name,avatar) VALUES($1,$2) RETURNING *',[name,avatar])
    return {user:{...user,saved:false},key:await session(db,user.id)}
  })
}
export async function editProfile(db,user,input) {
  const {avatar,public_scores}=input
  check(Number.isInteger(avatar)&&avatar>=0&&avatar<12&&typeof public_scores==='boolean')
  return {...await one(db,'UPDATE users SET name=$2, avatar=$3, public_scores=$4 WHERE id=$1 RETURNING *',
    [user.id,cleanName(input.name),avatar,public_scores]),saved:user.saved}
}
export async function keyOptions(db,user,digest,origin,register){
  const rpID=new URL(origin).hostname
  const options=register?await generateRegistrationOptions({
    rpName:'Table Club',rpID,userID:new TextEncoder().encode(user.id),userName:user.name+' · '+user.id.slice(0,5),
    userDisplayName:user.name,attestationType:'none',authenticatorSelection:{residentKey:'required',userVerification:'required'},
    excludeCredentials:(await rows(db,"SELECT subject FROM user_identities WHERE user_id=$1 AND provider='passkey'",[user.id])).map(x=>({id:x.subject}))
  }):await generateAuthenticationOptions({rpID,userVerification:'required'})
  await db.query(`UPDATE sessions SET challenge=$2,purpose=$3,challenge_until=now()+interval '3 minutes' WHERE digest=$1`,
    [digest,options.challenge,register?'register':'login'])
  return options
}
export async function verifyKey(pool,user,digest,origin,input) {
  const {response}=input
  check(response&&typeof response.id==='string'&&response.id.length<=2048)
  const pending=await one(pool,`UPDATE sessions SET challenge_until=NULL WHERE digest=$1 AND user_id=$2 AND challenge_until>now()
    RETURNING purpose,challenge`,[digest,user.id])
  check(pending,'verify',403)
  const options={response,expectedChallenge:pending.challenge,expectedOrigin:origin,
    expectedRPID:new URL(origin).hostname,requireUserVerification:true}
  return transaction(pool,async db=>{
    if(pending.purpose==='register'){
      const info=await verifyRegistrationResponse(options).catch(()=>null)
      check(info?.verified,'verify',403)
      const {credential:c}=info.registrationInfo
      const attributes={publicKey:Buffer.from(c.publicKey).toString('base64url'),counter:c.counter}
      const created=await one(db,`INSERT INTO user_identities(provider,subject,user_id,attributes)
        VALUES('passkey',$1,$2,$3) ON CONFLICT DO NOTHING RETURNING user_id`,[c.id,user.id,attributes])
      check(created,'verify',409)
      return {user:{...user,saved:true}}
    }
    const key=await one(db,"SELECT * FROM user_identities WHERE provider='passkey' AND subject=$1 FOR UPDATE",[response.id])
    check(key,'verify',403)
    const info=await verifyAuthenticationResponse({...options,credential:{
      id:key.subject,publicKey:Buffer.from(key.attributes.publicKey,'base64url'),counter:key.attributes.counter
    }}).catch(()=>null)
    check(info?.verified,'verify',403)
    key.attributes.counter=info.authenticationInfo.newCounter
    await db.query("UPDATE user_identities SET attributes=$2 WHERE provider='passkey' AND subject=$1",[key.subject,key.attributes])
    const newKey=await session(db,key.user_id)
    await db.query('DELETE FROM sessions WHERE digest=$1',[digest])
    return {user:await getUser(db,hash(newKey)),key:newKey}
  })
}
export async function earn(db,m,roster,hostId) {
  const humans=roster.filter(p=>p.user_id&&!p.took_over)
  for(const p of humans){
    const awards=['first']
    if(p.won)awards.push('victory',m.game_id)
    if(humans.length>=4)awards.push('company')
    if(p.user_id===hostId&&humans.length>=2)awards.push('host')
    const facts=await one(db,`SELECT count(*)::int games,count(DISTINCT m.game_id)::int types,
      (array_agg(p.won ORDER BY m.ended_at DESC))[1:3] recent FROM matches m JOIN match_players p ON p.match_id=m.id
      WHERE p.user_id=$1 AND NOT p.took_over AND m.status='finished'`,[p.user_id])
    if(facts.games>=100)awards.push('veteran')
    if(facts.types>=6)awards.push('tour')
    if(facts.recent.length===3&&facts.recent.every(Boolean))awards.push('streak')
    if(p.won&&humans.length===roster.length)awards.push('rivals')
    await db.query(`INSERT INTO user_achievements(user_id,achievement_id,match_id)
      SELECT $1,unnest($2::text[]),$3 ON CONFLICT DO NOTHING`,[p.user_id,awards,m.id])
  }
}
export async function me(db,user) {
  const stats=await rows(db,`SELECT m.game_id,count(*)::int games,count(*) FILTER(WHERE p.won)::int wins,
    max(score) best, floor(sum(extract(epoch from m.ended_at-m.started_at)))::int seconds
    FROM matches m JOIN match_players p ON p.match_id=m.id WHERE p.user_id=$1 AND m.status='finished'
    AND NOT p.took_over GROUP BY m.game_id ORDER BY games DESC,m.game_id`,[user.id])
  const awards=await rows(db,`SELECT a.id, ua.won_at,ua.match_id FROM achievements a
    LEFT JOIN user_achievements ua ON ua.achievement_id=a.id AND ua.user_id=$1 ORDER BY a.sort`,[user.id])
  const rooms=await rows(db,`SELECT r.code,r.title,r.game_id,r.host_id=$1 AS host,m.status FROM rooms r
    JOIN room_members p ON p.room_code=r.code LEFT JOIN matches m ON m.id=r.match_id
    WHERE p.user_id=$1 AND r.closed_at IS NULL ORDER BY p.last_seen DESC LIMIT 8`,[user.id])
  const friends=await rows(db,`SELECT u.id,u.name,u.avatar,f.accepted,f.recipient=$1 incoming,
    (SELECT count(*)::int FROM match_players a JOIN match_players b USING(match_id) JOIN matches g ON g.id=a.match_id
      WHERE a.user_id=$1 AND b.user_id=u.id AND g.status='finished') together
    FROM friendships f JOIN users u ON u.id=CASE WHEN f.sender=$1 THEN f.recipient ELSE f.sender END
    WHERE f.sender=$1 OR f.recipient=$1 ORDER BY f.created_at DESC`,[user.id])
  return {user,stats,awards,rooms,friends}
}
export async function past(db,user,{page=0,game,friend}) {
  check(Number.isSafeInteger(page)&&page>=0&&page<100000)
  if(game)check(validGame(game))
  if(friend)uuid(friend)
  return rows(db,`SELECT m.id,m.room_code,m.game_id,m.started_at,m.ended_at,m.status,m.seq,p.won,p.score,p.place,p.took_over,
    (SELECT json_agg(json_build_object('name',b.name,'bot',b.user_id IS NULL,'avatar',b.avatar,'won',b.won,'score',b.score)
      ORDER BY b.seat) FROM match_players b WHERE b.match_id=m.id) roster
    FROM match_players p JOIN matches m ON p.match_id=m.id
    WHERE p.user_id=$1 AND m.status<>'playing' AND ($2::text IS NULL OR m.game_id=$2)
      AND ($3::uuid IS NULL OR EXISTS(SELECT FROM match_players WHERE match_id=m.id AND user_id=$3))
    ORDER BY m.started_at DESC,m.id DESC LIMIT 13 OFFSET $4`,[user.id,game||null,friend||null,page*12])
}
export async function friendship(db,user,{other,remove}) {
  uuid(other);check(other!==user.id)
  if(remove) {
    await db.query('DELETE FROM friendships WHERE sender=$1 AND recipient=$2 OR sender=$2 AND recipient=$1',[user.id,other])
  } else {
    const shared=await one(db,`SELECT 1 FROM room_members a JOIN room_members b USING(room_code)
      WHERE a.user_id=$1 AND b.user_id=$2 UNION ALL SELECT 1 FROM friendships WHERE sender=$2 AND recipient=$1 LIMIT 1`,[user.id,other])
    check(shared,'missing',404)
    await db.query(`INSERT INTO friendships(sender,recipient) VALUES($1,$2)
      ON CONFLICT DO NOTHING`,[user.id,other])
    await db.query('UPDATE friendships SET accepted=true WHERE sender=$2 AND recipient=$1',[user.id,other])
  }
  return {ok:true}
}
export async function leaderboard(db,user,{game,period='all',scope='public',opponents='human'}) {
  check(validGame(game)&&['month','all'].includes(period)&&['public','friends'].includes(scope)&&['human','bot'].includes(opponents))
  // An opt-in wins board, never a cross-game skill score. No takeover matches.
  return rows(db,`WITH eligible AS (
    SELECT m.id FROM matches m WHERE status='finished' AND m.game_id=$1
      AND ($2='all' OR ended_at >= date_trunc('month',now(),'Asia/Shanghai'))
      AND NOT EXISTS(SELECT FROM match_players p WHERE p.match_id=m.id AND p.took_over)
      AND ($3::boolean=EXISTS(SELECT FROM match_players p WHERE p.match_id=m.id AND p.user_id IS NULL))
    ), totals AS (
      SELECT u.id,u.avatar,u.name,count(*)::int games,count(*) FILTER(WHERE p.won)::int wins
      FROM eligible e JOIN match_players p ON p.match_id=e.id JOIN users u ON u.id=p.user_id
      WHERE u.public_scores AND ($4='public' OR u.id=$5 OR EXISTS(
        SELECT FROM friendships f WHERE f.accepted AND (f.sender=$5 AND f.recipient=u.id OR f.recipient=$5 AND f.sender=u.id)))
      GROUP BY u.id
    )
    SELECT name,avatar,games,wins,id=$5 me,rank() OVER(ORDER BY wins DESC,wins::float/games DESC)::int AS place
    FROM totals ORDER BY place,name LIMIT 100`,[game,period,opponents==='bot',scope,user.id])
}
