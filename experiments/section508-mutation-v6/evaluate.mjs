import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
import {fingerprint} from '../../fingerprint.mjs';
const read=n=>fs.readFile(new URL(n,import.meta.url));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const frozen=(await read('FROZEN.md')).toString(),hashes={};
for(const name of ['corpus.json','PLAN.md','evaluate.mjs']){
 hashes[name]=hash(await read(name));if(!frozen.includes(name+' '+hashes[name]))throw Error('Frozen hash mismatch '+name);
}
const corpus=JSON.parse(await read('corpus.json'));
if(corpus.length!==120||new Set(corpus.map(x=>x.id)).size!==120)throw Error('Invalid corpus');
function match(f,old,next){
 return f.type==='changed'&&f.old.length>0&&f.next.length>0&&
  f.old.every(c=>old.includes(c.quote))&&f.next.every(c=>next.includes(c.quote))&&
  ['required','optional'].includes(f.old[0].kind)&&['required','optional'].includes(f.next[0].kind)&&f.old[0].kind!==f.next[0].kind;
}
function interval(rows,metric){
 let state=20270102;const draw=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296),values=[];
 for(let i=0;i<2000;i++){const v=metric(Array.from({length:rows.length},()=>rows[Math.floor(draw()*rows.length)]));if(v!==null)values.push(v);}
 values.sort((a,b)=>a-b);return values.length?[values[Math.floor(.025*values.length)],values[Math.floor(.975*values.length)]]:null;
}
const modes={};
for(const mode of ['rules','hybrid']){
 const rows=corpus.map(c=>{
  if(c.mutation&&c.quote.split(c.mutation.from).length!==2)throw Error('Invalid mutation '+c.id);
  const next=c.mutation?c.quote.replace(c.mutation.from,c.mutation.to):c.quote;
  const r=analyzeStructured({old:c.quote,next,mode});
  const detected=!!c.mutation&&r.findings.some(f=>match(f,c.quote,next));
  const unexpected=r.findings.filter(f=>!c.mutation||!match(f,c.quote,next)).map(f=>({type:f.type,field:f.field}));
  return {id:c.id,mutation:!!c.mutation,detected,unexpected,falseControl:!c.mutation&&r.findings.length>0,
   extractedBoth:r.claims.some(x=>x.version==='old')&&r.claims.some(x=>x.version==='new'),queued:r.coverage.length>0};
 });
 const recall=a=>{const p=a.filter(x=>x.mutation);return p.length?p.filter(x=>x.detected).length/p.length:null;};
 const falseRate=a=>{const p=a.filter(x=>!x.mutation);return p.length?p.filter(x=>x.falseControl).length/p.length:null;};
 modes[mode]={sentences:rows.length,mutations:rows.filter(x=>x.mutation).length,detected:rows.filter(x=>x.detected).length,
  misses:rows.filter(x=>x.mutation&&!x.detected).map(x=>x.id),falseControls:rows.filter(x=>x.falseControl).map(x=>x.id),
  unexpected:rows.filter(x=>x.unexpected.length).map(x=>x.id),extractedBoth:rows.filter(x=>x.extractedBoth).length,
  queued:rows.filter(x=>x.queued).length,recall:recall(rows),recall95:interval(rows,recall),
  falseControlRate:falseRate(rows),falseControl95:interval(rows,falseRate),rows};
}
const report={scope:'Development-exposed hypothetical edits to public Section508 guidance; not real changes or blind evidence.',productFingerprint:await fingerprint(),hashes,bootstrapSeed:20270102,resamples:2000,modes};
if(process.argv.includes('--write'))await fs.writeFile(new URL('results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(modes).map(([k,{rows,misses,unexpected,...v}])=>[k,{...v,misses:misses.length,unexpected:unexpected.length}])),null,2));
