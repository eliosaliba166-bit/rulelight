import {extractRules,sourceSegments} from './core.mjs';
import {hasDocumentQuantity} from './scenario.mjs';
// Evaluate locally against source-extracted requirements. Unresolved wording
// makes the result inconclusive, even when the extracted cases would pass.
export function runDocumentSuite(suite,notice){
 if(!suite||suite.formatVersion!==1||suite.status!=='ok'||typeof suite.scope!=='string'||
  !Array.isArray(suite.cases)||!suite.cases.length||suite.cases.length>500||!Array.isArray(suite.documents)||
  !Array.isArray(suite.links)||typeof notice!=='string'||!notice.trim()||notice.length>16000)throw Error('Invalid suite or notice.');
 const claims=extractRules(notice,'new');
 const unresolved=sourceSegments(notice,'new').filter(s=>!claims.some(c=>c.quote===s.quote&&
  (!s.table||c.scope===s.table.scope&&c.field===s.table.field&&c.value===s.table.value)&&
  (!s.list||c.scope===s.list.scope&&c.field===s.list.field&&c.kind===s.list.kind)));
 const local=claims.filter(c=>c.scope===suite.scope&&c.kind!=='amount');
 if(unresolved.length||!local.length||local.some(c=>c.ageLimit||hasDocumentQuantity(c)))return {status:'inconclusive',reason:'Unresolved source, missing scope, or unsupported document limits.'};
 const groups=new Map();
 for(const c of local){
  const matching=suite.links.filter(l=>l&&l.newField===c.field&&typeof l.oldField==='string');
  if(matching.length>1)return {status:'inconclusive',reason:'Ambiguous terminology links.'};
  const field=matching[0]?.oldField||c.field;
  const options=c.options?.map(o=>o===c.field?field:o);
  const signature=JSON.stringify([c.kind,options||null]);
  if(groups.has(field)&&groups.get(field).signature!==signature)return {status:'inconclusive',reason:'Conflicting document statements.'};
  groups.set(field,{field,kind:c.kind,options,signature});
 }
 const results=[];
 for(const c of suite.cases){
  if(!c||typeof c.id!=='string'||!Array.isArray(c.available)||!Array.isArray(c.newMissing)||
   [...c.available,...c.newMissing].some(x=>typeof x!=='string'))throw Error('Invalid test case.');
  const missing=[...groups.values()].filter(g=>g.kind==='required'&&
   !(g.options||[g.field]).some(d=>c.available.includes(d))).map(g=>g.field).sort();
  const expected=[...c.newMissing].sort();
  results.push({id:c.id,passed:JSON.stringify(missing)===JSON.stringify(expected),expected,actual:missing});
 }
 return {status:results.every(r=>r.passed)?'passed':'failed',scope:suite.scope,results};
}
