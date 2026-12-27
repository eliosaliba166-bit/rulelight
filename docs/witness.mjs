import {scenarioFacts,hasDocumentQuantity} from './scenario.mjs';
// Find minimal fictional document sets that satisfy one extracted list only.
// This is a bounded comparison of statements, never an eligibility decision.
export function findDocumentWitnesses(claims,links,scope,{unresolved=false,maxDocuments=12}={}){
 if(unresolved)return {status:'unresolved',witnesses:[]};
 const facts=scenarioFacts(claims,links,scope),old=facts.sides.old,next=facts.sides.new;
 const documentClaims=claims.filter(c=>c.scope===scope&&c.kind!=='amount');
 if(documentClaims.some(c=>c.ageLimit||hasDocumentQuantity(c)))return {status:'unsupported-limits',witnesses:[]};
 if(!['old','new'].every(v=>documentClaims.some(c=>c.version===v)))return {status:'insufficient',witnesses:[]};
 if(old.uncertain.length||next.uncertain.length)return {status:'conflict',witnesses:[]};
 const docs=facts.documents;
 if(docs.length>maxDocuments||docs.length>12)return {status:'limit',witnesses:[]};
 const missing=(side,available)=>side.required.filter(r=>!(r.options||[r.field]).some(d=>available.includes(d))).map(r=>r.field);
 const found={};
 for(let size=0;size<=docs.length;size++){
  for(let mask=0;mask<2**docs.length;mask++){
   let count=0;for(let n=mask;n;n&=n-1)count++;if(count!==size)continue;
   const available=docs.filter((_,i)=>mask&(1<<i)),oldMissing=missing(old,available),newMissing=missing(next,available);
   const direction=oldMissing.length===0&&newMissing.length>0?'previous-only':newMissing.length===0&&oldMissing.length>0?'proposed-only':null;
   if(direction&&!found[direction])found[direction]={direction,available,oldMissing,newMissing};
   if(found['previous-only']&&found['proposed-only'])break;
  }
  if(found['previous-only']&&found['proposed-only'])break;
 }
 const evidence=Object.fromEntries(['old','new'].map(v=>[v,[...new Set(documentClaims.filter(c=>c.version===v).flatMap(c=>[c.scopeQuote,...(c.scopeEvidence||[]),c.contextQuote,c.quote].filter(Boolean)))]]));
 return {status:'ok',witnesses:Object.values(found),evidence};
}

// Construct a compact, fictional regression suite. Each test exercises an
// extracted requirement while satisfying the other requirements on that side.
// Expected missing documents describe the source lists, never eligibility.
export function buildDocumentTestSuite(claims,links,scope,{unresolved=false}={}){
 const base=findDocumentWitnesses(claims,links,scope,{unresolved});
 if(base.status!=='ok')return {status:base.status};
 const local=claims.filter(c=>c.scope===scope&&c.kind!=='amount');
 if(local.some(c=>c.ageLimit||hasDocumentQuantity(c)))return {status:'unsupported-limits'};
 const facts=scenarioFacts(claims,links,scope),docs=facts.documents;
 const missing=(side,available)=>side.required.filter(r=>!(r.options||[r.field]).some(d=>available.includes(d))).map(r=>r.field);
 const candidates=[];
 for(let mask=0;mask<2**docs.length;mask++){
  const available=docs.filter((_,i)=>mask&(1<<i));
  candidates.push({available,oldMissing:missing(facts.sides.old,available),newMissing:missing(facts.sides.new,available)});
 }
 candidates.sort((a,b)=>a.available.length-b.available.length||a.available.join('|').localeCompare(b.available.join('|')));
 const cases=[],coverage=[],unisolated=[];
 const record=candidate=>{
  const key=JSON.stringify(candidate.available);let entry=cases.find(c=>c.key===key);
  if(!entry){entry={id:'case-'+(cases.length+1),key,...candidate};cases.push(entry);}
  return entry;
 };
 const add=(label,predicate)=>{
  const candidate=candidates.find(predicate);
  if(!candidate){unisolated.push(label);return;}
  const entry=record(candidate);
  coverage.push({label,caseId:entry.id});
 };
 for(const version of ['old','new']){
  const side=facts.sides[version],missingKey=version==='old'?'oldMissing':'newMissing';
  add(version+' · all extracted requirements present',c=>c[missingKey].length===0);
  for(const r of side.required){
   add(version+' · missing only '+r.field,c=>c[missingKey].length===1&&c[missingKey][0]===r.field);
   if(r.options)for(const option of r.options)
    add(version+' · alternative '+option,c=>c[missingKey].length===0&&c.available.includes(option)&&r.options.filter(x=>c.available.includes(x)).length===1);
  }
 }
 // Cover every two-document presence combination in this bounded fictional
 // input space. Greedily reuse existing checks before adding new cases.
 const combinations=c=>{
  const has=new Set(c.available),pairs=[];
  for(let i=0;i<docs.length;i++)for(let j=i+1;j<docs.length;j++)
   pairs.push(i+':'+Number(has.has(docs[i]))+'|'+j+':'+Number(has.has(docs[j])));
  return pairs;
 };
 const rows=candidates.map(c=>({candidate:c,keys:combinations(c)}));
 const remaining=new Set(rows.flatMap(r=>r.keys)),total=remaining.size,caseIds=[];
 for(const entry of cases){for(const key of combinations(entry))remaining.delete(key);caseIds.push(entry.id);}
 while(remaining.size){
  let best=null,score=0;
  for(const row of rows){let n=0;for(const key of row.keys)if(remaining.has(key))n++;if(n>score){best=row;score=n;}}
  if(!best)break;
  const entry=record(best.candidate);caseIds.push(entry.id);for(const key of best.keys)remaining.delete(key);
 }
 return {formatVersion:1,status:'ok',scope,documents:docs,links:links.filter(l=>l.scope===scope).map(({oldField,newField})=>({oldField,newField})),description:'Fictional document-list checks. Missing arrays describe extracted requirements only.',
  cases:cases.map(({key,...c})=>c),coverage,unisolated,pairwise:{total,covered:total-remaining.size,caseIds},evidence:base.evidence};
}
