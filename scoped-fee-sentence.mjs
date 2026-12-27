// Parse a fee statement under an explicit service prefix. Relative amounts are
// deliberately left to the comparison layer, which has the previous notice.
const currencies=new Set(Intl.supportedValuesOf('currency'));
const amount='(?:[A-Z]{3}\\s+|[£€$])(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?|(?:0|[1-9]\\d{0,6}|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?\\s+[A-Z]{3}';
const months='January|February|March|April|May|June|July|August|September|October|November|December';
const date=new RegExp('^(?:[1-9]|[12]\\d|3[01]) (?:'+months+')(?: \\d{4})?$','i');
const dollars=['USD','CAD','AUD','NZD','SGD','HKD'];
export function parseFeeMoney(raw,context=''){
 const a=raw.match(/^([£€$]|[A-Z]{3})\s*(.+)$/i),b=raw.match(/^([\d,.]+)\s+([A-Z]{3})$/i);
 if(!a&&!b)return null;
 const symbol=(a?a[1]:b[2]).toUpperCase(),currency=symbol==='$'?(dollars.includes(context)?context:null):
  symbol==='£'?'GBP':symbol==='€'?'EUR':symbol;
 const value=Number((a?a[2]:b[1]).replaceAll(',',''));
 return currencies.has(currency)&&Number.isFinite(value)&&value<=10000000?{currency,value,
  ...(symbol==='$'?{currencySource:'reviewer-declared'}:{})}:null;
}
export function scopedFeeSentence(quote,version,currencyContext=''){
 if(typeof quote!=='string'||quote.length>240)return null;
 const m=quote.trim().replace(/\.$/,'').match(/^([a-z][a-z0-9 -]{1,80}):\s*(.+)$/i);
 if(!m)return null;
 const scope=m[1].toLowerCase().replace(/\s+/g,' '),body=m[2];
 if(/\b(?:and|or|if|unless|except|only|when|not|no|from|to|may|will|proposed|notice|this|that)\b/i.test(scope))return null;
 const renewal=/\brenewal$/.test(scope),patterns=[
  ['fee',new RegExp('^(?:the )?(?:fee|rate) (?:is now|is|has been (?:raised|increased|reduced) to|is set at) ('+amount+')(?: from (.+))?$','i')],
  ['application fee',new RegExp('^(?:the )?application fee (?:is now|is|has been (?:raised|increased|reduced) to) ('+amount+')$','i')],
  ['fee',new RegExp('^you will pay ('+amount+') to renew$','i')],
  ['fee',new RegExp('^a payment of ('+amount+') is due with each renewal$','i')],
  ['fee',new RegExp('^renewing now costs ('+amount+') instead of ('+amount+')$','i')]
 ];
 if(renewal&&/^no fee is charged for renewal$/i.test(body))return {scope,field:'fee',kind:'amount',value:0,
  currencyUnspecified:true,quote,phrase:quote,version};
 for(const [field,p] of patterns){
  const match=body.match(p);if(!match)continue;
  if((/^you will pay|^a payment|^renewing/i.test(body))&&!renewal)continue;
  if(match[2]&&/^renewing/i.test(body)===false&&!date.test(match[2]))continue;
  const parsed=parseFeeMoney(match[1],currencyContext);if(!parsed)continue;
  const prior=/^renewing/i.test(body)?parseFeeMoney(match[2],currencyContext):null;
  if(/^renewing/i.test(body)&&(!prior||prior.currency!==parsed.currency))continue;
  return {scope,field:field+' '+parsed.currency,kind:'amount',value:parsed.value,
   ...(parsed.currencySource?{currencySource:parsed.currencySource}:{}),
   ...(prior?{statedPrevious:prior.value}:match[2]?{effectiveText:match[2]}:{}),quote,phrase:quote,version};
 }
 return null;
}
