import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// The labelling chat owns blind-real-v1. Scoring writes to a separate directory.
export const scoreDirectory=fileURLToPath(new URL('./experiments/rulelight-blind-scores/',import.meta.url));
export async function listBlindScores(directory=scoreDirectory){
 let names;
 try{names=await fs.readdir(directory);}catch(e){if(e.code==='ENOENT')return [];throw e;}
 const scores=[];
 for(const name of names.filter(n=>/^rulelight-score-[a-f0-9]{64}(?:-post-fix-exposed)?\.json$/.test(n)).sort()){
  const report=JSON.parse(await fs.readFile(path.join(directory,name),'utf8'));
  if(!name.startsWith('rulelight-score-'+report.productFingerprint))throw Error('Score fingerprint mismatch: '+name);
  scores.push({name,report});
 }
 return scores;
}
export async function writeBlindScore(name,report,markdown,directory=scoreDirectory){
 if(!/^rulelight-score-[a-f0-9]{64}(?:-post-fix-exposed)?$/.test(name)||name!==('rulelight-score-'+report.productFingerprint+(name.endsWith('-post-fix-exposed')?'-post-fix-exposed':'')))throw Error('Invalid score name');
 await fs.mkdir(directory,{recursive:true});
 await fs.writeFile(path.join(directory,name+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 await fs.writeFile(path.join(directory,name+'.md'),markdown,{flag:'wx'});
}
