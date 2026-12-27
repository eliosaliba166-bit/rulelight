// Reuse only finding notes that match a freshly recomputed finding.
export function restoreFindingNotes(saved,findings){
 if(!saved||saved.formatVersion!==1||!saved.notices||
  !['previous','proposed'].every(k=>typeof saved.notices[k]==='string'&&saved.notices[k].length<=16000&&saved.notices[k].trim())||
  !Array.isArray(saved.findings)||!saved.reviews||typeof saved.reviews!=='object'||Array.isArray(saved.reviews))
  throw Error('Invalid Rulelight review record.');
 const reviews={};let skipped=0;
 const evidence=f=>JSON.stringify([f.type,f.scope,f.field,f.old,f.next]);
 const ids=new Map(findings.map(f=>[f.id,evidence(f)]));
 const previous=new Map(saved.findings.filter(f=>f&&typeof f.id==='string').map(f=>[f.id,evidence(f)]));
 for(const [id,r] of Object.entries(saved.reviews)){
  if(!ids.has(id)||ids.get(id)!==previous.get(id)||!r||!['pending','confirmed','dismissed'].includes(r.disposition)||
   typeof r.note!=='string'||r.note.length>1000){skipped++;continue;}
  reviews[id]={disposition:r.disposition,note:r.note};
 }
 return {reviews,skipped};
}

// Keep decisions only when the recomputed source evidence still matches.
export function reconcileComparison(previous,current,resolveLinks){
 const same=(a,b)=>a&&b&&['id','scope','oldField','newField','oldQuote','newQuote'].every(k=>a[k]===b[k]);
 const accepted=[],rejected=[];
 const matching=id=>current.suggestions.find(s=>s.id===id&&same(s,previous.suggestions.find(p=>p.id===id)));
 for(const id of previous.accepted){
  if(!matching(id))continue;
  try{resolveLinks(current.claims,current.coverage,current.suggestions,[...accepted,id],rejected);accepted.push(id);}catch{}
 }
 for(const id of previous.rejected)if(!accepted.includes(id)&&matching(id))rejected.push(id);
 const resolved=resolveLinks(current.claims,current.coverage,current.suggestions,accepted,rejected);
 const notes=restoreFindingNotes({formatVersion:1,notices:{previous:'previous',proposed:'proposed'},
  findings:previous.findings,reviews:previous.reviews},resolved.findings);
 return {accepted,rejected,reviews:notes.reviews,
  dropped:notes.skipped+previous.accepted.length-accepted.length+previous.rejected.length-rejected.length};
}

// Rebuild decisions from freshly extracted source excerpts. The caller supplies
// the same validators used by the interactive review controls.
export function restoreDecisions(saved,analysis,{buildManualClaim,buildCoverageExclusion,suggestLinks,resolveLinks}){
 const manualClaims={},excludedCoverage={},coverageReviews={};let skipped=0;
 const source=new Map(analysis.coverage.map(c=>[c.id,c]));
 const matches=(item,old)=>item&&old&&item.version===old.version&&item.quote===old.quote&&
  item.contextQuote===old.contextQuote&&item.scopeQuote===old.scopeQuote;
 for(const [id,c] of Object.entries(saved.manualAnnotations||{})){
  try{
   const item=source.get(id);
   if(!matches(item,c)||c.method!=='human annotation')throw Error();
   const fee=c.kind==='amount'?c.field.match(/^(application fee|total filing fee|execution fee) ([A-Z]{3})$/):null;
   if(c.kind==='amount'&&!fee)throw Error();
   let restoredItem=item;
   if(c.scopeEvidence!==undefined){
    if(!Array.isArray(c.scopeEvidence)||!c.scopeEvidence.length||c.scopeEvidence.length>5||
      c.scopeEvidence.some(q=>typeof q!=='string'||!analysis.claims.some(a=>
       a.version===c.version&&a.scope===c.scope&&a.field===c.field&&a.quote===q)))throw Error();
    restoredItem={...item,contextHint:{scope:c.scope,field:c.field,kind:c.kind,relatedQuotes:c.scopeEvidence}};
   }
   manualClaims[id]=buildManualClaim(restoredItem,{scope:c.scope,kind:c.kind,field:c.field,
    ...(fee?{feeType:fee[1],currency:fee[2],value:c.value}:{})});
   coverageReviews[id]={disposition:'annotated',note:''};
  }catch{skipped++;}
 }
 for(const [id,c] of Object.entries(saved.excludedSourceExcerpts||{})){
  try{
   const item=source.get(id);
   if(!matches(item,c)||manualClaims[id])throw Error();
   excludedCoverage[id]=buildCoverageExclusion(item,{confirmed:true,note:c.reason});
   coverageReviews[id]={disposition:'excluded',note:excludedCoverage[id].reason};
  }catch{skipped++;}
 }
 const claims=[...analysis.claims,...Object.values(manualClaims)];
 const coverage=analysis.coverage.filter(c=>!manualClaims[c.id]&&!excludedCoverage[c.id]);
 for(const item of coverage){
  const r=saved.coverageReviews?.[item.id];
  const prior=Array.isArray(saved.coverage)?saved.coverage.find(c=>c.id===item.id):null;
  if(matches(item,prior)&&r&&['pending','checked','escalated'].includes(r.disposition)&&
    typeof r.note==='string'&&r.note.length<=1000)coverageReviews[item.id]={disposition:r.disposition,note:r.note};
 }
 const suggestions=suggestLinks(claims),accepted=[],rejected=[];
 const same=(a,b)=>a&&b&&['id','scope','oldField','newField','oldQuote','newQuote'].every(k=>a[k]===b[k]);
 for(const prior of Array.isArray(saved.links)?saved.links:[]){
  const link=suggestions.find(s=>same(s,prior));
  if(!link){skipped++;continue;}
  try{resolveLinks(claims,coverage,suggestions,[...accepted,link.id],rejected);accepted.push(link.id);}
  catch{skipped++;}
 }
 for(const id of Array.isArray(saved.rejectedLinks)?saved.rejectedLinks:[]){
  const prior=Array.isArray(saved.suggestions)?saved.suggestions.find(s=>s.id===id):null;
  if(!accepted.includes(id)&&suggestions.some(s=>same(s,prior)))rejected.push(id);else skipped++;
 }
 return {manualClaims,excludedCoverage,coverageReviews,accepted,rejected,skipped};
}
