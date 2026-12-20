import {lang,$,view,query,actions,t,tr,title,escape as esc,link,tool,btn,icon,href,api,date,toast,errorText,show,close} from './common.js'
import {mount} from './frame.js'
import {label} from './watch.js'
import {displayBoard,displayRoster} from './bot-names.js'

export async function openReplay(){
  const id=query.get('id')||''
  const get=async(n,list=0)=>{
    const data=await api('replay?id='+encodeURIComponent(id)+'&step='+n+'&list='+list)
    displayBoard(data.info.game_id,data.frame,lang)
    if(list)displayRoster(data.info.game_id,data.watch.rows,lang)
    return data
  }
  const first=await get(0,1)
  const {info,timeline}=first
  let seq=0,update,busy=false,playing=false,timer,delay=1700,revision=0
  const count=info.seq
  const name=title(info.game_id)
  document.title=t('我的回放','My replay')+' · '+name
  document.body.classList.add('playing','replaying')
  $('#top').innerHTML=`<div class="play-bar">
    ${info.game_id==='splendor'&&info.status==='finished'
      ?link('/room/replay?id='+id,t('上帝视角','Full table'),'eye','bare small')
      :link(href('past'),t('回放','Replay'),'back','bare small')}<b>${name}</b>
    <div class="play-tools">${btn('language',t('EN','中文'),'','bare small')}${btn('timeline',t('时间线','Timeline'),'time','small')}</div></div>`
  view.innerHTML=`<div id="board-holder"></div>
  <section class="replay-foot">
    <div class="line"><b id="event" aria-live="polite"></b><small>${t('我的视角','My view')} · ${date(info.started_at)}</small></div>
    <div class="player-controls">
      ${tool('prev',t('上一步','Previous'),'back')}${tool('auto',t('播放','Play'),'play')}${tool('next',t('下一步','Next'),'right')}
      <input type="range" id="seek" min="0" max="${count}" step="1" value="0" aria-label="${t('回放进度','Replay position')}">
      <output id="position"></output>${btn('speed','1×','','small')}</div>
  </section>`
  const slider=$('#seek')
  const play=$('[data-action=auto]')
  function describe(item){
    const when=new Date(item.at).toLocaleTimeString(t('zh-CN','en-GB'),{hour12:false})
    // Keep redacted actors hidden, including private Ninja reactions.
    const actor=item.name&&first.watch.rows[item.actor]?.name
    return when+' · '+(actor?actor+' · ':'')+label(item.action)
  }
  function display(){
    slider.value=seq
    $('#event').textContent=describe(timeline[seq])
    $('#position').textContent=seq+' / '+count
    $('[data-action=prev]').disabled=seq===0||!update
    $('[data-action=next]').disabled=seq===count||!update
    play.disabled=!update
    slider.disabled=!update
    play.innerHTML=icon(playing?'pause':'play')
    play.setAttribute('aria-label',playing?t('暂停','Pause'):t('播放','Play'))
    play.title=play.getAttribute('aria-label')
  }
  const pause=()=>{clearTimeout(timer);playing=false;display()}
  function queue(){
    clearTimeout(timer)
    if(!playing||busy)return
    if(seq>=count)return pause()
    timer=setTimeout(()=>go(seq+1,true),delay)
  }
  async function go(n,auto=false){
    if(!update)return
    if(!auto)pause()
    const step=Math.max(0,Math.min(count,n))
    const request=++revision
    busy=true
    try{
      const next=step?await get(step):first
      if(request!==revision)return
      await update(next.frame)
      seq=step
      display()
    }catch(e){
      pause()
      toast(errorText(e.message))
    }finally{
      if(request===revision){busy=false;queue()}
    }
  }
  Object.assign(actions,{
    prev:()=>go(seq-1),next:()=>go(seq+1),reload:()=>location.reload(),
    speed:(_,el)=>{
      delay=delay===1700?850:delay===850?3400:1700
      el.querySelector('span').textContent=1700/delay+'×'
      queue()
    },
    auto:()=>{
      if(playing)return pause()
      playing=true
      display()
      return go(seq===count?0:seq+1,true)
    },
    timeline:()=>{
      pause()
      show('timeline',t('操作时间线','Timeline'),`<div class="timeline">${timeline.map(e=>`<button data-action="go" data-value="${e.seq}" class="journal-row ${e.seq===seq?'selected':''}"><b>${e.seq}</b><span>${esc(describe(e))}</span></button>`).join('')}</div>`)
      $('.timeline .selected')?.scrollIntoView({block:'center'})
    },
    go:value=>{close();return go(Number(value))}
  })
  slider.oninput=()=>{clearTimeout(timer);playing=false;$('#position').textContent=slider.value+' / '+count}
  slider.onchange=()=>go(Number(slider.value))
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  display()
  mount($('#board-holder'),info.game_id,{replay:true,step:first.frame,subscribe(fn){update=fn},onReady:display})
}
