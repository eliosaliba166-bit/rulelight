import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewDiagnostics,summarizeDiagnostics} from './score-review-diagnostics.mjs';
import {analyzeStructured} from './analysis-engine.mjs';
test('deadline candidates are separate from automatic findings and respect cohort conflicts',()=>{
 const pair={id:'d',text_old:'# Spring cohort\nApplication deadline is January 8, 2027.',
  text_new:'# Spring cohort\nApplication deadline is January 13, 2027.'};
 const gold={changes:[{kind:'deadline',scope:'spring',old_quote:pair.text_old,new_quote:pair.text_new}]};
 const analyze=p=>analyzeStructured({old:p.text_old,next:p.text_new,mode:'rules'});
 const row=reviewDiagnostics(pair,gold,analyze(pair));
 assert.equal(row.deadline[0].candidatePair,true);
 assert.equal(summarizeDiagnostics([row]).deadlineWithCandidatePair,1);
 const conflict={...pair,text_new:pair.text_new.replace('Spring','Autumn')};
 assert.equal(reviewDiagnostics(conflict,{changes:[{...gold.changes[0],new_quote:conflict.text_new}]},analyze(conflict)).deadline[0].candidatePair,false);
});
test('exception flags remain diagnostic and do not become confirmed findings',()=>{
 const pair={id:'e',text_old:'Housing: Applicants under 18 are exempt from submitting a passport.',
  text_new:'Housing: Applicants must submit a passport.'};
 const gold={changes:[{kind:'exception_removed',scope:'housing',old_quote:pair.text_old,new_quote:pair.text_new}]};
 const row=reviewDiagnostics(pair,gold,analyzeStructured({old:pair.text_old,next:pair.text_new,mode:'rules'}));
 assert.equal(row.exceptions[0].previousFlag,true);
 assert.equal(summarizeDiagnostics([row]).exceptionWithAnyFlag,1);
});
