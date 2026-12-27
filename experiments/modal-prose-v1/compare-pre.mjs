import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const here=new URL('.',import.meta.url),root=new URL('../../',here);
const names=['real-sentence-mutation-v1','real-sentence-mutation-v2','real-sentence-mutation-v3',
 'real-guidance-mutation-v4','real-login-mutation-v5','section508-mutation-v6','uswds-mutation-v7'];
const read=async u=>JSON.parse((await fs.readFile(u,'utf8')).replace(/^\uFEFF/,''));
const hash=b=>createHash('sha256').update(b).digest('hex');
const manifest=await read(new URL('pre-change/manifest.json',here));
const summary=r=>Object.fromEntries(Object.entries(r.modes).map(([mode,m])=>[mode,{
 detected:m.detected??m.found??null,mutations:m.mutations??null,
 extractedBoth:m.extractedBoth??null,queued:m.queued??null,
 falseControls:Array.isArray(m.falseControls)?m.falseControls.length:null,
 unexpected:Array.isArray(m.unexpected)?m.unexpected.length:null
}]));
const comparisons=[];
for(const name of names){
 const beforeBytes=await fs.readFile(new URL('pre-change/'+name+'.json',here));
 if(hash(beforeBytes)!==manifest[name])throw Error('Original result changed: '+name);
 const afterBytes=await fs.readFile(new URL('experiments/'+name+'/results.json',root));
 const before=JSON.parse(beforeBytes),after=JSON.parse(afterBytes);
 comparisons.push({name,beforeSha256:hash(beforeBytes),afterSha256:hash(afterBytes),
  beforeFingerprint:before.productFingerprint,afterFingerprint:after.productFingerprint,
  before:summary(before),after:summary(after)});
}
const report={scope:'Retained pre-change and current structured-mutation summaries. Modal review prompts are a separate output type.',
 comparisons};
if(process.argv.includes('--write'))await fs.writeFile(new URL('comparison.json',here),JSON.stringify(report,null,2)+'\n');
else console.log(JSON.stringify(report,null,2));
