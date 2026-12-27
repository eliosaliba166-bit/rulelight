import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
import {fingerprint} from '../../fingerprint.mjs';
const read=async n=>fs.readFile(new URL(n,import.meta.url));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const frozen=(await read('FROZEN.md')).toString();
for(const file of ['cases.json','PLAN.md','evaluate.mjs'])if(!frozen.includes(file+' '+hash(await read(file))))throw Error('Frozen input changed: '+file);
const cases=JSON.parse(await read('cases.json')),modes={};
for(const mode of ['rules','hybrid']){
 const rows=cases.map(c=>{
  const r=analyzeStructured({old:c.previous,next:c.proposed,mode});
  const matches=(r.relativeWindowChanges||[]).filter(x=>x.old.quote===c.previous&&x.next.quote===c.proposed);
  return {id:c.id,expectedDurationChange:c.kind==='duration',durationDetected:matches.length>0,
   otherStructuredFindings:r.findings.length,queued:r.coverage.length,
   relativeCandidates:(r.relativeWindowChanges||[]).length};
 });
 modes[mode]={rows,durationExpected:rows.filter(r=>r.expectedDurationChange).length,
  durationDetected:rows.filter(r=>r.expectedDurationChange&&r.durationDetected).length,
  unexpectedDuration:rows.filter(r=>!r.expectedDurationChange&&r.durationDetected).map(r=>r.id)};
}
const report={scope:'Selected actual public help-page revisions; developer-authored labels, gold-assisted excerpts. Not blind or representative.',productFingerprint:await fingerprint(),modes};
const phase=process.argv.find(a=>a.startsWith('--write='))?.split('=')[1];
if(phase){if(!['before','after'].includes(phase))throw Error('Invalid phase');await fs.writeFile(new URL(phase+'.json',import.meta.url),JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
