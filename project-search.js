/* Catalogue search also looks in the item information and in the projects where the item was used. */
(function () {
  'use strict';
  var E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var usage = [], usageFor = null, idx = null, idxKey = [];

  function g(name) { // read the app's own lists
    try {
      switch (name) {
        case 'items': return items; case 'bookings': return bookings; case 'lines': return lines;
        case 'projects': return projects; case 'cats': return cats; case 'user': return user;
      }
    } catch (e) {} return undefined;
  }
  function loadUsage() {
    var it = g('items'); if (!Array.isArray(it) || !g('user') || usageFor === it) return;
    usageFor = it;
    sb.from('furniture_usage_history').select('furniture_id,project_name').then(function (r) {
      if (r.error) { console.warn('Search: reuse history', r.error.message); return; }
      usage = r.data || []; idx = null;
      var q = document.getElementById('search');
      if (q && q.value.trim() && typeof renderItems === 'function') { try { renderItems(); } catch (e) {} }
    });
  }

  // furniture id -> { info: text, projects: [names] }
  function build() {
    var it = g('items') || [], bk = g('bookings') || [], ln = g('lines') || [], pj = g('projects') || [];
    var key = [it, bk, ln, pj, usage];
    if (idx && key.every(function (k, n) { return k === idxKey[n]; })) return idx;
    idxKey = key; idx = {};
    var bById = {}, pById = {};
    bk.forEach(function (b) { bById[b.id] = b; });
    pj.forEach(function (p) { pById[p.id] = p; });
    function add(fid, words, label) {
      var e = idx[fid] || (idx[fid] = { text: '', projects: [], terms: {} });
      e.text += ' ' + words.filter(Boolean).join(' ');
      if (label) { if (e.projects.indexOf(label) < 0) e.projects.push(label); e.terms[label] = ((e.terms[label] || '') + ' ' + words.filter(Boolean).join(' ')).toLowerCase(); }
    }
    ln.forEach(function (l) {
      var b = bById[l.booking_id]; if (!b || b.status === 'cancelled') return;
      var p = pById[b.project_id] || {};
      var name = p.project_name || b.project_name;
      add(l.furniture_id, [name, b.project_name, p.project_code, b.project_code, p.client_name, b.customer], name);
    });
    usage.forEach(function (u) { add(u.furniture_id, [u.project_name], u.project_name); });
    return idx;
  }
  function info(i) {
    var extra = '';
    if (i.custom_fields && typeof i.custom_fields === 'object') {
      extra = Object.keys(i.custom_fields).filter(function (k) { return !(window.tfHiddenField && window.tfHiddenField(k)); }).map(function (k) { var v = i.custom_fields[k]; return v == null ? '' : k + ' ' + (typeof v === 'object' ? JSON.stringify(v) : v); }).join(' ');
    }
    return [i.notes, i.purchase_project, i.purchase_detail, i.dimension, extra].filter(Boolean).join(' ');
  }

  window.tfSearchExtra = function (i) {
    loadUsage();
    var e = build()[i.id];
    return info(i) + ' ' + (e ? e.text : '');
  };

  // Show why an item was found when it matched on a project or on its information.
  function basic(i) {
    var c = (g('cats') || []).find(function (x) { return String(x.id) === String(i.category_id); });
    return [i.item_code, i.name, i.description, i.shelf_location, c && c.name].join(' ').toLowerCase();
  }
  function notes() {
    var host = document.getElementById('items'), qEl = document.getElementById('search'); if (!host || !qEl) return;
    var q = qEl.value.trim().toLowerCase();
    host.querySelectorAll('.tfq-hit').forEach(function (n) { if (!q || n.dataset.q !== q) n.remove(); });
    if (!q) return;
    var it = g('items') || [], ix = build();
    host.querySelectorAll('article.item button[onclick^="moreInfo("]').forEach(function (more) {
      var card = more.closest('article.item'); if (!card || card.querySelector('.tfq-hit')) return;
      var m = more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/); if (!m) return;
      var i = it.find(function (x) { return x.id === m[1]; }); if (!i || basic(i).indexOf(q) >= 0) return;
      var e = ix[i.id], hits = e ? e.projects.filter(function (p) { return (e.terms[p] || '').indexOf(q) >= 0; }) : [];
      var txt;
      if (hits.length) txt = 'Used in: <b>' + hits.slice(0, 2).map(E).join('</b>, <b>') + '</b>' + (hits.length > 2 ? ' +' + (hits.length - 2) + ' more' : '');
      else if (info(i).toLowerCase().indexOf(q) >= 0) txt = 'Found in the item information';
      else if (e && e.text.toLowerCase().indexOf(q) >= 0) txt = 'Found in a project it was used in';
      else return;
      var d = document.createElement('div'); d.className = 'tfq-hit'; d.dataset.q = q; d.innerHTML = txt;
      var desc = card.querySelector('.desc'); if (desc) desc.insertAdjacentElement('afterend', d); else card.querySelector('.body') && card.querySelector('.body').appendChild(d);
    });
  }
  var busy = false, obsOn = false;
  function watch() {
    var host = document.getElementById('items'), qEl = document.getElementById('search');
    if (!host || !qEl) return false; if (obsOn) return true; obsOn = true;
    qEl.placeholder = 'Search code, name, info or project…';
    new MutationObserver(function () { if (busy) return; busy = true; try { notes(); } finally { busy = false; } }).observe(host, { childList: true, subtree: true });
    notes(); return true;
  }

  var css = document.createElement('style');
  css.textContent = '.tfq-hit{margin-top:6px;font-size:12px;color:#ff9a6b;background:rgba(255,73,0,.1);border-radius:6px;padding:4px 8px;line-height:1.35}.tfq-hit b{color:#ffb38f}';
  document.head.appendChild(css);
  var tries = 0, iv = setInterval(function () { if (watch() || ++tries > 600) clearInterval(iv); }, 100);
})();
