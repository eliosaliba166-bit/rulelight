import {buildUpdateBrief,restoreUpdateBrief} from './update-brief.mjs';

// A local editorial handoff. The proposed wording remains an editable draft.
export function updateBriefPanel(finding,{getReview,getBrief,saveBrief,getContext,getNeedsReview,markNeedsReview,notices}){
 const el=(tag,content,cls)=>{const e=document.createElement(tag);if(content!==undefined)e.textContent=content;if(cls)e.className=cls;return e;};
 const root=el('section',undefined,'policy-check-panel'),open=el('button','Prepare guidance update brief','secondary');
 const editor=el('div'),status=el('p','','hint');status.setAttribute('role','status');open.type='button';
 root.append(open,status,editor);
 let editing=false,editingSignature='',editorClosed=false,dirty=false;
 const signature=()=>JSON.stringify([finding,getReview()]);
 function refresh(){
  const context=getContext();
  const saved=getBrief();
  if(saved&&(!context.ready||!restoreUpdateBrief(saved,finding,getReview(),notices)))markNeedsReview();
  const current=saved&&!getNeedsReview()&&context.ready&&restoreUpdateBrief(saved,finding,getReview(),notices);
  if(editing&&editingSignature!==signature()){editing=false;editorClosed=true;editor.replaceChildren();}
  let available=context.ready,unavailableReason='';
  try{buildUpdateBrief(finding,getReview(),{notices});}catch(e){available=false;unavailableReason=e.message;}
  open.disabled=!available;
  if(!available&&editing){editing=false;editor.replaceChildren();}
  status.textContent=!context.ready?'Resolve qualifying evidence before preparing a brief. '+context.blockers.map(b=>b.label).join(' '):
   !available?(unavailableReason||'Confirm this finding with a reason to prepare a brief.'):
   editorClosed?'The review changed. Reopen the brief to check the current reason.':
   saved&&!current?'Earlier draft retained for recovery. Reconfirm the finding and recheck the draft before saving.':
   saved?'Draft brief saved locally. '+(saved.ownerRole?'Owner role: '+saved.ownerRole+'. ':'Owner role unassigned. ')+(saved.acceptanceCheck?'Acceptance check recorded.':'Acceptance check still needed.'):'Creates an editable draft for an editor. Nothing is published.';
  open.textContent=current?'Edit guidance update brief':saved?'Review earlier draft':'Prepare guidance update brief';
 }
 open.addEventListener('click',()=>{
  if(!getContext().ready){refresh();return;}
  let draft;try{
   const saved=getBrief();draft=restoreUpdateBrief(saved,finding,getReview(),notices);
   if(!draft){
    draft=buildUpdateBrief(finding,getReview(),{notices});
    if(saved&&restoreUpdateBrief(saved,saved.findingSnapshot,saved.reviewSnapshot,notices))
     for(const key of ['title','replacement','questions','ownerRole','acceptanceCheck','changeNote','userImpact'])draft[key]=saved[key];
   }
  }
  catch(e){status.textContent=e.message;return;}
  editing=true;dirty=false;editorClosed=false;editingSignature=signature();editor.replaceChildren();
  const sourceText=c=>[c.scopeQuote,c.contextQuote,c.sourceColumn,c.quote,...(c.scopeEvidence||[])].filter(Boolean).join(' | ');
  editor.append(el('p','Previous source: '+draft.previous.map(sourceText).join(' | '),'hint'),
   el('p','Proposed source: '+sourceText(draft.proposed),'hint'),el('p','Review reason: '+draft.reviewNote,'hint'));
  const titleLabel=el('label','Brief title','review'),title=el('input');title.maxLength=160;title.value=draft.title;titleLabel.append(title);
  const textLabel=el('label','Draft replacement guidance','review'),text=el('textarea');text.rows=5;text.maxLength=4000;text.value=draft.replacement;textLabel.append(text);
  const ownerLabel=el('label','Editor or team role','review'),owner=el('input');
  owner.maxLength=160;owner.value=draft.ownerRole||'';owner.placeholder='Unassigned';ownerLabel.append(owner);
  const checkLabel=el('label','Acceptance check for the editor','review'),check=el('textarea');
  check.rows=2;check.maxLength=500;check.value=draft.acceptanceCheck||'';check.placeholder='How will the editor verify the update?';checkLabel.append(check);
  const noteLabel=el('label','Draft change note','review'),note=el('textarea');
  note.rows=2;note.maxLength=500;note.value=draft.changeNote||'';note.placeholder='What changed in the guidance?';noteLabel.append(note);
  const impactLabel=el('label','What this means for users','review'),impact=el('textarea');
  impact.rows=2;impact.maxLength=500;impact.value=draft.userImpact||'';impact.placeholder='Who needs to do something differently? Leave blank if unknown.';impactLabel.append(impact);
  const qLabel=el('label','Open questions for the editor, one per line','review'),questions=el('textarea');
  questions.rows=3;questions.maxLength=1000;questions.value=draft.questions.join('\n');qLabel.append(questions);
  const save=el('button','Save draft brief','secondary'),cancel=el('button','Close brief editor','secondary'),remove=el('button','Remove saved brief','secondary');
  for(const input of [title,text,owner,check,note,impact,questions])input.addEventListener('input',()=>{dirty=true;});
  save.type=cancel.type=remove.type='button';remove.hidden=!getBrief();
  save.addEventListener('click',()=>{
   try{
    if(!getContext().ready)throw Error('Resolve qualifying evidence before saving this brief.');
    if(editingSignature!==signature())throw Error('The review changed. Reopen the brief before saving.');
    if(!text.value.trim())throw Error('Enter replacement guidance after checking the source.');
    const value=buildUpdateBrief(finding,getReview(),{notices,title:title.value,replacement:text.value,
     ownerRole:owner.value.trim(),acceptanceCheck:check.value.trim(),changeNote:note.value.trim(),userImpact:impact.value.trim(),
     questions:questions.value.split('\n').map(s=>s.trim()).filter(Boolean)});
    saveBrief(value);editing=false;editor.replaceChildren();refresh();
   }catch(e){status.textContent=e.message;}
  });
  cancel.addEventListener('click',()=>{editing=false;editor.replaceChildren();refresh();});
  remove.addEventListener('click',()=>{saveBrief(null);editing=false;editor.replaceChildren();refresh();});
  editor.append(titleLabel,textLabel,noteLabel,impactLabel,ownerLabel,checkLabel,qLabel,save,cancel,remove);
 });
 refresh();return {element:root,refresh,hasUnsaved:()=>editing&&dirty};
}
