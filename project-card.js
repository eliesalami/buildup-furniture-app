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
  // Step 2: buttons. Archive stays in More Info only; small - qty + box next to Add to Selection.
  function buttons(card) {
    var arch = card.querySelector('button[onclick^="deleteFurnitureItem("]');
    if (arch) arch.classList.add('tfc-hide');
    var moreBtn = card.querySelector('button[onclick^="moreInfo("]');
    if (moreBtn && moreBtn.parentElement) moreBtn.parentElement.classList.add('tfc-btns');
    var d = card.querySelector('.desc'); if (d && !d.title) d.title = d.textContent.trim();
    var input = card.querySelector('input[id^="qty-"]'); if (!input) return;
    var field = input.closest('.field');
    var pickBtn = card.querySelector('button[onclick^="pick("]');
    if (!field || !pickBtn || card.querySelector('.tfc-add')) return;
    var bar = document.createElement('div'); bar.className = 'tfc-add';
    var step = document.createElement('div'); step.className = 'tfc-step';
    var minus = document.createElement('button'); minus.type = 'button'; minus.textContent = '−'; minus.setAttribute('aria-label', 'Less');
    var plus = document.createElement('button'); plus.type = 'button'; plus.textContent = '+'; plus.setAttribute('aria-label', 'More');
    function clamp(v) { var mx = num(input.max) || 1; v = Math.round(num(v)); return Math.min(mx, Math.max(1, v || 1)); }
    minus.onclick = function () { input.value = clamp(num(input.value) - 1); };
    plus.onclick = function () { input.value = clamp(num(input.value) + 1); };
    input.addEventListener('change', function () { input.value = clamp(input.value); });
    input.setAttribute('inputmode', 'numeric');
    input.setAttribute('aria-label', 'Quantity');
    var on = pickBtn.disabled || /Remove/.test(pickBtn.textContent);
    minus.disabled = plus.disabled = input.disabled = pickBtn.disabled;
    step.appendChild(minus); step.appendChild(input); step.appendChild(plus);
    bar.appendChild(step); bar.appendChild(pickBtn);
    field.remove();
    var body = card.querySelector('.body') || card; body.appendChild(bar);
    if (on && /Remove/.test(pickBtn.textContent)) step.classList.add('tfc-sel');
  }
  function run() {
    var host = document.getElementById('items'); if (!host) return;
    host.querySelectorAll('article.item button[onclick^="moreInfo("]').forEach(function (more) {
      var card = more.closest('article.item'); if (!card) return;
      var m = more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/); if (!m) return;
      var i = item(m[1]); if (i) { paintCard(card, i); buttons(card); }
    });
    requestAnimationFrame(fit);
  }
  // If 'Add to Selection' does not fit (very narrow cards), show 'Add' / 'Remove' instead.
  function fit() {
    document.querySelectorAll('#items .tfc-add>button').forEach(function (b) {
      var cur = b.textContent;
      var full = (cur === 'Add' || cur === 'Remove') && b.dataset.full ? b.dataset.full : cur;
      if (cur === 'Remove' && !/Remove/.test(full)) full = cur;
      if (cur === 'Add' && /Remove/.test(full)) full = cur;
      b.dataset.full = full;
      var want = b.clientWidth && b.clientWidth < 130 ? (/Remove/.test(full) ? 'Remove' : 'Add') : full;
      if (want !== full && b.title !== full) b.title = full;
      if (cur !== want) b.textContent = want;
    });
  }
  window.addEventListener('resize', function () { requestAnimationFrame(fit); });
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
    '#items.size-small .tfc .tfc-dim,#items.size-small .tfc .tfc-tot{display:none}' +
    '#items .tfc-add{display:flex;align-items:center;gap:8px;margin-top:8px}' +
    '#items .tfc-add>button{flex:1;min-width:0;white-space:nowrap}' +
    '#items .tfc-step{display:flex;align-items:center;border:1px solid rgba(255,255,255,.18);border-radius:10px;overflow:hidden;flex:0 0 auto}' +
    '#items .tfc-step button{color:#f4f4f4 !important;min-width:32px;padding:6px 0 !important;border:0 !important;border-radius:0 !important;background:transparent !important;font-size:16px;line-height:1;box-shadow:none !important}' +
    '#items .tfc-step input{width:44px !important;min-width:0 !important;text-align:center;border:0 !important;border-left:1px solid rgba(255,255,255,.12) !important;border-right:1px solid rgba(255,255,255,.12) !important;border-radius:0 !important;padding:6px 2px !important;background:transparent !important;color:#f4f4f4 !important;-webkit-text-fill-color:#f4f4f4;font-size:14px;font-weight:600;-moz-appearance:textfield}' +
    '#items .tfc-step input::-webkit-outer-spin-button,#items .tfc-step input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}' +
    '#items .tfc-step.tfc-sel{opacity:.6}' +
    '#items.size-small .tfc-add{flex-wrap:wrap;gap:4px}#items.size-small .tfc-step button{min-width:24px}#items.size-small .tfc-step input{width:32px !important}' +
    /* Step 3: layout */
    '#items article.item.tfc{display:flex !important;flex-direction:column}' +
    '#items article.item.tfc .photo{height:auto !important;aspect-ratio:4/3 !important;background:#fff !important;flex:0 0 auto}' +
    '#items article.item.tfc .photo img{object-fit:contain !important;width:100%;height:100%}' +
    '#items article.item.tfc .body{flex:1 1 auto;display:flex;flex-direction:column;padding:10px 12px !important}' +
    '#items article.item.tfc .desc{min-height:0 !important;margin:3px 0 0 !important;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}' +
    '#items article.item.tfc .tfw-loc{margin-top:3px !important}' +
    '#items article.item.tfc .tfc-stock{margin-top:5px !important}' +
    '#items article.item.tfc .tfc-btns{margin-top:auto !important;padding-top:8px}' +
    '#items article.item.tfc .tfc-add{margin-top:6px}' +
    '#items.size-small article.item.tfc .body{padding:6px 7px !important}' +
    '#items article.item.tfc .photo{width:100%;overflow:hidden !important;min-height:0 !important;contain:size;position:relative}' +
    '#items article.item.tfc .photo img{max-height:100%}' +
    '#items .tfc-add{gap:6px}#items .tfc-add>button{font-size:13px !important;padding:8px 8px !important;letter-spacing:0;overflow:hidden;text-overflow:ellipsis}' +
    '#items .tfc-step button{min-width:26px}#items .tfc-step input{width:34px !important}' +
    '@media (max-width:600px){#items .tfc-add{flex-wrap:wrap}#items .tfc-step{flex:1 1 100%;justify-content:space-between}#items .tfc-step input{flex:1 1 auto;width:auto !important}#items .tfc-step button{min-width:40px}#items .tfc-add>button{flex:1 1 100%}}';
  document.head.appendChild(css);
  var t = null;
  function soon(muts) {
    // new cards: give them their layout straight away (before the screen is drawn), so the old layout never flashes
    if (muts && muts.some && muts.some(function (m) { return Array.prototype.some.call(m.addedNodes || [], function (n) { return n.nodeType === 1 && (n.matches && n.matches('article.item:not(.tfc)') || (n.querySelector && n.querySelector('article.item:not(.tfc)'))); }); })) { run(); return; }
    if (t) return; t = setTimeout(function () { t = null; run(); }, 60);
  }
  function start() {
    var host = document.getElementById('items');
    if (!host) { setTimeout(start, 400); return; }
    new MutationObserver(soon).observe(host, { childList: true, subtree: true });
    ['startDate', 'endDate'].forEach(function (id) { var el = document.getElementById(id); if (el) el.addEventListener('change', function () { soon(); }); });
    run();
  }
  window.tfCardRun = run;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
