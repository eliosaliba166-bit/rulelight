// A completed review record is a human attestation, never publication approval.
export function assessReview({claims=[],coverage=[],suggestions=[],links=[],rejectedLinks=[],findings=[],reviews={},sourcePairs=[]}){
 const blockers=[];
 const resolvedPairs=sourcePairs.filter(p=>p.scopeConfirmed===true&&['same','changed'].includes(p.relation)&&
  typeof p.note==='string'&&p.note.trim().length>=5);
 if(!claims.length&&!findings.some(f=>f.type==='policy-review')&&!resolvedPairs.length)blockers.push({type:'evidence',label:'No supported claims were extracted.'});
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
 for(const f of findings){
  const r=reviews[f.id];
  if(!r||!['confirmed','dismissed'].includes(r.disposition))blockers.push({type:'finding',id:f.id,label:'Decide the finding disposition.'});
  else if(typeof r.note!=='string'||r.note.trim().length<5)blockers.push({type:'note',id:f.id,label:'Record a reason of at least five characters.'});
  if(r?.disposition==='confirmed')followUp++;
 }
 return {blockers,followUp,canAttest:blockers.length===0};
}
