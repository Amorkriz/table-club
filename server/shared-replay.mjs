import {levels} from '../dist/room/splendor-options.js'
import {merchantIds} from '../dist/room/bot-names.js'
import {one,rows} from './db.mjs'
import {patch} from './history.mjs'
import {check} from './validation.mjs'

// A shared replay is a separate projection. Never spread a snapshot, player,
// event or log entry here. Even a log message can include private information.
const number=n=>{
  check(Number.isSafeInteger(n)&&n>=0,'unavailable',503)
  return n
}
const counts=list=>list.map(number)
const cardId=card=>{
  if(card===null)return null
  check(typeof card.id==='string'&&/^(?:c[012][0-7][0-4]|n[0-9])$/.test(card.id),'unavailable',503)
  return card.id
}
const cards=list=>list.map(cardId)

function move(game,{action,actor},previous){
  if(action==='start')return {type:'start',round:1}
  const seat=number(actor)
  if(action==='takeover')return {type:'takeover',seat,round:number(game.round)}
  const entry=game.log.at(-1)
  check(['take','reserve','buy'].includes(action)&&entry?.action.type===action&&entry.player===seat,'unavailable',503)
  const result={seat,type:action,round:number(entry.round)}
  if(action==='take')result.gems=counts(entry.action.gems)
  if(action==='buy'){
    result.card=cardId(entry.card)
    result.pay=counts(entry.action.pay)
    result.fromHand=!!entry.fromHand
  }
  if(action==='reserve'){
    // A blind draw intentionally has no card in the live log.
    result.card=cardId(game.players[seat].reserved.at(-1))
    result.blind=!!entry.blind
    result.gold=previous.bank[5]>0
  }
  if(entry.action.giveBack)result.giveBack=counts(entry.action.giveBack)
  if(entry.noble)result.noble=cardId(entry.noble)
  return result
}

// patch() mutates its input. Materialize fresh arrays for every step, including
// the initial deal and the step on each side of a 16-move checkpoint.
export function sharedFrame(game,event,previous){
  return {
    move:move(game,event,previous),round:number(game.round),turn:number(game.turn),
    finalRound:!!game.finalRound,winners:counts(game.winners),
    bank:counts(game.bank),nobles:cards(game.nobles),market:game.market.map(cards),
    decks:game.decks.map(deck=>cards(deck).reverse()),
    players:game.players.map(p=>{
      const level=p.difficulty??game.difficulty
      return {
        ai:!!p.ai,...(p.ai&&levels.includes(level)?{level}:{}),
        score:number(p.score),gems:counts(p.gems),bonus:counts(p.bonus),
        cards:cards(p.cards),reserved:cards(p.reserved),nobles:cards(p.nobles)
      }
    })
  }
}

export async function sharedReplay(db,id,user){
  // Only this game's finished matches are shareable. An unknown id, any
  // other game, an aborted match and a live match have the same response.
  const info=await one(db,`SELECT m.seq, EXISTS(
    SELECT 1 FROM match_players p WHERE p.match_id=m.id AND p.user_id=$2
    ) AS participant FROM matches m
    WHERE m.id=$1 AND m.game_id='splendor' AND m.status='finished'`,[id,user?.id??null])
  if(!info)return {shared:false}
  const events=await rows(db,`SELECT e.seq,e.actor,e.action,e.delta,s.state
    FROM match_events e LEFT JOIN match_snapshots s USING(match_id,seq)
    WHERE e.match_id=$1 ORDER BY e.seq`,[id])
  check(events.length===info.seq+1,'unavailable',503)
  let state,merchants
  const frames=[]
  for(const event of events){
    check(event.seq===frames.length&&(event.seq%16!==0||event.state),'unavailable',503)
    state=event.state??patch(state,event.delta)
    // Work only from the initial deal. A human handed over to AI later
    // remains anonymous and never contributes a nickname to the replay.
    if(event.seq===0)merchants=merchantIds(state.game.players)
    frames.push(sharedFrame(state.game,event,frames.at(-1)))
  }
  check(state.game.over===true,'unavailable',503)
  return {shared:true,game:'splendor',participant:info.participant,merchants,frames}
}
