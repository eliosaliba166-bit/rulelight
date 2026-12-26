import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import {deadlineTransitions} from '../../deadline-transitions.mjs';
const bytes=await fs.readFile(new URL('./cases.json',import.meta.url));
const sha256=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha256!=='394b34b6c6746f592b4be00536d300f9d18056b7f96899f50f142bccc257cf3b')throw Error('Source fixture changed');
const cases=JSON.parse(bytes.toString('utf8'));
const rows=cases.map(c=>{
 const found=deadlineTransitions(c.excerpt);
 const exact=found.filter(x=>x.from===c.expected.from&&x.to===c.expected.to);
 return {id:c.id,source:c.source,expected:c.expected,found:found.map(({from,to,quote,fromYearSource,toYearSource})=>({from,to,quote,fromYearSource,toYearSource})),
  truePositives:exact.length?1:0,falsePositives:found.length-(exact.length?1:0),missed:!exact.length};
});
const result={description:'Development-exposed public amendment excerpts, single-document date extraction. Not a blind paired-notice evaluation.',sha256,
 total:rows.length,truePositives:rows.filter(x=>!x.missed).length,falsePositives:rows.reduce((s,x)=>s+x.falsePositives,0),
 misses:rows.filter(x=>x.missed).map(x=>x.id),negativeControls:0,rows};
if(process.argv.includes('--write'))await fs.writeFile(new URL('./results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
