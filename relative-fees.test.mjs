import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStructured} from './analysis-engine.mjs';

test('relative fees require a unique explicit matching baseline and retain both quotes',()=>{
 const old='Travel pass renewal: the fee is 30 USD.';
 const next='Travel pass renewal: the fee has been increased by 15 USD.';
 for(const mode of ['rules','hybrid']){
  const r=analyzeStructured({old,next,mode}),f=r.findings.find(x=>x.type==='changed');
  assert.equal(f.next[0].value,45);assert.deepEqual(f.next[0].derivedFrom,{quote:old,delta:15});
  assert.match(f.effect,/calculated amount/);
  for(const baseline of [old.replace('Travel pass renewal','Parking permit'),old.replace('USD','GBP'),old+'\n'+old]){
   const result=analyzeStructured({old:baseline,next,mode});
   assert.ok(!result.findings.some(x=>x.type==='changed'));assert.ok(result.coverage.some(x=>x.quote===next));
  }
 }
});
test('relative reductions cannot go below zero or infer conditional amounts',()=>{
 const old='Housing: the fee is 10 GBP.';
 for(const next of ['Housing: the fee has been reduced by 15 GBP.',
  'Housing: the fee has been reduced by 5 GBP if approved.',
  'Housing: the fee has not been reduced by 5 GBP.']){
  assert.ok(!analyzeStructured({old,next,mode:'rules'}).findings.some(x=>x.type==='changed'),next);
 }
});
