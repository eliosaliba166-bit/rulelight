// Compare only explicit, similarly scoped document statements. These are
// review prompts. They never enter the extracted claims or applicant calculator.
const normalize=s=>String(s??'').toLowerCase().trim().replace(/^(?:an?|the)\s+/,'').replace(/\s+/g,' ');
const documentWord=/\b(document|evidence|proof|passport|licen[cs]e|certificate|statement|letter|form|card|photo(?:graph)?|copy|copies|record|declaration|permit|transcript|report|attachment|resume|cv|number|contract|proposal|plan|bill|id)\b/i;
const unsafe=/\b(and|either|both|neither|not|no|only|if|unless|except|when|where|provided|otherwise|but|may|must|should|or|without)\b/i;
const simple=s=>s.length>=2&&s.length<=100&&/^[a-z0-9][a-z0-9 '’()-]*$/i.test(s)&&!unsafe.test(s);
// Match only a single explicit modal in an otherwise identical sentence.
// This reports wording, without inferring legal force or applicability.
export function modalWording(item){
 if(!item||typeof item.quote!=='string'||item.quote.length>600||
  !['old','new'].includes(item.version)||item.contextQuote||item.scopeQuote)return null;
 const quote=item.quote.trim();
 const matches=[...quote.matchAll(/\b(?:must not|shall not|should not|may not|must|shall|should|may)\b/g)];
 if(matches.length!==1)return null;
 const m=matches[0],before=quote.slice(0,m.index),after=quote.slice(m.index+m[0].length);
 if(!/[a-z]/i.test(before)||!/^\s+[a-z]/.test(after)||/[\n;!?]/.test(quote))return null;
 const normalizePart=s=>s.toLowerCase().replace(/\s+/g,' ');
 const subject=JSON.stringify([normalizePart(before),normalizePart(after)]);
 return {scope:'matched sentence wording',dimension:'Modal wording',subject,
  value:m[0],display:m[0],version:item.version,quote:item.quote,sourceId:item.id,
  scopeHint:item.scopeHint||''};
}
function modalWordingReviews(coverage){
 const groups=new Map();
 for(const item of coverage){
  const p=modalWording(item);if(!p)continue;
  const key=JSON.stringify([p.scopeHint,p.subject]);
  if(!groups.has(key))groups.set(key,{old:[],new:[]});
  groups.get(key)[p.version].push(p);
 }
 const out=[];
 for(const [key,sides] of groups){
  if(sides.old.length!==1||sides.new.length!==1)continue;
  const a=sides.old[0],b=sides.new[0];if(a.value===b.value)continue;
  const claim=p=>({scope:p.scope,field:'Modal wording',kind:'policy-wording',
   version:p.version,quote:p.quote});
  out.push({id:'modal-review:'+encodeURIComponent(key),type:'policy-review',scope:a.scope,
   field:'Modal wording',dimension:a.dimension,
   effect:'The wording changes from “'+a.display+'” to “'+b.display+'”. Check the surrounding context and scope.',
   policyTarget:{scope:b.scope,dimension:b.dimension,subject:b.subject,value:b.value,display:b.display},
   sourceIds:[a.sourceId,b.sourceId].filter(Boolean),old:[claim(a)],next:[claim(b)]});
 }
 return out;
}
// A time limit in a service-scoped requirement is wording for review. An
// unstated starting event never becomes a calculated calendar deadline.
export function scopedRequirementTiming(item){
 if(!item||typeof item.quote!=='string'||!['old','new'].includes(item.version)||item.contextQuote||item.scopeQuote)return null;
 const m=item.quote.match(/^([a-z][a-z0-9 -]{1,80}):\s*(?:applicants|you) must (?:provide|submit|supply) (.+?)(?: within ([1-9]\d{0,3}) (?:(calendar|business|working) )?days?)?\.?$/i);
 if(!m)return null;
 const scope=normalize(m[1]),doc=normalize(m[2]);
 if(!simple(scope)||!simple(doc)||!documentWord.test(doc)||/\b(?:within|before|after|from|days?|who|their|your)\b/i.test(doc)||
  /\b(?:this|that|proposed|example)\b/i.test(scope))return null;
 const timing=m[3]?'within '+m[3]+' '+(m[4]?m[4].toLowerCase()+' ':'')+(Number(m[3])===1?'day':'days'):'no time limit stated in this sentence';
 return {scope,dimension:'Requirement timing',subject:doc,value:timing,display:timing,
  version:item.version,quote:item.quote,sourceId:item.id};
}
function options(raw){
 const text=raw.trim().replace(/^(?:either|one of)\s+/i,'');
 // An unmarked conjunction can mean a bundle, so never flatten it into choices.
 const parts=text.replace(/,\s*or\s+/gi,', ').replace(/\s+or\s+/gi,', ').split(/,\s*/).map(normalize);
 if(parts.length<1||parts.length>5||new Set(parts).size!==parts.length||
  parts.some(p=>!simple(p)||!documentWord.test(p)))return null;
 // A comma-separated list must explicitly end in an alternative.
 if(parts.length>1&&!/\bor\b/i.test(text))return null;
 return parts.sort();
}
export function parsePolicyStatement(item){
 if(!item||!['old','new'].includes(item.version)||item.contextQuote||item.scopeQuote)return null;
 const exclusion=item.quote.match(/^(?:An? |The )?(.+?) applicant can use (.+?), but (.+?) no longer serves as (identity|address|citizenship|residence|income|ownership) evidence\.?$/i);
 if(exclusion){
  const scope=normalize(exclusion[1]),allowed=options(exclusion[2]),excluded=normalize(exclusion[3]);
  if(!simple(scope)||/\b(born|aged|under|over|previous|returning)\b/i.test(scope)||!allowed||
   !simple(excluded)||!documentWord.test(excluded)||allowed.includes(excluded))return null;
  return {scope,dimension:'Evidence options',subject:exclusion[4]+' evidence',
   value:JSON.stringify({allowed,excluded:[excluded]}),display:allowed.join(' or ')+'; explicitly excluded: '+excluded,
   version:item.version,quote:item.quote,sourceId:item.id};
 }
 const applicant=item.quote.match(/^(?:An? |The )?(.+?) applicant can use (.+?) as (identity|address|citizenship|residence|income|ownership) evidence\.?$/i);
 if(applicant){
  const scope=normalize(applicant[1]),values=options(applicant[2]);
  if(!simple(scope)||!values||/\b(born|aged|under|over|previous|returning)\b/i.test(scope))return null;
  return {scope,dimension:'Evidence options',subject:applicant[3]+' evidence',
   value:JSON.stringify({allowed:values,excluded:[]}),display:values.join(' or '),version:item.version,quote:item.quote,sourceId:item.id};
 }
 const m=item.quote.match(/^For (.+?),\s*(.+?)\.?$/i);
 if(!m)return null;
 const scope=normalize(m[1]),body=m[2];
 if(!simple(scope)||/\b(born|aged|under|over|previous|returning)\b/i.test(scope))return null;
 const result=(dimension,subject,value,display)=>({scope,dimension,subject:normalize(subject),value,display,
  version:item.version,quote:item.quote,sourceId:item.id});
 let r=body.match(/^(identity|address|citizenship|residence|income|ownership) (?:evidence|proof) can be (?:shown with|provided by|an?y of) (.+)$/i);
 if(!r)r=body.match(/^(identity|address|citizenship|residence|income|ownership) (?:evidence|proof) can be (.+)$/i);
 if(!r)r=body.match(/^(identity|address|citizenship|residence|income|ownership) can be shown with (.+)$/i);
 if(r){
  const values=options(r[2]);if(!values)return null;
  return result('Evidence options',r[1]+' evidence',JSON.stringify({allowed:values,excluded:[]}),values.join(' or '));
 }
 r=body.match(/^(.+?) is (not )?required$/i);
 if(r){
  const doc=normalize(r[1]);if(!simple(doc)||!documentWord.test(doc))return null;
  return {...result('Requirement condition',doc,r[2]?'not required for all applicants':'required for all applicants',
   r[2]?'not required for all applicants':'required for all applicants'),unconditional:true};
 }
 r=body.match(/^(.+?) may (not )?be used as (identity|address|citizenship|residence|income|ownership) evidence$/i);
 if(r){
  const doc=normalize(r[1]);if(!simple(doc)||!documentWord.test(doc))return null;
  return result('Evidence acceptance',doc+' as '+r[3]+' evidence',r[2]?'not accepted':'accepted',r[2]?'may not be used':'may be used');
 }
 r=body.match(/^(.+?) is (not )?required (if|unless|when) (.+)$/i)||
  body.match(/^applicants must (?:provide|submit) (.+?) (if|unless|when) (.+)$/i)||
  body.match(/^(.+?) must be (?:provided|submitted|supplied) (if|unless|when) (.+)$/i);
 if(r){
  const status=r.length===5?r[2]:null,operator=r.length===5?r[3]:r[2],condition=r.length===5?r[4]:r[3];
  const doc=normalize(r[1]);
  if(!simple(doc)||!documentWord.test(doc)||!condition||condition.length>140||
   /[;.!?]|\b(?:except|unless|if|otherwise)\b/i.test(condition))return null;
  const display=(status?'not required':'required')+' '+operator+' '+condition;
  return result('Requirement condition',doc,normalize(display),display);
 }
 // Active instructions retain the condition and its polarity. Do not infer
 // which applicants a condition covers beyond the wording supplied.
 r=body.match(/^(?:you|applicants) (must|need to|do not need to|no longer need to) (?:provide|submit|supply) (.+?) (if|unless|when) (.+)$/i);
 if(r){
  const doc=normalize(r[2]),condition=r[4].trim();
  if(!simple(doc)||!documentWord.test(doc)||!condition||condition.length>140||
   /[;.!?]|\b(?:except|unless|if|otherwise)\b/i.test(condition))return null;
  const negative=/^(?:do not|no longer)/i.test(r[1]);
  const display=(negative?'not required':'required')+' '+r[3].toLowerCase()+' '+condition;
  return result('Requirement condition',doc,normalize(display),display);
 }
 // Prefix conditions retain their operator and wording. No implication or
 // equivalence between different conditions is inferred.
 r=body.match(/^(if|unless|when) (.+?),\s*(?:applicants|you) (?:must|need to) (?:provide|submit|supply) (.+)$/i);
 if(r){
  const doc=normalize(r[3]),condition=r[2].trim();
  if(!simple(doc)||!documentWord.test(doc)||!condition||condition.length>140||
   /[;,.!?]|\b(?:except|unless|if|otherwise)\b/i.test(condition))return null;
  const display='required '+r[1].toLowerCase()+' '+condition;
  return result('Requirement condition',doc,normalize(display),display);
 }
 r=body.match(/^(.+?) must be (?:submitted|provided|supplied) (?:as|in) (.+)$/i)||
  body.match(/^(.+?) must be (an? (?:original|photocopy|certified copy|certified original))$/i);
 if(r){
  const doc=normalize(r[1]),format=normalize(r[2]);
  if(!simple(doc)||!documentWord.test(doc)||!/^(?:original|photocopy|certified copy|certified original|digital copy|paper copy)$/i.test(format))return null;
  return result('Document format',doc,format,format);
 }
 return null;
}
const numberWords={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,
 eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20,
 thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
function quantity(raw){const v=numberWords[raw.toLowerCase()]??Number(raw);return Number.isFinite(v)&&v>=0&&v<=100000?v:null;}
// Plain standalone lists retain their wording and modality. A changed list
// is a prompt for review, and an omitted item is never treated as forbidden.
function standaloneEvidence(item,q){
 const patterns=[
  [/^only (.+?) is acceptable$/i,'acceptance'],
  [/^(.+?) (?:is|are) acceptable$/i,'acceptance'],
  [/^we accept (.+)$/i,'acceptance'],
  [/^(?:bring|provide|submit|include) (.+)$/i,'instruction']
 ];
 for(const [pattern,mode] of patterns){
  const m=q.match(pattern);if(!m)continue;
  const raw=m[1],parts=raw.replace(/,\s*or\s+/gi,', ').replace(/\s+or\s+/gi,', ').split(/,\s*/).map(normalize);
  if(/\d|\b(?:within|before|after|since|until|dated|issued|expires|expired|one|two|three|four|five|six)\b/i.test(raw))return null;
  const noun=/\b(document|evidence|proof|passport|licen[cs]e|certificate|statement|letter|form|card|photo(?:graph)?|copy|copies|record|declaration|permit|bill|id|lease|stub|original|photocopy|order)\b/i;
  if(parts.length>5||parts.length<1||parts.length>1&&!/\bor\b/i.test(raw)||
   new Set(parts).size!==parts.length||parts.some(p=>!simple(p)||!noun.test(p)))return null;
  parts.sort();
  const exclusive=/^only /i.test(q);
  return {scope:'whole supplied notice',dimension:'Evidence options',subject:mode+' document options',
   value:JSON.stringify({allowed:parts,excluded:[],exclusive}),display:(exclusive?'only ':'')+parts.join(' or '),
   version:item.version,quote:item.quote,sourceId:item.id};
 }
 return null;
}
// A standalone clause can be compared only when each supplied notice has
// exactly one distinct source statement. Multi-clause notices need a scope.
export function standaloneConstraint(item){
 if(!item||!['old','new'].includes(item.version)||item.contextQuote||item.scopeQuote||
  typeof item.quote!=='string'||/[;\n]/.test(item.quote))return null;
 const q=item.quote.trim().replace(/\.$/,'');
 const evidence=standaloneEvidence(item,q);if(evidence)return evidence;
 const n='(\\d+(?:\\.\\d+)?|'+Object.keys(numberWords).join('|')+')';
 const unit='(pages?|points?|characters?|digits?|years?|calendar days?|business days?|days?|hours?|inches?|units?|examples?)';
 const match=(pattern)=>q.match(new RegExp('^'+pattern+'$','i'));
 const clean=s=>normalize(s).replace(/^single /,'');
 let r=match('(.+?) (?:may contain|must contain) (at most|up to|no more than|fewer than|less than) '+n+' '+unit);
 let subject,amount,u,direction,dimension;
 if(r){let operator;[,subject,operator,amount,u]=r;direction=/^(?:fewer|less) than$/i.test(operator)?'maximum-exclusive':'maximum';}
 else if((r=match('(.+?) (?:must not exceed|may occupy at most) '+n+' '+unit))){[,subject,amount,u]=r;direction='maximum';}
 else if((r=match('keep (.+?) to '+n+' '+unit+' or less'))){[,subject,amount,u]=r;direction='maximum';}
 else if((r=match('(.+?) must not exceed '+n+' '+unit))){[,subject,amount,u]=r;direction='maximum';}
 else if((r=match('use at least '+n+'[- ]'+unit+' (.+)'))){[,amount,u,subject]=r;direction='minimum';}
 else if((r=match('use (.+?) of '+n+' '+unit+'s? or larger'))){[,subject,amount,u]=r;direction='minimum';}
 else if((r=match('keep (.+?) firm for at least '+n+' '+unit))){[,subject,amount,u]=r;direction='minimum';dimension='Firm period';}
 else if((r=match('(.+?) must be at least '+n+' '+unit))){[,subject,amount,u]=r;direction='minimum';}
 else if((r=match('(.+?) must arrive within '+n+' (calendar days?|business days?|days?) of ([a-z][a-z -]{1,60}), inclusive'))){
  subject=r[1]+' arrival from '+r[4];amount=r[2];u=r[3];direction='maximum';dimension='Numeric limit';
 }
 if(r){
  subject=clean(subject);const value=quantity(amount),measure=u.toLowerCase().replace(/s$/,'');
  if(!simple(subject)||value===null)return null;
  dimension=dimension||'Numeric limit';
  const wording={minimum:'at least',maximum:'at most','minimum-exclusive':'more than','maximum-exclusive':'less than'}[direction];
  const display=wording+' '+value+' '+measure+(value===1?'':'s');
  return {scope:'whole supplied notice',dimension,subject:subject+' · '+measure,
   value:direction+':'+value,display,version:item.version,quote:item.quote,sourceId:item.id};
 }
 r=match('(?:attach|submit) (.+?) (?:as|on) (?:either )?(.+?)');
 if(r){
  const subject=clean(r[1]),raw=r[2].replace(/\s+only$/i,'').replace(/^(?:one |a single |a )/i,'').replace(/\s+file$/i,'');
  const values=raw.split(/\s+or\s+/i).map(s=>normalize(s).replace(/\s+file$/i,''));
  if(!simple(subject)||values.length>5||new Set(values).size!==values.length||
   values.some(v=>!(/^(?:[a-z0-9][a-z0-9 -]{0,35})$/i.test(v))||unsafe.test(v))||
   !(/\bonly$/i.test(q)||/\beither\b|\bor\b/i.test(q)||values.every(v=>/^(?:pdf|docx|doc|rtf|txt)$/i.test(v))))return null;
  values.sort();
  return {scope:'whole supplied notice',dimension:'Submission format',subject,
   value:JSON.stringify(values),display:values.join(' or '),version:item.version,quote:item.quote,sourceId:item.id};
 }
 return null;
}
// Construct a concrete witness only for the explicit dimension being compared.
// A witness never establishes that the complete submission is eligible.
function impactPreview(a,b){
 if(a.dimension==='Evidence options'||a.dimension==='Submission format'){
  let x,y;try{x=JSON.parse(a.value);y=JSON.parse(b.value);}catch{return null;}
  const old=Array.isArray(x)?x:x.allowed,next=Array.isArray(y)?y:y.allowed;
  if(!Array.isArray(old)||!Array.isArray(next))return null;
  const oldExcluded=Array.isArray(x.excluded)?x.excluded:[],newExcluded=Array.isArray(y.excluded)?y.excluded:[];
  const previousOnly=old.filter(v=>!next.includes(v)),proposedOnly=next.filter(v=>!old.includes(v));
  const excluded=newExcluded;
  const exclusiveChanged=!!x.exclusive!==!!y.exclusive;
  if(!previousOnly.length&&!proposedOnly.length&&!excluded.length&&!oldExcluded.length&&!exclusiveChanged)return null;
  const state=(v,listed,denied)=>listed.includes(v)?'Listed':denied.includes(v)?'Explicitly excluded':'Not mentioned';
  const rows=[...new Set([...old,...next,...oldExcluded,...newExcluded])].sort().map(option=>({
   option,previous:state(option,old,oldExcluded),proposed:state(option,next,newExcluded)}));
  return {kind:'listed-options',previousOnly,proposedOnly,excluded,
   rows,
   summary:[previousOnly.length?'Listed only previously · '+previousOnly.join(', '):'',
    proposedOnly.length?'Listed only in proposal · '+proposedOnly.join(', '):'',
    excluded.length?'Explicitly excluded in proposal · '+excluded.join(', '):'',
    exclusiveChanged?'The '+(y.exclusive?'proposed':'previous')+' wording explicitly limits the listed options':''].filter(Boolean).join(' | ')};
 }
 if(a.dimension==='Numeric limit'||a.dimension==='Firm period'){
  const x=a.value.match(/^(minimum|maximum)(-exclusive)?:(\d+(?:\.\d+)?)$/),y=b.value.match(/^(minimum|maximum)(-exclusive)?:(\d+(?:\.\d+)?)$/);
  if(!x||!y)return null;
  const accepts=(bound,v)=>bound[1]==='minimum'?(bound[2]?v>+bound[3]:v>=+bound[3]):(bound[2]?v<+bound[3]:v<=+bound[3]);
  const p=+x[3],q=+y[3],candidates=[p,q,0,p-1,p+1,q-1,q+1,(p+q)/2].filter(v=>v>=0&&Number.isFinite(v));
  const witness=candidates.find(v=>accepts(x,v)!==accepts(y,v));if(witness===undefined)return null;
  const side=accepts(x,witness)?'previous':'proposed';
  const unit=a.subject.split(' · ').at(-1);
  return {kind:'numeric-witness',value:witness,side,
   summary:witness+' '+unit+(witness===1?'':'s')+' meets the '+side+' bound only. Other conditions still need review.'};
 }
 if(a.dimension==='Evidence acceptance')return {kind:'acceptance',
  summary:'This document is '+a.value+' in the previous wording and '+b.value+' in the proposed wording. Check other routes.'};
 return null;
}
export function policyReviews(coverage,claims=[]){
 const groups=new Map();
 const seen=new Set(),items=[...coverage,...claims.filter(c=>c.method!=='human annotation'&&!c.scopeEvidence)];
 const byVersion={old:new Set(),new:new Set()};
 for(const item of items)if(byVersion[item.version])byVersion[item.version].add(item.quote);
 const contexts={old:[...byVersion.old].filter(q=>/^Context: /i.test(q)),
  new:[...byVersion.new].filter(q=>/^Context: /i.test(q))};
 const sharedContext=contexts.old.length===1&&contexts.new.length===1&&contexts.old[0]===contexts.new[0]?contexts.old[0]:null;
 const single=['old','new'].every(v=>[...byVersion[v]].filter(q=>q!==sharedContext).length===1);
 for(const item of items){
  const sourceKey=JSON.stringify([item.version,item.quote]);if(seen.has(sourceKey))continue;seen.add(sourceKey);
  const parsed=parsePolicyStatement(item)||scopedRequirementTiming(item)||(single&&item.quote!==sharedContext?standaloneConstraint(item):null);if(!parsed)continue;
  const key=JSON.stringify([parsed.scope,parsed.dimension,parsed.subject]);
  if(!groups.has(key))groups.set(key,{old:[],new:[]});
  groups.get(key)[parsed.version].push(parsed);
 }
 const out=[];
 for(const [key,sides] of groups){
  // Multiple statements can express exceptions or conflicts. Leave them in
  // the source queue rather than selecting one silently.
  if(sides.old.length!==1||sides.new.length!==1)continue;
  const a=sides.old[0],b=sides.new[0];if(a.value===b.value||a.unconditional&&b.unconditional)continue;
  const contextSources=sharedContext&&a.scope==='whole supplied notice'?coverage.filter(c=>c.quote===sharedContext):[];
  const claim=p=>({scope:p.scope,field:p.subject,kind:'policy-wording',version:p.version,quote:p.quote,
   ...(contextSources.length?{scopeEvidence:[sharedContext]}:{})});
  const impact=impactPreview(a,b);
  out.push({id:'policy:'+encodeURIComponent(key),type:'policy-review',scope:a.scope,field:a.subject,
   effect:a.dimension+' wording differs from “'+a.display+'” to “'+b.display+'”. Check the complete notices and exceptions.',
   dimension:a.dimension,policyTarget:{scope:b.scope,dimension:b.dimension,subject:b.subject,value:b.value,
    display:b.display,...(contextSources.length?{context:sharedContext}:{})},
   ...(impact?{impact}:{}),sourceIds:[a.sourceId,b.sourceId,...contextSources.map(c=>c.id)].filter(Boolean),old:[claim(a)],next:[claim(b)]});
 }
 const used=new Set(out.flatMap(f=>f.sourceIds));
 return [...out,...modalWordingReviews(coverage.filter(c=>!used.has(c.id)))];
}

// Similar references in opposing instructions can be related without being
// equivalent. Replace the two unpaired cards with an explicitly uncertain
// review prompt when there is one plausible counterpart on each side.
export function instructionReferenceReviews(findings){
 const parse=quote=>{
  const m=quote?.match(/^For (.+?),\s*(?:please )?(?:include|provide|submit) (.+?)\.?$/i)||
   quote?.match(/^For (.+?),\s*no (.+?) is (?:needed|required|necessary)\.?$/i);
  if(!m)return null;
  const negative=/^For .+?,\s*no /i.test(quote),scope=normalize(m[1]),field=normalize(m[2]);
  if(!simple(scope)||!simple(field)||!documentWord.test(field))return null;
  const words=new Set((field.match(/[a-z0-9]+/g)||[]).filter(w=>!['of','the','with','a','an','to'].includes(w)));
  return {scope,field,negative,words};
 };
 const old=findings.filter(f=>f.type==='not-found'&&f.old.length===1).map(f=>({f,p:parse(f.old[0].quote)})).filter(x=>x.p);
 const next=findings.filter(f=>f.type==='added'&&f.next.length===1).map(f=>({f,p:parse(f.next[0].quote)})).filter(x=>x.p);
 const pairs=[];
 for(const a of old)for(const b of next){
  if(a.p.scope!==b.p.scope||a.p.negative===b.p.negative||a.p.field===b.p.field)continue;
  const [small,large]=a.p.words.size<=b.p.words.size?[a.p.words,b.p.words]:[b.p.words,a.p.words];
  if(small.size>=2&&[...small].every(w=>large.has(w)))pairs.push([a,b]);
 }
 const suppressed=new Set(),prompts=[];
 for(const [a,b] of pairs){
  if(pairs.filter(([x,y])=>x===a||y===b).length!==1)continue;
  suppressed.add(a.f.id);suppressed.add(b.f.id);
  const scope=a.p.scope,oldClaim=a.f.old[0],newClaim=b.f.next[0];
  prompts.push({id:'instruction-review:'+encodeURIComponent(JSON.stringify([scope,oldClaim.quote,newClaim.quote])),
   type:'policy-review',scope,field:'Possible document reference',dimension:'Possible document reference',
   effect:'Similar instructions use different necessity wording. Check whether both refer to the same document.',
   sourceIds:[],old:[oldClaim],next:[newClaim]});
 }
 return {suppressed,prompts};
}
