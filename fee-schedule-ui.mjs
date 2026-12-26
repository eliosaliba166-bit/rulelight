// Displays source packets without changing findings or review dispositions.
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function feeSchedulePanel(preview,locate){
 if(!preview)return null;
 const panel=el('details',undefined,'link-panel fee-schedule-panel');
 panel.append(el('summary','Inspect fee schedule evidence'),el('p',preview.caveat,'hint'));
 const packet=(parent,side,cell)=>{
  parent.append(el('strong',(side==='previous'?'Previous':'Proposed')+' · £'+cell.amount.toFixed(2)));
  for(const [label,span] of [...cell.evidence.headingPath.map(h=>['Heading',h]),['Column heading',cell.evidence.header],
   ['Source row',cell.evidence.row],...cell.evidence.notes.map(n=>['Candidate note',n])]){
   if(!span)continue;
   parent.append(el('p',label+' · Line '+span.line+' · '+span.quote,'hint'));
   const link=locate(side,span);if(link)parent.append(link);
  }
 };
 const lazy=(title,fill)=>{
  const item=el('details',undefined,'link-item'),body=el('div');item.append(el('summary',title),body);
  item.addEventListener('toggle',()=>{if(item.open&&!body.childNodes.length)fill(body);});panel.append(item);
 };
 for(const p of preview.pairs)lazy(p.proposed.scope+' · '+p.proposed.channel+' · £'+p.previous.amount.toFixed(2)+' → £'+p.proposed.amount.toFixed(2),body=>{
  packet(body,'previous',p.previous);packet(body,'proposed',p.proposed);
 });
 for(const u of preview.unmatched)lazy('Unmatched · '+u.side+' · '+u.cell.scope+' · '+u.cell.channel,body=>packet(body,u.side,u.cell));
 for(const side of ['previous','proposed']){
  for(const cell of preview.withheld[side])lazy('Withheld · '+side+' · '+cell.scope+' · '+cell.channel,body=>{
   packet(body,side,cell);
   if(cell.missingNotes.length)body.append(el('p','Missing note markers · '+cell.missingNotes.join(', '),'hint'));
   if(cell.markers.length)body.append(el('p','Check all marked notes in the original notice. This cell is excluded from paired amounts.','hint'));
  });
  for(const issue of preview.issues[side])panel.append(el('p',side+' · '+issue,'hint'));
 }
 panel.append(el('p','These are review aids. No fee finding or applicability decision has been recorded.','hint'));
 return panel;
}
