import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessReview} from './review-completion.mjs';

test('checked source excerpts still block completion until resolved',()=>{
 const a=assessReview({claims:[{}],coverage:[{id:'x'}],coverageReviews:{x:{disposition:'checked'}}});
 assert.equal(a.canAttest,false);assert.equal(a.blockers[0].type,'source');
});
test('finding decisions need reasons and confirmed changes remain follow-up',()=>{
 const input={claims:[{}],findings:[{id:'a'},{id:'b'}],reviews:{a:{disposition:'confirmed',note:'Check with owner'},b:{disposition:'dismissed',note:'  '}}};
 assert.deepEqual(assessReview(input).blockers.map(b=>b.type),['note']);
 input.reviews.b.note='Same rule';const a=assessReview(input);
 assert.equal(a.canAttest,true);assert.equal(a.followUp,1);
});
test('one-to-one term decisions resolve competing candidates',()=>{
 const s=[{id:'a',scope:'s',oldField:'x',newField:'y'},{id:'b',scope:'s',oldField:'x',newField:'z'}];
 assert.equal(assessReview({claims:[{}],suggestions:s}).blockers.length,2);
 assert.equal(assessReview({claims:[{}],suggestions:s,links:[s[0]]}).canAttest,true);
 assert.equal(assessReview({claims:[{}],suggestions:s,rejectedLinks:['a','b']}).canAttest,true);
 assert.equal(assessReview({}).canAttest,false);
});
