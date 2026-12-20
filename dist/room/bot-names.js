// A room stores the Chinese name once. Each browser renders the same character
// in its own language. Keep the original games' spelling and order.
const casts={
  splendor:[
    ['伊莎贝拉','Isabella'],['马尔科','Marco'],['萨菲雅','Safiya'],
    ['洛伦佐','Lorenzo'] // Spare if a human is using one of the three merchant names.
  ],
  ninja:[
    ['月影','Moonshadow'],['千鸟','Plover'],['雾隐','Mist'],['枫','Maple'],['白露','Dew'],
    ['青岚','Gale'],['琥珀','Amber'],['萤','Firefly'],['夜叉','Yaksha'],['竹音','Bamboo'],['暮雪','Snow']
  ],
  incan:[
    ['松露','Truffle'],['羽毛','Feather'],['山雀','Finch'],['风铃','Chime'],
    ['琥珀','Amber'],['阿布','Abu'],['星芒','Star'],['椰子','Coconut']
  ],
  tide:[
    ['海岬','Cape'],['远帆','Sail'],['灯塔','Beacon'],['北风','Boreas'],
    ['盐花','Salt'],['蓝鲸','Whale'],['飞鱼','Flying Fish'],['海鸥1','Gull 1']
  ],
  rummy:[
    ['小岚','Lan'],['阿洛','Alo'],['青禾','Qing'],['木木','Mumu'],['阿北','Bei'],['小岚2','Lan2']
  ],
  // The standalone Wonders table only uses numbers. These are personal names,
  // independent of the wonder randomly assigned to each player.
  wonders:[
    ['阿基米德','Archimedes'],['希帕提娅','Hypatia'],['欧几里得','Euclid'],['荷马','Homer'],
    ['泰勒斯','Thales'],['萨福','Sappho'],['希罗多德','Herodotus']
  ]
}
const key=name=>name.normalize('NFKC').trim().toLowerCase()
const originalBot=p=>p.bot===true&&!p.took_over

// Preserve the names of bots already at the table. A seated human has priority
// over either translation, even when they joined after the bot. Room seats are
// one-based. Old tables used e.g. "AI 3", including in saved matches.
export function assignBotNames(game,seated){
  const cast=casts[game]
  if(!cast){
    for(const p of seated.filter(originalBot))p.name??='AI '+p.seat
    return
  }
  const taken=new Set(seated.filter(p=>!originalBot(p)).map(p=>key(p.name)))
  const free=pair=>pair&&!pair.some(name=>taken.has(key(name)))
  function give(p,pair){
    p.name=pair[0]
    pair.forEach(name=>taken.add(key(name)))
  }
  const waiting=[]
  for(const p of seated.filter(originalBot)){
    const current=cast.find(([zh])=>zh===p.name)
    if(free(current))give(p,current)
    else waiting.push(p)
  }
  // The classic merchant portraits in seats 2, 3, 4 default to Isabella,
  // Marco and Safiya. Seat 1 (normally "You") uses a remaining merchant.
  const remaining=[]
  for(const p of waiting){
    const seat=p.seat??Number(/^AI (\d+)$/.exec(p.name)?.[1])
    const preferred=game==='splendor'?cast[seat-2]:null
    if(free(preferred))give(p,preferred)
    else remaining.push(p)
  }
  for(const p of remaining){
    const pair=cast.find(free)
    if(pair)give(p,pair)
  }
}

// Resolve old numbered seats on the response only, without editing the archive.
export function displayRoster(game,players,lang){
  if(!players||!casts[game])return
  if(players.some(p=>originalBot(p)&&/^AI \d+$/.test(p.name)))assignBotNames(game,players)
  if(lang!=='en')return
  for(const p of players){
    if(!originalBot(p))continue
    const pair=casts[game].find(([zh])=>zh===p.name)
    if(pair)p.name=pair[1]
  }
}

// The other four boards already localize their own roster and action logs.
// Both of these boards keep a second copy of the players inside the game.
export function displayBoard(game,frame,lang){
  if(!['splendor','wonders'].includes(game)||!frame?.game)return frame
  const people=frame.players.map(p=>({name:p.name,bot:p.ai??p.bot,took_over:p.took_over}))
  displayRoster(game,people,lang)
  people.forEach(({name},i)=>{
    frame.players[i].name=name
    frame.game.players[i].name=name
  })
  return frame
}

// Anonymous replays can reference an allowlisted merchant by index only.
export function merchantIds(players){
  const seats=players.map(p=>({name:p.ai?p.name:'',bot:p.ai}))
  assignBotNames('splendor',seats)
  return seats.map(p=>p.bot?casts.splendor.findIndex(([zh])=>zh===p.name):null)
}
export const merchantName=(index,lang)=>Number.isInteger(index)?casts.splendor[index]?.[lang==='en'?1:0]:undefined
