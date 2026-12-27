import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractRules,compare} from './core.mjs';

const prefix='Travel pass renewal: ';
test('service-prefixed fee paraphrases compare with the explicit baseline',()=>{
 const old=extractRules(prefix+'the fee is 30 USD.','old');
 for(const body of ['the rate is now 45 USD.','you will pay 45 USD to renew.',
  'a payment of 45 USD is due with each renewal.','the fee is set at 45 USD from 1 March.',
  'renewing now costs 45 USD instead of 30 USD.']){
  const next=extractRules(prefix+body,'new'),[finding]=compare(old,next);
  assert.equal(finding?.type,'changed',body);assert.equal(finding.next[0].value,45);
  assert.equal(finding.next[0].quote,prefix+body);
 }
 const [free]=compare(old,extractRules(prefix+'no fee is charged for renewal.','new'));
 assert.equal(free.type,'changed');assert.equal(free.next[0].value,0);
});
test('symbols, currency context and conflicting stated baselines remain explicit',()=>{
 assert.equal(extractRules(prefix+'the fee is 1,000 USD.','new')[0].value,1000);
 const a=extractRules(prefix+'the application fee is £30.','old');
 const b=extractRules(prefix+'the application fee is £45.','new');
 assert.equal(compare(a,b)[0].type,'changed');assert.equal(b[0].field,'application fee GBP');
 assert.deepEqual(extractRules(prefix+'the fee is $45.','new'),[]);
 assert.equal(extractRules(prefix+'the fee is $45.','new',{currencyContext:'USD'})[0].currencySource,'reviewer-declared');
 const old=extractRules(prefix+'the fee is 30 USD.','old');
 const next=extractRules(prefix+'renewing now costs 45 USD instead of 25 USD.','new');
 assert.equal(compare(old,next)[0].type,'conflict');
});
test('ranges, conditions, hypotheses, negation and ambiguous scope abstain',()=>{
 for(const body of ['the fee is up to 45 USD.','the fee is between 40 and 50 USD.',
  'the fee may increase to 45 USD.','the fee has not been raised to 45 USD.',
  'the fee is 45 USD if you apply by post.','the fee is set at 45 USD from next month.',
  'a payment of 45 USD is due with each renewal.']){
  const scope=body.startsWith('a payment')?'Travel pass: ':prefix;
  assert.deepEqual(extractRules(scope+body,'new'),[],body);
 }
});
