import {test} from 'node:test';
import assert from 'node:assert/strict';
import {deadlineCandidates,compareDeadlines,restoreDeadlineComparison} from './deadline-comparison.mjs';
import {buildEvidenceLineage,verifyEvidenceLineage} from './evidence-lineage.mjs';
import {reviewReport} from './report.mjs';
const notices={previous:'# Round 1\nThis first round of applications ends January 8, 2021 at 11:59 p.m.',
 proposed:'# Round 1\nThe Round 1 application deadline has been extended from January 8 to January 13, 2021 at 11:59 p.m.'};
const select=(n=notices)=>({scope:'California grant round 1',confirmed:true,
 previous:deadlineCandidates(n.previous)[0]?.id,proposed:deadlineCandidates(n.proposed)[0]?.id});
test('compare a public-style prior deadline with a stated extension',()=>{
 const r=compareDeadlines(notices,select());
 assert.equal(r.previous.date,'2021-01-08');assert.equal(r.proposed.date,'2021-01-13');
 assert.equal(r.calendarDays,5);assert.equal(r.timeComparison,'unresolved');
 assert.equal(r.proposed.statedPrior,'2021-01-08');
 for(const side of ['previous','proposed'])assert.equal(notices[side].slice(r[side].start,r[side].end),r[side].quote);
 assert.equal(compareDeadlines(notices,{...select(),confirmed:false}),null);
 assert.equal(compareDeadlines(notices,{...select(),scope:' '}),null);
});
test('a conflicting stated prior deadline cannot be compared',()=>{
 const n={...notices,previous:notices.previous.replace('January 8','January 9')};
 assert.equal(compareDeadlines(n,select(n)),null);
});
test('explicit cohort and service conflicts override a mistaken confirmation',()=>{
 for(const [a,b] of [['Spring cohort','Autumn cohort'],['FY 2025','FY 2026'],
  ['Service: Housing renewal','Service: Parking renewal'],['Round 1','Round 2']]){
  const n={previous:'# '+a+'\nApplication deadline is January 8, 2025.',
   proposed:'# '+b+'\nApplication deadline is June 20, 2025.'};
  assert.equal(compareDeadlines(n,select(n)),null,a+' / '+b);
 }
 const n={previous:'# Fall cohort\nApplication deadline is January 8, 2025.',
  proposed:'# Autumn cohort\nApplication deadline is January 15, 2025.'};
 assert.equal(compareDeadlines(n,select(n)).calendarDays,7);
});
test('declines ambiguous, invalid, conditional, and weekday-mismatched dates',()=>{
 for(const text of ['Application deadline is 05/06/2027.','Application deadline is February 30, 2027.',
  'Application deadline is Monday, January 8, 2021.','If approved, application deadline is January 8, 2021.',
  'Application deadline is January 8.','Application deadline is not January 8, 2021.'])
  assert.deepEqual(deadlineCandidates(text),[],text);
 assert.deepEqual(deadlineCandidates('x'.repeat(16001)),[]);
});
test('reads explicit international and scheduled dates without comparing clock times',()=>{
 for(const [text,date] of [
  ['Application deadline is Friday, 8 January 2021.','2021-01-08'],
  ['Filing deadline is 2025-06-13.','2025-06-13'],
  ['Application submission deadline is 5:00 p.m. on Friday, Dec. 30, 2022.','2022-12-30'],
  ['Final Applications must be received by LHC, in their entirety, by no later than November 30, 2023.','2023-11-30'],
  ['THE ATELIER\nDeadline: September 28, 2023','2023-09-28'],
  ['The second deadline will be on October 20, 2023.','2023-10-20']]){
  const candidates=deadlineCandidates(text);
  assert.equal(candidates.length,1,text);assert.equal(candidates[0].date,date);
  assert.equal(text.slice(candidates[0].start,candidates[0].end),candidates[0].quote);
 }
 assert.deepEqual(deadlineCandidates('Application deadline is 5:00 p.m. on Friday, December 30, 2022 (subject to availability).'),[]);
 assert.deepEqual(deadlineCandidates('The submission deadline has been extended from October 26, 2023 to October 30.'),[]);
 assert.deepEqual(deadlineCandidates('No evidence the application deadline is January 8, 2021.'),[]);
 assert.deepEqual(deadlineCandidates('Application deadline is January 8, 2021, pending approval.'),[]);
});
test('multiple candidates retain separate source locations and require selection',()=>{
 const n={previous:'Housing application deadline is January 8, 2021.\nParking application deadline is January 9, 2021.',
  proposed:'Housing application deadline is January 13, 2021.\nParking application deadline is January 15, 2021.'};
 const a=deadlineCandidates(n.previous),b=deadlineCandidates(n.proposed);
 assert.equal(a.length,2);assert.equal(b.length,2);assert.equal(a[1].line,2);
 assert.equal(compareDeadlines(n,{confirmed:true,scope:'Housing',previous:a[0].id,proposed:b[0].id}).calendarDays,5);
 assert.equal(compareDeadlines(n,{confirmed:false,scope:'Housing',previous:a[0].id,proposed:b[1].id}),null);
});
test('restore recomputes evidence and rejects tampered or changed notices',async()=>{
 const r=compareDeadlines(notices,select());
 assert.deepEqual(restoreDeadlineComparison(JSON.parse(JSON.stringify(r)),notices),r);
 assert.equal(restoreDeadlineComparison({...r,calendarDays:999},notices),null);
 assert.equal(restoreDeadlineComparison(r,{...notices,previous:notices.previous.replace('January 8','January 7')}),null);
 const record={notices,findings:[],coverage:[],deadlineComparisonReview:r};
 const lineage=await buildEvidenceLineage(record);
 assert.ok(lineage.nodes.some(n=>n.type==='reviewer-deadline-comparison'));
 assert.equal((await verifyEvidenceLineage({...record,lineage})).valid,true);
 assert.match(reviewReport(record),/2021-01-08 → 2021-01-13/);
});

