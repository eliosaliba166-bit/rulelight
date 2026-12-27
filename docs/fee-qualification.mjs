// A nearby population price may qualify a general fee. Preserve the source
// sentence and require review before presenting the base fee as a change.
const population=/^(?:students|children|adults|residents|applicants|members|participants|pensioners|veterans|carers|families|non-residents|nonresident applicants|low-income applicants)\s+(?:pay|are charged|must pay)\s+(?:[£€]\s*\d|(?:USD|GBP|EUR|CAD|AUD|NZD)\s+\d|\$\s*\d)/i;
export function feeQualificationLinks(segments){
 const links=new Map();
 for(let i=1;i<segments.length;i++){
  const current=segments[i],previous=segments[i-1];
  // Segment IDs begin with the line number. Adjacent lines may wrap a paragraph.
  const line=s=>Number(s.id.split(':')[0]);
  if(!population.test(current.quote)||line(current)-line(previous)>1||current.blocked||previous.blocked)continue;
  if(/\b(?:fee|costs?|charge|price)\b/i.test(previous.quote)&&/[£€$]|\b(?:USD|GBP|EUR|CAD|AUD|NZD)\b/i.test(previous.quote))
   links.set(current.id,previous.quote);
 }
 return links;
}
