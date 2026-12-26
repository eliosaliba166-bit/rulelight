// Experimental draft builder. Output remains unconfirmed and must never resolve a review.
import {parseNotice} from './semantic-engine.mjs';
import {indexSourceOccurrences} from './source-location.mjs';
import {solveReviewerModels} from './reviewer-model.mjs';
import {parseSimpleNotice} from './lab-draft-parser.mjs';
import {sourceSegments} from './core.mjs';

const fail=reason=>({status:'inconclusive',reason});
const canonical=groups=>{
 const unique=new Map();
 for(const g of groups){const a=[...new Set(g)].sort();unique.set(JSON.stringify(a),a);}
 const all=[...unique.values()];
 return all.filter((a,i)=>!all.some((b,j)=>i!==j&&b.length<a.length&&b.every(x=>a.includes(x))));
};
// Positive Boolean expression to conjunctive normal form for requirements,
// or disjunctive normal form for prohibitions. Bound expansion before it grows.
function normal(node,form){
 if(node.type==='document')return [[node.name]];
 let result=node.type===form?[]:[[]];
 for(const child of node.children){
  const next=normal(child,form);
  if(!next)return null;
  if(node.type===form)result=canonical([...result,...next]);
  else {
   if(result.length*next.length>32)return null;
   result=canonical(result.flatMap(a=>next.map(b=>[...a,...b])));
  }
  if(result.length>16)return null;
 }
 return result;
}
function boundedDraft(notices,parsed){
 const scopes=new Set(parsed.flatMap(p=>p.rules.map(r=>r.scope)));
 if(scopes.size!==1)return fail('One explicit matching service is required.');
 const model={},sources={},scope=[...scopes][0];
 for(const [i,side,version] of [[0,'previous','old'],[1,'proposed','new']]){
  const entries=indexSourceOccurrences(notices[side],version),ids=[],groups=[];
  for(const r of parsed[i].rules){
   const hit=entries.find(s=>s.start<=r.source.start&&s.end>=r.source.end);
   if(!hit)return fail('A parsed instruction cannot be linked to an exact source occurrence.');
   if(!ids.includes(hit.id))ids.push(hit.id);
   const terms=normal(r.expression,r.mode==='require'?'and':'or');
   if(!terms||terms.some(t=>t.length>8))return fail('The document expression exceeds the draft limits.');
   for(const documents of terms){
    groups.push({documents,operator:r.mode==='require'?'any':'all',mode:r.mode,
     ...(r.condition?{condition:{name:r.condition.name,negated:r.condition.negated}}:{})});
   }
  }
  if(ids.length>4||groups.length>4)return fail('The draft exceeds the source or rule limit.');
  sources[side]=ids;model[side]=groups.length===1?groups[0]:{rules:groups};
 }
 const check=solveReviewerModels({...model,scope,scopeConfirmed:true,labelsConfirmed:true});
 if(check.status!=='compared')return fail(check.reason);
 return {status:'draft',scope,model:{...model,scopeConfirmed:false,labelsConfirmed:false},sources,
  caveat:'Check every source, scope and document identity. This draft has no confirmed interpretation and resolves nothing.'};
}
export function proposeDocumentLab(notices){
 if(!notices||typeof notices.previous!=='string'||typeof notices.proposed!=='string')return fail('Two notices are required.');
 let parsed=[parseNotice(notices.previous),parseNotice(notices.proposed)];
 if(parsed.some(p=>p.issues.length||!p.rules.length))
  parsed=[parseSimpleNotice(notices.previous,'old'),parseSimpleNotice(notices.proposed,'new')];
 if(parsed.some(p=>p.issues.length||!p.rules.length))return fail('The complete notices contain unsupported statements.');
 return boundedDraft(notices,parsed);
}

