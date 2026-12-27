import test from 'node:test';
import assert from 'node:assert/strict';
import {policyReviews} from './policy-review.mjs';
import {createPolicyCheck,runPolicyCheck} from './policy-regression.mjs';
const old='For a housing renewal, identity evidence can be a passport or a driving licence.';
const proposed='For a housing renewal, identity evidence can be a passport or an identity card.';
const items=(a,b)=>[{id:'o',version:'old',quote:a},{id:'n',version:'new',quote:b}];
const confirmed={disposition:'confirmed',note:'Checked both notices.'};
const finding=()=>policyReviews(items(old,proposed))[0];
test('only a reasoned confirmation can create a policy check',()=>{
 assert.throws(()=>createPolicyCheck(finding(),{disposition:'dismissed',note:'Reviewed'}));
 assert.throws(()=>createPolicyCheck(finding(),{disposition:'confirmed',note:'no'}));
 assert.equal(createPolicyCheck(finding(),confirmed).evidence.proposed,proposed);
});
test('check compares options without treating reordered options as a change',()=>{
 const check=createPolicyCheck(finding(),confirmed);
 assert.equal(runPolicyCheck(check,proposed).status,'passed');
 assert.equal(runPolicyCheck(check,'For a housing renewal, identity evidence can be an identity card or a passport.').status,'passed');
 assert.equal(runPolicyCheck(check,old).status,'failed');
});
test('missing scope, competing statements and unparsed exceptions stay inconclusive',()=>{
 const check=createPolicyCheck(finding(),confirmed);
 for(const notice of ['For a travel pass, identity evidence can be a passport.',
  proposed+'\n'+old,proposed+'\nAn exception may apply.',
  '# Housing\n'+proposed,proposed+'\nContext: Different service.'])
  assert.equal(runPolicyCheck(check,notice).status,'inconclusive',notice);
});
test('standalone numeric checks require the same context and unit',()=>{
 const context='Context: Same submission.';
 const rows=[...items('Keep offer prices firm for at least 30 calendar days.',
  'Keep offer prices firm for at least 45 calendar days.'),{id:'oc',version:'old',quote:context},{id:'nc',version:'new',quote:context}];
 const check=createPolicyCheck(policyReviews(rows)[0],confirmed);
 assert.equal(runPolicyCheck(check,context+'\nKeep offer prices firm for at least 45 calendar days.').status,'passed');
 assert.equal(runPolicyCheck(check,context+'\nKeep offer prices firm for at least 30 calendar days.').status,'failed');
 assert.equal(runPolicyCheck(check,'Keep offer prices firm for at least 45 calendar days.').status,'inconclusive');
 assert.equal(runPolicyCheck(check,context+'\nKeep offer prices firm for at least 45 business days.').status,'inconclusive');
});
test('format checks detect changed allowed formats',()=>{
 const check=createPolicyCheck(policyReviews(items('Submit the offer as one PDF file only.',
  'Submit the offer as one DOCX file only.'))[0],confirmed);
 assert.equal(runPolicyCheck(check,'Submit the offer as one DOCX file only.').status,'passed');
 assert.equal(runPolicyCheck(check,'Submit the offer as one PDF file only.').status,'failed');
 assert.throws(()=>runPolicyCheck({...check,formatVersion:9},proposed));
});

test('standalone evidence lists retain exclusivity and compare only one scoped clause',()=>{
 const a='A current lease or a landlord statement is acceptable.',b='Only a current lease is acceptable.';
 const f=policyReviews(items(a,b))[0];assert.equal(f.dimension,'Evidence options');
 assert.ok(f.impact.rows.some(r=>r.option==='landlord statement'&&r.proposed==='Not mentioned'));
 const check=createPolicyCheck(f,confirmed);
 assert.equal(runPolicyCheck(check,b).status,'passed');
 assert.equal(runPolicyCheck(check,'A current lease is acceptable.').status,'failed');
 const exclusive=policyReviews(items('A current lease is acceptable.',b))[0];
 assert.match(exclusive.impact.summary,/explicitly limits/);
 assert.deepEqual(policyReviews(items(a,'A landlord statement or a current lease is acceptable.')),[]);
 assert.deepEqual(policyReviews(items('Bring a passport if requested.','Bring a licence if requested.')),[]);
 const rows=items('Bring a passport.','Bring a licence.');
 rows.push({id:'extra',version:'new',quote:'An exception may apply.'});
 assert.deepEqual(policyReviews(rows),[]);
});

test('confirmed requirement timing can be checked in a later revision',()=>{
 const a='Housing renewal: applicants must provide proof of address.';
 const b='Housing renewal: applicants must provide proof of address within 30 days.';
 const check=createPolicyCheck(policyReviews(items(a,b))[0],confirmed);
 assert.equal(runPolicyCheck(check,b).status,'passed');
 assert.equal(runPolicyCheck(check,a).status,'failed');
 assert.equal(runPolicyCheck(check,b.replace('30 days','45 days')).status,'failed');
 assert.equal(runPolicyCheck(check,b.replace('30 days','30 days of application')).status,'inconclusive');
 assert.equal(runPolicyCheck(check,b.replace('Housing renewal','Travel renewal')).status,'inconclusive');
});

test('single-modal prose changes retain exact wording without inferring legal effect',async()=>{
 const {analyzeStructured}=await import('./analysis-engine.mjs');
 const a='Visitors must keep the reference number for future correspondence.';
 const b='Visitors should keep the reference number for future correspondence.';
 const r=analyzeStructured({old:a,next:b,mode:'hybrid'});
 const f=r.findings.find(x=>x.dimension==='Modal wording');
 assert.ok(f);assert.equal(f.type,'policy-review');assert.equal(f.old[0].quote,a);assert.equal(f.next[0].quote,b);
 assert.match(f.effect,/must.*should/);assert.equal(r.claims.length,0);
});

test('modal review refuses multiple modals, changed content, different scopes and duplicates',()=>{
 const a='Visitors must keep the reference number.';
 const b='Visitors may keep the reference number.';
 assert.equal(policyReviews(items(a,b)).filter(f=>f.dimension==='Modal wording').length,1);
 for(const next of ['Visitors may keep another number.','Visitors may keep or must share the reference number.',
  'Visitors may keep the reference number?'])
  assert.equal(policyReviews(items(a,next)).filter(f=>f.dimension==='Modal wording').length,0);
 const rows=items(a,b);rows[0].scopeHint='housing';rows[1].scopeHint='travel';
 assert.equal(policyReviews(rows).length,0);
 rows[1].scopeHint='housing';rows.push({...rows[0],id:'old:1'});
 assert.equal(policyReviews(rows).length,0);
});

test('modal wording revision check stays limited to one matching sentence',()=>{
 const a='Applicants must retain the reference number.';
 const b='Applicants may not retain the reference number.';
 const check=createPolicyCheck(policyReviews(items(a,b))[0],confirmed);
 assert.equal(runPolicyCheck(check,b).status,'passed');
 assert.equal(runPolicyCheck(check,a).status,'failed');
 assert.equal(runPolicyCheck(check,b+' Another condition applies.').status,'inconclusive');
 assert.equal(runPolicyCheck(check,b.replace('reference number','receipt')).status,'inconclusive');
});
