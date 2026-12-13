/* ===== Project team (View / Edit sharing) + project change history =====
   The database decides who may see or change what (project_members table + rules).
   This file only adds the screens: Team window, "Shared" tags, edit access for Edit members, History tab. */
(function () {
  if (window.__tfTeam) return; window.__tfTeam = true;

  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function proj(id) { try { return (projects || []).find(function (x) { return x.id === id; }); } catch (e) { return null; } }
  function myRole() { try { return role; } catch (e) { return ''; } }
  function me() { try { return user && user.id; } catch (e) { return null; } }
  function say(t) { try { toast(t); } catch (e) { console.log(t); } }
  var UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/;
  var ROLE = { owner: 'Owner', manager: 'Manager', project_manager: 'PM', viewer: 'Viewer' };

  // ---------- what can I do on a project? 'manage' | 'edit' | 'view' | null ----------
  window.tfSharedAccess = window.tfSharedAccess || {};
  function access(p) {
    if (!p) return null;
    var r = myRole();
    if (r === 'owner' || r === 'manager') return 'manage';
    if (me() && p.created_by === me()) return 'manage';
    return window.tfSharedAccess[p.id] || null;
  }
  window.tfProjectAccess = function (id) { return access(proj(id)); };

  var loaded = false;
  async function loadShared() {
    if (!me()) return;
    try {
      var r = await sb.from('project_members').select('project_id,access').eq('user_id', me());
      if (r.error) throw r.error;
      var m = {}; (r.data || []).forEach(function (x) { m[x.project_id] = x.access; });
      window.tfSharedAccess = m; loaded = true; decorate();
    } catch (e) { console.warn('Shared projects not loaded', e); }
  }
  var boot = setInterval(function () { if (me()) { clearInterval(boot); loadShared(); } }, 1000);
  setInterval(loadShared, 120000);

  // ---------- Edit members may use the creator's screens on that project ----------
  // The older screens only check "is this the creator?"; for an Edit member the check is passed
  // for the moment of the call. The database still verifies every change on its side.
  function asCreatorFor(name) {
    var base = window[name];
    if (typeof base !== 'function' || base.__tft) return;
    var w = function (id) {
      var p = proj(id);
      if (p && access(p) === 'edit' && myRole() === 'project_manager' && p.created_by !== me()) {
        var orig = p.created_by; p.created_by = me();
        try { return base.apply(this, arguments); } finally { p.created_by = orig; }
      }
      return base.apply(this, arguments);
    };
    w.__tft = true; window[name] = w;
  }
  function ensureOption(id) {
    var sel = document.getElementById('projectSelect'), p = proj(id); if (!sel || !p) return;
    if (!Array.from(sel.options).some(function (o) { return o.value === id; })) {
      var o = document.createElement('option'); o.value = id; o.textContent = p.project_name + ' (shared)'; sel.appendChild(o);
    }
  }
  function wrapLoadProject() {
    var base = window.loadProject;
    if (typeof base !== 'function' || base.__tft) return;
    var w = function (id) {
      var p = proj(id), a = access(p);
      if (a === 'view') { say('You have view access to this project. Ask its PM for Edit access to change it.'); return; }
      if (a === 'edit') ensureOption(id);
      return base.apply(this, arguments);
    };
    w.__tft = true; window.loadProject = w;
  }
  function selectOptions() {
    Object.keys(window.tfSharedAccess).forEach(function (id) { if (window.tfSharedAccess[id] === 'edit') ensureOption(id); });
  }

  // ---------- Projects list: Shared tag, Team button, hide editing for View members ----------
  function decorate() {
    var host = document.getElementById('projectsTable'); if (!host) return;
    host.querySelectorAll('tbody tr').forEach(function (tr) {
      var b = tr.querySelector('button[onclick*="loadProject"]') || tr.querySelector('button[onclick*="Project"]');
      var m = b && (b.getAttribute('onclick') || '').match(UUID); if (!m) return;
      var id = m[0], p = proj(id), a = access(p); if (!p) return;
      var name = tr.querySelector('td b');
      if (name && (a === 'view' || a === 'edit') && !tr.querySelector('.tft-tag')) {
        var tag = document.createElement('span'); tag.className = 'tft-tag';
        tag.textContent = a === 'edit' ? 'Shared · Edit' : 'Shared · View';
        tag.style.cssText = 'display:inline-block;margin-left:8px;padding:2px 8px;border-radius:12px;font-size:11px;font-weight:700;vertical-align:middle;' +
          (a === 'edit' ? 'background:rgba(88,194,125,.15);color:#58c27d' : 'background:rgba(170,179,184,.15);color:#aab3b8');
        name.parentNode.insertBefore(tag, name.nextSibling);
      }
      if (a === 'view') tr.querySelectorAll('button[onclick*="loadProject"]').forEach(function (x) { x.style.display = 'none'; });
      if (a === 'manage' && !tr.querySelector('.tft-btn')) {
        var anchor = tr.querySelector('button[onclick*="loadProject"]');
        if (anchor) {
          var t = document.createElement('button'); t.type = 'button'; t.className = 'tft-btn'; t.textContent = 'Team';
          t.title = 'Give other PMs or coordinators View or Edit access'; t.onclick = function () { window.tfOpenTeam(id); };
          anchor.parentNode.insertBefore(t, anchor);
        }
      }
    });
  }

  // ---------- Team window ----------
  window.tfOpenTeam = async function (id) {
    var p = proj(id); if (!p) return;
    if (access(p) !== 'manage') { say('Only the project creator, Owner or Manager can change the team.'); return; }
    modal('Team · ' + E(p.project_name), '<div class="tft"><div class="empty">Loading…</div></div>', '<button type="button" onclick="closeModal()">Close</button>');
    var res = await Promise.all([sb.rpc('project_team', { p_project_id: id }), sb.rpc('list_team_candidates')]);
    var box = document.querySelector('#modalRoot .tft'); if (!box) return;
    if (res[0].error || res[1].error) { box.innerHTML = '<div class="empty">Could not load the team: ' + E((res[0].error || res[1].error).message) + '</div>'; return; }
    var team = res[0].data || [], people = res[1].data || [];
    var creator = people.find(function (x) { return x.id === p.created_by; });
    var inTeam = {}; team.forEach(function (x) { inTeam[x.user_id] = 1; });
    var free = people.filter(function (x) { return x.id !== p.created_by && !inTeam[x.id] && x.role !== 'owner' && x.role !== 'manager'; });
    var acc = function (cur, uid) { return '<select class="tft-acc" data-u="' + uid + '"><option value="view"' + (cur === 'view' ? ' selected' : '') + '>View</option><option value="edit"' + (cur === 'edit' ? ' selected' : '') + '>Edit</option></select>'; };
    box.innerHTML =
      '<p class="muted" style="margin:4px 0 10px">Created by <b>' + E(creator ? creator.name : '—') + '</b> (full access). Owner and Manager always have full access.</p>' +
      '<table style="width:100%;min-width:0"><thead><tr><th>Name</th><th>Role</th><th>Access</th><th>Added by</th><th></th></tr></thead><tbody>' +
      (team.length ? team.map(function (x) {
        return '<tr><td><b>' + E(x.name) + '</b></td><td>' + E(ROLE[x.role] || x.role) + '</td><td>' + acc(x.access, x.user_id) + '</td><td class="muted small">' + E(x.added_by_name || '') + '</td><td><button type="button" class="danger tft-del" data-u="' + x.user_id + '">Remove</button></td></tr>';
      }).join('') : '<tr><td colspan="5" class="muted">Nobody added yet.</td></tr>') + '</tbody></table>' +
      '<div class="row" style="gap:8px;margin-top:14px;flex-wrap:wrap;align-items:center"><b>Add:</b>' +
      (free.length ? '<select id="tftWho">' + free.map(function (x) { return '<option value="' + x.id + '">' + E(x.name) + ' (' + E(ROLE[x.role] || x.role) + ')</option>'; }).join('') + '</select>' +
        '<select id="tftAcc"><option value="view">View</option><option value="edit">Edit</option></select><button type="button" class="primary" id="tftAdd">Add to team</button>'
        : '<span class="muted">Everyone is already on this project.</span>') + '</div>' +
      '<p class="muted small" style="margin-top:10px"><b>View</b>: sees the project, items, areas, general items and history, and can download the list. <b>Edit</b>: can also book or change items, general items, areas and project info. Only the creator, Owner or Manager can change the team or cancel the project.</p>';
    async function run(q, okText) {
      var r = await q; if (r.error) { say('Not saved: ' + r.error.message); return; }
      say(okText); window.tfOpenTeam(id);
    }
    var add = box.querySelector('#tftAdd');
    if (add) add.onclick = function () { add.disabled = true; run(sb.from('project_members').insert({ project_id: id, user_id: box.querySelector('#tftWho').value, access: box.querySelector('#tftAcc').value }), 'Added to the team.'); };
    box.querySelectorAll('.tft-acc').forEach(function (s) { s.onchange = function () { run(sb.from('project_members').update({ access: s.value }).eq('project_id', id).eq('user_id', s.dataset.u), 'Access changed.'); }; });
    box.querySelectorAll('.tft-del').forEach(function (b) { b.onclick = function () { if (!confirm('Remove this person from the project team?')) return; run(sb.from('project_members').delete().eq('project_id', id).eq('user_id', b.dataset.u), 'Removed from the team.'); }; });
  };

  // ---------- History (in the Details window) ----------
  function when(t) { var d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  function itemsMap(items) {
    var m = new Map();
    (Array.isArray(items) ? items : []).forEach(function (x) {
      var k = (x.item_code || '') + '|' + (x.description || ''), cur = m.get(k) || { code: x.item_code || '', desc: x.description || '', qty: 0 };
      cur.qty += Number(x.quantity) || 0; m.set(k, cur);
    });
    return m;
  }
  function listChanges(cur, prev) {
    var a = itemsMap(prev), b = itemsMap(cur), out = [];
    function nm(x) { return E(x.code ? x.code + ' ' + x.desc : x.desc); }
    b.forEach(function (x, k) { var o = a.get(k); if (!o) out.push('added ' + nm(x) + ' ×' + x.qty); else if (o.qty !== x.qty) out.push(nm(x) + ' ' + o.qty + ' → ' + x.qty); });
    a.forEach(function (x, k) { if (!b.has(k)) out.push('removed ' + nm(x) + ' ×' + x.qty); });
    return out;
  }
  function describe(r, prevList) {
    var d = r.details || {};
    switch (r.kind) {
      case 'list':
        if (!prevList) return 'Delivery list <b>' + E(r.reference) + '</b> (first list, ' + itemsMap(r.items).size + ' items)';
        var ch = listChanges(r.items, prevList.items);
        return 'Delivery list <b>' + E(r.reference) + '</b>' + (ch.length ? ': ' + ch.join(', ') : '');
      case 'areas': return 'Areas changed';
      case 'info': return 'Project info changed';
      case 'status': return 'Status changed' + (d.status ? ' to <b>' + E(d.status) + '</b>' : '');
      case 'project_created': return 'Project created';
      case 'general_items':
        if (d.action === 'CREATE') return 'General item added: <b>' + E(d.name) + '</b>' + (d.qty_after ? ' ×' + E(d.qty_after) : '');
        if (d.action === 'DELETE') return 'General item removed: <b>' + E(d.name) + '</b>';
        return 'General item <b>' + E(d.name) + '</b>' + (d.qty_before !== d.qty_after ? ': ' + E(d.qty_before) + ' → ' + E(d.qty_after) : ' edited');
      case 'team':
        var acc = d.access === 'edit' ? 'Edit' : 'View';
        if (d.action === 'CREATE') return 'Added <b>' + E(d.member) + '</b> to the team (' + acc + ')';
        if (d.action === 'DELETE') return 'Removed <b>' + E(d.member) + '</b> from the team';
        return '<b>' + E(d.member) + '</b> now has ' + acc + ' access';
    }
    return E(r.kind);
  }
  async function historyHtml(id) {
    var r = await sb.rpc('project_change_history', { p_project_id: id, p_limit: 80 });
    if (r.error) return '<div class="empty">Could not load the history: ' + E(r.error.message) + '</div>';
    var rows = r.data || []; if (!rows.length) return '<div class="empty">No changes recorded yet.</div>';
    var lists = rows.filter(function (x) { return x.kind === 'list'; });
    var last = rows[0];
    return '<p style="margin:4px 0 10px">Last change: <b>' + E(last.changed_by) + '</b> · ' + when(last.changed_at) + '</p>' +
      '<table style="width:100%;min-width:0"><thead><tr><th style="white-space:nowrap">When</th><th>Who</th><th>What changed</th></tr></thead><tbody>' +
      rows.map(function (x) {
        var prev = x.kind === 'list' ? lists[lists.indexOf(x) + 1] : null;
        return '<tr><td style="white-space:nowrap" class="muted">' + when(x.changed_at) + '</td><td style="white-space:nowrap"><b>' + E(x.changed_by) + '</b></td><td>' + describe(x, prev) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }
  function historyTab() {
    var box = document.querySelector('#modalRoot .modalbox'); if (!box) return;
    var bar = box.querySelector('.tfa-dv'); if (!bar || bar.querySelector('.tft-hist')) return;
    var exp = box.querySelector('button[onclick*="exportProjectOrder"]'); var m = exp && (exp.getAttribute('onclick') || '').match(UUID); if (!m) return;
    var id = m[0], scroll = box.querySelector('div[style*="max-height:60vh"]'); if (!scroll) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tft-hist'; b.textContent = 'History';
    b.onclick = async function () {
      bar.querySelectorAll('button').forEach(function (x) { x.classList.toggle('primary', x === b); });
      scroll.innerHTML = '<div class="empty">Loading…</div>';
      scroll.innerHTML = await historyHtml(id);
    };
    bar.appendChild(b);
    // View members: no editing buttons in the Details window
    if (access(proj(id)) === 'view') box.querySelectorAll('.tfa-btn2').forEach(function (x) { x.style.display = 'none'; });
  }

  // ---------- keep everything wired as the app re-draws ----------
  function tick() {
    try {
      ['viewProjectInfo', 'editProjectInfo', 'saveProjectInfo'].forEach(asCreatorFor);
      wrapLoadProject(); selectOptions(); decorate(); historyTab();
    } catch (e) { console.warn('Team UI', e); }
  }
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; tick(); }, 80); })
    .observe(document.documentElement, { childList: true, subtree: true });
  tick();
})();
