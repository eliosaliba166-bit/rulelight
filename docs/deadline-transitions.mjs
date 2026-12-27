// Extract a single notice's explicit deadline transition for human review.
// Dates inferred from a shared year remain marked as such.
import {additionalDeadlineTransitions,uncertainDeadlineContext} from './deadline-phrasing.mjs';
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthPattern=months.flatMap(m=>[m,m.slice(0,3)+'\\.']).join('|')+'|Sept\\.';
const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const datePattern=new RegExp('^(?:(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),?\\s+)?('+monthPattern+')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)(?:(?:,\\s*|\\s+)(\\d{4}))?','i');
const separator=/^\s*,?\s*(?:at\s+\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?(?:\s+(?:Eastern|Central|Mountain|Pacific)(?: Time)?)?)?\s*,?\s*to\s+(?:the new deadline of\s+)?/i;
function readDate(text){
 const match=datePattern.exec(text);if(!match)return null;
 const month=months.findIndex(m=>m.slice(0,3).toLowerCase()===match[2].slice(0,3).toLowerCase());
 return {length:match[0].length,month,day:Number(match[3]),year:match[4]?Number(match[4]):null,weekday:match[1]||null};
}
function resolveDate(d,year){
 if(!Number.isInteger(year)||year<1900||year>2100||d.month<0)return null;
 const stamp=Date.UTC(year,d.month,d.day),date=new Date(stamp);
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==d.month||date.getUTCDate()!==d.day)return null;
 if(d.weekday&&weekdays[date.getUTCDay()].toLowerCase()!==d.weekday.toLowerCase())return null;
 return {iso:date.toISOString().slice(0,10),dayNumber:stamp/86400000,yearSource:d.year?'stated':'shared-year inference'};
}
function strictDeadlineTransitions(text){
 if(typeof text!=='string'||text.length>16000)return [];
 const intro=/(?:^|\n|[.!?]\s+)([A-Za-z][^\n.!?]{0,160}?\bdeadline(?:\s+for\s+[^\n.!?]{1,100}?)?)\s+has been extended from\s+/gi;
 const found=[];
 for(const m of text.matchAll(intro)){
  if(found.length>=40)break;
  const subject=m[1];
  if(/\b(?:if|unless|not|never|claim|false|incorrect|whether|may|might|could|proposed|proposing|would)\b/i.test(subject))continue;
  const tail=text.slice(m.index+m[0].length),from=readDate(tail);if(!from)continue;
  const sep=separator.exec(tail.slice(from.length));if(!sep)continue;
  const toOffset=from.length+sep[0].length,to=readDate(tail.slice(toOffset));if(!to)continue;
  const remainder=tail.slice(toOffset+to.length).split(/[.!?\n]/,1)[0];
  if(/^\s*\d/.test(remainder)||/\b(?:unless|if|or|subject to)\b/i.test(remainder))continue;
  if(/\b(?:unless|subject to|is false|is incorrect)\b/i.test(tail.slice(toOffset+to.length,toOffset+to.length+100).split('\n')[0]))continue;
  // A missing earlier year is shared only when the month/day order permits it.
  const shared=!from.year&&to.year&&(from.month<to.month||from.month===to.month&&from.day<=to.day)?to.year:null;
  const a=resolveDate(from,from.year||shared),b=resolveDate(to,to.year);
  if(!a||!b||b.dayNumber<=a.dayNumber)continue;
  const start=m.index+m[0].indexOf(subject),end=m.index+m[0].length+toOffset+to.length;
  const after=text.slice(end,end+180),stop=after.search(/[.!?](?:\s|$)|\n/);
  const contextEnd=stop<0?Math.min(text.length,end+180):end+stop+1;
  found.push({start,end,quote:text.slice(start,end),context:text.slice(start,contextEnd),subject,from:a.iso,to:b.iso,
   fromYearSource:a.yearSource,toYearSource:b.yearSource,calendarDays:b.dayNumber-a.dayNumber});
 }
 return found;
}
export function deadlineTransitions(text){
 const found=strictDeadlineTransitions(text);
 for(const candidate of additionalDeadlineTransitions(text)){
  if(found.length>=40)break;
  if(!found.some(x=>x.from===candidate.from&&x.to===candidate.to&&x.start<candidate.end&&candidate.start<x.end))
   found.push(candidate);
 }
 return found.filter(c=>!uncertainDeadlineContext(text,c.start,c.end)).sort((a,b)=>a.start-b.start);
}
