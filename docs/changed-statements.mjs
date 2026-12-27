import {sourceSegments} from './core.mjs';

const norm=s=>String(s).toLocaleLowerCase().replace(/[\p{P}\p{S}\s]+/gu,' ').trim();
const tokens=s=>new Set((norm(s).match(/[\p{L}\p{N}]+/gu)||[]));
const overlap=(a,b)=>{const x=tokens(a),y=tokens(b);if(!x.size||!y.size)return 0;let n=0;for(const t of x)if(y.has(t))n++;return n/Math.max(x.size,y.size);};
const amount=s=>s.match(/(?:[$£€]\s?\d[\d,]*(?:\.\d+)?|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|GBP|EUR|dollars?|pounds?|euros?)\b)/giu)||[];
const date=s=>s.match(/\b(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|\d{4}-\d{2}-\d{2}|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?)\b/giu)||[];
const modal=s=>s.match(/\b(?:must|should|may|can|need to|needs to|usually|only|cannot|required|recommended)\b/giu)||[];
const threshold=s=>s.match(/\b(?:ages?\s+\d+|\d+\s*(?:years? old|people|persons?|applicants?|documents?)|(?:over|under|at least|at most|more than|less than)\s+\d+)\b/giu)||[];
const condition=s=>s.match(/\b(?:if|unless|except|only|usually|provided)\b/giu)||[];
function features(old,next){const out=[];for(const [name,fn] of [['amount',amount],['date',date],['modal',modal],['number-threshold',threshold]]){const a=fn(old||''),b=fn(next||'');if(JSON.stringify(a)!==JSON.stringify(b))out.push(name);}
 const a=condition(old||'').map(x=>x.toLowerCase()),b=condition(next||'').map(x=>x.toLowerCase());if(a.length&&!b.length)out.push('condition-removed');if(b.length&&!a.length)out.push('condition-added');if(!out.length)out.push('wording');return out;}
const priority=fs=>Math.max(...fs.map(f=>({amount:6,date:5,modal:4,'number-threshold':3,'condition-removed':2,'condition-added':2,wording:1}[f]||1)));
export function alignChangedStatements(oldText,nextText){
 const old=sourceSegments(oldText,'old').map((x,i)=>({...x,start:oldText.indexOf(x.quote, i?oldText.indexOf(oldText.slice(0,0)):0)}));
 const next=sourceSegments(nextText,'new');
 // Resolve exact offsets in source order, preserving repeated quotes.
 for(const [arr,text] of [[old,oldText],[next,nextText]]){let cursor=0;for(const x of arr){let at=text.indexOf(x.quote,cursor);if(at<0)at=text.indexOf(x.quote);x.start=at;x.end=at+x.quote.length;cursor=x.end;}}
 const used=new Set(),pairs=[],matchedOld=new Set();
 for(const a of old){const i=next.findIndex((b,j)=>!used.has(j)&&norm(a.quote)===norm(b.quote));if(i>=0){used.add(i);matchedOld.add(a);}}
 for(const a of old){if(matchedOld.has(a))continue;let best=-1,score=0;for(let i=0;i<next.length;i++){if(used.has(i))continue;const sc=overlap(a.quote,next[i].quote);if(sc>score){score=sc;best=i;}}if(best>=0&&score>=.3){used.add(best);pairs.push([a,next[best],score]);}else pairs.push([a,null,score]);}
 for(let i=0;i<next.length;i++)if(!used.has(i))pairs.push([null,next[i],0]);
 return pairs.filter(([a,b])=>a||b).map(([a,b],i)=>{const fs=features(a?.quote,b?.quote);let kind=!a?'added':!b?'removed':fs.length===1&&fs[0]==='wording'?'wording':'changed';return {id:`statement-${i+1}`,kind,old:a?{quote:a.quote,start:a.start,end:a.end}:null,next:b?{quote:b.quote,start:b.start,end:b.end}:null,features:fs,priority:priority(fs)};}).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
