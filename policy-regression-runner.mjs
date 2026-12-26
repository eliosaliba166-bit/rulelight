import fs from 'node:fs/promises';
import {runPolicyCheck} from './policy-regression.mjs';
const [check,notice]=process.argv.slice(2);
if(!check||!notice){console.error('Usage: node policy-regression-runner.mjs check.json revised-notice.txt');process.exitCode=2;}
else try{
 const read=async f=>(await fs.readFile(f,'utf8')).replace(/^\uFEFF/,'');
 const result=runPolicyCheck(JSON.parse(await read(check)),await read(notice));
 console.log(JSON.stringify(result,null,2));
 process.exitCode=result.status==='passed'?0:result.status==='failed'?1:2;
}catch(e){console.error(e.message);process.exitCode=2;}
