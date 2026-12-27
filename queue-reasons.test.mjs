import {test} from 'node:test';
import assert from 'node:assert/strict';
import {queueReason,analyzeStructured} from './analysis-engine.mjs';
test('queue explanations identify visible limits and offer a review action',()=>{
 for(const [input,pattern] of [
  [{quote:'Except for students.',blocked:true},/exception or waiver/i],
  [{quote:'Only if approved.',blocked:true},/condition/i],
  [{quote:'See below.',blocked:true},/nearby text/i],
  [{quote:'The charge is $40.'},/currency/i],
  [{quote:'The charge is $40.',currencyContext:'USD'},/No supported statement/i],
  [{quote:'Between 20 and 40 USD.'},/range or limit/i],
  [{quote:'Due 05/06/2027.'},/numeric date/i],
  [{quote:'10',table:true},/row, column and currency/i]
 ])assert.match(queueReason(input),pattern);
});
test('unrecognized source keeps its wording and a specific queue reason',()=>{
 const r=analyzeStructured({old:'Contact the office.',next:'The charge is $40.',mode:'rules'});
 assert.match(r.coverage.find(c=>c.version==='new').reason,/currency/i);
});
