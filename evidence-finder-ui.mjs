import {indexEvidencePassages,evidenceScopeOptions,scopeEvidencePassages} from './evidence-passages.mjs';
// Keep repeated source occurrences distinct by their original indices.
export function comparePassageRanks(learned,lexical,limit=5){
 if(!Number.isInteger(limit)||limit<1||limit>20)throw Error('Invalid comparison limit.');
 const positions=order=>new Map(order.map((entry,i)=>[entry.index,i+1]));
 const l=positions(learned),b=positions(lexical);
 return [...new Set([...learned.slice(0,limit),...lexical.slice(0,limit)].map(x=>x.index))]
  .map(index=>({index,learnedRank:l.get(index)??null,bm25Rank:b.get(index)??null}));
}

// This tool locates passages for a reviewer. It never answers the question,
// changes a finding or resolves a source-review item.
export function evidenceFinderPanel(notices, state, {rank,baseline,model,locate}) {
  const el=(tag,text,cls)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(cls)node.className=cls;
    return node;
  };
  const panel=el('details',undefined,'link-panel evidence-finder');
  panel.open=!!state.open;
  panel.append(el('summary','Find source evidence for a question'),
    el('p','Search both notices for passages to inspect. Suggestions do not establish an answer or eligibility.','hint'));
  panel.addEventListener('toggle',()=>{state.open=panel.open;});
  const form=el('form',undefined,'scenario-body');
  const questionLabel=el('label','Question about the notices','review'),question=el('input');
  question.type='text';question.maxLength=300;question.required=true;
  question.placeholder='Which documents are needed for an online renewal?';
  question.value=state.question||'';questionLabel.append(question);
  const contextLabel=el('label','Optional scenario','review'),context=el('input');
  context.type='text';context.maxLength=600;context.placeholder='For example, an overseas application';
  context.value=state.scenario||'';contextLabel.append(context);
  const methodLabel=el('label','Ranking method','review'),method=el('select');
  for(const [value,label] of [['learned','Learned passage ranker'],['bm25','BM25'],['compare','Compare learned and BM25']]){
    const option=el('option',label);option.value=value;method.append(option);
  }
  method.value=['bm25','compare'].includes(state.method)?state.method:'learned';methodLabel.append(method);
  question.addEventListener('input',()=>{state.question=question.value;state.ran=false;results.replaceChildren();});
  context.addEventListener('input',()=>{state.scenario=context.value;state.ran=false;results.replaceChildren();});
  method.addEventListener('change',()=>{state.method=method.value;state.ran=false;results.replaceChildren();});
  const submit=el('button','Find passages','secondary');submit.type='submit';
  const results=el('div',undefined,'scenario-output');results.setAttribute('aria-live','polite');
  const scopePanel=el('details',undefined,'evidence-scopes');
  scopePanel.append(el('summary','Limit search to source sections'),
    el('p','Choose a section independently for each notice. Parent sections include their subsections. Check that both selections refer to the intended service.','hint'));
  state.sections=state.sections||{};
  for(const side of ['previous','proposed']){
    const label=el('label',side==='previous'?'Previous search section':'Proposed search section','review');
    const select=el('select');select.dataset.scopeSide=side;
    const full=el('option','Full notice');full.value='';select.append(full);
    const options=evidenceScopeOptions(notices[side]);
    for(const s of options.sections){
      const option=el('option','Line '+s.line+' · '+(s.headingPath.join(' / ')||s.title));
      option.value=s.id;select.append(option);
    }
    select.value=state.sections[side]||'';
    if(state.sections[side]&&select.value!==state.sections[side]){
      // Keep the stale selection invalid until the reviewer explicitly changes it.
      const stale=el('option','Previous section is unavailable');stale.value=state.sections[side];select.append(stale);select.value=stale.value;
    }
    select.addEventListener('change',()=>{state.sections[side]=select.value;state.ran=false;results.replaceChildren();});
    label.append(select);scopePanel.append(label);
    if(options.error)scopePanel.append(el('p',options.error,'hint'));
  }
  form.append(questionLabel,contextLabel,methodLabel,scopePanel,submit);panel.append(form,results);
  function search() {
    results.replaceChildren();
    const q=question.value.trim(),scenario=context.value.trim();
    if(q.length<4){results.append(el('p','Enter a question of at least four characters.','hint'));return;}
    state.question=q;state.scenario=scenario;state.method=method.value;state.ran=true;
    for(const [side,version,label] of [['previous','old','Previous notice'],['proposed','new','Proposed notice']]){
      const card=el('section',undefined,'scenario-side');card.append(el('strong',label));
      let indexed=indexEvidencePassages(notices[side],version);
      if(indexed.error||!indexed.passages.length){
        card.append(el('p',indexed.error||'No passages to search.','hint'));results.append(card);continue;
      }
      const scoped=scopeEvidencePassages(notices[side],indexed.passages,state.sections[side]||'');
      if(scoped.error){card.append(el('p',scoped.error,'hint'));results.append(card);continue;}
      indexed=scoped;
      card.append(el('p',scoped.section?'Section · line '+scoped.section.line+' · '+(scoped.section.headingPath.join(' / ')||scoped.section.title):'Searching the full notice.','hint'));
      try {
        const query={question:q,scenario},passages=indexed.passages.map(p=>({text:p.quote}));
        const lexical=baseline(query,passages,'bm25');
        if(!lexical.length||lexical[0].score<=0){
          card.append(el('p','No shared search terms. Rephrase the question or inspect the full notice.','hint'));
          results.append(card);continue;
        }
        const ranked=method.value==='bm25'?lexical:rank(query,passages,model);
        const entries=method.value==='compare'?comparePassageRanks(ranked,lexical):ranked.slice(0,5);
        const list=el('div',undefined,'scenario-body');
        for(const entry of entries){
          const p=indexed.passages[entry.index];if(!p)continue;
          const row=el('article',undefined,'quote');
          row.append(el('small','Line '+p.line+(p.headingPath.length?' · '+p.headingPath.join(' / '):'')),
            el('p',p.quote));
          if(method.value==='compare')row.append(el('small','Learned rank '+entry.learnedRank+' · BM25 rank '+entry.bm25Rank,'hint'));
          const jump=el('button','Locate in '+(version==='old'?'previous':'proposed')+' notice','secondary');
          const column=p.start-(notices[side].lastIndexOf('\n',p.start-1)+1)+1;
          jump.setAttribute('aria-label',jump.textContent+', line '+p.line+', column '+column+
           (p.headingPath.length?', '+p.headingPath.join(' / '):''));
          jump.type='button';jump.addEventListener('click',()=>locate(version,p));row.append(jump);list.append(row);
        }
        card.append(el('p',method.value==='compare'?'Passages in either method’s top five. Ranks show ordering only.':
         'Ranked passages for review. Relevant text may be missing.','hint'),list);
      }catch{
        card.append(el('p','Search could not rank this notice. Review the source manually.','hint'));
      }
      results.append(card);
    }
  }
  form.addEventListener('submit',event=>{event.preventDefault();search();});
  if(state.ran&&state.question)search();
  return panel;
}
