import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {deadlineCandidates,compareDeadlines} from '../../deadline-comparison.mjs';
import {deadlineTransitions} from '../../deadline-transitions.mjs';
import {fingerprint} from '../../fingerprint.mjs';
const bytes=await fs.readFile(new URL('./cases.json',import.meta.url));
const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha256!=='ed9ec3c11292f587f029dc4358e1e257cef59b66090171f6c443f51526ef7149')throw Error('Source pairs changed');
const rows=JSON.parse(bytes).map(c=>{
 const old=deadlineCandidates(c.old),next=deadlineCandidates(c.next);
 // Gold-assisted endpoint selection measures availability, not autonomous matching.
 const a=old.filter(x=>x.date===c.expected.from),b=next.filter(x=>x.date===c.expected.to);
 const comparison=a.length===1&&b.length===1?compareDeadlines({previous:c.old,proposed:c.next},
  {scope:c.scope,confirmed:true,previous:a[0].id,proposed:b[0].id}):null;
 const expandedOld=deadlineCandidates(c.old,{includeYearless:true}),expandedNext=deadlineCandidates(c.next,{includeYearless:true});
 const pick=(list,date)=>list.filter(x=>x.date===date||x.partial&&x.date==='--'+date.slice(5));
 const ea=pick(expandedOld,c.expected.from),eb=pick(expandedNext,c.expected.to);
 const assisted=ea.length===1&&eb.length===1?compareDeadlines({previous:c.old,proposed:c.next},
  {scope:c.scope,confirmed:true,previous:ea[0].id,proposed:eb[0].id,
   years:{previous:c.expected.from.slice(0,4),proposed:c.expected.to.slice(0,4)}}):null;
 const transitions=deadlineTransitions(c.next);
 return {id:c.id,expected:c.expected,previousCandidates:old.map(x=>x.date),proposedCandidates:next.map(x=>x.date),
  comparison:comparison?{from:comparison.previous.date,to:comparison.proposed.date}:null,
  exact:!!comparison&&comparison.previous.date===c.expected.from&&comparison.proposed.date===c.expected.to,
  reviewerYearExact:!!assisted&&assisted.previous.date===c.expected.from&&assisted.proposed.date===c.expected.to,
  reviewerYearUsed:!!assisted?.years,
  proposedExplicitTransition:transitions.some(t=>t.from===c.expected.from&&t.to===c.expected.to)};
});
const result={description:'Purposefully selected source excerpts, development-exposed. Gold-assisted endpoint selection and reviewer-supplied scope. Not blind or end-to-end accuracy.',
 sha256,productFingerprint:await fingerprint(),pairs:rows.length,comparisonExact:rows.filter(r=>r.exact).length,
 reviewerYearExact:rows.filter(r=>r.reviewerYearExact).length,
 proposedTransitionExact:rows.filter(r=>r.proposedExplicitTransition).length,rows};
if(process.argv.includes('--write'))await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,rows:undefined,misses:rows.filter(r=>!r.exact).map(r=>r.id)},null,2));
