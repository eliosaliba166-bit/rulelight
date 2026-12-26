import {registrationCandidates,compareRegistrationWindows} from './registration-window.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function registrationWindowPanel(notices,{record=null,locate,onChange}){
 const lists={previous:registrationCandidates(notices.previous),proposed:registrationCandidates(notices.proposed)};
 if(!lists.previous.length&&!lists.proposed.length)return null;
 const panel=el('details',undefined,'link-panel registration-window-panel');
 panel.append(el('summary','Review registration window'),el('p','Select explicit opening or closing wording from each notice. Check the surrounding text, service and cohort before comparing.','hint'));
 const status=el('div',undefined,'window-result');status.setAttribute('role','status');panel.append(status);
 const scopeLabel=el('label','Service and cohort'),scope=el('input');scope.maxLength=160;scope.value=record?.scope||'';
 scope.placeholder='For example, FY 2025 registration';scopeLabel.append(scope);panel.append(scopeLabel);
 const controls={},years={};
 for(const role of ['open','close']){
  const block=el('fieldset'),legend=el('legend',role==='open'?'Opening':'Closing');block.append(legend);controls[role]={};years[role]={};
  for(const side of ['previous','proposed']){
   const label=el('label',side==='previous'?'Previous wording':'Proposed wording'),select=el('select'),detail=el('div');
   const blank=el('option','Select source wording');blank.value='';select.append(blank);
   for(const c of lists[side].filter(c=>c.role===role)){
    const opt=el('option',c.date+' · '+c.quote);opt.value=c.id;select.append(opt);
   }
   select.value=record?.events?.[role]?.[side]?.id||'';label.append(select);
   const yearLabel=el('label','Year verified from the notice'),year=el('input');
   year.type='number';year.min='1900';year.max='2100';year.placeholder='Enter the source year';
   year.value=record?.years?.[role]?.[side]||'';yearLabel.append(year);block.append(label,yearLabel,detail);
   const show=()=>{
    detail.replaceChildren();const c=lists[side].find(x=>x.id===select.value);yearLabel.hidden=!c||!!c.year;if(!c)return;
    detail.append(el('p',c.context.quote,'hint'));
    if(c.weekdayMatches===false)detail.append(el('p','The source weekday and year disagree. Review the original notice.','hint'));
    if(!c.year)detail.append(el('p','Enter the year from the full notice. It must agree with any stated weekday.','hint'));
    const link=locate?.(side,c);if(link)detail.append(link);
   };
   select.addEventListener('change',()=>{year.value='';show();});show();controls[role][side]=select;years[role][side]=year;
  }
  panel.append(block);
 }
 const confirmLabel=el('label',undefined,'check-label'),confirm=el('input');confirm.type='checkbox';confirm.checked=!!record;
 confirmLabel.append(confirm,document.createTextNode(' I checked the full wording and these entries refer to the same service and cohort.'));panel.append(confirmLabel);
 const save=el('button','Record window comparison','secondary'),clear=el('button','Clear window record','secondary');
 save.type=clear.type='button';panel.append(save,clear);
 let current=record;
 const selection=()=>{
  const s={scope:scope.value,confirmed:confirm.checked,years:{}};
  for(const role of ['open','close']){
   const previous=controls[role].previous.value,proposed=controls[role].proposed.value;
   if(!!previous!==!!proposed)return null;
   if(previous){s[role]={previous,proposed};s.years[role]={previous:years[role].previous.value,proposed:years[role].proposed.value};}
  }
  return s;
 };
 const display=()=>{
  status.replaceChildren();status.hidden=!current;if(!current)return;
  status.append(el('strong','Recorded window comparison'),el('p',current.scope,'hint'));
  for(const [role,pair] of Object.entries(current.events)){
   const days=pair.calendarDays,delta=days>0?'+'+days:String(days);
   const row=el('div',undefined,'window-event');
   row.append(el('span',role==='open'?'Opening':'Closing'),el('strong',pair.previous.date+' → '+pair.proposed.date),
    el('span',delta+' calendar days · '+pair.timeComparison,'hint'));status.append(row);
  }
  status.append(el('p','Reviewer-confirmed scope. Check exceptions and time zones in the original notices.'));
 };
 const refresh=()=>{save.disabled=!compareRegistrationWindows(notices,selection());clear.disabled=!current;};
 const dirty=()=>{
  if(current){current=null;onChange?.(null);}
  if(confirm.checked)confirm.checked=false;
  display();refresh();
 };
 // Editing the scope or selected passages requires a fresh confirmation.
 scope.addEventListener('input',dirty);
 for(const role of ['open','close'])for(const side of ['previous','proposed'])controls[role][side].addEventListener('change',dirty);
 for(const role of ['open','close'])for(const side of ['previous','proposed'])years[role][side].addEventListener('input',dirty);
 confirm.addEventListener('change',()=>{if(!confirm.checked&&current){current=null;onChange?.(null);display();}refresh();});
 save.addEventListener('click',()=>{
  const next=compareRegistrationWindows(notices,selection());if(!next)return;
  current=next;onChange?.(next);display();refresh();
 });
 clear.addEventListener('click',()=>{current=null;confirm.checked=false;onChange?.(null);display();refresh();});
 display();refresh();return panel;
}
