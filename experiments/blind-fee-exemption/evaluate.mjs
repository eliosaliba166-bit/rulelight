import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
const path=new URL('./cases.json',import.meta.url);
const bytes=await fs.readFile(path),hash=crypto.createHash('sha256').update(bytes).digest('hex');
if(hash!=='512884968e377dcb009a2c72a046d86b41b3bc30062d661efffe7f7414560775')throw Error('Frozen holdout checksum changed');
const cases=JSON.parse(bytes);
const norm=s=>String(s).toLowerCase().replace(/\s+/g,' ').trim();
// A stated zero fee has no currency-dependent magnitude. Preserve the
// original currency in the report while comparing zero values consistently.
const value=s=>norm(s).replace(/^[a-z]{3} 0(?:\.0+)?$/,'0');
const label=e=>[norm(e.scope),norm(e.field),norm(e.kind),value(e.old),value(e.new)].join('|');
const amount=c=>c.currencyUnspecified?'0':c.field.split(' ').at(-1)+' '+c.value;
function predictions(result){
 const findings=result.findings.filter(f=>f.type==='changed').map(f=>{
  const a=f.old[0],b=f.next[0];
  if(a?.kind==='amount'&&b?.kind==='amount')
   return {scope:f.scope,field:'fee',kind:'change',old:amount(a),new:amount(b)};
  return {scope:f.scope,field:f.field,kind:'change',old:a?.kind,new:b?.kind};
 });
 return [...findings,...result.exemptionChanges.map(c=>({scope:c.scope,field:'submission_exemption',
  kind:'change',old:c.previousBoundary,new:c.proposedBoundary}))];
}
const rows=cases.map(c=>{
 const result=analyzeStructured({old:c.previous,next:c.proposed,mode:'rules'});
 const actual=predictions(result),expected=c.expected;
 const a=new Set(actual.map(label)),e=new Set(expected.map(label));
 const tp=[...a].filter(x=>e.has(x)).length,fp=[...a].filter(x=>!e.has(x)).length,fn=[...e].filter(x=>!a.has(x)).length;
 return {id:c.id,tp,fp,fn,exact:fp===0&&fn===0,control:e.size===0,actual,expected,
  exceptionPrompts:result.exceptionReview.length};
});
const sum=k=>rows.reduce((n,r)=>n+r[k],0);
const result={description:'Previously exposed synthetic regression set. Exact structured changes and explicit age or population comparisons only. Exception prompts do not count as detections.',
 sha256:hash,cases:rows.length,exact:rows.filter(r=>r.exact).length,
 truePositives:sum('tp'),falsePositives:sum('fp'),falseNegatives:sum('fn'),
 controls:rows.filter(r=>r.control).length,controlsWithFalsePositives:rows.filter(r=>r.control&&r.fp).length,rows};
await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,rows:undefined},null,2));
