// Bounded symbolic comparison of explicitly scoped document instructions.
// The result describes the supplied clauses, never eligibility or legal effect.
const clean=s=>s.toLowerCase().trim().replace(/^(?:a|an|the)\s+/,'').replace(/\s+/g,' ');
const noun=/\b(?:passport|licen[cs]e|certificate|statement|letter|form|card|photo(?:graph)?|copy|copies|record|declaration|permit|transcript|report|attachment|id|bill|lease|receipt|consent|document|evidence|proof|payslip|stub|agreement|order|voucher)\b/i;
const forbidden=/\b(?:if|unless|when|except|only|either|both|not|no|must|may|should|provided|otherwise|without|instead|including|at least|at most|within|before|after|valid for|dated|issued|originals|copies of|one of)\b/i;
// Exact document types only. Free-form descriptions can encode quantities,
// channels, populations or synonyms that are not independent document facts.
const documentTypes=new Set(['passport','driving licence','birth certificate','death certificate',
 'marriage certificate','bank statement','utility bill','tax record','baptism record',
 'residence permit','consent form','medical report','school letter','insurance card','signed declaration']);
const leaf=s=>{
 const name=clean(s).replace(/^driving license$/,'driving licence');
 if(!documentTypes.has(name)||!noun.test(name)||forbidden.test(name))return null;
 return {type:'document',name,text:s};
};
function expression(raw){
 // Commas inherit a single explicit list operator. Lists with mixed
 // operators or parentheses require explicit grouping instead.
 if(raw.includes(',')){
  const ops=[...new Set((raw.match(/\b(?:and|or)\b/gi)||[]).map(s=>s.toLowerCase()))];
  if(ops.length!==1||/[()]/.test(raw))return null;
  const op=ops[0];
  raw=raw.replace(/,\s*(?:and|or)\s+/gi,' '+op+' ').replace(/,\s*/g,' '+op+' ');
 }
 // At a single nesting level mixed AND/OR has no assumed precedence.
 const tokens=raw.split(/(\(|\)|\s+and\s+|\s+or\s+)/i).map(s=>s.trim()).filter(Boolean);
 let at=0;
 function group(depth){
  if(depth>4)return null;
  const children=[];let operator=null,expect=true;
  while(at<tokens.length){
   const token=tokens[at];
   if(token===')')break;
   if(!expect){
    const op=token.toLowerCase();
    if(!['and','or'].includes(op)||operator&&operator!==op)return null;
    operator=op;at++;expect=true;continue;
   }
   let node;
   if(token==='('){at++;node=group(depth+1);if(!node||tokens[at]!==')')return null;at++;}
   else {if(['and','or'].includes(token.toLowerCase()))return null;at++;node=leaf(token);}
   if(!node)return null;
   children.push(node);expect=false;
  }
  if(expect||!children.length||children.length>6)return null;
  return children.length===1?children[0]:{type:operator,children};
 }
 const result=group(0);
 return result&&at===tokens.length?result:null;
}
function span(text,quote,start=0){
 const i=text.indexOf(quote,start);
 return i<0?null:{quote,start:i,end:i+quote.length};
}
function segments(text){
 const out=[];
 for(const match of text.matchAll(/[^.!?\n]+[.!?]?/g)){
  const raw=match[0],quote=raw.trim();
  if(quote)out.push({quote,start:match.index+raw.indexOf(quote),end:match.index+raw.indexOf(quote)+quote.length});
 }
 return out;
}
export function parseNotice(text,{allowStandalone=false}={}){
 if(typeof text!=='string'||!text.trim()||text.length>16000)return {rules:[],issues:[{reason:'Invalid or oversized notice.'}]};
 const rules=[],issues=[];
 let cursor=0;
 for(const source of segments(text)){
  if(text.slice(cursor,source.start).trim())issues.push({reason:'Unrecognized source punctuation.'});
  cursor=source.end;
  const q=source.quote.replace(/\.$/,'');
  let m=q.match(/^For (.+?),\s*(?:applicants|you) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/di) ||
   q.match(/^To apply for (.+?),\s*(?:applicants|you) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/di) ||
   q.match(/^Applicants for (.+?) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/di);
  if(!m){
   const prefix=q.match(/^For (.+?),\s*(?:provide|submit|include|bring) (.+)$/di);
   const suffix=q.match(/^(?:provide|submit|include|bring) (.+?) for (.+)$/di);
   const imperative=prefix||suffix;
   if(imperative){
    const si=prefix?1:2,ei=prefix?2:1,scope=imperative[si];
    if(/\b(?:verification|renewals?|applications?|enrollment|registration|permits?|passes?|cards?|disputes?|requests?|services?)\b/i.test(scope)){
     m=[imperative[0],scope,'must',imperative[ei]];
     m.indices=[null,imperative.indices[si],null,imperative.indices[ei]];
    }
   }
  }
  // A reviewer can explicitly confirm the scope of two selected passages.
  // Only a single imperative is accepted by compareSelectedClauses below.
  let standalone=false;
  if(!m&&allowStandalone){
   const imperative=q.match(/^(?:please )?(?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/di);
   if(imperative){
    standalone=true;m=[imperative[0],'selected passages','must',imperative[1]];
    m.indices=[null,null,null,imperative.indices[1]];
   }
  }
  if(!m){issues.push({source,reason:'Unsupported statement or missing explicit service scope.'});continue;}
  const scope=clean(m[1]);
  if(!/^[a-z][a-z -]{2,85}$/i.test(scope)||/\b(?:if|unless|except|only|when|under|over|and|or)\b/i.test(scope)){
   issues.push({source,reason:'Ambiguous service scope.'});continue;
  }
  const conditional=m[3].match(/^(.+?)\s+(except when|except if|if|unless|when)\s+(.+)$/di);
  const raw=conditional?conditional[1]:m[3],condition=conditional?conditional[3].toLowerCase().trim().replace(/\s+/g,' '):null;
  if(condition&&(!/^[a-z][a-z '’\-]{2,100}$/i.test(condition)||
   /\b(?:if|unless|when|except|and|or|only|otherwise|not)\b/i.test(condition))){
   issues.push({source,reason:'Complex or negative condition needs review.'});continue;
  }
  const expr=expression(raw);
  if(!expr){issues.push({source,reason:'Ambiguous or unsupported document expression.'});continue;}
  if(conditional&&expr.type!=='document'){
   issues.push({source,reason:'The scope of a condition on a compound list needs review.'});continue;
  }
  if(/not$/i.test(m[2])&&expr.type!=='document'){
   issues.push({source,reason:'Compound prohibitions need review.'});continue;
  }
  const rawAt=source.start+m.indices[3][0];
  const expressionSource=span(text,raw,rawAt);
  const conditionSource=conditional?{quote:conditional[3],start:rawAt+conditional.indices[3][0],
   end:rawAt+conditional.indices[3][1]}:null;
  let leafCursor=rawAt;
  function locate(node){
   if(node.type==='document'){
    node.source=span(text,node.text,leafCursor);leafCursor=node.source.end;delete node.text;
   }else for(const child of node.children)locate(child);
  }
  locate(expr);
  rules.push({scope,mode:/not$/i.test(m[2])?'prohibit':'require',expression:expr,
   condition:condition?{name:condition,negated:/^(?:unless|except)/i.test(conditional[2])}:null,
   source,scopeSource:standalone?null:{quote:m[1],start:source.start+m.indices[1][0],end:source.start+m.indices[1][1]},expressionSource,conditionSource});
 }
 if(text.slice(cursor).trim())issues.push({reason:'Unrecognized trailing source text.'});
 if(!rules.length&&!issues.length)issues.push({reason:'No supported statements.'});
 return {rules,issues};
}
function atoms(node,out){
 if(node.type==='document')out.add(node.name);
 else for(const c of node.children)atoms(c,out);
}
function evalExpr(node,docs){
 if(node.type==='document')return docs.has(node.name);
 return node.type==='and'?node.children.every(c=>evalExpr(c,docs)):node.children.some(c=>evalExpr(c,docs));
}
function accepts(rules,docs,conditions){
 return rules.every(r=>{
  if(r.condition&&(conditions.has(r.condition.name)===r.condition.negated))return true;
  const value=evalExpr(r.expression,docs);
  return r.mode==='require'?value:!value;
 });
}
// Conditions are independent symbolic facts. Different sets of condition names
// cannot be interpreted reliably without domain knowledge.
function compareParsed(a,b){
 const inconclusive=reason=>({status:'inconclusive',reason,previous:a,proposed:b});
 if(a.issues.length||b.issues.length)return inconclusive('One or more source statements are unsupported.');
 const scopesA=new Set(a.rules.map(r=>r.scope)),scopesB=new Set(b.rules.map(r=>r.scope));
 if(scopesA.size!==1||scopesB.size!==1||[...scopesA][0]!==[...scopesB][0])return inconclusive('A single matching service scope is required.');
 const docs=new Set(),ca=new Set(),cb=new Set();
 function repeated(node,seen){
  if(node.type==='document'){if(seen.has(node.name))return true;seen.add(node.name);return false;}
  return node.children.some(c=>repeated(c,seen));
 }
 for(const [rules,conditions] of [[a.rules,ca],[b.rules,cb]]){
  const seen=new Set();
  for(const r of rules){
   if(repeated(r.expression,seen))return inconclusive('Repeated document labels may require multiple copies.');
   atoms(r.expression,docs);if(r.condition)conditions.add(r.condition.name);
  }
 }
 const names=[...docs].sort(),conditions=[...new Set([...ca,...cb])].sort();
 if(conditions.length>1)return inconclusive('Multiple condition names may be related; their relationship is unknown.');
 // A qualified document and its unqualified name can describe the same
 // physical item. Avoid treating their presence as independent facts.
 for(const a of names)for(const b of names)if(a!==b&&(' '+b+' ').includes(' '+a+' '))
  return inconclusive('Document names may overlap or qualify one another.');
 if(names.length+conditions.length>10)return inconclusive('Symbolic input exceeds the 10-fact limit.');
 let previousCount=0,proposedCount=0,both=0;
 const witnesses={};
 for(let mask=0;mask<2**(names.length+conditions.length);mask++){
  const d=names.filter((_,i)=>mask&(1<<i)),c=conditions.filter((_,i)=>mask&(1<<(names.length+i)));
  const x=accepts(a.rules,new Set(d),new Set(c)),y=accepts(b.rules,new Set(d),new Set(c));
  previousCount+=Number(x);proposedCount+=Number(y);both+=Number(x&&y);
  if(x!==y){
   const key=x?'previousOnly':'proposedOnly',w={documents:d,conditions:c};
   if(!witnesses[key]||d.length+c.length<witnesses[key].documents.length+witnesses[key].conditions.length)witnesses[key]=w;
  }
 }
 if(!previousCount||!proposedCount)return inconclusive('A notice contains contradictory requirements.');
 const relation=previousCount===both&&proposedCount===both?'same':
  proposedCount===both?'narrowed':previousCount===both?'broadened':both===0?'incompatible':'overlap';
 return {status:'compared',scope:[...scopesA][0],relation,witnesses,previous:a,proposed:b,
  domain:{documents:names,conditions,assignments:2**(names.length+conditions.length)},
  caveat:'Document labels and conditions are treated as distinct facts. They may overlap in practice. Other requirements and eligibility are unassessed.'};
}
export function compareNotices(previous,proposed){
 return compareParsed(parseNotice(previous),parseNotice(proposed));
}
// The reviewer must establish that these exact passages concern the same
// service and circumstances. This function never makes that determination.
export function compareSelectedClauses(previous,proposed,scopeConfirmed=false){
 if(scopeConfirmed!==true)return {status:'inconclusive',reason:'Confirm that both passages concern the same service and circumstances.'};
 const a=parseNotice(previous,{allowStandalone:true}),b=parseNotice(proposed,{allowStandalone:true});
 if(a.rules.length!==1||b.rules.length!==1||a.issues.length||b.issues.length)
  return {status:'inconclusive',reason:'Each selection must contain one supported document instruction.'};
 return compareParsed(a,b);
}
// Group explicit services without losing the original source offsets.
// A missing service is inconclusive because absence is not a removed rule.
export function compareServices(previous,proposed){
 const a=parseNotice(previous),b=parseNotice(proposed);
 if(a.issues.length||b.issues.length)return {status:'inconclusive',previous:a,proposed:b,
  reason:'One or more source statements are unsupported.'};
 const scopes=[...new Set([...a.rules,...b.rules].map(r=>r.scope))].sort();
 if(scopes.length>20)return {status:'inconclusive',reason:'Too many service scopes.'};
 return {status:'grouped',services:scopes.map(scope=>({scope,result:compareParsed(
  {rules:a.rules.filter(r=>r.scope===scope),issues:[]},
  {rules:b.rules.filter(r=>r.scope===scope),issues:[]})}))};
}
