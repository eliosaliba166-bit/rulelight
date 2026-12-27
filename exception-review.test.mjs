import test from 'node:test';
import assert from 'node:assert/strict';
import {possibleRemovedExceptions,possibleAddedExceptions} from './exception-review.mjs';
test('new exception wording is flagged on the proposed side without claiming a removal',()=>{
 const old='For housing, applicants must provide ID.',next=old+' Students are exempt from submitting ID.';
 const [flag]=possibleAddedExceptions(old,next);
 assert.equal(flag.id.startsWith('new:'),true);assert.match(flag.quote,/Students are exempt/);
 assert.deepEqual(possibleAddedExceptions(next,next),[]);
});
test('a missing exception is flagged for review without asserting removal',()=>{
 const previous='Housing renewal: applicants must provide ID. Applicants under 18 are exempt unless a guardian applies.';
 const proposed='Housing renewal: applicants must provide ID.';
 const prompts=possibleRemovedExceptions(previous,proposed);
 assert.equal(prompts.length,1);assert.match(prompts[0].quote,/unless a guardian/);
 assert.match(prompts[0].reason,/rewording, relocation or removal/);
 assert.equal(possibleRemovedExceptions(previous,previous).length,0);
});
test('rewording can prompt review and ordinary edits do not imply an exception',()=>{
 assert.equal(possibleRemovedExceptions('Except for students, fees apply.','Students pay no fees.').length,1);
 assert.equal(possibleRemovedExceptions('The fee is 20 USD.','The fee is 30 USD.').length,0);
});
