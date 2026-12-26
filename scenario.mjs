// A fictional what-if calculation over reviewed source claims. It never determines eligibility.
// Quantity-bearing names cannot be treated as independent yes/no documents.
// Until quantities are modeled, keep those statements out of the set calculator.
export function hasDocumentQuantity(claim){
 const quantity=/^(?:(?:at least|at most|more than|fewer than|up to)\s+)?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|a pair of|a set of)\b/i;
 return (claim.options?.length?claim.options:[claim.field]).some(s=>typeof s==='string'&&quantity.test(s));
}
export function restoreScenario(saved,claims,links){
 if(!saved||typeof saved!=='object'||!saved.used||typeof saved.scope!=='string'||
  !claims.some(c=>c.scope===saved.scope))return null;
 const facts=scenarioFacts(claims,links,saved.scope);
 if(!Array.isArray(saved.available)||saved.available.length>100||
  saved.available.some(d=>typeof d!=='string'||!facts.documents.includes(d))||
  typeof saved.budget!=='string'||(saved.budget!==''&&!/^\d{1,9}(?:\.\d{1,2})?$/.test(saved.budget))||
  typeof saved.currency!=='string'||(saved.currency!==''&&!facts.currencies.includes(saved.currency)))return null;
 return {scope:saved.scope,available:[...new Set(saved.available)],budget:saved.budget,currency:saved.currency,used:true};
}
export function scenarioFacts(claims,links,scope,available=[],budget=null,currency='',coverage=[]){
 const mapped=claims.filter(c=>c.scope===scope).map(c=>{
  const link=c.version==='new'&&links.find(l=>l.scope===c.scope&&l.newField===c.field);
  return link?{...c,field:link.oldField}:c;
 });
 const documents=[...new Set(mapped.filter(c=>c.kind!=='amount'&&!c.ageLimit&&!hasDocumentQuantity(c)).flatMap(c=>c.options||[c.field]))].sort();
 const currencies=[...new Set(mapped.filter(c=>c.kind==='amount').map(c=>c.field.split(' ').at(-1)))].sort();
 const sides={};
 for(const version of ['old','new']){
  const list=mapped.filter(c=>c.version===version),groups=new Map(),uncertain=[],uncertainQuotes=[],required=[];
  for(const c of list.filter(c=>c.kind!=='amount')){
   if(c.ageLimit||hasDocumentQuantity(c)){uncertain.push(c.document||c.field);uncertainQuotes.push(c.quote);continue;}
   if(!groups.has(c.field))groups.set(c.field,[]);
   groups.get(c.field).push(c);
  }
  for(const [field,items] of groups){
   const kinds=new Set(items.map(c=>c.kind));
   if(kinds.size>1)uncertain.push(field);
   else if(kinds.has('required'))required.push({field, ...(items[0].options?{options:items[0].options}:{}),quotes:[...new Set(items.flatMap(c=>[c.scopeQuote,c.contextQuote,c.quote].filter(Boolean)))]});
  }
  const amounts=list.filter(c=>c.kind==='amount');
  const unique=new Map(amounts.map(c=>[c.field+':'+c.value+':'+(c.feeBasis||''),c]));
  const fee=unique.size===1?[...unique.values()][0]:null;
  const feeFields=new Set(amounts.map(c=>c.field.split(' ').slice(0,-1).join(' ')));
  const feeCurrency=fee?.field.split(' ').at(-1);
  const validBudget=typeof budget==='number'&&Number.isFinite(budget)&&budget>=0;
  // An unparsed sentence may qualify a fee, including in another scope.
  // Do not assume its applicability or silently present a total.
  const budgetBlocked=coverage.some(c=>c.version===version);
  sides[version]={
   known:list.length>0,documentKnown:list.some(c=>c.kind!=='amount'),documentBlocked:budgetBlocked,
   required,uncertain,uncertainQuotes,missing:required.filter(r=>r.options?!r.options.some(x=>available.includes(x)):!available.includes(r.field)),
   fee:fee?{value:fee.value,currency:feeCurrency,basis:fee.feeBasis||null,quotes:[...new Set(amounts.flatMap(c=>[c.contextQuote,c.quote].filter(Boolean)))]}:null,
   feeConflict:unique.size>1&&feeFields.size===1,feeAmbiguous:feeFields.size>1,
   budgetBlocked:!!fee&&budgetBlocked,
   budgetGap:fee&&!budgetBlocked&&(!fee.feeBasis||fee.feeBasis==='application')&&validBudget&&currency===feeCurrency?Math.max(0,Math.round((fee.value-budget)*100)/100):null
  };
 }
 return {documents,currencies,sides};
}
