// Explicit registration-window wording only. Candidates are never policy findings.
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const monthPattern=[...months,...months.map(m=>m.slice(0,3)+'\\.'), 'Sept\\.'].join('|');
const weekday='(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)';
const timePattern='(?:noon|midnight|(?:1[0-2]|[1-9])(?::[0-5]\\d)?\\s*(?:a\\.?m\\.?|p\\.?m\\.?))';
const zonePattern='(?:Eastern|Central|Mountain|Pacific)(?: Standard| Daylight)?(?: Time)?|UTC|GMT|EST|EDT|CST|CDT|MST|MDT|PST|PDT';
const datePattern='(?:(?<weekday>'+weekday+')[,]?\\s+)?(?:(?<monthFirst>'+monthPattern+')\\s+(?<dayAfter>\\d{1,2})(?:,?\\s+(?<yearAfter>\\d{4}))?|(?<dayBefore>\\d{1,2})\\s+(?<monthLast>'+monthPattern+')(?:\\s+(?<yearBefore>\\d{4}))?)';
const when='(?:(?:at\\s+)?('+timePattern+')(?:\\s+('+zonePattern+'))?\\s+on\\s+|(?:on\\s+)?)'+datePattern;
const patterns=[
 ['open',new RegExp('\\b(?:open(?:s|ed)?|opening)\\s+'+when+'\\b','gi')],
 ['close',new RegExp('\\b(?:run(?:s)? through|running through|ran through|clos(?:e|es|ed|ing)|extend(?:s|ed)? through|open for registrations until|deadline (?:is now|is|was|will be|has been extended to)|deadline for [^.!?\\n]{2,160}? has been extended to)\\s+'+when+'\\b','gi')]
];
function parseDate(month,day,year,week){
 const clean=String(month).replace(/\.$/,'').toLowerCase();
 const m=months.findIndex(x=>x.toLowerCase()===clean||x.slice(0,3).toLowerCase()===clean||(clean==='sept'&&x==='September'));
 const d=Number(day),y=year?Number(year):2000;
 if(m<0||!Number.isInteger(y)||y<1900||y>2100)return null;
 const stamp=Date.UTC(y,m,d),date=new Date(stamp);
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m||date.getUTCDate()!==d)return null;
 const suffix=String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');
 const dayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const weekdayMatches=year&&week?dayNames[date.getUTCDay()].toLowerCase()===week.toLowerCase():null;
 return {iso:(year?String(y):'-')+'-'+suffix,dayNumber:year?stamp/86400000:null,year:year?y:null,weekdayMatches};
}
function sentenceAt(text,start,end){
 // Keep source context visible, including negations and qualifications.
 const left=Math.max(text.lastIndexOf('\n',start-1),text.lastIndexOf('. ',start-1),text.lastIndexOf('! ',start-1),text.lastIndexOf('? ',start-1));
 const tail=text.slice(end).search(/(?:[.!?](?:\s|$)|\n)/);
 const a=left<0?0:left+(text[left]==='\n'?1:2),b=tail<0?text.length:end+tail+(text[end+tail]==='\n'?0:1);
 return {start:a,end:b,quote:text.slice(a,b)};
}
const auxiliaries='(?:will|would|is|was|has|been|now|originally|initially|scheduled|to)';
const direct=new RegExp('\\bregistration(?:\\s+(?:period|window|round|cycle|process))?\\s+(?:'+auxiliaries+'\\s+)*$','i');
const coordination=new RegExp('\\band\\s+(?:'+auxiliaries+'\\s+)*$','i');
const auxiliaryTail=new RegExp('^\\s*(?:'+auxiliaries+'\\s+)*$','i');
function registrationContext(text,context,start){
 const prefix=text.slice(context.start,start);
 if(/\b(?:not|never|no longer|won't|doesn't|didn't)\s+(?:(?:be|now|yet|currently|actually)\s+)*$/i.test(prefix))return false;
 if(direct.test(prefix))return true;
 if(/\bregistration for [^.!?\n]{2,160}\s+(?:will|is|was)\s+(?:now\s+)?$/i.test(prefix)&&
    !/\b(?:help desk|office|support|website|portal|telephone)\b/i.test(prefix))return true;
 if(/^open for registrations until\b/i.test(text.slice(start)))return true;
 // Coordinated endpoints can share the registration subject in one sentence.
 if(/\bregistration(?:\s+(?:period|window|round|cycle))?\s+(?:will|opens?|opened|is|was|starts?|begins?)\b/i.test(prefix)&&coordination.test(prefix))return true;
 // A short pronoun-led continuation needs an immediately preceding
 // registration sentence. Other subjects remain outside this grammar.
 if(/^\s*it\s+/i.test(prefix)&&auxiliaryTail.test(prefix.replace(/^\s*it\s+/i,''))){
  const before=text.slice(Math.max(0,context.start-220),context.start);
  const previous=before.replace(/[.!?]\s*$/,'').split(/[.!?]\s+|\n/).at(-1)||'';
  return /\bregistration(?:\s+(?:period|window|round|cycle))?\b/i.test(previous);
 }
 // Explicit editorial omissions in short source excerpts require a
 // registration heading. The reviewer still checks the complete source.
 if(/\[(?:…|\.{3})\]/.test(prefix)){
  const tail=prefix.split(/\[(?:…|\.{3})\]/).at(-1);
  const heading=text.slice(0,context.start).trim().split('\n').at(-1)||'';
  return (auxiliaryTail.test(tail)||(/\b(?:open(?:s|ed)?|will open)\b/i.test(tail)&&coordination.test(tail)))&&
   /^#{1,6}\s+.*\bregistration\b/i.test(heading);
 }
 return false;
}
export function registrationCandidates(text){
 if(typeof text!=='string'||text.length>16000)return [];
 const found=[];
 for(const [role,pattern] of patterns){
  pattern.lastIndex=0;
  for(const match of text.matchAll(pattern)){
   const [,time,zone]=match,g=match.groups;
   const month=g.monthFirst||g.monthLast,day=g.dayAfter||g.dayBefore,year=g.yearAfter||g.yearBefore;
   const date=parseDate(month,day,year,g.weekday);
   if(!date)continue;
   const start=match.index,end=start+match[0].length,context=sentenceAt(text,start,end);
   if(!registrationContext(text,context,start))continue;
   found.push({id:role+':'+start+':'+end,role,start,end,line:text.slice(0,start).split('\n').length,quote:match[0],context,
    date:date.iso,dayNumber:date.dayNumber,year:date.year,weekday:g.weekday||null,weekdayMatches:date.weekdayMatches,
    ...(!date.year?{sourceMonth:month,sourceDay:day}:{}),
    time:time||null,zone:zone||null});
   if(found.length>=80)return found.sort((a,b)=>a.start-b.start);
  }
 }
 // An explicit extension states the new closing date in the proposed notice.
 // Keep the full transition as context. The previous notice still supplies its
 // own independently selected endpoint for a comparison.
 const transition=/\bregistration (?:deadline|closing date) (?:has been |was |is )?extended from ([^\n;]{3,45}?) to ([^\n;]{3,45}?)(?=[.!?](?:\s|$)|\n|$)/gi;
 const exactDate=new RegExp('^'+datePattern+'$','i');
 for(const m of text.matchAll(transition)){
  if(found.length>=80)break;
  const from=exactDate.exec(m[1].trim()),to=exactDate.exec(m[2].trim());
  if(!from||!to)continue;
  const parse=g=>parseDate(g.monthFirst||g.monthLast,g.dayAfter||g.dayBefore,g.yearAfter||g.yearBefore,g.weekday);
  const prior=parse(from.groups),date=parse(to.groups);if(!prior||!date||prior.weekdayMatches===false||date.weekdayMatches===false)continue;
  const start=m.index,end=start+m[0].length,context=sentenceAt(text,start,end);
  if(!/^(?:The )?registration (?:deadline|closing date) /i.test(context.quote.trim()))continue;
  if(found.some(c=>c.start===start&&c.end===end))continue;
  found.push({id:'close:'+start+':'+end,role:'close',start,end,line:text.slice(0,start).split('\n').length,
   quote:m[0],context,date:date.iso,dayNumber:date.dayNumber,year:date.year,weekday:to.groups.weekday||null,
   weekdayMatches:date.weekdayMatches,...(!date.year?{sourceMonth:to.groups.monthFirst||to.groups.monthLast,sourceDay:to.groups.dayAfter||to.groups.dayBefore}:{}),
   time:null,zone:null,statedPriorDate:prior.iso});
 }
 return found.sort((a,b)=>a.start-b.start);
}
export function compareRegistrationWindows(notices,selection){
 if(!selection||selection.confirmed!==true||typeof selection.scope!=='string'||selection.scope.trim().length<3||selection.scope.length>160)return null;
 const lists={previous:registrationCandidates(notices?.previous),proposed:registrationCandidates(notices?.proposed)};
 const result={scope:selection.scope.trim(),confirmed:true,years:{},events:{}};
 for(const role of ['open','close']){
  const ids=selection[role];if(!ids)continue;
  let previous=lists.previous.find(c=>c.id===ids.previous&&c.role===role);
  let proposed=lists.proposed.find(c=>c.id===ids.proposed&&c.role===role);
  if(!previous||!proposed)return null;
  if(proposed.statedPriorDate&&!(proposed.statedPriorDate.startsWith('-')?
    previous.date.endsWith(proposed.statedPriorDate.slice(1)):previous.date===proposed.statedPriorDate))return null;
  for(const [side,c] of [['previous',previous],['proposed',proposed]]){
   if(c.year){if(c.weekdayMatches===false)return null;continue;}
   const year=Number(selection.years?.[role]?.[side]);
   if(!Number.isInteger(year)||year<1900||year>2100)return null;
   const date=parseDate(c.sourceMonth,c.sourceDay,year,c.weekday);if(!date||date.weekdayMatches===false)return null;
   if(!result.years[role])result.years[role]={};
   result.years[role][side]=year;
   const resolved={...c,date:date.iso,dayNumber:date.dayNumber,weekdayMatches:date.weekdayMatches,yearSource:'reviewer-declared'};
   if(side==='previous')previous=resolved;else proposed=resolved;
  }
  const sameZone=!!previous.zone&&!!proposed.zone&&previous.zone.toLowerCase()===proposed.zone.toLowerCase();
  const sameTime=sameZone&&!!previous.time&&!!proposed.time&&previous.time.toLowerCase()===proposed.time.toLowerCase();
  result.events[role]={previous,proposed,calendarDays:proposed.dayNumber-previous.dayNumber,
   timeComparison:sameTime?'same wording':sameZone&&previous.time&&proposed.time?'different wording':'unresolved'};
 }
 return Object.keys(result.events).length?result:null;
}
// Restore by rebuilding from source, ignoring any stored computed values.
export function restoreRegistrationWindow(record,notices){
 if(!record?.confirmed||!record.events)return null;
 const selection={confirmed:true,scope:record.scope,years:record.years};
 for(const role of ['open','close']){
  const pair=record.events[role];if(!pair)continue;
  if(!pair.previous||!pair.proposed)return null;
  selection[role]={previous:pair.previous.id,proposed:pair.proposed.id};
 }
 const rebuilt=compareRegistrationWindows(notices,selection);
 return rebuilt&&JSON.stringify(rebuilt)===JSON.stringify(record)?rebuilt:null;
}
