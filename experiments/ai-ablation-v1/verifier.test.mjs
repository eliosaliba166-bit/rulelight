import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyPairProposal} from './verifier.mjs';
const old='Housing: the fee is 30 USD.',next='Housing: the fee is 45 USD.';
const proposal={kind:'fee',scope:'housing',field:'fee USD',oldQuote:old,newQuote:next,oldValue:30,newValue:45};
test('accepts a source-supported change and rejects planted false proposals',()=>{
 assert.equal(verifyPairProposal(proposal,old,next).accepted,true);
 for(const patch of [{newQuote:'invented quote'},{scope:'parking'},{oldValue:45,newValue:30},
  {field:'fee GBP'},{newValue:46},{kind:'document'}])
  assert.equal(verifyPairProposal({...proposal,...patch},old,next).accepted,false);
});
test('exemption boundaries require the same scope and direction',()=>{
 const a='For training grant, apprentices are exempt from submitting the form.';
 const b='For training grant, apprentices and full-time students are exempt from submitting the form.';
 const p={kind:'exemption',scope:'training grant',oldQuote:a,newQuote:b,oldValue:'apprentices',newValue:'apprentices or full-time students'};
 assert.equal(verifyPairProposal(p,a,b).accepted,true);
 assert.equal(verifyPairProposal({...p,oldValue:p.newValue,newValue:p.oldValue},a,b).accepted,false);
});
