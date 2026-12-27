import {indexSourceOccurrences,findSourceOccurrence} from './source-location.mjs';
import {solveReviewerModels} from './reviewer-model.mjs';

// A human-authored model is bound to exact occurrences in both notices.
// It remains an interpretation and never resolves source-review blockers.
export function buildDecisionLab(notices,input){
 if(!notices||!input||typeof input.scope!=='string'||input.scope.trim().length<3||
  input.scope.trim().length>100||typeof input.note!=='string'||input.note.trim().length<10||
  input.note.length>1000)throw Error('Enter a scope and a reason of 10 to 1,000 characters.');
 const result=solveReviewerModels(input.model);
 if(result.status!=='compared')throw Error(result.reason);
 const refs={};
 for(const [side,version] of [['previous','old'],['proposed','new']]){
  const ids=input.sources?.[side];
  if(!Array.isArray(ids)||!ids.length||ids.length>4||new Set(ids).size!==ids.length)
   throw Error('Choose one to four distinct source passages per notice.');
  const index=indexSourceOccurrences(notices[side],version);
  refs[side]=ids.map(id=>{
   const hit=findSourceOccurrence(index,id);
   if(!hit)throw Error('A selected source passage is unavailable.');
   return hit;
  });
 }
 const scope=input.scope.trim(),note=input.note.trim();
 const model={...input.model,scope};
 // The displayed result is always recomputed from the confirmed model.
 return {id:JSON.stringify([input.sources.previous,input.sources.proposed,scope]),scope,note,
  sources:refs,model,result:solveReviewerModels(model)};
}
export function restoreDecisionLabs(saved,notices){
 const labs=[];let skipped=0;
 for(const prior of Array.isArray(saved)?saved:[]){
  try{
   const sources=Object.fromEntries(['previous','proposed'].map(side=>[side,prior.sources[side].map(s=>s.id)]));
   const rebuilt=buildDecisionLab(notices,{scope:prior.scope,note:prior.note,model:prior.model,sources});
   if(JSON.stringify(rebuilt.sources)!==JSON.stringify(prior.sources)||labs.some(l=>l.id===rebuilt.id))throw Error();
   labs.push(rebuilt);
  }catch{skipped++;}
 }
 return {labs,skipped};
}
