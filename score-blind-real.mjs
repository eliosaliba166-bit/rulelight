import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {analyzeStructured} from './analysis-engine.mjs';
import {fingerprint} from './fingerprint.mjs';
import {listBlindScores,writeBlindScore} from './blind-score-store.mjs';
import {validateBlind,scorePair,summarize,interval} from './score-blind-lib.mjs';
import {reviewDiagnostics,summarizeDiagnostics} from './score-review-diagnostics.mjs';
import {auditSources,auditSavedSources} from './blind-source-audit.mjs';
const root=fileURLToPath(new URL('./experiments/blind-real-v1/',import.meta.url));
const read=async n=>fs.readFile(path.join(root,n),'utf8').then(s=>s.replace(/^\uFEFF/,''));
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
try{await fs.access(root);}catch{console.log('Independent blind-real-v1 deliverable absent. No score run.');process.exit(0);}
const frozen=await read('FROZEN.md');
const publicText=await read('public.json'),goldText=await read('gold.json');
// Hash original bytes, including any BOM, as recorded by the labeller.
const hashes={};
for(const n of ['public.json','gold.json']){
 const h=sha(await fs.readFile(path.join(root,n)));hashes[n]=h;
 if(!frozen.includes(h))throw Error('Frozen hash missing for '+n);
}
const list=x=>Array.isArray(x)?x:x.pairs;
const pairs=list(JSON.parse(publicText)),gold=validateBlind(pairs,list(JSON.parse(goldText)));
let metadata=null,metadataFile=null;
for(const name of ['pairs.json','metadata.json','sources.json']){
 try{const data=JSON.parse(await read(name));if(Array.isArray(list(data))){metadata=list(data);metadataFile=name;break;}}catch{}
}
const meta=new Map((metadata||[]).map(x=>[x.id,x]));
for(const p of pairs){
 const m=meta.get(p.id);
 if(m?.sha256_old&&m.sha256_old!==sha(p.text_old)||m?.sha256_new&&m.sha256_new!==sha(p.text_new))throw Error('Text hash mismatch '+p.id);
}
const excluded=JSON.parse(await fs.readFile(new URL('./blind-excluded-sources.json',import.meta.url),'utf8'));
const provenance=auditSources(pairs,metadata||[],excluded.sources);
if(provenance.issues.length)throw Error('Source provenance check failed: '+provenance.issues.join('; '));
const savedSources=await auditSavedSources(root,pairs,metadata||[]);
if(savedSources.issues.length)throw Error('Saved source check failed: '+savedSources.issues.join('; '));
const metadataSha256=metadataFile?sha(await fs.readFile(path.join(root,metadataFile))):null;
if(!process.argv.includes('--score')){
 console.log(JSON.stringify({status:'Frozen inputs checked; use --score to score',pairs:pairs.length,hashes,metadataFile,metadataSha256,provenance,savedSources}));process.exit(0);
}
const priorReports=await listBlindScores();
if(priorReports.some(s=>JSON.stringify(s.report.hashes)!==JSON.stringify(hashes)))throw Error('Frozen inputs differ from prior scores');
const prior=priorReports.map(s=>s.name);
if(prior.length&&!process.argv.includes('--post-fix-exposed'))throw Error('Prior score exists. Preserve it; a changed build requires --post-fix-exposed.');
const product=await fingerprint(),conditions={};
if(prior.some(n=>n.startsWith('rulelight-score-'+product)))throw Error('This product has already been scored. Preserve the original result.');
const currencies=['USD','CAD','AUD','NZD','SGD','HKD'];
function explicitCurrency(text){
 const codes=currencies.filter(c=>new RegExp('(?:\\b'+c+'\\s+\\d|\\d(?:[\\d,.]*?)\\s+'+c+'\\b)','i').test(text));
 return codes.length===1?codes[0]:'';
}
for(const mode of ['rules','hybrid'])for(const context of ['none','explicit']){
 const rows=[];
 for(const p of pairs){
  const currencyContexts=context==='explicit'?{old:explicitCurrency(p.text_old),new:explicitCurrency(p.text_new)}:{};
  const result=analyzeStructured({old:p.text_old,next:p.text_new,mode,currencyContexts});
  const label=gold.get(p.id);
  rows.push({...scorePair(p,label,result),diagnostics:reviewDiagnostics(p,label,result),
   category:meta.get(p.id)?.category||label.category||'unlabelled'});
 }
 const categories=Object.fromEntries([...new Set(rows.map(r=>r.category))].map(c=>[c,summarize(rows.filter(r=>r.category===c))]));
 conditions[mode+'-'+context]={summary:summarize(rows),categories,
  reviewDiagnostics:summarizeDiagnostics(rows.map(r=>r.diagnostics)),
  intervals:Object.fromEntries(['recall','criticalRecall','falseAlertRate'].map(k=>[k,interval(rows,k)])),rows};
}
const report={scope:'Supplied AI-labelled real-notice evaluation. Labelling independence requires provenance review; no expert or user-outcome claim.',
 productFingerprint:product,hashes,exposure:prior.length?'post-fix, exposed':'first recorded run',
 priorScores:prior,metadataFile,metadataSha256,provenance,savedSources,bootstrapSeed:20261231,resamples:2000,
 metadataTextHashesChecked:[...meta.values()].filter(m=>m.sha256_old&&m.sha256_new).length,limitation:'Source offsets and provenance require separate review. Strict exact scope and quote containment. One-sided findings cannot earn two-quote credit. Source provenance and labelling independence require review.',
 conditions};
const name='rulelight-score-'+product+(prior.length?'-post-fix-exposed':'');
const lines=['# Rulelight blind evaluation','',report.scope,'',report.limitation,'',
 'Product fingerprint: '+product,'',...Object.entries(hashes).map(([k,v])=>k+' '+v),'',
 ...Object.entries(conditions).map(([k,v])=>'- '+k+' '+JSON.stringify(v.summary)+' intervals '+JSON.stringify(v.intervals)+' review diagnostics '+JSON.stringify(v.reviewDiagnostics)),
 '', 'All per-pair misses and false predictions are in '+name+'.json.'];
await writeBlindScore(name,report,lines.join('\n')+'\n');
console.log('Scored frozen inputs: '+pairs.length+' pairs. '+name);
