import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {compareNotices} from './semantic-engine.mjs';
import {fingerprint} from './fingerprint.mjs';

const bytes=await fs.readFile(new URL('./experiments/document-qualifiers/cases.json',import.meta.url));
const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha256!=='74daf10f41225f18ab768197ba9380aaac88a053d8a045a8a9f14b08edf7a721')throw Error('Qualifier fixture changed');
const cases=JSON.parse(bytes),rows=cases.map(c=>{
 const a='For housing renewal, applicants must provide '+c.a+'.';
 const b='For housing renewal, applicants '+(c.modeB||'must provide')+' '+c.b+'.';
 const result=compareNotices(a,b),actual=result.status==='compared'?result.relation:'inconclusive';
 return {id:c.id,expected:c.expected,actual,correct:actual===c.expected};
});
const result={sha256,productFingerprint:await fingerprint(),
 scope:'Author-created, targeted development challenge. Not blind or representative of public notices.',
 total:rows.length,correct:rows.filter(r=>r.correct).length,
 comparedCorrect:rows.filter(r=>r.correct&&r.actual!=='inconclusive').length,
 safeAbstentions:rows.filter(r=>r.correct&&r.actual==='inconclusive').length,
 incorrect:rows.filter(r=>!r.correct&&r.actual!=='inconclusive').length,
 abstained:rows.filter(r=>r.actual==='inconclusive').length,rows};
if(process.argv.includes('--write'))await fs.writeFile(new URL('./experiments/document-qualifiers/results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({...result,rows:undefined},null,2));
