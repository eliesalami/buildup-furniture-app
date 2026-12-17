/* Catalogue card, step 1: sub-group on the code line, size line, clearer stock line.
   Works on the cards the app already draws; nothing about data or saving changes. */
(function () {
  'use strict';
  if (window.__tfCard) return; window.__tfCard = true;
  var E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function item(id) { return (g('items') || []).find(function (x) { return String(x.id) === String(id); }); }
  function cf(i) { return i && i.custom_fields && typeof i.custom_fields === 'object' ? i.custom_fields : {}; }
  function catName(i) { var c = (g('cats') || []).find(function (x) { return x.id === i.category_id; }); return c ? c.name : ''; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function datesSet() { var f = document.getElementById('startDate'), t = document.getElementById('endDate'); return !!(f && t && f.value && t.value && t.value >= f.value); }
  function bookedUpcoming(i) {
    var t = today(), r = 0;
    (g('reservations') || []).forEach(function (x) {
      var fid = x.furniture_id !== undefined ? x.furniture_id : x.item_id;
      if (String(fid) !== String(i.id)) return;
      if ((x.required_until || '9999-12-31') < t) return;
      r += num(x.reserved_quantity);
    });
    return r;
  }
  function stock(i) {
    var q = num(i.quantity), out = Math.min(q, num(i.issue_quantity)), booked, free;
    if (datesSet() && typeof g('available') === 'function') {
      free = num(g('available')(i));
      booked = Math.max(0, q - out - free);
    } else {
      booked = Math.min(Math.max(0, q - out), bookedUpcoming(i));
      free = Math.max(0, q - out - booked);
    }
    return { q: q, out: out, booked: booked, free: free };
  }
  function paintCard(card, i) {
    var sub = String(cf(i).sub_group || cf(i)['SUB-GROUP'] || '').trim(), label = sub || catName(i);
    var s = stock(i), dim = String(i.dimension || '').trim();
    var key = [label, dim, s.q, s.out, s.booked, s.free, datesSet()].join('|');
    if (card.dataset.tfCard === key) return;
    card.dataset.tfCard = key; card.classList.add('tfc');
    var body = card.querySelector('.body'); if (!body) return;
    var code = body.querySelector('.code');
    if (code) {
      var tag = code.querySelector('.tfc-sub');
      if (!tag) { tag = document.createElement('span'); tag.className = 'tfc-sub'; code.appendChild(tag); }
      tag.textContent = label ? ' · ' + label : '';
    }
    var catB = code && code.nextElementSibling && code.nextElementSibling.tagName === 'B' ? code.nextElementSibling : null;
    if (catB) catB.classList.add('tfc-hide');
    var desc = body.querySelector('.desc');
    var dl = body.querySelector('.tfc-dim');
    if (dim) {
      if (!dl) { dl = document.createElement('div'); dl.className = 'tfc-dim'; if (desc) desc.insertAdjacentElement('afterend', dl); }
      dl.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l14-14 4 4-14 14H3v-4z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg> ' + E(dim);
    } else if (dl) dl.remove();
    var pill = body.querySelector('.row .pill');
    var row = pill && pill.parentElement;
    if (row) {
      var html = s.q <= 0
        ? '<span class="tfc-p tfc-out">Out of stock</span>'
        : '<span class="tfc-p tfc-free">' + s.free + ' free</span>' +
          (s.booked > 0 ? '<span class="tfc-p tfc-bk">' + s.booked + ' booked</span>' : '') +
          (s.out > 0 ? '<span class="tfc-p tfc-site">' + s.out + ' on site</span>' : '') +
          '<span class="tfc-tot">' + s.q + ' in store</span>';
      row.classList.add('tfc-stock');
      row.innerHTML = html;
      row.title = datesSet() ? 'Free for the selected project dates' : 'Free = not booked for a current or upcoming project';
    }
  }
  function run() {
    var host = document.getElementById('items'); if (!host) return;
    host.querySelectorAll('article.item button[onclick^="moreInfo("]').forEach(function (more) {
      var card = more.closest('article.item'); if (!card) return;
      var m = more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/); if (!m) return;
      var i = item(m[1]); if (i) paintCard(card, i);
    });
  }
  var css = document.createElement('style');
  css.textContent =
    '#items .tfc .tfc-hide{display:none}' +
    '#items .tfc .tfc-sub{color:inherit;opacity:.75;font-weight:500}' +
    '#items .tfc .tfc-dim{display:flex;align-items:center;gap:5px;margin-top:3px;font-size:12px;opacity:.8}' +
    '#items .tfc .tfc-stock{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin-top:6px}' +
    '#items .tfc .tfc-p{font-size:12px;padding:2px 8px;border-radius:999px;white-space:nowrap}' +
    '#items .tfc .tfc-free{background:rgba(70,170,90,.18);color:#7fd18f}' +
    '#items .tfc .tfc-bk{background:rgba(230,180,60,.18);color:#e7c35a}' +
    '#items .tfc .tfc-site{background:rgba(120,150,230,.18);color:#9db4f0}' +
    '#items .tfc .tfc-out{background:rgba(220,70,70,.18);color:#f08a8a;font-weight:600}' +
    '#items .tfc .tfc-tot{font-size:12px;opacity:.7;white-space:nowrap}' +
    '#items.size-small .tfc .tfc-dim,#items.size-small .tfc .tfc-tot{display:none}';
  document.head.appendChild(css);
  var t = null;
  function soon() { if (t) return; t = setTimeout(function () { t = null; run(); }, 60); }
  function start() {
    var host = document.getElementById('items');
    if (!host) { setTimeout(start, 400); return; }
    new MutationObserver(soon).observe(host, { childList: true, subtree: true });
    ['startDate', 'endDate'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('change', soon); });
    run();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
