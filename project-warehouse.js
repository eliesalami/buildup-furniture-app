/* Two warehouses: Dubai (main, default) and Umm Al Quwain.
   Each item: quantity = total, uaq_quantity = pieces in UAQ, Dubai = total - UAQ.
   Catalogue filter (All / Dubai / UAQ), location on each card, Warehouse box + "Move" window in More Info. */
(function () {
  'use strict';
  var E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var W = 'all'; try { W = localStorage.getItem('tfWh') || 'all'; } catch (e) {}
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function boss() { try { return role === 'owner' || role === 'manager'; } catch (e) { return false; } }
  function list() { try { return Array.isArray(items) ? items : []; } catch (e) { return []; } }
  function item(id) { return list().find(function (x) { return x.id === id; }) || null; }
  function split(i) { var t = Math.max(0, Number(i.quantity) || 0), u = Math.min(t, Math.max(0, Number(i.uaq_quantity) || 0)); return { total: t, uaq: u, dxb: t - u }; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function refresh() { try { renderItems(); } catch (e) {} }

  // ---------- catalogue filter ----------
  window.tfWhFilter = function (i) {
    if (W === 'all') return true;
    var s = split(i);
    return W === 'uaq' ? s.uaq > 0 : (s.dxb > 0 || s.total === 0);
  };
  function counts() {
    var d = 0, u = 0; list().forEach(function (i) { var s = split(i); if (s.dxb > 0 || s.total === 0) d++; if (s.uaq > 0) u++; });
    return { all: list().length, dubai: d, uaq: u };
  }
  function bar() {
    var search = document.getElementById('search'); if (!search) return;
    var box = search.closest('.filters'); if (!box) return;
    var el = document.getElementById('tfWhField');
    if (!el) {
      el = document.createElement('div'); el.id = 'tfWhField'; el.className = 'field';
      el.innerHTML = '<label>Warehouse</label><div class="tfw-btns" id="tfWhBtns" role="group" aria-label="Warehouse"></div>';
      el.addEventListener('click', function (e) {
        var bt = e.target.closest('button[data-w]'); if (!bt) return;
        W = bt.dataset.w; try { localStorage.setItem('tfWh', W); } catch (x) {}
        refresh(); paint(); try { if (window.tfScrollTop) window.tfScrollTop(); } catch (x) {}
      });
    }
    var size = document.getElementById('tf-display-size-field');
    if (size && size.parentNode === box) { if (size.nextSibling !== el) box.insertBefore(el, size.nextSibling); }
    else if (el.parentNode !== box || box.lastElementChild !== el) box.appendChild(el);
    paint();
  }
  function paint() {
    var el = document.getElementById('tfWhBtns'); if (!el) return;
    var c = counts();
    var key = W + c.all + '/' + c.dubai + '/' + c.uaq; if (el.dataset.k === key) return; el.dataset.k = key;
    el.innerHTML = [['all', 'All', c.all], ['dubai', 'Dubai', c.dubai], ['uaq', 'Umm Al Quwain', c.uaq]].map(function (o) {
      return '<button type="button" data-w="' + o[0] + '" class="' + (W === o[0] ? 'on' : '') + '" aria-pressed="' + (W === o[0]) + '">' + o[1] + ' <small>' + o[2] + '</small></button>';
    }).join('');
  }

  // ---------- location on each card ----------
  function cards() {
    var host = document.getElementById('items'); if (!host) return;
    host.querySelectorAll('article.item button[onclick^="moreInfo("]').forEach(function (more) {
      var card = more.closest('article.item'); if (!card) return;
      var m = more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/); if (!m) return;
      var i = item(m[1]); if (!i) return;
      var s = split(i), txt = s.uaq === 0 ? 'Dubai' : s.dxb === 0 ? 'Umm Al Quwain' : 'Dubai ' + s.dxb + ' · UAQ ' + s.uaq;
      var cls = 'tfw-loc' + (s.uaq > 0 ? ' uaq' : '');
      var el = card.querySelector('.tfw-loc');
      if (el && el.dataset.t === txt) return;
      if (!el) { el = document.createElement('div'); var desc = card.querySelector('.desc'); if (desc) desc.insertAdjacentElement('afterend', el); else (card.querySelector('.body') || card).appendChild(el); }
      el.className = cls; el.dataset.t = txt; el.innerHTML = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg> ' + E(txt);
    });
  }

  // ---------- Move window ----------
  window.tfMoveWarehouse = function (id) {
    if (!boss()) { say('Only the Owner or a Manager can move stock between warehouses.'); return; }
    var i = item(id); if (!i) { say('Furniture item not found.'); return; }
    var s = split(i), to = s.dxb > 0 ? 'uaq' : 'dubai';
    modal('Move between warehouses',
      '<div class="tfw-head"><b>' + E(i.item_code || '') + '</b> ' + E(i.description || i.name || '') + '</div>' +
      '<div class="tfw-now"><div><small>Dubai</small><b id="tfwD">' + s.dxb + '</b></div><div><small>Umm Al Quwain</small><b id="tfwU">' + s.uaq + '</b></div></div>' +
      '<label>Move</label><div class="tfw-dir"><button type="button" data-to="uaq">Dubai → Umm Al Quwain</button><button type="button" data-to="dubai">Umm Al Quwain → Dubai</button></div>' +
      '<div class="tfw-grid"><div><label>How many pieces</label><input id="tfwQty" type="number" min="1" step="1" inputmode="numeric" placeholder="0"></div>' +
      '<div><label>Date</label><input id="tfwDate" type="date" value="' + today() + '"></div>' +
      '<div class="full"><label>Note (optional)</label><input id="tfwNote" placeholder="e.g. truck, delivery note, reason"></div></div>' +
      '<p class="small" id="tfwWarn" style="min-height:18px;margin:8px 0 0"></p>' +
      '<p class="muted small" style="margin:4px 0 0">A move does not change the total stock. It is recorded under <b>Transfers</b> in Item Movement.</p>',
      '<button type="button" id="tfwBack">Back</button><button type="button" class="primary" id="tfwSave">Move</button>');
    var root = document.getElementById('modalRoot'), q = root.querySelector('#tfwQty'), save = root.querySelector('#tfwSave'), warn = root.querySelector('#tfwWarn');
    root.querySelector('#tfwBack').onclick = function () { moreInfo(id); };
    function sync() {
      root.querySelectorAll('.tfw-dir button').forEach(function (b) { b.classList.toggle('on', b.dataset.to === to); });
      var n = Math.floor(Number(q.value) || 0), has = to === 'uaq' ? s.dxb : s.uaq, from = to === 'uaq' ? 'Dubai' : 'Umm Al Quwain';
      q.max = String(has);
      if (n > has) { n = has; q.value = has ? String(has) : ''; if (window.tfLimitToast) window.tfLimitToast(has); }
      var bad = n > has;
      root.querySelector('#tfwD').textContent = to === 'uaq' ? s.dxb - Math.min(n, has) : s.dxb + Math.min(n, has);
      root.querySelector('#tfwU').textContent = to === 'uaq' ? s.uaq + Math.min(n, has) : s.uaq - Math.min(n, has);
      warn.innerHTML = bad ? '<span style="color:#ff8a83">Only ' + has + ' in ' + from + '. You can move at most ' + has + '.</span>' : (has === 0 ? '<span class="muted">Nothing in ' + from + ' to move.</span>' : '');
      save.disabled = !n || bad;
      save.textContent = n && !bad ? 'Move ' + n + ' to ' + (to === 'uaq' ? 'Umm Al Quwain' : 'Dubai') : 'Move';
    }
    root.querySelectorAll('.tfw-dir button').forEach(function (b) { b.onclick = function () { to = b.dataset.to; sync(); }; });
    q.oninput = sync; sync(); setTimeout(function () { try { q.focus(); } catch (e) {} }, 50);
    save.onclick = async function () {
      var n = Math.floor(Number(q.value) || 0); if (!n) return;
      save.disabled = true; save.textContent = 'Moving…';
      try {
        var r = await sb.rpc('transfer_furniture_stock', { p_furniture_id: id, p_qty: n, p_to: to, p_moved_on: root.querySelector('#tfwDate').value || null, p_note: root.querySelector('#tfwNote').value });
        if (r.error) throw r.error;
        i.uaq_quantity = r.data && r.data.uaq != null ? r.data.uaq : i.uaq_quantity;
        say('Moved ' + n + ' to ' + (to === 'uaq' ? 'Umm Al Quwain' : 'Dubai') + ' · ' + (i.item_code || 'item'));
        refresh(); moreInfo(id);
      } catch (e) { save.disabled = false; sync(); say(e.message || String(e)); }
    };
  };

  // ---------- Warehouse box in More Info ----------
  function wrapInfo() {
    if (typeof moreInfo !== 'function' || moreInfo.__tfw) return;
    var base = moreInfo;
    var w = async function (id) {
      var out = await base.apply(this, arguments);
      try {
        var box = document.querySelector('#modalRoot .modalbox'), i = item(id); if (!box || !i || box.querySelector('.tfw-box')) return out;
        var s = split(i), el = document.createElement('div'); el.className = 'tfw-box';
        el.innerHTML = '<div class="tfw-title">Warehouse</div><div class="tfw-now"><div' + (s.dxb ? ' class="has"' : '') + '><small>Dubai (main)</small><b>' + s.dxb + '</b></div><div' + (s.uaq ? ' class="has uaq"' : '') + '><small>Umm Al Quwain</small><b>' + s.uaq + '</b></div></div>' +
          (boss() ? '<button type="button" class="tfw-move">⇄ Move between warehouses</button>' : '');
        var mv = el.querySelector('.tfw-move'); if (mv) mv.onclick = function () { window.tfMoveWarehouse(id); };
        var hist = box.querySelector('.tfs-hist'), foot = box.querySelector(':scope > .row:last-child');
        box.insertBefore(el, hist || foot || null);
      } catch (e) { console.warn('Warehouse', e); }
      return out;
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfw = true; window.moreInfo = w; try { moreInfo = w; } catch (e) {}
  }

  var css = document.createElement('style');
  css.textContent =
    '@media(min-width:821px){#tf-catalog-sticky-filters .filters{grid-template-columns:minmax(170px,1.5fr) minmax(130px,1fr) minmax(110px,150px) auto!important}' +
    '#tf-catalog-sticky-filters .filters>#tfWhField{grid-column:4!important;grid-row:1!important}}' +
    '#tfWhField{min-width:0}.tfw-btns{display:flex;gap:6px;flex-wrap:nowrap}' +
    '.tfw-btns button{height:34px;padding:0 12px !important;border-radius:999px !important;font-size:12px !important;white-space:nowrap;display:inline-flex;align-items:center;gap:5px}' +
    '.tfw-btns button small{opacity:.7;font-size:11px}' +
    '.tfw-btns button.on{background:#FF4900 !important;border-color:#FF4900 !important;color:#fff !important}.tfw-btns button.on small{opacity:.9}' +
    '@media(max-width:820px){#tf-catalog-sticky-filters .filters>#tfWhField{grid-column:1/-1 !important}.tfw-btns button{flex:1;justify-content:center;padding:0 8px !important}}' +
    '.tfw-loc{display:inline-flex;align-items:center;gap:4px;margin-top:6px;font-size:12px;opacity:.85}.tfw-loc.uaq{color:#e7c35a;opacity:1;font-weight:600}' +
    '.tfw-box{margin:14px 0 4px;padding:12px;border:1px solid rgba(255,255,255,.1);border-radius:12px}.tfw-title{font-weight:700;margin-bottom:8px}' +
    '.tfw-now{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px}.tfw-now>div{background:rgba(255,255,255,.04);border-radius:10px;padding:10px 12px}' +
    '.tfw-now small{display:block;opacity:.7;font-size:12px}.tfw-now b{font-size:22px}.tfw-now .has b{color:#7ad69e}.tfw-now .has.uaq b{color:#e7c35a}' +
    '.tfw-head{margin-bottom:12px}.tfw-dir{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 12px}.tfw-dir button{padding:12px;font-weight:600}' +
    '.tfw-dir button.on{border-color:#FF4900 !important;box-shadow:0 0 0 1px #FF4900 inset;background:rgba(255,73,0,.08) !important}' +
    '.tfw-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tfw-grid .full{grid-column:1/-1}.tfw-grid label{display:block;margin-bottom:4px}.tfw-grid input{width:100%}' +
    '@media(max-width:760px){.tfw-dir,.tfw-grid{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  var obsOn = false;
  function watch() {
    wrapInfo();
    var host = document.getElementById('items'); if (!host || !document.getElementById('search')) return false;
    bar();
    if (!obsOn) { obsOn = true; new MutationObserver(function () { cards(); paint(); }).observe(host, { childList: true, subtree: true }); }
    cards(); return true;
  }
  var tries = 0, iv = setInterval(function () { if ((watch() && typeof moreInfo === 'function' && moreInfo.__tfw) || ++tries > 600) clearInterval(iv); }, 100);
})();
