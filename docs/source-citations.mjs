export function validateSourceCitations(input={}){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid source citations.');
 const out={};
 for(const side of ['previous','proposed']){
  const item=input[side];if(item===undefined)continue;
  if(!item||typeof item!=='object'||Array.isArray(item))throw Error('Invalid '+side+' citation.');
  const url=String(item.url??'').trim(),date=String(item.date??'').trim();
  if(url){
   let parsed;try{parsed=new URL(url);}catch{throw Error('Enter a valid public '+side+' source URL.');}
   if(url.length>2048||!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password||parsed.search)
    throw Error('Use an HTTP(S) source URL without credentials or query parameters.');
  }
  if(date){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Enter a valid '+side+' publication date.');
   const parsed=new Date(date+'T00:00:00Z');
   if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)
    throw Error('Enter a valid '+side+' publication date.');
  }
  if(url||date)out[side]={...(url?{url}:{}),...(date?{date}:{})};
 }
 return out;
}
