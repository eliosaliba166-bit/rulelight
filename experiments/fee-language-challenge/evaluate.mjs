import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
const bytes=await fs.readFile(new URL('./cases.json',import.meta.url));
const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha256!=='e0675254b864f742ecb41cb471d437122e61642cad4e83b3bf2fd0ab2982b15d')throw Error('Challenge changed');
const rows=JSON.parse(bytes).map(c=>{
 const result=analyzeStructured({old:c.old,next:c.next,mode:'rules'});
 const changes=result.findings.filter(f=>f.type==='changed');
 const exact=changes.some(f=>f.scope===c.scope&&f.old[0]?.value===30&&f.next[0]?.value===(/free|no fee|no charge|waived/i.test(c.next)?0:45));
 return {id:c.id,expected:c.kind,exact,changes:changes.map(f=>({scope:f.scope,field:f.field,old:f.old[0]?.value,next:f.next[0]?.value})),
  correct:c.kind==='changed'?exact&&changes.length===1:changes.length===0};
});
const result={description:'Author-created development challenge, not blind. Fixed before implementation.',sha256,
 positives:rows.filter(r=>r.expected==='changed').length,
 detected:rows.filter(r=>r.expected==='changed'&&r.correct).length,
 controls:rows.filter(r=>r.expected==='no-change').length,
 falseAlerts:rows.filter(r=>r.expected==='no-change'&&!r.correct).length,rows};
if(process.argv.includes('--write'))await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,rows:undefined,failed:rows.filter(r=>!r.correct).map(r=>r.id)},null,2));
