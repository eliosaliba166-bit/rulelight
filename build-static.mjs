import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';

const root=path.dirname(fileURLToPath(import.meta.url));
export async function buildStatic(destination=path.join(root,'dist','static')){
 const pending=['app.mjs'],seen=new Set(),files=new Map();
 while(pending.length){
  const name=pending.pop();if(seen.has(name))continue;seen.add(name);
  if(!/^(?:[\w.-]+\/)*[\w.-]+\.mjs$/.test(name)||name.includes('..'))throw Error('Unsafe module '+name);
  const source=name==='static-config.mjs'?'export const STATIC_DEMO=true;\n':await fs.readFile(path.join(root,name),'utf8');
  files.set(name,source);
  for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)){
   const dependency=path.posix.normalize(path.posix.join(path.posix.dirname(name),match[1]));
   pending.push(dependency);
  }
 }
 files.set('index.html',(await fs.readFile(path.join(root,'index.html'),'utf8')).replace('href="/style.css"','href="./style.css"').replace('src="/app.mjs"','src="./app.mjs"'));
 for(const name of ['style.css','vendor/LICENSE.diff-match-patch'])files.set(name,await fs.readFile(path.join(root,name),'utf8'));
 const walk=async(dir,prefix='')=>{
  const entries=await fs.readdir(dir,{withFileTypes:true});
  const nested=await Promise.all(entries.map(e=>e.isDirectory()?walk(path.join(dir,e.name),prefix+e.name+'/'):[prefix+e.name]));
  return nested.flat();
 };
 let existing=[];try{existing=await walk(destination);}catch(e){if(e.code!=='ENOENT')throw e;}
 if(existing.length){
  let prior;try{prior=JSON.parse(await fs.readFile(path.join(destination,'SHA256SUMS.json'),'utf8'));}catch{throw Error('Static destination is not a recognized build. Choose a fresh directory.');}
  for(const name of existing){
   if(['.nojekyll','SHA256SUMS.json'].includes(name))continue;
   if(!files.has(name)||!prior[name])throw Error('Unexpected static output file '+name+'. Choose a fresh directory.');
   const hash=createHash('sha256').update(await fs.readFile(path.join(destination,name))).digest('hex');
   if(hash!==prior[name])throw Error('Modified static output file '+name+'. Choose a fresh directory.');
  }
 }
 const hashes={};
 for(const [name,content] of files){
  const target=path.join(destination,name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(target,content);
  hashes[name]=createHash('sha256').update(content).digest('hex');
 }
 await fs.writeFile(path.join(destination,'.nojekyll'),'');
 await fs.writeFile(path.join(destination,'SHA256SUMS.json'),JSON.stringify(hashes,null,2)+'\n');
 return {files:files.size,hashes};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await buildStatic();console.log('Built static demo with '+result.files+' files in dist/static');
}
