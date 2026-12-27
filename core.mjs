import {applicationCostPredicate} from './application-cost-predicate.mjs';
import {additionalFeeClaim} from './fee-phrasing.mjs';
import {scopedFeeSentence} from './scoped-fee-sentence.mjs';
import {documentListLines} from './document-list.mjs';
export const samples = {
  publicGrant: {
    title:'California grant deadline',
    old:'# California Small Business COVID-19 Relief Grant Program · Round 1\nThis first round of applications ends January 8, 2021 at 11:59 p.m.',
    next:'# California Small Business COVID-19 Relief Grant Program · Round 1\nThe Round 1 application deadline has been extended from January 8 to January 13, 2021 at 11:59 p.m.',
    sources:[
      {label:'December 30 announcement',url:'https://business.ca.gov/applications-for-500-million-in-grant-funding-for-small-businesses-now-available/'},
      {label:'January 4 extension',url:'https://business.ca.gov/deadline-extended-for-first-round-of-small-business-covid-19-relief-grant-program-applications/'}
    ]
  },
  registration: {
    title:'Registration window extension',
    old:'# 2027 permit registration\nThe registration period will open at noon Eastern on May 6, 2027, and run through noon Eastern on May 22, 2027.',
    next:'# 2027 permit registration\nThe registration period opened at noon Eastern on May 6, 2027. It will now run through noon Eastern on May 25, 2027.'
  },
  checklist: {
    title:'Checklist contradiction',
    old:'Applicants for a library card must provide proof of address.',
    next:'Applicants for a library card must provide proof of address. The checklist says proof of address is not required.'
  },
  changeTable: {
    title: 'Published change table',
    old: 'Fees category | Current fee | Fee from 8 October 2026 | Fee change\nExample renewal | £100 | £115 | £15',
    next: 'Fees category | Current fee | Fee from 8 October 2026 | Fee change\nExample renewal | £100 | £115 | £15'
  },
  channels: {
    title: 'Application channels',
    old: 'Passport type | Apply online | Apply by paper form\nAdult standard | £94.50 | £107',
    next: 'Passport type | Apply online | Apply by paper form\nAdult standard | £102 | £115.50'
  },
  schedule: {
    title:'Multi-channel fee evidence',
    old:'# Fictional permit fees\nService | Postal | Online | Premium Service\nStandard permit | £100.00 | £90.00 | —',
    next:'# Fictional permit fees\nService | Postal | Online | Premium Service**\nStandard permit | £110.00 | £95.00 | £200.00*\n* Premium excludes replacements.\n** Premium is subject to availability.\n** Exceptional cases require review.'
  },
  renewal: {
    title: 'Housing support renewal',
    old: 'Housing renewal: applicants must provide proof of address.\nHousing renewal: applicants must provide an income statement.\nHousing renewal: the application fee is 0 USD.',
    next: 'Housing renewal: applicants must provide proof of address.\nHousing renewal: applicants do not need to provide an income statement.\nHousing renewal: the application fee is 25 USD.'
  },
  conflict: {
    title: 'Library card instructions',
    old: 'Library card: applicants must provide photo ID.',
    next: 'Library card: applicants must provide photo ID.\nLibrary card: applicants do not need to provide photo ID.\nLibrary card: the application fee is 0 USD.'
  },
  choices: {
    title: 'Document choices',
    old: 'For housing renewal, applicants must provide ID or a passport.\nFor housing renewal, applicants must provide proof of address.',
    next: 'For housing renewal, applicants must provide ID.\nFor housing renewal, applicants must provide proof of address.'
  },
  policy: {
    title:'Evidence options awaiting review',
    old:'For a housing renewal, identity evidence can be a passport or a driving licence.',
    next:'For a housing renewal, identity evidence can be a passport or an identity card.'
  },
  lists: {
    title: 'Document lists',
    old: '# Housing renewal\n## Required documents\n- proof of address\n- income statement',
    next: '# Housing renewal\n## Required documents\n- proof of address\n## Optional documents\n- income statement'
  },
  fees: {
    title: 'Fee schedule',
    old: 'Service | Application fee (USD) | Execution fee (USD)\n--- | --- | ---\nPermit online | 20 | 5\nPermit by post | 30 | 5',
    next: 'Service | Application fee (USD) | Execution fee (USD)\n--- | --- | ---\nPermit online | 25 | 5\nPermit by post | 30 | 5'
  },
  stable: {
    title: 'Unchanged instructions',
    old: 'Travel pass: applicants must provide proof of age.',
    next: 'Travel pass: applicants must provide proof of age.'
  },
  terminology: {
    title: 'Changed terminology',
    old: 'For housing renewal, applicants may provide proof of residence.',
    next: 'For housing renewal, applicants must provide address evidence.'
  },
  prose: {
    title: 'Review ordinary prose',
    old: 'The permit renewal request must be accompanied by a signed declaration.',
    next: 'The permit renewal request may be submitted without a signed declaration.'
  },
  qualified: {
    title:'Qualified requirement',
    old:'For housing, applicants must provide a passport.',
    next:'For housing, applicants may provide a passport.\nThe previous requirement remains mandatory for postal applications.'
  }
};
export const normalizeTerm=s=>s.toLowerCase().trim().replace(/^(?:an?|the)\s+/,'').replace(/\s+/g,' ');
const norm=normalizeTerm;
const simpleField=s=>!/[,;:/()[\]{}!?]|\b(and|or|either|both|only|when|where|unless|except|if|not|no|without|instead|depending|subject)\b/i.test(s);
const conditional=/\b(unless|except|exceptions?|if|provided that|however|not apply|not accepted|not valid|not permitted|cannot be used|must be (?:an? )?(?:original|certified|current|valid)|exempt|waived|otherwise|subject to|where applicable|when requested|only)\b/i;
const sentenceSplitter=new Intl.Segmenter('en',{granularity:'sentence'});
export const dollarCurrencies=['USD','CAD','AUD','NZD','SGD','HKD'];
const knownCurrencies=new Set(Intl.supportedValuesOf('currency'));
// Generic charges retain their generic type. A dollar sign needs a reviewer-
// supplied currency for that notice and records that dependency in the claim.
function genericFee(quote,version,currencyContext){
 const type='(immigration levy|fee|charge|levy)',verb='(?:is(?: now)?|was|used to be|stood at|stands at|remains)';
 const after=new RegExp('^The '+type+' (?:for|on|under) (.+?) '+verb+' (.+?)\\.?$','i').exec(quote);
 const forScope=new RegExp('^For (.+?), (?:the )?'+type+' '+verb+' (.+?)\\.?$','i').exec(quote);
 const before=new RegExp('^(?:The |An? )?(.+?) '+type+' '+verb+' (.+?)\\.?$','i').exec(quote);
 const scope=after?.[2]||forScope?.[1]||before?.[1],kind=after?.[1]||forScope?.[2]||before?.[2];
 const raw=after?.[3]||forScope?.[3]||before?.[3];
 const safeScope=scope?.replace(/\b(\d{1,3})\(([a-z])\)/gi,'$1$2');
 if(!scope||!simpleField(safeScope)||!/^[a-z0-9][a-z0-9 -]{1,99}$/i.test(safeScope))return null;
 if(before&&/\b(application|renewal|replacement|total filing|execution|processing)$/i.test(scope))return null;
 const number='(?:0|[1-9]\\d*|[1-9]\\d{0,2}(?:,\\d{3})+)(?:\\.\\d{1,2})?',
  unit='(year|month|search|copy|day|visit|application|person|household|class)';
 const prefix=raw.match(new RegExp('^([A-Z]{3}\\s+|[£€$])('+number+')(?: per '+unit+')?$','i'));
 const suffix=raw.match(new RegExp('^('+number+') ([A-Z]{3})(?: per '+unit+')?$','i'));
 if(!prefix&&!suffix)return null;
 const symbol=prefix?.[1].trim(),declared=symbol==='$';
 if(declared&&!dollarCurrencies.includes(currencyContext))return null;
 const currency=declared?currencyContext:prefix?(symbol==='£'?'GBP':symbol==='€'?'EUR':symbol.toUpperCase()):suffix[2].toUpperCase();
 if(!knownCurrencies.has(currency))return null;
 const value=Number((prefix?prefix[2]:suffix[1]).replaceAll(',',''));
 const basis=prefix?prefix[3]:suffix[3];
 if(!Number.isFinite(value)||value>10000000)return null;
 const feeType=/levy/i.test(kind)?kind.toLowerCase():'fee';
 return {scope:norm(scope),field:feeType+' '+currency,kind:'amount',value,
  ...(basis?{feeBasis:basis.toLowerCase()}:{}),...(declared?{currencySource:'reviewer-declared'}:{}),quote,phrase:quote,version};
}
// Split only explicitly enumerated documents with an article on each later
// item. Unmarked conjunctions and alternatives remain in source review.
const vagueDocuments=/\b(?:usual|appropriate|relevant|applicable) (?:supporting )?(?:documents?|paperwork|evidence|information)\b|\bsupporting (?:documents|paperwork|evidence)\b/i;
const optionalAvailability=/^When registering for (?:an? |the )?[^,;.!?]{2,100}, you may (?:bring|provide|submit) [^,;.!?]{2,90} if available\.?$/i;
function registrationStatement(quote,version){
 const required=quote.match(/^(?:An? |The )?(.+?) is (?:mandatory|required) when registering for (?:an? |the )?(.+?)\.?$/i);
 const optional=quote.match(/^When registering for (?:an? |the )?(.+?), you may (?:bring|provide|submit) (.+?) if available\.?$/i);
 if(!required&&!optional)return null;
 const scope=norm(required?required[2]:optional[1]),field=norm(required?required[1]:optional[2]);
 if(!simpleField(scope)||!simpleField(field)||vagueDocuments.test(field)||
  !/\b(appointment|permit|pass|card|grant|booking|voucher|registration|application|licen[cs]e|request)\b/i.test(scope)||
  !/\b(proof|certificate|statement|passport|licen[cs]e|form|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card)\b/i.test(field))return null;
 return {scope,field,kind:required?'required':'optional',quote,phrase:'Applicants '+(required?'must provide ':'may provide ')+field,version};
}
function documentConjunction(raw){
 const parts=raw.split(/\s+and\s+/i);
 if(parts.length<2||parts.length>3||parts.slice(1).some(p=>!/^(?:a|an|the)\s+/i.test(p)))return null;
 const fields=parts.map(norm);
 if(new Set(fields).size!==fields.length||fields.some(p=>!simpleField(p)||!/^[a-z][a-z0-9 -]{1,70}$/i.test(p)))return null;
 return fields;
}
// Explicit request instructions and omission statements. Keep the service
// qualifier in the scope and leave conditional or ambiguous language for review.
function requestInstruction(quote,version){
 const include=quote.match(/^(?:Please )?(?:include|provide|submit) (.+?) with (?:your|the) (.+?) request\.?$/i);
 const omit=quote.match(/^(.+?) can be omitted from (?:your|the|an?) (.+?) request\.?$/i);
 if(!include&&!omit)return null;
 const field=norm(include?include[1]:omit[1]),service=norm(include?include[2]:omit[2]);
 const doc=/\b(proof|certificate|statement|passport|licen[cs]e|form|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card)\b/i;
 if(!simpleField(field)||!simpleField(service)||conditional.test(field+' '+service)||
   vagueDocuments.test(field)||!doc.test(field)||!/^[a-z][a-z -]{2,80}$/i.test(field)||
   !/^[a-z][a-z -]{2,70}$/i.test(service)||
   !/\b(permit|pass|card|grant|booking|voucher|appointment|registration|application|licen[cs]e|renewal|replacement)\b/i.test(service))return null;
 const scope=service+' request',kind=include?'required':'optional';
 return {scope,field,kind,quote,phrase:'Applicants '+(include?'must provide ':'may omit ')+field,version};
}
// Common prose forms with explicit service and document names.
function proseRequirements(quote,version){
 const patterns=[
  [/^(?:An? |The )?(.+?) application requires (.+?)\.?$/i,true],
  [/^(?:Residents|Applicants) applying for (.+?) must (?:provide|submit|include) (.+?)\.?$/i,true],
  [/^(?:An? |The )?(.+?) requires (.+?)\.?$/i,true],
  [/^(?:An? |The )?(.+?) applications? must (?:include|contain) (.+?)\.?$/i,true],
  [/^To request (.+?), (?:submit|provide|include) (.+?)\.?$/i,false],
  [/^For (.+?), (?:submit|provide|include) (.+?)\.?$/i,false]
 ];
 for(const [pattern] of patterns){
  const m=quote.match(pattern);if(!m)continue;
  const scope=norm(m[1]).replace(/ application$/,''),raw=m[2];
  if(scope.length<2||scope.length>100||!simpleField(scope)||conditional.test(raw))return null;
  if(!/\b(permit|pass|card|grant|booking|voucher|appointment|registration|application|licen[cs]e|request|renewal)\b/i.test(scope)&&
     !/^To request |^For |^(?:An? |The )?[a-z -]+ applications? must (?:include|contain) /i.test(quote))return null;
  const fields=documentConjunction(raw)||(raw.split(/\s+and\s+/i).length<=3?raw.split(/\s+and\s+/i).map(norm):[norm(raw)]);
  const documentWord=/\b(proof|certificate|statement|passport|licen[cs]e|form|letter|photo(?:graph)?|declaration|consent|payslip|plan|timetable|insurance|card|bill|agreement|evidence|record)\b/i;
  if(fields.some(f=>!simpleField(f)||!documentWord.test(f)||!/^[a-z][a-z -]{2,90}$/i.test(f)))return null;
  return fields.map(field=>({scope,field,kind:'required',quote,phrase:'Applicants must provide '+field,version}));
 }
 const accompany=quote.match(/^(An? |The )?(.+?) must accompany (?:an? |the )?(.+?) application\.?$/i);
 if(accompany&&simpleField(accompany[2])&&simpleField(accompany[3])&&
  /\b(bill|certificate|statement|passport|letter|form|evidence|proof)\b/i.test(accompany[2])){
  const field=norm(accompany[2]),scope=norm(accompany[3]);
  return [{scope,field,kind:'required',quote,phrase:'Applicants must provide '+field,version}];
 }
 return null;
}
// Explicit applicant instructions with the service named before the verb.
// Keep qualifications and ambiguous document combinations in source review.
function applicantInstruction(quote,version){
 const patterns=[
  /^(?:An? |The )?(.+?) applicant must (provide|submit) (.+?)\.?$/i,
  /^Applicants for (.+?) (?:must|are required to) (provide|submit) (.+?)\.?$/i,
  /^(?:An? |The )?(.+?) applicant (does not need to) (?:provide|submit) (.+?)\.?$/i
 ];
 for(const pattern of patterns){
  const m=quote.match(pattern);if(!m)continue;
  const scope=norm(m[1]),raw=m[3],kind=m[2].toLowerCase()==='does not need to'?'optional':'required';
  const service=/\b(permit|pass|card|badge|grant|booking|voucher|appointment|registration|application|licen[cs]e|renewal|request|passport|benefit|enrolment|enrollment)\b/i;
  const document=/\b(proof|certificate|statement|passport|licen[cs]e|form|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card|identification|id)\b/i;
  if(!service.test(scope)||!simpleField(scope)||conditional.test(scope)||!/^[a-z0-9][a-z0-9 -]{1,75}$/i.test(scope)||/\b(born|aged|under|over|previous|returning)\b/i.test(scope))return null;
  const fields=kind==='required'?(documentConjunction(raw)||[norm(raw)]):[norm(raw)];
  if(fields.some(f=>!simpleField(f)||conditional.test(f)||!document.test(f)||!/^[a-z][a-z -]{2,90}$/i.test(f)))return null;
  return fields.map(field=>({scope,field,kind,quote,version,
   phrase:'Applicants '+(kind==='required'?'must provide ':'do not need to provide ')+field}));
 }
 return null;
}
// Preserve the full field for review while aligning explicit evidence-age limits
// on the same document. Relative dates and exceptions remain unsupported.
function documentAge(raw){
 const m=raw.match(/^(.+?) (dated|issued) within (\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|sixty|ninety) (days?|months?)$/i);
 if(!m||!simpleField(m[1]))return {};
 const numbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
  eleven:11,twelve:12,fifteen:15,twenty:20,thirty:30,sixty:60,ninety:90};
 const value=Number(m[3])||numbers[m[3].toLowerCase()];
 if(value<1||value>99)return {};
 return {document:norm(m[1]),ageLimit:{value,unit:m[4].toLowerCase().replace(/s$/,''),
  ...(m[2].toLowerCase()==='issued'?{basis:'issued'}:{})}};
}
// A deliberately limited grammar for explicit, single-document alternatives.
// Conjunctions, exceptions and nested choices remain in the review queue.
function documentChoice(quote){
 const m=quote.match(/^([^:\n]{2,100}):\s*applicants must (?:provide|submit) (.+?)\.?$/i)||
  quote.match(/^For ([^,\n]{2,100}), applicants must (?:provide|submit) (.+?)\.?$/i)||
  quote.match(/^Applicants for ([^\n]{2,100}?) must (?:provide|submit) (.+?)\.?$/i)||
  quote.match(/^To apply for ([^,\n]{2,100}), you must (?:show|provide|submit) (.+?)\.?$/i);
 if(!m||!simpleField(m[1]))return null;
 const raw=m[2].replace(/^either\s+/i,'');
 if(!/\s+or\s+/i.test(raw))return null;
 const parts=raw.split(/\s+or\s+/i);
 if(parts.length<2||parts.length>4||parts.some(p=>!simpleField(p)||!/^[a-z][a-z0-9 -]{1,70}$/i.test(p)))return null;
 const options=[...new Set(parts.map(norm))].sort();
 if(options.length!==parts.length||options.some(p=>!p||/\b(either|both|neither|nor)\b/i.test(p)))return null;
 return {scope:norm(m[1]),field:'one of: '+options.join(' / '),kind:'required',options,quote,phrase:'Applicants must provide '+options.join(' or ')};
}
// Recognize small fee tables with explicit currencies and fee types.
// Header and row are retained together as evidence. Other tables stay in review.
function feeTableLines(lines){
 const rows=new Map(),structure=new Set();
 const cells=s=>s.includes('\t')?s.split('\t').map(x=>x.trim()):s.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(x=>x.trim());
 for(let i=0;i<lines.length;i++){
  const head=cells(lines[i]);
  // A published change schedule can contain both periods in the same row.
  // Select the explicitly labeled period for the notice being reviewed.
  const dated=head[2]?.match(/^fee from (\d{1,2} [a-z]+ \d{4})$/i);
  if(head.length>=3&&head.length<=4&&/^(fees category|service|application type)$/i.test(head[0])&&
    /^current fee$/i.test(head[1])&&dated&&(head.length===3||/^fee change$/i.test(head[3]))){
   let h=i-1;while(h>=0&&!lines[h].trim())h--;
   const heading=h>=0?lines[h].trim().match(/^#{1,4}\s+(.{2,100})$/):null;
   let j=i+1;const found=[];
   if(j<lines.length&&cells(lines[j]).length===head.length&&cells(lines[j]).every(x=>/^:?-{3,}:?$/.test(x)))j++;
   const start=j;
   for(;j<lines.length;j++){
    const row=cells(lines[j]);
    if(row.length!==head.length||!row[0]||row[0].length>100||
      row.slice(1,3).some(v=>!/^£(?:0|[1-9]\d{0,6}|[1-9]\d{0,2}(?:,\d{3}){1,2})(?:\.\d{1,2})?$/.test(v)))break;
    found.push([j,[{scope:(heading?norm(heading[1])+' · ':'')+norm(row[0]),field:'fee GBP',kind:'amount',
     periodValues:[Number(row[1].slice(1).replaceAll(',','')),Number(row[2].slice(1).replaceAll(',',''))],
     periodColumns:[head[1],head[2]],quote:lines[j].trim(),contextQuote:lines[i].trim(),...(heading?{scopeQuote:lines[h].trim()}:{} )}]]);
   }
   if(found.length){structure.add(i);if(heading)structure.add(h);if(start===i+2)structure.add(i+1);for(const [index,row] of found)rows.set(index,row);}
   continue;
  }
  // Public fee pages often label columns by application channel and put
  // the currency in each cell. Require explicit channel labels and GBP values.
  const channels=head.slice(1).map(h=>h.match(/^apply (online|by paper form|by post)$/i));
  if(head.length>=3&&head.length<=5&&/^(passport type|service|application type)$/i.test(head[0])&&
    channels.every(Boolean)&&new Set(channels.map(c=>c[1].toLowerCase()==='online'?'online':'postal')).size===channels.length){
   let j=i+1;const found=[];
   if(j<lines.length&&cells(lines[j]).length===head.length&&cells(lines[j]).every(x=>/^:?-{3,}:?$/.test(x)))j++;
   const start=j;
   for(;j<lines.length;j++){
    const row=cells(lines[j]);
    if(row.length!==head.length||!row[0]||row[0].length>100||row.slice(1).some(v=>!/^£(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(v)))break;
    found.push([j,channels.map((channel,k)=>{
     const name=channel[1].toLowerCase()==='online'?'online':'postal';
     return {scope:norm(row[0])+' '+name,field:'application fee GBP',kind:'amount',value:Number(row[k+1].slice(1)),quote:lines[j].trim(),contextQuote:lines[i].trim()};
    })]);
   }
   if(found.length){structure.add(i);if(start===i+2)structure.add(i+1);for(const [index,row] of found)rows.set(index,row);}
   continue;
  }
  if(head.length<2||head.length>5||!/^(service|scope|application|filing category)$/i.test(head[0]))continue;
  const types=head.slice(1).map(h=>h.match(/^(?:(online|paper|postal) )?(application fee|total filing fee|execution fee) \(([a-z]{3})\)$/i));
  if(types.some(t=>!t)||new Set(head.slice(1).map(h=>h.toLowerCase())).size!==types.length)continue;
  let j=i+1;const separator=j<lines.length&&cells(lines[j]).length===head.length&&cells(lines[j]).every(x=>/^:?-{3,}:?$/.test(x));
  if(separator)j++;
  const found=[];
  for(;j<lines.length;j++){
   const row=cells(lines[j]);
   if(row.length!==head.length||!row[0]||row[0].length>100||row.slice(1).some(v=>!/^(?:0|[1-9]\d{0,6})(?:\.\d{1,2})?$/.test(v)))break;
   found.push([j,types.map((type,k)=>({scope:norm(row[0])+(type[1]?' '+type[1].toLowerCase():''),field:type[2].toLowerCase()+' '+type[3].toUpperCase(),kind:'amount',value:Number(row[k+1]),quote:lines[j].trim(),contextQuote:lines[i].trim()}))]);
  }
  if(!found.length)continue;
  structure.add(i);if(separator)structure.add(i+1);
  for(const [index,row] of found)rows.set(index,row);
 }
 return {rows,structure};
}
export function sourceSegments(text,version='new'){
 const segments=[],lines=text.split(/\n/),table=feeTableLines(lines),lists=documentListLines(lines,{normalize:norm,validField:s=>simpleField(s)&&!conditional.test(s)}),blockedGroups=new Set();
 for(const [lineIndex,line] of lines.entries()){
  if(table.structure.has(lineIndex)||lists.structure.has(lineIndex))continue;
  if(table.rows.has(lineIndex)){for(const [column,row] of table.rows.get(lineIndex).entries()){
   const {periodValues,periodColumns,...claim}=row,side=version==='old'?0:1;
   segments.push({id:lineIndex+':'+column,quote:line.trim(),blocked:false,table:periodValues?
    {...claim,value:periodValues[side],sourceColumn:periodColumns[side]}:claim});
  }continue;}
  const trimmed=line.trim();if(!trimmed)continue;
  const parts=conditional.test(trimmed)?[trimmed]:[...sentenceSplitter.segment(trimmed)].map(x=>x.segment.trim()).filter(Boolean);
  for(const [part,quote] of parts.entries()){
   const listGroup=lists.groups.get(lineIndex);
   const blocked=lists.unsafeGroups.has(listGroup)||(conditional.test(quote)&&!(optionalAvailability.test(quote)&&registrationStatement(quote,'new'))&&!additionalFeeClaim(quote,version));
   if(blocked&&listGroup!==undefined)blockedGroups.add(listGroup);
   if(blocked&&segments.at(-1)?.listGroup!==undefined)blockedGroups.add(segments.at(-1).listGroup);
   if(blocked&&/^(?:this|that|these|those|it|however|the above|the requirement|photocopies|copies|originals|documents|unless|except|exceptions?|if|provided that|otherwise|only)\b/i.test(quote)&&segments.length){
    const previous=segments.at(-1),header=previous.table?.contextQuote;
    for(let i=segments.length-1;i>=0;i--){
     const item=segments[i];
     if(header?item.table?.contextQuote!==header:item.quote!==previous.quote)break;
     item.blocked=true;
    }
   }
   const list=lists.rows.get(lineIndex)?.claim;
   segments.push({id:lineIndex+':'+part,quote,blocked,...(listGroup!==undefined?{listGroup}:{}),...(list?{list}:{})});
  }
 }
 for(const segment of segments)if(blockedGroups.has(segment.listGroup))segment.blocked=true;
 return segments;
}
export function scopeHint(line){
 const m=line.match(/^([^:\n]{2,100}):\s*.+$/) ||
  line.match(/^To apply for ([^,\n]{2,100}),\s*.+$/i) ||
  line.match(/^For ([^,\n]{2,100}),\s*.+$/i) ||
  line.match(/^Applicants for ([^\n]{2,100}?) (?:must|may|do not need to|no longer need to|are required to|are not required to) .+$/i) ||
  line.match(/^The application fee for ([^.!?;\n]{2,100}) is /i);
 return m?norm(m[1]):null;
}
// Explicit application prices only. A free application has no stated currency.
function applicationPrice(quote,version){
 const money='(\\d+(?:\\.\\d{1,2})?) ([A-Z]{3})';
 const patterns=[
  new RegExp('^(?:An? |The )?(.+?) application (?:costs|will cost|will increase to) '+money+'\\.?$','i'),
  new RegExp('^Applications for (.+?) (?:cost|will cost) '+money+'\\.?$','i'),
  new RegExp('^We charge '+money+' for (?:an? |the )?(.+?) application\\.?$','i'),
  new RegExp('^(?:The )?application fee for (.+?) (?:is|will increase to|increases to|will be) '+money+'\\.?$','i'),
  new RegExp('^(?:The )?(.+?) application fee (?:is|will increase to|increases to|will be) '+money+'\\.?$','i')
 ];
 let scope,value,currency;
 for(const [i,p] of patterns.entries()){
  const m=quote.match(p);if(!m)continue;
  [scope,value,currency]=i===2?[m[3],m[1],m[2]]:[m[1],m[2],m[3]];break;
 }
 if(!scope){
  const free=quote.match(/^There is no application fee for (?:an? |the )?(.+?)\.?$/i);
  if(!free)return null;
  scope=free[1];value=0;
 }
 if(!simpleField(scope)||!/^[a-z][a-z0-9 -]{1,80}$/i.test(scope)||
  /\b(notice|below|above|states|says|will|may|that|this|unless|except|than)\b/i.test(scope)||
  currency&&!knownCurrencies.has(currency.toUpperCase()))return null;
 return {scope:norm(scope),field:'application fee'+(currency?' '+currency.toUpperCase():''),
  kind:'amount',value:Number(value),...(currency?{}:{currencyUnspecified:true}),quote,phrase:quote,version};
}
// Explicit prices in prose with a named service. Preserve the charge type and
// unit. An unqualified dollar sign needs a reviewer-declared currency.
function scopedPrice(quote,version,currencyContext){
 const free=quote.match(/^For (.+?), (?:there is no fee|we charge no fee)\.?$/i)||
  quote.match(/^There is no fee for (.+?)\.?$/i);
 if(free){
  const scope=norm(free[1]);
  if(simpleField(scope)&&/^[a-z][a-z0-9 -]{1,80}$/.test(scope)&&
   !/\b(?:notice|below|above|states|says|will|may|that|this|under|over|between|from|to)\b/i.test(scope))
   return {scope,field:'fee',kind:'amount',value:0,currencyUnspecified:true,quote,phrase:quote,version};
 }
 const money='(?:[A-Z]{3}\\s+|[£€$])(?:0|[1-9]\\d{0,6})(?:\\.\\d{1,2})?|(?:0|[1-9]\\d{0,6})(?:\\.\\d{1,2})?\\s+[A-Z]{3}';
 const verb='(?:is|was|will be|costs|will cost|increases to|will increase to|rises to|will rise to)';
 const patterns=[
  new RegExp('^For (.+?), (?:we (?:charge|will charge)|(?:the |a |an )?(fee|charge|deposit|application fee|renewal fee|replacement fee|price) '+verb+') ('+money+')((?: per (?:year|month|day|person|household|application|copy|visit))?)\\.?$','i'),
  new RegExp('^(?:The |An? )?(.+?) (?:costs|will cost) ('+money+')((?: per (?:year|month|day|person|household|application|copy|visit))?)\\.?$','i')
 ];
 for(const [index,pattern] of patterns.entries()){
  const m=quote.match(pattern);if(!m)continue;
  const rawScope=norm(m[1]),type=index===0?(m[2]||'fee').toLowerCase():
   /\bapplication$/.test(rawScope)?'application fee':'fee';
  const scope=index===1&&type==='application fee'?rawScope.replace(/ application$/,''):rawScope;
  const raw=index===0?m[3]:m[2],basis=index===0?m[4]:m[3];
  if(!simpleField(scope)||!/^[a-z][a-z0-9 -]{1,80}$/.test(scope)||
   /\b(notice|below|above|states|says|will|may|that|this|under|over|up to|between|from|to)\b/i.test(scope))continue;
  // A trailing noun after "the" must identify this service, not another one.
  if(index===0&&m[2]&&/^(print|registration|amendment)$/i.test(m[2]))continue;
  const p=raw.match(/^([£€$]|[A-Z]{3})\s*(\d+(?:\.\d{1,2})?)$/i);
  const s=raw.match(/^(\d+(?:\.\d{1,2})?)\s+([A-Z]{3})$/i);
  if(!p&&!s)continue;
  const symbol=p?p[1]:s[2],declared=symbol==='$';
  const currency=declared?currencyContext:symbol==='£'?'GBP':symbol==='€'?'EUR':symbol.toUpperCase();
  if(!knownCurrencies.has(currency)||declared&&!dollarCurrencies.includes(currency))continue;
  const value=Number(p?p[2]:s[1]),field=type==='price'||type==='charge'?'fee':type;
  return {scope,field:field+' '+currency,kind:'amount',value,
   ...(basis?{feeBasis:basis.trim().slice(4).toLowerCase()}:{}),
   ...(declared?{currencySource:'reviewer-declared'}:{}),quote,phrase:quote,version};
 }
 return null;
}
export function extractRules(text, version,{currencyContext=''}={}) {
  if(typeof text!=='string' || text.length>16000) throw Error('Text must be at most 16,000 characters.');
  const out=[],segments=sourceSegments(text,version);
  for(const [index,{quote,blocked,table,list,id}] of segments.entries()) {
    if(blocked)continue;
    if(table){out.push({...table,phrase:quote,version});continue;}
    if(list){out.push({...list,phrase:'Applicants '+(list.kind==='required'?'must provide ':'may provide ')+list.field,version});continue;}
    if(vagueDocuments.test(quote))continue;
    // An explicit age-qualified addition can refer to the immediately preceding
    // service statement. Retain that statement as scope evidence. Never carry
    // context across a blank line or a multi-service statement.
    const age=quote.match(/^Applicants (under|aged) (\d{1,2})(?: years(?: old| of age)?)? must also (?:provide|submit|include) (.+?)\.?$/i);
    if(age&&Number(age[2])>=1&&Number(age[2])<=99&&index>0){
      const previous=segments[index-1],lineOf=x=>Number(x.id.split(':')[0]);
      const preceding=out.filter(c=>c.quote===previous.quote&&c.version===version&&c.kind!=='amount');
      const scopes=[...new Set(preceding.map(c=>c.scope))],field=norm(age[3]);
      const lines=text.split('\n');let paragraphStart=lineOf({id});
      while(paragraphStart>0&&lines[paragraphStart-1].trim())paragraphStart--;
      const paragraphQuotes=new Set(segments.slice(0,index).filter(s=>lineOf(s)>=paragraphStart).map(s=>s.quote));
      const paragraphScopes=new Set(out.filter(c=>paragraphQuotes.has(c.quote)).map(c=>c.scope));
      const adjacent=lineOf({id})-lineOf(previous)<=1;
      const document=/\b(proof|certificates?|statements?|passports?|licen[cs]es?|forms?|letters?|photo(?:graph)?s?|declarations?|consent|payslips?|bills?|agreements?|evidence|cards?)\b/i;
      if(adjacent&&!previous.blocked&&scopes.length===1&&paragraphScopes.size===1&&preceding.length&&!preceding.some(c=>c.scopeQuote||c.scopeEvidence?.length)&&
       /\b(permit|pass|card|grant|booking|voucher|appointment|registration|application|licen[cs]e|renewal|request)\b/i.test(scopes[0])&&
       simpleField(field)&&!conditional.test(field)&&document.test(field)&&/^[a-z][a-z -]{2,90}$/i.test(field)){
       const qualifier=age[1].toLowerCase()==='under'?'under '+age[2]:'aged '+age[2];
       out.push({scope:scopes[0]+' '+qualifier,field,kind:'required',quote,scopeEvidence:[previous.quote],
        phrase:'Applicants must provide '+field,version});continue;
      }
    }
    const registration=registrationStatement(quote,version);
    if(registration){out.push(registration);continue;}
    const request=requestInstruction(quote,version);
    if(request){out.push(request);continue;}
    const applicant=applicantInstruction(quote,version);
    if(applicant){out.push(...applicant);continue;}
    // Scope must be explicit. Conditional clauses need human or model review.
    if(/\b(unless|except|only if|if|provided that|however)\b/i.test(quote))continue;
    const unitFee=quote.match(/^The (application|renewal|replacement) fee for (.+?) is (?:([A-Z]{3}) |£)(\d+(?:\.\d{1,2})?) per (year|month|search|copy|day|visit|application|person|household)\.?$/i);
    if(unitFee&&simpleField(unitFee[2])&&
      /\b(permit|pass|card|grant|booking|voucher|appointment|registration|application|licen[cs]e|renewal|request|search|certificate)\b/i.test(unitFee[2])&&
      !/\b(notice|below|above|states|says|will|may|that|this)\b/i.test(unitFee[2])){
      const type=unitFee[1].toLowerCase(),scope=norm(unitFee[2])+(type==='application'?'':' '+type);
      out.push({scope,field:type+' fee '+(unitFee[3]||'GBP').toUpperCase(),kind:'amount',value:Number(unitFee[4]),
       feeBasis:unitFee[5].toLowerCase(),quote,phrase:quote,version});continue;
    }
    const choice=documentChoice(quote);
    if(choice){out.push({...choice,version});continue;}
    const prose=proseRequirements(quote,version);
    if(prose){out.push(...prose);continue;}
    const actionCost=applicationCostPredicate(quote,version,currencyContext);
    if(actionCost){out.push(actionCost);continue;}
    const prefixedFee=scopedFeeSentence(quote,version,currencyContext);
    if(prefixedFee){out.push(prefixedFee);continue;}
    const price=applicationPrice(quote,version);
    if(price){out.push(price);continue;}
    const extra=additionalFeeClaim(quote,version,currencyContext); if(extra){out.push(extra);continue;}
     const scoped=scopedPrice(quote,version,currencyContext);
    if(scoped){out.push(scoped);continue;}
    const generic=genericFee(quote,version,currencyContext);
    if(generic){out.push(generic);continue;}
    // Explicit currency codes keep application-cost paraphrases comparable to
    // application-fee statements without guessing the currency of a symbol.
    const cost=quote.match(/^(?:(?:An? |The )?(.+?) application costs|Applications for (.+?) cost) (\d+(?:\.\d{1,2})?) ([A-Z]{3})\.?$/i);
    if(cost){
      const scope=norm(cost[1]||cost[2]),currency=cost[4].toUpperCase();
      if(simpleField(scope)&&/^[a-z][a-z0-9 -]{1,80}$/i.test(scope)&&knownCurrencies.has(currency)&&
        !/\b(notice|below|above|states|says|will|may|that|this)\b/i.test(scope)){
        out.push({scope,field:'application fee '+currency,kind:'amount',value:Number(cost[3]),quote,phrase:quote,version});continue;
      }
    }
    const leadingFee=quote.match(/^The application fee for (.+?) is (?:GBP (\d+(?:\.\d{1,2})?)|£(\d+(?:\.\d{1,2})?))\.?$/i);
    if(leadingFee&&simpleField(leadingFee[1])){
      out.push({scope:norm(leadingFee[1]),field:'application fee GBP',kind:'amount',value:Number(leadingFee[2]||leadingFee[3]),quote,phrase:quote,version});continue;
    }
    const namedFee=quote.match(/^The (.+?) (application|renewal|replacement) fee is (?:GBP (\d+(?:\.\d{1,2})?)|£(\d+(?:\.\d{1,2})?))\.?$/i);
    if(namedFee&&simpleField(namedFee[1])&&
      !/\b(notice|below|above|states|says|will|may|that|this)\b/i.test(namedFee[1])&&
      /\b(permit|pass|card|grant|booking|voucher|appointment|registration|application|licen[cs]e|request|renewal|operator|certificate)\b/i.test(namedFee[1])){
      const type=namedFee[2].toLowerCase(),scope=norm(namedFee[1])+(type==='application'?'':' '+type);
      out.push({scope,field:type+' fee GBP',kind:'amount',value:Number(namedFee[3]||namedFee[4]),quote,phrase:quote,version});continue;
    }
    const applicationCost=quote.match(/^(?:An? |The )?(.+?) application (?:costs GBP (\d+(?:\.\d{1,2})?)|is free(?: of charge)?)\.?$/i);
    if(applicationCost&&simpleField(applicationCost[1])){
      out.push({scope:norm(applicationCost[1]),field:'application fee GBP',kind:'amount',value:Number(applicationCost[2]||0),quote,phrase:quote,version});continue;
    }
    const serviceCost=quote.match(/^(?:An? |The )?(.+?) (?:costs GBP (\d+(?:\.\d{1,2})?)|is free of charge)\.?$/i);
    if(serviceCost&&simpleField(serviceCost[1])&&
      /\b(permit|pass|card|grant|booking|voucher|appointment|registration|licen[cs]e|request|renewal|certificate)\b/i.test(serviceCost[1])){
      const scope=norm(serviceCost[1]),type=/\brenewal$/.test(scope)?'renewal fee':/^replacement\b/.test(scope)?'replacement fee':'fee';
      out.push({scope,field:type+' GBP',kind:'amount',value:Number(serviceCost[2]||0),quote,phrase:quote,version});continue;
    }
    const renewalInstruction=quote.match(/^To renew (?:your|their|the|an?) ([a-z][a-z -]{1,70}), (?:please |you must |applicants must )(?:include|provide|submit) ([^.!?;]+?)\.?$/i);
    const renewalStatus=quote.match(/^(.+?) is (required|optional|not required) when renewing (?:your|their|the|an?) ([a-z][a-z -]{1,70})\.?$/i);
    if(renewalInstruction||renewalStatus){
      const scope=norm(renewalInstruction?renewalInstruction[1]:renewalStatus[3])+' renewal';
      const field=renewalInstruction?renewalInstruction[2]:renewalStatus[1];
      if(!simpleField(field)||/[.!?;]/.test(field))continue;
      const kind=renewalInstruction||renewalStatus[2].toLowerCase()==='required'?'required':'optional';
      out.push({scope,field:norm(field),kind,quote,phrase:'Applicants '+(kind==='required'?'must provide ':'may provide ')+norm(field),version});continue;
    }
    const poundFee=quote.match(/^(?:For ([^,\n]{2,100}), the application fee is|The application fee for ([^.!?;\n]{2,100}) is) £(\d+(?:\.\d{1,2})?)\.?$/i);
    if(poundFee){
      out.push({scope:norm(poundFee[1]||poundFee[2]),field:'application fee GBP',kind:'amount',value:Number(poundFee[3]),quote,phrase:quote,version});continue;
    }
    const renewalFee=quote.match(/^Renewing (?:an? |the )?([^.!?;\n]{2,80}?) costs £(\d+(?:\.\d{1,2})?) (online|by post)\.?$/i);
    if(renewalFee){
      const channel=renewalFee[3].toLowerCase()==='online'?'online':'postal';
      out.push({scope:norm(renewalFee[1])+' '+channel+' renewal',field:'application fee GBP',kind:'amount',value:Number(renewalFee[2]),quote,phrase:quote,version});continue;
    }
    const natural=quote.match(/^To apply for ([^,\n]{2,100}), you (need to|must|do not need to|are not required to|may) (show|provide|submit|include) ([^.!?;]+?)\.?$/i);
    if(natural){
      if(!simpleField(natural[1]))continue;
      const fields=documentConjunction(natural[4]);
      if(fields&&/^(need to|must)$/i.test(natural[2])){
        for(const field of fields)out.push({scope:norm(natural[1]),field,kind:'required',quote,phrase:'Applicants must provide '+field,version});
        continue;
      }
      if(!simpleField(natural[1])||!simpleField(natural[4]))continue;
      const field=norm(natural[4]).replace(/^your (identity|address)$/,(_,x)=>'proof of '+x);
      const kind=/^(need to|must)$/i.test(natural[2])?'required':'optional';
      out.push({scope:norm(natural[1]),field,kind,...documentAge(natural[4]),quote,phrase:'Applicants '+(kind==='required'?'must provide ':'may provide ')+field,version});continue;
    }
    const fee=quote.match(/^The application fee for ([^.!?;\n]{2,100}) is (\d+(?:\.\d{1,2})?) ([A-Z]{3})\.?$/i);
    if(fee){out.push({scope:norm(fee[1]),field:'application fee '+fee[3].toUpperCase(),kind:'amount',value:Number(fee[2]),quote,phrase:quote,version});continue;}
    let scope, phrase;
    let m=quote.match(/^([^:\n]{2,100}):\s*(.+)$/);
    if(m){scope=m[1];phrase=m[2];}
    else if((m=quote.match(/^For ([^,\n]{2,100}),\s*(.+)$/i))){scope=m[1];phrase=m[2];}
    else if((m=quote.match(/^Applicants for ([^\n]{2,100}?) (must|may|do not need to|no longer need to|are required to|are not required to) (.+)$/i))){
      scope=m[1];phrase='Applicants '+m[2]+' '+m[3];
    } else continue;
    // A compound service may refer to distinct applications. Keep it for review.
    if(!simpleField(scope))continue;
    const status=phrase.match(/^(.+?) (?:is|are) (required|mandatory|needed|optional|not required|not needed|no longer required|no longer needed)\.?$/i);
    if(status){
      const negative=/^no /i.test(status[1]),field=norm(status[1].replace(/^no /i,''));
      if(negative&&/^(optional|not required|not needed|no longer required|no longer needed)$/i.test(status[2]))continue;
      const document=/\b(proof|certificates?|statements?|passports?|licen[cs]es?|forms?|letters?|photo(?:graph)?s?|declarations?|consent|payslips?|bills?|agreements?|evidence|cards?)\b/i;
      if(simpleField(field)&&document.test(field)&&/^[a-z][a-z -]{2,90}$/i.test(field)){
        const kind=negative||/^(optional|not required|not needed|no longer required|no longer needed)$/i.test(status[2])?'optional':'required';
        out.push({scope:norm(scope),field,kind,quote,phrase:'Applicants '+(kind==='required'?'must provide ':'may provide ')+field,version});continue;
      }
    }
    let r=phrase.match(/^applicants (must provide|must submit|are required to provide|are required to submit|do not need to provide|do not need to submit|no longer need to provide|no longer need to submit|are not required to provide|are not required to submit|may provide|may submit) (.+?)\.?$/i);
    if(r&&/^(must|are required)/i.test(r[1])){
      const fields=documentConjunction(r[2]);
      if(fields){for(const field of fields)out.push({scope:norm(scope),field,kind:'required',quote,phrase,version});continue;}
    }
    if(r && !/[.!?;]/.test(r[2]) && simpleField(r[2])){
      const kind=/^(must|are required)/i.test(r[1])?'required':'optional';
      out.push({scope:norm(scope),field:norm(r[2]),kind,...documentAge(r[2]),quote,phrase,version});continue;
    }
    r=phrase.match(/^the application fee is (\d+(?:\.\d{1,2})?) ([A-Z]{3})(?: per (year|month|search|copy|day|visit|application|person|household))?\.?$/i);
    if(r)out.push({scope:norm(scope),field:'application fee '+r[2].toUpperCase(),kind:'amount',value:Number(r[1]),...(r[3]?{feeBasis:r[3].toLowerCase()}:{}),quote,phrase,version});
  }
  // A suffix can qualify the same document rather than name a new one.
  // Unrecognized date qualifications stay in the source-review queue.
  const qualifier=/\s(?:issued|dated|valid|obtained|within|older than|newer than|expires?|expiring)\b/i;
  const rejected=new Set(),checked=out.map(c=>{
   if(c.kind==='amount'||c.ageLimit)return c;
   if(c.options){if(c.options.some(o=>qualifier.test(o)))rejected.add(c.quote);return c;}
   const age=documentAge(c.field);
   if(age.ageLimit)return {...c,...age};
   if(qualifier.test(c.field))rejected.add(c.quote);
   return c;
  });
  return checked.filter(c=>!rejected.has(c.quote));
}
// Withhold overlapping conjunctions and alternatives for human review.
export function guardMixedRequirements(claims){
 const grouped=new Map();
 for(const c of claims){
  if(c.kind!=='required'||c.options)continue;
  const key=JSON.stringify([c.scope,c.version,c.quote]);
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(c);
 }
 const withheld=new Set();
 for(const choice of claims.filter(c=>c.options)){
  for(const group of grouped.values()){
   if(new Set(group.map(c=>c.field)).size<2||group[0].scope!==choice.scope||group[0].version===choice.version)continue;
   if(!group.some(c=>choice.options.includes(c.field)))continue;
   withheld.add(choice);for(const c of group)withheld.add(c);
  }
  // Separate mandatory sentences can express the same all-of burden.
  const matching=claims.filter(c=>c.scope===choice.scope&&c.version!==choice.version&&
   c.kind==='required'&&!c.options&&choice.options.includes(c.field));
  if(new Set(matching.map(c=>c.field)).size>=2){
   withheld.add(choice);for(const c of matching)withheld.add(c);
  }
 }
 return {claims:claims.filter(c=>!withheld.has(c)),withheld:[...withheld]};
}
export function validateClaims(claims,text,version) {
  if(!Array.isArray(claims)||claims.length>80) throw Error('Invalid model claim list.');
  return claims.map(c=>{
    if(!c||typeof c.quote!=='string'||c.quote.length<5||!text.includes(c.quote)||
      typeof c.scope!=='string'||!c.scope.trim()||typeof c.field!=='string'||!c.field.trim()||
      !['required','optional','amount'].includes(c.kind)||
      (c.kind==='amount'&&(!Number.isFinite(c.value)||c.value<0))) throw Error('Ungrounded or invalid model claim.');
    return {scope:norm(c.scope),field:norm(c.field),kind:c.kind, ...(c.kind==='amount'?{value:c.value}:{}),quote:c.quote,version};
  });
}
export function compare(oldClaims,newClaims) {
  // Align a single explicit choice on each side, or a choice and its sole
  // matching required document. Multiple groups are never guessed into pairs.
  const all=[...oldClaims,...newClaims],choiceScopes=new Set(all.filter(c=>c.options).map(c=>c.scope));
  const aligned=new Map();
  for(const scope of choiceScopes){
   const sides=['old','new'].map(version=>all.filter(c=>c.scope===scope&&c.version===version));
   const choices=sides.map(side=>[...new Map(side.filter(c=>c.options).map(c=>[c.field,c])).values()]);
   if(choices.some(x=>x.length>1))continue;
   const pair=choices.map(x=>x[0]);
   if(!pair[0]&&!pair[1])continue;
   const missing=pair[0]?1:0;
   if(!pair[missing]){
    const other=pair[1-missing];
    const matches=[...new Map(sides[missing].filter(c=>c.kind==='required'&&!c.options&&other.options.includes(c.field)).map(c=>[c.field,c])).values()];
    if(matches.length!==1)continue;
    pair[missing]=matches[0];
   }
   for(const item of pair){
    for(const c of all.filter(c=>c.version===item.version&&c.scope===scope&&c.field===item.field&&c.kind===item.kind))
     aligned.set(c,{...c,sourceField:c.field,field:'document choice',options:c.options||[c.field]});
   }
  }
  const key=c=>c.scope+'|'+(c.kind==='amount'?c.field.replace(/ [A-Z]{3}$/,''):c.document||c.field);
    const val=c=>c.kind==='amount'?'amount:'+(c.value===0?'zero':c.field.toLowerCase()+':'+c.value)+(c.feeBasis?':per '+c.feeBasis:''):c.options?'choice:'+c.options.join('|'):
   c.kind+(c.ageLimit?':'+(c.ageLimit.basis||'dated')+':'+c.ageLimit.value+' '+c.ageLimit.unit:'');
  const groups=new Map();
  for(const raw of all) {const c=aligned.get(raw)||raw,k=key(c);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(c);}
  const findings=[];
  for(const [k,all] of groups) {
    const old=all.filter(c=>c.version==='old'), next=all.filter(c=>c.version==='new');
    const ov=new Set(old.map(val)), nv=new Set(next.map(val));
    let type;
    if(nv.size>1)type='conflict';
    else if(ov.size>1)type='baseline-conflict';
    else if(old.length&&next.some(c=>c.statedPrevious!==undefined&&c.statedPrevious!==old[0].value))type='conflict';
    else if(old.length&&next.length&&val(old[0])!==val(next[0]))type='changed';
    else if(!old.length&&next.length)type='added';
    else if(old.length&&!next.length)type='not-found';
    else continue;
    let effect='Check the source scope before acting.';
    if(type==='changed' && (old[0].ageLimit||next[0].ageLimit)){
      effect='The extracted document age limit changes. Verify the date wording and any exceptions in both notices.';
    } else if(type==='changed' && old[0].options && next[0].options){
      effect='Listed document choices change from '+old[0].options.join(' or ')+' to '+next[0].options.join(' or ')+'. Check the source wording.';
    } else if(type==='changed' && old[0].kind==='amount' && next[0].kind==='amount'){
      const currency=old[0].field.split(' ').at(-1),nextCurrency=next[0].field.split(' ').at(-1);
        if(next[0].derivedFrom)effect='The proposed notice states a relative fee change. The calculated amount is '+next[0].value+' '+currency+' using the previous stated amount. Verify both sources.';
        else if(old[0].currencyUnspecified||next[0].currencyUnspecified)effect='The stated '+all[0].field.replace(/ [A-Z]{3}$/,'')+' changes from '+old[0].value+' to '+next[0].value+'. The no-fee notice does not specify a currency. Verify the source scope.';
        else if(old[0].feeBasis!==next[0].feeBasis)effect='The fee basis changes from '+(old[0].feeBasis?'per '+old[0].feeBasis:'unspecified')+' to '+(next[0].feeBasis?'per '+next[0].feeBasis:'unspecified')+'. Verify the amounts and basis in both notices.';
        else if(currency!==nextCurrency)effect='Fee currency changes from '+currency+' to '+nextCurrency+'. Verify the amounts manually.';
      else {
        const delta=next[0].value-old[0].value;
        effect='Fee '+(delta>0?'increases':'decreases')+' by '+Math.abs(Math.round(delta*100)/100)+' '+currency+', from '+old[0].value+' to '+next[0].value+' '+currency+'.';
      }
    } else if(type==='changed' && old[0].kind==='required' && next[0].kind==='optional')
      effect='The proposed notice no longer states this document is mandatory.';
    else if(type==='changed' && old[0].kind==='optional' && next[0].kind==='required')
      effect='The proposed notice adds a mandatory document requirement.';
    else if(type==='conflict')effect=old.length&&next.some(c=>c.statedPrevious!==undefined&&c.statedPrevious!==old[0].value)?
      'The proposed notice states a previous fee that differs from the previous notice. Check both sources.':
      'The proposed notice contains incompatible statements for the same extracted scope.';
    else if(type==='baseline-conflict')effect='The previous notice contains incompatible statements for the same extracted scope.';
    else if(type==='not-found')effect='No matching claim was extracted from the proposed notice. Check manually.';
    else if(type==='added')effect='A claim was extracted only from the proposed notice. Check the previous source.';
    const field=all[0].kind==='amount'&&['conflict','baseline-conflict'].includes(type)?'application fee':all[0].field;
    findings.push({id:encodeURIComponent(k),type,scope:all[0].scope,field,effect,old,next});
  }
  return findings.sort((a,b)=>['conflict','baseline-conflict','changed','added','not-found'].indexOf(a.type)-['conflict','baseline-conflict','changed','added','not-found'].indexOf(b.type));
}
export function reviewComparison(claims,coverage){
 const all=compare(claims.filter(c=>c.version==='old'),claims.filter(c=>c.version==='new'));
  const withheldForSource=[];
 const findings=all.filter(f=>{
    const fields=[...new Set([...f.old,...f.next].flatMap(c=>c.options||[c.field]))]
      .map(s=>s.toLowerCase()).filter(s=>s.length>=3);
    const related=coverage.filter(c=>{
        if(c.qualifiesPreviousQuote&&[...f.old,...f.next].some(claim=>claim.kind==='amount'&&claim.version===c.version&&claim.quote===c.qualifiesPreviousQuote))return true;
        if(c.scopeHint===f.scope)return true;
        const q=c.quote.toLowerCase();
        const anaphora=/^(?:the (?:previous|prior|above|same|original|existing|earlier) (?:requirement|rule|statement|condition)|(?:this|that|the) (?:requirement|rule|condition|exception))\b/i.test(q);
        const qualifier=/\b(unless|except|if|only|when|for postal|by post|mandatory|required|optional|must|needed|waived|remains)\b/i.test(q);
        return qualifier&&((!c.scopeHint&&anaphora)||fields.some(field=>q.includes(field))&&
          (!c.scopeHint||/\b(postal|online|in person|by post)\b/i.test(q)));
    });
    let blockers=related;
    if(f.type==='not-found'||f.type==='added'){
      const missingVersion=f.type==='not-found'?'new':'old';
      blockers=coverage.filter(c=>related.includes(c)||
        c.version===missingVersion&&!c.scopeHint);
    }
    if(blockers.length){
        withheldForSource.push({scope:f.scope,field:f.field,type:f.type,
          reason:'An unresolved source statement may qualify this finding.',coverageIds:blockers.map(c=>c.id).filter(Boolean)});
        return false;
    }
    return true;
 });
  return {findings,withheldForSource,suppressedFindings:all.length-findings.length};
}
