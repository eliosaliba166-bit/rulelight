// A reviewer can compare two unresolved excerpts without turning them into
// extracted claims. Every decision is bound to both original source excerpts.
const snapshot=c=>({id:c.id,version:c.version,quote:c.quote,
 ...(c.scopeQuote?{scopeQuote:c.scopeQuote}:{}),...(c.contextQuote?{contextQuote:c.contextQuote}:{})});
const signature=c=>JSON.stringify(snapshot(c));
export function buildSourcePair(coverage,{oldId,newId,relation,note,scopeConfirmed}){
 const old=coverage.find(c=>c.id===oldId&&c.version==='old');
 const next=coverage.find(c=>c.id===newId&&c.version==='new');
 if(!old||!next)throw Error('Select a current excerpt from each notice.');
 if(scopeConfirmed!==true)throw Error('Confirm that both excerpts concern the same service and scope.');
 if(!['same','changed','unclear'].includes(relation))throw Error('Choose a review outcome.');
 if(typeof note!=='string'||note.trim().length<5||note.length>1000)throw Error('Enter a reason of 5 to 1,000 characters.');
 return {old:snapshot(old),next:snapshot(next),relation,note:note.trim(),scopeConfirmed:true};
}
// Draft text is supplied by the reviewer and remains bound to this source pair.
export function buildSourcePairDraft(pair,input){
 if(!pair||pair.relation!=='changed'||pair.scopeConfirmed!==true||!pair.old?.quote||!pair.next?.quote)
  throw Error('Record a changed, scope-confirmed source comparison first.');
 const field=(name,max,required=false)=>{
  const value=String(input?.[name]||'').trim();
  if(value.length>max||(required&&value.length<5))throw Error('Check the '+name+' field.');
  return value;
 };
 return {title:field('title',120,true),replacement:field('replacement',3000,true),
  ownerRole:field('ownerRole',120),acceptanceCheck:field('acceptanceCheck',500),publicationAuthorized:false};
}
export function currentSourcePairs(pairs,coverage){
 return (pairs||[]).filter(p=>{
  if(!p?.old||!p?.next)return false;
  const a=coverage.find(c=>c.id===p.old.id&&c.version==='old'),b=coverage.find(c=>c.id===p.next.id&&c.version==='new');
  return a&&b&&signature(a)===signature(p.old)&&signature(b)===signature(p.next);
 });
}
export function restoreSourcePairs(pairs,coverage){
 const restored=[];let skipped=0;
 for(const p of Array.isArray(pairs)?pairs:[]){
  try{
   if(currentSourcePairs([p],coverage).length!==1||restored.some(x=>x.old.id===p.old.id||x.next.id===p.next.id))throw Error();
   const pair=buildSourcePair(coverage,{oldId:p.old.id,newId:p.next.id,relation:p.relation,note:p.note,scopeConfirmed:p.scopeConfirmed});
   if(p.draft)pair.draft=buildSourcePairDraft(pair,p.draft);
   restored.push(pair);
  }catch{skipped++;}
 }
 return {pairs:restored,skipped};
}
