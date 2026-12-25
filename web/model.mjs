// Public choices only. Guesses and stamps never enter a link.
export const defaults = {ward:'10', rival:'13', rounds:5, allowance:1, guess:5}

export function readLink({areas,history}, hash) {
  const p=new URLSearchParams(hash.replace(/^#/,''))
  const keys=Object.keys(areas)
  const ward=keys.includes(p.get('ward'))?p.get('ward'):keys.includes(defaults.ward)?defaults.ward:keys[0]
  const index=history.findIndex(row=>row.date===p.get('date'))
  const dateMissing=p.has('date')&&index<0
  return {
    ward, index:index<0?history.length-1:index, dateMissing,
    view:dateMissing?'play':['answer','map','compare'].includes(p.get('view'))?p.get('view'):'play',
    mode:p.get('mode')==='rate'?'rate':'count',
    rival:otherWard(keys,ward,p.get('other'))
  }
}

export function otherWard(keys,ward,preferred) {
  return [preferred,defaults.rival,defaults.ward,...keys].find(k=>k!==ward&&keys.includes(k))
}

export function deal(keys,first,random=Math.random) {
  const rest=keys.filter(k=>k!==first)
  const hand=[first]
  while(hand.length<defaults.rounds && rest.length){
    hand.push(...rest.splice(Math.floor(random()*rest.length),1))
  }
  return hand
}

export function measureWards(areas,record) {
  const entries=Object.entries(record.counts)
  const total=entries.reduce((n,[,count])=>n+count,0)
  if(!total)throw new Error('City total required')
  const wards=entries.map(([key,count])=>{
    const {name,dwellings}=areas[key]
    const share=100*count/total
    return {key,name,count,dwellings,total,share,bags:Math.round(share),rate:1000*count/dwellings}
  })
  return Object.fromEntries(wards.map(w=>[w.key,{...w,
    rank:1+wards.filter(x=>x.count>w.count).length,
    rateRank:1+wards.filter(x=>x.rate>w.rate).length
  }]))
}

export function score(ward,guess) {
  const gap=Math.abs(ward.bags-guess)
  return {ward,guess,gap,stamp:gap<=defaults.allowance}
}

// A fresh edition can have a different pair or no reversal at all.
export function rankSwitch(wards) {
  const sorted=Object.values(wards).sort((a,b)=>b.count-a.count)
  for(const a of sorted) {
    const b=sorted.find(b=>a.count>b.count&&a.rate<b.rate)
    if(b)return [a.key,b.key]
  }
  return null
}
