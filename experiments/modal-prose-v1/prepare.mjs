import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
const here=new URL('.',import.meta.url),root=new URL('../../',here);
const hash=s=>createHash('sha256').update(s).digest('hex');
const docs=JSON.parse(await fs.readFile(new URL('experiments/conditionalqa/data/documents-subset.json',root),'utf8'));
const segmenter=new Intl.Segmenter('en',{granularity:'sentence'}),seen=new Set(),candidates=[];
for(const doc of docs)for(const [paragraph,raw] of doc.contents.entries()){
 for(const part of segmenter.segment(raw)){
  const quote=part.segment.trim(),start=part.index+part.segment.indexOf(quote);
  const modals=[...quote.matchAll(/\b(?:must not|shall not|should not|may not|must|shall|should|may)\b/g)];
  const words=quote.split(/\s+/).length,key=quote.replace(/\s+/g,' ');
  if(modals.length!==1||words<8||words>80||quote.length>600||/[\n;!?]/.test(quote)||seen.has(key))continue;
  seen.add(key);
  const m=modals[0],id=hash('20261228:'+doc.url+':'+paragraph+':'+start);
  candidates.push({id,url:doc.url,paragraph,start,end:start+quote.length,quote,modal:m[0],modalStart:m.index});
 }
}
candidates.sort((a,b)=>a.id.localeCompare(b.id));
if(candidates.length<120)throw Error('Insufficient source sentences.');
const corpus=candidates.slice(0,120).map((c,i)=>{
 const control=i%4===0,negative=c.modal.endsWith(' not');
 const choices=['must','shall','should','may'].map(m=>m+(negative?' not':'')).filter(m=>m!==c.modal);
 const replacement=control?c.modal:choices[parseInt(c.id.slice(0,8),16)%choices.length];
 const next=c.quote.slice(0,c.modalStart)+replacement+c.quote.slice(c.modalStart+c.modal.length);
 return {...c,control,replacement,next};
});
await fs.writeFile(new URL('corpus.json',here),JSON.stringify(corpus,null,2)+'\n',{flag:'wx'});
console.log('Prepared '+corpus.length+' source excerpts without running Rulelight.');
