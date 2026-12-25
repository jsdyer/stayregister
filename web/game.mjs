import { defaults, readLink, deal, measureWards, otherWard, rankSwitch, score } from './model.mjs'

// Keep every view on the same ward and publication. The map keeps its own
// search, sort order and date-range controls when you go back to it.
export function mount(data,{$,day,num,options,show,render}) {
  const records=data.history, areas=data.areas
  const keys=Object.keys(areas)
  let ward, index, rival, mode, view, deck, scores, guess, values
  const current=()=>records[index]
  const keyLabel=k=>[k+' · '+areas[k].name,k]
  for(const el of ['station','a','b'])options($(el),keys.map(keyLabel))
  options($('flightDate'),records.map((r,i)=>[day(r.date),i]).reverse())
  const jumps=document.querySelector('.jump')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const roundCount=Math.min(defaults.rounds,keys.length)
  jumps.querySelector('[data-jump=play]').textContent='Play '+roundCount+' rounds'
  const iconNS='http://www.w3.org/2000/svg'
  const icons=Array.from({length:100},(_,i)=>{
    const bag=document.createElementNS(iconNS,'svg')
    bag.setAttribute('viewBox','0 0 32 30')
    bag.dataset.number=i+1
    const stamp=document.createElementNS(iconNS,'use')
    stamp.setAttribute('href','#bag')
    bag.append(stamp)
    return bag
  })
  $('cases').append(...icons)
  const focus=(node,section)=>{
    $(node).focus({preventScroll:true})
    const el=$(section||node)
    if(el.getBoundingClientRect().top<0||el.getBoundingClientRect().bottom>innerHeight)
      el.scrollIntoView({block:'start'})
  }
  function url(which=view){
    const parts=new URLSearchParams({ward,date:current().date,view:which})
    if(which==='compare')parts.set('other',rival)
    if(['compare','map'].includes(which)&&mode==='rate')parts.set('mode',mode)
    return '#'+parts
  }
  function route(){
    history.replaceState(null,'',location.pathname+location.search+url())
    show('copied','');show('copiedCompare','')
    const selected=['play','answer'].includes(view)?'play':view
    for(const b of jumps.children)b.setAttribute('aria-pressed',String(b.dataset.jump===selected))
  }
  async function copy(which,id){
    const address=new URL(url(which),location.href).href
    try {
      await navigator.clipboard.writeText(address)
      show(id,'Link copied. Guesses stay private.')
    } catch {
      const a=document.createElement('a')
      a.href=address;a.textContent=address
      $(id).replaceChildren('Copy this link — ',a)
    }
  }
  $('copy').onclick=()=>copy(view==='play'?'play':'answer','copied')
  $('copyCompare').onclick=()=>copy('compare','copiedCompare')
  function begin(){
    deck=deal(keys,ward)
    scores=[]
    guess=defaults.guess
    view='play'
  }
  function drawBags(amount,revealed){
    icons.forEach((bag,i)=>{
      for(const motion of bag.getAnimations())motion.cancel()
      const marked=i<amount
      bag.classList.toggle('marked',marked)
      if(marked && revealed && !reduced.matches){
        bag.animate([
          {transform:'translateY(-7px) rotate(-12deg)',opacity:.25},
          {transform:'translateY(2px) rotate(3deg)',opacity:1,offset:.75},
          {transform:'none'}
        ],{duration:270,delay:i*Math.min(24,840/amount),fill:'backwards'})
      }
    })
    show('legendHere',amount+(revealed?' here':' guessed'))
    show('legendOther',(100-amount)+' elsewhere')
  }
  function setGuess(amount){
    guess=Math.min(100,Math.max(0,amount))
    $('guess').value=guess
    $('guess').setAttribute('aria-valuetext',guess+' of 100 suitcases')
    $('guess').style.setProperty('--fill',guess+'%')
    show('chosenCount',guess)
    drawBags(guess,false)
  }
  $('cases').onclick=e=>{
    const icon=e.target.closest('svg[data-number]')
    if(icon && view==='play')setGuess(+icon.dataset.number)
  }
  $('minus').onclick=()=>setGuess(guess-1)
  $('plus').onclick=()=>setGuess(guess+1)
  $('guess').oninput=e=>setGuess(+e.target.value)
  function stamps(){
    const hit=scores.filter(s=>s.stamp).length
    const round=Math.min(deck.length,scores.length+(view==='play'?1:0))
    show('round','Round '+round+' of '+deck.length+' · '+hit+(hit===1?' stamp':' stamps'))
    $('stamps').replaceChildren(...deck.map((k,i)=>{
      const dot=document.createElement('span')
      if(scores[i]){
        dot.className=scores[i].stamp?'win':'miss'
        dot.textContent=scores[i].stamp?'✓':'×'
      }else dot.textContent=i+1
      return dot
    }))
    $('stamps').hidden=false
    if(scores.length===deck.length){
      $('review').hidden=false
      show('finalScore','Your trip · '+hit+' of '+deck.length+' stamps')
      $('answers').replaceChildren(...scores.map(({ward:w,guess})=>{
        const li=document.createElement('li')
        li.textContent=w.name+' · You guessed '+guess+' · Answer '+w.bags+' ('+w.share.toFixed(1)+'%)'
        return li
      }))
    }
  }
  function suitcase(){
    const w=values[ward],playing=view==='play'
    const turn=scores.at(-1)
    $('station').value=ward
    $('flightDate').value=index
    $('challenge').hidden=!playing
    $('revealArea').hidden=playing
    $('review').hidden=true
    $('board').classList.toggle('guessing',playing)
    if(playing||turn)stamps()
    else {
      $('stamps').hidden=true
      show('round','Ward '+ward+' · '+day(current().date))
    }
    if(playing){
      show('question','How many of 100 are in '+w.name+'?')
      show('scoreRule','Move the slider or tap a bag. Get within '+defaults.allowance+(defaults.allowance===1?' suitcase':' suitcases')+' to earn a stamp.')
      setGuess(guess)
    } else {
      show('revealTitle',w.name)
      show('actual',w.bags)
      show('math',num(w.count)+' of '+num(w.total)+' short-term rental registrations in Toronto, or '+w.share.toFixed(1)+'%.')
      let result='Rank '+w.rank+' of '+keys.length+' by count · '+w.rate.toFixed(1)+' per 1,000 occupied homes in 2021.'
      if(turn)result=(turn.stamp?'Stamped! ':'')+'You guessed '+turn.guess+'. '+(turn.gap===0?'Exactly right.':turn.gap+' away.')
      show('grade',result)
      show('next',turn?(scores.length===deck.length?'Play again':'Next ward →'):'Play '+roundCount+' rounds')
      drawBags(w.bags,true)
    }
    show('scope',num(w.total)+' registrations · '+day(current().date)+' · '+keys.length+' wards')
    show('proof','Registrations can cover rooms or homes. They don’t measure bookings. '+current().date+' · Ward '+ward+' count ÷ city total × 100, rounded to the nearest bag.')
    $('recordLink').href=url('answer')
  }
  function compare(){
    const a=values[ward],b=values[rival],rate=mode==='rate'
    $('a').value=ward
    $('b').value=rival
    for(const o of $('b').options)o.disabled=o.value===ward
    $('counts').setAttribute('aria-pressed',String(!rate))
    $('rates').setAttribute('aria-pressed',String(rate))
    $('flip').hidden=!rankSwitch(values)
    const label=rate?'Registrations per 1,000 homes counted as occupied in 2021':'Short-term rental registrations'
    show('duelDate',day(current().date)+' · '+label)
    for(const [row,suffix] of [[a,'A'],[b,'B']]){
      show('name'+suffix,row.name+' · #'+(rate?row.rateRank:row.rank))
      show('amt'+suffix,rate?row.rate.toFixed(1):num(row.count))
      $('bar'+suffix).style.width=100*row[mode]/Math.max(a[mode],b[mode])+'%'
      show('label'+suffix,num(row.count)+' registrations · '+num(row.dwellings)+' homes in 2021')
    }
    function leader(metric){
      const tied=a[metric]===b[metric]
      return tied?'Tie':(a[metric]>b[metric]?a.name:b.name)+' leads'
    }
    show('lead',leader('count')+' by total registrations. '+leader('rate')+' per 1,000 homes.')
    show('duelProof','Wards '+ward+' and '+rival+' · '+current().date+'. Divide registrations by occupied homes, then multiply by 1,000. Ranks use unrounded values.')
  }
  function refresh(){
    values=measureWards(areas,current())
    rival=otherWard(keys,ward,rival)
    $('pick').value=ward;$('mode').value=mode;$('when').value=index
    render()
    compare()
    suitcase()
    route()
  }
  function select(k,when,which){
    if(k===rival)rival=ward
    ward=k
    index=when
    scores=[]
    if(which==='play')begin()
    else view=which
    refresh()
  }
  function jump(which){
    select(ward,index,which)
    const section=which==='play'?'game':which==='map'?'wardMap':'duel'
    focus(section)
  }
  $('reveal').onclick=()=>{
    if(view!=='play')return
    scores.push(score(values[ward],guess))
    view='answer'
    suitcase();route()
    focus('revealTitle','board')
  }
  $('next').onclick=()=>{
    if(!scores.length||scores.length===deck.length)begin()
    else {
      ward=deck[scores.length]
      guess=defaults.guess
      view='play'
    }
    refresh();focus('question','board')
  }
  for(const b of document.querySelectorAll('[data-jump]'))b.onclick=()=>jump(b.dataset.jump)
  $('station').onchange=e=>select(e.target.value,index,view==='play'?'play':'answer')
  $('flightDate').onchange=e=>{
    $('missing').hidden=true
    select(ward,+e.target.value,view==='play'?'play':'answer')
  }
  $('a').onchange=e=>select(e.target.value,index,'compare')
  $('b').onchange=e=>{rival=e.target.value;select(ward,index,'compare')}
  $('flip').onclick=()=>{
    const [a,b]=rankSwitch(values)
    mode='count';rival=b;select(a,index,'compare')
    $('rates').focus({preventScroll:true})
  }
  for(const [id,m] of [['counts','count'],['rates','rate']]){
    $(id).onclick=()=>{mode=m;select(ward,index,'compare')}
  }
  function restore(){
    const explicitView=new URLSearchParams(location.hash.slice(1)).has('view')
    const linked=readLink(data,location.hash)
    ward=linked.ward;index=linked.index;rival=linked.rival;mode=linked.mode
    $('missing').hidden=!linked.dateMissing
    jumps.hidden=$('game').hidden=$('duel').hidden=false
    select(ward,index,linked.view)
    if(explicitView&&!linked.dateMissing){
      const panel=linked.view==='compare'?'duel':linked.view==='map'?'wardMap':'game'
      const open=()=>$(panel).scrollIntoView({block:'start'})
      if(document.readyState==='complete')open()
      else window.addEventListener('load',open,{once:true})
    }
  }
  window.addEventListener('hashchange',restore)
  restore()
  return ()=>{
    $('missing').hidden=true
    mode=$('mode').value
    select($('pick').value,+$('when').value,'map')
  }
}
