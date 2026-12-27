import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStructured} from './analysis-engine.mjs';
import {resolveLinks,suggestLinks} from './linking.mjs';

for(const mode of ['rules','hybrid']){
 test(mode+' requires a human decision for generic fee wording',()=>{
  const old='The application fee for a parking permit is £30.';
  for(const next of ['For a parking permit, a fee of £35 is charged.',
   'For a parking permit, the fee is now £35.',
   'The fee for a parking permit is now £35.',
   'A fee of £35 applies to a parking permit.']){
   const r=analyzeStructured({old,next,mode});
   assert.equal(r.suggestions.length,1,next);
   assert.equal(r.findings.length,0,next);
   const s=r.suggestions[0];
   assert.equal(s.modelScore,null);
   const linked=resolveLinks(r.claims,r.coverage,r.suggestions,[s.id]);
   assert.equal(linked.findings.length,1,next);
   assert.equal(linked.findings[0].type,'changed');
   assert.equal(linked.findings[0].old[0].value,30);
   assert.equal(linked.findings[0].next[0].value,35);
   assert.equal(linked.findings[0].next[0].quote,next);
   const rejected=resolveLinks(r.claims,r.coverage,r.suggestions,[],[s.id]);
   assert.deepEqual(new Set(rejected.findings.map(f=>f.type)),new Set(['added','not-found']));
  }
 });
}
test('fee links do not cross scopes, currencies or explicit fee subtypes',()=>{
 const claim=(field,scope,version)=>({kind:'amount',field,scope,version,value:30,quote:field});
 const old=claim('application fee GBP','parking permit','old');
 for(const next of [claim('fee EUR','parking permit','new'),
  claim('fee GBP','fishing permit','new'),
  claim('renewal fee GBP','parking permit','new')]){
  assert.equal(suggestLinks([old,next]).length,0);
 }
 const generic=claim('fee GBP','parking permit','new');
 assert.equal(suggestLinks([old,generic,{...generic,quote:'Another fee.'}]).length,0);
});
