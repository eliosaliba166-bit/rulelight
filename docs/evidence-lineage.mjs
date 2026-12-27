import {reviewSignals} from './review-signals.mjs';
// Content-addressed review evidence. Hashes detect changes to an exported
// record and its source links. They do not authenticate the notice publisher.
export function canonical(value){
 if(value===undefined)return 'null';
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 return '{'+Object.keys(value).filter(k=>value[k]!==undefined).sort()
  .map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
}
async function sha(text){
 if(!globalThis.crypto?.subtle)throw Error('SHA-256 is unavailable in this browser.');
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
 return [...new Uint8Array(bytes)].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export function occurrences(text,quote){
 if(typeof text!=='string'||typeof quote!=='string'||!quote)return [];
 const out=[];let start=0,index;
 while(out.length<100&&(index=text.indexOf(quote,start))!==-1){
  out.push([index,index+quote.length]);start=index+quote.length;
 }
 return out;
}
export async function buildEvidenceLineage(record){
 if(!record?.notices||!['previous','proposed'].every(k=>typeof record.notices[k]==='string'))throw Error('Notices required.');
 const {lineage:ignored,...body}=record,nodes=new Map(),cache=new Map(),missing=new Set(),heads=[];
 async function node(type,payload,parents=[]){
  const item={type,payload,parents:[...new Set(parents)].sort()},key=canonical(item);
  if(!cache.has(key))cache.set(key,await sha(key));
  const id=cache.get(key);nodes.set(id,{id,...item});return id;
 }
 const notices={};
 for(const side of ['previous','proposed']){
  const text=body.notices[side];notices[side]=await node('notice',{side,sha256:await sha(text),length:text.length,...(body.sourceCitations?.[side]?{reviewerSuppliedCitation:body.sourceCitations[side]}:{})});
  heads.push(notices[side]);
 }
 async function excerpt(side,quote){
  if(!quote)return null;
  const ranges=occurrences(body.notices[side],quote);
  if(!ranges.length){missing.add(side+': '+String(quote).slice(0,120));return null;}
  return node('excerpt',{side,quote,ranges},[notices[side]]);
 }
 async function evidence(side,claim){
  const quotes=[claim.quote,claim.scopeQuote,claim.contextQuote,...(claim.scopeEvidence||[])].filter(Boolean);
  return (await Promise.all([...new Set(quotes)].map(q=>excerpt(side,q)))).filter(Boolean);
 }
 const findingDecisions=new Map();
 for(const f of body.findings||[]){
  const links=[];
  for(const [side,claims] of [['previous',f.old],['proposed',f.next]])
   for(const c of claims||[])links.push(...await evidence(side,c));
  const id=await node('finding',{id:f.id,type:f.type,scope:f.scope,field:f.field,effect:f.effect,
   ...(f.impact?{impact:f.impact}:{})},links);heads.push(id);
  if(body.reviews?.[f.id]){
   const decision=await node('finding-decision',body.reviews[f.id],[id]);
   heads.push(decision);findingDecisions.set(f.id,decision);
  }
 }
 for(const brief of Object.values(body.updateBriefs||{})){
  const finding=(body.findings||[]).find(f=>f.id===brief.findingId);
  if(!finding){missing.add('Update brief has no matching finding.');continue;}
  const parents=[];
  if(findingDecisions.has(brief.findingId))parents.push(findingDecisions.get(brief.findingId));
  else missing.add('Update brief has no matching finding decision.');
  for(const [side,claims] of [['previous',finding.old],['proposed',finding.next]])
   for(const claim of claims||[])parents.push(...await evidence(side,claim));
  heads.push(await node('draft-guidance-update',brief,parents));
 }
 for(const brief of Object.values(body.staleUpdateBriefs||{})){
  const parents=[];
  for(const [side,claims] of [['previous',brief.findingSnapshot?.old],['proposed',brief.findingSnapshot?.next]])
   for(const claim of claims||[])parents.push(...await evidence(side,claim));
  heads.push(await node('stale-guidance-draft',brief,parents));
 }
 for(const c of body.coverage||[]){
  const side=c.version==='old'?'previous':'proposed',links=await evidence(side,c);
  const id=await node('source-review',{id:c.id,reason:c.reason},links);heads.push(id);
  if(body.coverageReviews?.[c.id])heads.push(await node('source-decision',body.coverageReviews[c.id],[id]));
 }
 for(const item of body.changedStatements||[]){
  const parents=[];
  for(const [side,source] of [['previous',item.old],['proposed',item.next]])if(source){
   if(!Number.isInteger(source.start)||!Number.isInteger(source.end)||body.notices[side].slice(source.start,source.end)!==source.quote){missing.add(side+': invalid changed statement range');continue;}
   const id=await excerpt(side,source.quote);if(id)parents.push(id);
  }
  heads.push(await node('changed-statement',{id:item.id,kind:item.kind,features:item.features,priority:item.priority,
   old:item.old,next:item.next},parents));
 }
 for(const [id,c] of Object.entries(body.manualAnnotations||{})){
  const side=c.version==='old'?'previous':'proposed';
  heads.push(await node('human-annotation',{id,scope:c.scope,field:c.field,kind:c.kind,value:c.value},await evidence(side,c)));
 }
 for(const [id,c] of Object.entries(body.excludedSourceExcerpts||{})){
  const side=c.version==='old'?'previous':'proposed';
  heads.push(await node('source-exclusion',{id,reason:c.reason},await evidence(side,c)));
 }
 for(const pair of body.sourcePairs||[]){
  const parents=[await excerpt('previous',pair.old?.quote),await excerpt('proposed',pair.next?.quote),
   await excerpt('previous',pair.old?.scopeQuote),await excerpt('proposed',pair.next?.scopeQuote),
   await excerpt('previous',pair.old?.contextQuote),await excerpt('proposed',pair.next?.contextQuote)].filter(Boolean);
  heads.push(await node('human-source-comparison',{relation:pair.relation,note:pair.note,
   scopeConfirmed:pair.scopeConfirmed,oldId:pair.old?.id,nextId:pair.next?.id,...(pair.draft?{draft:pair.draft}:{})},parents));
 }
 for(const signal of reviewSignals(body)){
  const decision=body.signalReviews?.[signal.id];if(!decision)continue;
  const parents=(await Promise.all(signal.quotes.map(([side,quote])=>excerpt(side,quote)))).filter(Boolean);
  heads.push(await node('human-prompt-review',{kind:signal.kind,id:signal.id,...decision},parents));
 }
 if(body.deadlineComparisonReview){
  const d=body.deadlineComparisonReview,parents=[];
  for(const side of ['previous','proposed']){
   const c=d[side];
   if(!c||body.notices[side].slice(c.start,c.end)!==c.quote){missing.add(side+': invalid deadline source range');continue;}
   parents.push(await excerpt(side,c.quote));
  }
  heads.push(await node('reviewer-deadline-comparison',d,parents.filter(Boolean)));
 }
 if(body.registrationWindowReview){
  const w=body.registrationWindowReview;
  for(const [role,pair] of Object.entries(w.events||{})){
   const parents=[await excerpt('previous',pair.previous?.context?.quote),await excerpt('proposed',pair.proposed?.context?.quote)].filter(Boolean);
   heads.push(await node('human-registration-window-comparison',{scope:w.scope,role,confirmed:w.confirmed,
    previous:pair.previous?.date,proposed:pair.proposed?.date,calendarDays:pair.calendarDays,timeComparison:pair.timeComparison},parents));
  }
 }
 if(body.feeSchedulePreview){
  const preview=body.feeSchedulePreview;
  const cells=[...(preview.pairs||[]).flatMap(pair=>['previous','proposed'].map(side=>[side,pair[side]])),
   ...(preview.unmatched||[]).map(u=>[u.side,u.cell]),
   ...['previous','proposed'].flatMap(side=>(preview.withheld?.[side]||[]).map(c=>[side,c]))];
  for(const [side,cell] of cells){
   const e=cell.evidence;
   for(const span of [...e.headingPath,e.header,e.row,...e.notes].filter(Boolean))
    if(body.notices[side].slice(span.start,span.end)!==span.quote)missing.add(side+': invalid fee schedule source range');
  }
  heads.push(await node('unreviewed-fee-schedule-preview',preview,[notices.previous,notices.proposed]));
 }
 for(const lab of body.decisionLabs||[]){
  const parents=[];
  for(const side of ['previous','proposed'])for(const source of lab.sources?.[side]||[]){
   if(body.notices[side].slice(source.start,source.end)!==source.quote){
    missing.add(side+': invalid document-model source range');continue;
   }
   const parent=await excerpt(side,source.quote);if(parent)parents.push(parent);
  }
  heads.push(await node('human-document-model',{scope:lab.scope,note:lab.note,model:lab.model,
   sourceLocations:lab.sources,result:lab.result},parents));
 }
 for(const l of body.links||[]){
  const parents=[await excerpt('previous',l.oldQuote),await excerpt('proposed',l.newQuote)].filter(Boolean);
  heads.push(await node('term-link',{id:l.id,scope:l.scope,oldField:l.oldField,newField:l.newField},parents));
 }
 const root=await node('review-record',{recordSha256:await sha(canonical(body)),unlocated:[...missing].sort()},heads);
 return {version:1,algorithm:'SHA-256',offsets:'UTF-16 code units',root,
  nodes:[...nodes.values()].sort((a,b)=>a.id.localeCompare(b.id)),unlocated:[...missing].sort()};
}
export async function verifyEvidenceLineage(record){
 if(!record?.lineage||record.lineage.version!==1)return {valid:false,reason:'Missing or unsupported evidence trail.'};
 try{
  const expected=await buildEvidenceLineage(record);
  return canonical(expected)===canonical(record.lineage)?{valid:true,root:expected.root,unlocated:expected.unlocated}:
   {valid:false,reason:'The record or its evidence trail has changed.'};
 }catch(e){return {valid:false,reason:e.message};}
}