test('yearless deadline requires a reviewer-declared valid year and survives restore',()=>{
 const n={previous:'The scheme is open for registrations until 8 August 2025.',
  proposed:'The registration deadline has been extended to Friday, 29 August.'};
 const a=deadlineCandidates(n.previous,{includeYearless:true}),b=deadlineCandidates(n.proposed,{includeYearless:true});
 assert.equal(a.length,1);assert.equal(b.length,1);assert.equal(b[0].yearSource,'year required');
 assert.equal(deadlineCandidates(n.proposed).length,0);
 const s={scope:'Solar Together 2025',confirmed:true,previous:a[0].id,proposed:b[0].id};
 assert.equal(compareDeadlines(n,s),null);
 assert.equal(compareDeadlines(n,{...s,years:{proposed:2026}}),null);
 const r=compareDeadlines(n,{...s,years:{proposed:2025}});
 assert.equal(r.calendarDays,21);assert.equal(r.proposed.yearSource,'reviewer-declared');
 assert.deepEqual(restoreDeadlineComparison(JSON.parse(JSON.stringify(r)),n),r);
 assert.equal(restoreDeadlineComparison({...r,years:{proposed:2026}},n),null);
 assert.match(reviewReport({notices:n,findings:[],coverage:[],deadlineComparisonReview:r}),/Year supplied by reviewer from full source: 2025/);
});

test('yearless dates remain unresolved without valid calendar and scope evidence',()=>{
 for(const text of ['Application deadline is 05/06.','Application deadline is February 31.',
  'Application deadline is May 8 unless approved.','If approved, application deadline is May 8.'])
  assert.deepEqual(deadlineCandidates(text,{includeYearless:true}),[],text);
 const n={previous:'# Spring cohort\nApplication deadline is May 8.',
  proposed:'# Autumn cohort\nApplication deadline is June 8.'};
 const a=deadlineCandidates(n.previous,{includeYearless:true})[0],b=deadlineCandidates(n.proposed,{includeYearless:true})[0];
 assert.equal(compareDeadlines(n,{scope:'Applications',confirmed:true,previous:a.id,proposed:b.id,years:{previous:2025,proposed:2025}}),null);
});
test('changed and authorized deadlines retain date evidence without accepting speculation',async()=>{
 const {deadlineTransitions}=await import('./deadline-transitions.mjs');
 for(const text of [
  'The submission deadline has been changed from 7 August 2024 to 23 August 2024.',
  'Application Deadline Extended from July 15, 2025 to July 25, 2025.',
  'I authorize that the current deadline for applications be extended from February 12, 2025, to May 30, 2025.'
 ])assert.equal(deadlineTransitions(text).length,1,text);
 for(const text of [
  'The proposal is that the deadline be extended from May 1 to May 5, 2025.',
  'The recommendation is that the deadline be extended from May 1 to May 5, 2025.',
  'The deadline was extended from May 1 to May 5, 2025 at 5 p.m. unless approved.',
  'The claim that the deadline was extended from May 1 to May 5, 2025 is false.'
  ,'No evidence the application deadline has been extended from May 1 to May 5, 2025.'
  ,'Officials deny the deadline was extended from May 1 to May 5, 2025.'
  ,'The rumor says the deadline has been extended from May 1 to May 5, 2025.'
  ,'The deadline has been extended from May 1 to May 5, 2025, pending approval.'
 ])assert.equal(deadlineTransitions(text).length,0,text);
});
