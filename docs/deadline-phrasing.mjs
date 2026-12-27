// Additional explicit deadline-change forms. Dates and scope remain review evidence.
import {readCalendarDate,resolveCalendarDate} from './calendar-date.mjs';
const intro=/\b(?:(?:application|submission|filing|registration|grant|petition|renewal|final|current)\s+){0,3}deadline(?:\s+(?:for\s+[^.!?\n]{2,85}?|to submit))?\s+(?:(?:has been|was|is|be|will be)\s+)?(extended|changed|moved|moves|revised)\s+from\s+/gi;
const time='(?:noon|midnight|\\d{1,2}(?::\\d{2})?\\s*[ap]\\.?m\\.?(?:\\s+(?:Eastern|Central|Mountain|Pacific)(?: Time)?)?)';
const timeBeforeDate='(?:'+time+')(?:\\s*,\\s*|\\s+(?:on\\s+)?)';
const leading=new RegExp('^(?:(?:today,?\\s+)|(?:'+timeBeforeDate+'))?','i');
const separator=new RegExp('^\\s*,?\\s*(?:(?:at|@)\\s*'+time+'\\s*)?,?\\s*to\\s*:?\\s*(?:'+timeBeforeDate+')?','i');
export function uncertainDeadlineContext(text,start,end){
 const left=text.slice(0,start),boundary=Math.max(left.lastIndexOf('\n'),left.lastIndexOf('. '),left.lastIndexOf('! '),left.lastIndexOf('? '));
 const prefix=text.slice(boundary<0?0:boundary+(left[boundary]==='\n'?1:2),start)+text.slice(start,end).split(/\bfrom\b/i)[0];
 const after=text.slice(end,end+100).split('\n')[0];
 return /\b(?:no evidence|no confirmation|no proof|deny|denies|denied|denial|rumou?r|alleged|unconfirmed|hypothetical|proposal|recommendation|false|incorrect|whether|if|unless)\b/i.test(prefix)||
  /\b(?:pending approval|pending confirmation|subject to|unless|is false|is incorrect|not confirmed|unconfirmed)\b/i.test(after);
}
// Some amendments put the replacement first and the former date in parentheses.
// Both dates must be explicit and the surrounding sentence must assert an extension.
function formerlyDeadlineTransitions(text){
 const intro=/\b(?:(?:application|submission|filing|registration|grant|petition|renewal|final|current)\s+){0,3}deadline\s+(?:has been|was|is)\s+extended\s+to\s+/gi;
 const dateLead=new RegExp('^(?:no later than\\s+|not later than\\s+)?(?:(?:'+time+')(?:\\s+(?:EST|EDT|CST|CDT|MST|MDT|PST|PDT))?\\s+(?:on\\s+)?)?','i');
 const out=[];
 for(const m of text.matchAll(intro)){
  const tail=text.slice(m.index+m[0].length),lead=dateLead.exec(tail)[0].length;
  const next=readCalendarDate(tail.slice(lead));if(!next)continue;
  const mark=/^\s*\(\s*(?:formerly|previously|originally)\s+/i.exec(tail.slice(lead+next.length));
  if(!mark)continue;
  const oldOffset=lead+next.length+mark[0].length;
  const old=readCalendarDate(tail.slice(oldOffset));if(!old)continue;
  const close=/^\s*\)/.exec(tail.slice(oldOffset+old.length));if(!close)continue;
  const oldYear=old.year||((next.year&&(old.month<next.month||old.month===next.month&&old.day<=next.day))?next.year:null);
  const nextYear=next.year||((old.year&&(old.month<next.month||old.month===next.month&&old.day<=next.day))?old.year:null);
  const a=resolveCalendarDate(old,oldYear),b=resolveCalendarDate(next,nextYear);
  if(!a||!b||b.dayNumber<=a.dayNumber)continue;
  const start=m.index,end=m.index+m[0].length+oldOffset+old.length+close[0].length;
  const left=text.slice(0,start),boundary=Math.max(left.lastIndexOf('\n'),left.lastIndexOf('. '),left.lastIndexOf('! '),left.lastIndexOf('? '));
  const contextStart=boundary<0?0:boundary+(left[boundary]==='\n'?1:2);
  if(/\b(?:if|unless|not|never|false|incorrect|claim|claims|rumou?r|unconfirmed|hypothetical|proposed|proposal|recommendation|whether)\b/i.test(text.slice(contextStart,start)))continue;
  if(uncertainDeadlineContext(text,start,end))continue;
  const after=text.slice(end,end+140),stop=after.search(/[.!?](?:\s|$)|\n/);
  if(/\b(?:unless|subject to|if|or|not confirmed|is false|is incorrect)\b/i.test(after.split(/[.!?\n]/,1)[0]))continue;
  out.push({start,end,quote:text.slice(start,end),context:text.slice(contextStart,stop<0?end+after.length:end+stop+1),
   subject:m[0].replace(/\s+(?:has been|was|is)\s+extended\s+to\s+$/i,''),
   from:a.date,to:b.date,fromYearSource:a.yearSource,toYearSource:b.yearSource,calendarDays:b.dayNumber-a.dayNumber});
  if(out.length>=40)break;
 }
 return out;
}
// Replacement-first closing dates must name the service and both dates.
function previouslyClosingTransitions(text){
 const intro=/\b(?:the\s+)?(?:applications?|registration|filing|submissions?|(?:application|registration|filing) deadline)\s+now (?:closes?|ends?) on\s+/gi;
 const out=[];
 for(const m of text.matchAll(intro)){
  const tail=text.slice(m.index+m[0].length),next=readCalendarDate(tail);if(!next)continue;
  const mark=/^\s*\(\s*(?:previously|formerly|originally)\s+/i.exec(tail.slice(next.length));if(!mark)continue;
  const offset=next.length+mark[0].length,old=readCalendarDate(tail.slice(offset));if(!old)continue;
  const close=/^\s*\)/.exec(tail.slice(offset+old.length));if(!close)continue;
  const oldYear=old.year||((next.year&&(old.month<next.month||old.month===next.month&&old.day<=next.day))?next.year:null);
  const nextYear=next.year||((old.year&&(old.month<next.month||old.month===next.month&&old.day<=next.day))?old.year:null);
  const a=resolveCalendarDate(old,oldYear),b=resolveCalendarDate(next,nextYear);
  if(!a||!b||a.date===b.date)continue;
  const start=m.index,end=start+m[0].length+offset+old.length+close[0].length;
  if(uncertainDeadlineContext(text,start,end))continue;
  const after=text.slice(end,end+140),clause=after.split(/[.!?\n]/,1)[0];
  if(/\b(?:if|unless|or|subject to|not confirmed|false|incorrect)\b/i.test(clause))continue;
  const stop=after.search(/[.!?](?:\s|$)|\n/);
  out.push({start,end,quote:text.slice(start,end),context:text.slice(start,stop<0?end+after.length:end+stop+1),
   subject:m[0].replace(/\s+now (?:closes?|ends?) on\s+$/i,''),from:a.date,to:b.date,
   fromYearSource:a.yearSource,toYearSource:b.yearSource,calendarDays:b.dayNumber-a.dayNumber});
 }
 return out;
}
export function additionalDeadlineTransitions(text){
 if(typeof text!=='string'||text.length>16000)return [];
 const found=[];
 for(const m of text.matchAll(intro)){
  if(found.length>=40)break;
  const left=text.slice(0,m.index),boundary=Math.max(left.lastIndexOf('\n'),left.lastIndexOf('. '),left.lastIndexOf('! '),left.lastIndexOf('? '));
  const startContext=boundary<0?0:boundary+ (left[boundary]==='\n'?1:2);
  const prefix=text.slice(startContext,m.index);
  if(/\b(?:if|unless|might|could|would|not|never|false|incorrect|claim|claims|rumou?r|unconfirmed|hypothetical|proposal|proposed|proposing|recommendation|recommend|whether)\b/i.test(prefix+m[0]))continue;
  if(/\bbe extended\b/i.test(m[0])&&!/\b(?:authoriz(?:e|es|ed)|order(?:s|ed)?|direct(?:s|ed)?)\b/i.test(prefix))continue;
  const offset=m.index+m[0].length,tail=text.slice(offset),lead=leading.exec(tail)[0].length;
  const from=readCalendarDate(tail.slice(lead));if(!from)continue;
  const sep=separator.exec(tail.slice(lead+from.length));if(!sep)continue;
  const toStart=lead+from.length+sep[0].length,to=readCalendarDate(tail.slice(toStart));if(!to)continue;
  const fromYear=from.year||((to.year&&(from.month<to.month||from.month===to.month&&from.day<=to.day))?to.year:null);
  const toYear=to.year||((from.year&&(from.month<to.month||from.month===to.month&&from.day<=to.day))?from.year:null);
  const a=resolveCalendarDate(from,fromYear),b=resolveCalendarDate(to,toYear);
  if(!a||!b||a.date===b.date||(m[1].toLowerCase()==='extended'&&b.dayNumber<a.dayNumber))continue;
  const start=m.index,end=offset+toStart+to.length,after=text.slice(end,end+140);
  if(uncertainDeadlineContext(text,start,end))continue;
  // A qualification can follow the date or a clock time.
  const clause=after.split(/\n|[.!?](?:\s|$)/,1)[0];
  if(/\b(?:if|unless|or|subject to|not|never|false|incorrect|untrue|unconfirmed)\b/i.test(clause)||
   /\b(?:unless|subject to|if otherwise|is false|is incorrect)\b/i.test(after.slice(0,100).split('\n')[0]))continue;
  const stop=after.search(/[.!?](?:\s|$)|\n/),contextEnd=stop<0?end+Math.min(after.length,140):end+stop+1;
  found.push({start,end,quote:text.slice(start,end),context:text.slice(startContext,contextEnd),
   subject:m[0].replace(/\s+(?:(?:has been|was|is|be|will be)\s+)?(?:extended|changed|moved|moves|revised)\s+from\s+$/i,''),
   from:a.date,to:b.date,fromYearSource:a.yearSource,toYearSource:b.yearSource,calendarDays:b.dayNumber-a.dayNumber});
 }
 return [...found,...formerlyDeadlineTransitions(text),...previouslyClosingTransitions(text)].sort((a,b)=>a.start-b.start).slice(0,40);
}
