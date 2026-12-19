/* ===== Project Calendar: project phases + linked furniture bookings ===== */
(function(){
 if(window.tfProjectCalendarReady)return;
 window.tfProjectCalendarReady=true;
 const style=document.createElement('style');
 style.id='tf-project-calendar-style';
 style.textContent=
 '#tf-project-calendar-view{padding:10px 0 28px;color:var(--w)}'+
 '#tf-project-calendar-view .tfcal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin:4px 0 18px}'+
 '#tf-project-calendar-view h1{font-size:26px;margin:0 0 6px}'+
 '#tf-project-calendar-view .tfcal-subtitle{color:var(--m);margin:0;line-height:1.5}'+
 '#tf-project-calendar-view .tfcal-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:var(--p);border:1px solid var(--l);border-radius:12px;padding:12px;margin-bottom:12px}'+
 '#tf-project-calendar-view .tfcal-controls,#tf-project-calendar-view .tfcal-view-switch{display:flex;align-items:center;gap:7px;flex-wrap:wrap}'+
 '#tf-project-calendar-view button{cursor:pointer}'+
 '#tf-project-calendar-view .tfcal-view-switch button.active{background:var(--g);border-color:var(--g);color:#111;font-weight:800}'+
 '#tf-project-calendar-view .tfcal-period{font-weight:800;min-width:190px;text-align:center;font-size:16px}'+
 '#tf-project-calendar-view .tfcal-filters{display:grid;grid-template-columns:repeat(3,minmax(150px,1fr));gap:10px;background:var(--p);border:1px solid var(--l);border-radius:12px;padding:12px;margin-bottom:12px}'+
 '#tf-project-calendar-view .tfcal-filters .field{min-width:0}'+
 '#tf-project-calendar-view .tfcal-filters label{font-size:11px;color:var(--m)}'+
 '#tf-project-calendar-view .tfcal-filters select{background:#111518;color:#fff;border:1px solid #485158;border-radius:7px;padding:9px;width:100%;min-width:0}'+
 '#tf-project-calendar-view .tfcal-kpis{display:flex;gap:9px;flex-wrap:wrap;margin:0 0 12px}'+
 '#tf-project-calendar-view .tfcal-kpi{background:var(--p);border:1px solid var(--l);border-radius:9px;padding:9px 12px;min-width:125px}'+
 '#tf-project-calendar-view .tfcal-kpi b{display:block;font-size:18px;margin-bottom:2px}'+
 '#tf-project-calendar-view .tfcal-kpi span{font-size:11px;color:var(--m)}'+
 '#tf-project-calendar-view .tfcal-content{display:grid;grid-template-columns:minmax(0,1fr) 310px;gap:12px;align-items:start}'+
 '#tf-project-calendar-view .tfcal-main,#tf-project-calendar-view .tfcal-detail{background:var(--p);border:1px solid var(--l);border-radius:12px;padding:12px;min-width:0}'+
 '#tf-project-calendar-view .tfcal-legend{display:flex;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:2px 1px 10px;border-bottom:1px solid var(--l)}'+
 '#tf-project-calendar-view .tfcal-legend-item{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--m)}'+
 '#tf-project-calendar-view .tfcal-dot{width:9px;height:9px;border-radius:3px;display:inline-block;flex:none}'+
 '#tf-project-calendar-view .tfcal-grid-wrap{overflow-x:auto}'+
 '#tf-project-calendar-view .tfcal-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border:1px solid var(--l);border-bottom:0;background:#14181b;min-width:620px}'+'#tf-project-calendar-view .tfcal-week-day{min-width:0;min-height:112px;overflow:hidden}'+
 '#tf-project-calendar-view .tfcal-week:last-child{border-bottom:1px solid var(--l);border-radius:0 0 8px 8px}'+
 '#tf-project-calendar-view .tfcal-week:first-child{border-radius:8px 8px 0 0}'+
 '#tf-project-calendar-view .tfcal-dayhead{grid-row:1;min-width:0;min-height:34px;padding:7px 6px;border-right:1px solid var(--l);border-bottom:1px solid var(--l);font-size:11px;color:var(--m);display:flex;align-items:center;gap:5px}'+
 '#tf-project-calendar-view .tfcal-dayhead:nth-child(7n){border-right:0}'+
 '#tf-project-calendar-view .tfcal-dayhead.outside{opacity:.38}'+
 '#tf-project-calendar-view .tfcal-daynum{font-weight:800;color:var(--w)}'+
 '#tf-project-calendar-view .tfcal-dayhead.today .tfcal-daynum{background:var(--g);color:#111;border-radius:20px;padding:2px 6px}'+
 '#tf-project-calendar-view .tfcal-bar{min-width:0;min-height:19px;height:21px;margin:1px 2px;border:0;border-radius:4px;padding:2px 6px;text-align:left;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-size:10px;line-height:16px;font-weight:700;color:#111}'+
 '#tf-project-calendar-view .tfcal-bar.build{background:#F15A24}'+
 '#tf-project-calendar-view .tfcal-bar.delivery{background:#53B6E6}'+
 '#tf-project-calendar-view .tfcal-bar.show{background:#55B887}'+
 '#tf-project-calendar-view .tfcal-bar.dismantle{background:#A58AE0}'+
 '#tf-project-calendar-view .tfcal-bar.project{background:#9AA6AC}'+
 '#tf-project-calendar-view .tfcal-agenda{display:flex;flex-direction:column;gap:8px}'+
 '#tf-project-calendar-view .tfcal-agenda-row{display:grid;grid-template-columns:115px 1fr auto;gap:12px;align-items:center;background:#14181b;border:1px solid var(--l);border-radius:9px;padding:10px;text-align:left;width:100%}'+
 '#tf-project-calendar-view .tfcal-agenda-date{font-weight:800;font-size:12px}'+
 '#tf-project-calendar-view .tfcal-agenda-main{min-width:0}'+
 '#tf-project-calendar-view .tfcal-agenda-title{font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}'+
 '#tf-project-calendar-view .tfcal-agenda-meta{color:var(--m);font-size:11px;margin-top:3px}'+
 '#tf-project-calendar-view .tfcal-phase-chip{display:inline-block;border-radius:5px;padding:4px 7px;font-size:10px;font-weight:800;white-space:nowrap;color:#111}'+
 '#tf-project-calendar-view .tfcal-phase-chip.build{background:#F15A24}'+
 '#tf-project-calendar-view .tfcal-phase-chip.delivery{background:#53B6E6}'+
 '#tf-project-calendar-view .tfcal-phase-chip.show{background:#55B887}'+
 '#tf-project-calendar-view .tfcal-phase-chip.dismantle{background:#A58AE0}'+
 '#tf-project-calendar-view .tfcal-phase-chip.project{background:#9AA6AC}'+
 '#tf-project-calendar-view .tfcal-detail-title{font-size:17px;font-weight:800;margin:0 0 5px;overflow-wrap:anywhere}'+
 '#tf-project-calendar-view .tfcal-detail-section{border-top:1px solid var(--l);padding-top:12px;margin-top:12px}'+
 '#tf-project-calendar-view .tfcal-detail-section h3{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--m);margin:0 0 9px}'+
 '#tf-project-calendar-view .tfcal-detail-line{display:flex;justify-content:space-between;gap:10px;padding:6px 0;font-size:12px;border-bottom:1px solid rgba(255,255,255,.05)}'+
 '#tf-project-calendar-view .tfcal-detail-line span:first-child{color:var(--m)}'+
 '#tf-project-calendar-view .tfcal-booking{background:#14181b;border:1px solid var(--l);border-radius:8px;padding:9px;margin:8px 0}'+
 '#tf-project-calendar-view .tfcal-booking-head{display:flex;justify-content:space-between;gap:8px;align-items:center;font-size:12px;font-weight:800}'+
 '#tf-project-calendar-view .tfcal-booking small{display:block;color:var(--m);font-size:11px;margin:5px 0 8px}'+
 '#tf-project-calendar-view .tfcal-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:12px}'+
 '#tf-project-calendar-view .tfcal-empty{padding:32px 12px;text-align:center;color:var(--m);font-size:13px;line-height:1.6}'+
 '@media(max-width:1050px){#tf-project-calendar-view .tfcal-content{grid-template-columns:minmax(0,1fr)}}'+
 '@media(max-width:760px){#tf-project-calendar-view .tfcal-head{flex-direction:column}#tf-project-calendar-view .tfcal-filters{grid-template-columns:1fr}#tf-project-calendar-view .tfcal-toolbar{align-items:flex-start}#tf-project-calendar-view .tfcal-period{min-width:140px;text-align:left}#tf-project-calendar-view .tfcal-agenda-row{grid-template-columns:1fr;gap:7px}}';
 style.textContent+='#tf-project-calendar-view .tfcal-brand{display:flex;align-items:center;gap:14px;padding:6px 0 12px;margin-bottom:14px;border-bottom:1px solid #2a3034;cursor:pointer}#tf-project-calendar-view .tfcal-brand img{width:190px;height:48px;object-fit:contain;object-position:left center;flex:none}#tf-project-calendar-view .tfcal-brand span{color:#8f989d;font-size:12px;letter-spacing:.4px}@media(max-width:700px){#tf-project-calendar-view .tfcal-brand img{width:118px;height:32px}#tf-project-calendar-view .tfcal-brand span{display:none}}';
 document.head.appendChild(style);
 const root=document.createElement('section');
 root.id='tf-project-calendar-view';
 root.className='hidden';
 root.innerHTML=
 '<div class="tfcal-brand" id="tfcal-brand" title="Back to Dashboard"><img src="/buildup-logo.svg" alt="buildup logo"><span>FURNITURE CATALOGUE &amp; INVENTORY</span></div>'+
 '<div class="tfcal-head"><div><div class="dashboard-eyebrow">BUILD-UP · FURNITURE PORTAL</div><h1>Project Calendar</h1><p class="tfcal-subtitle">Track build-up, furniture delivery, show and dismantling dates alongside each project’s furniture bookings.</p></div><button type="button" id="tfcal-back">← Dashboard</button></div>'+
 '<div class="tfcal-toolbar"><div class="tfcal-controls"><button type="button" id="tfcal-prev" aria-label="Previous period">‹</button><button type="button" id="tfcal-today">Today</button><button type="button" id="tfcal-next" aria-label="Next period">›</button><div id="tfcal-period" class="tfcal-period"></div></div><div class="tfcal-view-switch"><button type="button" data-tfcal-view="month" class="active">Month</button><button type="button" data-tfcal-view="week">Week</button><button type="button" data-tfcal-view="agenda">Agenda</button></div></div>'+
 '<div class="tfcal-filters"><div class="field"><label for="tfcal-project-status">Project status</label><select id="tfcal-project-status"><option value="active">Active projects</option><option value="completed">Completed projects</option><option value="all">All projects</option></select></div><div class="field"><label for="tfcal-city">City / Location</label><select id="tfcal-city"><option value="">All locations</option></select></div><div class="field"><label for="tfcal-booking-status">Furniture booking</label><select id="tfcal-booking-status"><option value="all" selected>All bookings / no booking</option><option value="active">Active bookings only</option><option value="confirmed">Confirmed</option><option value="partially_dispatched">Partially dispatched</option><option value="dispatched">Dispatched</option><option value="partially_returned">Partially returned</option><option value="returned">Returned</option><option value="cancelled">Cancelled</option></select></div><div class="field" id="tfcal-pm-wrap" style="display:none"><label for="tfcal-pm">Project Manager</label><select id="tfcal-pm"><option value="">All project managers</option></select></div></div>'+
 '<div class="tfcal-kpis" id="tfcal-kpis"></div>'+
 '<div id="tfcal-debug" style="display:none;padding:8px 10px;margin:0 0 10px;border:1px dashed #F15A24;border-radius:8px;color:#f5f6f6;font:12px/1.5 monospace"></div>'+
 '<div class="tfcal-content"><div class="tfcal-main"><div class="tfcal-legend">'+
 '<span class="tfcal-legend-item"><i class="tfcal-dot" style="background:#F15A24"></i>Build-up</span>'+
 '<span class="tfcal-legend-item"><i class="tfcal-dot" style="background:#53B6E6"></i>Furniture delivery</span>'+
 '<span class="tfcal-legend-item"><i class="tfcal-dot" style="background:#55B887"></i>Show</span>'+
 '<span class="tfcal-legend-item"><i class="tfcal-dot" style="background:#A58AE0"></i>Dismantling</span>'+
 '<span class="tfcal-legend-item"><i class="tfcal-dot" style="background:#9AA6AC"></i>General project period</span>'+
 '</div><div id="tfcal-calendar-main"></div></div><aside class="tfcal-detail" id="tfcal-details"><div class="tfcal-empty">Select a project phase on the calendar to see project information and its furniture bookings.</div></aside></div>';
 const modalRoot=document.getElementById('modalRoot');
 if(!modalRoot||!modalRoot.parentNode)throw new Error('Could not attach Project Calendar view.');
 modalRoot.parentNode.insertBefore(root,modalRoot);
 const state={view:'month',anchor:new Date(),selected:null};
 const $cal=id=>root.querySelector('#'+id);
 const pad=n=>String(n).padStart(2,'0');
 const dayKey=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
 const parseDay=v=>{
  if(!v)return null;
  const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if(m){const d=new Date(Number(m[1]),Number(m[2])-1,Number(m[3]));return Number.isNaN(d.getTime())?null:d;}
  const d=new Date(v);return Number.isNaN(d.getTime())?null:new Date(d.getFullYear(),d.getMonth(),d.getDate());
 };
 const fmt=d=>d?d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'—';
 const sameDay=(a,b)=>!!a&&!!b&&dayKey(a)===dayKey(b);
 const daysBetween=(a,b)=>Math.round((b.getTime()-a.getTime())/86400000);
 const addDays=(d,n)=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()+n);return x;};
 const startWeek=d=>addDays(d,-d.getDay());
 const tfCalEsc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const getDetails=p=>p&&p.project_details&&typeof p.project_details==='object'?p.project_details:{};
 const getManager=p=>{
  const d=getDetails(p);
  let v=d.project_manager_name||d.project_manager||d.pm_name||d.assigned_project_manager||p.project_manager||p.assigned_project_manager||p.assigned_to||'';
  if(v&&typeof v==='object')v=v.name||v.full_name||v.email||'';
  return String(v||'').trim();
 };
 const bookingsFor=p=>(bookings||[]).filter(b=>b.project_id===p.id);
 // Match the exact completion rule used by the Project List. A booking that
 // has been fully returned (or has passed its return date) belongs under Done,
 // not in the default active calendar.
 const isDone=p=>{
  if(!p)return true;
  if(String(p.status||'').toLowerCase()==='cancelled')return true;
  if(typeof window.tfProjectDone==='function'){
   try{return !!window.tfProjectDone(p);}catch(e){console.warn('Project completion check failed:',e);}
  }
  return ['completed','complete','done','archived'].includes(String(p.status||'').toLowerCase());
 };
 const phaseClass=k=>k;
 const buildEvents=p=>{
  const d=getDetails(p),out=[];
  const add=(key,label,sv,ev)=>{
   let s=parseDay(sv),e=parseDay(ev);
   if(!s&&!e)return;
   if(!s)s=e;if(!e)e=s;if(e<s)e=s;
   out.push({project:p,projectId:p.id,key:key,label:label,start:s,end:e});
  };
  add('build','Build-up',d.build_up_start,d.build_up_end);
  add('delivery','Furniture delivery',d.furniture_delivery_start||d.delivery_start||d.furniture_delivery_date,d.furniture_delivery_end||d.delivery_end||d.furniture_delivery_date||d.furniture_delivery_start||d.delivery_start);
  add('show','Show',d.show_start,d.show_end);
  add('dismantle','Dismantling',d.dismantling_start,d.dismantling_end);
  if(!out.length){
   const linked=(bookings||[]).filter(b=>b.project_id===p.id&&!['cancelled','returned'].includes(String(b.status||'').toLowerCase()));
   if(linked.length){
    linked.forEach((b,i)=>{
     const from=b.required_from||b.start_date||p.required_from||p.start_date;
     const until=b.required_until||b.end_date||p.required_until||p.end_date||from;
     add('project',linked.length>1?'Furniture booking '+(i+1):'Furniture booking',from,until);
    });
   }else{
    add('project','Project period',p.required_from||p.start_date,p.required_until||p.end_date);
   }
  }
  return out;
 };
 const populateFilters=()=>{
  const loc=$cal('tfcal-city'),pm=$cal('tfcal-pm'),pmWrap=$cal('tfcal-pm-wrap');
  const locations=Array.from(new Set((projects||[]).map(p=>{const d=getDetails(p);return String(d.city||d.location||'').trim();}).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
  const oldLoc=loc.value;
  loc.innerHTML='<option value="">All locations</option>'+locations.map(x=>'<option value="'+tfCalEsc(x)+'">'+tfCalEsc(x)+'</option>').join('');
  if(locations.includes(oldLoc))loc.value=oldLoc;
  const managers=Array.from(new Set((projects||[]).map(getManager).filter(Boolean))).sort((a,b)=>a.localeCompare(b));
  pmWrap.style.display=managers.length?'':'none';
  const oldPm=pm.value;
  pm.innerHTML='<option value="">All project managers</option>'+managers.map(x=>'<option value="'+tfCalEsc(x)+'">'+tfCalEsc(x)+'</option>').join('');
  if(managers.includes(oldPm))pm.value=oldPm;
 };
 const filteredProjects=()=>{
  const projectMode=$cal('tfcal-project-status').value,city=$cal('tfcal-city').value,bookingMode=$cal('tfcal-booking-status').value,pm=$cal('tfcal-pm').value;
  // Use the same project records and active/done classification as the Project List.
  const source=(projects||[]).filter(p=>p&&p.status!=='cancelled');
  return source.filter(p=>{
   const done=isDone(p),bs=bookingsFor(p);
   if(projectMode==='active'&&done)return false;
   if(projectMode==='completed'&&!done)return false;
   const d=getDetails(p),loc=String(d.city||d.location||'').trim();
   if(city&&loc!==city)return false;
   if(pm&&getManager(p)!==pm)return false;
   if(bookingMode==='active'&&!bs.some(b=>b.status!=='cancelled'&&b.status!=='returned'))return false;
   if(bookingMode!=='active'&&bookingMode!=='all'&&!bs.some(b=>b.status===bookingMode))return false;
   return true;
  });
 };
 const renderWeek=(weekStart,events,month)=>{
  const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html='<div class="tfcal-week" style="display:grid!important;visibility:visible!important;grid-template-columns:repeat(7,minmax(0,1fr));grid-auto-rows:minmax(112px,auto);min-width:620px">';
  for(let n=0;n<7;n++){
   const day=addDays(weekStart,n);
   const outside=month&&day.getMonth()!==month.getMonth();
   const today=sameDay(day,new Date());
   const todaysEvents=events.filter(e=>e.start<=day&&e.end>=day).sort((a,b)=>a.start-b.start||String(a.project.project_name||'').localeCompare(String(b.project.project_name||'')));
   html+='<div class="tfcal-week-day'+(outside?' outside':'')+(today?' today':'')+'" style="display:flex!important;visibility:visible!important;flex-direction:column;min-width:0;min-height:112px;padding:6px;border-right:1px solid var(--l);border-bottom:1px solid var(--l);background:'+(today?'rgba(241,90,36,.08)':'#14181b')+'">';
   html+='<div class="tfcal-week-date" style="display:flex;justify-content:space-between;gap:4px;align-items:center;margin-bottom:5px;font-size:11px;color:var(--m)"><b style="font-size:13px;color:'+(today?'#F15A24':'var(--w)')+'">'+day.getDate()+'</b><span>'+dayNames[n]+'</span></div>';
   html+='<div class="tfcal-day-events" style="display:flex;flex-direction:column;gap:3px;min-width:0">';
   todaysEvents.forEach(e=>{
    const label=e.label+' · '+(e.project.project_name||'Untitled project');
    html+='<button type="button" class="tfcal-bar '+phaseClass(e.key)+'" title="'+tfCalEsc(e.project.project_name+' · '+e.label+' · '+fmt(e.start)+' – '+fmt(e.end))+'" style="display:block!important;visibility:visible!important;width:100%;height:auto;min-height:20px;margin:0;padding:3px 4px;white-space:normal;overflow-wrap:anywhere;text-align:left;line-height:1.25" data-tfcal-project="'+tfCalEsc(e.projectId)+'">'+tfCalEsc(label)+'</button>';
   });
   html+='</div></div>';
  }
  html+='</div>';
  return html;
 };
 const renderMonth=(events)=>{
  const first=new Date(state.anchor.getFullYear(),state.anchor.getMonth(),1),last=new Date(state.anchor.getFullYear(),state.anchor.getMonth()+1,0);
  let cursor=startWeek(first),html='<div class="tfcal-grid-wrap">';
  while(cursor<=last||cursor.getDay()!==0){html+=renderWeek(cursor,events,first);cursor=addDays(cursor,7);}
  return html+'</div>';
 };
 const renderWeekView=events=>{
  const start=startWeek(state.anchor);
  return '<div class="tfcal-grid-wrap">'+renderWeek(start,events,null)+'</div>';
 };
 const renderAgenda=events=>{
  if(!events.length)return '<div class="tfcal-empty">No project phases match the selected filters.</div>';
  return '<div class="tfcal-agenda">'+events.slice().sort((a,b)=>a.start-b.start||a.end-b.end).map(e=>{
   const d=getDetails(e.project),bs=bookingsFor(e.project),loc=d.city||d.location||'Location not entered';
   return '<button type="button" class="tfcal-agenda-row" data-tfcal-project="'+tfCalEsc(e.projectId)+'">'+
    '<span class="tfcal-agenda-date">'+fmt(e.start)+(sameDay(e.start,e.end)?'':'<br><span class="muted small">to '+fmt(e.end)+'</span>')+'</span>'+
    '<span class="tfcal-agenda-main"><span class="tfcal-phase-chip '+e.key+'">'+tfCalEsc(e.label)+'</span><span class="tfcal-agenda-title" style="display:block;margin-top:5px">'+tfCalEsc(e.project.project_name||'Untitled project')+'</span><span class="tfcal-agenda-meta">'+tfCalEsc(loc)+' · '+bs.length+' booking(s)</span></span>'+
    '<span>Details →</span></button>';
  }).join('')+'</div>';
 };
 const renderDetails=p=>{
  const host=$cal('tfcal-details');
  if(!p){host.innerHTML='<div class="tfcal-empty">Select a project phase on the calendar to see project information and its furniture bookings.</div>';return;}
  const d=getDetails(p),bs=bookingsFor(p).slice().sort((a,b)=>String(a.required_from||a.start_date||'').localeCompare(String(b.required_from||b.start_date||'')));
  const phases=buildEvents(p);
  const lineHtml=phases.map(e=>'<div class="tfcal-detail-line"><span><i class="tfcal-dot" style="background:'+({build:'#F15A24',delivery:'#53B6E6',show:'#55B887',dismantle:'#A58AE0',project:'#9AA6AC'}[e.key])+';margin-right:6px"></i>'+tfCalEsc(e.label)+'</span><b>'+fmt(e.start)+(sameDay(e.start,e.end)?'':' → '+fmt(e.end))+'</b></div>').join('');
  const bookingHtml=bs.length?bs.map(b=>{
   let ls=[];try{ls=typeof bl==='function'?bl(b.id):[]}catch(e){ls=[];}
   const qty=ls.reduce((sum,x)=>sum+Number(x.quantity||0),0);
   const label=typeof statusName==='function'?statusName(b.status):String(b.status||'Confirmed');
   return '<div class="tfcal-booking"><div class="tfcal-booking-head"><span>'+tfCalEsc(label)+'</span><span>'+ls.length+' item line(s)</span></div><small>'+tfCalEsc(b.required_from||b.start_date||'—')+' → '+tfCalEsc(b.required_until||b.end_date||'—')+' · '+qty+' unit(s)</small><button type="button" data-tfcal-booking="'+tfCalEsc(b.id)+'">View booking details</button></div>';
  }).join(''):'<div class="muted small">No furniture bookings are linked to this project.</div>';
  host.innerHTML='<div class="muted small" style="margin-bottom:5px">SELECTED PROJECT</div>'+
   '<h2 class="tfcal-detail-title">'+tfCalEsc(p.project_name||'Untitled project')+'</h2>'+
   '<div class="muted small">'+tfCalEsc(p.project_code||'')+(p.client_name?' · '+tfCalEsc(p.client_name):'')+'</div>'+
   '<div class="tfcal-detail-section"><h3>Project information</h3>'+
   '<div class="tfcal-detail-line"><span>Venue / Location</span><b>'+tfCalEsc(d.location||'—')+'</b></div>'+
   '<div class="tfcal-detail-line"><span>City</span><b>'+tfCalEsc(d.city||'—')+'</b></div>'+
   '<div class="tfcal-detail-line"><span>Stand / Hall</span><b>'+tfCalEsc(d.stand_number||p.project_code||'—')+' / '+tfCalEsc(d.hall_number||'—')+'</b></div>'+
   (getManager(p)?'<div class="tfcal-detail-line"><span>Project Manager</span><b>'+tfCalEsc(getManager(p))+'</b></div>':'')+
   '</div><div class="tfcal-detail-section"><h3>Project phases</h3>'+lineHtml+'</div>'+
   '<div class="tfcal-detail-section"><h3>Furniture bookings ('+bs.length+')</h3>'+bookingHtml+'</div>'+
   '<div class="tfcal-actions"><button type="button" data-tfcal-project-info="'+tfCalEsc(p.id)+'">Full project details</button></div>';
 };
 const render=()=>{
  populateFilters();
  const list=filteredProjects(),events=list.flatMap(buildEvents).sort((a,b)=>a.start-b.start);
  if(state.selected&&!list.some(p=>p.id===state.selected))state.selected=null;
  const bookingCount=list.reduce((n,p)=>n+bookingsFor(p).filter(b=>b.status!=='cancelled'&&b.status!=='returned').length,0);
  const totalPhases=events.length;
  $cal('tfcal-kpis').innerHTML='<div class="tfcal-kpi"><b>'+list.length+'</b><span>Projects shown</span></div><div class="tfcal-kpi"><b>'+bookingCount+'</b><span>Active furniture bookings</span></div><div class="tfcal-kpi"><b>'+totalPhases+'</b><span>Scheduled phases</span></div>';
  const monthLabel=state.anchor.toLocaleDateString('en-GB',{month:'long',year:'numeric'});
  const weekStart=startWeek(state.anchor),weekEnd=addDays(weekStart,6);
  const agendaStart=new Date(state.anchor.getFullYear(),state.anchor.getMonth(),1),agendaEnd=new Date(state.anchor.getFullYear(),state.anchor.getMonth()+1,0);
  const agendaEvents=events.filter(e=>e.start<=agendaEnd&&e.end>=agendaStart);
  const title=state.view==='month'?monthLabel:state.view==='week'?fmt(weekStart)+' – '+fmt(weekEnd):monthLabel+' · Agenda';
  $cal('tfcal-period').textContent=title;
  root.querySelectorAll('[data-tfcal-view]').forEach(b=>b.classList.toggle('active',b.getAttribute('data-tfcal-view')===state.view));
  let content=state.view==='month'?renderMonth(events):state.view==='week'?renderWeekView(events):renderAgenda(agendaEvents);
  // keep the days and dates visible; only add a short note when no project matches
  const anyProjects=Array.isArray(projects)&&projects.some(p=>p.status!=='cancelled');
  if(!list.length&&anyProjects&&state.view!=='agenda')content='<div class="tfcal-nonote" style="padding:8px 12px;margin-bottom:10px;border:1px dashed #3a4246;border-radius:10px;color:#9aa3a8;font-size:13px">No projects match these filters. Try showing all projects or all booking statuses.</div>'+content;
  else if(!list.length&&state.view==='agenda')content='<div class="tfcal-empty">'+(anyProjects?'No projects match these filters.':'No projects scheduled yet.')+'</div>';
  $cal('tfcal-calendar-main').innerHTML=content;
  const debug=$cal('tfcal-debug');
  if(debug&&new URLSearchParams(location.search).get('calendar-debug')==='1'){
   debug.style.display='block';
   const weeks=Array.from($cal('tfcal-calendar-main').querySelectorAll('.tfcal-week'));
   const first=weeks[0],rect=first?first.getBoundingClientRect():null,css=first?getComputedStyle(first):null;
   debug.textContent='Calendar diagnostics | projects: '+list.length+' | phases: '+events.length+' | generated week rows: '+weeks.length+' | HTML chars: '+content.length+' | first row: '+(first?('display='+css.display+', visibility='+css.visibility+', height='+Math.round(rect.height)+'px, width='+Math.round(rect.width)+'px'):'NOT IN DOM')+' | main height: '+Math.round($cal('tfcal-calendar-main').getBoundingClientRect().height)+'px';
  }
  renderDetails(state.selected?list.find(p=>p.id===state.selected):null);
 };
 const showCalendar=()=>{
  try{
   document.body.classList.remove('tf-catalog-active');
   // The calendar is a standalone page outside #app, so hide the entire app shell.
   const appShell=document.getElementById('app');
   if(appShell)appShell.classList.add('hidden');
   if(typeof hideAppPages==='function')hideAppPages();
   ['dashboardView','projectDetailsPage','catalogView','bookingsView','projectsView','activityView'].forEach(id=>{
    const page=document.getElementById(id);if(page)page.classList.add('hidden');
   });
   // Keep the calendar in its original parent; modalRoot may belong to a different container.
   document.querySelectorAll('#app > section, #app > div').forEach(el=>{
    if(el.id!=='tf-project-calendar-view'&&el.id!=='modalRoot'&&el.id!=='toastRoot')el.classList.add('hidden');
   });
   root.classList.remove('hidden');
   root.style.setProperty('display','block','important');
   root.style.setProperty('visibility','visible','important');
   root.style.setProperty('position','relative','important');
   root.style.setProperty('width','100%','important');
   if(typeof setActiveNav==='function')setActiveNav('dashboard');
   window.scrollTo(0,0);
   state.anchor=new Date();state.view='month';state.selected=null;
   render();
   const count=Array.isArray(projects)?projects.filter(p=>p.status!=='cancelled').length:0;
   // Always keep the calendar (days and dates); with no projects yet, only add a short note above it.
   if(!count){const m=$cal('tfcal-calendar-main');if(m&&!m.querySelector('.tfcal-nonote'))m.insertAdjacentHTML('afterbegin','<div class="tfcal-nonote" style="padding:8px 12px;margin-bottom:10px;border:1px dashed #3a4246;border-radius:10px;color:#9aa3a8;font-size:13px">No projects scheduled yet. When a project has dates, its build-up, furniture delivery, show and dismantling days appear on the calendar.</div>');}
  }catch(err){
   console.error('Project Schedule failed to render:',err);
   root.classList.remove('hidden');
   const msg=tfCalEsc(err&&err.message||err);const stack=tfCalEsc(err&&err.stack||'No stack trace available');root.innerHTML='<div style="padding:24px;color:#fff"><h2>Project Schedule could not load</h2><p>'+msg+'</p><details open style="margin:12px 0;padding:10px;background:#171b1e;border:1px solid #485158;border-radius:8px"><summary>Error details</summary><pre style="white-space:pre-wrap;font-size:11px;color:#cbd2d6">'+stack+'</pre></details><button type="button" onclick="location.reload()">Refresh application</button></div>';
  }
 };
 const restoreDashboard=()=>{
  // Restore the application shell directly. Do not rely only on the calendar's
  // visibility flag: other app navigation helpers may have hidden it meanwhile.
  const appShell=document.getElementById('app');
  const dashboard=document.getElementById('dashboardView');
  root.classList.add('hidden');
  root.style.setProperty('display','none','important');
  if(appShell){appShell.classList.remove('hidden');appShell.style.removeProperty('display');}
  try{if(typeof navDashboard==='function')navDashboard();}catch(err){console.error('Dashboard navigation failed during calendar restore:',err);}
  if(dashboard)dashboard.classList.remove('hidden');
  if(appShell)appShell.classList.remove('hidden');
  if(typeof setActiveNav==='function')setActiveNav('dashboard');
  try{if(typeof renderDashboard==='function')renderDashboard();}catch(err){console.error('Dashboard refresh failed:',err);}
  document.body.classList.remove('tf-catalog-active');
  window.scrollTo(0,0);
 };
 // Back button steps are recorded by project-nav.js; the schedule is one page step ({tf:{p:'calendar'}}).
 const onCal=st=>!!(st&&st.tf&&st.tf.p==='calendar');
 const hideCalendar=()=>{
  const appShell=document.getElementById('app');
  root.classList.add('hidden');
  root.style.setProperty('display','none','important');
  if(appShell){appShell.classList.remove('hidden');appShell.style.removeProperty('display');}
  document.body.classList.remove('tf-catalog-active');
 };
 const open=()=>{showCalendar();};
 window.addEventListener('popstate',e=>{
  // Going back to the schedule shows it; going back anywhere else only hides it (project-nav.js opens the right page).
  if(onCal(e.state)){showCalendar();}
  else if(!root.classList.contains('hidden')){hideCalendar();}
 },true);
 window.addEventListener('pageshow',()=>{
  if(!onCal(history.state)){
   if(!root.classList.contains('hidden'))restoreDashboard();
  }
 });
 window.openProjectCalendar=open;
 window.tfOpenProjectCalendar=open;
 root.addEventListener('click',e=>{
  const back=e.target.closest('#tfcal-back')||e.target.closest('#tfcal-brand');
  if(back){restoreDashboard();return;}
  const view=e.target.closest('[data-tfcal-view]');
  if(view){state.view=view.dataset.tfcalView;render();return;}
  const prev=e.target.closest('#tfcal-prev');
  if(prev){state.anchor=state.view==='week'?addDays(state.anchor,-7):new Date(state.anchor.getFullYear(),state.anchor.getMonth()-1,1);render();return;}
  const next=e.target.closest('#tfcal-next');
  if(next){state.anchor=state.view==='week'?addDays(state.anchor,7):new Date(state.anchor.getFullYear(),state.anchor.getMonth()+1,1);render();return;}
  if(e.target.closest('#tfcal-today')){state.anchor=new Date();render();return;}
  const projectBtn=e.target.closest('[data-tfcal-project]');
  if(projectBtn){state.selected=projectBtn.dataset.tfcalProject;render();return;}
  const bookingBtn=e.target.closest('[data-tfcal-booking]');
  if(bookingBtn&&typeof viewBooking==='function'){viewBooking(bookingBtn.dataset.tfcalBooking);return;}
  const infoBtn=e.target.closest('[data-tfcal-project-info]');
  if(infoBtn&&typeof viewProjectDetails==='function'){viewProjectDetails(infoBtn.dataset.tfcalProjectInfo);return;}
 });
 root.addEventListener('change',e=>{
  if(['tfcal-project-status','tfcal-city','tfcal-booking-status','tfcal-pm'].includes(e.target.id)){state.selected=null;render();}
 });
 const dashboardGrid=document.querySelector('#dashboardView .dashboard-grid');
 if(dashboardGrid){
  let scheduleCard=Array.from(dashboardGrid.querySelectorAll('.dashboard-card')).find(b=>(b.querySelector('b')?.textContent||'').trim()==='Project Schedule'||(b.querySelector('b')?.textContent||'').trim()==='Project Calendar');
  if(!scheduleCard){
   scheduleCard=document.createElement('button');
   scheduleCard.type='button';scheduleCard.className='dashboard-card';
   scheduleCard.innerHTML='<span class="dashboard-card-icon">◷</span><b>Project Schedule</b><small>View project phases and linked furniture bookings</small>';
   dashboardGrid.appendChild(scheduleCard);
  }
  scheduleCard.style.setProperty('display','flex','important');
  scheduleCard.style.setProperty('visibility','visible','important');
  scheduleCard.style.setProperty('opacity','1','important');
  scheduleCard.onclick=window.openProjectCalendar;
 }
 const scheduleCard=Array.from(document.querySelectorAll('#dashboardView .dashboard-card')).find(b=>(b.querySelector('b')?.textContent||'').trim()==='Project Schedule');
 if(scheduleCard){
  scheduleCard.setAttribute('onclick','openProjectCalendar()');
  const title=scheduleCard.querySelector('b'),desc=scheduleCard.querySelector('small');
  if(title)title.textContent='Project Schedule';
  if(desc)desc.textContent='View project phases and linked furniture bookings';
 }
 const hideBase=hideAppPages;
 hideAppPages=function(){hideBase();root.classList.add('hidden');root.style.removeProperty('display');root.style.removeProperty('visibility');document.body.classList.remove('tf-catalog-active');};
})();