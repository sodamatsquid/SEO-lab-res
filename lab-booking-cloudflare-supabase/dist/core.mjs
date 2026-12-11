export const DAY=86400000;
export const toMs=value=>Date.parse(value+':00+09:00');
export const local=ms=>new Date(ms+9*3600000).toISOString().slice(0,16);
export const today=()=>local(Date.now()).slice(0,10);
export const shiftDay=(day,n)=>local(toMs(day+'T00:00')+n*DAY).slice(0,10);
export const minuteLabel=n=>`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
export function dateTime(day,time){
  const raw=time.trim();let h,m;
  if(/^\d{4}$/.test(raw)){h=+raw.slice(0,2);m=+raw.slice(2);}else if(/^\d{1,2}:\d{2}$/.test(raw)){[h,m]=raw.split(':').map(Number);}else throw Error('시간은 09:30 또는 0930처럼 입력해 주세요.');
  if(h>24||m>59||(h===24&&m!==0))throw Error('시간은 00:00~24:00 사이로 입력해 주세요.');
  const base=toMs(day+'T00:00');
  if(!Number.isFinite(base)||local(base).slice(0,10)!==day)throw Error('실제 날짜를 선택해 주세요.');
  return local(base+(h*60+m)*60000);
}
export function clipBooking(booking,day){
  const base=toMs(day+'T00:00'),start=toMs(booking.start),end=toMs(booking.end);
  if(start>=base+DAY||end<=base)return null;
  return {start:Math.max(0,(start-base)/60000),end:Math.min(1440,(end-base)/60000),before:start<base,after:end>base+DAY};
}
export function textColor(hex){
  const rgb=hex.match(/[a-f\d]{2}/gi).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  const l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];return l>.179?'#17121d':'#ffffff';
}
export const fullTime=value=>value.replace('T',' ');
export function normalizeDayInput(value){
 const raw=value.trim(),parts=/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(raw);
 const day=/^\d{8}$/.test(raw)?raw.slice(0,4)+'-'+raw.slice(4,6)+'-'+raw.slice(6):parts?`${parts[1]}-${parts[2].padStart(2,'0')}-${parts[3].padStart(2,'0')}`:raw;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<'2000-01-01'||day>'2100-12-31'||!Number.isFinite(toMs(day+'T00:00'))||local(toMs(day+'T00:00')).slice(0,10)!==day)throw Error('날짜를 2026-10-15 또는 20261015처럼 입력해 주세요.');
 return day;
}
export function parseBookingDate(value,baseDay=today()){
 const raw=String(value||'').trim(),short=/^(\d{1,2})[-./](\d{1,2})$/.exec(raw),year=(baseDay||today()).slice(0,4);
 if(/^\d{4}$/.test(raw))return normalizeDayInput(`${year}-${raw.slice(0,2)}-${raw.slice(2)}`);
 if(short)return normalizeDayInput(`${year}-${short[1]}-${short[2]}`);
 return normalizeDayInput(raw);
}
export function parseDuration(text){
 const raw=String(text||'').trim();let h,m;
 if(/^\d+:\d{2}$/.test(raw)){[h,m]=raw.split(':').map(Number);}
 else if(/^\d{3,6}$/.test(raw)){h=+raw.slice(0,-2);m=+raw.slice(-2);}
 else throw Error('진행 시간은 01:30 또는 1700처럼 입력해 주세요.');
 if(m>59)throw Error('분은 00~59 사이로 입력해 주세요.');
 const total=h*60+m;
 if(total<=0)throw Error('진행 시간은 00:01 이상 입력해 주세요.');
 return total;
}
export function durationMinutes(startDay,startTime,endDay,endTime,baseDay=today()){
 try{
  const sDay=parseBookingDate(startDay,baseDay),eDay=parseBookingDate(endDay,sDay);
  const start=dateTime(sDay,startTime),end=dateTime(eDay,endTime);
  return Math.round((toMs(end)-toMs(start))/60000);
 }catch{return null;}
}
export function endFromDuration(startDay,startTime,totalMinutes,baseDay=today()){
 if(!Number.isInteger(totalMinutes)||totalMinutes<=0)throw Error('진행 시간은 1분 이상 입력해 주세요.');
 const sDay=parseBookingDate(startDay,baseDay),start=dateTime(sDay,startTime),end=local(toMs(start)+totalMinutes*60000),day=end.slice(0,10);
 if(day<'2000-01-01'||day>'2100-12-31')throw Error('종료 날짜가 허용 범위(2000~2100년)를 벗어납니다.');
 return {day,time:end.slice(11),value:end};
}
