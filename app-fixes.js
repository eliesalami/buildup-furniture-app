
/* ===== buildup fixes: reservations, done projects, cancel project ===== */
function tfToday() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function tfProjectActive(b) { return !b.project_id || projects.some(function (x) { return x.id === b.project_id; }); }
function tfOpen(b) { return b.status !== 'cancelled' && b.status !== 'returned'; }
function tfEnd(b) { const p = project(b); return b.required_until || b.end_date || p.required_until || p.end_date || ''; }
// A booking is done when it was returned, or when its end date (the day the furniture is back) has passed.
function tfDone(b) { return b.status === 'returned' || (tfOpen(b) && !!tfEnd(b) && tfEnd(b) < tfToday()); }
function tfProjectDone(p) {
  const bs = bookings.filter(function (b) { return b.project_id === p.id && b.status !== 'cancelled'; });
  return bs.length > 0 && bs.every(tfDone);
}
function tfHeldByInactive() { return bookings.filter(function (b) { return tfOpen(b) && b.project_id && !projects.some(function (x) { return x.id === b.project_id; }); }); }
function tfNotBack(b) { return b.status !== 'cancelled' && b.status !== 'returned' && tfDone(b) && bl(b.id).some(function (l) { return num(l.dispatched) > num(l.returned); }); }

// Stock: only the same item counts, and cancelled or finished bookings never hold furniture.
available = function (it, from = $('startDate').value, to = $('endDate').value, ex = '') {
  let r = 0;
  for (const x of reservations) {
    if (x.booking_id === ex) continue;
    const fid = x.furniture_id !== undefined ? x.furniture_id : x.item_id;
    if (fid && fid !== it.id) continue;
    const bk = bookings.find(function (b) { return b.id === x.booking_id; });
    if (bk && (!tfProjectActive(bk) || bk.status === 'cancelled' || tfDone(bk))) continue;
    if (overlap(from, to, x.required_from, x.required_until)) r += num(x.reserved_quantity);
  }
  return Math.max(0, num(it.quantity) - num(it.issue_quantity) - r);
};

function tfShowDone() { if ($('bookingStatus')) { $('bookingStatus').value = '__done'; } renderBookings(); }

// Bookings list: active bookings by default; finished ones move to the Done view.
renderBookings = function () {
  const q = ($('bookingSearch')?.value || '').toLowerCase();
  const st = $('bookingStatus') ? $('bookingStatus').value : '__active';
  const arr = bookings.filter(function (b) {
    const p = project(b);
    const hit = !q || (p.project_name || b.project_name || '').toLowerCase().includes(q) || (p.project_code || b.project_code || '').toLowerCase().includes(q);
    let ok;
    if (st === '__active') ok = tfOpen(b) && !tfDone(b) && tfProjectActive(b);
    else if (st === '__done') ok = tfDone(b);
    else ok = !st || b.status === st;
    return hit && ok;
  });
  const held = (role === 'owner' || role === 'manager') ? tfHeldByInactive() : [];
  const notBack = (role === 'owner' || role === 'manager') ? bookings.filter(tfNotBack) : [];
  let notice = '';
  if (held.length) notice += `<div class='panel' style='border-color:#F15A24;margin-bottom:12px'><b>${held.length} booking(s) belong to cancelled projects and may still hold stock.</b> <button class='primary' onclick='tfReleaseHeld()'>Release this stock</button></div>`;
  if (notBack.length) notice += `<div class='panel' style='border-color:#F15A24;margin-bottom:12px'><b>${notBack.length} finished booking(s) have furniture dispatched but no return recorded.</b> They are treated as back in the store. <button onclick='tfShowDone()'>Review</button></div>`;
  const rowsHtml = arr.map(function (b) {
    const p = project(b), active = tfProjectActive(b), done = tfDone(b), dead = b.status === 'cancelled' || !active || done;
    const its = bl(b.id).map(function (l) {
      return `<div class='item-list'>${photoHtml(l.furniture_id)}<span>${esc(l.item_code || '')} × ${num(l.quantity)}<div class='muted small'>${esc(l.description || '')}</div></span></div>`;
    }).join('');
    let label;
    if (b.status === 'cancelled') label = `<b style='color:#ff8a80'>Cancelled</b>`;
    else if (!active && tfOpen(b)) label = `<b style='color:#ff8a80'>Project cancelled</b>`;
    else if (b.status === 'returned') label = statusName(b.status);
    else if (done) label = tfNotBack(b) ? `Done<div class='muted small'>return not recorded</div>` : 'Done';
    else label = statusName(b.status);
    const edit = b.status !== 'cancelled' && !done ? `<button onclick='editBooking(&quot;${b.id}&quot;)'>Edit</button>` : '';
    const wh = (role === 'owner' || role === 'manager') && b.status !== 'cancelled' ? `<button onclick='warehouse(&quot;${b.id}&quot;)'>Dispatch / Return</button>` : '';
    const cancel = tfOpen(b) && !done ? `<button class='danger' onclick='cancelBooking(&quot;${b.id}&quot;)'>Cancel</button>` : '';
    return `<tr${dead ? ` style='opacity:.6'` : ''}><td><b>${esc(p.project_name || b.project_name || '—')}</b><div class='muted small'>${esc(p.project_code || b.project_code || '')}</div></td><td>${esc(p.client_name || b.customer || '—')}</td><td>${esc(b.required_from || b.start_date || p.start_date || '')} → ${esc(b.required_until || b.end_date || p.end_date || '')}</td><td>${its}</td><td>${label}</td><td><div class='row'>${edit}<button onclick='viewBooking(&quot;${b.id}&quot;)'>View</button>${wh}${cancel}</div></td></tr>`;
  }).join('');
  const emptyText = st === '__active' ? 'No active bookings.' : (st === '__done' ? 'No finished bookings yet.' : 'No bookings found.');
  const table = arr.length
    ? `<table><thead><tr><th>Project</th><th>Customer</th><th>Period</th><th>Furniture / Photos</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rowsHtml}</tbody></table>`
    : `<div class='empty'>${emptyText}</div>`;
  $('bookingsTable').innerHTML = notice + table;
};

