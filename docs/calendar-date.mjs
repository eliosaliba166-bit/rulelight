const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const week=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const names=[...months,...months.map(m=>m.slice(0,3)+'\\.'),'Sept\\.'].join('|');
const first=new RegExp('^(?:('+week.join('|')+'),?\\s+)?('+names+')\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b','i');
const last=new RegExp('^(?:('+week.join('|')+'),?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?('+names+')(?:,?\\s+(\\d{4}))?\\b','i');
export function readCalendarDate(text){
 let m=first.exec(text),monthText,day,year,weekday,length;
 if(m){[,weekday,monthText,day,year]=m;length=m[0].length;}
 else if((m=last.exec(text))){[,weekday,day,monthText,year]=m;length=m[0].length;}
 else{
  const iso=/^(\d{4})-(\d{2})-(\d{2})\b/.exec(text);if(!iso)return null;
  year=iso[1];monthText=months[Number(iso[2])-1];day=iso[3];length=iso[0].length;
 }
 const month=months.findIndex(x=>x.slice(0,3).toLowerCase()===String(monthText).slice(0,3).toLowerCase());
 if(month<0)return null;
 return {length,month,day:Number(day),year:year?Number(year):null,weekday:weekday||null};
}
export function resolveCalendarDate(d,year=d?.year){
 if(!d||!Number.isInteger(year)||year<1900||year>2100)return null;
 const stamp=Date.UTC(year,d.month,d.day),date=new Date(stamp);
 if(date.getUTCFullYear()!==year||date.getUTCMonth()!==d.month||date.getUTCDate()!==d.day)return null;
 if(d.weekday&&week[date.getUTCDay()].toLowerCase()!==d.weekday.toLowerCase())return null;
 return {date:date.toISOString().slice(0,10),dayNumber:stamp/86400000,yearSource:d.year?'stated':'shared-year inference'};
}
