/* ===== After dismantling: Active / Finished / Completed projects, Completed button, Check return =====
   Items become available after the dismantling date exactly as before (nothing here changes availability).
   Stored inside projects.project_details.closeout, so no database change is needed:
   { status: 'completed' | 'open', method: 'direct' | 'check', completed_at, completed_by, completed_by_name,
     returns: [{ fid, code, name, extra, out, damaged, missing, note,
                 approved_damaged: { at, by, name }, approved_missing: { at, by, name } }] }        */
(function () {
  if (window.__tfCloseout) return; window.__tfCloseout = true;
  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function boss() { try { return role === 'owner' || role === 'manager'; } catch (e) { return false; } }
  function proj(id) { try { return arr(projects).find(function (p) { return p.id === id; }) || null; } catch (e) { return null; } }
  function D(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function fmt(d) { return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function canEdit(p) { try { if (p && window.tfProjectAccess) { var a = window.tfProjectAccess(p.id); return a === 'manage' || a === 'edit'; } return boss() || (p && user && p.created_by === user.id); } catch (e) { return false; } }
  function me() { try { var m = user.user_metadata || {}; return m.full_name || m.name || m.display_name || user.email || ''; } catch (e) { return ''; } }

  function closeout(p) { var d = p && p.project_details; return d && typeof d === 'object' && d.closeout && typeof d.closeout === 'object' ? d.closeout : null; }
  function endDate(p) { return D(p.required_until || p.end_date); }
  function stage(p) {
    var c = closeout(p); if (c && c.status === 'completed') return 'completed';
    var e = endDate(p); return e && e < today() ? 'finished' : 'active';
  }
  window.tfProjectStage = function (id) { var p = proj(id); return p ? stage(p) : 'active'; };
  window.tfCloseout = function (p) { return closeout(p); };

  async function saveCloseout(id, fn) {
    var q = await sb.from('projects').select('project_details').eq('id', id).single(); if (q.error) throw q.error;
    var d = Object.assign({}, (q.data && q.data.project_details) || {});
    d.closeout = fn(Object.assign({}, d.closeout || {}));
    var r = await sb.from('projects').update({ project_details: d }).eq('id', id).select('*').single(); if (r.error) throw r.error;
    projects = projects.map(function (x) { return x.id === id ? r.data : x; });
    return r.data;
  }
  window.tfSaveCloseout = saveCloseout;
  function refresh() { try { renderProjects(); } catch (e) {} try { renderDashboard(); } catch (e) {} }

  // ---------- 1. Completed (one click) ----------
  window.tfCompleteProject = function (id) {
    var p = proj(id); if (!p || !canEdit(p)) return;
    modal('Complete project', '<p>Mark <b>' + E(p.project_name) + '</b> as completed?</p><p class="muted small">Use this when everything came back fine. The project moves to <b>Completed</b> and becomes view only. If something came back damaged or missing, use <b>Check return</b> instead.</p>',
      '<button type="button" onclick="closeModal()">Cancel</button><button type="button" class="primary" id="tfcDoneBtn">✅ Completed</button>');
    var b = document.getElementById('tfcDoneBtn');
    b.onclick = async function () {
      b.disabled = true; b.textContent = 'Saving…';
      try {
        await saveCloseout(id, function (c) { c.status = 'completed'; c.method = c.returns && c.returns.length ? (c.method || 'check') : 'direct'; c.completed_at = new Date().toISOString(); c.completed_by = user && user.id; c.completed_by_name = me(); return c; });
        closeModal(); say('Project completed'); refresh();
      } catch (e) { b.disabled = false; b.textContent = '✅ Completed'; say('Could not complete the project: ' + (e.message || e)); }
    };
  };

  // ---------- 2. Check return (damaged / missing) ----------
  async function projectLines(id) {
    var m = new Map();
    arr(bookings).filter(function (b) { return b.project_id === id && b.status !== 'cancelled'; }).forEach(function (b) {
      arr(bl(b.id)).forEach(function (l) {
        var it = arr(items).find(function (i) { return i.id === l.furniture_id; }) || {};
        var x = m.get(l.furniture_id) || { fid: l.furniture_id, code: l.item_code || it.item_code || '', name: l.description || it.description || it.name || '', out: 0, photo: (photos || {})[l.furniture_id] || '' };
        x.out += Number(l.quantity) || 0; m.set(l.furniture_id, x);
      });
    });
    var list = Array.from(m.values()).sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
    try {
      var ex = await window.tfLoadExtraItems(id); try { await window.tfExtraPhotoUrls(ex); } catch (e) {}
      arr(ex).forEach(function (r) { list.push({ fid: 'x:' + r.id, code: r.item_code || '', name: r.name || '', out: Number(r.qty) || 0, photo: r.__url || '', extra: true }); });
    } catch (e) { console.warn('General items not loaded', e); }
    return list;
  }
  function img(u) { return u ? '<img src="' + E(u) + '" loading="lazy" style="width:48px;height:48px;object-fit:contain;background:#0c0e0f;border-radius:6px">' : '<span class="muted small">—</span>'; }

  window.tfCheckReturn = async function (id) {
    var p = proj(id); if (!p || !canEdit(p)) return;
    modal('Check return · ' + E(p.project_name), '<div class="empty">Loading…</div>', '<button type="button" onclick="closeModal()">Cancel</button>');
    var list = await projectLines(id), old = {};
    arr((closeout(p) || {}).returns).forEach(function (r) { old[r.fid] = r; });
    if (!list.length) { modal('Check return · ' + E(p.project_name), '<div class="empty">This project has no items.</div>', '<button type="button" onclick="closeModal()">Close</button>'); return; }
    var rows = list.map(function (x, i) {
      var o = old[x.fid] || {};
      return '<tr data-i="' + i + '"><td>' + img(x.photo) + '</td><td><b>' + E(x.code) + '</b>' + (x.extra ? ' <span class="muted small">General</span>' : '') + '<div class="small">' + E(x.name) + '</div></td>' +
        '<td style="text-align:center"><b>' + x.out + '</b></td>' +
        '<td><input class="tfc-d" type="number" min="0" max="' + x.out + '" value="' + (o.damaged || '') + '" placeholder="0" style="width:70px"></td>' +
        '<td><input class="tfc-m" type="number" min="0" max="' + x.out + '" value="' + (o.missing || '') + '" placeholder="0" style="width:70px"></td>' +
        '<td><input class="tfc-n" type="text" value="' + E(o.note || '') + '" placeholder="Note (optional)" style="width:100%;min-width:140px"></td></tr>';
    }).join('');
    modal('Check return · ' + E(p.project_name),
      '<p class="muted small" style="margin:0 0 8px">Enter <b>only the problems</b>. Anything left empty is counted as returned in good condition. Stock does not change: the problems go to <b>Reports → Damaged &amp; missing items</b> for approval.</p>' +
      '<div style="max-height:60vh;overflow:auto"><table style="width:100%;min-width:0"><thead><tr><th>Photo</th><th>Item</th><th style="text-align:center">Went out</th><th>Damaged</th><th>Missing</th><th>Note</th></tr></thead><tbody>' + rows + '</tbody></table></div>',
      '<button type="button" onclick="closeModal()">Cancel</button><button type="button" class="primary" id="tfcSaveCheck">Save &amp; complete</button>');
    var box = document.getElementById('modalRoot');
    box.querySelectorAll('tbody tr[data-i]').forEach(function (tr) {
      var x = list[+tr.dataset.i], d = tr.querySelector('.tfc-d'), m = tr.querySelector('.tfc-m');
      function clamp(inp, other) {
        var v = Math.max(0, Math.floor(Number(inp.value) || 0)), o = Math.max(0, Math.floor(Number(other.value) || 0));
        if (v + o > x.out) { v = Math.max(0, x.out - o); say('Only ' + x.out + ' went out for ' + (x.code || 'this item') + '.'); }
        if (inp.value !== '' || v) inp.value = v || '';
      }
      d.oninput = function () { clamp(d, m); }; m.oninput = function () { clamp(m, d); };
    });
    var btn = document.getElementById('tfcSaveCheck');
    btn.onclick = async function () {
      var returns = [];
      box.querySelectorAll('tbody tr[data-i]').forEach(function (tr) {
        var x = list[+tr.dataset.i], dm = Math.floor(Number(tr.querySelector('.tfc-d').value) || 0), ms = Math.floor(Number(tr.querySelector('.tfc-m').value) || 0), note = tr.querySelector('.tfc-n').value.trim();
        if (!dm && !ms && !note) return;
        var o = old[x.fid] || {}, r = { fid: x.fid, code: x.code, name: x.name, extra: !!x.extra, out: x.out, damaged: dm, missing: ms, note: note, recorded_at: new Date().toISOString(), recorded_by: me() };
        if (o.approved_damaged && o.damaged === dm) r.approved_damaged = o.approved_damaged;
        if (o.approved_missing && o.missing === ms) r.approved_missing = o.approved_missing;
        returns.push(r);
      });
      btn.disabled = true; btn.textContent = 'Saving…';
      try {
        await saveCloseout(id, function (c) { c.status = 'completed'; c.method = 'check'; c.returns = returns; c.completed_at = new Date().toISOString(); c.completed_by = user && user.id; c.completed_by_name = me(); return c; });
        closeModal(); refresh();
        var n = returns.filter(function (r) { return r.damaged || r.missing; }).length;
        say(n ? 'Project completed · ' + n + ' item(s) recorded as damaged or missing' : 'Project completed · everything returned fine');
      } catch (e) { btn.disabled = false; btn.textContent = 'Save & complete'; say('Could not save: ' + (e.message || e)); }
    };
  };

  // ---------- view the return result of a completed project ----------
  window.tfViewReturn = function (id) {
    var p = proj(id), c = p && closeout(p); if (!c) return;
    var probs = arr(c.returns).filter(function (r) { return r.damaged || r.missing || r.note; });
    var head = '<p>Completed by <b>' + E(c.completed_by_name || '—') + '</b> on ' + E(fmt(c.completed_at ? new Date(c.completed_at) : null)) + '.</p>';
    var body = probs.length ? '<table style="width:100%;min-width:0"><thead><tr><th>Item</th><th style="text-align:center">Went out</th><th style="text-align:center">Damaged</th><th style="text-align:center">Missing</th><th>Note</th></tr></thead><tbody>' +
      probs.map(function (r) { return '<tr><td><b>' + E(r.code) + '</b><div class="small">' + E(r.name) + '</div></td><td style="text-align:center">' + (r.out || '') + '</td><td style="text-align:center">' + (r.damaged || '—') + '</td><td style="text-align:center">' + (r.missing || '—') + '</td><td>' + E(r.note || '') + '</td></tr>'; }).join('') + '</tbody></table>'
      : '<p class="muted">Everything came back fine.</p>';
    var foot = '<button type="button" onclick="closeModal()">Close</button>' + (boss() ? '<button type="button" id="tfcReopen">↺ Reopen project</button>' : '');
    modal('Return · ' + E(p.project_name), head + body, foot);
    var ro = document.getElementById('tfcReopen');
    if (ro) ro.onclick = async function () {
      ro.disabled = true;
      try { await saveCloseout(id, function (x) { x.status = 'open'; x.reopened_at = new Date().toISOString(); x.reopened_by_name = me(); return x; }); closeModal(); say('Project reopened'); refresh(); }
      catch (e) { ro.disabled = false; say('Could not reopen: ' + (e.message || e)); }
    };
  };

  // ---------- Projects page: tabs Active / Finished / Completed + search ----------
  var S = { tab: 'active', q: '' }; // tab 'active' = Projects page; 'finished' / 'completed' = Finished projects page
  var keep = false;
  window.tfProjectsTab = function (t) { S.tab = t; S.q = ''; keep = true; try { navProjects(); } catch (e) { try { renderProjects(); } catch (x) {} } finally { keep = false; } try { if (t !== 'active') setActiveNav(''); } catch (e) {} window.scrollTo(0, 0); };
  // the Projects menu always opens on Active
  function wrapNav() {
    if (typeof navProjects !== 'function' || navProjects.__tfc) return;
    var base = navProjects, w = function () { if (!keep) { S.tab = 'active'; S.q = ''; } return base.apply(this, arguments); };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfc = true; navProjects = w; window.navProjects = w;
  }
  var TABS = [['finished', '🏁 Finished'], ['completed', '✅ Completed']];
  function match(p) {
    if (!S.q) return true;
    var q = S.q.toLowerCase();
    return [p.project_name, p.client_name, p.project_code, p.delivery_reference, p.latest_delivery_list_reference].some(function (v) { return String(v || '').toLowerCase().indexOf(q) >= 0; });
  }
  function bar() {
    var view = document.getElementById('projectsView'), table = document.getElementById('projectsTable'); if (!view || !table) return;
    var b = document.getElementById('tfcBar');
    if (!b) {
      b = document.createElement('div'); b.id = 'tfcBar'; b.className = 'row';
      b.style.cssText = 'gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px';
      table.parentNode.insertBefore(b, table);
    }
    var all = arr(projects), n = { active: 0, finished: 0, completed: 0 }, closed = S.tab !== 'active';
    all.forEach(function (p) { n[stage(p)]++; });
    var h1 = view.querySelector('h1'); if (h1) h1.textContent = closed ? 'Finished projects' : 'Projects';
    var focused = document.activeElement && document.activeElement.id === 'tfcSearch', pos = focused ? document.activeElement.selectionStart : 0;
    b.innerHTML = (closed ? '' : '<span class="muted small">Active projects. Finished and completed projects are under <b>🏁 Finished projects</b> on the Dashboard.</span>') + (!closed ? '' : TABS.map(function (t) {
      var on = S.tab === t[0];
      return '<button type="button" class="tfc-tab' + (on ? ' primary' : '') + '" data-t="' + t[0] + '" style="' + (on ? 'background:#F15A24;border-color:#F15A24;color:#fff' : '') + '">' + t[1] + ' <span style="opacity:.75">(' + n[t[0]] + ')</span></button>';
    }).join('')) + '<div class="grow"></div><input id="tfcSearch" type="search" placeholder="Search name, client or reference…" value="' + E(S.q) + '" style="min-width:240px">';
    b.querySelectorAll('.tfc-tab').forEach(function (x) { x.onclick = function () { window.tfProjectsTab(x.dataset.t); }; });
    var s = b.querySelector('#tfcSearch');
    s.oninput = function () { S.q = s.value.trim(); renderProjects(); };
    if (focused) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (e) {} }
  }
  function decorate() {
    var host = document.getElementById('projectsTable'); if (!host) return;
    host.querySelectorAll('tbody tr').forEach(function (tr) {
      var btn = tr.querySelector('button[onclick*="loadProject"]'); if (!btn) return;
      var m = (btn.getAttribute('onclick') || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); if (!m) return;
      var id = m[0], p = proj(id); if (!p) return;
      var st = stage(p), actions = btn.parentNode, name = tr.cells && tr.cells[0];
      tr.classList.toggle('tfc-done', st === 'completed');
      if (name && !name.querySelector('.tfc-tag') && st !== 'active') {
        var tag = document.createElement('div'); tag.className = 'tfc-tag small'; tag.style.cssText = 'margin-top:4px;font-weight:600;color:' + (st === 'completed' ? '#4caf50' : '#F15A24');
        var c = closeout(p);
        tag.textContent = st === 'completed' ? '✅ Completed' + (c && c.completed_by_name ? ' by ' + c.completed_by_name : '') + (c && c.completed_at ? ' · ' + fmt(new Date(c.completed_at)) : '')
          : '🏁 Finished · dismantled ' + fmt(endDate(p)) + ' · waiting to be completed';
        name.appendChild(tag);
      }
      if (actions.querySelector('.tfc-act')) return;
      if (st === 'finished' && canEdit(p)) {
        var a = document.createElement('button'); a.type = 'button'; a.className = 'tfc-act primary'; a.textContent = '✅ Completed'; a.onclick = function () { window.tfCompleteProject(id); };
        var k = document.createElement('button'); k.type = 'button'; k.className = 'tfc-act'; k.textContent = '🔍 Check return'; k.onclick = function () { window.tfCheckReturn(id); };
        actions.insertBefore(k, actions.firstChild); actions.insertBefore(a, actions.firstChild);
      } else if (st === 'completed') {
        var c2 = closeout(p), probs = arr(c2 && c2.returns).filter(function (r) { return r.damaged || r.missing; }).length;
        var v = document.createElement('button'); v.type = 'button'; v.className = 'tfc-act'; v.textContent = probs ? '⚠️ Return (' + probs + ' issue' + (probs > 1 ? 's' : '') + ')' : 'Return';
        v.onclick = function () { window.tfViewReturn(id); }; actions.insertBefore(v, actions.firstChild);
      }
    });
  }
  function wrapRender() {
    if (typeof renderProjects !== 'function' || renderProjects.__tfc) return;
    var base = renderProjects;
    var w = function () {
      var all = projects, out, oldDone = window.tfProjectDone, oldView = window.tfProjView;
      try {
        projects = arr(all).filter(function (p) { return stage(p) === S.tab && match(p); });
        // the old "Active / Done projects" selector is replaced by Projects / Finished projects: show every row we pass
        if (typeof oldDone === 'function') { window.tfProjectDone = function () { return false; }; window.tfProjView = 'active'; }
        out = base.apply(this, arguments);
      } finally { projects = all; if (typeof oldDone === 'function') { window.tfProjectDone = oldDone; window.tfProjView = oldView; } }
      try {
        var old = document.querySelector('#projectsTable select[onchange*="tfSetProjView"]'); if (old) { var r = old.closest('.row'); (r || old).remove(); }
        bar(); decorate();
        var host = document.getElementById('projectsTable');
        if (host && host.querySelector('.empty')) host.querySelector('.empty').textContent = S.q ? 'No projects match your search.' : { active: 'No active projects.', finished: 'No finished projects waiting. 👍', completed: 'No completed projects yet.' }[S.tab];
      } catch (e) { console.warn('Closeout', e); }
      return out;
    };
    w.__tfc = true; renderProjects = w; window.renderProjects = w;
  }
  // a completed project is view only
  function wrapLoad() {
    if (typeof loadProject !== 'function' || loadProject.__tfc) return;
    var base = loadProject;
    var w = function (id) {
      var p = proj(id);
      if (p && stage(p) === 'completed') { say('This project is completed and view only.'); try { viewProjectDetails(id); } catch (e) {} return; }
      return base.apply(this, arguments);
    };
    w.__tfc = true; loadProject = w; window.loadProject = w;
    if (typeof editProjectInfo === 'function' && !editProjectInfo.__tfc) {
      var be = editProjectInfo, we = function (id) { var p = proj(id || (arguments[0])); if (p && stage(p) === 'completed') { say('This project is completed and view only.'); return; } return be.apply(this, arguments); };
      we.__tfc = true; editProjectInfo = we; window.editProjectInfo = we;
    }
  }

  // ---------- dashboard: one button "Finished projects" on the last line ----------
  function dash() {
    var actions = document.querySelector('#dashboardView .tf-dash-actions'); if (!actions) return;
    var n = arr(projects).filter(function (p) { return stage(p) === 'finished'; }).length;
    var b = actions.querySelector('.tfc-dash');
    if (!b) {
      var row = actions.querySelector('.tf-dash-row-reports');
      if (!row) { if (boss() && !actions.dataset.tfcWait) { actions.dataset.tfcWait = '1'; return; } row = document.createElement('div'); row.className = 'tf-dash-row tf-dash-row-reports'; actions.appendChild(row); }
      b = document.createElement('button'); b.type = 'button'; b.className = 'tf-dash-action tfc-dash';
      b.onclick = function () { window.tfProjectsTab('finished'); };
      row.insertBefore(b, row.firstChild);
    }
    var html = '<span class="ico">🏁</span><b>Finished projects</b><small>' + (n ? '<span style="color:#F15A24;font-weight:700">' + n + ' waiting</span> to be completed or checked' : 'Nothing waiting · completed projects are here too') + '</small>';
    if (b.dataset.h !== html) { b.dataset.h = html; b.innerHTML = html; }
  }

  var st = document.createElement('style');
  st.textContent = '.tfc-done button[onclick*="loadProject"],.tfc-done button[onclick*="archiveProject"],.tfc-done .tfa-btn,.tfc-done .tft-btn{display:none!important}';
  document.head.appendChild(st);

  // ---------- dashboard order (Owner / Manager) ----------
  var ORDER = [['Projects', 'Project Schedule', 'Furniture Catalogue'], ['Finished projects', 'Warehouse Activity', 'Item Movement'], ['Add New Furniture', 'Reports', 'Export Catalogue']];
  var ROWCLS = ['tf-dash-row-primary', 'tf-dash-row-operations', 'tf-dash-row-other'];
  function arrange() {
    if (!boss()) return;
    var actions = document.querySelector('#dashboardView .tf-dash-actions'); if (!actions) return;
    if (!actions.querySelector('.tfc-dash') || !actions.querySelector('.tfr-dash')) return; // wait for both buttons
    var btns = Array.from(actions.querySelectorAll('.tf-dash-action'));
    var label = function (x) { var t = x.querySelector('b'); return (t ? t.textContent : x.textContent || '').trim(); };
    var used = new Set(), rows = ORDER.map(function (names) {
      return names.map(function (n) { var x = btns.find(function (y) { return !used.has(y) && label(y) === n; }); if (x) used.add(x); return x; }).filter(Boolean);
    });
    var rest = btns.filter(function (y) { return !used.has(y); });
    for (var i = 0; i < rest.length; i += 3) rows.push(rest.slice(i, i + 3));
    rows = rows.filter(function (r) { return r.length; });
    var cur = Array.from(actions.children);
    var same = cur.length === rows.length && cur.every(function (el, i) { return el.classList.contains('tf-dash-row') && el.children.length === rows[i].length && rows[i].every(function (x, j) { return el.children[j] === x; }); });
    if (same) return;
    var frag = document.createDocumentFragment();
    rows.forEach(function (r, i) {
      var d = document.createElement('div'); d.className = 'tf-dash-row ' + (ROWCLS[i] || 'tf-dash-row-other') + (i === rows.length - 1 ? ' tf-dash-row-reports' : '');
      r.forEach(function (x) { d.appendChild(x); }); frag.appendChild(d);
    });
    actions.innerHTML = ''; actions.appendChild(frag);
  }

  // Finish the dashboard in the same moment it is drawn (Reports + Finished projects buttons and the row order),
  // so coming back to the Dashboard never shows the half-built version first.
  function wrapDash() {
    if (typeof renderDashboard !== 'function' || renderDashboard.__tfcDash) return;
    var base = renderDashboard, w = function () {
      var r = base.apply(this, arguments);
      try { if (window.tfReportsDash) window.tfReportsDash(); dash(); if (window.tfReportsDash) window.tfReportsDash(); dash(); arrange(); } catch (e) { console.warn('Dashboard', e); }
      return r;
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfcDash = true;
    window.renderDashboard = w; try { renderDashboard = w; } catch (e) {}
  }
  function wire() { wrapRender(); wrapNav(); wrapLoad(); wrapDash(); dash(); arrange(); }
  wire();
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wire(); } catch (e) { console.warn('Closeout', e); } }, 200); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
