import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
import {fingerprint} from '../../fingerprint.mjs';
const here=new URL('.',import.meta.url),root=new URL('../../',here);
const hash=b=>createHash('sha256').update(b).digest('hex');
const files=['PLAN.md','prepare.mjs','evaluate.mjs','corpus.json'];
const hashes=Object.fromEntries(await Promise.all(files.map(async f=>[f,hash(await fs.readFile(new URL(f,here)))])));
hashes.source=hash(await fs.readFile(new URL('experiments/conditionalqa/data/documents-subset.json',root)));
const frozen=new URL('FROZEN.json',here);
if(process.argv.includes('--freeze')){
 await fs.writeFile(frozen,JSON.stringify({seed:20261228,hashes},null,2)+'\n',{flag:'wx'});
 console.log('Frozen before evaluation.');process.exit(0);
}
if(JSON.stringify(JSON.parse(await fs.readFile(frozen,'utf8')).hashes)!==JSON.stringify(hashes))
 throw Error('Frozen inputs changed.');
const corpus=JSON.parse(await fs.readFile(new URL('corpus.json',here),'utf8'));
const docs=JSON.parse(await fs.readFile(new URL('experiments/conditionalqa/data/documents-subset.json',root),'utf8'));
const byUrl=new Map(docs.map(d=>[d.url,d]));
for(const c of corpus)if(byUrl.get(c.url)?.contents[c.paragraph]?.slice(c.start,c.end)!==c.quote||
 c.next!==c.quote.slice(0,c.modalStart)+c.replacement+c.quote.slice(c.modalStart+c.modal.length))
 throw Error('Source or mutation mismatch '+c.id);
function interval(rows,metric){
 const groups=[...new Set(rows.map(r=>r.url))].map(u=>rows.filter(r=>r.url===u));
 let seed=20261228;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const values=[];
 for(let i=0;i<2000;i++){
  const sample=[];for(let j=0;j<groups.length;j++)sample.push(...groups[Math.floor(random()*groups.length)]);
  const v=metric(sample);if(v!==null)values.push(v);
 }
 values.sort((a,b)=>a-b);return values.length?[values[Math.floor(values.length*.025)],values[Math.floor(values.length*.975)]]:null;
}
const modes={};
for(const mode of ['rules','hybrid']){
 const rows=corpus.map(c=>{
  const r=analyzeStructured({old:c.quote,next:c.next,mode});
  const modal=r.findings.some(f=>f.dimension==='Modal wording'&&
   f.old.some(x=>x.quote===c.quote)&&f.next.some(x=>x.quote===c.next));
  return {id:c.id,url:c.url,control:c.control,modal,findings:r.findings.map(f=>({type:f.type,dimension:f.dimension||null})),
   queued:r.coverage.length>0};
 });
 const recall=a=>{const p=a.filter(r=>!r.control);return p.length?p.filter(r=>r.modal).length/p.length:null;};
 const falseRate=a=>{const p=a.filter(r=>r.control);return p.length?p.filter(r=>r.modal).length/p.length:null;};
 modes[mode]={changes:rows.filter(r=>!r.control).length,controls:rows.filter(r=>r.control).length,
  detected:rows.filter(r=>r.modal).length,recall:recall(rows),recall95:interval(rows,recall),
  falseControls:rows.filter(r=>r.control&&r.modal).length,false95:interval(rows,falseRate),
  misses:rows.filter(r=>!r.control&&!r.modal).map(r=>r.id),
  otherFindings:rows.filter(r=>!r.modal&&r.findings.length).map(r=>r.id),
  queued:rows.filter(r=>r.queued).length,rows};
}
const report={scope:'Development-exposed literal modal edits to ConditionalQA source excerpts; not legal effects or blind results.',
 productFingerprint:await fingerprint(),hashes,documents:new Set(corpus.map(c=>c.url)).size,modes};
await fs.writeFile(new URL('results.json',here),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(modes).map(([k,{rows,misses,otherFindings,...v}])=>
 [k,{...v,misses:misses.length,otherFindings:otherFindings.length}])),null,2));
