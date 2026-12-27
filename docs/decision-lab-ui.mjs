import {indexSourceOccurrences} from './source-location.mjs';
import {buildDecisionLab} from './decision-lab.mjs';
import {proposeSelectedDocumentLab} from './lab-draft.mjs';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(text,action)=>{const b=el('button',text,'secondary');b.type='button';b.addEventListener('click',action);return b;};
const field=(parent,title,control)=>{const label=el('label',title,'review');label.append(control);parent.append(label);return control;};
const select=options=>{const s=el('select');for(const [value,title] of options){const o=el('option',title);o.value=value;s.append(o);}return s;};
function resultView(lab,locate){
 const box=el('section',undefined,'logic-panel');
 box.append(el('strong','Symbolic result · '+lab.result.relation),el('p',lab.result.caveat,'hint'));
 for(const [key,w] of Object.entries(lab.result.witnesses)){
  const row=el('div',undefined,'logic-witness');
  row.append(el('strong',{common:'Shared example',previousOnly:'Previous-only example',proposedOnly:'Proposed-only example'}[key]),
   el('p','Present: '+(w.documents.join(', ')||'none')),
   el('p','Absent: '+(lab.result.domain.documents.filter(d=>!w.documents.includes(d)).join(', ')||'none')));
  if(lab.result.domain.conditions.length)row.append(el('p','Conditions present: '+(w.conditions.join(', ')||'none')+
   ' · absent: '+(lab.result.domain.conditions.filter(c=>!w.conditions.includes(c)).join(', ')||'none')));
  box.append(row);
 }
 const evidence=el('details');evidence.append(el('summary','Inspect linked source passages'));
 for(const [side,version] of [['previous','old'],['proposed','new']])for(const source of lab.sources[side]){
  evidence.append(el('p',side+' · Line '+source.line+' · '+source.headingPath.join(' / ')+' · '+source.quote));
  const link=locate(version,source.quote,source.id);if(link)evidence.append(link);
 }
 box.append(evidence);return box;
}
function download(lab){
 const url=URL.createObjectURL(new Blob([JSON.stringify({kind:'rulelight-document-model',formatVersion:1,...lab},null,2)],
  {type:'application/json'})),a=el('a');a.href=url;a.download='rulelight-document-model.json';a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function decisionLabPanel(notices,labs,{onChange,onDraft,locate,draft}){
 const panel=el('details',undefined,'link-panel decision-lab');panel.open=labs.length>0||!!draft;
 let restoring=true;
 panel.append(el('summary','Build a source-bound document test'),
  el('p','Model document rules from each notice. Select the source passages, enter your interpretation and inspect hypothetical counterexamples. The test does not validate the interpretation or resolve review items.','hint'));
 const form=el('form'),controls={},preview=el('div',undefined,'lab-preview'),status=el('p','','hint');status.setAttribute('role','status');
 const scope=field(form,'Service and circumstances',el('input'));scope.maxLength=100;scope.placeholder='e.g. Housing renewal, postal applications';
 const sides=el('div',undefined,'lab-sides');form.append(sides);
 for(const [side,version,title] of [['previous','old','Previous notice'],['proposed','new','Proposed notice']]){
  const group=el('fieldset',undefined,'lab-side');group.append(el('legend',title));sides.append(group);
  const entries=indexSourceOccurrences(notices[side],version),sourceList=el('div',undefined,'lab-sources'),selectors=[];
  group.append(sourceList);
  const addSource=()=>{
   if(selectors.length>=4)return;
   const options=[['','Choose a source passage'],...entries.slice(0,600).map(s=>[s.id,
    'Line '+s.line+' · '+(s.headingPath.join(' / ')||'Unheaded')+' · '+s.quote.slice(0,100)])];
   const pick=select(options);selectors.push(pick);
   field(sourceList,selectors.length===1?'Primary source passage':'Supporting passage '+(selectors.length-1),pick);
   add.disabled=selectors.length>=4;
   if(selectors.length>1&&!restoring){clearConfirmations();clear();remember();}
  };
  const add=button('Add supporting passage',addSource);
  addSource();group.append(add);
  if(entries.length>600)group.append(el('p','The first 600 passages are available here. Narrow the notice to review later passages.','hint'));
  const rules=[],ruleList=el('div',undefined,'lab-rules');group.append(ruleList);
  const renumber=()=>{rules.forEach((r,i)=>r.legend.textContent='Rule '+(i+1));addRuleButton.disabled=rules.length>=4;};
  const addRule=()=>{
   if(rules.length>=4)return;
   const box=el('fieldset',undefined,'lab-rule'),legend=el('legend','Rule '+(rules.length+1));box.append(legend);
   const documents=field(box,'Document labels · one per line',el('textarea'));documents.rows=4;documents.maxLength=850;
   const operator=field(box,'Document combination',select([['all','All listed documents'],['any','At least one listed document']]));
   const mode=field(box,'Rule',select([['require','Require this combination'],['prohibit','Prohibit this combination']]));
   const condition=field(box,'Optional condition label',el('input'));condition.maxLength=100;condition.placeholder='e.g. Exempt';
   const polarity=field(box,'Apply rule when',select([['positive','Condition is true'],['negative','Condition is false']]));
   const rule={box,legend,documents,operator,mode,condition,polarity};rules.push(rule);ruleList.append(box);
   if(rules.length>1)box.append(button('Remove this rule',()=>{
    rules.splice(rules.indexOf(rule),1);box.remove();renumber();clearConfirmations();clear();remember();
   }));
   renumber();
   if(rules.length>1&&!restoring){clearConfirmations();clear();remember();}
  };
  const addRuleButton=button('Add another rule',addRule);
  addRule();group.append(addRuleButton);
  const replaceRules=values=>{
   for(const r of rules)r.box.remove();rules.length=0;
   for(const value of values){
    addRule();const r=rules.at(-1);r.documents.value=Array.isArray(value.documents)?value.documents.join('\n'):value.documents;
    r.operator.value=value.operator;r.mode.value=value.mode;
    r.condition.value=typeof value.condition==='string'?value.condition:value.condition?.name||'';
    r.polarity.value=value.polarity||(value.condition?.negated?'negative':'positive');
   }
   renumber();
  };
  controls[side]={selectors,rules,addRule,replaceRules};
 }
 const draftPreview=el('section',undefined,'lab-draft-preview'),undoArea=el('div',undefined,'lab-draft-undo');
 const draftButton=button('Draft rules from selected passages',()=>{
  draftPreview.replaceChildren();
  const ids=read().sources,providedScope=scope.value.trim();
  const draft=proposeSelectedDocumentLab(notices,ids,providedScope?{scope:providedScope}:{});
  if(draft.status!=='draft'){
   draftPreview.append(el('p','Draft unavailable. '+draft.reason+' Enter the rules manually.','hint'));return;
  }
  draftPreview.append(el('strong','Unconfirmed draft · '+draft.scope),el('p',draft.caveat,'hint'));
  for(const [side,title] of [['previous','Previous notice'],['proposed','Proposed notice']]){
   const model=draft.model[side],rules=model.rules||[model];
   draftPreview.append(el('p',title+' · '+rules.map(r=>
    (r.mode==='require'?'Require ':'Prohibit ')+(r.operator==='all'?'all of ':'any of ')+
    r.documents.join(', ')+(r.condition?' when '+(r.condition.negated?'not ':'')+r.condition.name:'')).join(' · ')));
   const version=side==='previous'?'old':'new',entries=indexSourceOccurrences(notices[side],version);
   for(const id of draft.sources[side]){
    const source=entries.find(s=>s.id===id);if(!source)continue;
    draftPreview.append(el('p','Line '+source.line+' · '+source.quote,'hint'));
    const link=locate(version,source.quote,id);if(link)draftPreview.append(link);
   }
  }
  draftPreview.append(button('Replace editable rules with this draft',()=>{
   const before=snapshot(),scopeWasBlank=!scope.value.trim();
   for(const side of ['previous','proposed'])controls[side].replaceRules(draft.model[side].rules||[draft.model[side]]);
   if(!scope.value.trim())scope.value=draft.scope;
   clearConfirmations();clear();remember();status.textContent='Draft copied. Check the complete notices and edit any rules before confirming.';
   undoArea.replaceChildren(button('Restore rules from before this draft',()=>{
    for(const side of ['previous','proposed'])controls[side].replaceRules(before.sides[side].rules);
    if(scopeWasBlank&&scope.value===draft.scope)scope.value=before.scope;
    clearConfirmations();clear();remember();undoArea.replaceChildren();
    status.textContent='Earlier rules restored. Check the sources before confirming.';
   }));
  }));
 });
 form.append(draftButton,draftPreview,undoArea);
 const note=field(form,'Reason and assumptions',el('textarea'));note.rows=3;note.maxLength=1000;
 const check=(text)=>{const label=el('label',undefined,'check-label'),c=el('input');c.type='checkbox';
  label.append(c,document.createTextNode(text));form.append(label);return c;};
 const scopeConfirmed=check('I checked the complete notices and both models concern the same service and circumstances.');
 const labelsConfirmed=check('I checked the document labels. Matching labels mean the same item and different labels represent distinct facts.');
 const modelFor=c=>({documents:c.documents.value.split(/\n/).map(x=>x.trim()).filter(Boolean),
  operator:c.operator.value,mode:c.mode.value,...(c.condition.value.trim()?{condition:{
   name:c.condition.value.trim(),negated:c.polarity.value==='negative'}}:{})});
 const modelSide=c=>c.rules.length===1?modelFor(c.rules[0]):{rules:c.rules.map(modelFor)};
 const read=()=>({scope:scope.value,note:note.value,
  sources:Object.fromEntries(Object.entries(controls).map(([side,c])=>[side,c.selectors.map(s=>s.value).filter(Boolean)])),
  model:{scopeConfirmed:scopeConfirmed.checked,labelsConfirmed:labelsConfirmed.checked,
   previous:modelSide(controls.previous),proposed:modelSide(controls.proposed)}});
 function snapshot(){
  return {scope:scope.value,note:note.value,scopeConfirmed:scopeConfirmed.checked,labelsConfirmed:labelsConfirmed.checked,
   sides:Object.fromEntries(Object.entries(controls).map(([side,c])=>[side,{
    sources:c.selectors.map(s=>s.value),rules:c.rules.map(r=>({documents:r.documents.value,operator:r.operator.value,
     mode:r.mode.value,condition:r.condition.value,polarity:r.polarity.value}))}]))};
 }
 function clearConfirmations(){scopeConfirmed.checked=false;labelsConfirmed.checked=false;}
 function remember(){onDraft(snapshot());}
 if(draft){
  scope.value=draft.scope||'';note.value=draft.note||'';
  for(const [side,c] of Object.entries(controls)){
   const saved=draft.sides?.[side];if(!saved)continue;
   // Recreate selectors without treating restoration as a new edit.
   while(c.selectors.length<Math.min(4,saved.sources?.length||0)){
    const group=c.selectors[0].closest('fieldset'),add=group.querySelector('button');add.click();
   }
   c.selectors.forEach((s,i)=>{s.value=saved.sources?.[i]||'';});
   const prior=Array.isArray(saved.rules)?saved.rules:[saved];
   while(c.rules.length<Math.min(4,prior.length))c.addRule();
   c.rules.forEach((r,i)=>{for(const key of ['documents','operator','mode','condition','polarity'])
    if(prior[i]?.[key]!==undefined)r[key].value=prior[i][key];});
  }
  scopeConfirmed.checked=draft.scopeConfirmed===true;labelsConfirmed.checked=draft.labelsConfirmed===true;
 }
 restoring=false;
 let pending=null;
 const save=button('Save test to review record',()=>{
  try{
   const lab=buildDecisionLab(notices,read());
   if(labs.some(x=>x.id===lab.id))throw Error('A test already uses these passages and scope. Remove it before replacing it.');
   onChange([...labs,lab],true);
  }catch(e){status.textContent=e.message;}
 });
 save.disabled=true;
 const previewButton=button('Preview document test',()=>{
  preview.replaceChildren();status.textContent='';pending=null;save.disabled=true;
  try{pending=buildDecisionLab(notices,read());preview.append(resultView(pending,locate));save.disabled=false;}
  catch(e){status.textContent=e.message;}
 });
 const clear=()=>{pending=null;save.disabled=true;preview.replaceChildren();draftPreview.replaceChildren();status.textContent='';};
 const edited=e=>{
  clear();
  if(e.target!==scopeConfirmed&&e.target!==labelsConfirmed&&e.target!==note)clearConfirmations();
  remember();
 };
 form.addEventListener('input',edited);form.addEventListener('change',edited);
 form.addEventListener('submit',e=>e.preventDefault());
 form.append(previewButton,save,status,preview);panel.append(form);
 for(const lab of labs){
  const row=el('article',undefined,'link-item');row.append(el('strong',lab.scope),el('p','Reviewer interpretation · '+lab.note),
   resultView(lab,locate),button('Download test model',()=>download(lab)),
   button('Remove test',()=>onChange(labs.filter(x=>x.id!==lab.id))));panel.append(row);
 }
 return panel;
}
