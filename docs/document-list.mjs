// Recognize an explicit service heading followed by labeled document lists.
// Each claim retains its original bullet and both headings as evidence.
export function documentListLines(lines,{normalize,validField}){
 const rows=new Map(),groups=new Map(),structure=new Set(),unsafeGroups=new Set();let service=null;
 const ambiguousBullet=(raw,field)=>/^\s{2,}[-*]/.test(raw)||
  /\b(one of|any of|any one|either|choose|select|pick|at least|sufficient|for example|such as|alternatives?|options?|one document|one item|one type|one or more|following|or|instead|rather than)\b/i.test(field);
 const documentNoun=/\b(proof|certificate|statement|passport|licen[cs]e|form|letter|photo(?:graph)?|declaration|consent|payslip|bill|agreement|evidence|card|id|permit|copy|record|document|identification)\b/i;
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();if(!line)continue;
  const explicit=line.match(/^(?:#{1,4}\s+)?Service:\s*([a-z][a-z0-9 -]{1,79})$/i);
  const markdown=line.match(/^(?:#{1,3}\s+)?([a-z][a-z0-9 -]{1,79})$/i);
  let following='';
  if(markdown){let next=i+1;while(next<lines.length&&!lines[next].trim())next++;following=lines[next]?.trim()||'';}
  const title=markdown&&/\b(renewal|permit|passport|licen[cs]e|card|badge|benefit|visa|application|registration|support)\b/i.test(markdown[1])&&/^(?:#{1,4}\s+)?(?:Required|Optional) documents:?$/i.test(following)?markdown:null;
  if(explicit||title){service={scope:normalize((explicit||title)[1]),quote:line,index:i};continue;}
  const section=line.match(/^(?:#{1,4}\s+)?(Required|Optional) documents:?$/i);
  if(!section||!service){service=null;continue;}
  const kind=section[1].toLowerCase(),found=[];let j=i+1;
  while(j<lines.length&&!lines[j].trim())j++;
  for(;j<lines.length;j++){
   const bullet=lines[j].trim().match(/^[-*]\s+(.+?)\.?$/);
   if(!bullet)break;
   groups.set(j,service.index);
   const field=bullet[1].replace(/^(?:an?|the)\s+/i,'');
   if(ambiguousBullet(lines[j],field))unsafeGroups.add(service.index);
   if(!validField(field)||!documentNoun.test(field)||!/^[a-z][a-z0-9 -]{1,70}$/i.test(field)||/^(?:contact|visit|send|provide|submit|bring|check|see|use|include|ensure|please|read)\b/i.test(field))continue;
   found.push([j,{scope:service.scope,field:normalize(field),kind,quote:lines[j].trim(),contextQuote:line,scopeQuote:service.quote}]);
  }
  if(found.length&&!unsafeGroups.has(service.index)){structure.add(service.index);structure.add(i);for(const [index,claim] of found)rows.set(index,{claim,group:service.index});}
  i=j-1;
 }
 // Explicit natural-language leads often introduce a list without a separate
 // service heading. Keep the lead as evidence and leave alternatives for review.
 for(let i=0;i<lines.length;i++){
  const lead=lines[i].trim();
  const renew=lead.match(/^To renew your ([a-z][a-z0-9 -]{1,65}),? you[’']ll need:$/i);
  const apply=lead.match(/^To apply for (?:an? |your )?([a-z][a-z0-9 -]{1,65}), you[’']ll need:$/i);
  const match=renew||apply;
  if(!match||!validField(match[1]))continue;
  const scope=normalize(match[1])+(renew?' renewal':'');
  let j=i+1;while(j<lines.length&&!lines[j].trim())j++;
  const found=[];
  for(;j<lines.length;j++){
   const bullet=lines[j].trim().match(/^[-*]\s+(.+?)\.?$/);
   if(!bullet)break;
   groups.set(j,i);
   const field=bullet[1].replace(/^(?:an?|the|your)\s+/i,'');
   if(ambiguousBullet(lines[j],field))unsafeGroups.add(i);
   if(!validField(field)||!documentNoun.test(field)||!/^[a-z][a-z0-9 -]{1,70}$/i.test(field)||/^(?:contact|visit|send|provide|submit|bring|check|see|use|include|ensure|please|read)\b/i.test(field))continue;
   found.push([j,{scope,field:normalize(field),kind:'required',quote:lines[j].trim(),contextQuote:lead,scopeQuote:lead}]);
  }
  if(found.length&&!unsafeGroups.has(i)){structure.add(i);for(const [index,claim] of found)rows.set(index,{claim,group:i});}
  i=j-1;
 }
 return {rows,groups,structure,unsafeGroups};
}
