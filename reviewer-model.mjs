// Pure symbolic solver. The caller supplies and confirms the interpretation.
const clean=s=>typeof s==='string'?s.trim().replace(/\s+/g,' '):'';
const key=s=>clean(s).toLowerCase();
const valid=s=>!!clean(s)&&clean(s).length<=100&&!/[\r\n\u0000-\u001f]/.test(s);
const keys=(o,allowed)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>allowed.includes(k));
const caveat='Compares conjunctions of reviewer-authored document rules under one hypothetical condition. It does not interpret source text, establish eligibility or validate the reviewer’s labels.';

export function solveReviewerModels(input){
 const fail=reason=>({status:'inconclusive',relation:null,witnesses:{},domain:null,reason,caveat});
 if(!keys(input,['previous','proposed','scopeConfirmed','labelsConfirmed','scope'])||
  input.scopeConfirmed!==true||input.labelsConfirmed!==true)
  return fail('Confirm the shared scope and distinct document labels.');
 if(input.scope!==undefined&&!valid(input.scope))return fail('Invalid scope label.');
 const labels=new Map(),conditionLabels=new Map(),models=[];
 for(const side of ['previous','proposed']){
  const m=input[side];
  const groups=m&&Object.hasOwn(m,'rules')?m.rules:[m];
  if(m&&Object.hasOwn(m,'rules')&&(!keys(m,['rules'])||!Array.isArray(groups)||!groups.length||groups.length>4))
   return fail('A rule set needs 1 to 4 groups.');
  const normalized=[];
  for(const g of groups){
  if(!keys(g,['documents','operator','mode','condition'])||!['all','any'].includes(g.operator)||
   !['require','prohibit'].includes(g.mode)||!Array.isArray(g.documents)||
   !g.documents.length||g.documents.length>8||g.documents.some(d=>!valid(d)))
   return fail('Each model needs 1 to 8 document labels, an all/any operator and a require/prohibit mode.');
  const documents=g.documents.map(key);
  if(new Set(documents).size!==documents.length)return fail('Duplicate document labels in one model.');
  for(const d of g.documents)if(!labels.has(key(d)))labels.set(key(d),clean(d));
  let condition=null;
  if(g.condition!==undefined&&g.condition!==null){
   if(!keys(g.condition,['name','negated'])||!valid(g.condition.name)||typeof g.condition.negated!=='boolean')
    return fail('A condition needs a name and an explicit negated boolean.');
   const k=key(g.condition.name);condition={name:k,negated:g.condition.negated};
   if(!conditionLabels.has(k))conditionLabels.set(k,clean(g.condition.name));
  }
  normalized.push({documents,operator:g.operator,mode:g.mode,condition});
  }
  models.push(normalized);
 }
 if(conditionLabels.size>1)return fail('Different condition labels require a separate relationship review.');
 if([...conditionLabels.keys()].some(k=>labels.has(k)))return fail('A condition and a document share a label.');
 const docs=[...labels.keys()].sort(),conds=[...conditionLabels.keys()].sort();
 if(docs.length+conds.length>10)return fail('The combined domain exceeds ten facts.');
 const acceptsGroup=(m,present,conditions)=>{
  if(m.condition&&conditions.has(m.condition.name)===m.condition.negated)return true;
  const matches=m.operator==='all'?m.documents.every(d=>present.has(d)):m.documents.some(d=>present.has(d));
  return m.mode==='require'?matches:!matches;
 };
 const accepts=(groups,present,conditions)=>groups.every(m=>acceptsGroup(m,present,conditions));
 const counts={previous:0,proposed:0,common:0},best={};
 const save=(type,documents,conditions)=>{
  const candidate={documents:documents.map(d=>labels.get(d)),conditions:conditions.map(c=>conditionLabels.get(c))};
  const size=documents.length+conditions.length;
  if(!best[type]||size<best[type].size||size===best[type].size&&documents.length<best[type].docs)
   best[type]={size,docs:documents.length,candidate};
 };
 const assignments=2**(docs.length+conds.length);
 for(let mask=0;mask<assignments;mask++){
  const d=docs.filter((_,i)=>mask&(1<<i)),c=conds.filter((_,i)=>mask&(1<<(docs.length+i)));
  const a=accepts(models[0],new Set(d),new Set(c)),b=accepts(models[1],new Set(d),new Set(c));
  counts.previous+=Number(a);counts.proposed+=Number(b);counts.common+=Number(a&&b);
  if(a&&b)save('common',d,c);
  else if(a)save('previousOnly',d,c);
  else if(b)save('proposedOnly',d,c);
 }
 if(!counts.previous||!counts.proposed)return fail('A model has no satisfying assignment.');
 const relation=counts.previous===counts.common&&counts.proposed===counts.common?'same':
  counts.proposed===counts.common?'narrowed':counts.previous===counts.common?'broadened':
  counts.common===0?'incompatible':'overlap';
 return {status:'compared',relation,witnesses:Object.fromEntries(Object.entries(best).map(([k,v])=>[k,v.candidate])),
  domain:{documents:docs.map(d=>labels.get(d)),conditions:conds.map(c=>conditionLabels.get(c)),assignments,counts,
   ...(input.scope?{scope:clean(input.scope)}:{})},caveat};
}
