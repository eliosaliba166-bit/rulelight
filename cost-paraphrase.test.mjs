import test from 'node:test';
import assert from 'node:assert/strict';
import {extractRules} from './core.mjs';
test('explicit application costs preserve scope and currency',()=>{
 for(const text of ['A housing permit application costs 40 USD.','Applications for housing permit cost 40 USD.']){
  const [claim]=extractRules(text,'new');assert.ok(claim,text);
  assert.equal(claim.scope,'housing permit');assert.equal(claim.field,'application fee USD');
  assert.equal(claim.value,40);assert.equal(claim.quote,text);
 }
});
test('ambiguous currencies and exceptions remain unresolved',()=>{
 for(const text of ['A housing permit application costs $40.','A housing permit application costs 40 USD unless waived.',
  'Applications for housing and parking cost 40 USD.','A housing permit application costs 40 XYZ.']){
  assert.equal(extractRules(text,'new').length,0,text);
 }
});
