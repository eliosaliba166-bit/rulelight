import {MAX_NOTICE_SOURCE} from './notice-sections.mjs';
import {baseline,tokenize} from './evidence-ranker.mjs';

const high=c=>c>=0xd800&&c<=0xdbff;
const low=c=>c>=0xdc00&&c<=0xdfff;
// Prefer complete lines. For long unbroken paragraphs, overlap the windows so
// a term at a boundary remains searchable in context.
function sourceWindows(text){
 const ranges=[];let start=0;
 while(start<text.length){
  let end=Math.min(start+1200,text.length),lineBoundary=false;
  if(end<text.length){
   if(high(text.charCodeAt(end-1))&&low(text.charCodeAt(end)))end--;
   const newline=Math.max(text.lastIndexOf('\n',end-1),text.lastIndexOf('\r',end-1));
   if(newline>=start+600){end=newline+1;lineBoundary=true;}
   else {
    const space=text.slice(start+900,end).search(/\s[^\s]*$/);
    if(space>=0)end=start+900+space+1;
   }
  }
  const value=text.slice(start,end);
  if(value.trim())ranges.push({start,end,text:value});
  if(end===text.length)break;
  let next=lineBoundary?end:Math.max(start+1,end-120);
  if(low(text.charCodeAt(next))&&high(text.charCodeAt(next-1)))next--;
  start=next;
 }
 return ranges;
}

function previewFor(text,question){
 const wanted=new Set(tokenize(question)),matches=[];
 for(const m of text.matchAll(/[\p{L}\p{N}]+/gu)){
  const tokens=tokenize(m[0]);
  if(tokens.some(t=>wanted.has(t)))matches.push(m.index);
 }
 let start=0,best=-1;
 for(const pos of matches){
  const candidate=Math.max(0,pos-40);
  const snippet=text.slice(candidate,candidate+160);
  const score=new Set(tokenize(snippet).filter(t=>wanted.has(t))).size;
  if(score>best){best=score;start=candidate;}
 }
 if(low(text.charCodeAt(start))&&high(text.charCodeAt(start-1)))start--;
 let end=Math.min(text.length,start+160);
 if(high(text.charCodeAt(end-1))&&low(text.charCodeAt(end)))end--;
 return (start?'… ':'')+text.slice(start,end).replace(/\s+/g,' ').trim()+(end<text.length?' …':'');
}

// Search exact, bounded source ranges. Line boundaries preserve source coordinates.
export function searchNotice(text,question){
 if(typeof text!=='string'||text.length>MAX_NOTICE_SOURCE||typeof question!=='string'||question.length>300)
  return {error:'Use a source under 250,000 characters and a question under 300 characters.',results:[]};
 if(!question.trim())return {error:'Enter a search question.',results:[]};
 const ranges=sourceWindows(text);
 const ranked=baseline({question},ranges,'bm25');
 const chosen=[];
 for(const r of ranked){
  if(r.score<=0)break;
  const current=ranges[r.index];
  if(chosen.some(c=>Math.min(c.end,current.end)-Math.max(c.start,current.start)>600))continue;
  chosen.push(current);
  if(chosen.length===10)break;
 }
 const scores=new Map(ranked.map(r=>[r.index,r.score]));
 return {error:null,results:chosen.map(range=>({
  start:range.start,end:range.end,
  preview:previewFor(range.text,question),score:scores.get(ranges.indexOf(range))
 }))};
}
