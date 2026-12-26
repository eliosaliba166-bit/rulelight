import {MAX_NOTICE_SOURCE,MAX_NOTICE_SECTION} from './notice-sections.mjs';
import {baseline} from './evidence-ranker.mjs';

// Search exact, bounded source ranges. Line boundaries preserve source coordinates.
export function searchNotice(text,question){
 if(typeof text!=='string'||text.length>MAX_NOTICE_SOURCE||typeof question!=='string'||question.length>300)
  return {error:'Use a source under 250,000 characters and a question under 300 characters.',results:[]};
 if(!question.trim())return {error:'Enter a search question.',results:[]};
 const ranges=[];let start=0;
 while(start<text.length){
  let end=Math.min(start+4000,text.length);
  if(end<text.length){
   const nl=Math.max(text.lastIndexOf('\n',end-1),text.lastIndexOf('\r',end-1));
   if(nl>start+2000)end=nl+1;
   if(/[\uD800-\uDBFF]/.test(text[end-1])&&/[\uDC00-\uDFFF]/.test(text[end]))end--;
  }
  const quote=text.slice(start,end);if(quote.trim())ranges.push({start,end,text:quote});start=end;
 }
 const ranked=baseline({question},ranges,'bm25');
 return {error:null,results:ranked.filter(r=>r.score>0).slice(0,10).map(r=>({
  start:ranges[r.index].start,end:ranges[r.index].end,
  preview:ranges[r.index].text.replace(/\s+/g,' ').trim().slice(0,150),score:r.score
 }))};
}
