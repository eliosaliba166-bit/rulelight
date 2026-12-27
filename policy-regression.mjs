import {sourceSegments} from './core.mjs';
import {parsePolicyStatement,standaloneConstraint,scopedRequirementTiming,modalWording} from './policy-review.mjs';

// A confirmed review can be turned into a narrowly scoped revision check.
// The check compares wording in one dimension and never determines eligibility.
export function createPolicyCheck(finding,review){
 if(finding?.type!=='policy-review'||!finding.policyTarget||
  review?.disposition!=='confirmed'||typeof review.note!=='string'||review.note.trim().length<5)
  throw Error('Confirm the policy review and record a reason first.');
 return {formatVersion:1,kind:'rulelight-policy-check',target:{...finding.policyTarget},
  evidence:{previous:finding.old[0].quote,proposed:finding.next[0].quote},
  decision:{disposition:review.disposition,note:review.note}};
}
const whitespace=s=>s.trim().replace(/\s+/g,' ');
const dimensions=['Evidence options','Submission format','Evidence acceptance','Requirement condition',
 'Document format','Numeric limit','Firm period','Requirement timing','Modal wording'];
export function runPolicyCheck(check,notice){
 const t=check?.target;
 if(check?.formatVersion!==1||check.kind!=='rulelight-policy-check'||!t||
  !dimensions.includes(t.dimension)||![t.scope,t.subject,t.value,t.display].every(x=>typeof x==='string'&&x.length>0&&x.length<=1000)||
  (t.context!==undefined&&(typeof t.context!=='string'||!/^Context: /i.test(t.context)))||
  typeof notice!=='string'||!notice.trim()||notice.length>16000)throw Error('Invalid policy check or notice.');
 const inconclusive=reason=>({status:'inconclusive',reason});
 const segments=sourceSegments(notice,'new');
 // Refuse hidden table headings, list structure, or any other discarded text.
 if(whitespace(segments.map(s=>s.quote).join(' '))!==whitespace(notice))
  return inconclusive('The revision contains structure this check cannot fully inspect.');
 const contexts=segments.filter(s=>/^Context: /i.test(s.quote));
 if(t.context ? contexts.length!==1||contexts[0].quote!==t.context : contexts.length>0)
  return inconclusive('The source context is missing or changed.');
 const clauses=segments.filter(s=>!contexts.includes(s));
 if(t.dimension==='Modal wording'){
  if(clauses.length!==1)return inconclusive('This check requires one complete sentence.');
  const actual=modalWording({...clauses[0],version:'new'});
  if(!actual||actual.subject!==t.subject)return inconclusive('The matching sentence wording is missing or changed.');
  return {status:actual.value===t.value?'passed':'failed',scope:t.scope,dimension:t.dimension,
   expected:t.display,observed:actual.display,quote:actual.quote,
   reason:'This checks the modal word in the matching sentence only. Review scope and context separately.'};
 }
 if(t.scope==='whole supplied notice'&&clauses.length!==1)
  return inconclusive('This check requires one standalone clause.');
 const parsed=clauses.map(s=>{
  const item={...s,version:'new'};
  return t.scope==='whole supplied notice'?standaloneConstraint(item):parsePolicyStatement(item)||scopedRequirementTiming(item);
 });
 if(parsed.some(p=>!p))return inconclusive('At least one clause is outside the supported grammar. Review the full revision.');
 const matches=parsed.filter(p=>p.scope===t.scope&&p.dimension===t.dimension&&p.subject===t.subject);
 if(matches.length!==1)return inconclusive('The target is missing or has competing statements.');
 const actual=matches[0];
 return {status:actual.value===t.value?'passed':'failed',scope:t.scope,dimension:t.dimension,
  expected:t.display,observed:actual.display,quote:actual.quote,
  reason:'This checks the cited wording dimension only. Review other conditions separately.'};
}
