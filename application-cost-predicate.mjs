const currencies=new Set(Intl.supportedValuesOf('currency'));
const amount='(?:[A-Z]{3}\\s+|[£€$])(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?|(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?\\s+[A-Z]{3}';
const unsafe=/\b(?:if|unless|except|only|when|while|may|might|could|would|not|never|up to|at least|at most|between|provided|subject|depending|per|or|and|from|proposed|proposal|example|hypothetical|to|for)\b/i;
// Whole statements with an explicit application action. Never infer a service
// from a pronoun, a heading or a nearby sentence.
export function applicationCostPredicate(quote,version,currencyContext=''){
 if(typeof quote!=='string'||quote.length>220)return null;
 const q=quote.trim().replace(/\.$/,'');
 const patterns=[
  [new RegExp('^It costs ('+amount+') to apply for (.+)$','i'),2,1],
  [new RegExp('^(?:The )?cost of applying for (.+?) is ('+amount+')$','i'),1,2],
  [new RegExp('^To apply for (.+?), (?:you pay|applicants pay|the fee is) ('+amount+')$','i'),1,2],
  [new RegExp('^An application for (.+?) costs ('+amount+')$','i'),1,2],
  [new RegExp('^(?:The )?(.+?) application costs ('+amount+')$','i'),1,2]
 ];
 for(const [pattern,si,mi] of patterns){
  const m=q.match(pattern);if(!m)continue;
  const scope=m[si].trim().toLowerCase().replace(/^(?:an?|the)\s+/,'').replace(/\s+/g,' '),raw=m[mi];
  if(!/^[a-z][a-z0-9 -]{1,80}$/.test(scope)||unsafe.test(scope)||
   /\b(?:this|that|these|those|it|notice|application|applications|will|was|were|is|are)\b/i.test(scope))continue;
  const a=raw.match(/^([A-Z]{3}|[£€$])\s*([\d,.]+)$/i),b=raw.match(/^([\d,.]+)\s+([A-Z]{3})$/i);
  if(!a&&!b)continue;
  const symbol=(a?a[1]:b[2]).toUpperCase(),declared=symbol==='$';
  const currency=declared?currencyContext:symbol==='£'?'GBP':symbol==='€'?'EUR':symbol;
  if(declared&&!['USD','CAD','AUD','NZD','SGD','HKD'].includes(currency)||!currencies.has(currency))continue;
  const value=Number((a?a[2]:b[1]).replaceAll(',',''));if(!Number.isFinite(value)||value>10000000)continue;
  return {scope,field:'application fee '+currency,kind:'amount',value,quote,phrase:quote,version,
   ...(declared?{currencySource:'reviewer-declared'}:{})};
 }
 return null;
}
