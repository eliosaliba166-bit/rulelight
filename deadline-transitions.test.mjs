import test from 'node:test';
import assert from 'node:assert/strict';
import {deadlineTransitions} from './deadline-transitions.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
test('explicit transitions retain exact source spans and mark shared years',()=>{
 const text='Notice. The application deadline has been extended from January 8 to January 13, 2021 at 5 p.m.';
 const [c]=deadlineTransitions(text);
 assert.equal(c.from,'2021-01-08');assert.equal(c.to,'2021-01-13');assert.equal(c.calendarDays,5);
 assert.equal(c.fromYearSource,'shared-year inference');assert.equal(c.toYearSource,'stated');
 assert.equal(text.slice(c.start,c.end),c.quote);assert.ok(c.context.includes('5 p.m.'));
});
test('both analysis modes expose source-linked transitions on the correct notice side',()=>{
 const input={old:'The application deadline has been extended from May 1 to May 5, 2025.',
  next:'Applications are due in June.',mode:'rules'};
 for(const mode of ['rules','hybrid']){
  const result=analyzeStructured({...input,mode});
  assert.equal(result.statedDeadlines.length,1);
  assert.equal(result.statedDeadlines[0].side,'previous');
  assert.equal(input.old.slice(result.statedDeadlines[0].start,result.statedDeadlines[0].end),result.statedDeadlines[0].quote);
 }
});
test('cross-year transitions require both years and validate weekdays',()=>{
 const [c]=deadlineTransitions('The filing deadline has been extended from December 31, 2025 to March 31, 2026.');
 assert.equal(c.calendarDays,90);
 assert.equal(deadlineTransitions('The filing deadline has been extended from December 31 to March 31, 2026.').length,0);
 assert.equal(deadlineTransitions('The deadline has been extended from Monday, May 1, 2025 to May 5, 2025.').length,0);
});
test('ambiguous, conditional, negated and reversed statements stay unresolved',()=>{
 for(const text of [
  'The claim that the deadline has been extended from May 1 to May 5, 2025 is false.',
  'The deadline has not been extended from May 1 to May 5, 2025.',
  'The deadline has been extended from May 1 to May 5, 2025 or May 6.',
  'The deadline has been extended from May 1 to May 5, 2025 unless otherwise stated.',
  'The deadline has been extended from February 30 to March 5, 2025.',
  'The deadline has been extended from May 5, 2025 to May 1, 2025.',
  'The deadline has been extended from 05/01/2025 to 05/05/2025.'
 ])assert.equal(deadlineTransitions(text).length,0,text);
});

test('time-first amendments and replacement-first former dates preserve evidence',()=>{
 const examples=[
  ['The application deadline has been extended from 5:00pm, Thursday, March 28, 2024 to 5:00pm, Monday, April 1, 2024.',
   '2024-03-28','2024-04-01'],
  ['The application deadline has been EXTENDED to no later than 4:00 P.M. EDT on Friday, June 21, 2024 (formerly Friday, May 31, 2024).',
   '2024-05-31','2024-06-21'],
  ['The filing deadline was extended to June 21, 2024 (previously May 31).','2024-05-31','2024-06-21']
 ];
 for(const [text,from,to] of examples){
  const [c]=deadlineTransitions(text);
  assert.ok(c,text);assert.equal(c.from,from);assert.equal(c.to,to);
  assert.equal(text.slice(c.start,c.end),c.quote);
 }
});

test('replacement-first amendments reject uncertainty and inconsistent dates',()=>{
 for(const text of [
  'The claim that the deadline has been extended to June 21, 2024 (formerly May 31, 2024) is false.',
  'If approved, the deadline has been extended to June 21, 2024 (formerly May 31, 2024).',
  'The deadline has been extended to June 21, 2024 (formerly Monday, May 31, 2024).',
  'The deadline has been extended to March 1, 2024 (formerly May 31, 2024).',
  'The deadline has been extended to March 1, 2024 (formerly December 31).',
  'The deadline has been extended to June 21, 2024 (formerly May 31, 2024) unless otherwise stated.'
 ])assert.equal(deadlineTransitions(text).length,0,text);
});
test('moves and previously closing forms preserve direction and reject ambiguity',()=>{
 for(const [text,from,to] of [
  ['The application deadline moves from May 1 to May 5, 2025.','2025-05-01','2025-05-05'],
  ['Applications now close on June 21, 2024 (previously May 31).','2024-05-31','2024-06-21']
 ]){const [r]=deadlineTransitions(text);assert.ok(r,text);assert.equal(r.from,from);assert.equal(r.to,to);
  assert.equal(text.slice(r.start,r.end),r.quote);}
 for(const text of ['If approved, applications now close on June 21, 2024 (previously May 31).',
  'Applications now close on 05/06/2027 (previously 04/06/2027).',
  'Applications now close on June 21, 2024 (previously May 31) unless approved.'])
  assert.deepEqual(deadlineTransitions(text),[],text);
});
