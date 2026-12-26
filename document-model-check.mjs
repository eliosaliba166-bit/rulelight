import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {solveReviewerModels} from './reviewer-model.mjs';

// Compare two reviewer-authored proposed models. The caller must explicitly
// confirm the scope and labels across both exports.
export function checkDocumentModels(expected,candidate,confirmed=false){
 const fail=reason=>({status:'inconclusive',reason});
 if(!confirmed)return fail('Confirm the shared scope and document labels across both models.');
 const valid=x=>x?.kind==='rulelight-document-model'&&x.formatVersion===1&&
  typeof x.scope==='string'&&x.model?.scopeConfirmed===true&&x.model?.labelsConfirmed===true;
 if(!valid(expected)||!valid(candidate))return fail('Two confirmed Rulelight document-model exports are required.');
 if(expected.scope.trim().toLowerCase()!==candidate.scope.trim().toLowerCase())return fail('The scope labels differ.');
 const result=solveReviewerModels({scope:expected.scope,scopeConfirmed:true,labelsConfirmed:true,
  previous:expected.model.proposed,proposed:candidate.model.proposed});
 return {...result,reason:result.status==='compared'?
  'Compares the two entered proposed models only. Check both source notices and assumptions separately.':result.reason};
}
if(process.argv[1]&&path.resolve(process.argv[1]).toLowerCase()===fileURLToPath(import.meta.url).toLowerCase()){
 try{
  const [a,b,flag]=process.argv.slice(2);
  if(!a||!b)throw Error('Usage: node document-model-check.mjs expected.json candidate.json --confirm-scope-and-labels');
  const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
  const result=checkDocumentModels(await read(a),await read(b),flag==='--confirm-scope-and-labels');
  console.log(JSON.stringify(result,null,2));process.exitCode=result.status!=='compared'?2:result.relation==='same'?0:1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
