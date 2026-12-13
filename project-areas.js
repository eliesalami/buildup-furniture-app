/* ===== Project areas: split a project's furniture and additional items by area (Majlis, Reception, ...) =====
   Stored inside projects.project_details.areas, so no database change is needed:
   { list: [{id, name}], alloc: { furniture_id: { area_id: qty } } }
   Bookings and stock are untouched: the booked total per item stays the source of truth. */
(function () {
  if (window.__tfAreas) return; window.__tfAreas = true;

  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function newId() { return 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function proj(id) { return (projects || []).find(function (x) { return x.id === id; }); }
  function details(p) { return p && p.project_details && typeof p.project_details === 'object' ? p.project_details : {}; }
  function readAreas(p) {
    var a = details(p).areas;
    if (!a || typeof a !== 'object') return { list: [], alloc: {} };
    return { list: Array.isArray(a.list) ? a.list.filter(function (x) { return x && x.id && x.name; }) : [], alloc: a.alloc && typeof a.alloc === 'object' ? a.alloc : {} };
  }
  window.tfReadProjectAreas = readAreas;
  function canEdit(p) { try { if (p && window.tfProjectAccess) { var acc = window.tfProjectAccess(p.id); return acc === 'manage' || acc === 'edit'; } return ['owner', 'manager'].indexOf(role) >= 0 || (p && user && p.created_by === user.id); } catch (e) { return false; } }

  // Active booked furniture of a project, merged per item.
  function projectLines(id) {
    var map = new Map();
    (bookings || []).filter(function (b) { return b.project_id === id && b.status !== 'cancelled'; }).forEach(function (b) {
      bl(b.id).forEach(function (l) {
        var it = (items || []).find(function (x) { return x.id === l.furniture_id; }) || {};
        var cur = map.get(l.furniture_id);
        if (!cur) { cur = { fid: l.furniture_id, code: l.item_code || it.item_code || '', desc: l.description || it.description || it.name || '', total: 0 }; map.set(l.furniture_id, cur); }
        cur.total += Number(l.quantity) || 0;
      });
    });
    return Array.from(map.values()).sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
  }
  // Additional (non-catalogue) items of a project, as area lines. Keys start with "x:" so they never clash with furniture ids.
  async function extraLines(id) {
    var ex = [];
    try { ex = await window.tfLoadExtraItems(id); try { await window.tfExtraPhotoUrls(ex); } catch (e) {} } catch (e) { console.warn('Additional items not loaded', e); }
    return (ex || []).map(function (r) { return { fid: 'x:' + r.id, code: r.item_code || '', desc: r.name || '', total: Number(r.qty) || 0, extra: true, url: r.__url || '', unit: r.unit || '', remark: r.remark || '' }; });
  }
  // Split one item's total over the areas. Anything over the total is ignored; anything left is "Not assigned".
  function split(total, alloc, list) {
    var left = total, out = [];
    list.forEach(function (a) { var q = Math.max(0, Math.floor(Number((alloc || {})[a.id]) || 0)); q = Math.min(q, left); left -= q; out.push({ area: a, qty: q }); });
    return { parts: out, left: left };
  }
  window.tfSplitByArea = split;
  window.tfAreaParts = { readAreas: function (p) { return readAreas(p); }, projectLines: function (id) { return projectLines(id); }, extraLines: function (id) { return extraLines(id); } };

  // ---------- the Areas window ----------
  var S = null; // { id, list, alloc, lines, view, quick, dirty }

  window.tfOpenAreas = async function (id) {
    var p = proj(id); if (!p) return;
    var a = readAreas(p);
    var lines = projectLines(id).concat(await extraLines(id));
    S = { id: id, list: JSON.parse(JSON.stringify(a.list)), alloc: JSON.parse(JSON.stringify(a.alloc)), lines: lines, view: 'assign', quick: (a.list[0] || {}).id || '', cur: (a.list[0] || {}).id || '', find: '', show: 'open', edit: canEdit(p) };
    draw();
  };

  function photo(l) { try { var u = l.extra ? l.url : photos[l.fid]; return u ? '<img src="' + E(u) + '" style="width:40px;height:40px;object-fit:contain;background:#0c0e0f;border-radius:6px;vertical-align:middle">' : ''; } catch (e) { return ''; } }
  function label(l) { return (l.code ? '<b>' + E(l.code) + '</b> ' : '') + E(l.desc) + (l.extra ? ' <span style="font-size:11px;border:1px solid #F15A24;color:#F15A24;border-radius:6px;padding:0 5px;margin-left:4px">General</span>' : ''); }
  function assigned(fid) { var s = 0, al = S.alloc[fid] || {}; S.list.forEach(function (a) { s += Number(al[a.id]) || 0; }); return s; }
  function leftCell(l) {
    var r = l.total - assigned(l.fid);
    if (r > 0) return '<span class="muted" title="Not in an area: listed under General items">General ' + r + '</span>' + (S.edit && S.quick ? ' <button type="button" class="tfa-fill" data-fid="' + l.fid + '" style="padding:1px 7px;font-size:12px" title="Put the rest in the area chosen above">→</button>' : '');
    if (r < 0) return '<span style="color:#ff6b6b;font-weight:bold" title="More than booked">' + r + '</span>';
    if (r === 0) return '<span style="color:#58c27d">✓</span>';
    return '<b style="color:#F15A24">' + r + '</b>' + (S.edit && S.quick ? ' <button type="button" class="tfa-fill" data-fid="' + l.fid + '" style="padding:1px 7px;font-size:12px" title="Put the rest in the area chosen above">→</button>' : '');
  }

  function draw() {
    var p = proj(S.id); if (!p) return;
    var tab = function (v, t) { return '<button type="button" class="tfa-tab' + (S.view === v ? ' primary' : '') + '" data-v="' + v + '">' + t + '</button>'; };
    var totalPcs = 0, notAssigned = 0;
    S.lines.forEach(function (l) { totalPcs += l.total; notAssigned += Math.max(0, l.total - assigned(l.fid)); });

    var areasBar = '<div class="row" style="flex-wrap:wrap;gap:6px;align-items:center;margin:8px 0">' +
      '<b style="margin-right:4px">Areas:</b>' +
      (S.list.length ? S.list.map(function (a) {
        return '<span style="display:inline-flex;align-items:center;gap:2px;border:1px solid #343a3e;border-radius:8px;padding:2px 4px">' +
          (S.edit ? '<input class="tfa-name" data-a="' + a.id + '" value="' + E(a.name) + '" style="width:' + Math.max(7, a.name.length + 1) + 'ch;min-width:0;padding:3px 5px">' +
            '<button type="button" class="tfa-del" data-a="' + a.id + '" title="Remove area" style="padding:1px 6px">✕</button>' : '<span style="padding:3px 6px">' + E(a.name) + '</span>') + '</span>';
      }).join('') : '<span class="muted">No areas yet.</span>') +
      (S.edit ? '<span style="display:inline-flex;gap:4px;margin-left:6px"><input id="tfaNew" placeholder="New area, e.g. Reception" style="width:200px"><button type="button" id="tfaAdd" class="primary">+ Add area</button></span>' : '') +
      '</div>';

    var body = '<p class="muted" style="margin:4px 0">' + E(p.client_name || '') + ' · ' + S.lines.length + ' items · ' + totalPcs + ' pieces' +
      (S.list.length ? ' · <span style="color:' + (notAssigned ? '#aab3b8' : '#58c27d') + '">' + (notAssigned ? notAssigned + ' pieces not in an area (listed under General items)' : 'all pieces are in areas') + '</span>' : '') + '</p>' +
      '' +
      '<div class="row" style="gap:6px;margin:6px 0 10px">' + tab('assign', S.edit ? 'Assign quantities' : 'Quantities') + tab('area', 'List by area') + tab('item', 'Picking list (by item)') + '</div>';

    if (!S.lines.length) body += '<div class="empty">This project has no booked furniture or additional items yet. Add them first, then split them by area here.</div>';
    else if (S.view === 'assign') body += assignView();
    else if (S.view === 'area') body += areaView();
    else body += itemView();

    var foot = '<button type="button" onclick="closeModal()">Close</button>' +
      (S.edit ? '<button type="button" id="tfaSave" class="primary">Save areas</button>' : '');
    modal('Areas · ' + E(p.project_name), '<div class="tfa" style="max-height:66vh;overflow:auto">' + body + '</div>', foot);
    var box = document.querySelector('#modalRoot .modalbox'); if (box) box.style.width = 'min(1200px,100%)';
    wire();
  }

  // ---------- Assign: one area at a time (works for 2 areas or 30) ----------
  function inArea(fid, aid) { return Number((S.alloc[fid] || {})[aid]) || 0; }
  function areaTotals(aid) { var it = 0, pc = 0; S.lines.forEach(function (l) { var q = inArea(l.fid, aid); if (q) { it++; pc += q; } }); return { items: it, pcs: pc }; }
  function curArea() { return S.list.find(function (a) { return a.id === S.cur; }) || S.list[0] || null; }
  function rowVisible(l) {
    var a = curArea(); if (!a) return true;
    var here = inArea(l.fid, a.id), left = l.total - assigned(l.fid);
    if (S.show === 'here' && !here) return false;
    if (S.show === 'open' && !here && left <= 0) return false;
    if (S.find) { var t = (l.code + ' ' + l.desc).toLowerCase(); if (t.indexOf(S.find.toLowerCase()) < 0) return false; }
    return true;
  }
  function areaRow(a) {
    var t = areaTotals(a.id), on = a.id === (curArea() || {}).id;
    return '<div class="tfa-area' + (on ? ' on' : '') + '" data-a="' + a.id + '">' +
      '<div class="tfa-area-main"><b>' + E(a.name) + '</b><small id="tfa-cnt-' + a.id + '">' + (t.items ? t.items + ' items · ' + t.pcs + ' pcs' : 'empty') + '</small></div>' +
      (S.edit ? '<button type="button" class="tfa-ren" data-a="' + a.id + '" title="Rename">✎</button><button type="button" class="tfa-del" data-a="' + a.id + '" title="Remove area">✕</button>' : '') + '</div>';
  }
  function others(l, aid) {
    var o = S.list.filter(function (a) { return a.id !== aid && inArea(l.fid, a.id); }).map(function (a) { return E(a.name) + ' ' + inArea(l.fid, a.id); });
    return o.length ? 'Also in: ' + o.join(', ') : '';
  }
  function itemRow(l, a) {
    var here = inArea(l.fid, a.id), left = l.total - assigned(l.fid);
    return '<div class="tfa-item' + (here ? ' has' : '') + '" data-fid="' + l.fid + '"' + (rowVisible(l) ? '' : ' style="display:none"') + '>' +
      '<div class="tfa-ph">' + photo(l) + '</div>' +
      '<div class="tfa-txt"><div>' + label(l) + '</div><small id="tfa-info-' + l.fid + '">' + infoText(l, a) + '</small></div>' +
      (S.edit ? '<div class="tfa-ctl"><input class="tfa-q" type="number" min="0" step="1" inputmode="numeric" data-fid="' + l.fid + '" data-a="' + a.id + '" value="' + (here || '') + '" placeholder="0">' +
        '<button type="button" class="tfa-plus" data-fid="' + l.fid + '" title="Put everything still left here"' + (left > 0 ? '' : ' disabled') + '>+' + Math.max(0, left) + '</button></div>'
        : '<div class="tfa-ctl"><b>' + here + '</b></div>') + '</div>';
  }
  function infoText(l, a) {
    var left = l.total - assigned(l.fid), o = others(l, a.id);
    return 'Booked ' + l.total + ' · ' + (left > 0 ? '<span style="color:#F15A24">' + left + ' still to assign</span>' : '<span style="color:#58c27d">all assigned</span>') + (o ? ' · ' + o : '');
  }
  function assignView() {
    var css = '<style>.tfa-grid{display:grid;grid-template-columns:260px 1fr;gap:14px;align-items:start}.tfa-areas{border:1px solid #30363a;border-radius:12px;padding:8px;position:sticky;top:0}' +
      '.tfa-area{display:flex;align-items:center;gap:4px;padding:8px 8px;border-radius:10px;cursor:pointer;border:1px solid transparent}.tfa-area:hover{background:#22272b}.tfa-area.on{background:rgba(241,90,36,.12);border-color:#F15A24}' +
      '.tfa-area-main{flex:1;min-width:0}.tfa-area-main b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tfa-area-main small{color:#8b949a;font-size:11px}.tfa-area button{padding:2px 7px;min-height:0;font-size:12px}' +
      '.tfa-item{display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid #30363a;border-radius:12px;margin:0 0 8px}.tfa-item.has{border-color:#5a3a2c;background:rgba(241,90,36,.05)}' +
      '.tfa-ph{width:44px;flex:0 0 44px}.tfa-txt{flex:1;min-width:0}.tfa-txt small{color:#8b949a;font-size:12px}.tfa-ctl{display:flex;gap:6px;align-items:center;flex:0 0 auto}' +
      '.tfa-ctl input{width:70px;text-align:center;font-size:16px;padding:8px 6px}.tfa-ctl button{min-width:52px;padding:8px 8px}' +
      '.tfa-tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}.tfa-tools input,.tfa-tools select{padding:8px 10px}' +
      '.tfa-grid>*{min-width:0}.modalbox .tfa-item .tfa-ctl input{width:84px !important;flex:0 0 84px}@media(max-width:760px){.tfa-grid{grid-template-columns:1fr}.tfa-tools>*{flex:1 1 auto}.tfa-item{flex-wrap:wrap}.tfa-ctl{margin-left:auto}.tfa-areas{position:static;max-height:none}.tfa-arealist{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}.tfa-arealist .tfa-area{flex:0 0 auto;max-width:200px;border-color:#30363a}.tfa-tools input{flex:1 1 100%}}</style>';
    var addBox = S.edit ? '<div style="display:flex;gap:6px;margin-top:8px"><input id="tfaNew" placeholder="New area(s): Majlis, VIP 1, VIP 2" style="flex:1;min-width:0"><button type="button" id="tfaAdd" class="primary">+ Add</button></div>' +
      '<p class="muted" style="font-size:11px;margin:4px 2px 0">Add several at once by separating names with a comma.</p>' : '';
    var genPcs = 0; S.lines.forEach(function (l) { genPcs += Math.max(0, l.total - assigned(l.fid)); });
    var left = '<div class="tfa-areas"><div class="muted" style="font-size:11px;letter-spacing:.05em;text-transform:uppercase;margin:2px 4px 6px">Areas (' + S.list.length + ')</div>' +
      '<div class="tfa-arealist">' + S.list.map(areaRow).join('') + '</div>' + addBox +
      '<p id="tfa-gen" class="muted" style="font-size:12px;margin:10px 4px 2px">' + (genPcs ? '<b style="color:#F15A24">' + genPcs + '</b> pieces not in an area yet (they go to General items)' : '<span style="color:#58c27d">✓ every piece is in an area</span>') + '</p></div>';
    if (!S.list.length) return css + '<div class="tfa-grid">' + left + '<div class="empty">Add the project\'s areas on the left (for example: Reception, Majlis, VIP 1, VIP 2). Then choose an area and type how many of each item go there.</div></div>';
    var a = curArea();
    var cnt = function (k) { return S.lines.filter(function (l) { var h = inArea(l.fid, a.id), r = l.total - assigned(l.fid); return k === 'all' ? true : k === 'here' ? h > 0 : (h > 0 || r > 0); }).length; };
    var tools = '<div class="tfa-tools"><input id="tfaFind" type="search" placeholder="Search code or name…" value="' + E(S.find) + '" style="min-width:180px">' +
      '<select id="tfaShow"><option value="open"' + (S.show === 'open' ? ' selected' : '') + '>In this area + still to assign (' + cnt('open') + ')</option><option value="here"' + (S.show === 'here' ? ' selected' : '') + '>Only in this area (' + cnt('here') + ')</option><option value="all"' + (S.show === 'all' ? ' selected' : '') + '>All items (' + cnt('all') + ')</option></select>' +
      (S.edit ? '<button type="button" id="tfaFillHere" title="Put everything that is still left into this area">Put all remaining here</button>' +
        (S.list.length > 1 ? '<select id="tfaCopy"><option value="">Copy from another area…</option>' + S.list.filter(function (x) { return x.id !== a.id; }).map(function (x) { return '<option value="' + x.id + '">' + E(x.name) + '</option>'; }).join('') + '</select>' : '') : '') + '</div>';
    var t = areaTotals(a.id);
    var right = '<div><h3 style="margin:2px 0 8px">' + E(a.name) + ' <span class="muted" id="tfa-head-cnt" style="font-size:13px;font-weight:normal">' + t.items + ' items · ' + t.pcs + ' pieces</span></h3>' + tools +
      '<div id="tfaItems">' + S.lines.map(function (l) { return itemRow(l, a); }).join('') + '<div class="empty" id="tfaNone" style="display:none">No items match.</div></div></div>';
    return css + '<div class="tfa-grid">' + left + right + '</div>';
  }
  // refresh the numbers without redrawing (the cursor stays in the box)
  function refresh(fid) {
    var a = curArea(); if (!a) return;
    S.list.forEach(function (x) { var e = document.getElementById('tfa-cnt-' + x.id); if (e) { var t = areaTotals(x.id); e.textContent = t.items ? t.items + ' items · ' + t.pcs + ' pcs' : 'empty'; } });
    var h = document.getElementById('tfa-head-cnt'); if (h) { var t2 = areaTotals(a.id); h.textContent = t2.items + ' items · ' + t2.pcs + ' pieces'; }
    var g = document.getElementById('tfa-gen'); if (g) { var gp = 0; S.lines.forEach(function (l) { gp += Math.max(0, l.total - assigned(l.fid)); }); g.innerHTML = gp ? '<b style="color:#F15A24">' + gp + '</b> pieces not in an area yet (they go to General items)' : '<span style="color:#58c27d">✓ every piece is in an area</span>'; }
    S.lines.forEach(function (l) {
      if (fid && l.fid !== fid) return;
      var info = document.getElementById('tfa-info-' + l.fid); if (info) info.innerHTML = infoText(l, a);
      var row = document.querySelector('.tfa-item[data-fid="' + CSS.escape(l.fid) + '"]'); if (!row) return;
      row.classList.toggle('has', inArea(l.fid, a.id) > 0);
      var left = l.total - assigned(l.fid), plus = row.querySelector('.tfa-plus'); if (plus) { plus.textContent = '+' + Math.max(0, left); plus.disabled = left <= 0; }
    });
  }
  function filterRows() {
    var any = false;
    S.lines.forEach(function (l) { var row = document.querySelector('.tfa-item[data-fid="' + CSS.escape(l.fid) + '"]'); if (row) { var v = rowVisible(l); row.style.display = v ? '' : 'none'; any = any || v; } });
    var n = document.getElementById('tfaNone'); if (n) n.style.display = any ? 'none' : '';
  }
  function setQtySilent(fid, aid, v) { var t = window.toast; window.toast = function () {}; try { return setQty(fid, aid, v); } finally { window.toast = t; } }
  function setQty(fid, aid, v) {
    var ln = S.lines.find(function (x) { return x.fid === fid; }); if (!ln) return 0;
    var other = 0; S.list.forEach(function (a) { if (a.id !== aid) other += inArea(fid, a.id); });
    var max = Math.max(0, ln.total - other); v = Math.max(0, Math.floor(Number(v) || 0));
    if (v > max) { v = max; toast('Only ' + max + ' left to assign for ' + (ln.code || 'this item') + ' (' + ln.total + ' booked).'); }
    S.alloc[fid] = S.alloc[fid] || {}; if (v) S.alloc[fid][aid] = v; else delete S.alloc[fid][aid];
    return v;
  }

  function areaGroups() {
    return groupsFor(S.lines, S.alloc, S.list);
  }
  function areaView() {
    if (!S.list.length) return '<div class="empty">No areas yet. Add areas and assign quantities first.</div>';
    return areaHtml(areaGroups());
  }
  // Groups for the "by area" lists: each area, then furniture not assigned yet, then general items not in an area.
  function groupsFor(lines, alloc, list) {
    var groups = list.map(function (a) { return { name: a.name, rows: [] }; }), rest = { name: 'Not assigned', rows: [] }, gen = { name: 'General items', rows: [] };
    lines.forEach(function (l) {
      var s = split(l.total, (alloc || {})[l.fid], list);
      s.parts.forEach(function (pt, i) { if (pt.qty) groups[i].rows.push({ l: l, qty: pt.qty }); });
      if (s.left) gen.rows.push({ l: l, qty: s.left });
    });
    groups.push(rest, gen);
    return groups.filter(function (g) { return g.rows.length; });
  }
  function areaHtml(g) {
    return g.map(function (grp) {
      var pcs = grp.rows.reduce(function (s, r) { return s + r.qty; }, 0);
      return '<h3 style="margin:14px 0 6px;' + (grp.name === 'Not assigned' ? 'color:#F15A24' : '') + '">' + E(grp.name) + ' <span class="muted" style="font-size:13px;font-weight:normal">' + grp.rows.length + ' items · ' + pcs + ' pieces</span></h3>' +
        '<table style="width:100%;min-width:0"><thead><tr><th></th><th>Item</th><th style="text-align:center">Qty</th></tr></thead><tbody>' +
        grp.rows.map(function (r) { return '<tr><td style="width:48px">' + photo(r.l) + '</td><td>' + label(r.l) + '</td><td style="text-align:center"><b>' + r.qty + '</b></td></tr>'; }).join('') + '</tbody></table>';
    }).join('');
  }
  function itemView() {
    return '<p class="muted" style="margin:0 0 6px">For the store: the total of each item to pick, with where it goes.</p><table style="width:100%;min-width:0"><thead><tr><th></th><th>Item</th><th style="text-align:center">Total</th><th>Goes to</th></tr></thead><tbody>' +
      S.lines.map(function (l) {
        var s = split(l.total, S.alloc[l.fid], S.list);
        var where = s.parts.filter(function (x) { return x.qty; }).map(function (x) { return E(x.area.name) + ' <b>' + x.qty + '</b>'; });
        if (s.left) where.push(S.list.length ? 'General items <b>' + s.left + '</b>' : '');
        where = where.filter(Boolean);
        return '<tr><td style="width:48px">' + photo(l) + '</td><td>' + label(l) + '</td><td style="text-align:center"><b>' + l.total + '</b></td><td>' + (where.join(' · ') || '—') + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  function wire() {
    var root = document.querySelector('#modalRoot .tfa'); if (!root) return;
    var box = root.closest('.modalbox');
    box.querySelectorAll('.tfa-tab').forEach(function (b) { b.onclick = function () { S.view = b.dataset.v; draw(); }; });
    var add = box.querySelector('#tfaAdd'), nw = box.querySelector('#tfaNew');
    function addArea() {
      var names = String(nw.value || '').split(/[,\n;]/).map(function (x) { return x.trim(); }).filter(Boolean); if (!names.length) { nw.focus(); return; }
      var added = null, dup = [];
      names.forEach(function (n) {
        if (S.list.some(function (a) { return a.name.trim().toLowerCase() === n.toLowerCase(); })) { dup.push(n); return; }
        var a = { id: newId(), name: n }; S.list.push(a); if (!added) added = a;
      });
      if (dup.length) toast('Already there: ' + dup.join(', '));
      if (!added) return;
      if (!S.quick) S.quick = added.id; S.cur = added.id; S.view = 'assign'; draw();
      var again = document.querySelector('#tfaNew'); if (again) again.focus();
    }
    if (add) add.onclick = addArea;
    if (nw) nw.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); addArea(); } };
    box.querySelectorAll('.tfa-name').forEach(function (inp) {
      inp.oninput = function () { var a = S.list.find(function (x) { return x.id === inp.dataset.a; }); if (a) a.name = inp.value; inp.style.width = Math.max(7, inp.value.length + 1) + 'ch'; };
      inp.onchange = function () { var a = S.list.find(function (x) { return x.id === inp.dataset.a; }); if (a && !a.name.trim()) a.name = 'Area'; draw(); };
    });
    box.querySelectorAll('.tfa-del').forEach(function (b) {
      b.onclick = function () {
        var a = S.list.find(function (x) { return x.id === b.dataset.a; }); if (!a) return;
        var used = S.lines.some(function (l) { return Number((S.alloc[l.fid] || {})[a.id]) > 0; });
        if (used && !confirm('Remove the area "' + a.name + '"? Its quantities move to General items.')) return;
        S.list = S.list.filter(function (x) { return x.id !== a.id; });
        Object.keys(S.alloc).forEach(function (f) { delete S.alloc[f][a.id]; });
        if (S.quick === a.id) S.quick = (S.list[0] || {}).id || '';
        if (S.cur === a.id) S.cur = (S.list[0] || {}).id || '';
        draw();
      };
    });
    box.querySelectorAll('.tfa-q').forEach(function (inp) {
      inp.oninput = function () {
        var v = setQty(inp.dataset.fid, inp.dataset.a, inp.value);
        if (String(v || '') !== String(inp.value) && inp.value !== '') inp.value = v || '';
        refresh(inp.dataset.fid);
      };
    });
    box.querySelectorAll('.tfa-plus').forEach(function (b) {
      b.onclick = function () {
        var a = curArea(); if (!a) return; var f = b.dataset.fid, l = S.lines.find(function (x) { return x.fid === f; }); if (!l) return;
        var v = setQty(f, a.id, inArea(f, a.id) + Math.max(0, l.total - assigned(f)));
        var inp = box.querySelector('.tfa-q[data-fid="' + CSS.escape(f) + '"]'); if (inp) inp.value = v || '';
        refresh(f);
      };
    });
    box.querySelectorAll('.tfa-area').forEach(function (row) {
      row.onclick = function (e) { if (e.target.closest('button')) return; S.cur = row.dataset.a; draw(); };
    });
    box.querySelectorAll('.tfa-ren').forEach(function (b) {
      b.onclick = function () {
        var a = S.list.find(function (x) { return x.id === b.dataset.a; }); if (!a) return;
        var n = prompt('Area name', a.name); if (n == null) return; n = n.trim(); if (!n) return;
        if (S.list.some(function (x) { return x.id !== a.id && x.name.trim().toLowerCase() === n.toLowerCase(); })) { toast('This area already exists.'); return; }
        a.name = n; draw();
      };
    });
    var find = box.querySelector('#tfaFind'); if (find) find.oninput = function () { S.find = find.value.trim(); filterRows(); };
    var show = box.querySelector('#tfaShow'); if (show) show.onchange = function () { S.show = show.value; filterRows(); };
    var fh = box.querySelector('#tfaFillHere'); if (fh) fh.onclick = function () {
      var a = curArea(); if (!a) return; var n = 0;
      S.lines.forEach(function (l) { if (!rowVisible(l)) return; var r = l.total - assigned(l.fid); if (r > 0) { setQty(l.fid, a.id, inArea(l.fid, a.id) + r); n++; } });
      toast(n ? n + ' item(s) put in ' + a.name : 'Nothing left to assign.'); draw();
    };
    var cp = box.querySelector('#tfaCopy'); if (cp) cp.onchange = function () {
      var a = curArea(), from = cp.value; if (!a || !from) return; var n = 0, short = 0;
      S.lines.forEach(function (l) { var want = inArea(l.fid, from); if (!want || inArea(l.fid, a.id) >= want) return; var got = setQtySilent(l.fid, a.id, want); n++; if (got < want) short++; });
      var src = (S.list.find(function (x) { return x.id === from; }) || {}).name || '';
      toast(n ? 'Copied ' + n + ' item(s) from ' + src + (short ? ' · ' + short + ' could not be copied in full (not enough booked)' : '') : 'Nothing to copy from ' + src + '.');
      draw();
    };
    var q = box.querySelector('#tfaQuick'); if (q) q.onchange = function () { S.quick = q.value; };
    var all = box.querySelector('#tfaFillAll'); if (all) all.onclick = function () { S.lines.forEach(fillRest); draw(); };
    wireFill(box);
    var save = box.querySelector('#tfaSave'); if (save) save.onclick = function () { saveAreas(save); };
  }
  function fillRest(l) {
    if (!S.quick) return; var r = l.total - assigned(l.fid); if (r <= 0) return;
    S.alloc[l.fid] = S.alloc[l.fid] || {}; S.alloc[l.fid][S.quick] = (Number(S.alloc[l.fid][S.quick]) || 0) + r;
  }
  function wireFill(scope) {
    scope.querySelectorAll('.tfa-fill').forEach(function (b) { b.onclick = function () { var l = S.lines.find(function (x) { return x.fid === b.dataset.fid; }); if (l) { fillRest(l); draw(); } }; });
  }

  async function saveAreas(btn) {
    var over = S.lines.filter(function (l) { return assigned(l.fid) > l.total; });
    if (over.length) { toast('Too many pieces assigned for ' + over.map(function (l) { return l.code || l.desc; }).join(', ') + '. Lower the area quantities to the booked total.'); return; }
    var p = proj(S.id); if (!p) return;
    // keep only items that are still booked and areas that still exist
    var ids = {}; S.list.forEach(function (a) { a.name = String(a.name || '').trim() || 'Area'; ids[a.id] = 1; });
    var alloc = {}; S.lines.forEach(function (l) { var al = S.alloc[l.fid] || {}, o = {}; Object.keys(al).forEach(function (k) { if (ids[k] && Number(al[k]) > 0) o[k] = Number(al[k]); }); if (Object.keys(o).length) alloc[l.fid] = o; });
    var areas = { list: S.list, alloc: alloc, updated_at: new Date().toISOString() };
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      var fresh = await sb.from('projects').select('project_details').eq('id', S.id).single(); if (fresh.error) throw fresh.error;
      var d = Object.assign({}, (fresh.data && fresh.data.project_details) || {}, { areas: areas });
      var r = await sb.from('projects').update({ project_details: d }).eq('id', S.id).select('*').single(); if (r.error) throw r.error;
      projects = projects.map(function (x) { return x.id === S.id ? r.data : x; });
      S.alloc = alloc; toast('Areas saved.');
      draw();
    } catch (e) { console.error('Areas save failed', e); toast('Areas were not saved: ' + (e.message || String(e))); btn.disabled = false; btn.textContent = 'Save areas'; }
  }

  // ---------- keep the areas when a booking of the project is saved again ----------
  function wrapSave() {
    if (typeof saveBooking !== 'function' || saveBooking.__tfa) return;
    var base = saveBooking;
    var w = async function () {
      var pid = ($('projectSelect') || {}).value || '', before = pid ? details(proj(pid)).areas : null;
      var out = await base.apply(this, arguments);
      try {
        if (before && pid) {
          var q = await sb.from('projects').select('project_details').eq('id', pid).single();
          var d = (q.data && q.data.project_details) || {};
          if (!q.error && !d.areas) {
            var r = await sb.from('projects').update({ project_details: Object.assign({}, d, { areas: before }) }).eq('id', pid).select('*').single();
            if (!r.error) projects = projects.map(function (x) { return x.id === pid ? r.data : x; });
          }
        }
      } catch (e) { console.warn('Areas not carried over', e); }
      return out;
    };
    w.__tfa = true; saveBooking = w;
  }

  // ---------- Excel delivery form ----------
  // Furniture and additional items go into one list: by area when the project has areas,
  // otherwise by category with the additional items in their own section at the end.
  function wrapExport() {
    var base = window.tfBuildDeliveryOrder;
    if (typeof base !== 'function' || base.__tfa) return;
    var w = async function (ctx) {
      var pid = ctx && ctx.project && ctx.project.id, prepared;
      try {
        var a = ctx.project.project_details && ctx.project.project_details.areas;
        var hasAreas = !!(a && Array.isArray(a.list) && a.list.length);
        var extras = pid ? await extraLines(pid) : [];
        var its = (ctx.items || []).slice(), cs = (ctx.cats || []).slice(), ph = Object.assign({}, ctx.photos || {}), pp = Object.assign({}, ctx.photoPaths || {}), out = [];
        var addExtra = function (x, catId, key, q) {
          var fid = x.fid + '|' + key;
          its.push({ id: fid, category_id: catId, item_code: x.code, unit: String(x.unit || '').toUpperCase(), notes: x.remark });
          if (x.url) ph[fid] = x.url;
          out.push({ furniture_id: fid, item_code: x.code, description: x.desc, quantity: q });
        };
        if (!hasAreas) {
          out = (ctx.lines || []).slice();
          cs.push({ id: 'tfa-cat-extra', name: 'GENERAL ITEMS' });
          extras.forEach(function (x) { if (x.total) addExtra(x, 'tfa-cat-extra', 'all', x.total); });
          prepared = Object.assign({}, ctx, { lines: out, items: its, cats: cs, photos: ph, photoPaths: pp, groupLast: ['GENERAL ITEMS'] });
        } else {
          var merged = new Map();
          (ctx.lines || []).forEach(function (l) {
            var m = merged.get(l.furniture_id);
            if (!m) { m = Object.assign({}, l, { quantity: 0 }); merged.set(l.furniture_id, m); }
            m.quantity += Number(l.quantity) || 0;
          });
          a.list.forEach(function (ar, i) { cs.push({ id: 'tfa-cat-' + ar.id, name: (i + 1) + '- ' + String(ar.name || 'Area') }); });
          cs.push({ id: 'tfa-cat-rest', name: 'NOT ASSIGNED TO AN AREA' }, { id: 'tfa-cat-extra', name: 'GENERAL ITEMS' });
          var put = function (l, catId, key, q) {
            var it = (ctx.items || []).find(function (x) { return x.id === l.furniture_id; }) || {};
            var fid = l.furniture_id + '|' + key;
            its.push(Object.assign({}, it, { id: fid, category_id: catId }));
            if (ph[l.furniture_id]) ph[fid] = ph[l.furniture_id];
            if (pp[l.furniture_id]) pp[fid] = pp[l.furniture_id];
            out.push(Object.assign({}, l, { furniture_id: fid, quantity: q }));
          };
          merged.forEach(function (l, fid) {
            var s = split(l.quantity, (a.alloc || {})[fid], a.list);
            s.parts.forEach(function (pt) { if (pt.qty) put(l, 'tfa-cat-' + pt.area.id, pt.area.id, pt.qty); });
            if (s.left) put(l, 'tfa-cat-extra', 'gen', s.left);
          });
          extras.forEach(function (x) {
            var s = split(x.total, (a.alloc || {})[x.fid], a.list);
            s.parts.forEach(function (pt) { if (pt.qty) addExtra(x, 'tfa-cat-' + pt.area.id, pt.area.id, pt.qty); });
            if (s.left) addExtra(x, 'tfa-cat-extra', 'all', s.left);
          });
          prepared = Object.assign({}, ctx, { lines: out, items: its, cats: cs, photos: ph, photoPaths: pp, groupLast: ['NOT ASSIGNED TO AN AREA', 'GENERAL ITEMS'] });
        }
      } catch (e) { console.warn('Area/additional grouping skipped', e); return base.apply(this, arguments); }
      // Next to the reference at the top of the form: who made the last change to this project, and when.
      try {
        var lc = pid ? await sb.rpc('project_change_history', { p_project_id: pid, p_limit: 1 }) : null;
        var lx = lc && !lc.error && lc.data && lc.data[0];
        if (lx) {
          var ld = new Date(lx.changed_at), lw = isNaN(ld) ? '' : ld.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' ' + ld.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
          var lp = prepared.project || {}, lr = lp.delivery_list_reference || lp.project_reference || lp.delivery_reference || '';
          prepared = Object.assign({}, prepared, { project: Object.assign({}, lp, { delivery_list_reference: lr + '      LAST CHANGE: ' + lx.changed_by + ' · ' + lw }) });
        }
      } catch (e) { console.warn('Last change not added to the form', e); }
      var result = await base.call(this, prepared);
      // The additional items are already in the list: stop the older step from adding them a second time.
      window.__tfaSkipExtras = { pid: pid, at: Date.now() };
      return result;
    };
    w.__tfa = true; window.tfBuildDeliveryOrder = w;
  }
  function wrapExtrasLoader() {
    var base = window.tfLoadExtraItems;
    if (typeof base !== 'function' || base.__tfa) return;
    var w = function (pid) {
      var k = window.__tfaSkipExtras;
      if (k && k.pid === pid && Date.now() - k.at < 5000) { window.__tfaSkipExtras = null; return Promise.resolve([]); }
      return base.apply(this, arguments);
    };
    w.__tfa = true; window.tfLoadExtraItems = w;
  }

  // ---------- Details window: "By item" / "By area" ----------
  function detailsViews() {
    var box = document.querySelector('#modalRoot .modalbox'); if (!box || box.querySelector('.tfa-dv')) return;
    var h = box.querySelector('h2'); if (!h || !/^Project details/.test(h.textContent || '')) return;
    var exp = box.querySelector('button[onclick*="exportProjectOrder"]'); if (!exp) return;
    var m = (exp.getAttribute('onclick') || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); if (!m) return;
    var id = m[0], scroll = box.querySelector('div[style*="max-height:60vh"]'); if (!scroll) return;
    scroll.querySelectorAll('h3').forEach(function (x) { x.innerHTML = x.innerHTML.replace(/^Additional items/, 'General items'); });
    var byItem = scroll.innerHTML;
    var bar = document.createElement('div'); bar.className = 'row tfa-dv'; bar.style.cssText = 'gap:6px;margin:8px 0';
    bar.innerHTML = '<button type="button" class="primary" data-v="item">By item</button><button type="button" data-v="area">By area</button>';
    scroll.parentNode.insertBefore(bar, scroll);
    bar.querySelectorAll('button').forEach(function (b) {
      b.onclick = async function () {
        bar.querySelectorAll('button').forEach(function (x) { x.classList.toggle('primary', x === b); });
        if (b.dataset.v === 'item') { scroll.innerHTML = byItem; return; }
        var p = proj(id), a = readAreas(p);
        if (!a.list.length) { scroll.innerHTML = '<div class="empty">This project is not split by area yet. Use the <b>Areas</b> button to add areas.</div>'; return; }
        scroll.innerHTML = '<div class="empty">Loading…</div>';
        var lines = projectLines(id).concat(await extraLines(id));
        scroll.innerHTML = areaHtml(groupsFor(lines, a.alloc, a.list));
      };
    });
  }

  // ---------- Edit Project Information: DD/MM/YYYY box + calendar button, like the new-project form ----------
  function editDates() {
    var box = document.querySelector('#modalRoot .modalbox'); if (!box) return;
    var h = box.querySelector('h2'); if (!h || !/^Edit Project Information/.test(h.textContent || '')) return;
    box.querySelectorAll('input[type="date"][id^="tfEdit_"]').forEach(function (hidden) {
      if (hidden.dataset.tfaDate) return; hidden.dataset.tfaDate = '1';
      function show(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
      function parse(t) { var m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(t || '').trim()); if (!m) return null; var d = new Date(+m[3], +m[2] - 1, +m[1]); if (d.getFullYear() !== +m[3] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return null; return m[3] + '-' + m[2] + '-' + m[1]; }
      var wrap = document.createElement('span'); wrap.className = 'tf-date-control';
      var text = document.createElement('input'); text.type = 'text'; text.inputMode = 'numeric'; text.autocomplete = 'off'; text.placeholder = 'DD/MM/YYYY'; text.value = show(hidden.value);
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tf-date-calendar'; btn.textContent = '▦'; btn.setAttribute('aria-label', 'Open calendar');
      hidden.parentNode.insertBefore(wrap, hidden); wrap.appendChild(text); wrap.appendChild(btn); wrap.appendChild(hidden);
      hidden.classList.add('tf-native-date-picker'); hidden.tabIndex = -1; hidden.style.display = '';
      btn.onclick = function () { try { if (typeof hidden.showPicker === 'function') hidden.showPicker(); else { hidden.focus(); hidden.click(); } } catch (e) { hidden.focus(); hidden.click(); } };
      hidden.addEventListener('change', function () { text.value = show(hidden.value); text.classList.remove('tf-date-invalid'); });
      text.addEventListener('input', function () { var v = text.value.trim(), iso = parse(v); text.classList.remove('tf-date-invalid'); if (!v) hidden.value = ''; else if (iso) hidden.value = iso; });
      text.addEventListener('blur', function () { var v = text.value.trim(); if (!v) { hidden.value = ''; return; } var iso = parse(v); if (!iso) { text.classList.add('tf-date-invalid'); toast('Enter a valid date in DD/MM/YYYY format.'); return; } hidden.value = iso; text.value = show(iso); });
    });
  }

  // ---------- buttons: Projects list rows + Project details window ----------
  function rowButtons() {
    var host = document.getElementById('projectsTable'); if (!host) return;
    host.querySelectorAll('tbody tr').forEach(function (tr) {
      if (tr.querySelector('.tfa-btn')) return;
      var btn = tr.querySelector('button[onclick*="loadProject"]'); if (!btn) return;
      var m = (btn.getAttribute('onclick') || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); if (!m) return;
      var id = m[0], p = proj(id), n = p ? readAreas(p).list.length : 0;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tfa-btn'; b.textContent = n ? 'Areas (' + n + ')' : 'Areas';
      b.title = 'Split this project\'s furniture by area'; b.onclick = function () { window.tfOpenAreas(id); };
      var row = btn.parentNode; row.insertBefore(b, btn);
    });
  }
  function detailsButton() {
    var box = document.querySelector('#modalRoot .modalbox'); if (!box || box.querySelector('.tfa-btn2')) return;
    var h = box.querySelector('h2'); if (!h || !/^Project details/.test(h.textContent || '')) return;
    var exp = box.querySelector('button[onclick*="exportProjectOrder"]'); if (!exp) return;
    var m = (exp.getAttribute('onclick') || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/); if (!m) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tfa-btn2'; b.textContent = 'Areas';
    b.onclick = function () { window.tfOpenAreas(m[0]); }; exp.parentNode.insertBefore(b, exp);
  }
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wrapSave(); wrapExport(); wrapExtrasLoader(); rowButtons(); detailsButton(); detailsViews(); editDates(); } catch (e) { console.warn('Areas UI', e); } }, 60); })
    .observe(document.documentElement, { childList: true, subtree: true });
  wrapSave(); wrapExport(); wrapExtrasLoader();
  var tries = 0, iv = setInterval(function () { try { wrapSave(); wrapExport(); wrapExtrasLoader(); } catch (e) {} if (++tries > 60) clearInterval(iv); }, 500);
})();
