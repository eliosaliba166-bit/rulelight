import {indexSourceOccurrences} from './source-location.mjs';

// Draft-only grammar. Every non-whitespace character must belong to a supported
// explicit instruction. The reviewer must verify labels and shared scope.
const forbidden=/\b(?:if|unless|when|except|only|either|both|not|no|must|may|should|provided|otherwise|without|instead|including|within|before|after|originals?|copies|copy|valid|dated|equivalent|other|one|two|three|first|second)\b/i;
// A generic noun suffix can hide a second document or an unmodeled qualifier.
// Draft only these explicit labels. Other labels remain available for manual entry.
const documentLabels=new Set([
 'passport','driving licence','driving license','identity card','national identity card',
 'bank statement','utility bill','proof of address','proof of income','proof of residence',
 'proof of residency','proof of identity','birth certificate','death certificate','marriage certificate',
 'residence permit','consent form','signed declaration','medical report','school letter',
 'insurance card','tax record','photograph','photo','payslip','tenancy agreement'
]);
const scopeBad=/\b(?:if|unless|except|only|when|under|over|and|or|not)\b/i;
function document(raw){
 const name=raw.trim().toLowerCase().replace(/^(?:a|an|the)\s+/,'').replace(/\s+/g,' ');
 if(!/^[a-z][a-z -]{1,65}$/.test(name)||forbidden.test(name))return null;
 if(!documentLabels.has(name))return null;
 return {type:'document',name};
}
function expression(raw){
 const ops=[...new Set((raw.match(/\b(?:and|or)\b/gi)||[]).map(x=>x.toLowerCase()))];
 if(ops.length>1||/[,;:()/]/.test(raw))return null;
 const parts=ops.length?raw.split(/\s+(?:and|or)\s+/i):[raw];
 if(parts.length>4)return null;
 const children=parts.map(document);if(children.some(x=>!x))return null;
 return children.length===1?children[0]:{type:ops[0],children};
}
export function parseSimpleNotice(text,version,{selectedScope}={}){
 const bad=()=>({rules:[],issues:[{reason:'Unsupported or incomplete explicit instruction.'}]});
 if(typeof text!=='string'||!text.trim()||text.length>16000)return bad();
 const entries=indexSourceOccurrences(text,version),rules=[];let cursor=0;
 for(const e of entries){
  if(e.start<cursor||text.slice(cursor,e.start).trim())return bad();
  cursor=e.end;
  const q=e.quote.replace(/\.$/,'');
  let m=q.match(/^For (.+?),\s*(?:applicants|you) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/i)||
   q.match(/^Applicants for (.+?) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/i);
  if(!m&&typeof selectedScope==='string'&&selectedScope.trim().length>=3){
   const standalone=q.match(/^(?:applicants|you) (must|must not) (?:provide|submit|include|bring|send|upload|attach|enclose) (.+)$/i)||
    q.match(/^(?:please )?(provide|submit|include|bring|send|upload|attach|enclose) (.+)$/i);
   if(standalone)m=[standalone[0],selectedScope,/^(?:must|must not)$/i.test(standalone[1])?standalone[1]:'must',standalone[2]];
  }
  if(!m)return bad();
  const scope=m[1].trim().toLowerCase().replace(/\s+/g,' ');
  if(!/^[a-z][a-z -]{2,85}$/.test(scope)||scopeBad.test(scope))return bad();
  const cond=m[3].match(/^(.+?)\s+(if|unless|when|except when|except if)\s+(.+)$/i);
  const raw=cond?cond[1]:m[3],condition=cond?cond[3].trim().toLowerCase().replace(/\s+/g,' '):null;
  if(condition&&(!/^[a-z][a-z '’-]{2,100}$/.test(condition)||/\b(?:if|unless|when|except|and|or|only|otherwise|not)\b/i.test(condition)))return bad();
  const expr=expression(raw),mode=/not$/i.test(m[2])?'prohibit':'require';
  if(!expr||(mode==='prohibit'||condition)&&expr.type!=='document')return bad();
  rules.push({scope,mode,expression:expr,condition:condition?{name:condition,negated:/^(?:unless|except)/i.test(cond[2])}:null,
   source:{start:e.start,end:e.end,quote:e.quote}});
 }
 if(!rules.length||text.slice(cursor).trim())return bad();
 return {rules,issues:[]};
}
