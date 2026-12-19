/* Add New Furniture form: extra fields and checks.
   - Item code filled with the next free BU number, required, no duplicates
   - Warehouse for the starting quantity (Dubai / Umm Al Quwain)
   - Sub-group (suggestions from the chosen category), Brand, Model No, Colour */
(function () {
  'use strict';
  if (window.__tfAddForm) return; window.__tfAddForm = true;
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function list() { return g('items') || []; }
  function cf(i) { var c = i && i.custom_fields; if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = {}; } } return c || {}; }
  function norm(c) { return String(c || '').trim().toUpperCase(); }

  function nextCode() {
    var max = 0, width = 4;
    list().forEach(function (i) { var m = /^BU(\d+)$/i.exec(String(i.item_code || '').trim()); if (m) { max = Math.max(max, +m[1]); width = Math.max(width, m[1].length); } });
    return 'BU' + String(max + 1).padStart(width, '0');
  }
  function codeTaken(code) { var c = norm(code); return !!c && list().some(function (i) { return norm(i.item_code) === c; }); }
  function subsFor(catName) {
    var cat = (g('cats') || []).find(function (c) { return String(c.name).trim().toLowerCase() === String(catName || '').trim().toLowerCase(); });
    var seen = {}, out = [];
    list().forEach(function (i) {
      if (cat && String(i.category_id) !== String(cat.id)) return;
      if (!cat) return;
      var s = String(cf(i).sub_group || '').trim(); if (s && !seen[s.toLowerCase()]) { seen[s.toLowerCase()] = 1; out.push(s); }
    });
    return out.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
  }

  function decorate() {
    var f = document.getElementById('addFurnitureForm'); if (!f || f.dataset.tfAdd) return; f.dataset.tfAdd = '1';
    // item code: next free number, required
    var code = f.elements.item_code;
    if (code) {
      code.value = nextCode(); code.required = true; code.style.fontWeight = '700';
      var hint = document.createElement('div'); hint.className = 'muted small'; hint.id = 'tfCodeHint'; hint.style.marginTop = '3px';
      code.parentNode.appendChild(hint);
      var check = function () { var v = code.value.trim(); if (!v) { hint.textContent = 'Item code is required'; hint.style.color = '#e5534b'; } else if (codeTaken(v)) { hint.textContent = v.toUpperCase() + ' already exists – next free: ' + nextCode(); hint.style.color = '#e5534b'; } else { hint.textContent = 'Next free code, you can change it'; hint.style.color = ''; } };
      code.addEventListener('input', check); check();
    }
    // category: a real dropdown (+ New category…), the original box stays for the value
    var catIn = f.elements.category;
    if (catIn && !document.getElementById('tfCatPick')) {
      var names = (g('cats') || []).map(function (c) { return String(c.name || '').trim(); }).filter(Boolean).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
      var cp = document.createElement('select'); cp.id = 'tfCatPick'; cp.required = true;
      cp.innerHTML = '<option value="">– Choose category –</option>' + names.map(function (n) { return '<option value="' + E(n) + '">' + E(n) + '</option>'; }).join('') + '<option value="__new__">＋ New category…</option>';
      catIn.parentNode.insertBefore(cp, catIn);
      catIn.removeAttribute('list'); catIn.placeholder = 'Type the new category'; catIn.style.display = 'none'; catIn.style.marginTop = '6px'; catIn.required = false;
      cp.addEventListener('change', function () {
        var isNew = cp.value === '__new__';
        catIn.style.display = isNew ? '' : 'none'; catIn.required = isNew;
        catIn.value = isNew ? '' : cp.value;
        catIn.dispatchEvent(new Event('input'));
        if (isNew) catIn.focus();
      });
    }
    // warehouse for the starting quantity
    var qty = f.elements.quantity;
    if (qty) {
      var w = document.createElement('div'); w.className = 'field';
      w.innerHTML = '<label>Warehouse</label><select name="tf_wh"><option value="dubai">Dubai (WH-2 BU Store)</option><option value="uaq">Umm Al Quwain</option></select>';
      var qf = qty.closest('.field'); qf.parentNode.insertBefore(w, qf.nextSibling);
    }
    // sub-group, brand, model no, colour (after the description)
    var name = f.elements.name, nf = name && name.closest('.field');
    if (nf) {
      var row = document.createElement('div'); row.className = 'filters';
      row.innerHTML = '<div class="field"><label>Sub-group</label><select name="tf_sub_pick" id="tfSubPick"></select><input name="tf_sub" id="tfSubNew" placeholder="Type the new sub-group" style="display:none;margin-top:6px"></div>' +
        '<div class="field"><label>Brand</label><input name="tf_brand" placeholder="Optional"></div>' +
        '<div class="field"><label>Model No</label><input name="tf_model" placeholder="Optional"></div>' +
        '<div class="field"><label>Colour</label><input name="tf_colour" placeholder="Optional"></div>';
      nf.parentNode.insertBefore(row, nf.nextSibling);
      var cat = f.elements.category, pick = row.querySelector('#tfSubPick'), typed = row.querySelector('#tfSubNew');
      var sync = function () { var isNew = pick.value === '__new__'; typed.style.display = isNew ? '' : 'none'; if (!isNew) typed.value = pick.value; else { typed.value = ''; typed.focus(); } };
      var fill = function () {
        var subs = subsFor(cat && cat.value), keep = pick.value;
        pick.innerHTML = (cat && cat.value.trim() ? '<option value="">' + (subs.length ? '– Choose sub-group (' + subs.length + ') –' : '– No sub-groups yet –') + '</option>' : '<option value="">– Choose the category first –</option>') +
          subs.map(function (x) { return '<option value="' + E(x) + '">' + E(x) + '</option>'; }).join('') + '<option value="__new__">＋ New sub-group…</option>';
        if (keep && (keep === '__new__' || subs.indexOf(keep) >= 0)) pick.value = keep; else { pick.value = ''; typed.value = ''; typed.style.display = 'none'; }
      };
      pick.addEventListener('change', sync);
      if (cat) { cat.addEventListener('input', fill); cat.addEventListener('change', fill); } fill();
    }
  }

  var baseOpen = g('openAddFurniture');
  if (typeof baseOpen === 'function') {
    var open = function () { var r = baseOpen.apply(this, arguments); try { decorate(); } catch (e) { console.warn('Add form', e); } return r; };
    try { openAddFurniture = open; } catch (e) { window.openAddFurniture = open; }
  }

  var baseSubmit = g('submitNewFurniture');
  if (typeof baseSubmit === 'function') {
    var submit = async function () {
      var f = document.getElementById('addFurnitureForm'); if (!f) return baseSubmit.apply(this, arguments);
      var code = (f.elements.item_code && f.elements.item_code.value || '').trim();
      if (!code) { say('Item code is required'); f.elements.item_code && f.elements.item_code.focus(); return; }
      if (codeTaken(code)) { say(code.toUpperCase() + ' already exists. Next free code: ' + nextCode()); f.elements.item_code.focus(); return; }
      f.elements.item_code.value = code.toUpperCase();
      var extra = { sub_group: (f.elements.tf_sub && f.elements.tf_sub.value || '').trim(), BRAND: (f.elements.tf_brand && f.elements.tf_brand.value || '').trim(),
        'MODEL NO': (f.elements.tf_model && f.elements.tf_model.value || '').trim(), COLOUR: (f.elements.tf_colour && f.elements.tf_colour.value || '').trim() };
      var wh = f.elements.tf_wh ? f.elements.tf_wh.value : 'dubai', q = Math.max(0, Math.floor(Number(f.elements.quantity && f.elements.quantity.value) || 0));
      var started = Date.now();
      await baseSubmit.apply(this, arguments);
      var hasExtra = Object.keys(extra).some(function (k) { return extra[k]; });
      if (!hasExtra && !(wh === 'uaq' && q > 0)) return;
      try {
        var sb = g('sb');
        var r = await sb.from('furniture_items').select('id,custom_fields,created_at').eq('item_code', code.toUpperCase()).order('created_at', { ascending: false }).limit(1);
        var it = r.data && r.data[0]; if (!it || Date.parse(it.created_at) < started - 120000) return; // not saved
        var patch = {}, c = Object.assign({}, cf(it));
        Object.keys(extra).forEach(function (k) { if (extra[k]) c[k] = extra[k]; });
        if (hasExtra) patch.custom_fields = c;
        if (wh === 'uaq' && q > 0) patch.uaq_quantity = q;
        var u = await sb.from('furniture_items').update(patch).eq('id', it.id);
        if (u.error) throw u.error;
        try { await g('load')(); } catch (e) {}
      } catch (e) { say('Item saved, but the extra details could not be saved: ' + (e.message || e) + '. Add them with Edit info.'); }
    };
    try { submitNewFurniture = submit; } catch (e) { window.submitNewFurniture = submit; }
  }
})();
