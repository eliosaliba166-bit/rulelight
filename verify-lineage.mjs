import fs from 'node:fs/promises';
import {verifyEvidenceLineage} from './evidence-lineage.mjs';
const file=process.argv[2];
if(!file){console.error('Usage: node verify-lineage.mjs rulelight-review.json');process.exitCode=2;}
else try{
 const record=JSON.parse(await fs.readFile(file,'utf8')),result=await verifyEvidenceLineage(record);
 console.log(JSON.stringify(result,null,2));if(!result.valid||result.unlocated?.length)process.exitCode=1;
}catch(e){console.error(e.message);process.exitCode=1;}
