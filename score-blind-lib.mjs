// This module scores supplied labels. It never creates or alters a label.
export function validateBlind(publicRows,goldRows){
 if(!Array.isArray(publicRows)||!Array.isArray(goldRows)||publicRows.length<50||goldRows.length!==publicRows.length)throw Error('Expected at least 50 aligned pairs');
 const gold=new Map(goldRows.map(x=>[x.id,x]));
 if(gold.size!==goldRows.length||new Set(publicRows.map(x=>x.id)).size!==publicRows.length)throw Error('Duplicate pair ID');
 for(const p of publicRows){
  const g=gold.get(p.id);if(typeof p.id!=='string'||!p.id||!g||typeof p.text_old!=='string'||typeof p.text_new!=='string'||!Array.isArray(g.changes))throw Error('Invalid pair '+p.id);
  for(const c of g.changes){
   if(!['fee','document_required_to_optional','document_added','document_removed','deadline','exception_removed','exception_changed','other'].includes(c.kind)||
    typeof c.scope!=='string'||!c.scope.trim()||typeof c.critical!=='boolean'||
    typeof c.old_quote!=='string'||typeof c.new_quote!=='string'||
    (c.old_quote&&!p.text_old.includes(c.old_quote))||(c.new_quote&&!p.text_new.includes(c.new_quote)))throw Error('Invalid label quote '+p.id);
  }
  if(typeof g.abstain_expected!=='boolean'||((g.no_change===true||g.abstain_expected)&&g.changes.length))throw Error('Invalid control '+p.id);
 }
 return gold;
}
export function predictions(result){
 const out=[];
 for(const f of result.findings||[]){
  const a=f.old||[],b=f.next||[];
  const x=a[0]||{},y=b[0]||{};
  let kind=null;
  if(x.kind==='amount'&&y.kind==='amount'&&f.type==='changed')kind='fee';
  else if(x.kind==='required'&&y.kind==='optional'&&f.type==='changed')kind='document_required_to_optional';
  else if(x.kind==='optional'&&y.kind==='required'&&f.type==='changed')kind='document_added';
  out.push({kind:kind||'other',scope:f.scope,old:a.map(c=>c.quote),next:b.map(c=>c.quote)});
 }
 for(const e of result.exemptionChanges||[]){
  if(e.old?.quote&&e.next?.quote)out.push({kind:'exception_changed',scope:e.scope,old:[e.old.quote],next:[e.next.quote]});
 }
 // One-sided additions/removals cannot meet the two-quote matching rule.
 return out;
}
export function scorePair(p,g,result){
 const pred=predictions(result);
 const labels=g.abstain_expected?[]:g.changes;
 const matches=(a,b)=>a.kind===b.kind&&typeof b.scope==='string'&&
  a.scope?.toLowerCase().trim()===b.scope.toLowerCase().trim()&&
  a.old.length>0&&a.next.length>0&&!!b.old_quote&&!!b.new_quote&&a.old.every(q=>b.old_quote.includes(q))&&a.next.every(q=>b.new_quote.includes(q));
 // Maximum bipartite matching avoids counting the same prediction twice.
 const owner=new Map();
 function assign(i,seen){
  for(let j=0;j<labels.length;j++)if(!seen.has(j)&&matches(pred[i],labels[j])){
   seen.add(j);if(!owner.has(j)||assign(owner.get(j),seen)){owner.set(j,i);return true;}
  }
  return false;
 }
 for(let i=0;i<pred.length;i++)assign(i,new Set());
 const matched=new Set(owner.keys()),used=new Set(owner.values());
 const missed=labels.filter((_,i)=>!matched.has(i));
 const falsePredictions=pred.filter((_,i)=>!used.has(i));
 const flags=(result.exceptionReview?.length||0)+(result.addedExceptionReview?.length||0)+(result.statedDeadlines?.length||0);
 const queued=!!result.coverage?.length;
 return {id:p.id,expected:labels.length,found:matched.size,criticalExpected:labels.filter(x=>x.critical).length,
  criticalFound:[...matched].filter(i=>labels[i].critical).length,control:g.no_change===true||g.abstain_expected,
  falseAlert:falsePredictions.length>0,flags,queued,abstained:pred.length===0&&queued,
  missed,falsePredictions};
}
export function summarize(rows){
 const sum=k=>rows.reduce((n,r)=>n+Number(r[k]||0),0);
 const controls=rows.filter(r=>r.control);
 const ratio=(a,b)=>b?a/b:null;
 return {pairs:rows.length,expected:sum('expected'),found:sum('found'),criticalExpected:sum('criticalExpected'),
  criticalFound:sum('criticalFound'),recall:ratio(sum('found'),sum('expected')),
  criticalRecall:ratio(sum('criticalFound'),sum('criticalExpected')),
  controls:controls.length,controlsWithFalseAlert:controls.filter(r=>r.falseAlert).length,
  falseAlertRate:ratio(controls.filter(r=>r.falseAlert).length,controls.length),
  controlFlags:controls.filter(r=>r.flags>0||r.queued).length,abstentions:sum('abstained')};
}
export function interval(rows,metric,seed=20261231){
 if(!rows.length)return [null,null];
 let state=seed;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const v=[];
 for(let n=0;n<2000;n++){
  const s=summarize(Array.from({length:rows.length},()=>rows[Math.floor(random()*rows.length)]));
  if(s[metric]!==null)v.push(s[metric]);
 }
 v.sort((a,b)=>a-b);return v.length?[v[Math.floor(v.length*.025)],v[Math.floor(v.length*.975)]]:[null,null];
}
