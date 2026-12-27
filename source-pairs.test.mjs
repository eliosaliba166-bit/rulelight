import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildSourcePair,currentSourcePairs,restoreSourcePairs} from './source-pairs.mjs';
import {assessReview} from './review-completion.mjs';
import {buildEvidenceLineage,verifyEvidenceLineage} from './evidence-lineage.mjs';
import {reviewReport} from './report.mjs';
const coverage=[
 {id:'old:1',version:'old',quote:'Bring an original.',scopeQuote:'Permit renewal'},
 {id:'new:1',version:'new',quote:'A copy may be used.',scopeQuote:'Permit renewal'},
 {id:'new:2',version:'new',quote:'A second condition applies.'}
];
const input={oldId:'old:1',newId:'new:1',relation:'changed',note:'The proposed wording permits a copy.',scopeConfirmed:true};
test('source comparisons require current opposing excerpts, scope confirmation and a reason',()=>{
 const p=buildSourcePair(coverage,input);
 assert.equal(p.old.quote,'Bring an original.');assert.equal(p.next.scopeQuote,'Permit renewal');
 for(const change of [{oldId:'new:1'},{scopeConfirmed:false},{note:'yes'},{relation:'eligible'}])
  assert.throws(()=>buildSourcePair(coverage,{...input,...change}));
 assert.equal(currentSourcePairs([p],coverage).length,1);
 assert.equal(currentSourcePairs([p],[...coverage.slice(0,1),{...coverage[1],scopeQuote:'Other service'}]).length,0);
});
test('restore rejects altered sources, duplicate pairings and unsupported decisions',()=>{
 const p=buildSourcePair(coverage,input);
 const restored=restoreSourcePairs([p,p,{...p,relation:'eligible'}],coverage);
 assert.equal(restored.pairs.length,1);assert.equal(restored.skipped,2);
 assert.equal(restoreSourcePairs([p],[coverage[0],{...coverage[1],quote:'Changed.'}]).skipped,1);
});
test('review completion accounts for human decisions and leaves unclear or unpaired excerpts open',()=>{
 const p=buildSourcePair(coverage,input);
 const a=assessReview({coverage,sourcePairs:[p]});
 assert.equal(a.followUp,1);assert.deepEqual(a.blockers.map(b=>b.id),['new:2']);
 const unclear=buildSourcePair(coverage,{...input,relation:'unclear'});
 assert.equal(assessReview({coverage,sourcePairs:[unclear]}).canAttest,false);
 assert.equal(assessReview({coverage:coverage.slice(0,2),sourcePairs:[p]}).canAttest,true);
});
test('human comparisons appear in reports and content-addressed evidence',async()=>{
 const p=buildSourcePair(coverage,input);
 const record={notices:{previous:'Permit renewal\nBring an original.',proposed:'Permit renewal\nA copy may be used.'},
  findings:[],coverage:coverage.slice(0,2),sourcePairs:[p]};
 const lineage=await buildEvidenceLineage(record);
 assert.ok(lineage.nodes.some(n=>n.type==='human-source-comparison'));
 assert.deepEqual(lineage.unlocated,[]);
 assert.equal((await verifyEvidenceLineage({...record,lineage})).valid,true);
 assert.equal((await verifyEvidenceLineage({...record,sourcePairs:[{...p,note:'Changed reason'}],lineage})).valid,false);
 const report=reviewReport(record);assert.ok(report.includes('Human source comparison | changed'));
 assert.ok(report.includes(input.note));
});
import {buildSourcePairDraft} from './source-pairs.mjs';
test('reviewer guidance draft stays bound to a changed source pair through restore',async()=>{
 const pair=buildSourcePair(coverage,input);
 const draft=buildSourcePairDraft(pair,{title:'Permit guidance',replacement:'Explain when a copy can be used.',
  ownerRole:'Guidance editor',acceptanceCheck:'Check the proposed notice.'});
 assert.equal(draft.publicationAuthorized,false);
 assert.throws(()=>buildSourcePairDraft({...pair,relation:'same'},draft));
 assert.throws(()=>buildSourcePairDraft(pair,{...draft,replacement:''}));
 const saved={...pair,draft};
 assert.deepEqual(restoreSourcePairs([saved],coverage).pairs[0].draft,draft);
 assert.equal(restoreSourcePairs([saved],[...coverage.slice(0,1),{...coverage[1],quote:'Other wording.'}]).skipped,1);
 const record={notices:{previous:'Permit renewal\nBring an original.',proposed:'Permit renewal\nA copy may be used.'},
  findings:[],coverage:coverage.slice(0,2),sourcePairs:[saved]};
 const lineage=await buildEvidenceLineage(record);
 assert.ok(reviewReport(record).includes(draft.replacement));
 assert.equal((await verifyEvidenceLineage({...record,sourcePairs:[{...saved,draft:{...draft,replacement:'Changed draft.'}}],lineage})).valid,false);
});
