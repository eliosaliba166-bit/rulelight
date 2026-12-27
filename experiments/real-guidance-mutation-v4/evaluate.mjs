import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {analyzeStructured} from '../../analysis-engine.mjs';
import {fingerprint} from '../../fingerprint.mjs';

const here=new URL('.',import.meta.url),read=n=>fs.readFile(new URL(n,here));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const frozen=(await read('FROZEN.md')).toString(),hashes={};
for(const name of ['corpus.json','PLAN.md','evaluate.mjs']){
 const digest=hash(await read(name));hashes[name]=digest;
 if(!frozen.includes(name+' '+digest))throw Error('Frozen hash mismatch '+name);
}
const corpus=JSON.parse(await read('corpus.json'));
if(corpus.length<120||new Set(corpus.map(x=>x.id)).size!==corpus.length)throw Error('Invalid corpus');
function changed(row){
 if(!row.mutation)return null;
 const {from,to}=row.mutation;
 if(row.quote.split(from).length!==2||from===to)throw Error('Invalid mutation '+row.id);
 return row.quote.replace(from,to);
}
function matches(f,kind,old,next){
 if(f.type!=='changed'||!f.old.length||!f.next.length||
  !f.old.every(c=>old.includes(c.quote))||!f.next.every(c=>next.includes(c.quote)))return false;
 const a=f.old[0],b=f.next[0];
 if(kind==='fee')return a.kind==='amount'&&b.kind==='amount';
 if(kind==='obligation')return ['required','optional'].includes(a.kind)&&['required','optional'].includes(b.kind)&&a.kind!==b.kind;
 if(kind==='threshold')return !!(a.ageLimit||b.ageLimit);
 return false;
}
function bootstrap(rows,metric,seed=20261228){
 let state=seed;const draw=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
 const values=[];
 for(let i=0;i<2000;i++){
  const sample=Array.from({length:rows.length},()=>rows[Math.floor(draw()*rows.length)]);
  const v=metric(sample);if(v!==null)values.push(v);
 }
 values.sort((a,b)=>a-b);return [values[Math.floor(.025*values.length)],values[Math.floor(.975*values.length)]];
}
const modes={};
for(const mode of ['rules','hybrid']){
 const rows=[];
 for(const row of corpus){
  const next=changed(row),control=analyzeStructured({old:row.quote,next:row.quote,mode});
  const actual=next?analyzeStructured({old:row.quote,next,mode}):null;
  const found=!!actual&&actual.findings.some(f=>matches(f,row.mutation.kind,row.quote,next));
  const unexpected=actual?actual.findings.filter(f=>!matches(f,row.mutation.kind,row.quote,next)):[];
  rows.push({id:row.id,kind:row.mutation?.kind||'control-only',found,
   extractedBoth:!!actual&&actual.claims.some(c=>c.version==='old')&&actual.claims.some(c=>c.version==='new'),
   falseControl:control.findings.length>0,controlQueue:control.coverage.length>0,
   mutationQueue:!!actual?.coverage.length,unexpected:unexpected.map(f=>({type:f.type,field:f.field})),
   missed:!!next&&!found});
 }
 const recall=a=>{const b=a.filter(r=>r.kind!=='control-only');return b.length?b.filter(r=>r.found).length/b.length:null;};
 const falseRate=a=>a.filter(r=>r.falseControl).length/a.length;
 const byKind={};for(const r of rows){const k=byKind[r.kind]??={total:0,found:0};k.total++;k.found+=Number(r.found);}
 modes[mode]={sentences:rows.length,mutations:rows.filter(r=>r.kind!=='control-only').length,
  found:rows.filter(r=>r.found).length,misses:rows.filter(r=>r.missed).map(r=>r.id),
  falseControls:rows.filter(r=>r.falseControl).map(r=>r.id),
  unexpected:rows.filter(r=>r.unexpected.length).map(r=>({id:r.id,findings:r.unexpected})),
  extractedBoth:rows.filter(r=>r.extractedBoth).length,coverage:rows.filter(r=>r.extractedBoth).length/rows.filter(r=>r.kind!=='control-only').length,
  queuedMutations:rows.filter(r=>r.mutationQueue).length,recall:recall(rows),recall95:bootstrap(rows,recall),
  falseControlRate:falseRate(rows),falseControl95:bootstrap(rows,falseRate),byKind,rows};
}
const report={scope:'Development-exposed GSA digital-service guidance with hypothetical modality mutations; not service-notice accuracy or user outcomes.',
 productFingerprint:await fingerprint(),hashes,bootstrapSeed:20261228,resamples:2000,modes};
if(process.argv.includes('--write'))await fs.writeFile(new URL('results.json',here),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,modes:Object.fromEntries(Object.entries(modes).map(([k,{rows,misses,unexpected,...v}])=>[k,{...v,misses:misses.length,unexpected:unexpected.length}]))},null,2));
