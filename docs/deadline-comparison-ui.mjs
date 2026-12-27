import {deadlineCandidates,compareDeadlines} from './deadline-comparison.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function deadlineComparisonPanel(notices,{record=null,locate,onChange}={}){
 const lists={previous:deadlineCandidates(notices.previous,{includeYearless:true}),proposed:deadlineCandidates(notices.proposed,{includeYearless:true})};
 if(!lists.previous.length||!lists.proposed.length)return null;
 const panel=el('details',undefined,'link-panel deadline-comparison-panel');
 panel.append(el('summary','Compare deadlines across notices'),
  el('p','Select the same service and cohort in both notices. If a year is missing, confirm it from the full source before entering it. Check exceptions.','hint'));
 const scopeLabel=el('label','Service and cohort'),scope=el('input');scope.maxLength=160;scope.value=record?.scope||'';scopeLabel.append(scope);panel.append(scopeLabel);
 const controls={},yearControls={};
 for(const side of ['previous','proposed']){
  const label=el('label',side==='previous'?'Previous deadline':'Proposed deadline'),select=el('select');
  const blank=el('option','Select a source passage');blank.value='';select.append(blank);
  for(const c of lists[side]){const o=el('option','Line '+c.line+' · '+c.date+' · '+c.context.slice(0,120));o.value=c.id;select.append(o);}
  select.value=record?.[side]?.id||'';label.append(select);panel.append(label);controls[side]=select;
  const yearLabel=el('label',(side==='previous'?'Previous':'Proposed')+' year from source'),year=el('input');
  year.type='number';year.min='1900';year.max='2100';year.step='1';year.value=record?.years?.[side]||'';
  yearLabel.append(year);panel.append(yearLabel);yearControls[side]={label:yearLabel,input:year};
 }
 const sources=el('div'),status=el('div',undefined,'window-result');status.setAttribute('role','status');
 const confirmLabel=el('label',undefined,'check-label'),confirm=el('input');confirm.type='checkbox';confirm.checked=!!record;
 confirmLabel.append(confirm,document.createTextNode(' I checked the full notices, the same service and cohort, and any year I supplied.'));
 const save=el('button','Record deadline comparison','secondary'),clear=el('button','Clear deadline comparison','secondary');
 save.type=clear.type='button';panel.append(sources,confirmLabel,save,clear,status);
 let current=record;
 const selection=()=>({scope:scope.value,confirmed:confirm.checked,previous:controls.previous.value,proposed:controls.proposed.value,
  years:Object.fromEntries(Object.entries(yearControls).map(([side,c])=>[side,c.input.value]))});
 const refresh=()=>{
  sources.replaceChildren();status.replaceChildren();
  for(const side of ['previous','proposed']){
   const c=lists[side].find(x=>x.id===controls[side].value);yearControls[side].label.hidden=!c?.partial;if(!c)continue;
   const row=el('div');row.append(el('p',c.context));const button=locate?.(side,c);if(button)row.append(button);sources.append(row);
  }
  const candidate=compareDeadlines(notices,selection());
  save.disabled=!candidate;clear.disabled=!current;
  if(controls.previous.value&&controls.proposed.value&&!candidate&&confirm.checked)
   status.append(el('p','Check scope and any stated prior date. The selected passages cannot be recorded together.'));
  if(current)status.append(el('strong',current.previous.date+' → '+current.proposed.date),
   el('p',(current.calendarDays>0?'+':'')+current.calendarDays+' calendar days · time comparison unresolved · reviewer-confirmed scope'+
    (current.years?' · year supplied by reviewer':'')));
 };
 const dirty=()=>{if(current){current=null;onChange?.(null);}confirm.checked=false;refresh();};
 scope.addEventListener('input',dirty);
 for(const [side,select] of Object.entries(controls))select.addEventListener('change',()=>{yearControls[side].input.value='';dirty();});
 for(const c of Object.values(yearControls))c.input.addEventListener('input',dirty);
 confirm.addEventListener('change',()=>{if(!confirm.checked&&current){current=null;onChange?.(null);}refresh();});
 save.addEventListener('click',()=>{const next=compareDeadlines(notices,selection());if(next){current=next;onChange?.(next);refresh();}});
 clear.addEventListener('click',()=>{current=null;confirm.checked=false;onChange?.(null);refresh();});
 refresh();return panel;
}
