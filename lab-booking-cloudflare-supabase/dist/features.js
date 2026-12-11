import {createHistory,HISTORY_KEY,VISIBLE_HISTORY,suggestHistory,retentionCutoff} from './history.mjs';
import {today,shiftDay,durationMinutes,endFromDuration,formatDuration} from './core.mjs';
import {setupMobileBoard} from './mobile.mjs';
export function setupFeatures({api,getState,getDay,toast}){
 const $=id=>document.getElementById(id);let storage;try{storage=localStorage;}catch{}
 const history=createHistory(storage),expanded={people:false,titles:false},details=document.createElement('details');details.className='my-history';
 details.innerHTML='<summary>내 최근 입력 관리</summary><p class="muted">이 브라우저에서 저장한 이름·조건을 이전 기록까지 보관하고 기본 5개씩 보여줍니다. 입력칸에 한 글자만 쳐도 이전 기록에서 최대 5개를 추천합니다. 지워도 실제 예약은 유지됩니다.</p><div id="myHistory"></div>';
 $('titleOptions').after(details);
 const durationBox=document.createElement('div');durationBox.className='duration-box';durationBox.id='durationBox';
 durationBox.innerHTML='<div class="duration-head"><label for="durationHours">진행 시간</label><span id="durationSummary" class="duration-summary" aria-live="polite"></span></div><div class="duration-inputs"><label class="duration-unit"><input id="durationHours" type="number" min="0" max="8760" step="1" inputmode="numeric" aria-label="진행 시간(시간)"><span>시간</span></label><label class="duration-unit"><input id="durationMinutes" type="number" min="0" max="59999" step="1" inputmode="numeric" aria-label="진행 시간(분)"><span>분</span></label></div><p id="durationHelp" class="field-help">시작·종료 시간으로 자동 계산됩니다. 진행 시간을 바꾸면 시작 시간은 고정되고 종료 시간이 변경됩니다.</p>';
 $('timeOptions').nextElementSibling.after(durationBox);
 function syncDurationFromTimes(){
  const mins=durationMinutes($('startDate').value,$('startTime').value,$('endDate').value,$('endTime').value),summary=$('durationSummary');
  if(mins===null){$('durationHours').value='';$('durationMinutes').value='';summary.textContent='시간 입력 중';summary.classList.remove('is-error');return;}
  if(mins<=0){$('durationHours').value='';$('durationMinutes').value='';summary.textContent='종료 시간이 시작보다 늦어야 합니다';summary.classList.add('is-error');return;}
  $('durationHours').value=String(Math.floor(mins/60));$('durationMinutes').value=String(mins%60);
  summary.textContent=formatDuration(mins);summary.classList.remove('is-error');
 }
 function applyDurationToEnd(normalize=false){
  const hRaw=$('durationHours').value.trim(),mRaw=$('durationMinutes').value.trim(),summary=$('durationSummary');
  if(!hRaw&&!mRaw){summary.textContent='진행 시간은 1분 이상 입력해 주세요';summary.classList.add('is-error');return;}
  if(!/^\d*$/.test(hRaw)||!/^\d*$/.test(mRaw)){summary.textContent='0 이상의 정수로 입력해 주세요';summary.classList.add('is-error');return;}
  const total=(hRaw?Number(hRaw):0)*60+(mRaw?Number(mRaw):0);
  if(total<=0){summary.textContent='진행 시간은 1분 이상 입력해 주세요';summary.classList.add('is-error');return;}
  try{
   const next=endFromDuration($('startDate').value,$('startTime').value,total);
   $('endDate').value=next.day;$('endTime').value=next.time;
   summary.textContent=formatDuration(total);summary.classList.remove('is-error');
   if(normalize){$('durationHours').value=String(Math.floor(total/60));$('durationMinutes').value=String(total%60);}
  }catch(e){summary.textContent=e.message;summary.classList.add('is-error');}
 }
 for(const id of ['startDate','startTime','endDate','endTime']){$(id).addEventListener('input',syncDurationFromTimes);$(id).addEventListener('change',syncDurationFromTimes);}
 for(const id of ['durationHours','durationMinutes']){$(id).addEventListener('input',()=>applyDurationToEnd(false));$(id).addEventListener('change',()=>applyDurationToEnd(true));}
 const suggestFields=[['person','people','예약자 이름'],['title','titles','실험 제목 / 조건']].map(([inputId,key,label])=>{
  const input=$(inputId),wrap=document.createElement('div'),list=document.createElement('div');
  input.removeAttribute('list');wrap.className='suggest-field';list.className='suggest-list';list.id=inputId+'Suggest';list.setAttribute('role','listbox');list.setAttribute('aria-label',label+' 이전 입력 추천');list.hidden=true;
  input.before(wrap);wrap.append(input,list);
  let matches=[],active=-1;
  const hide=()=>{list.hidden=true;active=-1;};
  const paintActive=()=>list.querySelectorAll('.suggest-row').forEach((row,i)=>row.classList.toggle('is-active',i===active));
  const choose=value=>{input.value=value;input.dispatchEvent(new Event('input'));hide();};
  const show=()=>{
   if(input.disabled){hide();return;}
   matches=suggestHistory(history.read()[key],input.value,VISIBLE_HISTORY);active=-1;
   if(!matches.length){hide();return;}
   list.replaceChildren(...matches.map(value=>{
    const row=document.createElement('div');row.className='suggest-row';
    const pick=document.createElement('button');pick.type='button';pick.className='suggest-pick';pick.setAttribute('role','option');pick.textContent=value;pick.title=value;
    pick.addEventListener('mousedown',e=>e.preventDefault());pick.onclick=()=>choose(value);
    const del=document.createElement('button');del.type='button';del.className='suggest-remove';del.textContent='×';del.setAttribute('aria-label',label+' 추천 삭제: '+value);del.title='추천에서 삭제';
    del.addEventListener('mousedown',e=>e.preventDefault());
    del.onclick=()=>{history.remove(key,value);renderSuggestions();show();toast('추천에서 지웠습니다. 실제 예약은 유지됩니다.');};
    row.append(pick,del);return row;
   }));
   list.hidden=false;
  };
  input.addEventListener('focus',show);input.addEventListener('click',show);input.addEventListener('input',show);
  input.addEventListener('keydown',event=>{
   if(event.isComposing)return;
   if(event.key==='ArrowDown'){if(list.hidden){show();return;}if(!matches.length)return;event.preventDefault();active=(active+1)%matches.length;paintActive();}
   else if(event.key==='ArrowUp'){if(list.hidden||!matches.length)return;event.preventDefault();active=(active-1+matches.length)%matches.length;paintActive();}
   else if(event.key==='Enter'&&!list.hidden&&active>=0){event.preventDefault();choose(matches[active]);}
   else if(event.key==='Escape'&&!list.hidden){event.preventDefault();event.stopPropagation();hide();}
  });
  return {wrap,show,hide,isOpen:()=>!list.hidden};
 });
 function closeSuggestions(){suggestFields.forEach(f=>f.hide());}
 document.addEventListener('pointerdown',e=>{suggestFields.forEach(f=>{if(!f.wrap.contains(e.target))f.hide();});});
 document.addEventListener('focusin',e=>{suggestFields.forEach(f=>{if(!f.wrap.contains(e.target))f.hide();});});
 $('modal').addEventListener('close',closeSuggestions);
 function renderSuggestions(){
  const data=history.read(),container=$('myHistory');container.replaceChildren();
  for(const [key,label]of [['people','예약자 이름'],['titles','실험 제목 / 조건']]){
   const items=data[key],visible=expanded[key]?items:items.slice(0,VISIBLE_HISTORY);
   const heading=document.createElement('h3');heading.textContent=items.length>VISIBLE_HISTORY?`${label} (총 ${items.length}개 · ${expanded[key]?'전체':'최근 '+VISIBLE_HISTORY+'개'} 표시)`:label;container.append(heading);
   if(!items.length){const p=document.createElement('p');p.className='muted';p.textContent='아직 저장한 입력이 없습니다.';container.append(p);}
   for(const value of visible){
    const row=document.createElement('div');row.className='history-item';
    const use=document.createElement('button');use.type='button';use.textContent=value;use.title=value;
    use.onclick=()=>{$(key==='people'?'person':'title').value=value;$(key==='people'?'person':'title').dispatchEvent(new Event('input'));closeSuggestions();};
    const remove=document.createElement('button');remove.type='button';remove.textContent='삭제';remove.setAttribute('aria-label',label+' 추천 삭제: '+value);
    remove.onclick=()=>{history.remove(key,value);renderSuggestions();toast('추천에서 지웠습니다. 실제 예약은 유지됩니다.');};row.append(use,remove);container.append(row);
   }
   if(items.length>VISIBLE_HISTORY){
    const toggle=document.createElement('button');toggle.type='button';toggle.className='history-more';
    toggle.textContent=expanded[key]?`최근 ${VISIBLE_HISTORY}개만 보기`:`이전 기록 더 보기 (${items.length-VISIBLE_HISTORY}개)`;
    toggle.onclick=()=>{expanded[key]=!expanded[key];renderSuggestions();};container.append(toggle);
   }
  }
  suggestFields.forEach(f=>{if(f.isOpen())f.show();});
 }
 window.addEventListener('storage',event=>{if(event.key===HISTORY_KEY||event.key===null)renderSuggestions();});
 function remember(editing,person,title){
  if(!editing||person.trim()!==editing.person)history.remember('people',person);
  if(!editing||title.trim()!==editing.title)history.remember('titles',title);
  renderSuggestions();
 }
 function onModalOpen(){closeSuggestions();syncDurationFromTimes();}
 const {applyZoom}=setupMobileBoard({getDay});
 const download=document.createElement('button');download.id='exportRecords';download.textContent='기록 다운로드';document.querySelector('.toolbar .nav').prepend(download);
 const dialog=document.createElement('dialog');dialog.id='exportDialog';dialog.setAttribute('aria-labelledby','exportTitle');
 dialog.innerHTML=`<form id="exportForm" novalidate><div class="dialog-heading"><h2 id="exportTitle">예약 기록 다운로드</h2><button type="button" id="closeExport" aria-label="다운로드 창 닫기">×</button></div>
 <p class="muted">기간과 조건에 맞는 예약을 엑셀(.xlsx)로 저장합니다. 예약 데이터는 변경되지 않습니다.</p>
 <div class="times"><div><label for="exportFrom">시작 날짜</label><input id="exportFrom" type="date" min="2000-01-01" max="2100-12-31" required></div><div><label for="exportTo">종료 날짜</label><input id="exportTo" type="date" min="2000-01-01" max="2100-12-31" required></div></div>
 <div class="export-presets"><button type="button" id="exportMonth">선택한 달</button><button type="button" id="exportRecent">최근 4개월</button></div>
 <label for="exportPersonChoice">예약자 이름 (선택)</label><select id="exportPersonChoice"><option value="">전체 예약자</option></select><input id="exportPerson" hidden maxlength="40" autocomplete="off" aria-label="예약자 이름 직접 검색" placeholder="이름 일부로 검색 가능"><p id="exportPeopleStatus" class="field-help" role="status"></p>
 <div class="times"><div><label for="exportCategory">장비 종류</label><select id="exportCategory"></select></div><div><label for="exportEquipment">장비</label><select id="exportEquipment"></select></div></div>
 <label for="exportOrder">엑셀 정렬</label><select id="exportOrder"><option value="date">시작 날짜순</option><option value="equipment">장비별 · 시작 날짜순</option><option value="category">장비 종류별 · 장비별 · 시작 날짜순</option></select>
 <label class="check"><input id="exportCancelled" type="checkbox"> 취소된 예약도 포함</label>
 <p class="muted">선택 기간과 겹치는 예약을 한 시트에 정리합니다. 사용 시간은 시간(h)·분(min)으로 나누며, 내부 ID와 버전 정보는 넣지 않습니다. 최대 366일 / 20,000건입니다.</p>
 <p id="retentionInfo" class="muted"></p><div id="exportError" class="error" role="alert"></div><p id="exportStatus" role="status"></p>
 <div class="actions"><button type="button" id="cancelExport">닫기</button><button type="submit" class="primary" id="saveExport">엑셀 다운로드</button></div></form>`;
 document.body.append(dialog);
 let peopleSeq=0,peopleTimer;
 const peopleFilters=()=>({from:$('exportFrom').value,to:$('exportTo').value,category:$('exportCategory').value,equipmentId:$('exportEquipment').value,includeCancelled:$('exportCancelled').checked});
 function fillPeople(names,selected){
  const unique=[...new Set(names)].sort((a,b)=>a.localeCompare(b,'ko'));
  if(selected.startsWith('person:')&&!unique.includes(selected.slice(7)))unique.push(selected.slice(7));
  $('exportPersonChoice').replaceChildren(new Option('전체 예약자',''),...unique.map(p=>new Option(p,'person:'+p)),new Option('직접 입력 / 이름 일부 검색','custom'));
  $('exportPersonChoice').value=selected;$('exportPerson').hidden=selected!=='custom';
 }
 async function loadPeople(){
  if(!dialog.open)return;const seq=++peopleSeq,filters=peopleFilters();
  if(!filters.from||!filters.to||filters.from>filters.to)return;
  $('exportPeopleStatus').textContent='선택 기간의 이름을 불러오는 중…';
  try{const names=await api.exportPeople(filters);if(seq!==peopleSeq||!dialog.open)return;fillPeople(names,$('exportPersonChoice').value);$('exportPeopleStatus').textContent='선택 기간·장비 조건의 예약자입니다. 직접 입력도 가능합니다.';}
  catch(e){if(seq!==peopleSeq||!dialog.open)return;fillPeople(getState().bookings.map(b=>b.person),$('exportPersonChoice').value);$('exportPeopleStatus').textContent=e.message+' 현재 날짜의 이름만 표시하며 직접 입력은 가능합니다.';}
 }
 function queuePeople(){++peopleSeq;clearTimeout(peopleTimer);peopleTimer=setTimeout(loadPeople,180);}
 dialog.addEventListener('close',()=>{++peopleSeq;clearTimeout(peopleTimer);});
 $('exportPersonChoice').onchange=()=>{$('exportPerson').hidden=$('exportPersonChoice').value!=='custom';if(!$('exportPerson').hidden)$('exportPerson').focus();};
 for(const id of ['exportFrom','exportTo','exportEquipment','exportCancelled'])$(id).onchange=queuePeople;
 function fillExportEquipment(){const category=$('exportCategory').value;$('exportEquipment').replaceChildren(new Option('전체 장비',''),...getState().equipment.filter(e=>!category||e.category===category).map(e=>new Option(e.name+(e.active?'':' (사용 중지)'),e.id)));}
 $('exportCategory').onchange=()=>{fillExportEquipment();queuePeople();};
 function chooseMonth(){const first=getDay().slice(0,7)+'-01',date=new Date(first+'T00:00Z');date.setUTCMonth(date.getUTCMonth()+1);$('exportFrom').value=first;$('exportTo').value=shiftDay(date.toISOString().slice(0,10),-1);}
 download.onclick=()=>{chooseMonth();$('exportPerson').value='';$('exportCancelled').checked=false;$('exportPersonChoice').value='';$('exportPerson').hidden=true;$('exportCategory').replaceChildren(new Option('전체 종류',''),...[...new Set(getState().equipment.map(e=>e.category))].map(c=>new Option(c,c)));$('exportOrder').value='date';fillExportEquipment();$('exportError').textContent='';$('exportStatus').textContent='';$('retentionInfo').textContent='보관 기준: 오늘 기준 '+retentionCutoff(today())+' 00:00 전에 종료된 예약은 자동 정리가 활성화되면 삭제됩니다. 필요한 기록은 미리 내려받아 주세요. 작동 여부는 관리자가 Supabase에서 확인합니다.';dialog.showModal();loadPeople();};
 $('exportMonth').onclick=()=>{chooseMonth();queuePeople();};$('exportRecent').onclick=()=>{$('exportFrom').value=retentionCutoff(today());$('exportTo').value=today();queuePeople();};
 $('closeExport').onclick=$('cancelExport').onclick=()=>dialog.close();
 $('exportForm').onsubmit=async event=>{
  event.preventDefault();$('exportError').textContent='';$('exportStatus').textContent='';
  const exactPerson=$('exportPersonChoice').value.startsWith('person:');
  const order=$('exportOrder').value,filters={category:$('exportCategory').value,from:$('exportFrom').value,to:$('exportTo').value,person:$('exportPersonChoice').value==='custom'?$('exportPerson').value.trim():$('exportPersonChoice').value.slice(7),equipmentId:$('exportEquipment').value,includeCancelled:$('exportCancelled').checked};
  try{
   if(!filters.from||!filters.to||filters.from>filters.to)throw Error('시작 날짜와 종료 날짜를 올바르게 선택해 주세요.');
   if((Date.parse(filters.to)-Date.parse(filters.from))/86400000>=366)throw Error('한 번에 최대 366일까지 선택해 주세요.');
   $('saveExport').disabled=true;$('exportStatus').textContent='기록을 불러와 엑셀 파일을 만들고 있습니다…';
   const result=await api.exportBookings(filters);
   if(exactPerson)result.bookings=result.bookings.filter(b=>b.person===filters.person);
   if(!result.bookings.length){$('exportStatus').textContent='조건에 맞는 예약이 없습니다. 기간이나 검색 조건을 바꿔 주세요.';return;}
 const {createBookingWorkbook}=await import('./export-xlsx.mjs');
 result.filters.order=order;
   const bytes=createBookingWorkbook(result),blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),url=URL.createObjectURL(blob),link=document.createElement('a');
   link.href=url;link.download=`예약기록_${filters.from}_${filters.to}.xlsx`;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   $('exportStatus').textContent=`${result.bookings.length.toLocaleString()}건의 파일을 만들었습니다. 브라우저 다운로드 목록에서 확인해 주세요.`;
  }catch(e){$('exportStatus').textContent='';$('exportError').textContent=e.message;}finally{$('saveExport').disabled=false;}
 };
 return {renderSuggestions,remember,applyZoom,onModalOpen};
}
