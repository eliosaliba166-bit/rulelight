import {parseFeeMoney} from './scoped-fee-sentence.mjs';
const norm=s=>s.toLowerCase().replace(/^(?:the|an?)\s+/,'').replace(/\s+/g,' ').trim();
const currencies=new Set(Intl.supportedValuesOf('currency'));
const money='(?:(?:[A-Z]{3}\\s+|[£€$]\\s*)(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?|(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?\\s+[A-Z]{3})';
const unsafe=/\b(?:if|unless|except|only|when|while|may|might|could|would|not|never|up to|at least|at most|between|provided|subject|depending|per|or|and|from|proposed|proposal|example|hypothetical)\b/i;
// Whole-sentence forms only. No inferred currency, population, channel or scope.
export function additionalFeeClaim(quote,version,currencyContext=''){
 if(typeof quote!=='string'||quote.length>220)return null;
 const q=quote.trim().replace(/\.$/,'');
 const patterns=[
  ['application',new RegExp('^(?:The )?application fee for (.+?) (?:has been raised to|has been increased to|is now|was raised to) ('+money+')$','i')],
  ['application',new RegExp('^(?:The )?price of an application for (.+?) is ('+money+')$','i')],
  ['application',new RegExp('^An application for (.+?) costs ('+money+')$','i')],
  ['application',new RegExp('^Applicants are charged ('+money+') when applying for (.+?)$','i'),true],
  ['application',new RegExp('^We charge ('+money+') when you apply for (.+?)$','i'),true],
  ['application',new RegExp('^A fee of ('+money+') is payable for an application for (.+?)$','i'),true],
  ['application',new RegExp('^(?:The )?fee payable for an application for (.+?) is ('+money+')$','i')],
  ['fee',new RegExp('^For (.+?), a fee of ('+money+') is charged$','i')],
  ['fee',new RegExp('^For (.+?), the fee (?:has been raised to|has been increased to|is now) ('+money+')$','i')],
  ['fee',new RegExp('^(?:The )?fee for (.+?) is now ('+money+')$','i')],
  ['fee',new RegExp('^A fee of ('+money+') applies to (.+?)$','i'),true]
 ];
 const free=[
  ['application',/^(?:There is no fee|There is no charge) for an application for (.+)$/i],
  ['application',/^Applications for (.+?) are free of charge$/i],
  ['application',/^(?:The )?application fee for (.+?) is waived$/i],
  ['fee',/^(.+?) are free of charge$/i],
  ['fee',/^There is no charge for (.+)$/i]
 ];
 function scopeOK(s){
  return /^[a-z][a-z0-9 -]{1,80}$/.test(s)&&!unsafe.test(s)&&
   !/\b(?:notice|below|above|states|says|will|that|this|under|over|to|for)\b/i.test(s);
 }
 for(const [type,p,swap] of patterns){
  const m=p.exec(q);if(!m)continue;
  const scope=norm(m[swap?2:1]),raw=m[swap?1:2];
  const parsed=parseFeeMoney(raw,currencyContext);
  if(!scopeOK(scope)||!parsed||parsed.value>1000000)continue;
  return {scope,field:(type==='application'?'application fee':'fee')+' '+parsed.currency,kind:'amount',value:parsed.value,
   ...(parsed.currencySource?{currencySource:parsed.currencySource}:{}),quote,phrase:quote,version};
 }
 for(const [type,p] of free){
  const m=p.exec(q);if(!m)continue;
  const scope=norm(m[1]);if(!scopeOK(scope))continue;
  return {scope,field:type==='application'?'application fee':'fee',kind:'amount',value:0,currencyUnspecified:true,quote,phrase:quote,version};
 }
 return null;
}
