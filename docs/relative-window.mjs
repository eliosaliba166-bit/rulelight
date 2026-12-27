import {sourceSegments} from './core.mjs';
// Compare a stated duration only when the complete sentence differs solely in
// its number. This is a review prompt, with no inferred calendar deadline.
export function relativeWindowStatements(text,version='new'){
 if(typeof text!=='string'||text.length>16000)return [];
 const out=[];
 for(const segment of sourceSegments(text,version)){
  if(segment.blocked)continue;
  const quote=segment.quote;
  const m=quote.match(/^([A-Za-z][A-Za-z ’'-]{2,75}?) (?:will expire|expires|is valid for|remains valid for|will be valid for) ([1-9]\d{0,3}) (?:(calendar|business|working) )?days? (after|from|following) ([A-Za-z][A-Za-z ’'-]{2,139})\.?$/i);
  if(!m)continue;
  const subject=m[1],anchor=m[5],safeAnchor=anchor.replace(/\bthe date when\b/ig,'the date');
  const unsafe=/\b(?:if|unless|except|only|may|might|could|would|not|never|between|provided|subject|depending|or|and|when|whether|hypothetical)\b/i;
  if(unsafe.test(subject)||unsafe.test(safeAnchor)||/^(?:it|this|that|they|these|those)\b/i.test(subject))continue;
  const value=Number(m[2]);if(value>3650)continue;
  const key=quote.toLowerCase().replace(/\s+/g,' ').replace(/\b[1-9]\d{0,3} (?=(?:(?:calendar|business|working) )?days?\b)/,'# ');
  out.push({quote,value,unit:(m[3]?m[3].toLowerCase()+' ':'')+'day',anchor:m[4]+' '+anchor,key});
  if(out.length>=80)break;
 }
 return out;
}
export function compareRelativeWindows(previous,proposed){
 const a=relativeWindowStatements(previous,'old'),b=relativeWindowStatements(proposed,'new'),out=[];
 for(const old of a){
  if(a.filter(x=>x.key===old.key).length!==1)continue;
  const matches=b.filter(x=>x.key===old.key);if(matches.length!==1||matches[0].value===old.value)continue;
  const next=matches[0],clean=({key,...rest})=>rest;
  out.push({old:clean(old),next:clean(next)});
 }
 return out;
}
