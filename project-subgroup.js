/* Sub-group filter for the catalogue.
   Adds a "Sub-group" box next to Category. It lists the sub-groups of the chosen category
   with item counts, and hides cards from other sub-groups. Clicking the orange sub-group
   label on a card applies that filter. */
(function () {
  'use strict';
  if (window.__tfSubgroup) return; window.__tfSubgroup = true;
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  function $(id) { return document.getElementById(id); }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cf(i) { var c = i && i.custom_fields; if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = {}; } } return c || {}; }
  function subOf(i) { var c = cf(i); return String(c.sub_group || c['SUB-GROUP'] || '').trim(); }
  function key(s) { return String(s || '').trim().toLowerCase(); }

  var lastCat = null, wanted = '';

  function ensureField() {
    var sel = $('tfSub'); if (sel) return sel;
    var cat = $('category'); if (!cat) return null;
    var field = cat.closest('.field'); if (!field) return null;
    var f = document.createElement('div'); f.className = 'field'; f.id = 'tfSubField';
    f.innerHTML = '<label for="tfSub">Sub-group</label><select id="tfSub" disabled title="Choose a category first"><option value="">All</option></select>';
    field.parentNode.insertBefore(f, field.nextSibling);
    sel = f.querySelector('select');
    sel.addEventListener('change', function () { wanted = sel.value; render(); });
    var clr = $('clear'); if (clr) clr.addEventListener('click', function () { wanted = ''; sel.value = ''; });
    return sel;
  }

  function options(sel, cat) {
    var list = g('items') || [], counts = {}, names = {};
    if (cat && cat !== '__uncategorised__') {
      list.forEach(function (i) {
        if (String(i.category_id) !== String(cat)) return;
        var s = subOf(i); if (!s) return; var k = key(s);
        counts[k] = (counts[k] || 0) + 1; if (!names[k]) names[k] = s;
      });
    }
    var ks = Object.keys(counts).sort(function (a, b) { return names[a].localeCompare(names[b], undefined, { numeric: true }); });
    if (wanted && !counts[wanted]) wanted = '';
    var sig = cat + '|' + ks.map(function (k) { return k + ':' + counts[k]; }).join(',');
    if (sel.dataset.sig !== sig) {
      sel.dataset.sig = sig;
      sel.innerHTML = '<option value="">' + (ks.length ? 'All (' + ks.length + ')' : 'All') + '</option>' +
        ks.map(function (k) { return '<option value="' + E(k) + '">' + E(names[k]) + ' (' + counts[k] + ')</option>'; }).join('');
    }
    sel.disabled = !ks.length;
    sel.title = !cat ? 'Choose a category first' : (ks.length ? 'Show one sub-group of this category' : 'This category has no sub-groups');
    if (sel.value !== wanted) sel.value = wanted;
  }

  function apply() {
    var sel = ensureField(); if (!sel) return;
    var cat = ($('category') || {}).value || '';
    if (lastCat !== null && cat !== lastCat) wanted = '';
    lastCat = cat;
    options(sel, cat);
    if (!wanted) return;
    var host = $('items'); if (!host) return;
    var list = g('items') || [], byId = {};
    list.forEach(function (i) { byId[String(i.id)] = i; });
    var keep = [];
    Array.prototype.slice.call(host.querySelectorAll(':scope > .item')).forEach(function (card) {
      var b = card.querySelector('button[onclick^="moreInfo("]'), m = b && /moreInfo\('([^']+)'\)/.exec(b.getAttribute('onclick'));
      var it = m && byId[m[1]];
      if (it && key(subOf(it)) === wanted) keep.push(card);
    });
    host.replaceChildren.apply(host, keep);
    if (!keep.length) host.innerHTML = '<div class="empty">No items in this sub-group match these filters.</div>';
    var count = $('resultCount'); if (count) count.textContent = keep.length + ' items';
  }

  function render() { try { g('renderItems')(); } catch (e) { apply(); } }

  // Run after every catalogue render (all the other filters run first).
  var base = g('renderItems');
  if (typeof base === 'function') {
    var wrapped = function () { var r = base.apply(this, arguments); try { apply(); } catch (e) { console.warn('Sub-group filter', e); } return r; };
    try { renderItems = wrapped; } catch (e) { window.renderItems = wrapped; }
  }

  // Click the orange sub-group label on a card to show that sub-group.
  document.addEventListener('click', function (e) {
    var tag = e.target.closest && e.target.closest('#items .tfc-sub'); if (!tag) return;
    var card = tag.closest('.item'), b = card && card.querySelector('button[onclick^="moreInfo("]');
    var m = b && /moreInfo\('([^']+)'\)/.exec(b.getAttribute('onclick')); if (!m) return;
    var it = (g('items') || []).find(function (x) { return String(x.id) === m[1]; });
    var s = it && subOf(it); if (!s) return;
    e.preventDefault(); e.stopPropagation();
    var cat = $('category');
    if (cat && String(cat.value) !== String(it.category_id)) { cat.value = String(it.category_id); lastCat = cat.value; }
    wanted = key(s);
    render();
    var top = $('tfSubField'); if (top && top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, true);

  var css = document.createElement('style');
  css.textContent = '#items .tfc-sub{cursor:pointer}#items .tfc-sub:hover{text-decoration:underline}#tfSub:disabled{opacity:.55}';
  document.head.appendChild(css);
  if (document.readyState !== 'loading') { try { apply(); } catch (e) {} }
})();
