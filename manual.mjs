import {normalizeTerm} from './core.mjs';
export function buildCoverageExclusion(item,{confirmed,note}={}){
 if(!item||!['old','new'].includes(item.version)||typeof item.quote!=='string'||!item.quote.trim())throw Error('Source line required.');
 const reason=String(note||'').trim();
 if(!confirmed||reason.length<5||reason.length>1000)throw Error('Confirm the review and enter a reason of 5 to 1,000 characters.');
 return {id:item.id,version:item.version,quote:item.quote,...(item.contextQuote?{contextQuote:item.contextQuote}:{}),...(item.scopeQuote?{scopeQuote:item.scopeQuote}:{}),reason};
}
export function buildManualClaim(item,form){
 if(!item||!['old','new'].includes(item.version)||typeof item.quote!=='string'||!item.quote.trim())throw Error('Source line required.');
 const scope=normalizeTerm(String(form.scope||''));
 if(scope.length<2||scope.length>100)throw Error('Enter a scope of 2 to 100 characters.');
 if(!['required','optional','amount'].includes(form.kind))throw Error('Choose a statement type.');
 let field,value;
 if(form.kind==='amount'){
  const currency=String(form.currency||'').trim().toUpperCase(),raw=String(form.value??'').trim();
  if(!/^[A-Z]{3}$/.test(currency)||!/^\d+(?:\.\d{1,2})?$/.test(raw)||Number(raw)>1000000000)throw Error('Enter a three-letter currency and a nonnegative amount with up to two decimals.');
  const feeType=form.feeType||'application fee';
  if(!['application fee','total filing fee','execution fee'].includes(feeType))throw Error('Choose a supported fee type.');
  field=feeType+' '+currency;value=Number(raw);
 } else {
  field=normalizeTerm(String(form.field||''));
  if(!field||field.length>100)throw Error('Enter a document name of at most 100 characters.');
 }
 const hint=item.contextHint;
 const scopeEvidence=hint&&hint.scope===scope&&hint.field===field&&hint.kind===form.kind&&
  Array.isArray(hint.relatedQuotes)?[...new Set(hint.relatedQuotes.filter(q=>typeof q==='string'&&q.length<=16000))].slice(0,5):[];
 return {scope,field,kind:form.kind,...(form.kind==='amount'?{value}:{}),quote:item.quote,...(item.contextQuote?{contextQuote:item.contextQuote}:{}),...(item.scopeQuote?{scopeQuote:item.scopeQuote}:{}),...(scopeEvidence.length?{scopeEvidence}:{}),version:item.version,method:'human annotation'};
}
