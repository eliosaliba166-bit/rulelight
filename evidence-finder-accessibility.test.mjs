import test from 'node:test';
import assert from 'node:assert/strict';
import {evidenceFinderPanel} from './evidence-finder-ui.mjs';

// Minimal DOM surface for checking the names and source targets of finder controls.
class Element {
 constructor(tag){this.tagName=tag;this.children=[];this.attributes={};this.events={};this.dataset={};this.textContent='';}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=[...nodes];}
 setAttribute(name,value){this.attributes[name]=String(value);}
 addEventListener(name,handler){(this.events[name]??=[]).push(handler);}
 click(){for(const handler of this.events.click||[])handler({preventDefault(){}});}
}
function descendants(node,tag){
 return node.children.flatMap(child=>[
  ...(child.tagName===tag?[child]:[]),...descendants(child,tag)]);
}
function fakeDocument(t){
 const original=globalThis.document;
 globalThis.document={createElement:tag=>new Element(tag)};
 t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original;});
}
test('finder source locators name the notice, line and heading for each occurrence',t=>{
 fakeDocument(t);
 const notices={previous:'# UK\nThe fee is £20.\n# Overseas\nThe fee is £20.',
  proposed:'# UK\nThe fee is £25.'};
 const located=[];
 const ranking=(_query,passages)=>passages.map((_,index)=>({index,score:1}));
 const panel=evidenceFinderPanel(notices,{open:true,ran:true,question:'What is the fee?',method:'compare'},
  {rank:ranking,baseline:ranking,model:{},locate:(side,passage)=>located.push([side,passage])});
 const buttons=descendants(panel,'button').filter(b=>b.textContent.startsWith('Locate in'));
 assert.equal(buttons.length,3);
 assert.deepEqual(buttons.map(b=>b.attributes['aria-label']),[
  'Locate in previous notice, line 2, column 1, UK','Locate in previous notice, line 4, column 1, Overseas',
  'Locate in proposed notice, line 2, column 1, UK']);
 buttons.forEach(b=>b.click());
 assert.deepEqual(located.map(([side,p])=>[side,p.line,p.start]),[
  ['old',2,5],['old',4,notices.previous.lastIndexOf('The fee')],['new',2,5]]);
});
test('finder source locators distinguish chunks on the same line by column',t=>{
 fakeDocument(t);
 const notices={previous:'x'.repeat(1200)+' The fee is £20.',proposed:'The fee is £25.'};
 const ranking=(_query,passages)=>passages.map((_,index)=>({index,score:1}));
 const panel=evidenceFinderPanel(notices,{ran:true,question:'What is the fee?'},
  {rank:ranking,baseline:ranking,model:{},locate(){}});
 const names=descendants(panel,'button').filter(b=>b.textContent.startsWith('Locate in'))
  .map(b=>b.attributes['aria-label']);
 assert.deepEqual(names,[
  'Locate in previous notice, line 1, column 1',
  'Locate in previous notice, line 1, column 1202',
  'Locate in proposed notice, line 1, column 1']);
});
