import {scopedFeeSentence} from './scoped-fee-sentence.mjs';

// A relative change is usable only with one explicit, matching old amount.
// The computed value is labelled and retains both source quotes.
export function resolveRelativeFees(segments,oldClaims,newClaims,currencyContext=''){
 const candidates=[];
 for(const {quote} of segments){
  const m=quote.match(/^([a-z][a-z0-9 -]{1,80}:\s*(?:the )?(?:application fee|fee)) has been (increased|reduced|decreased) by (.+?)\.?$/i);
  if(!m)continue;
  const amount=scopedFeeSentence(m[1]+' is '+m[3]+'.','new',currencyContext);
  if(!amount||!Number.isFinite(amount.value)||amount.value<=0)continue;
  const old=oldClaims.filter(c=>c.kind==='amount'&&c.scope===amount.scope&&c.field===amount.field&&!c.feeBasis);
  if(old.length!==1||newClaims.some(c=>c.scope===amount.scope&&c.field===amount.field))continue;
  const delta=amount.value*(m[2].toLowerCase()==='increased'?1:-1),value=Math.round((old[0].value+delta)*100)/100;
  if(value<0||value>10000000)continue;
  candidates.push({...amount,value,quote,phrase:quote,derivedFrom:{quote:old[0].quote,delta}});
 }
 // Multiple relative statements for the same field are ambiguous.
 return candidates.filter(c=>candidates.filter(x=>x.scope===c.scope&&x.field===c.field).length===1);
}
