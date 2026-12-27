// Compare only explicit age-qualified submission exemptions for the same
// named service, population and document. Other qualifications stay in review.
const norm=s=>s.toLowerCase().replace(/^(?:the|an?)\s+/,'').replace(/\s+/g,' ').trim();
const sentence=new Intl.Segmenter('en',{granularity:'sentence'});
const forbidden=/\b(?:unless|except|only|if|may|might|not|never|subject|provided|either|both|or both|and)\b/i;
const document=/\b(?:form|proof|certificate|statement|passport|licen[cs]e|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card|id|identification)\b/i;
export function exemptionStatements(text){
 if(typeof text!=='string'||text.length>16000)return [];
 const out=[];
 for(const line of text.split('\n')){
  for(const part of sentence.segment(line)){
   const quote=part.segment.trim();if(!quote||quote.length>260)continue;
   const plain=quote.match(/^([^:]{2,100}):\s*(.+)$/),body=plain?.[2]||quote;
   const fee=body.match(/^(.+?) (under|over|aged) (\d{1,3})(?: (or younger|or older|and under|and over))? (?:are|remain) exempt from (?:the )?(?:fee|charge|payment)\.?$/i);
   if(fee&&plain){
    const [,rawPopulation,relation,number,tail]=fee,n=Number(number),scope=norm(plain[1]),population=norm(rawPopulation);
    if(n<=120&&/^[a-z][a-z0-9 -]{2,80}$/.test(scope)&&/^[a-z][a-z -]{1,80}$/.test(population)){
     let operator;if(relation.toLowerCase()==='under'&&!tail)operator='<';else if(relation.toLowerCase()==='over'&&!tail)operator='>';else if(relation.toLowerCase()==='aged'&&tail)operator=/younger|under/i.test(tail)?'<=':'>=';
     if(operator){out.push({scope,population,document:'fee',operator,age:n,quote});if(out.length>=80)return out;continue;}
    }
   }
   const m=quote.match(/^For (.+?), (students|children|applicants|residents|adults|participants|members) (under|over|aged) (\d{1,3})(?: (or younger|or older|and under|and over))? (?:are|remain) exempt from (?:submitting|providing|including) (.+?)\.?$/i);
   if(!m){
    const group=quote.match(/^For (.+?), (.+?) (?:are|remain) exempt from (?:submitting|providing|including) (.+?)\.?$/i);
    if(!group)continue;
    const scope=norm(group[1]),field=norm(group[3]);
    const groups=group[2].split(/\s+and\s+/i).map(norm);
    const people=/^(?:(?:registered|full-time|part-time|licensed|accredited) )?(?:students|children|applicants|residents|adults|participants|members|apprentices|carers|veterans|guardians|parents)$/;
    if(!/^[a-z][a-z0-9 -]{2,80}$/.test(scope)||forbidden.test(scope)||
     !/^[a-z][a-z -]{1,80}$/.test(field)||forbidden.test(field)||!document.test(field)||
     groups.length>4||new Set(groups).size!==groups.length||groups.some(g=>!people.test(g)))continue;
    out.push({scope,population:groups.sort().join(' or '),document:field,operator:null,age:null,quote});
    if(out.length>=80)return out;
    continue;
   }
   const [,rawScope,pop,relation,number,tail,rawDocument]=m,n=Number(number);
   const scope=norm(rawScope),population=norm(pop),field=norm(rawDocument);
   if(n>120||!/^[a-z][a-z0-9 -]{2,80}$/.test(scope)||forbidden.test(scope)||
    !/^[a-z][a-z -]{1,80}$/.test(field)||forbidden.test(field)||!document.test(field))continue;
   let operator;
   if(relation.toLowerCase()==='under'&&!tail)operator='<';
   else if(relation.toLowerCase()==='over'&&!tail)operator='>';
   else if(relation.toLowerCase()==='aged'&&tail)operator=/younger|under/i.test(tail)?'<=':'>=';
   else continue;
   out.push({scope,population,document:field,operator,age:n,quote});
   if(out.length>=80)return out;
  }
 }
 return out;
}
export function compareExemptionBoundaries(previous,proposed){
 const a=exemptionStatements(previous),b=exemptionStatements(proposed),out=[];
 const key=x=>JSON.stringify([x.scope,x.operator?x.population:'group list',x.document]);
 for(const old of a){
  const matches=b.filter(x=>key(x)===key(old));
  if(matches.length!==1||a.filter(x=>key(x)===key(old)).length!==1)continue;
  const next=matches[0];
  if(old.operator===next.operator&&old.age===next.age&&old.population===next.population)continue;
  out.push({scope:old.scope,population:old.population,document:old.document,
   old:{...old},next:{...next},previousBoundary:'age '+old.operator+' '+old.age,
   proposedBoundary:'age '+next.operator+' '+next.age,
   ...(!old.operator?{previousBoundary:old.population,proposedBoundary:next.population}:{}),
   changeKind:old.operator?'age':'population'});
 }
 return out;
}
