import {durations,defaultSeconds} from '../dist/room/turn-options.js'
import {levels} from '../dist/room/splendor-options.js'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import catalog from '../dist/games.js'
import {check} from './validation.mjs'

const sources={
  incan:['game.mjs'], ninja:['engine.js','bot.js'], tide:['game.mjs','bot.mjs','public/data.js','public/formats.js'],
  wonders:['engine.js','bot.js','catalog.js'], splendor:['rules.js','engine.js','cards.js','master.js'],
  rummy:['engine.js','bot.js']
}
export const library=Object.fromEntries(catalog.library.map(g=>[g.id,g]))
export const validGame=id=>typeof id==='string' && Object.hasOwn(library,id)
const variants={base:6,cannibal:7,courage:7,both:8}
export function maxSeats(id,settings={}) {
  return id==='tide'?variants[settings.format||'base']:library[id].players.at(-1)
}
export function gameSettings(id,b={}) {
  const choice=(value,options)=>{
    check(options.includes(value??options[0]),'options')
    return value??options[0]
  }
  check(validGame(id) && b && typeof b==='object','options')
  switch(id){
    case 'tide':return {format:choice(b.format,Object.keys(variants))}
    case 'splendor':{
      const difficulty=choice(b.difficulty??'normal',levels)
      const first=choice(b.first,['first','random',1,2,3,4])
      const {difficulties}=b
      if(difficulties===undefined)return {difficulty,first}
      check(Array.isArray(difficulties)&&difficulties.length>=2&&difficulties.length<=4&&
        difficulties.every(v=>v===null||levels.includes(v)),'options')
      return {difficulty,first,difficulties}
    }
    case 'rummy':{
      const {turnSeconds=defaultSeconds,hints=true}=b
      check(durations.includes(turnSeconds)&&typeof hints==='boolean','options')
      return {rounds:choice(b.rounds,Array.from({length:20},(_,i)=>i+1)),turnSeconds,hints}
    }
    case 'wonders':return {side:choice(b.side,['day','night','random'])}
    default:return {}
  }
}
export function seatRules(game,occupied,cap,phase='waiting',at=null) {
  const legal=game.players.filter(n=>n<=cap)
  const joinAt=game.joinAt||'match'
  return {canStart:phase==='waiting'&&legal.includes(occupied),
    canSit:occupied<cap && (phase==='waiting'||(phase==='playing'&&joinAt==='hand'&&at==='hand')),
    min:legal[0],next:legal.find(n=>n>occupied)??null,joinAt}
}
export async function loadGames(paths) {
  if(!paths)paths=JSON.parse(await readFile(process.env.GAME_PATHS||'./games.local.json','utf8'))
  const engines={}
  for(const id of Object.keys(sources)){
    const root=paths[id]
    if(!root)continue
    const load=file=>import(pathToFileURL(join(root,file)).href)
    const {default:make}=await import('./adapters/'+(id==='incan'?'inca':id)+'.mjs')
    const adapter=await make(load,root)
    const hash=createHash('sha256')
    for(const file of sources[id])hash.update(await readFile(join(root,file)))
    const dir=['rummy','splendor'].includes(id)?root:join(root,'public')
    engines[id]={...adapter,id,root,dir,hash:hash.digest('hex').slice(0,16)}
  }
  return engines
}
