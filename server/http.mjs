import {createServer} from 'node:http'
import {readFile,realpath} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {extname,resolve,sep,join} from 'node:path'
import {check,InputError,uuid} from './validation.mjs'
import {validGame,library} from './engines.mjs'
import {cookieInfo,getUser,guest,editProfile,keyOptions,verifyKey,me,past,friendship,leaderboard} from './players.mjs'
import {createRoom,mutateRoom,readRoom} from './rooms.mjs'
import {board} from './matches.mjs'
import {replay} from './history.mjs'
import {sharedReplay} from './shared-replay.mjs'
const dist=fileURLToPath(new URL('../dist',import.meta.url))
const allowedTypes={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2',
  '.ttf':'font/ttf','.ico':'image/x-icon','.webmanifest':'application/manifest+json','.json':'application/json'}
const rateLimits={new:12,guests:48,unlock:45,chat:60,auth:40,turns:360,ops:180,requests:2200,replays:60}
function limiter() {
  const seen=new Map()
  let reset=Date.now()+60_000
  return (ip,kind)=>{
    if(Date.now()>reset){seen.clear();reset=Date.now()+60_000}
    const key=ip+':'+kind
    const count=(seen.get(key)||0)+1
    check(count<=rateLimits[kind]&&seen.size<50000,'rate',429)
    seen.set(key,count)
  }
}
async function body(req){
  check(req.headers['content-type']?.split(';')[0].trim()==='application/json','invalid',415)
  const chunks=[]
  let size=0
  for await(const c of req){size+=c.length;check(size<65536,'invalid',413);chunks.push(c)}
  try{
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'))
    if(data&&typeof data==='object'&&!Array.isArray(data))return data
  }catch{}
  throw new InputError('invalid')
}
const security="default-src 'self'; object-src 'none'; base-uri 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' blob: data: https://video.cogniflux.me; connect-src 'self' https://video.cogniflux.me; frame-src 'self'; form-action 'self'; worker-src 'self' blob:"
function json(res,data,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'})
  res.end(JSON.stringify(data))
}
function html(res,data){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
  res.end(data)
}
async function serve(res,dir,name) {
  check(/^[\w.-]+(?:\/[\w.-]+)*$/.test(name)&&!name.split('/').some(s=>s.startsWith('.')),'missing',404)
  const type=allowedTypes[extname(name)]
  check(type,'missing',404)
  const root=await realpath(dir)
  const file=await realpath(resolve(root,name))
  check(file.startsWith(root+sep),'missing',404)
  res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'})
  res.end(await readFile(file))
}
async function localAsset(res,path,engines) {
  // Development only. The deployed game origins keep serving their own assets.
  const [,slug,...rest]=path.split('/')
  const id=Object.keys(engines).find(key=>library[key].slug===slug)
  check(id,'missing',404)
  const a=engines[id],name=rest.join('/')||'index.html'
  const common=['engine.js','bot.js','catalog.js','audio.js']
  const shared=['wonders','ninja'].includes(id)&&common.includes(name)
  if(['rummy','splendor'].includes(id)){
    const files=['index.html','app.js','style.css','styles.css','motion.css','icons.js','reward.css','offline.css','tutorial.css','rules.js','sound.js',
      'cards.js','feedback.js','offline.js','opportunities.js','online.js','reward.js','tutorial.js','tiles.js','manifest.webmanifest','film-cache.js','service-worker.js']
    if(id==='splendor')files.push('master-worker.js','master.js','master-search.js','master-actions.js')
    check([...files,...common].includes(name)||name.startsWith('assets/'),'missing',404)
  }
  return serve(res,shared?a.root:a.dir,name)
}
export function app({pool,engines,origin,local=false}){
  const cookie=cookieInfo(origin)
  const limit=limiter()
  async function handle(req,res){
    const {pathname:path,searchParams:q}=new URL(req.url,origin)
    const frame=path.startsWith('/club-play/')
    res.setHeader('Content-Security-Policy',security+(frame?"; frame-ancestors 'self'":"; frame-ancestors 'none'"))
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('X-Frame-Options',frame?'SAMEORIGIN':'DENY')
    const ip=local?req.socket.remoteAddress:req.headers['x-real-ip']||req.socket.remoteAddress
    if(path==='/healthz'&&req.method==='GET'){
      await pool.query('SELECT 1 FROM games LIMIT 1')
      return json(res,{ok:true,games:Object.keys(engines)})
    }
    if(!path.startsWith('/club-api/')){
      check(req.method==='GET'||req.method==='HEAD','invalid',405)
      if(frame){
        check(/^\/club-play\/[a-z]+\/$/.test(path),'missing',404)
        const id=path.split('/')[2]
        check(validGame(id)&&engines[id],'missing',404)
        const template=await readFile(join(engines[id].dir,'index.html'),'utf8')
        return html(res,template
          .replace('<head>',`<head><base href="/${library[id].slug}/"><script src="/games/room/bridge.js"></script>`)
          .replace('</head>','<link rel="stylesheet" href="/games/room/embedded.css"></head>'))
      }
      if(/^\/room(?:\/[a-z0-9-]*)?\/?$/i.test(path))return html(res,await readFile(join(dist,'room/index.html')))
      if(path==='/'||path==='/games'){res.writeHead(302,{location:'/games/'});return res.end()}
      if(path.startsWith('/games/'))return serve(res,dist,path.slice(7)||'index.html')
      if(local)return localAsset(res,path,engines)
      throw new InputError('missing',404)
    }
    limit(ip,'requests')
    check(req.method==='POST'||req.method==='GET','invalid',405)
    const post=req.method==='POST'
    if(post)check(req.headers.origin===origin,'origin',403)
    else check(!req.headers.origin||req.headers.origin===origin,'origin',403)
    const input=post?await body(req):Object.fromEntries(q)
    const digest=cookie.digest(req)
    const user=await getUser(pool,digest)
    const route=path.slice('/club-api/'.length)
    if(!post&&route==='shared-replay'){
      limit(ip,'replays')
      return json(res,await sharedReplay(pool,uuid(input.id),user))
    }
    if(post&&route==='session'){
      if(user)return json(res,{user,available:Object.keys(engines)})
      limit(ip,'guests')
      const created=await guest(pool,input)
      cookie.set(res,created.key)
      return json(res,{user:created.user,available:Object.keys(engines)})
    }
    check(user,'session',401)
    if(!post){
      if(route==='me')return json(res,await me(pool,user))
      if(route==='past')return json(res,await past(pool,user,{...input,page:Number(input.page||0)}))
      if(route==='scores')return json(res,await leaderboard(pool,user,input))
      if(route==='room')return json(res,await readRoom(pool,engines,user,input.code,Number(input.since||0)))
      if(route==='board')return json(res,await board(pool,engines,user,uuid(input.id),Number(input.since||0)))
      if(route==='replay')return json(res,await replay(pool,engines,user,uuid(input.id),Number(input.step||0),input.list==='1'))
      throw new InputError('missing',404)
    }
    if(route==='room'&&input.op==='turn')limit(user.id,'turns')
    else limit(user.id,'ops')
    if(route==='create'){
      limit(user.id,'new')
      return json(res,await createRoom(pool,engines,user,input))
    }
    if(route==='room'){
      if(input.op==='join'||input.op==='edit')limit(ip,'unlock')
      if(input.op==='chat')limit(user.id,'chat')
      return json(res,await mutateRoom(pool,engines,user,input.code,input))
    }
    if(route==='profile')return json(res,{user:await editProfile(pool,user,input)})
    if(route==='friend')return json(res,await friendship(pool,user,input))
    if(route==='logout'){
      check(user.saved,'guest')
      await pool.query('DELETE FROM sessions WHERE digest=$1',[digest])
      cookie.set(res,'')
      return json(res,{ok:true})
    }
    if(route==='key/start'){
      limit(ip,'auth')
      return json(res,await keyOptions(pool,user,digest,origin,input.register===true))
    }
    if(route==='key/finish'){
      limit(ip,'auth')
      const result=await verifyKey(pool,user,digest,origin,input)
      if(result.key)cookie.set(res,result.key)
      return json(res,{user:result.user})
    }
    throw new InputError('missing',404)
  }
  const server=createServer((req,res)=>{
    handle(req,res).catch(err=>{
      if(res.headersSent){res.destroy();return}
      if(err.code==='ENOENT')return json(res,{error:'missing'},404)
      if(err instanceof InputError)return json(res,{error:err.message},err.status)
      console.error('Unhandled club error',err.code||err.name,err.stack?.split('\n').slice(1,4).join(' '))
      json(res,{error:'unavailable'},503)
    })
  })
  server.requestTimeout=16000
  server.headersTimeout=10000
  return server
}
