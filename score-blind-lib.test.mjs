import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateBlind,scorePair,summarize,interval} from './score-blind-lib.mjs';
const p={id:'test',text_old:'Permit: fee 10 USD.',text_new:'Permit: fee 20 USD.'};
const g={id:'test',changes:[{kind:'fee',scope:'permit',old_quote:p.text_old,new_quote:p.text_new,critical:true}],abstain_expected:false};
const claim=(quote,value)=>({quote,value,kind:'amount'});
const result={findings:[{type:'changed',scope:'permit',old:[claim(p.text_old,10)],next:[claim(p.text_new,20)]}],coverage:[]};
test('matches exact source and counts duplicate predictions only once',()=>{
 const r=scorePair(p,g,{...result,findings:[...result.findings,...result.findings]});
 assert.equal(r.found,1);assert.equal(r.criticalFound,1);assert.equal(r.falsePredictions.length,1);
 assert.equal(summarize([r]).recall,1);
 assert.deepEqual(interval([r],'recall'),[1,1]);
});
test('wrong scope, missing quotes and abstention do not earn credit',()=>{
 assert.equal(scorePair(p,{...g,changes:[{...g.changes[0],scope:'other'}]},result).found,0);
 assert.equal(scorePair(p,{...g,abstain_expected:true},result).falseAlert,true);
 assert.throws(()=>validateBlind(Array(50).fill(p),Array(50).fill(g)));
});
test('unrecognized and one-sided findings still count as false alerts on controls',()=>{
 const r=scorePair(p,{...g,changes:[],no_change:true},{findings:[{type:'added',scope:'permit',old:[],next:[claim(p.text_new,20)]}]});
 assert.equal(r.falseAlert,true);assert.equal(summarize([r]).controlsWithFalseAlert,1);
});
test('label validation rejects contradictory abstention and unknown kinds',()=>{
 const pairs=Array.from({length:50},(_,i)=>({...p,id:String(i)}));
 const labels=pairs.map(x=>({...g,id:x.id}));
 assert.equal(validateBlind(pairs,labels).size,50);
 assert.throws(()=>validateBlind(pairs,[{...labels[0],abstain_expected:true},...labels.slice(1)]),/control/);
 assert.throws(()=>validateBlind(pairs,[{...labels[0],changes:[{...g.changes[0],kind:'invented'}]},...labels.slice(1)]),/quote/);
});
