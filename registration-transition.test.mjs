import test from 'node:test';
import assert from 'node:assert/strict';
import {registrationCandidates,compareRegistrationWindows,restoreRegistrationWindow} from './registration-window.mjs';
test('explicit extension retains the source transition and compares against prior notice',()=>{
 const notices={previous:'Registration deadline is May 22, 2027.',proposed:'The registration deadline has been extended from May 22, 2027 to May 25, 2027.'};
 const old=registrationCandidates(notices.previous)[0],next=registrationCandidates(notices.proposed)[0];
 assert.equal(next.date,'2027-05-25');assert.equal(next.statedPriorDate,'2027-05-22');
 assert.match(next.quote,/extended from/);
 const record=compareRegistrationWindows(notices,{confirmed:true,scope:'Permit registration',close:{previous:old.id,proposed:next.id}});
 assert.equal(record.events.close.calendarDays,3);assert.deepEqual(restoreRegistrationWindow(record,notices),record);
 const mismatch={...notices,previous:'Registration deadline is May 21, 2027.'};
 assert.equal(compareRegistrationWindows(mismatch,{confirmed:true,scope:'Permit registration',close:{previous:registrationCandidates(mismatch.previous)[0].id,proposed:next.id}}),null);
});
test('ambiguous and invalid transitions stay unresolved',()=>{
 for(const s of ['Registration deadline extended from 05/06/2027 to 05/09/2027.',
  'Registration deadline extended from May 22, 2027 to February 30, 2027.',
  'Registration deadline extended from May 22 to May 25 unless requested.',
  'The claim that the registration deadline was extended from May 22 to May 25 is false.'])assert.equal(registrationCandidates(s).length,0,s);
});