// Only selected exact source occurrences are drafted. The caller must display
// the surrounding notices and ask the reviewer to verify scope and omissions.
// An optional scope labels standalone instructions; it is never confirmed here.
export function proposeSelectedDocumentLab(notices,sourceIds,{scope}={}){
 if(!notices||!sourceIds)return fail('Select source passages from both notices.');
 if(scope!==undefined&&(typeof scope!=='string'||scope.trim().length<3||scope.trim().length>100))
  return fail('The supplied scope must contain 3 to 100 characters.');
 const selected={},maps={},headings={};
 for(const [side,version] of [['previous','old'],['proposed','new']]){
  const ids=sourceIds[side];
  if(!Array.isArray(ids)||!ids.length||ids.length>4||new Set(ids).size!==ids.length)
   return fail('Select one to four distinct passages per notice.');
  const entries=indexSourceOccurrences(notices[side],version),pieces=ids.map(id=>entries.find(e=>e.id===id));
  if(pieces.some(x=>!x))return fail('A selected source occurrence is unavailable.');
  // Review flags are computed from the complete notice, including adjacent
  // exceptions that can qualify an otherwise simple selected sentence.
  const segments=sourceSegments(notices[side],version),chosen=new Set(ids);
  for(const segment of segments.filter(s=>s.blocked)){
   // A selected, fully parsed single if/unless clause can retain its condition.
   // Any other flagged context, including an adjacent waiver, stays manual.
   const direct=chosen.has(version+':'+segment.id)&&/\b(?:if|unless)\b/i.test(segment.quote)&&
    !/\b(?:except|only|waived|exempt|otherwise|provided that|however|not accepted|subject to)\b/i.test(segment.quote);
   const parsed=direct?parseSimpleNotice(segment.quote,version,{selectedScope:scope}):null;
   if(!parsed||parsed.issues.length||parsed.rules.length!==1||!parsed.rules[0].condition)
    return fail('A notice contains a possible condition or exception. Review the complete context manually.');
  }
  // Unselected prose can express a requirement in arbitrary wording. A
  // guided draft requires every non-heading passage, or manual entry.
  const remaining=segments.filter(s=>!chosen.has(version+':'+s.id));
  headings[side]=remaining.filter(s=>/^#{1,6}\s/.test(s.quote)).map(s=>s.quote.replace(/^#{1,6}\s+/,'').trim());
  if(remaining.some(s=>!/^#{1,6}\s/.test(s.quote)))
   return fail('Notice text remains unselected. Select every passage for a guided draft or enter the rules manually.');
  selected[side]=pieces.map(x=>x.quote).join('\n');
  let offset=0;maps[side]=pieces.map(p=>{const item={start:offset,end:offset+p.quote.length,id:p.id,quote:p.quote};offset=item.end+1;return item;});
 }
 let parsed=[parseNotice(selected.previous),parseNotice(selected.proposed)];
 if(parsed.some(p=>p.issues.length||!p.rules.length))
  parsed=[parseSimpleNotice(selected.previous,'old',{selectedScope:scope}),parseSimpleNotice(selected.proposed,'new',{selectedScope:scope})];
 if(parsed.some(p=>p.issues.length||!p.rules.length))return fail('Selected passages contain unsupported statements.');
 const draft=boundedDraft(selected,parsed);
 if(draft.status!=='draft')return draft;
 for(const side of ['previous','proposed']){
  const h=headings[side];
  if(h.length>1||h.some(label=>!/^[a-z][a-z -]{2,85}$/i.test(label)||
   /\b(?:must|shall|should|required|mandatory|prohibited|need|submit|provide|bring|send|include|upload|attach)\b/i.test(label)||
   label.toLowerCase().replace(/\s+/g,' ')!==draft.scope))
   return fail('An unselected heading may change scope or requirements. Review it manually.');
 }
 if(scope&&scope.trim().toLowerCase().replace(/\s+/g,' ')!==draft.scope)
  return fail('The provided scope differs from the explicit passage scope.');
 for(const [side,version] of [['previous','old'],['proposed','new']]){
  const synthetic=indexSourceOccurrences(selected[side],version);
  const resolved=draft.sources[side].map(id=>{
   const e=synthetic.find(x=>x.id===id);
   return e&&maps[side].find(m=>m.start===e.start&&m.end===e.end&&m.quote===e.quote)?.id;
  });
  if(resolved.some(x=>!x))return fail('A selected passage could not be mapped to its original occurrence.');
  draft.sources[side]=resolved;
 }
 return {...draft,selectionOnly:true,caveat:'Only selected passages were drafted. Check complete notices for context, scope, omissions and document identity. Nothing is confirmed or resolved.'};
}
