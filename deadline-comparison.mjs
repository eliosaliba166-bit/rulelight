// Reviewer-selected, explicit calendar deadlines from two notices.
import {deadlineTransitions} from './deadline-transitions.mjs';
import {uncertainDeadlineContext} from './deadline-phrasing.mjs';
import {deadlineScopeConflict} from './deadline-scope.mjs';
import {readCalendarDate,resolveCalendarDate} from './calendar-date.mjs';
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const week=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const monthNames=[...months,...months.map(m=>m.slice(0,3)+'\\.'),'Sept\\.'].join('|');
const dayNames=week.join('|');
const monthFirst=new RegExp('^(?:('+dayNames+'),?\\s+)?('+monthNames+')\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})\\b','i');
const dayFirst=new RegExp('^(?:('+dayNames+'),?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?('+monthNames+'),?\\s+(\\d{4})\\b','i');
function parseDate(text){
 let m=monthFirst.exec(text),monthText,day,year,weekday,length;
 if(m){[,weekday,monthText,day,year]=m;length=m[0].length;}
 else if((m=dayFirst.exec(text))){[,weekday,day,monthText,year]=m;length=m[0].length;}
 else{
  const iso=/^(\d{4})-(\d{2})-(\d{2})\b/.exec(text);if(!iso)return null;
  year=iso[1];monthText=months[Number(iso[2])-1];day=iso[3];length=iso[0].length;
 }
 const month=months.findIndex(x=>x.slice(0,3).toLowerCase()===String(monthText).slice(0,3).toLowerCase());
 day=Number(day);year=Number(year);
 if(year<1900||year>2100)return null;
 const stamp=Date.UTC(year,month,day),d=new Date(stamp);
 if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month||d.getUTCDate()!==day)return null;
 if(weekday&&weekday.toLowerCase()!==week[d.getUTCDay()].toLowerCase())return null;
 return {date:d.toISOString().slice(0,10),dayNumber:stamp/86400000,length};
}
function context(text,start,end){
 let a=text.lastIndexOf('\n',start-1)+1;
 if(/^\s*Deadline:/i.test(text.slice(a,end))&&a>0){
  const preceding=text.lastIndexOf('\n',a-2)+1;
  if(a-preceding<=161)a=preceding;
 }
 const tail=text.slice(end).search(/[.!?](?:\s|$)|\n/);
 const b=tail<0?text.length:end+tail+1;
 return {start:a,end:b,quote:text.slice(a,b)};
}
export function deadlineCandidates(text,{includeYearless=false}={}){
 if(typeof text!=='string'||text.length>16000)return [];
 const found=[];
 const add=(start,end,date,prior=null)=>{
  const c=context(text,start,end);
  if(uncertainDeadlineContext(text,start,end))return;
  // Conditional or hypothetical language requires manual review.
  if(/\b(?:if|unless|might|could|proposed|proposing|hypothetical|not|never|except|subject to)\b/i.test(c.quote))return;
  if(found.some(x=>x.start===start&&x.end===end))return;
  found.push({id:start+':'+end,start,end,line:text.slice(0,start).split('\n').length,
   quote:text.slice(start,end),context:c.quote,date:date.date,dayNumber:date.dayNumber,statedPrior:prior,
   ...(date.partial?{partial:date.partial,yearSource:'year required'}:{})});
 };
 const readAt=tail=>{
  const full=parseDate(tail);if(full||!includeYearless)return full;
  const d=readCalendarDate(tail);
  if(!d||d.year||!resolveCalendarDate({...d,weekday:null},2000))return null;
  return {length:d.length,date:'--'+String(d.month+1).padStart(2,'0')+'-'+String(d.day).padStart(2,'0'),
   dayNumber:null,partial:{month:d.month,day:d.day,weekday:d.weekday||null}};
 };
 const intro=/\b(?:(?:(?:application|filing|registration|submission|petition|renewal|enrollment|grant|first|second|final)\s+)?deadline\s+(?:is now|is|was|will be|remains|has been extended to)|applications?\s+(?:ends?|ended|closes?|closed)|open for registrations until|applications?\s+must be received(?: by [A-Za-z ]{1,30}, in their entirety,)?\s+by no later than)\s+(?:(?:on|until)\s+)?(?:\d{1,2}(?::\d{2})?\s*[ap]\.?m\.?\s+on\s+)?/gi;
 for(const m of text.matchAll(intro)){
  const d=readAt(text.slice(m.index+m[0].length));if(!d)continue;
  const end=m.index+m[0].length+d.length;add(m.index,end,d);
  if(found.length>=80)break;
 }
 // Labelled schedules often put the deadline on a separate line.
 const label=/^\s*Deadline:\s*/gim;
 for(const m of text.matchAll(label)){
  const d=readAt(text.slice(m.index+m[0].length));if(!d)continue;
  add(m.index,m.index+m[0].length+d.length,d);
 }
 for(const t of deadlineTransitions(text)){
  // The comparison panel requires a stated proposed year. The separate
  // transition panel can still show a clearly labelled shared-year inference.
  if(t.toYearSource!=='stated')continue;
  const d=parseDate(t.to.slice(0,4)==='0000'?'':months[Number(t.to.slice(5,7))-1]+' '+Number(t.to.slice(8))+' '+t.to.slice(0,4));
  if(d)add(t.start,t.end,d,t.from);
 }
 return found.sort((a,b)=>a.start-b.start).slice(0,80);
}
export function compareDeadlines(notices,selection){
 if(selection?.confirmed!==true||typeof selection.scope!=='string'||selection.scope.trim().length<3||selection.scope.length>160)return null;
 let previous=deadlineCandidates(notices?.previous,{includeYearless:true}).find(c=>c.id===selection.previous);
 let proposed=deadlineCandidates(notices?.proposed,{includeYearless:true}).find(c=>c.id===selection.proposed);
 if(!previous||!proposed||deadlineScopeConflict(notices,previous,proposed))return null;
 const years={};
 const resolve=(c,side)=>{
  if(!c.partial)return c;
  const raw=selection.years?.[side],year=Number(raw);
  if(!/^\d{4}$/.test(String(raw??'')))return null;
  const date=resolveCalendarDate(c.partial,year);if(!date)return null;
  years[side]=year;
  return {...c,date:date.date,dayNumber:date.dayNumber,yearSource:'reviewer-declared'};
 };
 previous=resolve(previous,'previous');proposed=resolve(proposed,'proposed');
 if(!previous||!proposed||proposed.statedPrior&&proposed.statedPrior!==previous.date)return null;
 return {scope:selection.scope.trim(),confirmed:true,...(Object.keys(years).length?{years}:{}),previous,proposed,
  calendarDays:proposed.dayNumber-previous.dayNumber,timeComparison:'unresolved'};
}
export function restoreDeadlineComparison(record,notices){
 if(!record?.confirmed||!record.previous||!record.proposed)return null;
 const rebuilt=compareDeadlines(notices,{scope:record.scope,confirmed:true,years:record.years,
  previous:record.previous.id,proposed:record.proposed.id});
 return rebuilt&&JSON.stringify(rebuilt)===JSON.stringify(record)?rebuilt:null;
}
