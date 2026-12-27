// Convert a saved HTML notice into editable text. The template stays detached.
export function importNoticeHtml(html,doc=document){
 if(typeof html!=='string'||html.length>256000)throw Error('HTML must be under 256,000 characters.');
 const template=doc.createElement('template');template.innerHTML=html;
 const root=template.content;
 const lines=[],warnings=[];
 // Visible asides, headers and footers can contain policy exceptions.
 if(root.querySelector('nav,header,footer,aside,form'))warnings.push('Check navigation and supplementary sections against the original notice.');
 for(const node of root.querySelectorAll('script,style,noscript,template,iframe,object,embed,svg,canvas,[hidden],[aria-hidden="true"]')){
  if(!['SCRIPT','STYLE','TEMPLATE'].includes(node.tagName)&&node.textContent.trim())warnings.push('Some hidden or embedded text was omitted. Check the original notice.');
  node.remove();
 }
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const add=s=>{if(s)lines.push(s);};
 function walk(node,depth=0){
  if(node.nodeType===3){add(clean(node.textContent));return;}
  if(node.nodeType!==1&&node.nodeType!==11)return;
  const tag=node.nodeName.toLowerCase();
  if(/^h[1-6]$/.test(tag)){add('#'.repeat(Number(tag[1]))+' '+clean(node.textContent));return;}
  if(tag==='table'){
   const rows=[...node.querySelectorAll('tr')].filter(r=>r.closest('table')===node);
   const cells=rows.map(r=>[...r.children].filter(c=>['TD','TH'].includes(c.tagName)));
   const rectangular=cells.length>=2&&cells[0].every(c=>c.tagName==='TH')&&
    cells.every(row=>row.length===cells[0].length&&row.every(c=>!c.hasAttribute('colspan')&&!c.hasAttribute('rowspan')&&!c.querySelector('table')&&!clean(c.textContent).includes('|')));
   if(rectangular){
    for(const row of cells)add(row.map(c=>clean(c.textContent)).join(' | '));
   }else{
    warnings.push('A complex table was retained as plain row text for review.');
    for(const row of cells)add(row.map(c=>clean(c.textContent)).join(' · '));
   }
   return;
  }
  if(tag==='li'){
   const copy=node.cloneNode(true);for(const nested of copy.querySelectorAll('ul,ol'))nested.remove();
   add('  '.repeat(depth)+'- '+clean(copy.textContent));
   for(const nested of node.children)if(['UL','OL'].includes(nested.tagName))walk(nested,depth+1);
   return;
  }
  if(['p','blockquote','dt','dd'].includes(tag)){add(clean(node.textContent));return;}
  for(const child of node.childNodes)walk(child,depth);
 }
 walk(root);
 const text=lines.join('\n');
 if(!text)throw Error('No readable notice text was found.');
 if(text.length>16000)throw Error('Converted notice exceeds 16,000 characters. Save a smaller section.');
 return {text,warnings:[...new Set(warnings)]};
}
