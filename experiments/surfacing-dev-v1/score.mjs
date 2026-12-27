import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {server} from '../../server.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const pairs=JSON.parse(await fs.readFile(path.join(root,'claude-brief/blind-real-v1/public.json'),'utf8'));
const gold=JSON.parse(await fs.readFile(path.join(root,'claude-brief/blind-real-v1/gold.json'),'utf8'));
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
async function analyze(old,next){
 const response=await fetch(base+'/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({old,next,mode:'rules'})});
 if(!response.ok)throw Error('API request failed: '+response.status);
 return response.json();
}
try{
 let substantiveTotal=0,substantiveSurfaced=0,wordingTotal=0,wordingSurfaced=0;
 const controls=pairs.filter(p=>gold[p.id]?.kind==='control_unchanged').slice(0,40);let controlsSurfaced=0;
 for(const pair of pairs){const kind=gold[pair.id]?.kind;const result=await analyze(pair.old,pair.next);const surfaced=result.changedStatements.length>0;
  if(kind==='wording_only'){wordingTotal++;if(surfaced)wordingSurfaced++;}
  else if(kind!=='control_unchanged'){substantiveTotal++;if(surfaced)substantiveSurfaced++;}
 }
 for(const pair of controls)if((await analyze(pair.old,pair.next)).changedStatements.length)controlsSurfaced++;
 const old=[],next=[];for(let i=1;i<=12;i++){old.push(`Seed notice statement ${i} must be filed.`);next.push(`Seed notice statement ${i} must be filed.`);}
 for(const i of [2,6,11])next[i]=`Seed notice statement ${i+1} may be filed.`;
 const seeded=await analyze(old.join(' '),next.join(' '));
 const changedSurfaced=seeded.changedStatements.filter(x=>x.kind!=='wording').length;
 const unchangedSurfaced=seeded.changedStatements.filter(x=>x.kind==='wording').length;
 const result={label:'development-exposed',source:'claude-brief/blind-real-v1/public.json + gold.json (development data)',api:'local /api/analyze rules path',
  substantivePairs:{surfaced:substantiveSurfaced,total:substantiveTotal},unchangedControls:{surfaced:controlsSurfaced,total:controls.length},
  wordingOnlyPairs:{surfaced:wordingSurfaced,total:wordingTotal},noticeLevel:{seed:'seeded 12 statement pairs, 3 revised and 9 unchanged in the same order',changedSurfaced:changedSurfaced,changedTotal:3,unchangedSurfaced:unchangedSurfaced,unchangedTotal:9}};
await fs.writeFile(path.join(root,'experiments/surfacing-dev-v1/results.json'),JSON.stringify(result,null,2)+'\n');
await fs.writeFile(path.join(root,'experiments/surfacing-dev-v1/RESULTS.md'),`# Changed statement surfacing\n\n**${result.label}** — Development data only: \`${result.source}\`. Scored through the local API rules path.\n\n- Substantive pairs surfaced: **${substantiveSurfaced}/${substantiveTotal}**.\n- Unchanged controls surfaced: **${controlsSurfaced}/${controls.length}**.\n- Wording-only pairs surfaced: **${wordingSurfaced}/${wordingTotal}**.\n- Seeded notice-level check: **${changedSurfaced}/${result.noticeLevel.changedTotal}** changed surfaced; **${unchangedSurfaced}/${result.noticeLevel.unchangedTotal}** unchanged surfaced.\n\nThese figures describe this exposed development set and authored seeded check. Surfacing is not interpretation or policy-effect accuracy. Alignment can still miss low-overlap paraphrases and ambiguously pair repeated boilerplate. Reviewers must inspect both source notices and context.\n`);
 console.log(JSON.stringify(result,null,2));
}finally{await new Promise(resolve=>server.close(resolve));}
