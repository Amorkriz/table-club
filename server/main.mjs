import {createPool} from './db.mjs'
import {loadGames} from './engines.mjs'
import {app} from './http.mjs'
import {scheduler} from './rooms.mjs'
const port=Number(process.env.PORT||19371)
const origin=new URL(process.env.CLUB_ORIGIN||('http://localhost:'+port)).origin
const local=['localhost','127.0.0.1'].includes(new URL(origin).hostname)
if(!local&&!origin.startsWith('https://'))throw Error('CLUB_ORIGIN must use HTTPS')
const pool=createPool()
const engines=await loadGames()
const server=app({pool,engines,origin,local})
await pool.query('SELECT code FROM rooms LIMIT 1')
const stop=scheduler(pool,engines)
server.listen(port,'127.0.0.1',()=>console.log('Table Club ready',Object.keys(engines).join(', '),port))
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{stop();server.close(()=>pool.end())})
