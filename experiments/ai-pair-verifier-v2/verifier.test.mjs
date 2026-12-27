import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyProposal} from './verifier.mjs';
const cases=[
 ['You must submit a passport.','You may submit a passport.',{kind:'document',scope:'unspecified',field:'passport',oldValue:'required',newValue:'optional'}],
 ['Housing: The application fee is £30.','Housing: The application fee is £45.',{kind:'fee',scope:'housing',field:'application fee GBP',oldValue:30,newValue:45}],
 ['Housing: The application deadline is January 8, 2027.','Housing: The application deadline is January 13, 2027.',{kind:'deadline',scope:'housing',field:'application deadline',oldValue:'2027-01-08',newValue:'2027-01-13'}],
 ['Housing: Applicants under 18 are exempt from submitting a passport.','Housing: Applicants under 16 are exempt from submitting a passport.',{kind:'exemption',scope:'housing',field:'under age: passport',oldValue:18,newValue:16}]
];
for(const [old,next,p] of cases)test('independent source verification: '+p.kind,()=>{
 const proposal={...p,oldQuote:old,newQuote:next};
 assert.equal(verifyProposal(proposal,old,next).accepted,true);
 for(const patch of [{scope:'parking'},{field:'other'},{oldValue:p.newValue,newValue:p.oldValue},{newQuote:'invented'}])
  assert.equal(verifyProposal({...proposal,...patch},old,next).accepted,false);
 assert.equal(verifyProposal(proposal,old+' Exceptions apply.',next).accepted,false);
 assert.equal(verifyProposal(proposal,old,next.replace(/\.$/,' unless exempt.')).accepted,false);
 assert.equal(verifyProposal(proposal,old,old).accepted,false);
});
test('ambiguous currencies, dates and qualifications fail closed',()=>{
 for(const [old,next,p] of [
  ['Housing: The fee is $30.','Housing: The fee is $45.',{kind:'fee',scope:'housing',field:'fee USD',oldValue:30,newValue:45}],
  ['Housing: The application deadline is 05/06/2027.','Housing: The application deadline is 06/07/2027.',{kind:'deadline',scope:'housing',field:'application deadline',oldValue:'2027-05-06',newValue:'2027-06-07'}],
  ['You must submit a passport unless exempt.','You may submit a passport unless exempt.',{kind:'document',scope:'unspecified',field:'passport',oldValue:'required',newValue:'optional'}]
 ])assert.equal(verifyProposal({...p,oldQuote:old,newQuote:next},old,next).accepted,false);
});
test('different actions and fee types cannot be compared as the same field',()=>{
 const a='You must bring a passport.',b='You may submit a passport.';
 assert.equal(verifyProposal({kind:'document',scope:'unspecified',field:'passport',oldQuote:a,newQuote:b,oldValue:'required',newValue:'optional'},a,b).accepted,false);
 const c='Housing: The fee is £30.',d='Housing: The application fee is £45.';
 assert.equal(verifyProposal({kind:'fee',scope:'housing',field:'fee GBP',oldQuote:c,newQuote:d,oldValue:30,newValue:45},c,d).accepted,false);
});
