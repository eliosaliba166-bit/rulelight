import {sourceSegments} from './core.mjs';

// Map only the sourceSegments ID to an exact UTF-16 range in the original
// string. Offsets never fall back to a global quote search.
function heading(line){
 const text=line.trim();
 const m=text.match(/^#{1,6}\s+(.+?)\s*#*$/)||
  text.match(/^((?:section|part|chapter)\s+\d+(?:\.\d+)*\s*[:–—-]\s*[^.!?]{2,90})$/i);
 return m?{label:m[1].trim(),level:text.match(/^#+/)?.[0].length||1}:null;
}
export function indexSourceOccurrences(text,version){
 if(typeof text!=='string'||text.length>16000||!['old','new'].includes(version))return [];
 // Splitting on LF preserves CR in the line. Advancing by the original
 // lengths keeps offsets correct for LF, CRLF and Unicode surrogate pairs.
 const lines=text.split('\n'),starts=[],paths=[];let offset=0,stack=[];
 for(const line of lines){
  starts.push(offset);offset+=line.length+1;
  const h=heading(line);
  if(h){
   stack=stack.filter(x=>x.level<h.level);stack.push(h);
  }
  paths.push(stack.map(x=>x.label));
 }
 const cursors=new Map(),entries=[];
 for(const segment of sourceSegments(text,version)){
  const lineNumber=Number(segment.id.split(':')[0]),line=lines[lineNumber];
  if(line===undefined)continue;
  // Each cell in one fee-table row refers to the same original line.
  const from=segment.table?0:(cursors.get(lineNumber)||0);
  const local=line.indexOf(segment.quote,from);
  if(local<0)continue;
  if(!segment.table)cursors.set(lineNumber,local+segment.quote.length);
  const start=starts[lineNumber]+local,end=start+segment.quote.length;
  if(text.slice(start,end)!==segment.quote)continue;
  entries.push({id:version+':'+segment.id,version,line:lineNumber+1,column:local+1,
   headingPath:paths[lineNumber],start,end,quote:segment.quote});
 }
 return entries;
}
export function findSourceOccurrence(index,id,expectedQuote){
 if(!Array.isArray(index)||typeof id!=='string'||!/^(?:old|new):\d+:\d+$/.test(id))return null;
 const hit=index.find(item=>item.id===id);
 if(!hit||expectedQuote!==undefined&&hit.quote!==expectedQuote)return null;
 return hit;
}
