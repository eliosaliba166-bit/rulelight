import {test} from 'node:test';
import assert from 'node:assert/strict';
import {extractRules,compare} from './core.mjs';
test('explicit application action paraphrases compare by service and currency',()=>{
 const old=extractRules('An application for a parking permit costs 30 USD.','old');
 for(const next of ['It costs 45 USD to apply for a parking permit.',
  'The cost of applying for a parking permit is 45 USD.',
  'To apply for a parking permit, you pay 45 USD.',
  'A parking permit application costs 45 USD.']){
  const findings=compare(old,extractRules(next,'new'));
  assert.equal(findings[0]?.type,'changed',next);
  assert.equal(findings[0].next[0].quote,next);
 }
});
test('no implicit service, hypothetical, conditional or ambiguous money',()=>{
 for(const q of ['It costs 45 USD to apply for this.',
  'It costs up to 45 USD to apply for a parking permit.',
  'To apply for a parking permit, you pay 45 USD if approved.',
  'The cost of applying for a parking permit is $45.',
  'It would cost 45 USD to apply for a parking permit.',
  'An application for a parking permit or a licence costs 45 USD.']){
  assert.deepEqual(extractRules(q,'new'),[],q);
 }
 const [c]=extractRules('The cost of applying for a parking permit is $45.','new',{currencyContext:'CAD'});
 assert.equal(c.field,'application fee CAD');assert.equal(c.currencySource,'reviewer-declared');
});
