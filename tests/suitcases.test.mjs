import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {deal,measureWards,readLink,rankSwitch,score,otherWard} from '../web/model.mjs'

const source=readFileSync(new URL('../web/data.js',import.meta.url),'utf8')
const data=JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''))
const published=data.history.find(r=>r.date==='2026-12-24')
const wards=measureWards(data.areas,published)
test('Toronto 24 December 2026. Convert registrations to a rounded number of suitcases',()=>{
  assert.equal(wards[10].count,2551)
  assert.equal(wards[10].total,8462)
  assert.equal(wards[10].share.toFixed(1),'30.1')
  assert.equal(wards[10].bags,30)
  assert.equal(wards[10].rate.toFixed(1),'31.6')
  assert.ok(score(wards[10],29).stamp)
  assert.ok(score(wards[10],31).stamp)
  assert.ok(!score(wards[10],28).stamp)
  assert.equal(score(wards[10],30).gap,0)
  assert.equal(wards[10].rank,1)
})
test('Comparing to occupied homes flips second and third places',()=>{
  assert.deepEqual(rankSwitch(wards),['13','11'])
  assert.deepEqual([wards[13].rank,wards[11].rank],[2,3])
  assert.deepEqual([wards[13].rateRank,wards[11].rateRank],[3,2])
  assert.deepEqual([wards[13].rate.toFixed(1),wards[11].rate.toFixed(1)],['13.4','14.8'])
})
test('Extra area, tied ranks, no reversal, tiny shares and no fake whole suitcase',()=>{
  const area={name:'Test',dwellings:1000}
  const w=measureWards({1:area,2:area,26:area},{counts:{1:2000,2:2000,26:5}})
  assert.equal(w[2].rank,1)
  assert.equal(w[26].rateRank,3)
  assert.equal(w[26].bags,0)
  assert.equal(rankSwitch(w),null)
  assert.equal(readLink({areas:w,history:[published]},'#ward=26&other=2').ward,'26')
  assert.throws(()=>measureWards({1:area},{counts:{1:0}}))
})
test('Five different wards starting at the selected one or all available if fewer',()=>{
  const hand=deal(Object.keys(wards),'13',()=>0.5)
  assert.equal(hand[0],'13')
  assert.equal(hand.length,5)
  assert.equal(new Set(hand).size,5)
  assert.deepEqual(deal(['10','11'],'11'),['11','10'])
  assert.equal(otherWard(['10','13'],'13','13'),'10')
})
test('Share the correct dated result through updates. Unavailable files warn and open in play mode',()=>{
  const future={...data,history:[published,{...published,date:'2027-01-01'}]}
  assert.equal(readLink(future,'').index,1)
  assert.deepEqual(readLink(future,'#ward=10&date=2026-12-24&view=answer&score=1'),{
    ward:'10',rival:'13',index:0,view:'answer',mode:'count',dateMissing:false
  })
  const missing=readLink(future,'#date=1980-01-01&view=answer&ward=bad&other=bad')
  assert.equal(missing.view,'play')
  assert.equal(missing.index,1)
  assert.ok(missing.dateMissing)
  assert.equal(missing.ward,'10')
  assert.equal(missing.rival,'13')
})
