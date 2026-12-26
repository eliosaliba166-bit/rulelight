// Read-only evidence packets for explicit pipe-delimited GBP fee schedules.
// No cell establishes applicability or creates a finding.
const markers=s=>[...new Set([...s.matchAll(/\*{1,3}/g)].map(m=>m[0]))];
const key=s=>s.toLowerCase().replace(/\*+$/,'').trim().replace(/\s+/g,' ');
const channels=new Set(['postal','online','premium service','fast track','fast track collect',
 'apply online','apply by paper form','apply by post','paper','post','in person','counter','telephone']);
export function readFeeSchedule(text){
 const empty=reason=>({cells:[],withheld:[],issues:[reason]});
 if(typeof text!=='string'||text.length>16000)return empty('Invalid notice.');
 let offset=0;
 const lines=text.split('\n').map((raw,i)=>{const quote=raw.trim(),start=offset+raw.indexOf(quote);offset+=raw.length+1;
  return {line:i+1,quote,start,end:start+quote.length};});
 const headers=lines.filter(l=>/^(?:passport type|service|application type|fees category|scope)\s*\|/i.test(l.quote));
 if(headers.length!==1)return empty('A single explicit fee table is required.');
 const header=headers[0],at=header.line-1,split=s=>s.split('|').map(v=>v.trim()),columns=split(header.quote);
 if(columns.length<2||columns.length>9||columns.slice(1).some(c=>!channels.has(key(c)))||
  new Set(columns.slice(1).map(key)).size!==columns.length-1)return empty('Ambiguous fee columns.');
 const notes=new Map(),issues=[],withheld=[],cells=[],all=[];
 const headingPath=[];
 for(const l of lines.slice(0,at)){
  const m=l.quote.match(/^(#{1,6})\s+/);if(!m)continue;
  while(headingPath.length&&headingPath.at(-1).level>=m[1].length)headingPath.pop();
  headingPath.push({...l,level:m[1].length});
 }
 const heading=headingPath.at(-1)||null;
 const rows=[];let cursor=at+1;
 while(cursor<lines.length){
  const row=lines[cursor];
  if(!row.quote&&!rows.length){cursor++;continue;}
  if(!row.quote.includes('|')||/^#{1,6}\s/.test(row.quote))break;
  rows.push(row);cursor++;
 }
 while(cursor<lines.length){
  const l=lines[cursor++];if(!l.quote)continue;
  const m=l.quote.match(/^(\*{1,3})\s+(.+)$/);if(!m)break;
  if(!notes.has(m[1]))notes.set(m[1],[]);notes.get(m[1]).push(l);
 }
 for(const row of rows){
  const fields=split(row.quote);
  if(fields.every(c=>/^:?-{2,}:?$/.test(c)))continue;
  if(fields.length!==columns.length||!fields[0]){issues.push('Uneven row at line '+row.line);continue;}
  for(let i=1;i<columns.length;i++){
   if(fields[i]==='—'||fields[i]==='-')continue;
   const amount=fields[i].match(/^£(0|[1-9]\d{0,5})(\.\d{2})?(\*{0,3})$/);
   if(!amount){issues.push('Unsupported amount at line '+row.line+', column '+i);continue;}
   const marks=[...new Set([...markers(fields[0]),...markers(columns[i]),...markers(fields[i])])];
   const missing=marks.filter(m=>!notes.has(m));
   const evidence={heading,headingPath,header,row,notes:marks.flatMap(m=>notes.get(m)||[])};
   const cell={scope:fields[0].replace(/\*+$/,'').trim(),channel:columns[i].replace(/\*+$/,'').trim(),
    amount:Number(amount[1]+(amount[2]||'')),evidence,markers:marks,missingNotes:missing};
   all.push(cell);
   if(all.length>80)return empty('The table exceeds 80 cells.');
  }
 }
 const cellKey=c=>JSON.stringify([key(c.scope),key(c.channel)]),counts=new Map();
 for(const c of all)counts.set(cellKey(c),(counts.get(cellKey(c))||0)+1);
 for(const c of all){
  const line=c.evidence.row.line;
  if(counts.get(cellKey(c))>1){withheld.push(c);issues.push('Duplicate row and column labels at line '+line);}
  else if(c.markers.length){
   withheld.push(c);issues.push((c.missingNotes.length?'Missing note':'Note completeness needs review')+' at line '+line+', '+c.channel);
  }else cells.push(c);
 }
 return {cells,withheld,issues};
}
export function feeSchedulePreview(previous,proposed){
 if(typeof previous!=='string'||typeof proposed!=='string'||!previous.includes('£')||!proposed.includes('£'))return null;
 const a=readFeeSchedule(previous),b=readFeeSchedule(proposed);
 if(a.issues.includes('A single explicit fee table is required.')||b.issues.includes('A single explicit fee table is required.'))return null;
 const id=c=>JSON.stringify([key(c.scope),key(c.channel)]);
 const unique=cells=>{const m=new Map();for(const c of cells){const k=id(c);m.set(k,m.has(k)?null:c);}return m;};
 const x=unique(a.cells),y=unique(b.cells),pairs=[],unmatched=[];
 const headingKey=p=>(p.cells[0]||p.withheld[0])?.evidence.headingPath.map(h=>key(h.quote)).join(' / ')||'';
 const sameHeading=!!headingKey(a)&&headingKey(a)===headingKey(b);
 if(!sameHeading){a.issues.push('A matching explicit heading path is required. Confirm scope manually.');b.issues.push('A matching explicit heading path is required. Confirm scope manually.');}
 for(const [k,n] of y){const o=x.get(k);if(sameHeading&&o&&n)pairs.push({previous:o,proposed:n,amountDifference:Math.round((n.amount-o.amount)*100)/100});
  else if(n)unmatched.push({side:'proposed',cell:n});}
 for(const [k,o] of x)if(o&&(!sameHeading||!y.get(k)))unmatched.push({side:'previous',cell:o});
 return {pairs,unmatched,withheld:{previous:a.withheld,proposed:b.withheld},issues:{previous:a.issues,proposed:b.issues},
  caveat:'Unreviewed amount pairs require matching heading paths, row and column labels. Marked cells are withheld because note completeness is unverified. Check dates, scope and all footnotes in the complete notices. Reused markers may refer to multiple notes. Missing values remain unknown.'};
}
