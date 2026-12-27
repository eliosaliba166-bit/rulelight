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
const corpus=JSON.parse(await read('corpus.json'));if(corpus.length<120||new Set(corpus.map(x=>x.id)).size!==corpus.length)throw Error('Invalid corpus');
function matches(f,kind,old,next){
 if(f.type!=='changed'||!f.old.length||!f.next.length||!f.old.every(c=>old.includes(c.quote))||!f.next.every(c=>next.includes(c.quote)))return false;
 return kind==='obligation'&&['required','optional'].includes(f.old[0].kind)&&
  ['required','optional'].includes(f.next[0].kind)&&f.old[0].kind!==f.next[0].kind;
}
function interval(rows,metric){
 let state=20261230;const draw=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296),values=[];
 for(let i=0;i<2000;i++){const v=metric(Array.from({length:rows.length},()=>rows[Math.floor(draw()*rows.length)]));if(v!==null)values.push(v);}
 values.sort((a,b)=>a-b);return values.length?[values[Math.floor(.025*values.length)],values[Math.floor(.975*values.length)]]:null;
}
const modes={};
for(const mode of ['rules','hybrid']){
 const rows=corpus.map(c=>{
  const m=c.mutation;if(m&&c.quote.split(m.from).length!==2)throw Error('Invalid mutation '+c.id);
  const next=m?c.quote.replace(m.from,m.to):c.quote;
  const result=analyzeStructured({old:c.quote,next,mode});
  const windows=result.relativeWindowChanges||[];
  const matched=m?.kind==='duration'?windows.some(x=>x.old.quote===c.quote&&x.next.quote===next):
   m?.kind==='obligation'?result.findings.some(f=>matches(f,m.kind,c.quote,next)):false;
  const unexpected=result.findings.filter(f=>!m||!matches(f,m.kind,c.quote,next)).map(f=>({type:f.type,field:f.field}));
  return {id:c.id,kind:m?.kind||'control',found:matched,missed:!!m&&!matched,
   falseControl:!m&&(result.findings.length>0||windows.length>0),
   unexpected,unexpectedWindows:windows.filter(w=>m?.kind!=='duration'||w.old.quote!==c.quote||w.next.quote!==next).length,
   extractedBoth:!!m&&result.claims.some(x=>x.version==='old')&&result.claims.some(x=>x.version==='new'),
   queued:result.coverage.length>0};
 });
 const recall=a=>{const p=a.filter(x=>x.kind!=='control');return p.length?p.filter(x=>x.found).length/p.length:null;};
 const falseRate=a=>a.filter(x=>x.falseControl).length/a.length;
 modes[mode]={sentences:rows.length,mutations:rows.filter(x=>x.kind!=='control').length,found:rows.filter(x=>x.found).length,
  misses:rows.filter(x=>x.missed).map(x=>x.id),falseControls:rows.filter(x=>x.falseControl).map(x=>x.id),
  unexpected:rows.filter(x=>x.unexpected.length||x.unexpectedWindows).map(x=>x.id),
  extractedBoth:rows.filter(x=>x.extractedBoth).length,queued:rows.filter(x=>x.queued).length,
  recall:recall(rows),recall95:interval(rows,recall),falseControlRate:falseRate(rows),falseControl95:interval(rows,falseRate),rows};
}
const report={scope:'Development-exposed synthetic changes to public Login.gov help sentences. General help prose often falls outside supported document and duration scope.',productFingerprint:await fingerprint(),hashes,bootstrapSeed:20261230,resamples:2000,modes};
if(process.argv.includes('--write'))await fs.writeFile(new URL('results.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({...report,modes:Object.fromEntries(Object.entries(modes).map(([k,{rows,misses,unexpected,...v}])=>[k,{...v,misses:misses.length,unexpected:unexpected.length}]))},null,2));
