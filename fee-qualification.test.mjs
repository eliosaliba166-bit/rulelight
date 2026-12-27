import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeStructured} from './analysis-engine.mjs';

for(const mode of ['rules','hybrid']){
 test(mode+' withholds a general fee when an adjacent population price needs review',()=>{
  const r=analyzeStructured({old:'The permit fee is £30.',
   next:'The permit fee is £35. Students pay £20.',mode});
  assert.equal(r.findings.length,0);
  assert.equal(r.suppressedFindings,1);
  assert.equal(r.coverage[0].qualifiesPreviousQuote,'The permit fee is £35.');
  assert.match(r.coverage[0].reason,/population/);
 });
 test(mode+' keeps ordinary fee changes and unrelated prose',()=>{
  for(const next of ['The permit fee is £35.',
   'The permit fee is £35. Students attend a class.',
   'The permit fee is £35.\n\nStudents pay £20.']){
   const r=analyzeStructured({old:'The permit fee is £30.',next,mode});
   assert.equal(r.findings.filter(f=>f.type==='changed').length,1,next);
  }
 });
 test(mode+' also checks qualifications in the previous notice',()=>{
  const r=analyzeStructured({old:'The permit fee is £30. Students are charged £15.',
   next:'The permit fee is £35.',mode});
  assert.equal(r.findings.length,0);
  assert.equal(r.coverage[0].version,'old');
 });
 test(mode+' checks a wrapped adjacent line without crossing a blank line',()=>{
  const old='The permit fee is £30.';
  const wrapped=analyzeStructured({old,next:'The permit fee is £35.\nStudents pay £20.',mode});
  assert.equal(wrapped.findings.length,0);
  assert.equal(wrapped.coverage[0].qualifiesPreviousQuote,'The permit fee is £35.');
  const separate=analyzeStructured({old,next:'The permit fee is £35.\n\nStudents pay £20.',mode});
  assert.equal(separate.findings.length,1);
 });
}
