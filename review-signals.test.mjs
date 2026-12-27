import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSignals,restoreSignalReviews} from './review-signals.mjs';
import {assessReview} from './review-completion.mjs';
const data={claims:[{}],exceptionReview:[{id:'old:1',quote:'A waiver applies.'}],
 addedExceptionReview:[{id:'new:2',quote:'A new waiver applies.'}],
 statedDeadlines:[{side:'proposed',start:0,end:20,quote:'Deadline extended.'}],
 exemptionChanges:[{scope:'housing',document:'passport',old:{quote:'Old exemption.'},next:{quote:'New exemption.'}}]};
test('all prompt types require a source-bound decision and reason',()=>{
 const signals=reviewSignals(data);assert.equal(signals.length,4);
 assert.equal(assessReview(data).blockers.filter(b=>b.type==='signal').length,4);
 const signalReviews=Object.fromEntries(signals.map(s=>[s.id,{disposition:'checked',note:'Checked both notices.'}]));
 signalReviews[signals[0].id].disposition='follow-up';
 assert.equal(assessReview({...data,signalReviews}).canAttest,true);
 assert.equal(assessReview({...data,signalReviews}).followUp,1);
 signalReviews[signals[1].id].note='';assert.equal(assessReview({...data,signalReviews}).canAttest,false);
});
test('changed source wording cannot restore an earlier prompt decision',()=>{
 const [first]=reviewSignals(data),saved={[first.id]:{disposition:'checked',note:'Checked the source.'}};
 assert.equal(Object.keys(restoreSignalReviews(saved,data)).length,1);
 assert.equal(Object.keys(restoreSignalReviews(saved,{...data,exceptionReview:[{id:'old:1',quote:'Changed waiver.'}]})).length,0);
});
test('a reviewed source prompt or confirmed date comparison supports a source-only review',()=>{
 const source={exceptionReview:[{id:'old:1',quote:'A waiver applies.'}]};
 const [signal]=reviewSignals(source);
 assert.equal(assessReview(source).canAttest,false);
 assert.equal(assessReview({...source,signalReviews:{[signal.id]:{disposition:'checked',note:'Checked both notices.'}}}).canAttest,true);
 assert.equal(assessReview({deadlineReview:{confirmed:true,previous:{quote:'Old date'},proposed:{quote:'New date'}}}).canAttest,true);
 assert.equal(assessReview({deadlineReview:{confirmed:false,previous:{quote:'Old date'},proposed:{quote:'New date'}}}).canAttest,false);
});
