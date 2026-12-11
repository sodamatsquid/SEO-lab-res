// These suggestions belong only to this browser. Never seed them from shared bookings.
export const HISTORY_KEY='lab-booking.my-inputs.v1';
export const MAX_HISTORY=200;
export const VISIBLE_HISTORY=5;
const CHOSUNG='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function charMatches(targetChar,queryChar){
  if(targetChar===queryChar)return true;
  const idx=CHOSUNG.indexOf(queryChar);
  if(idx===-1)return false;
  const code=targetChar.charCodeAt(0);
  return code>=0xac00&&code<=0xd7a3&&Math.floor((code-0xac00)/588)===idx;
}
function matchPosition(item,query){
  const target=item.toLocaleLowerCase(),q=query.toLocaleLowerCase();
  const direct=target.indexOf(q);
  if(direct!==-1)return direct;
  if(!/[ㄱ-ㅎ]/.test(q))return -1;
  for(let i=0;i<=target.length-q.length;i++){
    let ok=true;
    for(let j=0;j<q.length;j++){if(!charMatches(target[i+j],q[j])){ok=false;break;}}
    if(ok)return i;
  }
  return -1;
}
export function suggestHistory(items,query='',limit=VISIBLE_HISTORY){
  const list=Array.isArray(items)?items:[],q=String(query||'').trim();
  if(!q)return list.slice(0,limit);
  const starts=[],contains=[];
  for(const item of list){
    const pos=matchPosition(item,q);
    if(pos===0)starts.push(item);
    else if(pos>0)contains.push(item);
  }
  return [...starts,...contains].slice(0,limit);
}
export function createHistory(storage){
  let memory={people:[],titles:[]},sessionOnly=false;
  const clean=data=>Object.fromEntries(['people','titles'].map(key=>[key,[...new Set((Array.isArray(data?.[key])?data[key]:[]).filter(x=>typeof x==='string').map(x=>x.trim()).filter(x=>x&&x.length<=(key==='people'?40:160)))].slice(0,MAX_HISTORY)]));
  function read(){if(!sessionOnly)try{const raw=storage?.getItem(HISTORY_KEY);if(raw)memory=clean(JSON.parse(raw));else if(storage)memory={people:[],titles:[]};}catch{}return clean(memory);}
  function write(data){memory=clean(data);try{storage?.setItem(HISTORY_KEY,JSON.stringify(memory));}catch{sessionOnly=true;}return clean(memory);}
  return {read,latest(key){return read()[key][0]||'';},remember(key,value){const data=read();value=value.trim();if(value)data[key]=[value,...data[key].filter(x=>x!==value)];return write(data);},remove(key,value){const data=read();data[key]=data[key].filter(x=>x!==value);return write(data);}};
}
export function retentionCutoff(day){
  const [year,month,date]=day.split('-').map(Number),target=new Date(Date.UTC(year,month-5,1));
  const last=new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate();
  target.setUTCDate(Math.min(date,last));return target.toISOString().slice(0,10);
}
