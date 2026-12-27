import test from 'node:test';
import assert from 'node:assert/strict';
import {compareRelativeWindows,relativeWindowStatements} from './relative-window.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
import {reviewSignals,restoreSignalReviews} from './review-signals.mjs';
import {assessReview} from './review-completion.mjs';
import {reviewReport} from './report.mjs';
const old='The permit expires 30 business days after you submit the request.';
const next='The permit expires 21 business days after you submit the request.';
test('same statement and anchor yields a source-bound period prompt',()=>{
 const [x]=compareRelativeWindows(old,next);
 assert.equal(x.old.value,30);assert.equal(x.next.value,21);assert.equal(x.old.unit,'business day');
 assert.equal(x.old.quote,old);assert.equal(x.next.quote,next);
});
test('supported validity wording retains units and direction',()=>{
 const [x]=compareRelativeWindows('The pass is valid for 7 days from issue.',
  'The pass is valid for 14 days from issue.');
 assert.equal(x.next.value,14);assert.equal(x.old.unit,'day');
});
test('different scope, units, anchors and duplicate statements are withheld',()=>{
 for(const n of [next.replace('permit','pass'),next.replace('business ',''),next.replace('submit','receive'),old])
  assert.equal(compareRelativeWindows(old,n).length,0,n);
 assert.equal(compareRelativeWindows(old+'\n'+old,next).length,0);
});
test('conditional, ambiguous and out-of-range durations are withheld',()=>{
 for(const s of ['The permit expires up to 30 days after issue.',
  'The permit expires 30 days after issue if approved.',
  'The permit may expire 30 days after issue.',
  'The permit expires 0 days after issue.',
  'The permit expires 9999 days after issue.',
  'The permit expires 30 days after issue or renewal.',
  'The permit expires 30 days after 1 March.'])
  assert.equal(relativeWindowStatements(s).length,0,s);
});
test('real phrasing remains a prompt requiring a source-bound decision',()=>{
 const a='The verification code will expire 30 days after the date when you submit your request.';
 const b=a.replace('30 days','21 days');
 const r=analyzeStructured({old:a,next:b,mode:'rules'}),signals=reviewSignals(r);
 const s=signals.find(x=>x.kind==='relative-window');assert.ok(s);
 assert.equal(assessReview(r).canAttest,false);
 const saved={[s.id]:{disposition:'checked',note:'Same service and trigger checked.'}};
 assert.equal(restoreSignalReviews(saved,r)[s.id].note,'Same service and trigger checked.');
 assert.equal(Object.keys(restoreSignalReviews(saved,{...r,relativeWindowChanges:[]})).length,0);
 const report=reviewReport({...r,signalReviews:saved});
 assert.ok(report.includes(a)&&report.includes(b)&&report.includes('relative-window'));
});