// Project list: active projects by default; finished projects are under Done projects.
var tfProjView = 'active';
function tfSetProjView(v) { tfProjView = v; renderProjects(); }
renderProjects = function () {
  const list = projects.filter(function (p) { return tfProjView === 'done' ? tfProjectDone(p) : !tfProjectDone(p); });
  const bar = `<div class='row' style='margin-bottom:10px'><span class='muted small'>Show</span><select onchange='tfSetProjView(this.value)'><option value='active'${tfProjView === 'active' ? ' selected' : ''}>Active projects</option><option value='done'${tfProjView === 'done' ? ' selected' : ''}>Done projects</option></select></div>`;
  if (!list.length) { $('projectsTable').innerHTML = bar + `<div class='empty'>${tfProjView === 'done' ? 'No done projects yet.' : 'No active projects.'}</div>`; return; }
  const rowsHtml = list.map(function (p) {
    const its = projectLines(p.id), bs = bookings.filter(function (b) { return b.project_id === p.id; });
    const content = its.map(function (x) {
      return `<div class='item-list'>${photoHtml(x.line.furniture_id)}<span>${esc(x.line.item_code || '')} × ${num(x.line.quantity)}<div class='muted small'>${esc(x.line.description || '')}</div></span></div>`;
    }).join('') || `<span class='muted small'>No furniture booked</span>`;
    const done = tfProjectDone(p);
    const cancel = (role === 'owner' || role === 'manager') && !done && p.status !== 'cancelled' ? `<button class='danger' onclick='archiveProject(&quot;${p.id}&quot;)'>Cancel Project</button>` : '';
    return `<tr${done ? ` style='opacity:.7'` : ''}><td><b>${esc(p.project_name)}</b>${p.project_details && String(p.project_details.notes || '').trim() ? `<span title='This project has notes' aria-label='This project has notes' style='display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:3px 7px;border-radius:12px;background:rgba(241,90,36,.14);color:#F15A24;font-size:11px;font-weight:700;vertical-align:middle;white-space:nowrap'>📝 Notes</span>` : ''}<div class='muted small'>${esc(p.project_code || '')}</div></td><td>${esc(p.client_name || '—')}</td><td>${esc(p.required_from || p.start_date)} → ${esc(p.required_until || p.end_date)}</td><td>${content}</td><td>${done ? 'Done' : 'Active'} · ${bs.length} booking(s)</td><td><div class='row'><button onclick='loadProject(&quot;${p.id}&quot;)'>Select / Edit</button><button onclick='exportProjectOrder(&quot;${p.id}&quot;)'>Export Project</button>${cancel}</div></td></tr>`;
  }).join('');
  $('projectsTable').innerHTML = bar + `<table><thead><tr><th>Project</th><th>Customer</th><th>Dates</th><th>Furniture / Photos</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
};

// Owner: free the stock held by bookings of projects that were already cancelled.
async function tfReleaseHeld() {
  const held = tfHeldByInactive();
  if (!held.length) return;
  if (!confirm(`Release the stock held by ${held.length} booking(s) of cancelled projects? They will be marked Cancelled.`)) return;
  let done = 0, fail = null;
  for (const b of held) {
    const r = await sb.rpc('cancel_furniture_booking', { p_booking_id: b.id });
    if (r.error) { fail = r.error.message; break; }
    done++;
  }
  toast(fail ? `Released ${done}. Stopped: ${fail}` : `Stock released for ${done} booking(s).`);
  await load(); showTab('bookings');
}

// Cancel Project: cancels its bookings first (so the stock is released), then removes it from the project list.
archiveProject = async function (id) {
  const p = projects.find(function (x) { return x.id === id; });
  if (!p) return;
  const open = bookings.filter(function (b) { return b.project_id === id && tfOpen(b); });
  const out = open.filter(function (b) { return bl(b.id).some(function (l) { return num(l.dispatched) > num(l.returned); }); });
  if (out.length) { toast('Return the dispatched furniture first (Dispatch / Return), then cancel the project.'); return; }
  if (!confirm(`Cancel project '${p.project_name}'? Its ${open.length} booking(s) will be cancelled and the furniture released back to stock. The history stays in the Bookings list as Cancelled.`)) return;
  try {
    for (const b of open) {
      const r = await sb.rpc('cancel_furniture_booking', { p_booking_id: b.id });
      if (r.error) throw r.error;
    }
    const { error } = await sb.rpc('archive_furniture_project', { p_project_id: id });
    if (error) throw error;
    toast('Project cancelled and its stock released.');
    await load(); showTab('projects');
  } catch (e) { toast(e.message || String(e)); }
};

// The filter boxes were connected to the old list function, so reconnect them to the new one.
if ($('bookingSearch')) $('bookingSearch').oninput = function () { renderBookings(); };
if ($('bookingStatus')) $('bookingStatus').onchange = function () { renderBookings(); };

/* ===== Excel import: safer quantity reading, review list and duplicate warnings ===== */
importQuantity = function (v) {
  const raw = excelCellText(v), s = raw.replace(/,/g, '').trim();
  if (!s) return { valid: false, quantity: 0, text: raw };
  let m = s.match(/^(-?[0-9]+(?:[.][0-9]+)?)[ ]*(?:nos?[.]?|pcs?[.]?|units?)?$/i);
  if (m) {
    const n = Number(m[1]);
    return Number.isFinite(n) && n >= 0 && Number.isInteger(n) ? { valid: true, quantity: n, text: raw } : { valid: false, quantity: 0, text: raw };
  }
  m = s.match(/=[ ]*([0-9]+)[ ]*$/);
  if (m) return { valid: true, quantity: Number(m[1]), text: raw, converted: true };
  if (/^[0-9]+([ ]*[+][ ]*[0-9]+)+$/.test(s)) return { valid: true, quantity: s.match(/[0-9]+/g).reduce(function (a, b) { return a + Number(b); }, 0), text: raw, converted: true };
  m = s.match(/^([0-9]+)[ ]*(?:(?:USED|SETS?|PCS?[.]?|PIECES?|PAIRS?|CARTS?|KITS?|ROLLS?|NOS?[.]?|ONLY|OK|FULL|SAMPLE|NEW|OLD|BAGS?|PKTS?[.]?|PACKETS?|BOX(?:ES)?)[ ]*)*(?:[(].*[)])?$/i);
  if (m) return { valid: true, quantity: Number(m[1]), text: raw, converted: true };
  return { valid: false, quantity: 0, text: raw };
};

function tfImportIssues(staged) {
  const bySheet = new Map(), byCode = new Map();
  for (const x of staged) {
    const c = String(x.item_code || '').trim(); if (!c) continue;
    const k = x.source_sheet + '||' + c;
    bySheet.set(k, (bySheet.get(k) || 0) + 1);
    if (!byCode.has(c)) byCode.set(c, new Set());
    byCode.get(c).add(x.source_sheet);
  }
  const rowsOut = [];
  for (const x of staged) {
    const cf = x.custom_fields || {}, flag = String(cf.review_flags || ''), c = String(x.item_code || '').trim(), issues = [];
    if (flag.indexOf('QTY_CONVERTED') === 0) issues.push('Quantity converted from text');
    if (flag.indexOf('QTY_ASSUMED') === 0) issues.push('Quantity assumed: ' + flag.slice(14));
    if (flag.indexOf('QTY_REVIEW') === 0) issues.push('Quantity not readable: set to 0, please enter it');
    if (!c) issues.push('No item code');
    if (c && bySheet.get(x.source_sheet + '||' + c) > 1) issues.push('Code used twice in this worksheet');
    if (c && byCode.get(c).size > 1) issues.push('Code also used in another worksheet');
    if (issues.length) rowsOut.push({ x: x, issues: issues });
  }
  return { rows: rowsOut, dupSame: Array.from(bySheet.values()).filter(function (n) { return n > 1; }).length, dupCross: Array.from(byCode.values()).filter(function (s) { return s.size > 1; }).length };
}

function tfImportWarnings(staged) {
  const info = tfImportIssues(staged), w = [];
  const flag = function (p) { return staged.filter(function (x) { return String((x.custom_fields || {}).review_flags || '').indexOf(p) === 0; }).length; };
  const conv = flag('QTY_CONVERTED'), asm = flag('QTY_ASSUMED');
  if (conv) w.push(conv.toLocaleString() + ' quantities written as text (for example 10 SET or 6+6+6) were converted to numbers; the original text is kept in the item details.');
  if (asm) w.push(asm.toLocaleString() + ' air-conditioning rows had no quantity and are counted as 1 unit each.');
  if (info.dupSame) w.push(info.dupSame.toLocaleString() + ' item codes are used twice inside the same worksheet.');
  if (info.dupCross) w.push(info.dupCross.toLocaleString() + ' item codes are used in more than one worksheet.');
  w.push('Use Download review list to see every row that needs attention.');
  return w;
}

function tfDownloadImportReview() {
  const plan = pendingCatalogueImport; if (!plan) { toast('Analyse the workbook first.'); return; }
  const info = tfImportIssues(plan.rows), Q = String.fromCharCode(34), NL = String.fromCharCode(10);
  const cell = function (v) { return Q + String(v == null ? '' : v).split(Q).join(Q + Q) + Q; };
  const lines = [['Worksheet', 'Row', 'Code', 'Description', 'Quantity imported', 'Quantity as written', 'Issue'].map(cell).join(',')];
  for (const r of info.rows) {
    const x = r.x, cf = x.custom_fields || {};
    lines.push([x.source_sheet, x.source_row, x.item_code, x.description, x.quantity, cf.quantity_text || '', r.issues.join('; ')].map(cell).join(','));
  }
  downloadBlob(new Blob([String.fromCharCode(0xFEFF) + lines.join(NL)], { type: 'text/csv;charset=utf-8' }), 'Import_review_list.csv');
  toast(info.rows.length.toLocaleString() + ' rows listed in the review file.');
}


/* Require an active project before furniture can be selected. */
let tfSelectionContextActive=false;
const tfDashboardCreateBase=dashboardCreateProject;
dashboardCreateProject=function(){tfSelectionContextActive=false;tfDashboardCreateBase();renderItems();};
const tfContinueToCatalogueBase=continueToCatalogue;
continueToCatalogue=function(){tfContinueToCatalogueBase();if(prototypeProjectDetails&&prototypeProjectDetails.name){tfSelectionContextActive=true;renderItems();}};
const tfLoadProjectBase=loadProject;
loadProject=function(id){tfLoadProjectBase(id);tfSelectionContextActive=!!projects.find(p=>p.id===id);renderItems();};
const tfPickBase=pick;
pick=function(id){if(!tfSelectionContextActive){toast('Please create a new project or select an existing project before choosing furniture.');return;}return tfPickBase(id);};
const tfRenderItemsBase=renderItems;
renderItems=function(){tfRenderItemsBase();const hint=$('tf-catalog-project-hint');if(hint){if(!tfSelectionContextActive){hint.textContent='To select furniture, first create a new project or select an existing project.';hint.style.display='inline-flex';document.querySelectorAll('#items button[onclick^="pick("]').forEach(b=>{b.disabled=true;b.title='Create or select a project first';});}else{hint.style.display='none';hint.textContent='';}}};
const tfClearProjectBase=clearProject;
clearProject=function(){tfClearProjectBase();tfSelectionContextActive=false;prototypeProjectDetails=null;renderItems();};
$('projectSelect').addEventListener('change',function(){if(!$('projectSelect').value){tfSelectionContextActive=false;prototypeProjectDetails=null;renderItems();}});
const tfSaveBookingBase=saveBooking;
saveBooking=async function(){const hadSelection=Object.keys(selection).length>0;await tfSaveBookingBase();if(hadSelection&&Object.keys(selection).length===0){tfSelectionContextActive=false;prototypeProjectDetails=null;editing=null;['projectSelect','projectName','clientName','projectCode','startDate','endDate'].forEach(id=>{if($(id))$(id).value='';});navProjects();renderItems();}};

/* ===== Internal browser history + catalogue context visibility ===== */
(function(){
  const style=document.createElement('style');style.id='tf-project-context-style';
  style.textContent='body.tf-no-project-context #projectName,body.tf-no-project-context #clientName,body.tf-no-project-context #projectCode{display:none!important}#tf-project-filter-row.hidden{display:none!important}#tf-project-filter-row:not(.hidden){display:flex!important}body.tf-catalog-active #tf-catalog-sticky-filters .filters>.field:nth-child(2){display:flex!important;flex-direction:column!important;min-width:0!important}body.tf-catalog-active #tf-catalog-sticky-filters .filters>.field:nth-child(2) select{display:block!important;visibility:visible!important;opacity:1!important;width:100%!important;min-width:0!important;height:34px!important;position:relative!important}#availabilityHint{margin:5px 0 0!important;padding:5px 8px!important;font-size:11px!important;line-height:1.25!important;min-height:0!important;border-radius:6px!important}#availabilityHint{display:none!important}';
  document.head.appendChild(style);
  const tfPageFns={dashboard:navDashboard,projects:navProjects,catalog:navCatalogue,bookings:navBookings};
  function tfApplyContextVisibility(){
    const active=!!tfSelectionContextActive;
    document.body.classList.toggle('tf-no-project-context',!active);
    const row=$('projectName')?.closest('.row');
    if(row)row.classList.toggle('hidden',!active);
    ['projectSelect','startDate','endDate'].forEach(id=>{const field=$(id)?.closest('.field');if(field)field.classList.toggle('hidden',!active);});
  }
  function tfRecordPage(page){history.pushState({tfApp:true,tfPage:page},'',location.href);}
  const tfNavDashboard=navDashboard;
  navDashboard=function(){tfRecordPage('dashboard');tfNavDashboard();tfApplyContextVisibility();};
  const tfNavProjects=navProjects;
  navProjects=function(){tfRecordPage('projects');tfNavProjects();tfApplyContextVisibility();};
  const tfNavCatalogue=navCatalogue;
  navCatalogue=function(){tfRecordPage('catalog');tfNavCatalogue();tfApplyContextVisibility();};
  const tfNavBookings=navBookings;
  navBookings=function(){tfRecordPage('bookings');tfNavBookings();tfApplyContextVisibility();};
  const tfDashboardGo=dashboardGo;
  dashboardGo=function(page){
    if(page==='catalog'){
      tfSelectionContextActive=false;selection={};editing=null;prototypeProjectDetails=null;
      ['projectSelect','projectName','clientName','projectCode','startDate','endDate'].forEach(id=>{if($(id))$(id).value='';});
    }
    return tfDashboardGo(page);
  };
  const tfContinue=continueToCatalogue;
  continueToCatalogue=function(){const result=tfContinue();tfApplyContextVisibility();return result;};
  const tfLoadProject=loadProject;
  loadProject=function(id){const result=tfLoadProject(id);tfApplyContextVisibility();return result;};
  const tfClearProject=clearProject;
  clearProject=function(){const result=tfClearProject();tfApplyContextVisibility();return result;};
  history.replaceState({tfApp:true,tfPage:'dashboard'},'',location.href);
  history.pushState({tfApp:true,tfPage:'dashboard'},'',location.href);
  window.addEventListener('popstate',function(event){
    if(window.__tfActiveWork&&window.__tfActiveWork()&&!(window.__tfAllowNav&&window.__tfAllowNav())){try{history.pushState({tfWorkGuardV2:true,nonce:Date.now()},'',location.href)}catch(e){}if(typeof toast==='function')toast('Your work is not saved yet. Save it or cancel the project before going back.');return;}
    const page=event.state&&event.state.tfApp?event.state.tfPage:'dashboard';
    (tfPageFns[page]||tfPageFns.dashboard)();tfApplyContextVisibility();
    if(page==='dashboard'&&event.state&&event.state.tfApp)history.pushState({tfApp:true,tfPage:'dashboard'},'',location.href);
  });
  tfApplyContextVisibility();
})();


/* ===== Catalogue sorting and independent quantity filters ===== */
(function(){
  const panel=document.getElementById('tf-catalog-sticky-filters');
  if(!panel||document.getElementById('tf-catalog-controls'))return;
  const style=document.createElement('style');
  style.id='tf-catalog-controls-style';
  style.textContent='#tf-catalog-controls{display:grid;grid-template-columns:minmax(240px,1.5fr) minmax(150px,1fr) minmax(150px,1fr);gap:8px;margin:8px 0 0;padding:8px 0 0;border-top:1px solid var(--l);width:100%;box-sizing:border-box}#tf-catalog-controls .field{min-width:0;gap:3px}#tf-catalog-controls .field label{font-size:10px;color:var(--m)}#tf-catalog-controls select,#tf-catalog-controls input{background:#111518;color:white;border:1px solid #485158;border-radius:7px;padding:7px 8px;height:34px;font-size:12px;width:100%;min-width:0;box-sizing:border-box}@media(max-width:820px){#tf-catalog-controls{grid-template-columns:repeat(2,minmax(0,1fr))}}';
  document.head.appendChild(style);
  panel.insertAdjacentHTML('beforeend',`<div id="tf-catalog-controls">
    <div class="field"><label for="tf-sort-items">Sort catalogue by</label><select id="tf-sort-items">
      <option value="default">Default order</option>
      <option value="name-asc">Item name (A–Z)</option>
      <option value="name-desc">Item name (Z–A)</option>
      <option value="available-desc">Available quantity (highest first)</option>
      <option value="available-asc">Available quantity (lowest first)</option>
      <option value="stock-desc">In-store quantity (highest first)</option>
      <option value="stock-asc">In-store quantity (lowest first)</option>
      <option value="date-desc">Last updated (newest first)</option>
      <option value="date-asc">Last updated (oldest first)</option>
    </select></div>
    <div class="field"><label for="tf-min-stock">Minimum in-store quantity</label><input id="tf-min-stock" type="number" min="0" step="1" placeholder="Any quantity"></div>
    <div class="field"><label for="tf-min-available">Minimum available quantity</label><input id="tf-min-available" type="number" min="0" step="1" placeholder="Any quantity"></div>
  </div>`);
  const sortEl=document.getElementById('tf-sort-items');
  const stockEl=document.getElementById('tf-min-stock');
  const availEl=document.getElementById('tf-min-available');
  const previousRenderItems=renderItems;
  renderItems=function(){
    previousRenderItems();
    const host=document.getElementById('items');
    if(!host)return;
    const minStock=stockEl.value===''?null:Math.max(0,Number(stockEl.value));
    const minAvailable=availEl.value===''?null:Math.max(0,Number(availEl.value));
    const cards=Array.from(host.querySelectorAll(':scope > .item')).map(card=>{
      const button=card.querySelector('button[onclick^="moreInfo("]');
      const match=button&&button.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/);
      const item=match&&items.find(x=>String(x.id)===match[1]);
      return {card,item,available:item?available(item):0};
    }).filter(x=>x.item);
    const filtered=cards.filter(x=>
      (minStock===null||num(x.item.quantity)>=minStock)&&
      (minAvailable===null||x.available>=minAvailable)
    );
    const mode=sortEl.value;
    const name=x=>String(x.item.description||x.item.name||x.item.item_code||'').trim().toLocaleLowerCase();
    filtered.sort((a,b)=>{
      if(mode==='name-asc')return name(a).localeCompare(name(b));
      if(mode==='name-desc')return name(b).localeCompare(name(a));
      if(mode==='available-desc')return b.available-a.available;
      if(mode==='available-asc')return a.available-b.available;
      if(mode==='stock-desc')return num(b.item.quantity)-num(a.item.quantity);
      if(mode==='stock-asc')return num(a.item.quantity)-num(b.item.quantity);
      if(mode==='date-desc'||mode==='date-asc'){
        const av=Date.parse(a.item.updated_at||a.item.created_at||'')||0;
        const bv=Date.parse(b.item.updated_at||b.item.created_at||'')||0;
        return mode==='date-desc'?bv-av:av-bv;
      }
      return 0;
    });
    host.replaceChildren(...filtered.map(x=>x.card));
    const count=document.getElementById('resultCount');
    if(count)count.textContent=filtered.length+' items';
    if(!filtered.length)host.innerHTML='<div class="empty">No items match these filters.</div>';
  };
  const filterState={sort:sortEl.value,stock:stockEl.value,available:availEl.value};
  const syncFilterState=function(){
    filterState.sort=sortEl.value;
    filterState.stock=stockEl.value;
    filterState.available=availEl.value;
  };
  const renderWithSavedFilters=function(){
    sortEl.value=filterState.sort;
    stockEl.value=filterState.stock;
    availEl.value=filterState.available;
    renderItems();
  };
  [sortEl,stockEl,availEl].forEach(el=>{
    el.addEventListener('input',function(){syncFilterState();renderItems();});
    el.addEventListener('change',function(){syncFilterState();renderItems();});
  });
  // Category and search changes rebuild the item cards, but must not clear the other filters.
  ['category','search'].forEach(id=>{
    const el=document.getElementById(id);
    if(el&&!el.dataset.tfKeepFilters){
      el.dataset.tfKeepFilters='1';
      el.addEventListener(id==='search'?'input':'change',renderWithSavedFilters);
    }
  });
})();


/* ===== Furniture photo gallery and management in More Info ===== */
(function(){
  const style=document.createElement('style');
  style.id='tf-item-photo-gallery-style';
  style.textContent=`
    .tf-photo-gallery{margin:0 0 18px;padding:14px;border:1px solid var(--l);border-radius:12px;background:rgba(127,127,127,.035)}
    .tf-photo-main{display:flex;align-items:center;justify-content:center;min-height:210px;margin-bottom:12px;background:rgba(127,127,127,.06);border-radius:9px;overflow:hidden}
    .tf-photo-main img{display:block;max-width:100%;width:100%;height:260px;object-fit:contain;cursor:zoom-in}
    .tf-photo-thumbs{display:grid;grid-template-columns:repeat(auto-fill,minmax(125px,1fr));gap:10px}
    .tf-photo-thumb{min-width:0;border:1px solid var(--l);border-radius:9px;padding:7px;background:rgba(127,127,127,.04)}
    .tf-photo-thumb img{width:100%;height:92px;object-fit:contain;display:block;cursor:zoom-in}
    .tf-photo-thumb .tf-photo-actions{display:flex;gap:5px;flex-wrap:wrap;margin-top:7px}
    .tf-photo-thumb .tf-photo-actions button{font-size:11px;padding:6px 8px}
    .tf-photo-main-label{font-size:11px;color:var(--m);font-weight:700;margin:0 0 6px}
    .tf-photo-tools{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:14px}
    .tf-photo-tools .field{min-width:0}
    .tf-photo-tools input[type=file]{width:100%;max-width:100%;font-size:12px}
    @media(max-width:600px){.tf-photo-tools{grid-template-columns:1fr}.tf-photo-main img{height:210px}}
  `;
  document.head.appendChild(style);
  const tfPhotoCache={};
  async function tfFetchItemPhotos(id){
    const {data,error}=await sb.from('furniture_images').select('id,furniture_id,storage_path,display_order,created_at').eq('furniture_id',id).order('display_order',{ascending:true}).order('created_at',{ascending:true});
    if(error)throw error;
    return (data||[]).map(row=>({...row,url:sb.storage.from('furniture-images').getPublicUrl(row.storage_path).data.publicUrl}));
  }
  async function tfRefreshItemPhotos(id){
    const list=await tfFetchItemPhotos(id);
    tfPhotoCache[id]=list;
    if(list.length){photos[id]=list[0].url;photoPaths[id]=list[0].storage_path;}
    else{delete photos[id];delete photoPaths[id];}
    return list;
  }
  window.tfZoomItemPhoto=function(id,imageId){
    const photo=(tfPhotoCache[id]||[]).find(x=>x.id===imageId);
    if(photo)zoom(photo.url,items.find(x=>x.id===id)?.description||items.find(x=>x.id===id)?.name||'Furniture Photo');
  };
  function tfGalleryHtml(id,list,editMode=false){
    const item=items.find(x=>x.id===id),title=esc(item?.description||item?.name||'Furniture');
    const main=list[0];
    const mainHtml=main
      ?'<div class="tf-photo-main"><img src="'+esc(main.url)+'" alt="'+title+'" onclick="tfZoomItemPhoto(\''+id+'\',\''+main.id+'\')"></div>'
      :'<div class="tf-photo-main"><div class="muted small">No photos saved for this item yet.</div></div>';
    const thumbs=list.map((p,index)=>
      '<div class="tf-photo-thumb">'+
        (index===0?'<div class="tf-photo-main-label">MAIN CATALOGUE PHOTO</div>':'<div class="tf-photo-main-label">PHOTO '+(index+1)+'</div>')+
        '<img src="'+esc(p.url)+'" alt="'+title+' photo '+(index+1)+'" onclick="tfZoomItemPhoto(\''+id+'\',\''+p.id+'\')">'+
        ((editMode&&(role==='owner'||role==='manager'))?'<div class="tf-photo-actions">'+(index===0?'<span class="muted small">Main photo</span>':'<button onclick="tfSetMainFurniturePhoto(\''+id+'\',\''+p.id+'\')">Make Main</button>')+'<button class="danger" onclick="tfDeleteFurniturePhoto(\''+id+'\',\''+p.id+'\')">Remove</button></div>':'')+
      '</div>'
    ).join('');
    const tools=(editMode&&(role==='owner'||role==='manager'))
      ?'<div class="tf-photo-tools"><div class="field"><label>Replace Main Photo</label><input type="file" accept="image/*" onchange="tfReplaceMainFurniturePhoto(\''+id+'\',this)"><p class="muted small">The new photo replaces the current main photo.</p></div><div class="field"><label>Add More Photos</label><input type="file" accept="image/*" multiple onchange="tfAddFurniturePhotos(\''+id+'\',this)"><p class="muted small">Add extra angles without removing existing photos.</p></div></div>'
      :'';
    return '<section class="tf-photo-gallery"><div class="row" style="margin-bottom:8px"><b class="grow">Furniture Photos</b><span class="muted small">'+list.length+' photo'+(list.length===1?'':'s')+'</span></div>'+mainHtml+(thumbs?'<div class="tf-photo-thumbs">'+thumbs+'</div>':'')+tools+'</section>';
  }
  const tfMoreInfoBase=moreInfo;
  moreInfo=async function(id){
    try{
      await tfRefreshItemPhotos(id);
      await tfMoreInfoBase(id);
      const box=document.querySelector('#modalRoot .modalbox');
      const header=box&&box.firstElementChild;
      if(!box||!header)return;
      const oldPhoto=header.nextElementSibling;
      const html=tfGalleryHtml(id,tfPhotoCache[id]||[],false);
      if(oldPhoto)oldPhoto.outerHTML=html;
      else header.insertAdjacentHTML('afterend',html);
    }catch(e){toast('Could not load furniture photos: '+(e.message||String(e)));}
  };
  const tfEditFurnitureInfoBase=editFurnitureInfo;
  editFurnitureInfo=function(id){
    tfEditFurnitureInfoBase(id);
    if(role!=='owner')return;
    const box=document.querySelector('#modalRoot .modalbox');
    const header=box&&box.firstElementChild;
    if(!box||!header)return;
    const html=tfGalleryHtml(id,tfPhotoCache[id]||[],true);
    const oldGallery=box.querySelector('.tf-photo-gallery');
    if(oldGallery)oldGallery.outerHTML=html;
    else header.insertAdjacentHTML('afterend',html);
  };
  async function tfUploadImage(id,file){
    if(!file||!file.type||!file.type.startsWith('image/'))throw new Error('Please choose a valid image file.');
    const safeName=String(file.name||'photo').replace(/[^a-zA-Z0-9._-]/g,'_');
    const path=id+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'-'+safeName;
    const {error}=await sb.storage.from('furniture-images').upload(path,file,{contentType:file.type,cacheControl:'3600',upsert:false});
    if(error)throw error;
    return path;
  }
  window.tfReplaceMainFurniturePhoto=async function(id,input){
    if(role!=='owner'&&role!=='manager'){toast('Only the Owner can manage furniture photos.');return}
    const file=input?.files?.[0];if(!file)return;
    let newPath=null;
    try{
      const list=await tfFetchItemPhotos(id);
      newPath=await tfUploadImage(id,file);
      if(list.length){
        const {error}=await sb.from('furniture_images').update({storage_path:newPath,display_order:0}).eq('id',list[0].id);
        if(error)throw error;
        const {error:removeError}=await sb.storage.from('furniture-images').remove([list[0].storage_path]);
        if(removeError)toast('Main photo replaced, but the previous storage file could not be removed.');
      }else{
        const {error}=await sb.from('furniture_images').insert({furniture_id:id,storage_path:newPath,display_order:0});
        if(error)throw error;
      }
      await tfRefreshItemPhotos(id);toast('Main photo replaced.');await moreInfo(id);
    }catch(e){
      if(newPath)await sb.storage.from('furniture-images').remove([newPath]);
      toast(e.message||String(e));
    }finally{input.value='';}
  };
  window.tfAddFurniturePhotos=async function(id,input){
    if(role!=='owner'&&role!=='manager'){toast('Only the Owner can manage furniture photos.');return}
    const files=Array.from(input?.files||[]);if(!files.length)return;
    const uploaded=[];
    try{
      if(files.some(f=>!f.type||!f.type.startsWith('image/')))throw new Error('Please select image files only.');
      const current=await tfFetchItemPhotos(id);
      let order=current.reduce((m,x)=>Math.max(m,Number(x.display_order)||0),-1)+1;
      for(const file of files){const path=await tfUploadImage(id,file);uploaded.push({furniture_id:id,storage_path:path,display_order:order++});}
      const {error}=await sb.from('furniture_images').insert(uploaded);
      if(error)throw error;
      await tfRefreshItemPhotos(id);toast(uploaded.length+' photo'+(uploaded.length===1?'':'s')+' added.');await moreInfo(id);
    }catch(e){
      if(uploaded.length)await sb.storage.from('furniture-images').remove(uploaded.map(x=>x.storage_path));
      toast(e.message||String(e));
    }finally{input.value='';}
  };
  window.tfSetMainFurniturePhoto=async function(id,imageId){
    if(role!=='owner'&&role!=='manager'){toast('Only the Owner can manage furniture photos.');return}
    try{
      const list=await tfFetchItemPhotos(id),selected=list.find(x=>x.id===imageId);
      if(!selected)throw new Error('Photo not found.');
      const ordered=[selected,...list.filter(x=>x.id!==imageId)];
      for(let index=0;index<ordered.length;index++){
        const {error}=await sb.from('furniture_images').update({display_order:index}).eq('id',ordered[index].id);
        if(error)throw error;
      }
      await tfRefreshItemPhotos(id);toast('Main catalogue photo updated.');await moreInfo(id);
    }catch(e){toast(e.message||String(e));}
  };
  window.tfDeleteFurniturePhoto=async function(id,imageId){
    if(role!=='owner'&&role!=='manager'){toast('Only the Owner can manage furniture photos.');return}
    if(!confirm('Remove this photo from the furniture item?'))return;
    try{
      const list=await tfFetchItemPhotos(id),photo=list.find(x=>x.id===imageId);
      if(!photo)throw new Error('Photo not found.');
      const {error}=await sb.from('furniture_images').delete().eq('id',imageId);      if(error)throw error;
      const {error:storageError}=await sb.storage.from('furniture-images').remove([photo.storage_path]);
      const remaining=list.filter(x=>x.id!==imageId);
      for(let index=0;index<remaining.length;index++){
        const {error:orderError}=await sb.from('furniture_images').update({display_order:index}).eq('id',remaining[index].id);
        if(orderError)throw orderError;
      }
      await tfRefreshItemPhotos(id);
      toast(storageError?'Photo removed from the item; its old storage file could not be deleted.':'Photo removed.');
      await moreInfo(id);
    }catch(e){toast(e.message||String(e));}
  };
})();


/* ===== Reliable project-details persistence after booking confirmation ===== */
const tfSaveBookingDetailsBase = saveBooking;
saveBooking = async function () {
  const draft = prototypeProjectDetails && typeof prototypeProjectDetails === 'object' ? { ...prototypeProjectDetails } : null;
  const selectedId = $('projectSelect')?.value || '';
  const hadSelection = Object.keys(selection || {}).length > 0;
  await tfSaveBookingDetailsBase();
  if (!draft || !hadSelection || Object.keys(selection || {}).length > 0) return;
  const details = {
    location: draft.location || '', city: draft.city || '',
    stand_number: draft.stand || draft.stand_number || '',
    hall_number: draft.hall || draft.hall_number || '',
    furniture_delivery_date: draft.delivery || draft.furniture_delivery_date || '',
    build_up_start: draft.buildStart || draft.build_up_start || '',
    build_up_end: draft.buildEnd || draft.build_up_end || '',
    show_start: draft.showStart || draft.show_start || '',
    show_end: draft.showEnd || draft.show_end || '',
    dismantling_start: draft.dismantleStart || draft.dismantling_start || '',
    dismantling_end: draft.dismantleEnd || draft.dismantling_end || '',
    notes: draft.notes || ''
  };
  try {
    let projectId = selectedId;
    if (!projectId) {
      const match = projects.filter(p => p.project_name === (draft.name || '') && p.created_by === user.id)
        .sort((a,b) => String(b.created_at || '').localeCompare(String(a.created_at || '')))[0];
      projectId = match?.id || '';
    }
    if (!projectId) {
      const lookup = await sb.from('projects').select('id').eq('project_name', draft.name || '')
        .eq('created_by', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      if (lookup.error) throw lookup.error;
      projectId = lookup.data?.id || '';
    }
    if (!projectId) throw new Error('The new project could not be located after booking confirmation.');
    const saved = await sb.from('projects').update({ project_details: details })
      .eq('id', projectId).select('*').single();
    if (saved.error) throw saved.error;
    if (!saved.data) throw new Error('The database did not return the updated project.');
    projects = projects.map(p => p.id === projectId ? saved.data : p);
    renderProjects();
  } catch (e) {
    console.error('Project details save failed:', e);
    toast('Furniture booking was confirmed, but project details were not saved: ' + (e.message || String(e)));
  }
};

const tfRenderProjectsNotesBase = renderProjects;
renderProjects = function () {
  tfRenderProjectsNotesBase();
  const list = projects.filter(p => tfProjView === 'done' ? tfProjectDone(p) : !tfProjectDone(p));
  const rows = document.querySelectorAll('#projectsTable table tbody tr');
  rows.forEach((tr, index) => {
    const p = list[index];
    const note = String(p?.project_details?.notes || '').trim();
    if (!note) return;
    const cell = tr.cells && tr.cells[0];
    if (!cell) return;
    const noteText = document.createElement('div');
    noteText.className = 'tf-project-note-preview';
    noteText.textContent = note;
    noteText.style.cssText = 'margin-top:7px;padding:8px 10px;border-left:3px solid #F15A24;background:rgba(241,90,36,.10);border-radius:0 7px 7px 0;color:#f0d6cb;white-space:pre-wrap;overflow-wrap:anywhere;max-width:440px;line-height:1.45;font-size:12px';
    cell.appendChild(noteText);
  });
};


/* ===== Owner-safe project cancellation with warehouse activity ===== */
(function () {
  const baseRenderProjects = renderProjects;
  renderProjects = function () {
    baseRenderProjects();
    const visible = projects.filter(function (p) {
      return tfProjView === 'done' ? tfProjectDone(p) : !tfProjectDone(p);
    });
    const rows = document.querySelectorAll('#projectsTable tbody tr');
    rows.forEach(function (row, index) {
      const p = visible[index];
      if (!p || p.status !== 'cancelled') return;
      const statusCell = row.children[4];
      if (statusCell) {
        const count = bookings.filter(function (b) { return b.project_id === p.id; }).length;
        statusCell.textContent = 'Cancelled · ' + count + ' booking(s)';
      }
    });
  };

  archiveProject = async function (id) {
    const p = projects.find(function (x) { return x.id === id; });
    if (!p) return;

    const open = bookings.filter(function (b) {
      return b.project_id === id && b.status !== 'cancelled';
    });
    const hasWarehouseActivity = open.some(function (b) {
      return bl(b.id).some(function (l) {
        return num(l.dispatched) > 0 || num(l.returned) > 0 ||
          num(l.returned_good) > 0 || num(l.damaged) > 0 || num(l.missing) > 0;
      });
    });

    if (hasWarehouseActivity && role !== 'owner' && role !== 'manager') {
      toast('This project has warehouse activity. Only the Owner can cancel it.');
      return;
    }

    const message = hasWarehouseActivity
      ? 'Cancel project "' + p.project_name + '"?\n\nWarehouse records will NOT be deleted. Bookings with warehouse activity will remain in the records. Only quantities recorded as good returns will be released; outstanding, damaged or missing quantities will remain unavailable. Bookings without warehouse activity will be cancelled.'
      : 'Cancel project "' + p.project_name + '"? Its bookings will be cancelled and their reservations released. The booking history will remain in the system.';

    if (!confirm(message)) return;

    try {
      const { error } = await sb.rpc('archive_furniture_project_owner_safe', {
        p_project_id: id
      });
      if (error) throw error;
      toast(hasWarehouseActivity
        ? 'Project cancelled. Warehouse records preserved; outstanding quantities remain reserved.'
        : 'Project cancelled and its reservations released.');
      await load();
      showTab('projects');
    } catch (e) {
      toast(e.message || String(e));
    }
  };
})();


/* ===== Project Info: view and edit by Owner or creating PM ===== */
(function () {
  function tfInfoDate(value) {
    if (!value) return '—';
    const s = String(value), m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return m ? m[3] + '/' + m[2] + '/' + m[1] : esc(s);
  }
  function tfCanEditProjectInfo(p) {
    return (role === 'owner' || role === 'manager') || (role === 'project_manager' && !!user && p.created_by === user.id);
  }
  function tfInfoRow(label, value, date) {
    const shown = date ? tfInfoDate(value) : (value === null || value === undefined || String(value).trim() === '' ? '—' : esc(String(value)));
    return '<tr><th style="width:38%;text-align:left">' + esc(label) + '</th><td>' + shown + '</td></tr>';
  }
  window.viewProjectInfo = function (id) {
    const p = projects.find(x => x.id === id);
    if (!p) { toast('Project not found.'); return; }
    const d = p.project_details && typeof p.project_details === 'object' ? p.project_details : {};
    const rows = [
      tfInfoRow('Project Name',p.project_name),tfInfoRow('Client / Customer',p.client_name),tfInfoRow('Project Code',p.project_code),
      tfInfoRow('Location / Venue',d.location),tfInfoRow('City',d.city),tfInfoRow('Stand Number',d.stand_number||d.stand),
      tfInfoRow('Hall Number',d.hall_number||d.hall),tfInfoRow('Furniture Delivery Date',d.furniture_delivery_date||d.delivery,true),
      tfInfoRow('Build-Up Start',d.build_up_start||d.buildStart,true),tfInfoRow('Build-Up End',d.build_up_end||d.buildEnd,true),
      tfInfoRow('Show Start',d.show_start||d.showStart,true),tfInfoRow('Show End',d.show_end||d.showEnd,true),
      tfInfoRow('Dismantling Start',d.dismantling_start||d.dismantleStart,true),tfInfoRow('Dismantling End',d.dismantling_end||d.dismantleEnd,true),
      tfInfoRow('Furniture Reservation From',p.required_from||p.start_date,true),
      tfInfoRow('Furniture Reservation Until',p.required_until||p.end_date,true),
      tfInfoRow('Created On',p.created_at?new Date(p.created_at).toLocaleString():'—')
    ].join('');
    const note=String(d.notes||'').trim();
    const body='<h3 style="margin:4px 0 10px">Project Details</h3><table style="width:100%;min-width:0"><tbody>'+rows+'</tbody></table>'+
      '<h3 style="margin:20px 0 8px">Project Notes / Additional Information</h3><div class="panel" style="white-space:pre-wrap;overflow-wrap:anywhere;min-height:56px">'+
      (note?esc(note):'<span class="muted">No project note was saved.</span>')+'</div>';
    const actions='<button onclick="closeModal()">Close</button>'+
      (tfCanEditProjectInfo(p)?'<button class="primary" onclick="editProjectInfo(\''+esc(id)+'\')">Edit Info</button>':'');
    modal('Project Info · '+esc(p.project_name||'Project'),body,actions);
  };
  window.editProjectInfo = function (id) {
    const p=projects.find(x=>x.id===id);
    if(!p){toast('Project not found.');return;}
    if(!tfCanEditProjectInfo(p)){toast('Only the project creator or Owner can edit this information.');return;}
    const d=p.project_details&&typeof p.project_details==='object'?p.project_details:{};
    const field=(label,key,value,type)=>'<label style="display:block;margin:10px 0">'+esc(label)+
      '<input id="tfEdit_'+key+'" type="'+(type||'text')+'" value="'+esc(value||'')+
      '" style="display:block;width:100%;box-sizing:border-box;margin-top:5px"></label>';
    const body='<div class="project-form-grid">'+
      field('Project Name','name',p.project_name)+field('Client / Customer','client',p.client_name)+
      field('Project Code / Stand Reference','code',p.project_code)+field('Location / Venue','location',d.location)+
      field('City','city',d.city)+field('Stand Number','stand',d.stand_number||d.stand)+
      field('Hall Number','hall',d.hall_number||d.hall)+field('Furniture Delivery Date','delivery',d.furniture_delivery_date||d.delivery,'date')+
      field('Build-Up Start','buildStart',d.build_up_start||d.buildStart,'date')+
      field('Build-Up End','buildEnd',d.build_up_end||d.buildEnd,'date')+
      field('Show Start','showStart',d.show_start||d.showStart,'date')+
      field('Show End','showEnd',d.show_end||d.showEnd,'date')+
      field('Dismantling Start','dismantleStart',d.dismantling_start||d.dismantleStart,'date')+
      field('Dismantling End','dismantleEnd',d.dismantling_end||d.dismantleEnd,'date')+
      '</div><label style="display:block;margin:10px 0">Project Notes / Additional Information<textarea id="tfEdit_notes" rows="5" style="display:block;width:100%;box-sizing:border-box;margin-top:5px">'+
      esc(d.notes||'')+'</textarea></label><p class="muted small">These edits will not change the furniture reservation period or warehouse records.</p>';
    modal('Edit Project Information',body,'<button onclick="closeModal()">Cancel</button><button class="primary" onclick="saveProjectInfo(\''+esc(id)+'\')">Save Changes</button>');
  };
  window.saveProjectInfo = async function (id) {
    const p=projects.find(x=>x.id===id);
    if(!p){toast('Project not found.');return;}
    if(!tfCanEditProjectInfo(p)){toast('Only the project creator or Owner can edit this information.');return;}
    const val=key=>(document.getElementById('tfEdit_'+key)?.value||'').trim(),name=val('name');
    if(!name){toast('Project Name is required.');return;}
    const details={...(p.project_details&&typeof p.project_details==='object'?p.project_details:{}),
      location:val('location'),city:val('city'),stand_number:val('stand'),hall_number:val('hall'),
      furniture_delivery_date:val('delivery'),build_up_start:val('buildStart'),build_up_end:val('buildEnd'),
      show_start:val('showStart'),show_end:val('showEnd'),dismantling_start:val('dismantleStart'),
      dismantling_end:val('dismantleEnd'),notes:val('notes')};
    try{
      const result=await sb.from('projects').update({project_name:name,client_name:val('client')||null,
        project_code:val('code')||null,project_details:details}).eq('id',id).select('*').single();
      if(result.error)throw result.error;
      if(!result.data)throw new Error('No updated project was returned.');
      projects=projects.map(x=>x.id===id?result.data:x);
      toast('Project information updated.');viewProjectInfo(id);renderProjects();
    }catch(e){toast('Could not update project information: '+(e.message||String(e)));}
  };
  const tfBaseRenderProjectsInfo=renderProjects;
  renderProjects=function(){
    tfBaseRenderProjectsInfo();
    const list=projects.filter(p=>tfProjView==='done'?tfProjectDone(p):!tfProjectDone(p));
    const rows=document.querySelectorAll('#projectsTable table tbody tr');
    rows.forEach((tr,index)=>{
      const p=list[index];if(!p)return;
      const actions=tr.lastElementChild;if(!actions)return;
      const wrap=actions.querySelector('.row')||actions;
      if(wrap.querySelector('[data-project-info="'+p.id+'"]'))return;
      const button=document.createElement('button');button.type='button';button.textContent='Info';
      button.setAttribute('data-project-info',p.id);button.onclick=()=>viewProjectInfo(p.id);
      wrap.insertBefore(button,wrap.firstChild);
    });
  };
})();


/* ===== Notify the Owner after a new PM booking is successfully confirmed ===== */
(function () {
  const tfBookingEmailBase = saveBooking;
  saveBooking = async function () {
    const wasEditing = !!editing;
    const wasProjectManager = role === 'project_manager';
    const selectedProjectId = $('projectSelect')?.value || '';
    const projectName = String($('projectName')?.value || '').trim();
    const hadSelection = Object.keys(selection || {}).length > 0;

    await tfBookingEmailBase();

    // Only notify for a new booking created by a Project Manager.
    // Booking edits, Owner bookings, and failed confirmations are excluded.
    if (!wasProjectManager || wasEditing || !hadSelection || Object.keys(selection || {}).length > 0) return;

    try {
      let projectId = selectedProjectId;
      if (!projectId) {
        const projectLookup = await sb.from('projects')
          .select('id')
          .eq('project_name', projectName)
          .eq('created_by', user.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (projectLookup.error) throw projectLookup.error;
        projectId = projectLookup.data?.id || '';
      }
      if (!projectId) throw new Error('The confirmed project could not be located for its notification.');

      const bookingLookup = await sb.from('bookings')
        .select('id')
        .eq('project_id', projectId)
        .eq('created_by', user.id)
        .eq('status', 'confirmed')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (bookingLookup.error) throw bookingLookup.error;
      if (!bookingLookup.data?.id) throw new Error('The confirmed booking could not be located for its notification.');

      const result = await sb.functions.invoke('notify-owner-booking', {
        body: { booking_id: bookingLookup.data.id }
      });
      if (result.error || result.data?.error) {
        const message = result.data?.error || result.error?.message || 'Email service is not ready.';
        toast('Booking confirmed, but the Owner notification was not sent: ' + message);
        return;
      }
      toast('Booking confirmed. Owner notification email sent.');
    } catch (e) {
      console.error('Owner booking notification failed:', e);
      toast('Booking confirmed, but the Owner notification could not be sent: ' + (e.message || String(e)));
    }
  };
})();


/* ===== Role-based dashboard refresh: Owner / Project Manager / Viewer ===== */
(function () {
  const style = document.createElement('style');
  style.id = 'tf-role-dashboard-styles';
  style.textContent = `
    .tf-dashboard{padding:24px 0 12px}
    .tf-dash-head{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:8px 0 22px}
    .tf-dash-head h1{font-size:clamp(28px,4vw,38px);margin:7px 0}
    .tf-dash-head p{color:var(--m);margin:0;line-height:1.5}
    .tf-dash-mark{width:52px;height:52px;border:2px solid var(--g);color:var(--g);display:grid;place-items:center;border-radius:14px;font-size:23px;font-weight:900;flex:none}
    .tf-dash-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 22px}
    .tf-dash-stat{background:var(--p);border:1px solid var(--l);border-radius:12px;padding:15px;min-width:0}
    .tf-dash-stat span{display:block;color:var(--m);font-size:12px;line-height:1.4}
    .tf-dash-stat strong{display:block;font-size:27px;margin-top:7px;font-variant-numeric:tabular-nums}
    .tf-dash-section-title{font-size:17px;margin:22px 0 11px}
    .tf-dash-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
    .tf-dash-action{min-height:118px;text-align:left;display:flex;flex-direction:column;align-items:flex-start;gap:8px;padding:16px;background:var(--p);border:1px solid var(--l);border-radius:12px;color:var(--w)}
    .tf-dash-action:hover{border-color:var(--g)}
    .tf-dash-action .ico{font-size:23px;color:var(--g);line-height:1}
    .tf-dash-action b{font-size:14px}
    .tf-dash-action small{font-size:12px;line-height:1.45;color:var(--m)}
    .tf-dash-primary{width:100%;display:flex;align-items:center;gap:15px;padding:20px;margin:0 0 20px;background:linear-gradient(110deg,#2a211e,#1b1f22 70%);border:1px solid #70402f;border-radius:14px;text-align:left;color:var(--w)}
    .tf-dash-primary:hover{border-color:var(--g)}
    .tf-dash-primary .ico{width:46px;height:46px;display:grid;place-items:center;background:var(--g);color:#111;border-radius:12px;font-size:28px;flex:none}
    .tf-dash-primary b{display:block;font-size:18px;margin-bottom:5px}
    .tf-dash-primary small{display:block;color:var(--m);font-size:12px}
    .tf-dash-primary .arrow{margin-left:auto;color:var(--g);font-size:24px}
    .tf-dash-recent{margin-top:24px}
    .tf-dash-recent-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:13px 14px;background:var(--p);border:1px solid var(--l);border-radius:10px;margin:8px 0}
    .tf-dash-recent-row b{display:block;margin-bottom:5px}
    .tf-dash-recent-row small{color:var(--m);line-height:1.4}
    .tf-dash-empty{padding:20px;text-align:center;border:1px dashed var(--l);border-radius:10px;color:var(--m)}
    @media(max-width:760px){.tf-dash-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.tf-dash-actions{grid-template-columns:repeat(2,minmax(0,1fr))}}
    @media(max-width:430px){.tf-dash-actions{grid-template-columns:1fr}.tf-dash-action{min-height:95px}.tf-dash-head{align-items:flex-start}}
  `;
  document.head.appendChild(style);
  /* Hide the app's original static dashboard until the role dashboard is ready (no flash while loading). */
  var loadStyle = document.createElement('style');
  loadStyle.id = 'tf-dash-loading-style';
  loadStyle.textContent = '#dashboardView:not([data-tf-ready])>*{visibility:hidden!important}#dashboardView:not([data-tf-ready])::before{content:"Loading…";display:block;color:var(--m);padding:60px 0;text-align:center}';
  document.head.appendChild(loadStyle);
  setTimeout(function(){var d=document.getElementById('dashboardView');if(d&&!d.dataset.tfReady)d.dataset.tfReady='1'},10000);

  window.renderDashboard = function () {
    const root = $('dashboardView');
    if (!root) return; if (!Array.isArray(projects) || !Array.isArray(bookings) || !Array.isArray(items)) { window.__tfDashSkipped = true; return; }
    const isOwner = (role === 'owner' || role === 'manager');
    const isPM = role === 'project_manager';
    const isViewer = !isOwner && !isPM;
    const mine = projects.filter(p => isOwner || (isPM && p.created_by === user?.id));
    const activeProjects = mine.filter(p => p.status !== 'cancelled' && !(typeof tfProjectDone === 'function' && tfProjectDone(p)));
    const visibleBookings = bookings.filter(b => isOwner || (isPM && mine.some(p => p.id === b.project_id)));
    const confirmedBookings = visibleBookings.filter(b => !['cancelled','returned'].includes(b.status));
    const today = tfToday();
    const upcomingDeliveries = activeProjects.filter(p => {
      const d = p.project_details || {};
      const date = d.furniture_delivery_date || d.delivery || p.required_from || p.start_date;
      return date && String(date) >= today;
    }).length;
    const furnitureCount = items.filter(x => x.active !== false).length;
    // Count units available for a booking starting today, respecting current reservations and issued quantities.
    const availableFurnitureUnits = items.filter(x => x.active !== false).reduce((sum,x) => sum + available(x,today,today),0);
    const title = isOwner ? 'Management Overview' : isPM ? 'Project Workspace' : 'Furniture Catalogue';
    const subtitle = isOwner
      ? 'Monitor projects, bookings, furniture and warehouse operations.'
      : isPM
        ? 'Create projects, reserve furniture and keep your project bookings organized.'
        : 'Browse the Build-Up furniture collection.';
    const stat = (label,value) => '<div class="tf-dash-stat"><span>'+label+'</span><strong>'+Number(value||0).toLocaleString()+'</strong></div>';
    const action = (icon,label,desc,onclick) => '<button class="tf-dash-action" type="button" onclick="'+onclick+'"><span class="ico">'+icon+'</span><b>'+label+'</b><small>'+desc+'</small></button>';
    const primary = (isOwner || isPM)
      ? '<button class="tf-dash-primary" type="button" onclick="dashboardCreateProject()"><span class="ico">＋</span><span><b>Create New Project</b><small>Enter project details and start selecting furniture.</small></span><span class="arrow">→</span></button>'
      : '';
    let actions = '';
    if (isOwner) {
      actions = '<div class="tf-dash-row tf-dash-row-primary">'
        + action('🗂️','Projects','View and manage all exhibition projects',"dashboardGo('projects')")
        + action('🗓','Project Schedule','View build-up, delivery, show and dismantling dates','openProjectCalendar()')
        + action('🛋️','Furniture Catalogue','Browse the full furniture inventory',"dashboardGo('catalog')")
        + '</div><div class="tf-dash-row tf-dash-row-operations">'
        + action('＋','Add New Furniture','Add an item to the master furniture catalogue','openAddFurniture()')
        + action('📦','Warehouse Activity','Record dispatches and furniture returns',"dashboardGo('bookings')")
        + action('↕','Item Movement','View items added and permanently deleted','tfOpenItemMovement()')
        + '</div><div class="tf-dash-row tf-dash-row-other">'
        + action('⇩','Export Catalogue','Download the furniture catalogue','exportCatalogue()')
        + action('🗄','Full System Backup','Download a complete system backup','downloadSystemBackup()')
        + (role === 'owner' ? action('📊','Excel Import','Import the furniture catalogue from Excel','openExcelImport()') : '')
        + '</div>';
    } else if (isPM) {
      actions = action('◷','All Projects','See every project, its PM and dates','tfOpenAllProjects()') + action('▤','My Projects','View your projects and schedules',"dashboardGo('projects')")
        + action('▦','Furniture Catalogue','Browse and select available furniture',"dashboardGo('catalog')");
    } else {
      actions = action('▦','Furniture Catalogue','Browse the Build-Up furniture collection',"dashboardGo('catalog')");
    }
    const recent = mine.slice().sort((a,b) => String(b.created_at||'').localeCompare(String(a.created_at||''))).slice(0,4);
    const recentHtml = recent.length ? recent.map(p => {
      const count = bookings.filter(b => b.project_id === p.id && !['cancelled'].includes(b.status)).length;
      const d = p.project_details || {};
      const delivery = d.furniture_delivery_date || d.delivery || p.required_from || p.start_date || 'Delivery date not set';
      return '<div class="tf-dash-recent-row"><div><b>'+esc(p.project_name||'Untitled project')+'</b><small>'+esc(p.client_name||'')+(p.client_name?' · ':'')+esc(delivery)+'</small></div><div class="row"><span class="muted small">'+count+' booking(s)</span><button type="button" onclick="viewProjectDetails(\''+esc(p.id)+'\')">Details</button></div></div>';
    }).join('') : '<div class="tf-dash-empty">'+(isViewer?'No project information is available for this account.':'No projects to show yet. Create your first project to get started.')+'</div>';

    let stats = '';
    if (isOwner) {
      stats = stat('Active Projects',activeProjects.length)
        + stat('Upcoming Deliveries',upcomingDeliveries)
        + stat('Furniture Items',furnitureCount)
        + stat('Available Furniture Units',availableFurnitureUnits);
    } else if (isPM) {
      stats = stat('My Active Projects',activeProjects.length)
        + stat('My Confirmed Bookings',confirmedBookings.length)
        + stat('Upcoming Deliveries',upcomingDeliveries)
        + stat('Furniture Items',furnitureCount);
    } else {
      stats = stat('Furniture Items',furnitureCount)
        + stat('Categories',cats.length);
    }

    root.innerHTML = '<div class="tf-dashboard">'
      + '<div class="tf-dash-head"><div><div class="dashboard-eyebrow">BUILD-UP · FURNITURE PORTAL</div><h1>'+title+'</h1><p>'+subtitle+'</p></div><div class="tf-dash-mark">B</div></div>'
      + (stats ? '<div class="tf-dash-stats">'+stats+'</div>' : '')
      + primary

      + '<h2 class="tf-dash-section-title">'+(isOwner?'Management & Operations':isPM?'Project Tools':'Browse')+'</h2>'
      + '<div class="tf-dash-actions">'+actions+'</div>'
      + '<div class="tf-dash-recent"><div class="dashboard-section-heading"><h2>'+(isPM?'My Recent Projects':'Recent Projects')+'</h2>'+(isViewer?'':'<button type="button" onclick="dashboardGo(\'projects\')">View all projects →</button>')+'</div><div>'+recentHtml+'</div></div>'
      + '<div class="dashboard-footnote">Your projects and furniture records remain in the existing shared catalogue.</div>'
      + '</div>';
    root.dataset.tfReady = '1';
  };
})();

/* Category sidebar diagnostic + resilient renderer */
(function(){
 function t(v){return String(v==null?'':v)}
 function makeButton(id,label,count,current){
  const b=document.createElement('button');b.type='button';b.className='tf-category-button'+(String(current)===String(id)?' active':'');
  b.setAttribute('data-tf-category',String(id));b.setAttribute('aria-pressed',String(current)===String(id)?'true':'false');b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();const sel=document.getElementById('category');if(!sel)return;sel.value=String(id);sel.dispatchEvent(new Event('change',{bubbles:true}));});
  const n=document.createElement('span');n.textContent=t(label);const q=document.createElement('span');q.className='tf-category-count';q.textContent=String(count);b.append(n,q);return b;
 }
 tfRenderCategorySidebar=function(){
  const host=document.getElementById('tfCategorySidebar');if(!host)return;
  try{
   if(!Array.isArray(cats))throw new Error('The categories response is not an array.');
   if(!Array.isArray(items))throw new Error('The furniture response is not an array.');
   const counts=new Map();items.forEach(it=>{const k=it.category_id==null||it.category_id===''?'__uncategorised__':String(it.category_id);counts.set(k,(counts.get(k)||0)+1)});
   const current=document.getElementById('category')?.value||'';
   const h=document.createElement('div');h.className='tf-category-heading';h.textContent='Categories ('+cats.length+')';
   const list=document.createElement('div');list.className='tf-category-list';list.appendChild(makeButton('','All Furniture',items.length,current));
   cats.slice().sort((a,b)=>t(a.name).localeCompare(t(b.name),undefined,{sensitivity:'base'})).forEach(c=>list.appendChild(makeButton(c.id,c.name||'Unnamed category',counts.get(String(c.id))||0,current)));
   if(counts.has('__uncategorised__'))list.appendChild(makeButton('__uncategorised__','Uncategorised',counts.get('__uncategorised__'),current));
   host.replaceChildren(h,list);host.dataset.categoryCount=String(cats.length);host.dataset.itemCount=String(items.length);
   if(!cats.length){const n=document.createElement('div');n.className='small muted';n.textContent='No category records were returned. Furniture records loaded: '+items.length+'.';host.appendChild(n)}
  }catch(e){console.error('Category sidebar diagnostic:',e);const m=document.createElement('div');m.className='small';m.style.cssText='padding:10px;color:#ffaaa0;white-space:normal';m.textContent='Category display error: '+(e&&e.message?e.message:String(e));host.replaceChildren(m);host.dataset.categoryError=String(e&&e.message?e.message:e)}
 };
})();


/* ===== Robust category sidebar click delegation (preview fix) ===== */
(function () {
  if (window.__tfCategoryClickBridgeInstalled) return;
  window.__tfCategoryClickBridgeInstalled = true;
  document.addEventListener('click', function (event) {
    const target = event.target;
    const button = target && target.closest
      ? target.closest('#tfCategorySidebar [data-tf-category]')
      : null;
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    const select = document.getElementById('category');
    if (!select) {
      console.error('Category filter select was not found.');
      return;
    }

    const selectedValue = button.getAttribute('data-tf-category') || '';
    select.value = selectedValue;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);
})();


/* ===== Multi-photo navigation in catalogue cards and More Info ===== */
(function () {
  const style = document.createElement('style');
  style.id = 'tf-furniture-carousel-style';
  style.textContent = `
    .tf-carousel-frame{position:relative}
    .tf-carousel-nav{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 7px;pointer-events:none}
    .tf-carousel-nav button{pointer-events:auto;width:32px;height:32px;padding:0;border-radius:50%;background:rgba(12,14,15,.82);border:1px solid rgba(255,255,255,.55);color:#fff;font-size:20px;line-height:1;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.35)}
    .tf-carousel-counter{position:absolute;right:9px;bottom:8px;padding:4px 8px;border-radius:20px;background:rgba(12,14,15,.82);color:#fff;font-size:11px;font-weight:700;pointer-events:none}
    .tf-photo-main.tf-carousel-frame{padding:0}
    .tf-photo-main .tf-carousel-counter{bottom:9px}
    .tf-photo-thumb.tf-photo-active{border-color:var(--g);box-shadow:0 0 0 1px var(--g)}
    .tf-photo-thumb img{cursor:pointer}
    .tf-carousel-nav button:focus-visible{outline:2px solid var(--g);outline-offset:2px}
  `;
  document.head.appendChild(style);

  function photoList(id) {
    return (window.tfPhotoLists && window.tfPhotoLists[id]) || [];
  }  function addControls(frame, list, index, onChange) {
    if (!frame || list.length < 2) return null;
    frame.classList.add('tf-carousel-frame');
    const nav=document.createElement('div');
    nav.className='tf-carousel-nav';
    const prev=document.createElement('button');
    prev.type='button';prev.setAttribute('aria-label','Previous photo');prev.textContent='‹';
    const next=document.createElement('button');
    next.type='button';next.setAttribute('aria-label','Next photo');next.textContent='›';
    const counter=document.createElement('span');
    counter.className='tf-carousel-counter';
    nav.append(prev,next);
    frame.append(nav,counter);
    const setIndex=n=>{
      index=(n+list.length)%list.length;
      onChange(list[index],index);
      counter.textContent=(index+1)+' / '+list.length;
    };
    prev.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setIndex(index-1)});
    next.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();setIndex(index+1)});
    counter.textContent=(index+1)+' / '+list.length;
    return {setIndex};
  }

  function installCatalogueCarousels() {
    document.querySelectorAll('#items article.item').forEach(card=>{
      if(card.dataset.tfCarouselReady==='1')return;
      const more=card.querySelector('button[onclick^="moreInfo("]');
      const match=more&&more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/);
      if(!match)return;
      const id=match[1],list=photoList(id);
      if(list.length<2)return;
      const frame=card.querySelector('.photo'),img=frame&&frame.querySelector('img');
      if(!frame||!img)return;
      card.dataset.tfCarouselReady='1';
      frame.removeAttribute('onclick');
      let index=0;
      img.removeAttribute('onclick');
      img.addEventListener('click',e=>{e.stopPropagation();zoom(list[index].url,items.find(x=>x.id===id)?.description||items.find(x=>x.id===id)?.name||'Furniture Photo')});
      addControls(frame,list,index,(photo,n)=>{
        index=n;img.src=photo.url;
        img.alt=(items.find(x=>x.id===id)?.description||'Furniture')+' photo '+(n+1);
      });
    });
  }

  function installMoreInfoCarousel(id) {
    const list=photoList(id);
    const section=document.querySelector('#modalRoot .tf-photo-gallery');
    const frame=section&&section.querySelector('.tf-photo-main');
    const img=frame&&frame.querySelector('img');
    if(!frame||!img||list.length<2)return;
    let index=0;
    const thumbs=Array.from(section.querySelectorAll('.tf-photo-thumb'));
    img.removeAttribute('onclick');
    img.addEventListener('click',()=>window.tfOpenPhotoViewer(id,index));
    const update=(photo,n)=>{
      index=n;img.src=photo.url;img.alt='Furniture photo '+(n+1);
      thumbs.forEach((thumb,k)=>thumb.classList.toggle('tf-photo-active',k===n));
    };
    thumbs.forEach((thumb,n)=>{
      thumb.classList.toggle('tf-photo-active',n===0);
      const thumbImg=thumb.querySelector('img');
      if(thumbImg){
        thumbImg.removeAttribute('onclick');
        thumbImg.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();update(list[n],n);window.tfZoomItemPhoto(id,list[n].id)});
      }
    });
    addControls(frame,list,index,update);
  }

  const baseRender=renderItems;
  renderItems=function(){
    baseRender();
    installCatalogueCarousels();
  };

  const baseMoreInfo=moreInfo;
  moreInfo=async function(id){
    await baseMoreInfo(id);
    installMoreInfoCarousel(id);
  };
})();


/* ===== Enlarged multi-photo viewer with previous/next navigation ===== */
(function(){
  const style=document.createElement('style');
  style.id='tf-zoom-gallery-style';
  style.textContent=`
    .tf-zoom-viewer{position:relative;display:flex;align-items:center;justify-content:center;width:min(86vw,1100px);min-height:55vh;background:rgba(10,12,14,.96);border-radius:12px;overflow:hidden}
    .tf-zoom-viewer img{display:block;max-width:100%;max-height:76vh;width:auto;height:auto;object-fit:contain}
    .tf-zoom-viewer .tf-zoom-arrow{position:absolute;top:50%;transform:translateY(-50%);z-index:3;width:44px;height:44px;border-radius:50%;border:1px solid rgba(255,255,255,.7);background:rgba(12,14,15,.82);color:#fff;font-size:30px;line-height:1;display:grid;place-items:center;cursor:pointer}
    .tf-zoom-viewer .tf-zoom-prev{left:14px}.tf-zoom-viewer .tf-zoom-next{right:14px}
    .tf-zoom-count{position:absolute;right:14px;bottom:12px;z-index:3;padding:6px 11px;border-radius:20px;background:rgba(12,14,15,.82);color:#fff;font-size:13px;font-weight:700}
    @media(max-width:600px){.tf-zoom-viewer{width:90vw;min-height:40vh}.tf-zoom-viewer img{max-height:68vh}.tf-zoom-viewer .tf-zoom-arrow{width:38px;height:38px;font-size:25px}}
  `;
  document.head.appendChild(style);

  function listFor(id){
    return (window.tfPhotoLists&&window.tfPhotoLists[id]) || (typeof tfPhotoCache!=='undefined'&&tfPhotoCache[id]) || [];
  }
  window.tfOpenPhotoViewer=function(id,index){
    const list=listFor(id);
    if(!list.length)return;
    const item=items.find(x=>String(x.id)===String(id));
    const title=item?.description||item?.name||'Furniture Photo';
    window.tfZoomViewerState={id,index:Math.max(0,Math.min(Number(index)||0,list.length-1)),title};
    window.tfRenderZoomViewer();
  };
  window.tfRenderZoomViewer=function(){
    const state=window.tfZoomViewerState;if(!state)return;
    const list=listFor(state.id);if(!list.length){closeModal();return;}
    state.index=(state.index+list.length)%list.length;
    const photo=list[state.index];
    const arrows=list.length>1
      ?'<button type="button" class="tf-zoom-arrow tf-zoom-prev" aria-label="Previous photo" onclick="tfMoveZoomPhoto(-1)">‹</button><button type="button" class="tf-zoom-arrow tf-zoom-next" aria-label="Next photo" onclick="tfMoveZoomPhoto(1)">›</button><span class="tf-zoom-count">'+(state.index+1)+' / '+list.length+'</span>'
      :'';
    const body='<div class="tf-zoom-viewer">'+arrows+'<img src="'+esc(photo.url)+'" alt="'+esc(state.title)+' photo '+(state.index+1)+'"></div>';
    modal(esc(state.title),body,'<button onclick="closeModal()">Close</button>');
  };
  window.tfMoveZoomPhoto=function(step){
    const state=window.tfZoomViewerState;if(!state)return;
    state.index+=step;window.tfRenderZoomViewer();
  };
  window.tfZoomItemPhoto=function(id,imageId){
    const list=listFor(id);const index=list.findIndex(p=>String(p.id)===String(imageId));
    if(index>=0)window.tfOpenPhotoViewer(id,index);
  };

  // Catalogue card: open the enlarged viewer at the currently displayed carousel photo.
  const installCardZoom=()=>{
    document.querySelectorAll('#items article.item').forEach(card=>{
      const more=card.querySelector('button[onclick^="moreInfo("]');
      const match=more&&more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/);
      if(!match)return;
      const id=match[1],frame=card.querySelector('.photo'),img=frame&&frame.querySelector('img');
      if(!img||img.dataset.tfZoomViewerBound==='1')return;
      img.dataset.tfZoomViewerBound='1';
      img.addEventListener('click',e=>{
        e.preventDefault();e.stopPropagation();
        const list=listFor(id);const src=img.currentSrc||img.src;
        let index=list.findIndex(p=>p.url===src);
        if(index<0)index=0;
        window.tfOpenPhotoViewer(id,index);
      });
    });
  };
  const priorRender=renderItems;
  renderItems=function(){priorRender();installCardZoom();};
  document.addEventListener('keydown',e=>{
    if(!window.tfZoomViewerState||!document.querySelector('.tf-zoom-viewer'))return;
    if(e.key==='ArrowLeft'){e.preventDefault();window.tfMoveZoomPhoto(-1)}
    if(e.key==='ArrowRight'){e.preventDefault();window.tfMoveZoomPhoto(1)}
    if(e.key==='Escape'){window.tfZoomViewerState=null;closeModal()}
  });
})();


/* ===== Manager role and dual-control furniture deletion ===== */
(function(){
  const tfIsOwner=()=>role==='owner';
  const tfIsManager=()=>role==='manager';
  const tfCanManage=()=>tfIsOwner()||tfIsManager();
  const tfBaseDashboard=renderDashboard;
  renderDashboard=function(){
    if(!tfIsManager()){return tfBaseDashboard();}
    const old=role;role='owner';
    try{tfBaseDashboard();}finally{role=old;}
    const root=$('dashboardView');
    if(!root)return;
    root.querySelectorAll('.tf-dash-action').forEach(b=>{
      if((b.innerText||'').includes('Full System Backup'))b.remove();
    });
    const grid=root.querySelector('.tf-dash-actions');
    if(grid)grid.insertAdjacentHTML('beforeend',
      '<button class="tf-dash-action" type="button" onclick="tfOpenDeletionRequests()"><span class="ico">✓</span><b>Deletion Requests</b><small>Review Owner requests for permanent furniture deletion.</small></button>');
    const h=root.querySelector('.tf-dash-head h1');if(h)h.textContent='Manager Overview';
    const p=root.querySelector('.tf-dash-head p');if(p)p.textContent='Manage furniture, projects, bookings and warehouse operations; review deletion requests.';
  };

  const baseMoreInfo=moreInfo;
  moreInfo=async function(id){
    await baseMoreInfo(id);
    const box=document.querySelector('#modalRoot .modalbox');
    if(!box)return;
    const footer=box.lastElementChild;
    if(tfIsOwner()){
      if(!box.querySelector('.tf-request-delete')){
        const b=document.createElement('button');b.className='danger tf-request-delete';
        b.textContent='Request Permanent Deletion';
        b.style.marginRight='auto';
        b.onclick=()=>tfRequestFurnitureDeletion(id);
        footer.insertBefore(b,footer.firstChild);
      }
    }else if(tfIsManager()){
      // Manager can edit and maintain photos, but receives no item-delete control.
      if(!area.querySelector('.tf-manager-edit')){
        const b=document.createElement('button');b.className='tf-manager-edit';
        b.textContent='Edit Furniture Information';
        b.onclick=()=>editFurnitureInfo(id);
        area.appendChild(b);
      }
    }
  };

  window.tfRequestFurnitureDeletion=async function(id){
    if(!tfIsOwner()){toast('Only the Owner can request permanent deletion.');return;}
    const reason=prompt('Why should this furniture item be permanently deleted?');
    if(reason===null)return;
    if(!reason.trim()){toast('Please enter a reason.');return;}
    try{
      const {data,error}=await sb.rpc('request_furniture_deletion',{p_furniture_id:id,p_reason:reason.trim()});
      if(error)throw error;
      toast('Deletion request sent to the Manager for review.');
      await tfOpenDeletionRequests();
    }catch(e){toast(e.message||String(e));}
  };

  window.tfReviewDeletionRequest=async function(id,decision){
    if(!tfIsManager()){toast('Only the Manager can review deletion requests.');return;}
    let note=prompt(decision==='approved'?'Optional approval note:':'Please enter the reason for rejecting this request:','');
    if(note===null)return;
    if(decision==='rejected'&&!note.trim()){toast('Please provide a rejection reason.');return;}
    try{
      const {error}=await sb.rpc('review_furniture_deletion_request',{p_request_id:id,p_decision:decision,p_note:note.trim()||null});
      if(error)throw error;
      toast(decision==='approved'?'Request approved. It has been returned to the Owner for final confirmation.':'Request rejected.');
      await tfOpenDeletionRequests();
    }catch(e){toast(e.message||String(e));}
  };

  window.tfConfirmPermanentDeletion=async function(id){
    if(!tfIsOwner()){toast('Only the Owner can confirm permanent deletion.');return;}
    if(!confirm('Confirm permanent deletion? This cannot be undone.'))return;
    try{
      const {data,error}=await sb.rpc('confirm_furniture_deletion_request',{p_request_id:id});
      if(error)throw error;
      const paths=Array.isArray(data?.storage_paths)?data.storage_paths:[];
      for(let i=0;i<paths.length;i+=100){
        const {error:storageError}=await sb.storage.from('furniture-images').remove(paths.slice(i,i+100));
        if(storageError)console.warn('Deleted item, but one or more image files could not be removed:',storageError.message);
      }
      toast('Furniture item permanently deleted. Approval and deletion have been recorded.');
      await load();
      await tfOpenDeletionRequests();
    }catch(e){toast(e.message||String(e));}
  };

  window.tfOpenDeletionRequests=async function(){
    if(!tfCanManage()){toast('Access denied.');return;}
    try{
      const {data,error}=await sb.from('furniture_deletion_requests').select('*').order('requested_at',{ascending:false});
      if(error)throw error;
      const rows=data||[];
      const fmt=v=>v?new Date(v).toLocaleString():'—';
      const title=x=>esc(x.item_snapshot?.item_code||'')+' · '+esc(x.item_snapshot?.description||x.item_snapshot?.name||'Furniture item');
      const html=rows.length?rows.map(x=>{
        let action='';
        if(tfIsManager()&&x.status==='pending')action=
          '<button class="primary" onclick="tfReviewDeletionRequest(\''+x.id+'\',\'approved\')">Approve</button>'+
          '<button class="danger" onclick="tfReviewDeletionRequest(\''+x.id+'\',\'rejected\')">Reject</button>';
        if(tfIsOwner()&&x.status==='approved'&&x.requested_by===user.id)action=
          '<button class="danger" onclick="tfConfirmPermanentDeletion(\''+x.id+'\')">Confirm Permanent Deletion</button>';
        return '<div class="panel" style="margin:10px 0"><div class="row" style="justify-content:space-between"><b>'+title(x)+'</b><span class="pill">'+esc(x.status.toUpperCase())+'</span></div>'+
          '<p><b>Reason:</b> '+esc(x.reason)+'</p><p class="muted small">Requested: '+fmt(x.requested_at)+' · Requester ID: '+esc(x.requested_by)+'</p>'+
          (x.reviewed_at?'<p class="muted small">Reviewed: '+fmt(x.reviewed_at)+' · Reviewer ID: '+esc(x.reviewed_by)+' · '+esc(x.review_note||'')+'</p>':'')+
          (x.confirmed_at?'<p class="muted small">Confirmed by Owner: '+fmt(x.confirmed_at)+' · '+esc(x.confirmed_by)+'</p>':'')+
          '<div class="row">'+action+'</div></div>';
      }).join(''):'<div class="empty">There are no deletion requests.</div>';
      modal('Furniture Deletion Requests',html,'<button onclick="closeModal()">Close</button>');
    }catch(e){toast('Could not load deletion requests: '+(e.message||String(e)));}
  };

  // Manager receives the same warehouse/project action controls as Owner.
  const baseRenderBookings=renderBookings;
  renderBookings=function(){
    if(!tfIsManager())return baseRenderBookings();
    const old=role;role='owner';try{return baseRenderBookings();}finally{role=old;}
  };
  const baseRenderProjects=renderProjects;
  renderProjects=function(){
    if(!tfIsManager())return baseRenderProjects();
    const old=role;role='owner';try{return baseRenderProjects();}finally{role=old;}
  };
  const baseArchiveProject=archiveProject;
  archiveProject=async function(id){
    if(!tfIsManager())return baseArchiveProject(id);
    const old=role;role='owner';try{return await baseArchiveProject(id);}finally{role=old;}
  };
})();


/* ===== Item Movement: preview-only UI with illustrative sample records ===== */
(function(){
 const style=document.createElement('style');
 style.textContent='.tf-movement-wrap{min-width:min(900px,82vw)}.tf-movement-note{padding:10px 12px;border:1px solid rgba(241,90,36,.35);background:rgba(241,90,36,.08);border-radius:9px;color:#f4c0aa;font-size:12px;margin:0 0 14px}.tf-movement-tabs{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 14px}.tf-movement-tabs button{border:1px solid var(--l);background:var(--c);color:var(--t);border-radius:8px;padding:9px 13px;font-weight:700;cursor:pointer}.tf-movement-tabs button.active{background:#F15A24;border-color:#F15A24;color:#fff}.tf-movement-table{width:100%;border-collapse:collapse;font-size:13px}.tf-movement-table th,.tf-movement-table td{padding:11px 9px;border-bottom:1px solid var(--l);text-align:left;vertical-align:middle}.tf-movement-table th{color:var(--m);font-size:11px;text-transform:uppercase;letter-spacing:.04em}.tf-movement-item{display:flex;align-items:center;gap:10px;min-width:190px}.tf-movement-thumb{width:66px;height:58px;object-fit:cover;border-radius:7px;border:1px solid var(--l);background:#24282b;flex:0 0 auto}.tf-movement-reason{min-width:170px;max-width:250px;white-space:normal;line-height:1.45}.tf-movement-status{display:inline-block;border-radius:20px;padding:4px 8px;font-size:11px;font-weight:800;background:rgba(241,90,36,.14);color:#F15A24;white-space:nowrap}.tf-movement-empty{padding:24px;text-align:center;color:var(--m)}@media(max-width:700px){.tf-movement-wrap{min-width:0}.tf-movement-table{font-size:12px}.tf-movement-table th,.tf-movement-table td{padding:8px 5px}.tf-movement-thumb{width:52px;height:48px}.tf-movement-item{min-width:160px}}';
 document.head.appendChild(style);
 const picture=(kind)=>{
  const art={
   sofa:'<rect x="24" y="62" width="152" height="45" rx="12" fill="#9da8ad"/><rect x="34" y="40" width="132" height="43" rx="14" fill="#c5cdd0"/><rect x="20" y="48" width="28" height="57" rx="10" fill="#87949a"/><rect x="152" y="48" width="28" height="57" rx="10" fill="#87949a"/><path d="M42 107v12m116-12v12" stroke="#454d52" stroke-width="7" stroke-linecap="round"/>',
   table:'<path d="M38 58h124l-10 17H48z" fill="#343b40"/><path d="M53 75l-8 46m102-46 8 46" stroke="#a7afb2" stroke-width="9" stroke-linecap="round"/><ellipse cx="100" cy="56" rx="62" ry="12" fill="#606a70"/>',
   lamp:'<path d="M96 35v75" stroke="#b7c0c3" stroke-width="8" stroke-linecap="round"/><path d="M67 113h58l12 9H55z" fill="#6f7b80"/><path d="M65 39 80 15h40l15 24z" fill="#f0c77b"/><path d="M79 39h42" stroke="#c49b55" stroke-width="3"/>',
   safe:'<rect x="42" y="17" width="116" height="106" rx="9" fill="#77848a"/><rect x="51" y="26" width="98" height="88" rx="5" fill="#aeb8bc"/><circle cx="121" cy="69" r="14" fill="#3f484d"/><circle cx="121" cy="69" r="5" fill="#d9dfe1"/><rect x="65" y="43" width="32" height="6" rx="3" fill="#68757b"/>',
   counter:'<path d="M28 48h144v70H28z" fill="#9babb1"/><path d="M28 48h144v20H28z" fill="#d1d9dc"/><path d="M43 68v50m114-50v50" stroke="#68777d" stroke-width="6"/>'
  };
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="200" height="140" viewBox="0 0 200 140"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#333b40"/><stop offset="1" stop-color="#171c20"/></linearGradient></defs><rect width="200" height="140" rx="12" fill="url(#g)"/>'+art[kind]+'</svg>';
  return 'data:image/svg+xml;charset=UTF-8,'+encodeURIComponent(svg);
 };
 const sampleAdded=[
  {code:'TF-EX-1042',name:'Single Seater Sofa – Light Grey',date:'14 Nov 2026 · 09:25',by:'Furniture Manager',detail:'Initial quantity: 12 pcs',image:picture('sofa')},
  {code:'TF-EX-1188',name:'Round Coffee Table – Black',date:'13 Nov 2026 · 15:40',by:'Owner',detail:'Initial quantity: 8 pcs',image:picture('table')},
  {code:'TF-EX-1260',name:'LED Floor Lamp',date:'12 Nov 2026 · 11:10',by:'Furniture Manager',detail:'Initial quantity: 20 pcs',image:picture('lamp')}
 ];
 const sampleDeleted=[
  {code:'TF-EX-0910',name:'Small Digital Safe',date:'14 Nov 2026 · 10:14',by:'Owner',detail:'Requested by Owner · Approved by Manager',status:'Completed',reason:'Damaged beyond economical repair.',image:picture('safe')},
  {code:'TF-EX-0875',name:'Old Reception Counter',date:'10 Nov 2026 · 16:05',by:'Owner',detail:'Requested by Owner · Approved by Manager',status:'Completed',reason:'Obsolete design and no longer required.',image:picture('counter')}
 ];
 window.tfSetItemMovementTab=function(tab){
  const add=tab==='added',rows=add?sampleAdded:sampleDeleted;
  const body=rows.map(x=>'<tr><td><div class="tf-movement-item"><img class="tf-movement-thumb" src="'+x.image+'" alt="'+esc(x.name)+'" style="cursor:zoom-in" onclick="zoom(\''+esc(x.image)+'\',\''+esc(x.name)+'\')"><div><b>'+esc(x.code)+'</b><div class="muted small">'+esc(x.name)+'</div></div></div></td><td>'+esc(x.date)+'</td><td>'+esc(x.by)+'</td><td>'+esc(x.detail)+'</td>'+(add?'':'<td class="tf-movement-reason">'+esc(x.reason)+'</td><td><span class="tf-movement-status">'+esc(x.status)+'</span></td>')+'</tr>').join('');
  const head=add?'<tr><th>Item</th><th>Date & time</th><th>Added by</th><th>Details</th></tr>':'<tr><th>Item</th><th>Date & time</th><th>Confirmed by</th><th>Approval trail</th><th>Reason for deletion</th><th>Status</th></tr>';
  const table=rows.length?'<div style="overflow:auto"><table class="tf-movement-table"><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div>':'<div class="tf-movement-empty">No records in this section.</div>';
  const html='<div class="tf-movement-wrap"><div class="tf-movement-note"><b>Prototype preview:</b> These are illustrative sample records only. No real catalogue history is being read or changed yet.</div><div class="tf-movement-tabs"><button class="'+(add?'active':'')+'" onclick="tfSetItemMovementTab(&quot;added&quot;)">Items Added ('+sampleAdded.length+')</button><button class="'+(!add?'active':'')+'" onclick="tfSetItemMovementTab(&quot;deleted&quot;)">Permanently Deleted ('+sampleDeleted.length+')</button></div>'+table+'</div>';
  modal('Item Movement',html,'<button onclick="closeModal()">Close</button>');
 };
 window.tfOpenItemMovement=function(){
  if(role!=='owner'&&role!=='manager'){toast('Access denied.');return;}
  window.tfSetItemMovementTab('added');
 };
})();

/* Keep the authenticated workspace hidden until its latest data has loaded. */
(function(){
  enter = async function(u){
    user=u;
    const {data:p,error}=await sb.from('profiles').select('role').eq('id',u.id).single();
    if(error)throw error;
    role=p.role;
    $('excelImportBtn').style.display=role==='owner'?'':'none';
    if(!['owner','manager','project_manager'].includes(role))throw Error('Your account does not have an authorized role.');
    $('auth').classList.add('hidden');
    $('app').classList.add('hidden');
    $('userLabel').textContent=u.email+' · '+role.replace('_',' ');
    let overlay=document.getElementById('tf-app-boot-overlay');
    if(!overlay){
      overlay=document.createElement('div');
      overlay.id='tf-app-boot-overlay';
      overlay.style.cssText='position:fixed;inset:0;z-index:20000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#101214;color:#f5f6f6;font:14px Arial';
      overlay.innerHTML='<img src="/buildup-logo.svg" alt="buildup" style="width:210px;height:58px;object-fit:contain"><div style="color:#aab3b8">Preparing your workspace…</div><div style="width:180px;height:3px;border-radius:3px;background:#343a3e;overflow:hidden"><div style="width:45%;height:100%;background:#F15A24"></div></div>';
      document.body.appendChild(overlay);
    }
    try{
      await load();
      showDashboard();
      $('app').classList.remove('hidden');
    }finally{
      overlay.remove();
    }
  };
})();

/* Dashboard organization: grouped action rows and clearer labels/icons. */
(function(){const s=document.createElement('style');s.id='tf-dashboard-organized-style';s.textContent='.tf-dash-actions{display:flex!important;flex-direction:column!important;gap:14px!important}.tf-dash-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}.tf-dash-row-other{grid-template-columns:repeat(3,minmax(0,1fr))}.tf-dash-action{min-height:126px!important;padding:20px 18px!important;gap:10px!important}.tf-dash-action .ico{font-size:32px!important;line-height:1!important}.tf-dash-action b{font-size:18px!important;line-height:1.25!important}.tf-dash-action small{font-size:12px!important;line-height:1.4!important}.tf-dash-row .tf-dash-action{width:100%;min-width:0}@media(max-width:760px){.tf-dash-row{grid-template-columns:repeat(2,minmax(0,1fr))}.tf-dash-row-other{grid-template-columns:repeat(2,minmax(0,1fr))}}@media(max-width:480px){.tf-dash-row,.tf-dash-row-other{grid-template-columns:1fr}.tf-dash-action{min-height:100px!important}}';document.head.appendChild(s)})();

/* ===== Center enlarged multi-photo viewer and keep both arrows visible ===== */
(function(){
 const style=document.createElement('style');
 style.id='tf-zoom-viewer-centering-fix';
 style.textContent = '.modal:has(.tf-zoom-viewer){display:flex!important;align-items:center!important;justify-content:center!important;overflow:hidden!important;padding:16px!important;box-sizing:border-box!important}'+
 '.modalbox:has(.tf-zoom-viewer){width:min(1120px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;max-height:calc(100dvh - 32px)!important;margin:auto!important;padding:14px!important;overflow:hidden!important;box-sizing:border-box!important}'+
 '.modalbox:has(.tf-zoom-viewer) .tf-zoom-viewer{width:100%!important;min-height:0!important;height:min(70vh,760px)!important;box-sizing:border-box!important}'+
 '.modalbox:has(.tf-zoom-viewer) .tf-zoom-viewer img{max-width:100%!important;max-height:68vh!important}'+
 '.modalbox:has(.tf-zoom-viewer) .tf-zoom-arrow.tf-zoom-prev{left:14px!important}'+
 '.modalbox:has(.tf-zoom-viewer) .tf-zoom-arrow.tf-zoom-next{right:14px!important}'+
 '@media(max-width:600px){.modalbox:has(.tf-zoom-viewer){width:calc(100vw - 20px)!important;max-width:calc(100vw - 20px)!important}.modalbox:has(.tf-zoom-viewer) .tf-zoom-viewer{height:60vh!important}.modalbox:has(.tf-zoom-viewer) .tf-zoom-viewer img{max-height:56vh!important}}';
 document.head.appendChild(style);
})();

/* ===== Restore missing catalogue toolbar rows ===== */
(function(){const id='tf-catalog-toolbar-visibility-fix';if(!document.getElementById(id)){const style=document.createElement('style');style.id=id;style.textContent="#tf-sticky-shell{display:grid!important;grid-template-columns:minmax(260px,auto) minmax(0,1fr)!important;grid-template-rows:auto auto!important;align-items:center!important;width:100%!important;min-height:0!important;height:auto!important;overflow:visible!important;visibility:visible!important;opacity:1!important;box-sizing:border-box!important}\n#tf-sticky-shell>header{display:flex!important;visibility:visible!important;opacity:1!important;grid-column:1!important;grid-row:1!important;min-width:0!important}\n#tf-sticky-shell>#appNavigation{display:flex!important;visibility:visible!important;opacity:1!important;grid-column:2!important;grid-row:1!important;min-width:0!important;flex-wrap:nowrap!important;overflow-x:auto!important}\n#tf-sticky-shell>#appNavigation button{display:inline-flex!important;visibility:visible!important;opacity:1!important;white-space:nowrap!important}\n#tf-sticky-shell>#tf-catalog-sticky-filters{grid-column:1/-1!important;grid-row:2!important;min-width:0!important}\nbody.tf-catalog-active #tf-sticky-shell{position:fixed!important;top:0!important;left:0!important;right:0!important;z-index:10000!important;width:100%!important}\nbody.tf-catalog-active #tf-catalog-sticky-filters{display:block!important;visibility:visible!important;opacity:1!important;position:relative!important;top:auto!important;z-index:10001!important}\nbody.tf-catalog-active #tf-catalog-sticky-filters .filters{display:grid!important;grid-template-columns:minmax(170px,1.5fr) minmax(130px,1fr) minmax(140px,1fr) minmax(120px,auto)!important;align-items:end!important;gap:8px!important;width:100%!important;min-width:0!important}\n#tf-catalog-sticky-filters #tf-display-size-field{min-width:110px!important;max-width:150px!important}\n@media(max-width:820px){#tf-sticky-shell{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto auto!important}#tf-sticky-shell>header{grid-column:1!important;grid-row:1!important}#tf-sticky-shell>#appNavigation{grid-column:1!important;grid-row:2!important}#tf-sticky-shell>#tf-catalog-sticky-filters{grid-column:1!important;grid-row:3!important}body.tf-catalog-active #tf-catalog-sticky-filters .filters{grid-template-columns:repeat(2,minmax(0,1fr))!important}}";document.head.appendChild(style);}function restore(){const app=document.getElementById('app');if(!app)return;let shell=document.getElementById('tf-sticky-shell');const header=app.querySelector('header'),nav=document.getElementById('appNavigation'),filters=document.getElementById('tf-catalog-sticky-filters');if(!shell&&header&&nav){shell=document.createElement('div');shell.id='tf-sticky-shell';header.parentNode.insertBefore(shell,header);shell.append(header,nav);if(filters)shell.append(filters);}else if(shell){if(header&&header.parentElement!==shell)shell.append(header);if(nav&&nav.parentElement!==shell)shell.append(nav);if(filters&&filters.parentElement!==shell)shell.append(filters);}if(document.body.classList.contains('tf-catalog-active')){if(filters)filters.style.display='block';requestAnimationFrame(()=>{if(shell)document.documentElement.style.setProperty('--tf-catalog-shell-height',shell.getBoundingClientRect().height+'px');});}}restore();window.addEventListener('resize',restore);document.addEventListener('click',e=>{if(e.target&&e.target.closest&&e.target.closest('#appNavigation [data-page="catalog"]')){setTimeout(restore,0);requestAnimationFrame(restore);}},true);})();


/* ===== Persistent My Selection action: keep review/confirmation available while scrolling ===== */
(function(){
  if(document.getElementById('tfFloatingSelectionButton')) return;
  const style=document.createElement('style');
  style.id='tf-floating-selection-style';
  style.textContent='#tfFloatingSelectionButton{position:fixed!important;right:24px!important;bottom:22px!important;z-index:10020!important;display:none;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:13px 20px!important;border:1px solid #F15A24!important;border-radius:999px!important;background:#F15A24!important;color:#111!important;font-weight:800!important;font-size:14px!important;line-height:1.2;box-shadow:0 8px 28px rgba(0,0,0,.48)!important;cursor:pointer!important}#tfFloatingSelectionButton:hover{filter:brightness(1.08)}#tfFloatingSelectionButton:focus-visible{outline:3px solid #fff;outline-offset:3px}@media(max-width:640px){#tfFloatingSelectionButton{right:14px!important;bottom:14px!important;left:14px!important;width:calc(100% - 28px)!important}}';
  document.head.appendChild(style);
  const button=document.createElement('button');
  button.type='button';
  button.id='tfFloatingSelectionButton';
  button.textContent='My Selection (0)';
  button.setAttribute('aria-label','Review selected furniture');
  button.addEventListener('click',function(){if(typeof openSelection==='function')openSelection();});
  document.body.appendChild(button);
  function update(){
    const active=typeof tfSelectionContextActive!=='undefined' && !!tfSelectionContextActive;
    const catalog=$('catalogView');
    const onCatalog=!!catalog && !catalog.classList.contains('hidden');
    const count=Object.values(selection||{}).reduce((sum,item)=>sum+num(item.qty),0);
    button.textContent=count>0?'Review Selection ('+count+')':'My Selection (0)';
    button.setAttribute('aria-label',count>0?'Review '+count+' selected furniture units':'Open My Selection');
    button.style.display=(active&&onCatalog)?'inline-flex':'none';
  }
  const wrap=function(name){
    const original=window[name];
    if(typeof original!=='function')return;
    window[name]=function(){
      const result=original.apply(this,arguments);
      update();
      return result;
    };
  };
  ['render','renderItems','pick','continueToCatalogue','loadProject','clearProject','navCatalogue','navProjects','navDashboard'].forEach(wrap);
  setInterval(update,400);
  update();
})();


/* ===== Keep all catalogue search tools visible while editing projects or adding furniture ===== */
(function(){
  function showCatalogueTools(){
    if(typeof navCatalogue==='function') navCatalogue();
    const view=document.getElementById('catalogView');
    const filters=document.getElementById('tf-catalog-sticky-filters');
    if(view)view.classList.remove('hidden');
    document.body.classList.add('tf-catalog-active');
    if(filters){
      filters.style.display='block';
      filters.style.visibility='visible';
      filters.style.opacity='1';
    }
    const shell=document.getElementById('tf-sticky-shell');
    if(shell){
      shell.style.visibility='visible';
      shell.style.opacity='1';
    }
    requestAnimationFrame(function(){
      if(shell)document.documentElement.style.setProperty('--tf-catalog-shell-height',shell.getBoundingClientRect().height+'px');
    });
  }

  const tfLoadProjectWithTools=loadProject;
  loadProject=function(){
    const result=tfLoadProjectWithTools.apply(this,arguments);
    showCatalogueTools();
    return result;
  };

  const tfOpenAddFurnitureWithTools=openAddFurniture;
  openAddFurniture=function(){
    showCatalogueTools();
    return tfOpenAddFurnitureWithTools.apply(this,arguments);
  };

  const tfEditFurnitureInfoWithTools=editFurnitureInfo;
  editFurnitureInfo=function(){
    showCatalogueTools();
    return tfEditFurnitureInfoWithTools.apply(this,arguments);
  };
})();


/* ===== Reliable selection confirmation and strict quantity limits ===== */
(function(){
  const button=document.getElementById('tfFloatingSelectionButton');
  function allowedQuantity(itemId){
    const item=items.find(x=>String(x.id)===String(itemId));
    if(!item)return 0;
    const from=$('startDate')?.value||'',to=$('endDate')?.value||'';
    const current=editing&&selection[itemId]?num(selection[itemId].qty):0;
    return Math.max(0,available(item,from,to,editing||''));
  }
  function applyLimits(root){
    if(!root)return;
    root.querySelectorAll('input[id^="qty-"],input[id^="sel-"]').forEach(input=>{
      const id=input.id.replace(/^(qty-|sel-)/,'');
      const max=allowedQuantity(id);
      input.type='number';
      input.min='1';
      input.step='1';
      input.max=String(max);
      input.setAttribute('inputmode','numeric');
      const clamp=function(){
        const raw=Number(input.value);
        if(input.value!==''&&Number.isFinite(raw)&&raw>max){
          input.value=String(max);
          toast('Maximum available quantity for this item is '+max+'.');
        }
        if(input.value!==''&&Number.isFinite(raw)&&raw<1)input.value='1';
      };
      if(!input.dataset.tfQuantityLimit){
        input.dataset.tfQuantityLimit='1';
        input.addEventListener('input',clamp);
        input.addEventListener('change',clamp);
        input.addEventListener('blur',clamp);
      }
      if(Number(input.value)>max)input.value=String(max);
      if(max<1)input.value='0';    });
  }
  function refreshSelectionButton(){
    if(!button)return;
    const catalog=$('catalogView');
    const onCatalog=!!catalog&&!catalog.classList.contains('hidden');
    const count=Object.values(selection||{}).reduce((sum,item)=>sum+num(item.qty),0);
    button.textContent=count>0?'Review Selection ('+count+')':'My Selection (0)';
    button.setAttribute('aria-label',count>0?'Review '+count+' selected furniture units':'Open My Selection');
    button.style.display=onCatalog&&count>0?'inline-flex':'none';
  }
  const previousRenderItems=renderItems;
  renderItems=function(){
    const result=previousRenderItems.apply(this,arguments);
    applyLimits(document.getElementById('items'));
    refreshSelectionButton();
    return result;
  };
  const previousRender=render;
  render=function(){
    const result=previousRender.apply(this,arguments);
    applyLimits(document.getElementById('items'));
    refreshSelectionButton();
    return result;
  };
  const previousPick=pick;
  pick=function(){
    const result=previousPick.apply(this,arguments);
    refreshSelectionButton();
    return result;
  };
  const previousOpenSelection=openSelection;
  openSelection=function(){
    const result=previousOpenSelection.apply(this,arguments);
    const root=document.getElementById('modalRoot');
    applyLimits(root);
    if(root){
      const footer=root.querySelector('.modalbox > .row:last-child');
      const hasConfirm=Array.from(root.querySelectorAll('button')).some(b=>(b.getAttribute('onclick')||'').includes('saveBooking'));
      if(footer&&!hasConfirm){
        const confirm=document.createElement('button');
        confirm.type='button';
        confirm.className='primary';
        confirm.textContent='Confirm & Book';
        confirm.addEventListener('click',function(){saveBooking();});
        footer.appendChild(confirm);
      }
    }
    return result;
  };
  document.addEventListener('input',function(event){
    const el=event.target;
    if(el&&el.matches&&el.matches('input[id^="qty-"],input[id^="sel-"]')){
      const id=el.id.replace(/^(qty-|sel-)/,'');
      const max=allowedQuantity(id);
      el.max=String(max);
      if(Number(el.value)>max){el.value=String(max);toast('Maximum available quantity for this item is '+max+'.');}
    }
  },true);
  refreshSelectionButton();
})();


/* ===== Protect unfinished projects: local draft recovery + leave warning ===== */
(function(){
  const ids=['pdName','pdLocation','pdCity','pdStand','pdHall','pdNotes','pdBuildStart','pdBuildEnd','pdDelivery','pdShowStart','pdShowEnd','pdDismantleStart','pdDismantleEnd','projectName','clientName','projectCode','startDate','endDate','projectSelect'];
  let pendingDraft=null, restoring=false;
  function key(){return 'buildup_unfinished_project_v1_'+(user&&user.id?user.id:'anonymous');}
  function hasWork(){
    const selected=Object.keys(selection||{}).length>0;
    const projectName=String($('projectName')?.value||$('pdName')?.value||'').trim();
    const pd=prototypeProjectDetails&&String(prototypeProjectDetails.name||'').trim();
    return selected||!!projectName||!!pd||!!editing;
  }
  function snapshot(){
    const fields={}; ids.forEach(id=>{const el=$(id);if(el)fields[id]=el.value;});
    const pdFields={}; ids.filter(id=>id.startsWith('pd')).forEach(id=>{const el=$(id);if(el)pdFields[id]=el.value;});
    const selected={}; Object.entries(selection||{}).forEach(([id,x])=>{selected[id]={qty:num(x.qty)};});
    return {version:1,savedAt:new Date().toISOString(),fields,pdFields,prototypeProjectDetails:prototypeProjectDetails||null,selection:selected,editing:editing||null,projectId:$('projectSelect')?.value||'',active:!!tfSelectionContextActive,page:$('projectDetailsPage')&&!$('projectDetailsPage').classList.contains('hidden')?'details':'catalog'};
  }
  function saveDraft(){
    if(restoring||!user||!hasWork())return;
    try{localStorage.setItem(key(),JSON.stringify(snapshot()));pendingDraft=readDraft();}catch(e){console.warn('Draft could not be saved locally',e);}
    updateDraftBanner();
  }
  function clearDraft(){try{if(user)localStorage.removeItem(key());}catch(e){}pendingDraft=null;updateDraftBanner();}
  function readDraft(){
    try{const raw=localStorage.getItem(key());if(!raw)return null;const d=JSON.parse(raw);return d&&d.version===1&&d.savedAt?d:null;}catch(e){return null;}
  }
  function updateDraftBanner(){
    const host=$('dashboardView'); if(!host)return;
    let el=document.getElementById('tfUnfinishedDraftBanner');
    if(!pendingDraft){if(el)el.remove();return;}
    if(!el){el=document.createElement('div');el.id='tfUnfinishedDraftBanner';el.style.cssText='margin:14px 0;padding:16px 18px;border:1px solid #F15A24;border-radius:12px;background:#24201e;color:#fff;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap';host.prepend(el);}
    const d=new Date(pendingDraft.savedAt);const stamp=isNaN(d.getTime())?'Saved previously':('Saved '+d.toLocaleString());
    el.innerHTML='<div><b style="color:#F15A24">Unfinished project saved</b><div style="font-size:13px;color:#c9c9c9;margin-top:4px">Your project details and furniture selection are saved locally in this browser. '+stamp+'</div></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary" id="tfResumeDraftBtn">Resume Project</button><button id="tfDiscardDraftBtn" class="danger">Discard Draft</button></div>';
    $('tfResumeDraftBtn').onclick=restoreDraft;
    $('tfDiscardDraftBtn').onclick=function(){if(!confirm('Discard this saved unfinished project? This cannot be undone.'))return;clearDraft();toast('Unfinished draft discarded.');};
  }
  function restoreDraft(){
    const d=pendingDraft||readDraft();if(!d)return;
    restoring=true;
    try{
      Object.entries(d.fields||{}).forEach(([id,value])=>{const el=$(id);if(el)el.value=value==null?'':String(value);});
      Object.entries(d.pdFields||{}).forEach(([id,value])=>{const el=$(id);if(el)el.value=value==null?'':String(value);});
      prototypeProjectDetails=d.prototypeProjectDetails||null;
      editing=d.editing||null;
      selection={};
      Object.entries(d.selection||{}).forEach(([id,x])=>{if(items.some(i=>String(i.id)===String(id)))selection[id]={qty:Math.max(1,num(x.qty))};});
      if(d.active||Object.keys(selection).length){tfSelectionContextActive=true;navCatalogue();renderItems();}
      else if(d.page==='details'&&$('projectDetailsPage')){hideAppPages();$('projectDetailsPage').classList.remove('hidden');setActiveNav('');}
      pendingDraft=null;updateDraftBanner();
      toast('Your unfinished project has been restored.');
    }finally{restoring=false;}
  }
  function loadPendingDraft(){pendingDraft=readDraft();updateDraftBanner();}
  const originalEnter=enter;
  enter=async function(u){await originalEnter.apply(this,arguments);loadPendingDraft();tfUpdateDeliveryReferenceDisplay($('projectSelect')?.value||'');};
  document.addEventListener('input',function(e){if(e.target&&ids.includes(e.target.id))saveDraft();},true);
  document.addEventListener('change',function(e){if(e.target&&ids.includes(e.target.id))saveDraft();},true);
  ['pick','removePick','continueToCatalogue','loadProject'].forEach(name=>{
    const original=window[name];if(typeof original!=='function')return;
    window[name]=function(){const result=original.apply(this,arguments);saveDraft();return result;};
  });
  const originalRender=render;
  render=function(){const result=originalRender.apply(this,arguments);saveDraft();if(typeof tfUpdateDeliveryReferenceDisplay==='function')tfUpdateDeliveryReferenceDisplay($('projectSelect')?.value||'');return result;};
  const originalClear=clearProject;
  clearProject=function(){
    const selected=Object.keys(selection||{}).length>0;
    const hadWork=hasWork();
    if(hadWork&&!selected&&!confirm('Discard this unfinished project and all its details?'))return;
    originalClear.apply(this,arguments);
    if(hadWork&&!hasWork())clearDraft();else saveDraft();
  };
  function tfUpdateDeliveryReferenceDisplay(projectId){
    const select=$('projectSelect');if(!select)return;
    const old=$('tfDeliveryReferenceDisplay');if(old)old.remove();
    const label=select.parentElement?select.parentElement.querySelector('label'):null;
    if(!label)return;
    let badge=$('tfDeliveryRefBadge');
    if(!badge){badge=document.createElement('span');badge.id='tfDeliveryRefBadge';badge.style.cssText='margin-left:10px;padding:2px 8px;border:1px solid #3a4146;border-radius:6px;background:#15191b;color:#d8dee2;font-size:11px;font-weight:700;letter-spacing:.3px;white-space:nowrap';}
    if(badge.parentElement!==label)label.appendChild(badge);
    const p=projects.find(x=>x.id===(projectId||select.value));
    const ref=p?(p.latest_delivery_list_reference||p.delivery_reference||''):'';
    badge.textContent=ref;badge.style.display=ref?'inline-block':'none';
  }
  function tfAppendProjectReferences(cell,p){
    if(!cell||!p)return;
    let block=cell.querySelector('.tf-project-references');
    if(!block){block=document.createElement('div');block.className='tf-project-references';block.style.cssText='margin-top:5px;padding:5px 7px;border-left:2px solid #F15A24;background:rgba(241,90,36,.07);font-size:11px;line-height:1.65;color:#d9dfe2;white-space:normal';cell.appendChild(block);}
    block.innerHTML='<div><strong>PROJECT REF:</strong> '+(p.delivery_reference||p.project_reference||'Pending')+'</div><div><strong>DELIVERY LIST REF:</strong> '+(p.latest_delivery_list_reference||'Not confirmed yet')+'</div>';
  }
  const tfOriginalRenderBookings=renderBookings;
  renderBookings=function(){
    const result=tfOriginalRenderBookings.apply(this,arguments);
    document.querySelectorAll('#bookingsTable tbody tr').forEach(tr=>{
      const btn=tr.querySelector('button[onclick^="editBooking("]');
      const m=btn&&/editBooking\('([^']+)'/.exec(btn.getAttribute('onclick')||'');
      const b=m&&bookings.find(x=>x.id===m[1]);
      const p=b&&projects.find(x=>x.id===b.project_id);
      if(p)tfAppendProjectReferences(tr.cells[0],p);
    });
    return result;
  };
  const tfOriginalRenderProjects=renderProjects;
  renderProjects=function(){
    const result=tfOriginalRenderProjects.apply(this,arguments);
    document.querySelectorAll('#projectsTable tbody tr').forEach(tr=>{
      const nameCell=tr.cells&&tr.cells[0];
      const nameNode=nameCell&&nameCell.querySelector('b');
      const projectName=(nameNode&&nameNode.textContent||'').trim();
      const p=projectName&&projects.find(x=>String(x.project_name||'').trim()===projectName);
      if(p)tfAppendProjectReferences(nameCell,p);
    });
    return result;
  };
  async function tfConfirmCurrentDeliveryList(projectId,projectName){
    if(!projectId){const q=await sb.from('projects').select('*').eq('project_name',projectName).eq('created_by',user.id).order('created_at',{ascending:false}).limit(1).maybeSingle();if(q.error)throw q.error;projectId=q.data?.id||'';}
    if(!projectId)throw new Error('Confirmed project not found.');
    let p=projects.find(x=>x.id===projectId);if(!p){const q=await sb.from('projects').select('*').eq('id',projectId).single();if(q.error)throw q.error;p=q.data;}
    const lines=bookings.filter(b=>b.project_id===projectId&&b.status!=='cancelled').flatMap(b=>bl(b.id));if(!lines.length)throw new Error('No active furniture lines found.');
    const d=p.project_details||{},fmt=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||''));return m?new Date(+m[1],+m[2]-1,+m[3]).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):(v||'TBC')},period=(l,a,b)=>a||b?l+': '+fmt(a)+' to '+fmt(b):'';
    const loc=[d.city,d.location,period('BUILD-UP',d.build_up_start||d.buildStart,d.build_up_end||d.buildEnd),period('SHOW',d.show_start||d.showStart,d.show_end||d.showEnd)].filter(x=>String(x||'').trim()).join(' - ');
    const m=user?.user_metadata||{},req=m.full_name||m.name||m.display_name||user?.email||'';
    const snapshot={project:{id:p.id,name:p.project_name,client_name:p.client_name,location:loc||p.location||'',project_details:d,project_reference:p.delivery_reference||null},requested_by:req,items:lines.map(line=>{const it=items.find(x=>x.id===line.furniture_id)||{},cat=cats.find(x=>x.id===it.category_id)||{};return {item_code:line.item_code||it.item_code||'',description:line.description||it.description||it.name||'',quantity:Number(line.quantity||0),unit:it.unit||'NOS.',category:cat.name||'OTHER ITEMS'};})};
    const r=await sb.rpc('reserve_project_delivery_list_version',{p_project_id:projectId,p_snapshot:snapshot});if(r.error)throw r.error;const v=Array.isArray(r.data)?r.data[0]:r.data;if(!v?.delivery_list_reference)throw new Error('Delivery list reference was not generated.');
    projects=projects.map(x=>x.id===projectId?{...x,delivery_reference:v.project_reference,latest_delivery_list_reference:v.delivery_list_reference,latest_delivery_list_version:v.version_number}:x);
    tfUpdateDeliveryReferenceDisplay(projectId);renderBookings();renderProjects();toast('Confirmed: '+v.delivery_list_reference);
  }
  const originalBookingSave=saveBooking;
  saveBooking=async function(){
    const had=Object.keys(selection||{}).length>0,pid=$('projectSelect')?.value||'',pname=String($('projectName')?.value||'').trim();
    try{const result=await originalBookingSave.apply(this,arguments);if(had&&Object.keys(selection||{}).length===0){clearDraft();try{await tfConfirmCurrentDeliveryList(pid,pname);}catch(e){console.error('Delivery list reference update failed:',e);toast('Booking saved, but delivery list reference failed: '+(e.message||String(e)));}}else saveDraft();return result;}catch(e){saveDraft();throw e;}
  };
  window.addEventListener('beforeunload',function(e){
    if(hasWork()){
      saveDraft();
      e.preventDefault();
      e.returnValue='';
    }
  });
  window.tfResumeUnfinishedProject=restoreDraft;
  window.tfDiscardUnfinishedProject=clearDraft;
  const refSelect=$('projectSelect');if(refSelect)refSelect.addEventListener('change',()=>tfUpdateDeliveryReferenceDisplay(refSelect.value));
  loadPendingDraft();
  setTimeout(()=>tfUpdateDeliveryReferenceDisplay($('projectSelect')?.value||''),0);
})();


/* ===== Project date fields: DD/MM/YYYY manual entry + native calendar ===== */
(function(){
  const dateIds=['pdBuildStart','pdBuildEnd','pdShowStart','pdShowEnd','pdDismantleStart','pdDismantleEnd','pdDelivery'];
  const style=document.createElement('style');
  style.id='tf-project-date-entry-style';
  style.textContent='.tf-date-field{display:block;min-width:0}.tf-date-control{display:flex;align-items:center;gap:6px;position:relative;margin-top:5px}.tf-date-control>input[type=text]{width:100%;min-width:0;box-sizing:border-box;padding:10px 12px;border:1px solid var(--l,#454545);border-radius:8px;background:var(--c,#202020);color:var(--t,#fff);font:inherit}.tf-date-control>input[type=text]:focus{outline:2px solid #F15A24;outline-offset:1px}.tf-date-control>input[type=text].tf-date-invalid{border-color:#e05252}.tf-date-calendar{flex:0 0 42px;height:40px;border:1px solid var(--l,#454545);border-radius:8px;background:var(--c,#202020);color:var(--t,#fff);font-size:20px;cursor:pointer}.tf-date-calendar:hover{border-color:#F15A24;color:#F15A24}.tf-native-date-picker{position:absolute!important;right:45px!important;top:0!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}';
  document.head.appendChild(style);
  function parse(text){
    const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(text||'').trim());
    if(!m)return null;
    const day=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
    const d=new Date(year,month-1,day);
    if(d.getFullYear()!==year||d.getMonth()!==month-1||d.getDate()!==day)return null;
    return year+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
  }
  function display(iso){
    const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
    return m?m[3]+'/'+m[2]+'/'+m[1]:'';
  }
  function bind(id){
    const hidden=document.getElementById(id),visible=document.getElementById(id+'Text');
    if(!hidden||!visible||visible.dataset.tfDateBound)return;
    visible.dataset.tfDateBound='1';
    visible.addEventListener('focus',()=>{if(!visible.value&&hidden.value)visible.value=display(hidden.value);});
    visible.addEventListener('input',()=>{
      const value=visible.value.trim(),iso=parse(value);
      visible.classList.remove('tf-date-invalid');
      if(!value)hidden.value='';
      else if(iso)hidden.value=iso;
    });
    visible.addEventListener('blur',()=>{
      const value=visible.value.trim();
      if(!value){hidden.value='';visible.classList.remove('tf-date-invalid');return;}
      const iso=parse(value);
      if(!iso){visible.classList.add('tf-date-invalid');toast('Enter a valid date in DD/MM/YYYY format.');return;}
      hidden.value=iso;visible.value=display(iso);visible.classList.remove('tf-date-invalid');
      hidden.dispatchEvent(new Event('change',{bubbles:true}));
    });
    hidden.addEventListener('change',()=>{visible.value=display(hidden.value);visible.classList.remove('tf-date-invalid');});
    if(hidden.value)visible.value=display(hidden.value);
  }
  dateIds.forEach(bind);
  window.tfOpenProjectDatePicker=function(id){
    const input=document.getElementById(id);
    if(!input)return;
    try{if(typeof input.showPicker==='function')input.showPicker();else{input.focus();input.click();}}
    catch(e){input.focus();input.click();}
  };
  const baseContinue=window.continueToCatalogue;
  if(typeof baseContinue==='function')window.continueToCatalogue=function(){
    let invalid=false;
    dateIds.forEach(id=>{
      const v=document.getElementById(id+'Text'),h=document.getElementById(id);
      if(!v||!h)return;
      const raw=v.value.trim();
      if(!raw){h.value='';v.classList.remove('tf-date-invalid');return;}
      const iso=parse(raw);
      if(!iso){v.classList.add('tf-date-invalid');invalid=true;}
      else{h.value=iso;v.value=display(iso);v.classList.remove('tf-date-invalid');}
    });
    if(invalid){toast('Please correct the highlighted dates. Use DD/MM/YYYY.');return;}
    return baseContinue.apply(this,arguments);
  };
})();


/* ===== Global unfinished-work guard: comprehensive project/form protection ===== */
(function(){
  if(window.__tfGlobalWorkGuardV2)return;
  window.__tfGlobalWorkGuardV2=true;
  let dirty=false,allowNavigation=false,pushingGuard=false,guardArmed=false;
  const nativePushState=history.pushState.bind(history);
  function isVisible(el){
    if(!el||el.closest('.hidden'))return false;
    const style=getComputedStyle(el);
    return style.display!=='none'&&style.visibility!=='hidden'&&el.getClientRects().length>0;
  }
  function projectWork(){
    const ids=['pdName','pdLocation','pdCity','pdStand','pdHall','pdNotes','pdBuildStart','pdBuildEnd','pdShowStart','pdShowEnd','pdDismantleStart','pdDismantleEnd','pdDelivery'];
    // Only inspect project-detail inputs while that page is actually visible.
    // Hidden values can remain in the DOM after a successful save and must not
    // keep the navigation guard armed.
    const detailsPage=document.getElementById('projectDetailsPage');
    const projectPageOpen=!!(detailsPage&&!detailsPage.classList.contains('hidden')&&isVisible(detailsPage));
    const entered=projectPageOpen&&ids.some(id=>{const el=document.getElementById(id);return !!(el&&String(el.value||'').trim());});
    return projectPageOpen || entered ||
      (typeof selection!=='undefined'&&Object.keys(selection||{}).length>0) ||
      (typeof prototypeProjectDetails!=='undefined'&&!!(prototypeProjectDetails&&String(prototypeProjectDetails.name||'').trim()));
  }
  function activeWork(){
    const details=document.getElementById('projectDetailsPage');
    const detailsVisible=isVisible(details);
    const modal=document.querySelector('#modalRoot .modal');
    const modalVisible=isVisible(modal);
    const modalHasEditableFields=!!(modalVisible&&Array.from(modal.querySelectorAll('input,textarea,select'))
      .some(el=>!ignoreField(el)&&!el.disabled));
    const selectionActive=typeof selection!=='undefined'&&Object.keys(selection||{}).length>0;
    // Catalogue search, category and display controls are browsing tools, not unsaved project work.
    // Only values in the project-details form can arm this form-level guard.
    const projectInputs=Array.from(document.querySelectorAll('#projectDetailsPage input,#projectDetailsPage select,#projectDetailsPage textarea'))
      .some(el=>isVisible(el)&&!ignoreField(el)&&String(el.value||'').trim()!=='');
    // A dirty flag only matters while its editable form is still on screen.
    // Read-only information modals and stale hidden form values are not unfinished work.
    return detailsVisible||modalHasEditableFields||selectionActive||projectInputs||
      (dirty&&(detailsVisible||modalHasEditableFields||projectInputs))||projectWork();
  }
  function pushGuard(){
    if(allowNavigation||pushingGuard)return;
    if(!activeWork()){guardArmed=false;return;}
    if(guardArmed)return;
    try{
      pushingGuard=true;
      nativePushState({tfWorkGuardV2:true,nonce:Date.now()+Math.random()},'',location.href);
      guardArmed=true;
    }catch(e){}finally{pushingGuard=false;}
  }
  // Keep a protection entry on top even when the app itself adds history entries.
  history.pushState=function(state,title,url){
    const result=nativePushState(state,title,url);
    if(!pushingGuard&&activeWork())pushGuard();
    return result;
  };
  function ignoreField(el){
    if(!el||!el.matches||!el.matches('input,textarea,select'))return true;
    if(el.disabled||el.type==='hidden'||el.type==='submit'||el.type==='button'||el.type==='reset')return true;
    if(el.type==='search'||/search|filter|login|email|password/i.test((el.id||'')+' '+(el.name||'')))return true;
    return false;
  }
  function markWork(e){
    const el=e.target;
    if(ignoreField(el))return;
    const relevant=el.closest('#projectDetailsPage,#modalRoot,form') ||
      /^(projectName|clientName|projectCode|startDate|endDate|pd)/.test(el.id||'');
    if(relevant){dirty=true;pushGuard();}
  }
  document.addEventListener('input',markWork,true);
  document.addEventListener('change',markWork,true);
  document.addEventListener('click',function(){if(activeWork())setTimeout(pushGuard,0);},true);
  document.addEventListener('focusin',function(e){if(activeWork())pushGuard();},true);

  function blocked(){
    if(allowNavigation||!activeWork())return false;
    if(typeof toast==='function')toast('You have unfinished work. Save it or use Cancel Project before leaving this page.');
    return true;
  }
  // Internal app navigation is blocked while the project or an edited form is unfinished.
  function guardFunction(name){
    const base=window[name];
    if(typeof base!=='function'||base.__tfWorkGuardV2)return;
    const wrapped=function(){
      if(blocked())return;
      return base.apply(this,arguments);
    };
    wrapped.__tfWorkGuardV2=true;
    window[name]=wrapped;
  }
  ['navDashboard','navProjects','navCatalogue','navBookings','dashboardGo','showTab','loadProject'].forEach(guardFunction);

  const continueBase=window.continueToCatalogue;
  if(typeof continueBase==='function'&&!continueBase.__tfWorkGuardV2){
    const wrapped=function(){
      allowNavigation=true;
      try{return continueBase.apply(this,arguments);}
      finally{allowNavigation=false;setTimeout(pushGuard,0);}
    };
    wrapped.__tfWorkGuardV2=true;
    window.continueToCatalogue=wrapped;
  }

  const clearBase=window.clearProject;
  if(typeof clearBase==='function'&&!clearBase.__tfWorkGuardV2){
    const wrapped=function(){
      const result=clearBase.apply(this,arguments);
      setTimeout(function(){if(!projectWork())dirty=false;pushGuard();},0);
      return result;
    };
    wrapped.__tfWorkGuardV2=true;
    window.clearProject=wrapped;
  }

  // The browser Back button must not move to an earlier app screen while work is active.
  // Observe page/modal visibility so protection is armed at the instant a workflow opens.
  const pageObserver=new MutationObserver(function(){
    if(activeWork())pushGuard();
  });
  pageObserver.observe(document.documentElement,{attributes:true,attributeFilter:['class','style'],childList:true,subtree:true});
  document.addEventListener('focusin',function(){if(activeWork())pushGuard();},true);
  window.__tfActiveWork=function(){return activeWork()};window.__tfAllowNav=function(){return allowNavigation};window.__tfSetAllowNav=function(v){allowNavigation=!!v};window.addEventListener('popstate',function(event){
    if(!activeWork()||allowNavigation)return;
    event.stopImmediatePropagation();
    event.stopPropagation();
    // Reinsert the sentinel synchronously while the Back navigation is being handled.
    try{pushingGuard=true;nativePushState({tfWorkGuardV2:true,nonce:Date.now()},'',location.href);}
    catch(e){}finally{pushingGuard=false;}
    guardArmed=true;
    if(typeof toast==='function')toast('Your work is not saved yet. Save it or cancel the project before going back.');
  },true);
  window.addEventListener('beforeunload',function(event){
    if(!activeWork())return;
    event.preventDefault();
    event.returnValue='';
  });

  // A modal closing after its successful save/cancel releases its form-level dirty flag.
  const modalRoot=document.getElementById('modalRoot');
  if(modalRoot&&window.MutationObserver){
    new MutationObserver(function(){
      if(!modalRoot.querySelector('.modal')){dirty=false;setTimeout(pushGuard,0);}
    }).observe(modalRoot,{childList:true,subtree:true});
  }

  window.tfCancelNewProject=function(){
    if(!confirm('Cancel creating this project? All entered project details and furniture selections will be discarded.'))return;
    ['pdName','pdLocation','pdCity','pdStand','pdHall','pdNotes','pdBuildStart','pdBuildEnd','pdShowStart','pdShowEnd','pdDismantleStart','pdDismantleEnd','pdDelivery','projectName','clientName','projectCode','startDate','endDate','projectSelect'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
    if(typeof selection!=='undefined')selection={};
    if(typeof editing!=='undefined')editing=null;
    if(typeof prototypeProjectDetails!=='undefined')prototypeProjectDetails=null;
    if(typeof tfSelectionContextActive!=='undefined')tfSelectionContextActive=false;
    dirty=false;
    if(typeof window.tfDiscardUnfinishedProject==='function')window.tfDiscardUnfinishedProject();
    allowNavigation=true;
    try{if(typeof window.navDashboard==='function')window.navDashboard();}
    finally{allowNavigation=false;}
  };
  const detailsPage=document.getElementById('projectDetailsPage');
  if(detailsPage){
    const headingBack=detailsPage.querySelector('.project-page-heading button');
    if(headingBack){headingBack.textContent='Cancel Project';headingBack.setAttribute('onclick','tfCancelNewProject()');}
    const actions=detailsPage.querySelector('.project-form-actions');
    if(actions&&!actions.querySelector('#tfCancelNewProject')){
      const cancel=document.createElement('button');cancel.type='button';cancel.id='tfCancelNewProject';cancel.className='danger';cancel.textContent='Cancel Project';cancel.setAttribute('onclick','tfCancelNewProject()');
      const next=actions.querySelector('button');if(next)actions.insertBefore(cancel,next);else actions.appendChild(cancel);
    }
  }
  pushGuard();
})();
/* ===== no flash of the old dashboard ===== */
(function(){var root=document.documentElement;function mark(){if(window.__tfDashSkipped){window.__tfDashSkipped=false;return}root.classList.add('tf-dash-ready')}var st=document.createElement('style');st.id='tf-dash-guard';st.textContent='html:not(.tf-dash-ready) #dashboardView{visibility:hidden}';document.head.appendChild(st);if(typeof renderDashboard==='function'){var prev=renderDashboard;renderDashboard=function(){try{return prev.apply(this,arguments)}finally{mark()}};}else{mark()}setTimeout(function(){root.classList.add('tf-dash-ready')},8000);})();
;(function(){try{var s=document.createElement('style');s.id='tf-hide-filter-row';s.textContent='html body #tf-project-filter-row.row:not(.hidden),html body #tf-project-filter-row.row.hidden{display:none!important}';document.head.appendChild(s)}catch(e){}})();

/* ===== Import mode choice: Replace (default) or Update existing + add new (preview only) ===== */
(function(){
  if(window.__tfImportMode)return;window.__tfImportMode=true;
  const norm=v=>String(v==null?'':v).trim().toLowerCase().replace(/\s+/g,' ');
  const mode=()=>{const r=document.querySelector('input[name="tfImportMode"]:checked');return r?r.value:'replace'};
  function addSelector(){
    const f=document.getElementById('excelImportFile');
    if(!f||document.getElementById('tfImportModeBox'))return;
    const box=document.createElement('div');box.id='tfImportModeBox';
    box.style.cssText='margin:12px 0;padding:10px 12px;border:1px solid #3a4146;border-radius:8px;background:#15191b;font-size:13px;line-height:1.6';
    box.innerHTML='<div style="font-weight:700;margin-bottom:4px">Import mode</div>'+
      '<label style="display:block;cursor:pointer"><input type="radio" name="tfImportMode" value="replace" checked> <b>Replace catalogue</b> &ndash; imports every workbook row as a new item and archives the old ones.</label>'+
      '<label style="display:block;cursor:pointer;margin-top:4px"><input type="radio" name="tfImportMode" value="update"> <b>Update existing and add new</b> &ndash; matches by item code and sheet. <span style="color:#f1a36f">Preview only for now: nothing is written until item codes are cleaned.</span></label>';
    (f.closest('.field')||f.parentElement).insertAdjacentElement('afterend',box);
    box.addEventListener('change',function(){const o=document.getElementById('tfUpdatePreview');if(o)o.remove();renderPreview();});
  }
  function renderPreview(){
    const rep=document.getElementById('excelImportReport');if(!rep||document.getElementById('tfUpdatePreview'))return;
    if(mode()!=='update')return;
    const p=(typeof pendingCatalogueImport!=='undefined')?pendingCatalogueImport:null;
    if(!p||!p.rows)return;
    const existing=(typeof items!=='undefined'?items:[]).filter(x=>x.active!==false);
    const byCode=new Map(),bySheetRow=new Map();
    const push=(m,k,x)=>{if(!m.has(k))m.set(k,[]);m.get(k).push(x)};
    for(const x of existing){const c=norm(x.item_code);if(c)push(byCode,norm(x.source_sheet)+'||'+c,x);push(bySheetRow,norm(x.source_sheet)+'||'+x.source_row,x);}
    let matched=0,changed=0,unchanged=0,added=0,uncertain=0,viaRow=0;const hit=new Set();
    for(const r of p.rows){
      const c=norm(r.item_code);
      const cand=c?byCode.get(norm(r.source_sheet)+'||'+c):bySheetRow.get(norm(r.source_sheet)+'||'+r.source_row);
      if(!cand||!cand.length){added++;continue;}
      if(cand.length>1||hit.has(cand[0].id)){uncertain++;continue;}
      const e=cand[0];hit.add(e.id);matched++;if(!c)viaRow++;
      const diff=norm(e.description)!==norm(r.description)||Number(e.quantity||0)!==Number(r.quantity||0)||Number(e.unit_price||0)!==Number(r.unit_price||0)||norm(e.shelf_location)!==norm(r.shelf_location)||norm(e.remarks)!==norm(r.remarks);
      if(diff)changed++;else unchanged++;
    }
    const notInFile=existing.filter(x=>!hit.has(x.id)).length;
    const n=v=>Number(v).toLocaleString();
    rep.insertAdjacentHTML('afterbegin','<div class="panel" id="tfUpdatePreview"><b>Update mode preview</b> <span class="muted small">(nothing will be changed)</span><div class="row" style="margin-top:10px"><div><b>'+n(matched)+'</b><div class="muted small">Matched existing items ('+n(changed)+' with changes, '+n(unchanged)+' identical)</div></div><div><b>'+n(added)+'</b><div class="muted small">New items to add</div></div><div><b>'+n(uncertain)+'</b><div class="muted small">Uncertain (repeated codes) &ndash; need review</div></div><div><b>'+n(notInFile)+'</b><div class="muted small">Existing items not in the file (would stay as they are)</div></div></div><p class="muted small" style="margin-top:8px">'+n(viaRow)+' matches used sheet + row because the item has no code. The counts in the boxes below describe Replace mode, not Update mode.</p></div>');
  }
  let timer=null;
  new MutationObserver(function(){clearTimeout(timer);timer=setTimeout(function(){addSelector();renderPreview();},250);}).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('click',function(e){
    if(mode()!=='update')return;
    const b=e.target&&e.target.closest?e.target.closest('button'):null;if(!b)return;
    if(/Validate Import|Backup\s*&\s*Replace/i.test(b.textContent||'')){e.preventDefault();e.stopImmediatePropagation();toast('Update mode is preview-only for now. Nothing was changed.');}
  },true);
})();

/* ===== Database safety backup (paged). The single-request backup now times out on the larger database. ===== */
(function(){
  const TABLES=['profiles','categories','furniture_items','furniture_images','projects','bookings','booking_items','furniture_usage_history','dispatches','dispatch_items','returns','return_items','activity_log','furniture_deletion_requests','project_delivery_list_versions','project_reference_counters'];
  async function readAll(name){
    const out=[],size=1000;
    for(let from=0;;from+=size){
      let r=await sb.from(name).select('*').order('id',{ascending:true}).range(from,from+size-1);
      if(r.error&&/does not exist|42703/i.test(String(r.error.message||'')+String(r.error.code||'')))r=await sb.from(name).select('*').range(from,from+size-1);
      if(r.error)throw new Error(name+': '+(r.error.message||String(r.error)));
      out.push(...r.data);
      if(r.data.length<size)break;
    }
    const c=await sb.from(name).select('*',{count:'exact',head:true});
    if(c.error)throw new Error(name+' count: '+(c.error.message||String(c.error)));
    if(c.count!=null&&c.count!==out.length)throw new Error(name+': read '+out.length+' rows but the table has '+c.count+'. Try again.');
    return out;
  }
  window.downloadSystemBackup=async function(){
    try{
      if(role!=='owner')throw new Error('Owner access required for full system backup.');
      if(/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))throw new Error('Backup needs a desktop browser.');
      toast('Preparing database backup…');
      const tables={},counts={};let n=0;
      for(const t of TABLES){
        const el=document.getElementById('excelImportProgress');if(el)el.textContent='Creating database backup: '+t+' ('+(++n)+'/'+TABLES.length+')…';
        tables[t]=await readAll(t);counts[t]=tables[t].length;
      }
      const json=JSON.stringify({format:'buildup-database-backup',version:2,created_at:new Date().toISOString(),note:'Photo files stay in storage; this file lists their storage paths.',counts,tables});
      downloadBlob(new Blob([json],{type:'application/json'}),'buildup_Database_Backup_'+new Date().toISOString().slice(0,10)+'.json');
      toast('Database backup downloaded: '+counts.furniture_items.toLocaleString()+' items, '+counts.activity_log.toLocaleString()+' log entries.');
      return true;
    }catch(e){toast('Backup failed: '+(e.message||String(e)));return false;}
  };
})();

;(function(){
  if(window.__tfExportProgress)return;window.__tfExportProgress=true;
  const orig=window.exportCatalogue;if(typeof orig!=='function')return;
  window.exportCatalogue=async function(){
    if(window.__tfExporting)return;window.__tfExporting=true;
    const t0=Date.now();let started=0,done=0,lastChange=Date.now();
    const ov=document.createElement('div');ov.id='tfExportOverlay';
    ov.style.cssText='position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;font-family:inherit';
    ov.innerHTML='<style>@keyframes tfspin{to{transform:rotate(360deg)}}@keyframes tfbar{0%{margin-left:-40%}100%{margin-left:100%}}</style><div style="background:#15191b;border:1px solid #3a4146;border-radius:12px;padding:26px 30px;min-width:300px;max-width:90vw;text-align:center;color:#e8edf0"><div style="width:38px;height:38px;margin:0 auto 14px;border:4px solid #3a4146;border-top-color:#f5b400;border-radius:50%;animation:tfspin 1s linear infinite"></div><div style="font-size:16px;font-weight:700;margin-bottom:6px">Exporting catalogue to Excel</div><div id="tfExpStage" style="font-size:13px;color:#d8dee2;margin-bottom:4px">Reading catalogue records…</div><div id="tfExpTime" style="font-size:12px;color:#9aa5ab;margin-bottom:12px">Elapsed 0:00</div><div style="height:6px;background:#2a2f33;border-radius:3px;overflow:hidden"><div style="width:40%;height:100%;background:#f5b400;border-radius:3px;animation:tfbar 1.4s ease-in-out infinite"></div></div><div style="font-size:11px;color:#9aa5ab;margin-top:12px">Please keep this tab open. The file downloads automatically when finished.</div></div>';
    document.body.appendChild(ov);
    const stage=ov.querySelector('#tfExpStage'),time=ov.querySelector('#tfExpTime');
    const tick=setInterval(()=>{
      const s=Math.floor((Date.now()-t0)/1000);time.textContent='Elapsed '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
      if(!started)stage.textContent='Reading catalogue records…';
      else if(done<started||Date.now()-lastChange<4000)stage.textContent='Downloading photos… '+done.toLocaleString()+' done';
      else stage.textContent='Building the Excel file… ('+done.toLocaleString()+' photos embedded)';
    },500);
    let restore=null;
    try{
      const st=(typeof sb!=='undefined'&&sb&&sb.storage)?sb.storage:null;
      if(st&&typeof st.from==='function'){
        const of=st.from.bind(st);
        st.from=function(b){const o=of(b);if(o&&typeof o.download==='function'){const d=o.download.bind(o);o.download=function(){started++;lastChange=Date.now();const p=d.apply(null,arguments);Promise.resolve(p).then(()=>{done++;lastChange=Date.now();},()=>{done++;lastChange=Date.now();});return p;};}return o;};
        restore=()=>{try{st.from=of;}catch(e){}};
      }
    }catch(e){}
    try{return await orig.apply(this,arguments);}
    finally{
      clearInterval(tick);if(restore)restore();
      stage.textContent='Finished. Your file is downloading.';
      setTimeout(()=>{try{ov.remove();}catch(e){}window.__tfExporting=false;},1200);
    }
  };
})();

;(function(){
  window.tfOpenAllProjects=async function(){
    try{
      const {data,error}=await sb.rpc('pm_project_overview');if(error)throw error;
      const today=new Date().toISOString().slice(0,10);
      const fmt=v=>v?String(v).slice(0,10).split('-').reverse().join('/'):'—';
      const rng=(a,b)=>(a||b)?fmt(a)+((b&&b!==a)?' → '+fmt(b):''):'—';
      const list=(data||[]).filter(p=>p.status!=='cancelled').filter(p=>{const last=p.dismantling_end||p.show_end||p.build_up_end||p.end_date||'';return !last||String(last).slice(0,10)>=today;})
        .sort((x,y)=>String(x.build_up_start||x.furniture_delivery_date||x.start_date||'9999').localeCompare(String(y.build_up_start||y.furniture_delivery_date||y.start_date||'9999')));
      const rowsHtml=list.map(p=>'<tr><td><b>'+esc(p.project_name||'')+'</b></td><td>'+esc(p.pm_name||'—')+'</td><td>'+esc(rng(p.build_up_start,p.build_up_end))+'</td><td>'+esc(fmt(p.furniture_delivery_date))+'</td><td>'+esc(rng(p.show_start,p.show_end))+'</td><td>'+esc(rng(p.dismantling_start,p.dismantling_end))+'</td></tr>').join('');
      const body='<p class="muted small">All current projects, who is managing them and their dates. Read-only.</p><div class="tablewrap" style="max-height:60vh;overflow:auto"><table><thead><tr><th>Project</th><th>Project manager</th><th>Build-up</th><th>Furniture delivery</th><th>Show</th><th>Dismantling</th></tr></thead><tbody>'+(rowsHtml||'<tr><td colspan="6">No current projects.</td></tr>')+'</tbody></table></div>';
      modal('All Projects ('+list.length+')',body,'<button onclick="closeModal()">Close</button>');
    }catch(e){toast(e.message||String(e));}
  };
})();

/* ===== Additional items (non-catalogue items per project), with optional photo ===== */
(function(){
  if(window.__tfExtrasLoaded)return;window.__tfExtrasLoaded=true;
  var BUCKET='project-extra-photos';
  var QUICK=['Tissue','Garbage bags','Cleaning supplies','Paper towels','Water bottles','Extension cord','Cable ties','Tape','Gloves','Batteries','Cups','Hand soap'];
  var UNITS=['pcs','box','pack','roll','set','bag','bottle'];
  async function load(pid){var r=await sb.from('project_extra_items').select('*').eq('project_id',pid).order('created_at');if(r.error)throw r.error;return r.data||[]}
  window.tfLoadExtraItems=load;
  window.tfExtraPhotoUrls=async function(rows){
    var paths=rows.filter(function(r){return r.photo_path}).map(function(r){return r.photo_path});
    if(!paths.length)return rows;
    var r=await sb.storage.from(BUCKET).createSignedUrls(paths,3600);
    (r.data||[]).forEach(function(x){if(x.signedUrl)rows.forEach(function(row){if(row.photo_path===x.path)row.__url=x.signedUrl})});
    return rows;
  };
  window.tfOpenExtraPhoto=function(u){window.open(u,'_blank','noopener')};
  async function prep(file){
    if(!file.type||file.type.indexOf('image/')!==0)throw new Error('Please choose an image file.');
    try{
      var bmp=await createImageBitmap(file);var sc=Math.min(1,1200/Math.max(bmp.width,bmp.height));
      var w=Math.max(1,Math.round(bmp.width*sc)),h=Math.max(1,Math.round(bmp.height*sc));
      var cv=document.createElement('canvas');cv.width=w;cv.height=h;var cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(bmp,0,0,w,h);
      var b=await new Promise(function(ok){cv.toBlob(ok,'image/jpeg',0.85)});
      if(b)return b;
    }catch(e){}
    return file;
  }
  function html(pid){
    return '<div class="tfx" data-pid="'+esc(pid)+'" style="margin-top:14px;border-top:1px solid #ddd;padding-top:12px">'+
    '<h3 style="margin:0 0 4px">Additional items</h3>'+
    '<p class="muted" style="margin:0 0 8px">Items not in the furniture catalogue (rental items, new items, tissue, garbage bags…). Add a photo if you have one. Saved straight away, no stock check.</p>'+
    '<div class="tfx-list muted">Loading…</div>'+
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center">'+
    '<input class="tfx-code" placeholder="Item code (optional)" style="width:140px">'+
    '<input class="tfx-name" list="tfxQuick" placeholder="Item name / description" style="flex:2;min-width:150px">'+
    '<input class="tfx-qty" type="number" min="1" value="1" style="width:70px">'+
    '<select class="tfx-unit">'+UNITS.map(function(u){return '<option>'+u+'</option>'}).join('')+'</select>'+
    '<input class="tfx-rem" placeholder="Remark (optional)" style="flex:2;min-width:120px"></div>'+
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:6px;align-items:center">'+
    '<label class="muted small">Photo (optional)</label><input class="tfx-photo" type="file" accept="image/*" style="max-width:240px">'+
    '<button class="primary tfx-add" type="button">Add</button></div>'+
    '<datalist id="tfxQuick">'+QUICK.map(function(q){return '<option value="'+esc(q)+'">'}).join('')+'</datalist></div>';
  }
  async function refresh(box){
    var pid=box.dataset.pid,list=box.querySelector('.tfx-list');
    try{
      var rows=await load(pid);box.__rows=rows;
      try{await window.tfExtraPhotoUrls(rows)}catch(e){}
      list.className='tfx-list';
      list.innerHTML=rows.length?'<table style="width:100%;min-width:0"><thead><tr><th>Photo</th><th>Code</th><th>Item</th><th>Qty</th><th>Unit</th><th>Remark</th><th></th></tr></thead><tbody>'+rows.map(function(r){
        var ph=r.__url?'<img src="'+r.__url+'" style="width:52px;height:52px;object-fit:cover;border-radius:6px;cursor:pointer" onclick="tfOpenExtraPhoto(this.src)">':'<span class="muted">—</span>';
        return '<tr><td>'+ph+'</td><td>'+esc(r.item_code||'—')+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.qty)+'</td><td>'+esc(r.unit||'')+'</td><td>'+esc(r.remark||'')+'</td><td style="white-space:nowrap"><button type="button" class="tfx-edit" data-id="'+esc(r.id)+'">Edit</button> <button type="button" class="tfx-del" data-id="'+esc(r.id)+'" data-photo="'+esc(r.photo_path||'')+'">Remove</button></td></tr>'}).join('')+'</tbody></table>':'<span class="muted">No additional items yet.</span>';
    }catch(e){list.textContent='Could not load additional items: '+(e.message||e)}
  }

  function editRow(box,id){
    var r=(box.__rows||[]).filter(function(x){return String(x.id)===String(id)})[0];if(!r)return;
    var tr=box.querySelector('button.tfx-edit[data-id="'+id+'"]').closest('tr');
    var inp='style="width:100%;box-sizing:border-box;min-width:60px"';
    tr.className='tfx-editing';tr.dataset.id=id;tr.dataset.photo=r.photo_path||'';
    tr.innerHTML='<td>'+(r.__url?'<img src="'+r.__url+'" style="width:52px;height:52px;object-fit:cover;border-radius:6px"><br><label style="font-size:11px"><input type="checkbox" class="e-rmphoto"> Remove photo</label><br>':'')+'<input type="file" class="e-photo" accept="image/*" style="max-width:110px;font-size:11px"></td>'
     +'<td><input class="e-code" '+inp+' value="'+esc(r.item_code||'')+'"></td>'
     +'<td><input class="e-name" '+inp+' value="'+esc(r.name||'')+'"></td>'
     +'<td><input class="e-qty" type="number" min="0" step="any" style="width:70px" value="'+esc(r.qty)+'"></td>'
     +'<td><input class="e-unit" style="width:70px" value="'+esc(r.unit||'')+'"></td>'
     +'<td><input class="e-rem" '+inp+' value="'+esc(r.remark||'')+'"></td>'
     +'<td style="white-space:nowrap"><button type="button" class="primary tfx-save">Save</button> <button type="button" class="tfx-cancel">Cancel</button></td>';
  }
  async function saveRow(box,btn){
    var tr=btn.closest('tr'),id=tr.dataset.id,old=tr.dataset.photo||'';
    var name=tr.querySelector('.e-name').value.trim(),qty=Number(tr.querySelector('.e-qty').value);
    if(!name){toast('Enter an item name');return}
    if(!(qty>0)){toast('Enter a quantity');return}
    var fe=tr.querySelector('.e-photo'),file=fe.files&&fe.files[0],rm=tr.querySelector('.e-rmphoto'),removeOld=!!(rm&&rm.checked);
    var newPath=null,photo=old||null;
    btn.disabled=true;
    try{
      if(file){
        var blob=await prep(file);
        newPath=box.dataset.pid+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
        var up=await sb.storage.from(BUCKET).upload(newPath,blob,{contentType:'image/jpeg',cacheControl:'3600',upsert:false});
        if(up.error){newPath=null;throw up.error}
        photo=newPath;
      }else if(removeOld){photo=null}
      var u=await sb.from('project_extra_items').update({item_code:(tr.querySelector('.e-code').value.trim()||null),name:name,qty:qty,unit:tr.querySelector('.e-unit').value.trim()||null,remark:tr.querySelector('.e-rem').value.trim()||null,photo_path:photo}).eq('id',id);
      if(u.error){if(newPath){await sb.storage.from(BUCKET).remove([newPath])}throw u.error}
      if(old&&photo!==old){try{await sb.storage.from(BUCKET).remove([old])}catch(e){}}
      toast('Item updated');refresh(box);
    }catch(e){toast('Could not save: '+(e.message||e));btn.disabled=false}
  }
  function wire(box){
    box.addEventListener('click',async function(ev){
      var t=ev.target;
      if(t.classList.contains('tfx-add')){
        var name=box.querySelector('.tfx-name').value.trim(),qty=Number(box.querySelector('.tfx-qty').value);
        var fileEl=box.querySelector('.tfx-photo'),file=fileEl.files&&fileEl.files[0];
        if(!name){toast('Enter an item name');return}
        if(!(qty>0)){toast('Enter a quantity');return}
        t.disabled=true;var path=null;
        try{
          if(file){
            var blob=await prep(file);
            path=box.dataset.pid+'/'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.jpg';
            var up=await sb.storage.from(BUCKET).upload(path,blob,{contentType:'image/jpeg',cacheControl:'3600',upsert:false});
            if(up.error){path=null;throw up.error}
          }
          var r=await sb.from('project_extra_items').insert({project_id:box.dataset.pid,item_code:(box.querySelector('.tfx-code').value.trim()||null),name:name,qty:qty,unit:box.querySelector('.tfx-unit').value,remark:box.querySelector('.tfx-rem').value.trim()||null,photo_path:path});
          if(r.error){if(path){await sb.storage.from(BUCKET).remove([path])}throw r.error}
          box.querySelector('.tfx-name').value='';box.querySelector('.tfx-code').value='';box.querySelector('.tfx-rem').value='';box.querySelector('.tfx-qty').value=1;fileEl.value='';
          refresh(box);
        }catch(e){toast('Could not add: '+(e.message||e))}
        t.disabled=false;
      }else if(t.classList.contains('tfx-edit')){editRow(box,t.dataset.id)}else if(t.classList.contains('tfx-save')){saveRow(box,t)}else if(t.classList.contains('tfx-cancel')){refresh(box)}else if(t.classList.contains('tfx-del')){
        t.disabled=true;
        var d=await sb.from('project_extra_items').delete().eq('id',t.dataset.id);
        if(d.error){toast('Could not remove: '+d.error.message);t.disabled=false;return}
        if(t.dataset.photo){try{await sb.storage.from(BUCKET).remove([t.dataset.photo])}catch(e){}}
        refresh(box);
      }
    });
    refresh(box);
  }
  function attach(pid){
    if(!pid)return;
    var mb=document.querySelector('#modalRoot .modalbox');if(!mb||mb.querySelector('.tfx'))return;
    var d=document.createElement('div');d.innerHTML=html(pid);var box=d.firstChild;
    mb.insertBefore(box,mb.lastElementChild);wire(box);
  }
  var os=window.openSelection;
  if(typeof os==='function')window.openSelection=function(){var r=os.apply(this,arguments);try{var s=$('projectSelect');attach(s&&s.value)}catch(e){console.warn(e)}return r};
})();

/* ===== Additional items in the delivery list Excel — PREVIEW ===== */
(function(){
  var ROWPX=58*96/72;
  async function pics(ex){
    for(var i=0;i<ex.length;i++){
      var x=ex[i];x.__pic=null;
      try{
        if(!x.__url)continue;
        var res=await fetch(x.__url);if(!res.ok)continue;
        var bmp=await createImageBitmap(await res.blob());
        var sc=Math.min(1,600/Math.max(bmp.width,bmp.height));
        var w=Math.max(1,Math.round(bmp.width*sc)),h=Math.max(1,Math.round(bmp.height*sc));
        var cv=document.createElement('canvas');cv.width=w;cv.height=h;
        var cx=cv.getContext('2d');cx.fillStyle='#fff';cx.fillRect(0,0,w,h);cx.drawImage(bmp,0,0,w,h);
        var b=await new Promise(function(ok){cv.toBlob(ok,'image/jpeg',0.85)});
        if(b)x.__pic={bytes:new Uint8Array(await b.arrayBuffer()),w:w,h:h};
      }catch(e){x.__pic=null}
    }
  }
  async function addPics(z,ex,F){
    var df=z.file('xl/drawings/drawing1.xml'),rf=z.file('xl/drawings/_rels/drawing1.xml.rels'),cf=z.file('[Content_Types].xml');
    if(!df||!rf||!cf)return;
    var dx=await df.async('string'),rx=await rf.async('string'),ct=await cf.async('string'),an='',rl='',any=false;
    ex.forEach(function(x,i){
      if(!x.__pic)return;any=true;
      var p=x.__pic,r=F+1+i,rid='rId'+(300+i),file='xphoto'+(i+1)+'.jpeg';
      z.file('xl/media/'+file,p.bytes);
      rl+="<Relationship Id='"+rid+"' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/image' Target='../media/"+file+"'/>";
      var sc=Math.min(100/p.w,(ROWPX-8)/p.h),w=Math.round(p.w*sc),h=Math.round(p.h*sc),cx=w*9525,cy=h*9525,ox=Math.round((110-w)/2*9525),oy=Math.round((ROWPX-h)/2*9525),id=200+i;
      an+="<xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>"+ox+"</xdr:colOff><xdr:row>"+(r-1)+"</xdr:row><xdr:rowOff>"+oy+"</xdr:rowOff></xdr:from><xdr:ext cx='"+cx+"' cy='"+cy+"'/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id='"+id+"' name='Extra photo "+id+"'/><xdr:cNvPicPr><a:picLocks noChangeAspect='1'/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships' r:embed='"+rid+"'/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x='0' y='0'/><a:ext cx='"+cx+"' cy='"+cy+"'/></a:xfrm><a:prstGeom prst='rect'><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>";
    });
    if(!any)return;
    var e=dx.lastIndexOf('</xdr:wsDr>');if(e<0)return;
    z.file('xl/drawings/drawing1.xml',dx.slice(0,e)+an+dx.slice(e));
    z.file('xl/drawings/_rels/drawing1.xml.rels',rx.replace('</Relationships>',rl+'</Relationships>'));
    if(!/Extension=["']jpeg["']/.test(ct))ct=ct.replace(/(<Types[^>]*>)/,'$1<Default Extension="jpeg" ContentType="image/jpeg"/>');
    z.file('[Content_Types].xml',ct);
  }
  async function patch(bytes,extras){
    var z=await JSZip.loadAsync(bytes);try{await pics(extras)}catch(e){}var f=z.file('xl/worksheets/sheet1.xml');if(!f)return bytes;
    var sh=await f.async('string');
    var idx=sh.indexOf('REQUESTED BY');if(idx<0)return bytes;
    var rs=sh.lastIndexOf('<row ',idx);var R=+(sh.slice(rs).match(/<row r=['"](\d+)/)[1]);var F=R-1;if(F<2)return bytes;
    var k=extras.length+1;
    sh=sh.replace(/<row r=(['"])(\d+)\1/g,function(s,q,n){return +n>=F?'<row r='+q+(+n+k)+q:s})
         .replace(/<c r=(['"])([A-Z]+)(\d+)\1/g,function(s,q,c,n){return +n>=F?'<c r='+q+c+(+n+k)+q:s})
         .replace(/<mergeCell ref=(['"])([A-Z]+)(\d+):([A-Z]+)(\d+)\1/g,function(s,q,a,b,c,d){return '<mergeCell ref='+q+a+(+b>=F?+b+k:b)+':'+c+(+d>=F?+d+k:d)+q});
    function t(ref,s,v){return v===''||v==null?"<c r='"+ref+"' s='"+s+"'/>":"<c r='"+ref+"' s='"+s+"' t='inlineStr'><is><t xml:space='preserve'>"+esc(v)+"</t></is></c>"}
    function n(ref,s,v){return "<c r='"+ref+"' s='"+s+"'><v>"+Number(v)+"</v></c>"}
    var rows="<row r='"+F+"' spans='1:7' ht='18' customHeight='1'>"+t('A'+F,8,'ADDITIONAL ITEMS (NOT IN CATALOGUE)')+['B','C','D','E','F','G'].map(function(c){return "<c r='"+c+F+"' s='9'/>"}).join('')+"</row>";
    extras.forEach(function(x,i){var r=F+1+i;rows+="<row r='"+r+"' spans='1:7' ht='"+(x.__pic?58:24)+"' customHeight='1'>"+n('A'+r,2,i+1)+t('B'+r,2,x.item_code||'')+t('C'+r,3,x.name)+n('D'+r,11,x.qty)+t('E'+r,11,String(x.unit||'').toUpperCase())+t('F'+r,2,'')+t('G'+r,3,x.remark||'')+"</row>"});
    var at=sh.search(new RegExp("<row r=['\"]"+(F+k)+"['\"]"));if(at<0)return bytes;
    sh=sh.slice(0,at)+rows+sh.slice(at);
    sh=sh.replace('</mergeCells>',"<mergeCell ref='A"+F+":G"+F+"'/></mergeCells>").replace(/<mergeCells count=(['"])(\d+)\1/,function(s,q,c){return '<mergeCells count='+q+(+c+1)+q});
    sh=sh.replace(/(<dimension ref=['"][A-Z]+\d+:[A-Z]+)(\d+)/,function(s,a,b){return a+(+b+k)});
    z.file('xl/worksheets/sheet1.xml',sh);try{await addPics(z,extras,F)}catch(e){console.warn('Extra photos not added to Excel',e)}
    var wf=z.file('xl/workbook.xml');if(wf){var wb=await wf.async('string');wb=wb.replace(/(Print_Area[^>]*>[^<]*\$G\$)(\d+)/,function(s,a,b){return a+(+b+k)});z.file('xl/workbook.xml',wb)}
    return await z.generateAsync({type:'uint8array',compression:'DEFLATE'});
  }
  function ensure(){
    var cur=window.buildDeliveryOrderBlob;
    if(typeof cur!=='function'||cur.__tfx)return;
    var w=async function(pid){
      var out=await cur.apply(this,arguments);
      try{var ex=await window.tfLoadExtraItems(pid);try{await window.tfExtraPhotoUrls(ex)}catch(e){}if(ex.length&&typeof JSZip!=='undefined')return await patch(out,ex)}catch(e){console.warn('Additional items not added to Excel',e)}
      return out;
    };
    w.__tfx=true;window.buildDeliveryOrderBlob=w;
  }
  ensure();var n=0,iv=setInterval(function(){ensure();if(++n>40)clearInterval(iv)},500);
})();

/* ===== Fix: opening a project to edit must not trigger the "unfinished work" guard — PREVIEW ===== */
(function(){
  function ensure(){
    var cur=window.loadProject;
    if(typeof cur!=='function'||cur.__tfEdit||typeof window.__tfSetAllowNav!=='function')return;
    var w=async function(){
      if(window.__tfActiveWork&&window.__tfActiveWork())return cur.apply(this,arguments);
      window.__tfSetAllowNav(true);
      try{return await cur.apply(this,arguments)}
      finally{setTimeout(function(){window.__tfSetAllowNav(false)},1200)}
    };
    w.__tfEdit=true;window.loadProject=w;
  }
  ensure();var n=0,iv=setInterval(function(){ensure();if(++n>40)clearInterval(iv)},500);
})();

/* ===== Projects list: item counts + Details button — PREVIEW ===== */
(function(){
  function furn(id){var pcs=0,n=0;try{bookings.filter(function(b){return b.project_id===id&&b.status!=='cancelled'}).forEach(function(b){bl(b.id).forEach(function(l){pcs+=Number(l.quantity)||0;n++})})}catch(e){}return {pcs:pcs,n:n}}
  async function extraCounts(){var r=await sb.from('project_extra_items').select('project_id');var c={};(r.data||[]).forEach(function(x){c[x.project_id]=(c[x.project_id]||0)+1});return c}
  async function enhance(){
    var host=document.getElementById('projectsTable');if(!host)return;
    var tbl=host.querySelector('table');if(!tbl||tbl.dataset.tfxi)return;tbl.dataset.tfxi='1';
    var ths=tbl.querySelectorAll('thead th');if(!ths.length)return;
    var lastTh=ths[ths.length-1],th=document.createElement('th');th.textContent='Items';lastTh.parentNode.insertBefore(th,lastTh);
    var cells=[];
    tbl.querySelectorAll('tbody tr').forEach(function(tr){
      var btn=tr.querySelector('button[onclick*="loadProject"]');if(!btn)return;
      var m=(btn.getAttribute('onclick')||'').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);if(!m)return;var id=m[0];
      var tds=tr.querySelectorAll('td'),lastTd=tds[tds.length-1];
      var td=document.createElement('td');td.className='tfx-items';td.textContent='…';lastTd.parentNode.insertBefore(td,lastTd);
      cells.push({id:id,td:td});
      var row=lastTd.querySelector('.row')||lastTd;
      var d=document.createElement('button');d.type='button';d.textContent='Details';d.onclick=function(){window.tfProjectDetails(id)};
      row.insertBefore(d,row.firstChild);
    });
    var c={};try{c=await extraCounts()}catch(e){}
    cells.forEach(function(x){var f=furn(x.id);x.td.style.whiteSpace='nowrap';x.td.innerHTML='<div><b>'+f.pcs+'</b> furniture</div><div style="margin-top:3px"><b>'+(c[x.id]||0)+'</b> additional</div>';x.td.title=f.n+' furniture items, '+(c[x.id]||0)+' additional items'});
  }
  function pics(l){
    var id=l.furniture_id||l.item_id,a=[];
    try{a=(window.tfPhotoLists&&window.tfPhotoLists[id])||[];if(!a.length&&photos[id])a=[{url:photos[id]}]}catch(e){}
    if(!a.length)return '<span class="muted">—</span>';
    return '<div style="display:flex;flex-wrap:wrap;gap:4px;max-width:200px">'+a.map(function(p){return '<img src="'+esc(p.url)+'" style="width:44px;height:44px;object-fit:cover;border-radius:6px;cursor:pointer" onclick="tfOpenExtraPhoto(this.src)">'}).join('')+'</div>';
  }
  window.tfProjectDetails=async function(id){
    var p=projects.find(function(x){return x.id===id});if(!p)return;
    var rows=[];bookings.filter(function(b){return b.project_id===id&&b.status!=='cancelled'}).forEach(function(b){bl(b.id).forEach(function(l){rows.push(l)})});
    var ex=[];try{ex=await window.tfLoadExtraItems(id);await window.tfExtraPhotoUrls(ex)}catch(e){}
    var f=furn(id);
    var body='<p class="muted">'+esc(p.client_name||'')+' · '+esc(p.start_date||'')+' → '+esc(p.end_date||'')+'</p>'+
      '<h3 style="margin:10px 0 6px">Furniture ('+f.pcs+' pieces, '+f.n+' items)</h3>'+
      (rows.length?'<table style="width:100%;min-width:0"><thead><tr><th>Photos</th><th>Item</th><th>Qty</th></tr></thead><tbody>'+rows.map(function(l){return '<tr><td>'+pics(l)+'</td><td><b>'+esc(l.item_code)+'</b> '+esc(l.description||'')+'</td><td>'+esc(l.quantity)+'</td></tr>'}).join('')+'</tbody></table>':'<span class="muted">No furniture booked.</span>')+
      '<h3 style="margin:14px 0 6px">Additional items ('+ex.length+')</h3>'+
      (ex.length?'<table style="width:100%;min-width:0"><thead><tr><th>Code</th><th>Item</th><th>Qty</th><th>Unit</th><th>Remark</th></tr></thead><tbody>'+ex.map(function(r){return '<tr><td>'+esc(r.item_code||'—')+'</td><td>'+(r.__url?'<img src="'+r.__url+'" style="width:44px;height:44px;object-fit:cover;border-radius:6px;vertical-align:middle;margin-right:8px">':'')+esc(r.name)+'</td><td>'+esc(r.qty)+'</td><td>'+esc(r.unit||'')+'</td><td>'+esc(r.remark||'')+'</td></tr>'}).join('')+'</tbody></table>':'<span class="muted">No additional items.</span>');
    modal('Project details · '+esc(p.project_name),'<div style="max-height:60vh;overflow:auto">'+body+'</div>','<button onclick="closeModal()">Close</button><button class="primary" onclick="exportProjectOrder(\''+id+'\')">Export Form</button>');
  };
  var t=null;new MutationObserver(function(){if(t)return;t=setTimeout(function(){t=null;enhance()},50)}).observe(document.documentElement,{childList:true,subtree:true});
})();

/* ===== Photos in the item Edit window wait for "Save Changes" — PREVIEW ===== */
(function(){
  var P={id:null,adds:[],replace:null};
  var origAdd=window.tfAddFurniturePhotos,origReplace=window.tfReplaceMainFurniturePhoto;
  function reset(){P.adds.forEach(function(x){try{URL.revokeObjectURL(x.url)}catch(e){}});if(P.replace){try{URL.revokeObjectURL(P.replace.url)}catch(e){}}P={id:null,adds:[],replace:null};render()}
  function canManage(){return role==='owner'||role==='manager'}
  function render(){
    var form=document.getElementById('editFurnitureInfoForm');
    var host=document.getElementById('tfPendingPhotos');
    if(!form){if(host)host.remove();return}
    var box=document.querySelector('#modalRoot .modalbox');if(!box)return;
    if(!host){
      host=document.createElement('div');host.id='tfPendingPhotos';
      var g=box.querySelector('.tf-photo-gallery');
      if(g)g.insertAdjacentElement('afterend',host);else form.insertAdjacentElement('beforebegin',host);
    }
    var items=[];
    if(P.replace)items.push({kind:'r',i:0,url:P.replace.url,label:'New main photo'});
    P.adds.forEach(function(x,i){items.push({kind:'a',i:i,url:x.url,label:'New photo'})});
    if(!items.length){host.innerHTML='';return}
    host.innerHTML='<div style="border:1px dashed #F15A24;border-radius:8px;padding:8px;margin:8px 0"><b>Photos waiting to be saved</b><div class="muted small">Press Save Changes to add them, or Cancel to discard.</div><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">'+
      items.map(function(x){return '<div style="text-align:center"><img src="'+x.url+'" style="width:84px;height:84px;object-fit:cover;border-radius:6px;display:block"><div class="muted small">'+x.label+'</div><button type="button" onclick="tfRemovePending(\''+x.kind+'\','+x.i+')">Remove</button></div>'}).join('')+'</div></div>';
  }
  window.tfRemovePending=function(kind,i){
    if(kind==='r'&&P.replace){try{URL.revokeObjectURL(P.replace.url)}catch(e){}P.replace=null}
    else if(kind==='a'&&P.adds[i]){try{URL.revokeObjectURL(P.adds[i].url)}catch(e){}P.adds.splice(i,1)}
    render();
  };
  function stage(id,input,single){
    if(!canManage()){toast('Only the Owner can manage furniture photos.');return}
    var files=Array.from((input&&input.files)||[]);if(!files.length)return;
    try{input.value=''}catch(e){}
    if(files.some(function(f){return !f.type||f.type.indexOf('image/')!==0})){toast('Please select image files only.');return}
    if(P.id!==id){reset();P.id=id}
    if(single){if(P.replace){try{URL.revokeObjectURL(P.replace.url)}catch(e){}}P.replace={file:files[0],url:URL.createObjectURL(files[0])}}
    else files.forEach(function(f){P.adds.push({file:f,url:URL.createObjectURL(f)})});
    render();
  }
  if(typeof origAdd==='function')window.tfAddFurniturePhotos=function(id,input){stage(id,input,false)};
  if(typeof origReplace==='function')window.tfReplaceMainFurniturePhoto=function(id,input){stage(id,input,true)};
  var baseEdit=window.editFurnitureInfo;
  if(typeof baseEdit==='function')window.editFurnitureInfo=function(id){if(P.id)reset();return baseEdit.apply(this,arguments)};
  var baseMore=window.moreInfo;
  if(typeof baseMore==='function')window.moreInfo=function(id){if(P.id===id&&document.getElementById('editFurnitureInfoForm'))reset();return baseMore.apply(this,arguments)};
  var baseSave=window.saveFurnitureInfo;
  if(typeof baseSave==='function')window.saveFurnitureInfo=async function(id){
    var pend=(P.id===id&&(P.adds.length||P.replace))?{adds:P.adds.slice(),replace:P.replace}:null;
    var r=await baseSave.apply(this,arguments);
    if(pend&&!document.getElementById('editFurnitureInfoForm')){
      P={id:null,adds:[],replace:null};
      try{
        if(pend.replace&&typeof origReplace==='function')await origReplace(id,{files:[pend.replace.file],value:''});
        if(pend.adds.length&&typeof origAdd==='function')await origAdd(id,{files:pend.adds.map(function(x){return x.file}),value:''});
      }finally{
        pend.adds.forEach(function(x){try{URL.revokeObjectURL(x.url)}catch(e){}});
        if(pend.replace){try{URL.revokeObjectURL(pend.replace.url)}catch(e){}}
      }
    }
    return r;
  };
})();

/* ===== Messages (toasts) in light yellow with dark amber text — PREVIEW ===== */
(function(){
  if(document.getElementById('tfToastStyle'))return;
  var st=document.createElement('style');st.id='tfToastStyle';
  st.textContent='#toastRoot .toast,.toast{background:#FFF3B0 !important;color:#5C4400 !important;border:1px solid #E8C93A !important;border-radius:10px !important;box-shadow:0 6px 18px rgba(92,68,0,.25) !important;font-weight:600 !important}';
  (document.head||document.documentElement).appendChild(st);
})();

/* ===== Fix: Resume Project must be allowed to open the catalogue ===== */
(function(){
  document.addEventListener('click',function(ev){
    var t=ev.target&&ev.target.closest?ev.target.closest('#tfResumeDraftBtn'):null;
    if(!t||typeof window.__tfSetAllowNav!=='function')return;
    window.__tfSetAllowNav(true);
    setTimeout(function(){window.__tfSetAllowNav(false)},2500);
  },true);
})();

/* ===== Install as an app (home screen / desktop icon) ===== */
(function(){
  try{
    var h=document.head||document.documentElement;
    if(!document.querySelector('link[rel="manifest"]')){var l=document.createElement('link');l.rel='manifest';l.href='/manifest.webmanifest';h.appendChild(l)}
    function meta(n,c){if(document.querySelector('meta[name="'+n+'"]'))return;var m=document.createElement('meta');m.name=n;m.content=c;h.appendChild(m)}
    meta('mobile-web-app-capable','yes');meta('apple-mobile-web-app-capable','yes');meta('apple-mobile-web-app-title','buildup');meta('apple-mobile-web-app-status-bar-style','black-translucent');
  }catch(e){console.warn('Install tags skipped',e)}
})();


/* ===== Users screen (owner only): add users, change role, disable, reset password — PREVIEW ===== */
(function(){
  var ROLES=[['manager','Manager'],['project_manager','Project manager'],['viewer','Viewer']];
  var LABEL={owner:'Owner',manager:'Manager',project_manager:'Project manager',viewer:'Viewer'};
  function css(){
    if(document.getElementById('tfUsersStyle'))return;
    var s=document.createElement('style');s.id='tfUsersStyle';
    s.textContent='#app:has(#dashboardView.hidden) #tfUsersBtn{display:none!important}.tfu table{width:100%;min-width:0}.tfu td,.tfu th{padding:6px 8px;vertical-align:middle}.tfu-add{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:8px;margin-top:8px}.tfu input,.tfu select{width:100%;box-sizing:border-box}.tfu .tfu-act{white-space:nowrap}';
    document.head.appendChild(s);
  }
  async function call(body){
    var r=await sb.functions.invoke('manage-users',{body:body});
    if(r.error){
      var m=r.error.message||'Request failed';
      try{var j=await r.error.context.json();if(j&&j.error)m=j.error}catch(e){}
      throw new Error(m);
    }
    if(r.data&&r.data.error)throw new Error(r.data.error);
    return r.data;
  }
  function roleSel(id,val){return '<select class="tfu-role" data-id="'+esc(id)+'">'+ROLES.map(function(r){return '<option value="'+r[0]+'"'+(r[0]===val?' selected':'')+'>'+r[1]+'</option>'}).join('')+'</select>'}
  function fmt(d){if(!d)return 'never';try{return new Date(d).toLocaleString()}catch(e){return ''}}
  function gen(){var c='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',a=new Uint32Array(6),o='';crypto.getRandomValues(a);for(var i=0;i<6;i++)o+=c[a[i]%c.length];return o}
  async function load(box){
    var list=box.querySelector('.tfu-list');
    try{
      var d=await call({action:'list'});
      var me=null;try{me=user&&user.id}catch(e){}
      var us=(d.users||[]).sort(function(a,b){return String(a.full_name||a.email).localeCompare(String(b.full_name||b.email))});
      list.className='tfu-list';
      list.innerHTML='<div style="overflow:auto"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead><tbody>'+us.map(function(u){
        var fixed=(u.role==='owner'||u.id===me);
        return '<tr data-id="'+esc(u.id)+'"><td>'+esc(u.full_name||'—')+'</td><td>'+esc(u.email||'')+'</td><td>'+(fixed?esc(LABEL[u.role]||u.role||'—'):roleSel(u.id,u.role))+'</td><td>'+esc(fmt(u.last_sign_in_at))+'</td><td>'+(u.disabled?'<b style="color:#e8a0a0">Disabled</b>':'Active')+'</td><td class="tfu-act">'+(fixed?'':'<button type="button" class="tfu-dis" data-id="'+esc(u.id)+'" data-dis="'+(u.disabled?'0':'1')+'">'+(u.disabled?'Enable':'Disable')+'</button> <button type="button" class="tfu-reset" data-id="'+esc(u.id)+'">Reset password</button> <button type="button" class="tfu-del" data-id="'+esc(u.id)+'">Delete</button>')+'</td></tr>';
      }).join('')+'</tbody></table></div>';
    }catch(e){list.textContent='Could not load users: '+(e.message||e)}
  }
  function wire(box){
    box.addEventListener('change',async function(ev){
      var t=ev.target;if(!t.classList.contains('tfu-role'))return;
      t.disabled=true;
      try{await call({action:'set_role',user_id:t.dataset.id,role:t.value});toast('Role updated')}
      catch(e){toast('Could not change role: '+(e.message||e));load(box)}
      t.disabled=false;
    });
    box.addEventListener('click',async function(ev){
      var t=ev.target;
      if(t.classList.contains('tfu-gen')){box.querySelector('.tfu-pw').value=gen();return}
      if(t.classList.contains('tfu-create')){
        var n=box.querySelector('.tfu-name').value.trim(),em=box.querySelector('.tfu-email').value.trim(),pw=box.querySelector('.tfu-pw').value,ro=box.querySelector('.tfu-newrole').value;
        if(!n){toast('Enter the full name');return}
        if(!em){toast('Enter the email');return}
        if(pw.length<6){toast('Password must be at least 6 characters');return}
        t.disabled=true;
        try{
          await call({action:'create',full_name:n,email:em,password:pw,role:ro});
          toast('User added. Give them their email and the temporary password.');
          box.querySelector('.tfu-name').value='';box.querySelector('.tfu-email').value='';box.querySelector('.tfu-pw').value='';
          load(box);
        }catch(e){toast('Could not add user: '+(e.message||e))}
        t.disabled=false;return;
      }
      if(t.classList.contains('tfu-dis')){
        var dis=t.dataset.dis==='1';
        if(dis&&!confirm('Disable this user? They will not be able to sign in until you enable them again.'))return;
        t.disabled=true;
        try{await call({action:'set_disabled',user_id:t.dataset.id,disabled:dis});toast(dis?'User disabled':'User enabled')}
        catch(e){toast('Could not update: '+(e.message||e))}
        load(box);return;
      }
      if(t.classList.contains('tfu-reset')){
        var cell=t.closest('td');
        cell.innerHTML='<input class="tfu-newpw" type="text" autocomplete="off" placeholder="New password (6+ characters)" style="min-width:150px"> <button type="button" class="tfu-resetsave primary" data-id="'+esc(t.dataset.id)+'">Save</button> <button type="button" class="tfu-cancel">Cancel</button>';
        return;
      }
      if(t.classList.contains('tfu-del')){
        var em2=t.closest('tr').children[1].textContent;
        if(!confirm('Delete '+em2+' permanently? This cannot be undone.'))return;
        t.disabled=true;
        try{await call({action:'delete',user_id:t.dataset.id});toast('User deleted')}
        catch(e){toast(e.message||String(e))}
        load(box);return;
      }
      if(t.classList.contains('tfu-cancel')){load(box);return}
      if(t.classList.contains('tfu-resetsave')){
        var pw2=t.closest('td').querySelector('.tfu-newpw').value;
        if(pw2.length<6){toast('Password must be at least 6 characters');return}
        t.disabled=true;
        try{await call({action:'reset_password',user_id:t.dataset.id,password:pw2});toast('Password changed. Give it to the user.')}
        catch(e){toast('Could not change password: '+(e.message||e))}
        load(box);return;
      }
    });
  }
  function openUsers(){
    modal('Users','<div class="tfu"><div class="tfu-list muted">Loading…</div><h3 style="margin:16px 0 4px">Add a user</h3><div class="tfu-add"><input class="tfu-name" placeholder="Full name" autocomplete="off"><input class="tfu-email" type="email" placeholder="Email" autocomplete="off"><input class="tfu-pw" type="text" placeholder="Temporary password (6+ characters)" autocomplete="off"><select class="tfu-newrole">'+ROLES.map(function(r){return '<option value="'+r[0]+'"'+(r[0]==='project_manager'?' selected':'')+'>'+r[1]+'</option>'}).join('')+'</select></div><div style="margin-top:8px"><button type="button" class="tfu-gen">Generate password</button> <button type="button" class="primary tfu-create">Add user</button></div></div>','<button onclick="closeModal()">Close</button>');
    var box=document.querySelector('#modalRoot .tfu');if(!box)return;wire(box);load(box);
  }
  function ensureBtn(){
    var isOwner=false;try{isOwner=(role==='owner')}catch(e){}
    var ex=document.getElementById('tfUsersBtn');
    if(!isOwner){if(ex)ex.remove();return}
    var so=document.getElementById('signOut');if(!so||ex)return;
    css();var b=document.createElement('button');b.id='tfUsersBtn';b.type='button';b.textContent='Users';b.onclick=openUsers;so.parentNode.insertBefore(b,so);
  }
  setInterval(ensureBtn,1500);ensureBtn();
})();
