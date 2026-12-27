import {reviewComparison} from './core.mjs';
import {policyReviews,instructionReferenceReviews} from './policy-review.mjs';
import {termScore,termThreshold,termCompatible} from './term-ranker.mjs';
// A small, transparent vocabulary for candidate retrieval. Links require human approval.
const aliases={residence:'address',residency:'address',evidence:'proof',verification:'proof',photograph:'photo',identification:'identity',id:'identity'};
// These phrases are candidates for human review only. A passport or photo ID
// remains distinct from an unqualified identity statement.
const identityPhrase=s=>/^(id|identification|proof of identity|identity evidence)$/i.test(s.trim());
const spellingVariant=(a,b)=>{
 const norm=s=>s.toLowerCase().replace(/\blicense\b/g,'licence').replace(/\blicenses\b/g,'licences');
 const x=norm(a),y=norm(b);
 return x===y||x+'s'===y||y+'s'===x;
};
const tokens=s=>(s.toLowerCase().match(/[a-z0-9]+/g)||[])
 .filter(w=>!['of','the','a','an','for'].includes(w)).map(w=>aliases[w]||w);
export function suggestLinks(claims,{useModel=true,candidatePolicy='guarded'}={}){
 if(!['guarded','model'].includes(candidatePolicy))throw Error('Unknown terminology candidate policy.');
 const docs=[...new Set(claims.filter(c=>c.kind!=='amount'&&!c.options).map(c=>c.field))];
 const bags=new Map(docs.map(d=>[d,tokens(d)]));
 const df=new Map();
 for(const words of bags.values())for(const w of new Set(words))df.set(w,(df.get(w)||0)+1);
 const vector=d=>{
  const v=new Map();
  for(const w of bags.get(d)||[])v.set(w,(v.get(w)||0)+1);
  for(const [w,n] of v)v.set(w,n*(1+Math.log((docs.length+1)/(1+df.get(w)))));
  return v;
 };
 const vectors=new Map(docs.map(d=>[d,vector(d)]));
 const cosine=(a,b)=>{
  const x=vectors.get(a),y=vectors.get(b);let dot=0,nx=0,ny=0;
  for(const [w,n] of x){nx+=n*n;dot+=n*(y.get(w)||0);}
  for(const n of y.values())ny+=n*n;
  return nx&&ny?dot/Math.sqrt(nx*ny):0;
 };
 const key=c=>JSON.stringify([c.scope,c.field]);
 const old=claims.filter(c=>c.version==='old'&&c.kind!=='amount'&&!c.options);
 const next=claims.filter(c=>c.version==='new'&&c.kind!=='amount'&&!c.options);
 const nextByScope=new Map();
 for(const c of next){
  if(!nextByScope.has(c.scope))nextByScope.set(c.scope,[]);
  nextByScope.get(c.scope).push(c);
 }
 const oldKeys=new Set(old.map(key)),newKeys=new Set(next.map(key)),seen=new Set(),out=[],scores=new Map();
 for(const a of old)for(const b of nextByScope.get(a.scope)||[]){
  if(a.field===b.field||newKeys.has(key(a))||oldKeys.has(key(b)))continue;
  const id=JSON.stringify([a.scope,a.field,b.field]);if(seen.has(id))continue;seen.add(id);
  const pair=JSON.stringify([a.field,b.field]);
  if(!scores.has(pair))scores.set(pair,{
   score:cosine(a.field,b.field),modelScore:useModel?termScore(a.field,b.field):null,
   compatible:!useModel||termCompatible(a.field,b.field)
  });
  const {score,modelScore,compatible}=scores.get(pair);
  if(!compatible)continue;
  const identityCandidate=identityPhrase(a.field)&&identityPhrase(b.field);
  const spellingCandidate=useModel&&spellingVariant(a.field,b.field);
  const modelCandidate=useModel&&candidatePolicy==='model'&&modelScore>=termThreshold;
  if(score>=0.72||modelCandidate||identityCandidate||spellingCandidate)
   out.push({id,scope:a.scope,oldField:a.field,newField:b.field,score,modelScore,oldQuote:a.quote,newQuote:b.quote,
    ...(identityCandidate?{reason:'Identity wording needs review'}:spellingCandidate?{reason:'Spelling or number needs review'}:{})});
 }
 // A generic fee can refer to an application, renewal or replacement fee.
 // The scope and currency must match. The source does not establish the
 // subtype, so the reviewer must explicitly decide whether to link them.
 const feeClaims=claims.filter(c=>c.kind==='amount'&&/^(?:(?:application|renewal|replacement) )?fee [A-Z]{3}$/.test(c.field));
 const feeKey=c=>JSON.stringify([c.version,c.scope,c.field]);
 const counts=new Map();
 for(const c of feeClaims)counts.set(feeKey(c),(counts.get(feeKey(c))||0)+1);
 for(const a of feeClaims.filter(c=>c.version==='old'))for(const b of feeClaims.filter(c=>c.version==='new')){
  const x=a.field.match(/^(?:(application|renewal|replacement) )?fee ([A-Z]{3})$/);
  const y=b.field.match(/^(?:(application|renewal|replacement) )?fee ([A-Z]{3})$/);
  if(a.scope!==b.scope||x[2]!==y[2]||!!x[1]===!!y[1]||
   counts.get(feeKey(a))!==1||counts.get(feeKey(b))!==1||
   counts.has(feeKey({...a,version:'new'}))||counts.has(feeKey({...b,version:'old'})))continue;
  const id=JSON.stringify([a.scope,a.field,b.field]);
  if(seen.has(id))continue;seen.add(id);
  const ta=new Set(tokens(a.field)),tb=new Set(tokens(b.field));
  const common=[...ta].filter(t=>tb.has(t)).length;
  out.push({id,scope:a.scope,oldField:a.field,newField:b.field,
   score:common/Math.max(1,new Set([...ta,...tb]).size),modelScore:null,oldQuote:a.quote,newQuote:b.quote,
   reason:'Generic fee wording needs confirmation of the fee type and basis'});
 }
 // All candidates must reach the review gate. Truncating this list can turn
 // unresolved terminology into apparent additions or omissions.
 return out.sort((a,b)=>(b.modelScore??b.score)-(a.modelScore??a.score)||b.score-a.score||a.id.localeCompare(b.id));
}
export function resolveLinks(claims,coverage,suggestions,accepted=[],rejected=[]){
 const chosen=[],usedOld=new Set(),usedNew=new Set();
 if(rejected.some(id=>!suggestions.some(s=>s.id===id)||accepted.includes(id)))throw Error('Invalid link decision');
 for(const id of accepted){
  const link=suggestions.find(s=>s.id===id);if(!link)throw Error('Unknown link');
  const a=JSON.stringify([link.scope,link.oldField]),b=JSON.stringify([link.scope,link.newField]);
  if(usedOld.has(a)||usedNew.has(b))throw Error('Links must be one-to-one');
  usedOld.add(a);usedNew.add(b);chosen.push(link);
 }
 const mapped=claims.map(c=>{
  if(c.version!=='new')return c;
  const link=chosen.find(l=>l.scope===c.scope&&l.newField===c.field);
  return link?{...c,sourceField:c.field,field:link.oldField}:c;
 });
 const comparison=reviewComparison(mapped,coverage);
 const pending=suggestions.filter(s=>!accepted.includes(s.id)&&!rejected.includes(s.id)&&
  !usedOld.has(JSON.stringify([s.scope,s.oldField]))&&!usedNew.has(JSON.stringify([s.scope,s.newField])));
 const findings=comparison.findings.filter(f=>{
  if(f.type==='not-found')return !pending.some(s=>s.scope===f.scope&&s.oldField===f.field);
  if(f.type==='added')return !pending.some(s=>s.scope===f.scope&&s.newField===f.field);
  return true;
 });
 const references=instructionReferenceReviews(findings);
 return {...comparison,findings:[...findings.filter(f=>!references.suppressed.has(f.id)),...references.prompts,...policyReviews(coverage,claims)],links:chosen,rejectedLinks:rejected,
  withheldForTerminology:comparison.findings.length-findings.length};
}
