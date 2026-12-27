// Detect explicit scope conflicts even after a reviewer checks the confirmation.
// Missing or ambiguous labels still require human review.
const seasons={spring:'spring',summer:'summer',autumn:'autumn',fall:'autumn',winter:'winter'};
export function deadlineScopeHints(text,candidate){
 if(typeof text!=='string'||!candidate||!Number.isInteger(candidate.start))return {};
 const before=text.slice(0,candidate.start).split('\n'),headings=[];
 for(const line of before){const m=line.match(/^(#{1,6})\s+(.+)$/);if(!m)continue;
  headings.length=Math.min(headings.length,m[1].length-1);headings[m[1].length-1]=m[2];}
 const source=[...headings.filter(Boolean),candidate.context||''].join('\n');
 const found={};
 const put=(key,value)=>{(found[key]??=new Set()).add(value.toLowerCase().trim().replace(/\s+/g,' '));};
 for(const m of source.matchAll(/\b(spring|summer|autumn|fall|winter)(?:\s+20\d{2})?\s+(?:cohort|intake|term|round)\b|\b(?:cohort|intake|term)\s*[:–-]?\s*(spring|summer|autumn|fall|winter)\b/gi))
  put('season',seasons[(m[1]||m[2]).toLowerCase()]);
 for(const m of source.matchAll(/\b(?:cohort|round|cycle)\s*[:#–-]?\s*(\d{1,4})\b/gi))put('cycle',m[1]);
 for(const m of source.matchAll(/\b(?:FY|fiscal year|academic year)\s*(20\d{2})\b/gi))put('year',m[1]);
 for(const m of source.matchAll(/(?:^|\n)\s*(service|program)\s*:\s*([a-z][a-z0-9 -]{2,70})(?=\n|$)/gi))
  put(m[1].toLowerCase(),m[2]);
 return Object.fromEntries(Object.entries(found).map(([k,v])=>[k,[...v].sort()]));
}
export function deadlineScopeConflict(notices,previous,proposed){
 const a=deadlineScopeHints(notices?.previous,previous),b=deadlineScopeHints(notices?.proposed,proposed);
 return Object.keys(a).some(k=>b[k]&&(a[k].length!==1||b[k].length!==1||a[k][0]!==b[k][0]));
}
