import {reviewSignals} from './review-signals.mjs';
// A completed review record is a human attestation, never publication approval.
export function assessReview(data){
 const {claims=[],coverage=[],suggestions=[],links=[],rejectedLinks=[],findings=[],reviews={},sourcePairs=[],signalReviews={},
  deadlineReview,registrationWindowReview}=data;
 const blockers=[];
 const signals=reviewSignals(data);
 const validDecision=r=>r&&['checked','follow-up'].includes(r.disposition)&&typeof r.note==='string'&&r.note.trim().length>=5&&r.note.length<=1000;
 const reviewedSource=signals.some(s=>validDecision(signalReviews[s.id]));
 // These records are rebuilt from source by the date comparison modules before
 // reaching the UI. A reviewed prompt is also source evidence without an
 // extracted claim, provided every other prompt and source item is resolved.
 const reviewedDate=(deadlineReview?.confirmed===true&&deadlineReview.previous?.quote&&deadlineReview.proposed?.quote)||
  (registrationWindowReview?.confirmed===true&&Object.values(registrationWindowReview.events||{}).some(p=>p.previous?.quote&&p.proposed?.quote));
 const resolvedPairs=sourcePairs.filter(p=>p.scopeConfirmed===true&&['same','changed'].includes(p.relation)&&
  typeof p.note==='string'&&p.note.trim().length>=5);
 if(!claims.length&&!findings.some(f=>f.type==='policy-review')&&!resolvedPairs.length&&!reviewedSource&&!reviewedDate)
  blockers.push({type:'evidence',label:'No supported claims or reviewed source prompts are available.'});
 const reviewedPolicySources=new Set(findings.filter(f=>f.type==='policy-review'&&
  ['confirmed','dismissed'].includes(reviews[f.id]?.disposition)&&
  typeof reviews[f.id]?.note==='string'&&reviews[f.id].note.trim().length>=5).flatMap(f=>f.sourceIds||[]));
 for(const p of resolvedPairs){reviewedPolicySources.add(p.old.id);reviewedPolicySources.add(p.next.id);}
 for(const c of coverage)if(!reviewedPolicySources.has(c.id))blockers.push({type:'source',id:c.id,label:'Resolve or exclude the source excerpt.'});
 const accepted=new Set(links.map(l=>l.id)),rejected=new Set(rejectedLinks);
 const pending=suggestions.filter(s=>!accepted.has(s.id)&&!rejected.has(s.id)&&
  !links.some(l=>l.scope===s.scope&&(l.oldField===s.oldField||l.newField===s.newField)));
 for(const s of pending)blockers.push({type:'terminology',id:s.id,label:'Decide whether the terms match.'});
 let followUp=resolvedPairs.filter(p=>p.relation==='changed').length;
 for(const signal of signals){
  const decision=signalReviews[signal.id];
  if(!decision||!['checked','follow-up'].includes(decision.disposition))
   blockers.push({type:'signal',id:signal.id,label:'Review the '+signal.kind.replaceAll('-',' ')+' prompt.'});
  else if(typeof decision.note!=='string'||decision.note.trim().length<5||decision.note.length>1000)
   blockers.push({type:'signal',id:signal.id,label:'Record a reason for the '+signal.kind.replaceAll('-',' ')+' prompt.'});
  else if(decision.disposition==='follow-up')followUp++;
 }
 for(const f of findings){
  const r=reviews[f.id];
  if(!r||!['confirmed','dismissed'].includes(r.disposition))blockers.push({type:'finding',id:f.id,label:'Decide the finding disposition.'});
  else if(typeof r.note!=='string'||r.note.trim().length<5)blockers.push({type:'note',id:f.id,label:'Record a reason of at least five characters.'});
  if(r?.disposition==='confirmed')followUp++;
 }
 return {blockers,followUp,canAttest:blockers.length===0};
}
