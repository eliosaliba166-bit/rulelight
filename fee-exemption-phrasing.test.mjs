import test from 'node:test';
import assert from 'node:assert/strict';
import {extractRules,compare} from './core.mjs';
import {possibleRemovedExceptions} from './exception-review.mjs';
const claims=(s,v)=>extractRules(s,v);
const changes=(a,b)=>compare(claims(a,'old'),claims(b,'new')).filter(f=>f.type==='changed');
test('explicit application price paraphrases retain scope and currency',()=>{
 const old='The application fee for housing permit is 30 USD.';
 for(const next of ['A housing permit application costs 45 USD.','Applications for housing permit cost 45 USD.',
  'We charge 45 USD for a housing permit application.','The application fee for housing permit will increase to 45 USD.',
  'The housing permit application fee will increase to 45 USD.']){
  const f=changes(old,next);assert.equal(f.length,1,next);assert.equal(f[0].next[0].value,45);
 }
});
test('free application compares without inventing a currency',()=>{
 const f=changes('The application fee for housing permit is 30 USD.','There is no application fee for housing permit.');
 assert.equal(f.length,1);assert.equal(f[0].next[0].currencyUnspecified,true);
 assert.match(f[0].effect,/does not specify a currency/);
 assert.equal(changes('There is no application fee for housing permit.','The application fee for housing permit is 0 USD.').length,0);
});
test('conditional or ambiguous prices stay out of automatic extraction',()=>{
 for(const s of ['We charge up to 45 USD for a housing permit application.',
  'A housing permit application costs 45 dollars.','A housing permit application costs 45 USD if filed late.',
  'There is no application fee for housing permit unless filed late.']){
  assert.equal(claims(s,'new').length,0,s);
 }
});
test('exception review detects deletion, narrower age, rewording and service swaps',()=>{
 const old='# Housing\nApplicants under 18 are exempt from submitting ID.';
 for(const next of ['# Housing\nApplicants must submit ID.',
  '# Housing\nApplicants under 16 are exempt from submitting ID.',
  '# Housing\nApplicants under 18 need not submit ID.',
  '# Transport\nApplicants under 18 are exempt from submitting ID.']){
  assert.equal(possibleRemovedExceptions(old,next).length,1,next);
 }
 assert.equal(possibleRemovedExceptions(old,old).length,0);
 assert.equal(possibleRemovedExceptions('The fee is 30 USD.','The fee is 45 USD.').length,0);
});
