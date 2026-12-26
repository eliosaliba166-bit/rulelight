import test from 'node:test';
import assert from 'node:assert/strict';
import {additionalFeeClaim} from './fee-phrasing.mjs';
import {extractRules,compare} from './core.mjs';
test('explicit fee prose retains the exact evidence and correct scope',()=>{
 const examples=[
  ['The application fee for travel passes has been raised to 45 USD.','application fee USD',45],
  ['Applicants are charged 45 USD when applying for travel passes.','application fee USD',45],
  ['The price of an application for travel passes is 45 USD.','application fee USD',45],
  ['A fee of 45 USD is payable for an application for travel passes.','application fee USD',45],
  ['Applications for travel passes are free of charge.','application fee',0],
  ['For travel passes, a fee of 45 USD is charged.','fee USD',45]
 ];
 for(const [text,field,value] of examples){
  const r=additionalFeeClaim(text,'new');
  assert.ok(r,text);assert.equal(r.scope,'travel passes');assert.equal(r.field,field.replace('application fee USD','application fee USD'));assert.equal(r.value,value);assert.equal(r.quote,text);
 }
});

test('fee prose integrates with structured comparison and retains source evidence',()=>{
 const old='The application fee for travel passes is 30 USD.';
 for(const next of [
  'The application fee for travel passes has been raised to 45 USD.',
  'Applicants are charged 45 USD when applying for travel passes.',
  'The price of an application for travel passes is 45 USD.',
  'A fee of 45 USD is payable for an application for travel passes.'
 ]){
  const changes=compare(extractRules(old,'old'),extractRules(next,'new')).filter(f=>f.type==='changed');
  assert.equal(changes.length,1,next);
  assert.equal(changes[0].old[0].value,30);assert.equal(changes[0].next[0].value,45);
  assert.equal(changes[0].next[0].quote,next);
 }
 const next='Applications for travel passes are free of charge.';
 const [change]=compare(extractRules(old,'old'),extractRules(next,'new')).filter(f=>f.type==='changed');
 assert.equal(change.next[0].value,0);assert.equal(change.next[0].currencyUnspecified,true);
});
test('uncertain, qualified or unknown fee statements abstain',()=>{
 for(const s of [
  'The application fee for travel passes may increase to 45 USD.',
  'The application fee for travel passes is up to 45 USD.',
  'The application fee for travel passes is 45 USD if you apply by post.',
  'The application fee for travel passes is now 45 XYZ.',
  'The application fee for travel passes has not been raised to 45 USD.',
  'Applications for travel passes are free of charge for students.',
  'The price of an application for travel passes is between 30 and 45 USD.'
 ])assert.equal(additionalFeeClaim(s,'new'),null,s);
});
