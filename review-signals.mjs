// Review prompts are distinct from extracted findings. Their identity includes
// the source wording so a decision cannot silently move to a different notice.
export function signalId(kind,item){
 const parts=kind==='exemption'?[item.scope,item.document,item.old?.quote,item.next?.quote]:
  kind==='deadline'?[item.side,item.start,item.end,item.quote]:
  kind==='relative-window'?[item.old.quote,item.next.quote]:
  [item.id,item.quote];
 return encodeURIComponent(JSON.stringify([kind,...parts]));
}
export function reviewSignals(data={}){
 return [
  ...(data.exceptionReview||[]).map(item=>({kind:'missing-exception',item,quotes:[['previous',item.quote]]})),
  ...(data.addedExceptionReview||[]).map(item=>({kind:'added-exception',item,quotes:[['proposed',item.quote]]})),
  ...(data.statedDeadlines||[]).map(item=>({kind:'deadline',item,quotes:[[item.side,item.quote]]})),
  ...(data.relativeWindowChanges||[]).map(item=>({kind:'relative-window',item,quotes:[['previous',item.old.quote],['proposed',item.next.quote]]})),
  ...(data.exemptionChanges||[]).map(item=>({kind:'exemption',item,quotes:[['previous',item.old.quote],['proposed',item.next.quote]]}))
 ].map(s=>({...s,id:signalId(s.kind,s.item)}));
}
export function restoreSignalReviews(saved,data){
 const result={};
 for(const s of reviewSignals(data)){
  const r=saved?.[s.id];
  if(r&&['pending','checked','follow-up'].includes(r.disposition)&&typeof r.note==='string'&&r.note.length<=1000)
   result[s.id]={disposition:r.disposition,note:r.note};
 }
 return result;
}
