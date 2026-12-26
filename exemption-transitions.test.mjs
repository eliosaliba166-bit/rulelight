import test from 'node:test';
import assert from 'node:assert/strict';
import {compareExemptionBoundaries,exemptionStatements} from './exemption-transitions.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
const a='For community transport, residents under 18 are exempt from submitting the travel form.';
const b='For community transport, residents aged 18 or younger are exempt from submitting the travel form.';
test('explicit age boundaries preserve inclusivity and evidence in both modes',()=>{
 const [change]=compareExemptionBoundaries(a,b);
 assert.equal(change.previousBoundary,'age < 18');assert.equal(change.proposedBoundary,'age <= 18');
 assert.equal(change.old.quote,a);assert.equal(change.next.quote,b);
 for(const mode of ['rules','hybrid'])assert.deepEqual(analyzeStructured({old:a,next:b,mode}).exemptionChanges,[change]);
});
test('different services, populations and documents are never paired',()=>{
 for(const next of [b.replace('community transport','school transport'),b.replace('residents','students'),
  b.replace('travel form','identity card'),b+'\n'+b])assert.deepEqual(compareExemptionBoundaries(a,next),[]);
});
test('negated, conditional and ambiguous boundaries stay unresolved',()=>{
 for(const s of [b.replace('are exempt','are not exempt'),b.replace('are exempt','may be exempt'),
  b.replace('18 or younger','18 or older if approved'),b.replace('18 or younger','180 or younger')])
  assert.deepEqual(exemptionStatements(s),[],s);
 assert.deepEqual(compareExemptionBoundaries(a,a),[]);
});
test('explicit group changes compare sets without conflating services',()=>{
 const a='For training grant, apprentices are exempt from submitting the form.';
 const b='For training grant, apprentices and full-time students are exempt from submitting the form.';
 const [change]=compareExemptionBoundaries(a,b);
 assert.equal(change.changeKind,'population');assert.equal(change.proposedBoundary,'apprentices or full-time students');
 assert.deepEqual(compareExemptionBoundaries(a,b.replace('training grant','housing grant')),[]);
 assert.deepEqual(compareExemptionBoundaries(b,b.replace('apprentices and full-time students','full-time students and apprentices')),[]);
});
