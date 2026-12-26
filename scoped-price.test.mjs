import test from 'node:test';
import assert from 'node:assert/strict';
import {extractRules,compare} from './core.mjs';
const changes=(a,b,context='')=>compare(extractRules(a,'old',{currencyContext:context}),
 extractRules(b,'new',{currencyContext:context})).filter(f=>f.type==='changed');
test('named service charges retain amount, currency, charge type and unit',()=>{
 const [f]=changes('For parking permit, we charge GBP 20 per year.',
  'For parking permit, the fee will increase to £25 per year.');
 assert.equal(f.scope,'parking permit');assert.equal(f.old[0].feeBasis,'year');
 assert.equal(f.next[0].value,25);
 const [deposit]=changes('For hall booking, the deposit costs EUR 10.',
  'For hall booking, the deposit will increase to €12.');
 assert.equal(deposit.old[0].field,'deposit EUR');
});
test('ambiguous dollars require declaration and conditional prices stay unresolved',()=>{
 const a='For parking permit, we charge $20.',b='For parking permit, we charge $25.';
 assert.equal(changes(a,b).length,0);assert.equal(changes(a,b,'USD').length,1);
 for(const s of ['For parking permit, we charge up to GBP 20.',
  'For parking permit, we charge GBP 20 if approved.',
  'For parking permit, the fee is GBP 20 per year or GBP 5 per month.'])
  assert.equal(extractRules(s,'old').length,0,s);
});
test('a no-fee statement preserves its unspecified currency',()=>{
 const [f]=changes('For hall booking, we charge GBP 10.','For hall booking, there is no fee.');
 assert.equal(f.next[0].value,0);assert.equal(f.next[0].currencyUnspecified,true);
 assert.match(f.effect,/does not specify a currency/);
});
test('application cost wording aligns with the named application fee',()=>{
 const [f]=changes('The application fee for parking permit is GBP 20.',
  'A parking permit application costs £25.');
 assert.equal(f.scope,'parking permit');assert.equal(f.field,'application fee GBP');
});
