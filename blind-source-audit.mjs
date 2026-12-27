import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
export const textHash=s=>crypto.createHash('sha256').update(s,'utf8').digest('hex');
export function canonicalSource(raw){
 if(typeof raw!=='string')return null;
 try{
  let url=new URL(raw);
  if(url.hostname.toLowerCase()==='web.archive.org'){
   const original=url.pathname.match(/^\/web\/[^/]+\/(https?:\/\/.*)$/i);
   if(!original)return null;
   url=new URL(original[1]+url.search);
  }
  if(!['http:','https:'].includes(url.protocol)||url.username||url.password)return null;
  return url.hostname.toLowerCase().replace(/^www\./,'')+url.pathname.replace(/\/$/,'');
 }catch{return null;}
}
// Metadata is checked after extraction. These checks cannot establish that an
// archive excerpt was copied faithfully without the saved source document.
export function auditSources(pairs,metadata,excluded){
 const byId=new Map(),issues=[],warnings=[];
 for(const m of metadata||[]){
  if(!m||typeof m.id!=='string'||byId.has(m.id)){issues.push('Invalid or duplicate metadata ID');continue;}
  byId.set(m.id,m);
 }
 const blocked=new Set(excluded.map(canonicalSource).filter(Boolean));
 let hashesChecked=0,urlsChecked=0;
 for(const p of pairs){
  const m=byId.get(p.id);
  if(!m){issues.push(p.id+': missing source metadata');continue;}
  if(typeof m.licence!=='string'||!m.licence.trim())issues.push(p.id+': missing licence');
  for(const side of ['old','new']){
   const url=canonicalSource(m['source_url_'+side]);
   if(!url)issues.push(p.id+': invalid '+side+' source URL');
   else {urlsChecked++;if(blocked.has(url))issues.push(p.id+': previously used '+side+' source');}
   if(m['sha256_'+side]!==textHash(p['text_'+side]))issues.push(p.id+': '+side+' text hash mismatch');
   else hashesChecked++;
  }
  if(!m.offsets)warnings.push(p.id+': source offsets absent');
 }
 warnings.push('Source-file offsets and archive fidelity require separate verification.');
 return {pairs:pairs.length,hashesChecked,urlsChecked,issues,warnings};
}
// Optional saved-source proof. Paths must resolve inside the supplied lab
// directory. Offsets are UTF-16 character offsets, as used by String.slice.
export async function auditSavedSources(root,pairs,metadata){
 const issues=[],unverified=[];let verified=0;
 const base=await fs.realpath(root),byId=new Map(metadata.map(m=>[m.id,m]));
 for(const p of pairs)for(const side of ['old','new']){
  const m=byId.get(p.id)||{},o=m.offsets?.[side];
  const start=Array.isArray(o)?o[0]:o?.start??m.offsets?.[side+'_start'];
  const end=Array.isArray(o)?o[1]:o?.end??m.offsets?.[side+'_end'];
  const file=o?.file||m['source_file_'+side]||m['saved_file_'+side];
  if(typeof file!=='string'||!Number.isInteger(start)||!Number.isInteger(end)){
   unverified.push(p.id+':'+side);continue;
  }
  try{
   if(path.isAbsolute(file)||! /\.(?:txt|html?|md)$/i.test(file)||start<0||end<start)throw Error();
   const target=await fs.realpath(path.resolve(base,file)),relative=path.relative(base,target);
   if(relative.startsWith('..')||path.isAbsolute(relative)||(await fs.stat(target)).size>10000000)throw Error();
   const text=await fs.readFile(target,'utf8');
   if(text.slice(start,end)!==p['text_'+side])throw Error();
   verified++;
  }catch{issues.push(p.id+': invalid '+side+' saved source or offsets');}
 }
 return {verified,unverified,issues,offsetUnit:'UTF-16 code units'};
}
