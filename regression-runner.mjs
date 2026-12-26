// Run an exported fictional document suite against a locally supplied notice.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {runDocumentSuite} from './regression-core.mjs';
export {runDocumentSuite};
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [suite,notice]=process.argv.slice(2);
 if(!suite||!notice)throw Error('Usage: node regression-runner.mjs suite.json revised-notice.txt');
 try{
  const report=runDocumentSuite(JSON.parse((await fs.readFile(suite,'utf8')).replace(/^\uFEFF/,'')),(await fs.readFile(notice,'utf8')).replace(/^\uFEFF/,''));
  console.log(JSON.stringify(report,null,2));process.exitCode=report.status==='passed'?0:report.status==='failed'?1:2;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
