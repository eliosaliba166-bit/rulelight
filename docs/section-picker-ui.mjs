import {MAX_NOTICE_SOURCE,listNoticeSections,selectNoticeRange} from './notice-sections.mjs';
import {buildSectionSource} from './section-provenance.mjs';
import {searchNotice} from './notice-search.mjs';

export function sectionPickerPanel({onApply,getTarget}) {
 const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const panel=el('details',undefined,'change-table-input section-picker');
 panel.append(el('summary','Select a section from a long notice'),
  el('p','Choose an exact excerpt from local text up to 250,000 characters. Only the excerpt will be compared. Check surrounding exceptions and scope before relying on a finding.'));
 const label=(title,control)=>{const l=el('label',title);l.append(control);return l;};
 const name=el('input');name.type='text';name.maxLength=255;name.placeholder='For example, housing guidance, 2026';
 const file=el('input');file.type='file';file.accept='.txt,text/plain';
 const source=el('textarea');source.rows=7;source.spellcheck=false;source.placeholder='Paste the full notice as plain text, including headings and exceptions.';
 const sections=el('select'),choose=el('button','Use highlighted text','secondary');choose.type='button';
 const query=el('input');query.type='search';query.maxLength=300;query.placeholder='For example, renewal documents';
 const search=el('button','Find matching excerpts','secondary');search.type='button';
 const matches=el('div');matches.setAttribute('aria-live','polite');
 const clear=el('button','Clear local source','secondary');clear.type='button';
 const preview=el('pre',undefined,'section-preview');preview.setAttribute('aria-label','Selected excerpt');
 const context=el('details'),before=el('pre',undefined,'section-preview'),after=el('pre',undefined,'section-preview');
 context.append(el('summary','Inspect nearby text outside the excerpt'),el('p','Before the excerpt','hint'),before,
  el('p','After the excerpt','hint'),after);
 const selected=el('p','No excerpt selected.','hint');selected.setAttribute('aria-live','polite');
 const target=el('select');for(const [value,title] of [['old','Previous notice'],['next','Proposed notice']]){
  const o=el('option',title);o.value=value;target.append(o);
 }
 const ack=el('input');ack.type='checkbox';
 const apply=el('button','Replace selected notice with excerpt');apply.type='button';
 const status=el('p',undefined,'hint');status.setAttribute('role','status');
 panel.append(label('Source name',name),label('Load UTF-8 .txt locally',file),label('Full source text',source),
  label('Search the full source',query),search,matches,label('Heading section',sections),choose,clear,selected,preview,context,label('Destination',target),
  label('I understand that copying replaces the destination and excludes other text.',ack),apply,status);
 let selection=null,revision=0,busy=false,timer;
 const refresh=()=>{apply.disabled=busy||!selection||!name.value.trim()||!ack.checked;choose.disabled=!source.value||source.value.length>MAX_NOTICE_SOURCE;};
 const resetSelection=()=>{selection=null;ack.checked=false;preview.textContent='';before.textContent='';after.textContent='';context.open=false;selected.textContent='No excerpt selected.';refresh();};
 function updateSections(){
  sections.replaceChildren();const empty=el('option','Choose a heading or highlight text below');empty.value='';sections.append(empty);
  const indexed=listNoticeSections(source.value);
  if(indexed.error){status.textContent=indexed.error;refresh();return;}
  status.textContent=source.value?'Source stays in this page until cleared or closed.':'';
  for(const s of indexed.sections.slice(0,2000)){
   const o=el('option',(s.headingPath?.join(' / ')||s.title)+' · line '+s.line+(s.selectable?'':' · too long'));
   o.value=s.id;o.disabled=!s.selectable;sections.append(o);
  }
  if(indexed.sections.length>2000)status.textContent='Only the first 2,000 headings are listed. Highlight text to select another range.';
  refresh();
 }
 function pick(start,end){
  resetSelection();const result=selectNoticeRange(source.value,start,end);
  if(result.error||!result.selection){status.textContent=result.error||'Choose an excerpt.';return;}
  selection=result.selection;source.setSelectionRange(start,end);
  selected.textContent='Selected lines '+selection.line+'–'+selection.endLine+' · '+selection.text.length+' characters.';
  preview.textContent=selection.text;before.textContent=source.value.slice(Math.max(0,start-500),start)||'Start of source';
  after.textContent=source.value.slice(end,end+500)||'End of source';
  status.textContent='Check the excerpt and its surrounding context before replacing the notice.';refresh();
 }
 source.addEventListener('input',()=>{revision++;resetSelection();matches.replaceChildren();sections.replaceChildren();status.textContent='Indexing local text…';clearTimeout(timer);timer=setTimeout(updateSections,180);});
 query.addEventListener('input',()=>matches.replaceChildren());
 search.addEventListener('click',()=>{
  matches.replaceChildren();const result=searchNotice(source.value,query.value);
  if(result.error){status.textContent=result.error;return;}
  status.textContent=result.results.length?'Select a match and inspect its surrounding text.':'No matching excerpts found.';
  const sourceAtSearch=source.value;
  for(const item of result.results){
   const button=el('button','Select excerpt · '+item.preview,'secondary');button.type='button';
   button.addEventListener('click',()=>{if(source.value!==sourceAtSearch){matches.replaceChildren();status.textContent='Source changed. Search again.';return;}pick(item.start,item.end);});
   matches.append(button);
  }
 });
 name.addEventListener('input',()=>{revision++;ack.checked=false;refresh();});
 target.addEventListener('change',()=>{revision++;ack.checked=false;refresh();});
 ack.addEventListener('change',()=>{revision++;refresh();});
 sections.addEventListener('change',()=>{
  const section=listNoticeSections(source.value).sections.find(s=>s.id===sections.value);
  if(section?.selectable)pick(section.start,section.end);
 });
 choose.addEventListener('click',()=>pick(source.selectionStart,source.selectionEnd));
 clear.addEventListener('click',()=>{revision++;clearTimeout(timer);source.value='';name.value='';file.value='';matches.replaceChildren();resetSelection();updateSections();status.textContent='Local source cleared.';});
 file.addEventListener('change',async()=>{
  const f=file.files[0];if(!f)return;const token=++revision;resetSelection();
  try{
   if(!/\.txt$/i.test(f.name)||f.size>1000000)throw Error('Choose a UTF-8 .txt file under 1 MB.');
   const text=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).replace(/^\uFEFF/,'');
   if(token!==revision)throw Error('Source changed while loading. Choose the file again.');
   if(text.length>MAX_NOTICE_SOURCE)throw Error('Source exceeds 250,000 characters.');
   source.value=text;name.value=f.name.slice(0,255);matches.replaceChildren();resetSelection();updateSections();
  }catch(e){status.textContent=e.message;}finally{file.value='';}
 });
 apply.addEventListener('click',async()=>{
  if(!selection||!ack.checked||busy)return;
  const token=revision,full=source.value,chosen=selection,destination=target.value,sourceName=name.value,
   previousTarget=getTarget(destination);
  busy=true;refresh();
  try{
   const record=await buildSectionSource(full,sourceName,chosen.start,chosen.end);
   if(token!==revision||source.value!==full||selection!==chosen)throw Error('Source changed. Select the excerpt again.');
   if(getTarget(destination)!==previousTarget)throw Error('Destination changed while preparing the excerpt. Review it and copy again.');
   onApply(destination,record);ack.checked=false;
   status.textContent='Excerpt copied into the '+(destination==='old'?'previous':'proposed')+' notice. Analyze again to compare.';
  }catch(e){status.textContent=e.message;}finally{busy=false;refresh();}
 });
 updateSections();return panel;
}
