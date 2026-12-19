/* ===== Stock in / Stock out (Owner / Manager) =====
   - "± Adjust stock" in each item's details: add pieces you bought, or remove damaged / missing / sold pieces
   - every change is recorded (who, when, how many, why, reference) and shown in the item's Stock history
   - Item Movement shows all stock ins and outs
   The database function adjust_furniture_stock() does the change, so stock can never go below 0 or below what is booked. */
(function () {
  if (window.__tfStock) return; window.__tfStock = true;
  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function boss() { try { return role === 'owner' || role === 'manager'; } catch (e) { return false; } }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function item(id) { try { return arr(items).find(function (x) { return x.id === id; }) || null; } catch (e) { return null; } }
  function photoOf(id) { try { return (photos || {})[id] || ''; } catch (e) { return ''; } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dmy(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function when(s) { var d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + ' · ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); }
  var CORR = 'Correction (count was wrong)';
  var IN = ['Purchase', 'Returned from repair', CORR, 'Other'];
  var OUT = ['Damaged', 'Missing', 'Sold', 'Disposed', CORR, 'Other'];

  var css = document.createElement('style');
  css.textContent = '.tfs-dir{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 14px}.tfs-dir button{padding:14px;border-radius:12px;font-size:15px;font-weight:700;border:2px solid #343a3e;background:#15191b;color:#cfd5d8}' +
    '.tfs-dir button.on.in{border-color:#3fa66a;background:rgba(63,166,106,.15);color:#7ad69e}.tfs-dir button.on.out{border-color:#e5534b;background:rgba(229,83,75,.13);color:#ff8a83}' +
    '.tfs-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tfs-grid label{display:block;font-size:12px;color:#8b949a;margin:0 0 4px}.tfs-grid input,.tfs-grid select,.tfs-grid textarea{width:100%;box-sizing:border-box;background:#101214;color:#f5f6f6;border:1px solid #343a3e;border-radius:10px;padding:9px 10px;font-size:15px}' +
    '.tfs-grid .full{grid-column:1/-1}.tfs-sum{display:flex;gap:10px;margin:14px 0 4px;flex-wrap:wrap}.tfs-sum div{flex:1;min-width:110px;border:1px solid #30363a;border-radius:12px;padding:10px;text-align:center}.tfs-sum small{display:block;font-size:11px;color:#8b949a;text-transform:uppercase;letter-spacing:.04em}.tfs-sum b{font-size:22px}' +
    '.tfs-head{display:flex;gap:12px;align-items:center;margin:0 0 14px}.tfs-head img{width:64px;height:64px;object-fit:contain;background:#0c0e0f;border-radius:10px}' +
    '.tfs-plus{color:#7ad69e;font-weight:700}.tfs-minus{color:#ff8a83;font-weight:700}.tfs-hist{margin-top:16px;border-top:1px solid #30363a;padding-top:12px}.tfs-hist table{width:100%;min-width:0}.tfs-hist td,.tfs-hist th{font-size:12px}' +
    '.tfs-btn{display:inline-flex;align-items:center;gap:6px}' +
    '@media(max-width:760px){.tfs-grid{grid-template-columns:1fr}}';
  document.head.appendChild(css);

  function booked(id) {
    var t = new Date(); t.setHours(0, 0, 0, 0); var n = 0;
    try {
      arr(bookings).forEach(function (b) {
        if (b.status === 'cancelled' || b.status === 'returned') return;
        var e = new Date(String(b.required_until || b.end_date || '') + 'T00:00:00'); if (!isNaN(e) && e < t) return;
        arr(bl(b.id)).forEach(function (l) { if (l.furniture_id === id) n += Number(l.quantity) || 0; });
      });
    } catch (e) {}
    return n;
  }

  // ---------- the Adjust stock window ----------
  window.tfAdjustStock = function (id, preset) {
    if (!boss()) { say('Only the Owner or a Manager can adjust stock.'); return; }
    var it = item(id); if (!it) { say('Furniture item not found.'); return; }
    preset = preset || {};
    var S = { dir: preset.dir || 'in', wh: preset.warehouse || 'dubai' }, stock = Number(it.quantity) || 0, bk = booked(id);
    var uaq = Math.min(stock, Math.max(0, Number(it.uaq_quantity) || 0)), dxb = stock - uaq;
    function reasons() { return (S.dir === 'in' ? IN : OUT).map(function (r) { return '<option' + (preset.reason === r ? ' selected' : '') + '>' + r + '</option>'; }).join(''); }
    var body = '<div class="tfs-head">' + (photoOf(id) ? '<img src="' + E(photoOf(id)) + '">' : '') + '<div><b>' + E(it.item_code || '') + '</b> ' + E(it.description || it.name || '') + '<div class="muted small">' + E(it.shelf_location || '') + '</div></div></div>' +
      '<div class="tfs-dir"><button type="button" class="in" data-d="in">＋ Stock in<br><small style="font-weight:normal">bought / returned</small></button><button type="button" class="out" data-d="out">－ Stock out<br><small style="font-weight:normal">damaged / missing / sold</small></button></div>' +
      '<div class="tfs-whrow"><label>Warehouse</label><div class="tfs-wh"><button type="button" data-w="dubai">Dubai (main)<small>' + dxb + ' pcs</small></button><button type="button" data-w="uaq">Umm Al Quwain<small>' + uaq + ' pcs</small></button></div></div>' +
      '<div class="tfs-grid"><div><label>How many pieces</label><input id="tfsQty" type="number" min="1" step="1" inputmode="numeric" value="' + (preset.qty || '') + '" placeholder="0"></div>' +
      '<div><label>Reason</label><select id="tfsReason"></select></div>' +
      '<div><label id="tfsRefLabel">Reference (GRR no., PO or invoice)</label><input id="tfsRef" value="' + E(preset.reference || '') + '" placeholder="e.g. GRR-0045"></div>' +
      '<div><label>Date</label><input id="tfsDate" type="date" value="' + today() + '"></div>' +
      '<div class="full"><label>Note (optional)</label><input id="tfsNote" value="' + E(preset.note || '') + '" placeholder="e.g. supplier, condition, who approved"></div></div>' +
      '<div class="tfs-sum"><div><small>Now in stock</small><b>' + stock + '</b></div><div><small>Booked in active projects</small><b>' + bk + '</b></div><div><small>New stock</small><b id="tfsNew">' + stock + '</b></div></div>' +
      '<p class="muted small" id="tfsWarn" style="min-height:18px;margin:6px 0 0"></p><p class="muted small" style="margin:4px 0 0">Use <b>Correction (count was wrong)</b> to fix a wrong quantity: it is kept apart from real stock in and out.</p>';
    modal('Adjust stock', body, '<button type="button" onclick="closeModal()">Cancel</button><button type="button" class="primary" id="tfsSave">Save</button>');
    var root = document.getElementById('modalRoot'), q = root.querySelector('#tfsQty'), rs = root.querySelector('#tfsReason'), nw = root.querySelector('#tfsNew'), warn = root.querySelector('#tfsWarn'), save = root.querySelector('#tfsSave');
    function sync() {
      root.querySelectorAll('.tfs-dir button').forEach(function (b) { b.classList.toggle('on', b.dataset.d === S.dir); });
      root.querySelectorAll('.tfs-wh button').forEach(function (b) { b.classList.toggle('on', b.dataset.w === S.wh); });
      var cur = rs.value; rs.innerHTML = reasons(); if ((S.dir === 'in' ? IN : OUT).indexOf(cur) >= 0) rs.value = cur;
      root.querySelector('#tfsRefLabel').textContent = S.dir === 'in' ? 'Reference (GRR no., PO or invoice)' : 'Reference (approval, project or report)';
      var n = Math.floor(Number(q.value) || 0);
      if (S.dir === 'out') {
        var mxOut = Math.max(0, Math.min(S.wh === 'uaq' ? uaq : dxb, stock - bk));
        q.max = String(mxOut);
        if (n > mxOut) { n = mxOut; q.value = mxOut ? String(mxOut) : ''; if (window.tfLimitToast) window.tfLimitToast(mxOut); }
      } else q.removeAttribute('max');
      var after = stock + (S.dir === 'in' ? n : -n);
      nw.textContent = after; nw.style.color = n ? (S.dir === 'in' ? '#7ad69e' : '#ff8a83') : '';
      var whHas = S.wh === 'uaq' ? uaq : dxb, whName = S.wh === 'uaq' ? 'Umm Al Quwain' : 'Dubai';
      var badWh = S.dir === 'out' && n > whHas;
      var bad = S.dir === 'out' && n > 0 && after < bk;
      warn.innerHTML = badWh ? '<span style="color:#ff8a83">Only ' + whHas + ' in ' + whName + '. You can remove at most ' + whHas + ' from there.</span>'
        : bad ? '<span style="color:#ff8a83">' + bk + ' pieces are booked in active projects, so stock cannot go below ' + bk + '. You can remove at most ' + Math.max(0, stock - bk) + '.</span>' : '';
      save.disabled = !n || bad || badWh || after < 0;
      save.textContent = S.dir === 'in' ? (n ? 'Add ' + n + ' to stock' : 'Save') : (n ? 'Remove ' + n + ' from stock' : 'Save');
    }
    root.querySelectorAll('.tfs-dir button').forEach(function (b) { b.onclick = function () { S.dir = b.dataset.d; sync(); }; });
    root.querySelectorAll('.tfs-wh button').forEach(function (b) { b.onclick = function () { S.wh = b.dataset.w; sync(); }; });
    q.oninput = sync; sync(); setTimeout(function () { try { q.focus(); } catch (e) {} }, 50);
    save.onclick = async function () {
      var n = Math.floor(Number(q.value) || 0); if (!n) return;
      save.disabled = true; var label = save.textContent; save.textContent = 'Saving…';
      try {
        var r = await sb.rpc('adjust_furniture_stock_wh', { p_furniture_id: id, p_change: S.dir === 'in' ? n : -n, p_reason: rs.value, p_reference: root.querySelector('#tfsRef').value, p_moved_on: root.querySelector('#tfsDate').value || null, p_note: root.querySelector('#tfsNote').value, p_warehouse: S.wh });
        if (r.error) throw r.error;
        it.quantity = r.data && r.data.quantity != null ? r.data.quantity : it.quantity;
        if (S.wh === 'uaq') it.uaq_quantity = uaq + (S.dir === 'in' ? n : -n);
        say((S.dir === 'in' ? 'Added ' + n + ' to ' : 'Removed ' + n + ' from ') + (S.wh === 'uaq' ? 'Umm Al Quwain' : 'Dubai') + ' · ' + (it.item_code || 'item') + ' now has ' + it.quantity + ' in stock');
        closeModal();
        try { renderItems(); } catch (e) {}
        if (typeof preset.after === 'function') preset.after(); else { try { moreInfo(id); } catch (e) {} }
      } catch (e) { save.disabled = false; save.textContent = label; say(e.message || String(e)); }
    };
  };

  // ---------- Stock history inside the item's details ----------
  async function history(id, box, before) {
    var host = document.createElement('div'); host.className = 'tfs-hist'; host.innerHTML = '<b>Stock history</b><div class="muted small" style="margin-top:6px">Loading…</div>';
    if (before) box.insertBefore(host, before); else box.appendChild(host);
    var res = await Promise.all([sb.from('stock_movements').select('*').eq('furniture_id', id).order('created_at', { ascending: false }).limit(20),
      sb.from('warehouse_transfers').select('*').eq('furniture_id', id).order('created_at', { ascending: false }).limit(20)]);
    var trs = ((res[1] && !res[1].error && res[1].data) || []).map(function (x) { return { kind: 'transfer', change: x.qty, qty_before: '—', qty_after: '—', reason: (WHN[x.from_wh] || x.from_wh) + ' → ' + (WHN[x.to_wh] || x.to_wh), reference: '', moved_on: x.moved_on, note: x.note, created_by_name: x.created_by_name, created_at: x.created_at }; });
    var rows = (((res[0] && res[0].data) || []).concat(trs)).sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); }).slice(0, 25);
    host.innerHTML = '<b>Stock history</b>' + (rows.length ? '<div style="overflow:auto;margin-top:6px"><table><thead><tr><th>Date</th><th>Change</th><th>Stock</th><th>Reason</th><th>Reference</th><th>By</th></tr></thead><tbody>' +
      rows.map(function (m) { return '<tr><td>' + E(dmy(m.moved_on)) + '</td><td class="' + cls(m) + '">' + chg(m) + kindTag(m) + '</td><td>' + (m.kind === 'transfer' ? '—' : m.qty_before + ' → ' + m.qty_after) + '</td><td>' + E(m.reason) + whTag(m) + (m.note ? '<div class="muted small">' + E(m.note) + '</div>' : '') + '</td><td>' + E(m.reference || '') + '</td><td>' + E(m.created_by_name || '') + '<div class="muted small">' + E(when(m.created_at)) + '</div></td></tr>'; }).join('') + '</tbody></table></div>'
      : '<div class="muted small" style="margin-top:6px">No stock changes recorded yet.</div>');
  }
  function wrapInfo() {
    if (typeof moreInfo !== 'function' || moreInfo.__tfs) return;
    var base = moreInfo;
    var w = async function (id) {
      var out = await base.apply(this, arguments);
      try {
        if (!boss()) return out;
        var box = document.querySelector('#modalRoot .modalbox'); if (!box || box.querySelector('.tfs-btn')) return out;
        var foot = box.querySelector(':scope > .row:last-child');
        var b = document.createElement('button'); b.type = 'button'; b.className = 'primary tfs-btn'; b.textContent = '± Adjust stock';
        b.onclick = function () { window.tfAdjustStock(id); };
        if (foot) foot.insertBefore(b, foot.firstChild);
        history(id, box, foot);
      } catch (e) { console.warn('Stock', e); }
      return out;
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfs = true; window.moreInfo = w; try { moreInfo = w; } catch (e) {}
  }

  function cls(m) { return m.kind === 'transfer' ? 'tfs-tr' : m.kind === 'correction' ? 'tfs-corr' : (m.change > 0 ? 'tfs-plus' : 'tfs-minus'); }
  var WHN = { dubai: 'Dubai', uaq: 'Umm Al Quwain' };
  function whTag(m) { return m.warehouse ? '<div class="muted small">' + (WHN[m.warehouse] || E(m.warehouse)) + '</div>' : ''; }
  function chg(m) { return m.kind === 'transfer' ? '⇄ ' + m.change : (m.change > 0 ? '+' : '') + m.change; }
  function kindTag(m) { var t = { correction: 'correction', removed: 'removed', restored: 'restored', transfer: 'transfer' }[m.kind]; return t ? '<div class="tfs-tag tfs-tag-' + m.kind + '">' + t + '</div>' : ''; }
  var css2 = document.createElement('style');
  css2.textContent = '.tfs-tr{color:#e7c35a;font-weight:700}.tfs-tag-transfer{background:rgba(231,195,90,.15);color:#e7c35a}.tfs-whrow{margin:10px 0 4px}.tfs-whrow>label{display:block;margin-bottom:6px}.tfs-wh{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tfs-wh button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:10px 12px;font-weight:600}.tfs-wh button small{font-weight:400;opacity:.75}.tfs-wh button.on{border-color:#FF4900 !important;box-shadow:0 0 0 1px #FF4900 inset;background:rgba(255,73,0,.08) !important}.tfs-corr{color:#8fb8ff;font-weight:700}.tfs-tag{display:inline-block;font-size:10px;font-weight:600;padding:1px 6px;border-radius:999px;margin-left:4px;vertical-align:middle;text-transform:uppercase;letter-spacing:.03em}.tfs-tag-correction{background:rgba(143,184,255,.15);color:#8fb8ff}.tfs-tag-removed{background:rgba(229,83,75,.15);color:#ff8a83}.tfs-tag-restored{background:rgba(63,166,106,.15);color:#7ad69e}@media(min-width:761px){.modalbox:has(.tfm-tab){width:min(1150px,96vw) !important;max-width:96vw !important}}';
  document.head.appendChild(css2);
  // ---------- Item Movement: every stock in and out ----------
  var M = { tab: 'all', days: 90, q: '' };
  async function movement() {
    if (!boss()) { say('Access denied.'); return; }
    modal('Item Movement', '<div class="empty">Loading…</div>', '<button type="button" onclick="closeModal()">Close</button>');
    var since = M.days ? new Date(Date.now() - M.days * 86400000).toISOString() : null;
    var qy = sb.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(1000);
    if (since) qy = qy.gte('created_at', since);
    var tq = sb.from('warehouse_transfers').select('*').order('created_at', { ascending: false }).limit(1000);
    if (since) tq = tq.gte('created_at', since);
    var res = await Promise.all([qy, tq]), r = res[0]; if (r.error) { say(r.error.message); return; }
    var trs = ((res[1] && !res[1].error && res[1].data) || []).map(function (x) {
      return { id: 'wt:' + x.id, from_wh: x.from_wh, to_wh: x.to_wh, kind: 'transfer', furniture_id: x.furniture_id, item_code: x.item_code, item_name: x.item_name, change: x.qty, qty_before: null, qty_after: null,
        reason: (WHN[x.from_wh] || x.from_wh) + ' → ' + (WHN[x.to_wh] || x.to_wh), reference: '', moved_on: x.moved_on, note: x.note, created_by_name: x.created_by_name, created_at: x.created_at };
    });
    var all = (r.data || []).concat(trs).sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); });
    var corr = function (m) { return m.kind === 'correction'; }, tr = function (m) { return m.kind === 'transfer'; };
    var rows = all.filter(function (m) { return M.tab === 'all' || (M.tab === 'tr' ? tr(m) : M.tab === 'corr' ? corr(m) : !corr(m) && !tr(m) && (M.tab === 'in' ? m.change > 0 : m.change < 0)); }).filter(function (m) {
      if (!M.q) return true; var it = item(m.furniture_id) || {}; return ((m.item_code || it.item_code || '') + ' ' + (m.item_name || it.description || '') + ' ' + (m.reference || '') + ' ' + m.reason + ' ' + (m.note || '')).toLowerCase().indexOf(M.q.toLowerCase()) >= 0;
    });
    var real = function (m) { return !corr(m) && !tr(m); };
    var pin = all.filter(function (m) { return real(m) && m.change > 0; }).reduce(function (s, m) { return s + m.change; }, 0), pout = all.filter(function (m) { return real(m) && m.change < 0; }).reduce(function (s, m) { return s - m.change; }, 0), nc = all.filter(corr).length, nt = all.filter(tr).length;
    var tab = function (k, t) { return '<button type="button" class="tfm-tab' + (M.tab === k ? ' primary' : '') + '" data-k="' + k + '"' + (M.tab === k ? ' style="background:#F15A24;border-color:#F15A24;color:#fff"' : '') + '>' + t + '</button>'; };
    var html = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 12px">' + tab('all', 'All') + tab('in', '＋ Stock in (' + pin + ' pcs)') + tab('out', '－ Stock out (' + pout + ' pcs)') + tab('corr', '✎ Corrections (' + nc + ')') + tab('tr', '⇄ Transfers (' + nt + ')') +
      '<div class="grow"></div><select id="tfmDays"><option value="30"' + (M.days === 30 ? ' selected' : '') + '>Last 30 days</option><option value="90"' + (M.days === 90 ? ' selected' : '') + '>Last 3 months</option><option value="365"' + (M.days === 365 ? ' selected' : '') + '>Last 12 months</option><option value="0"' + (!M.days ? ' selected' : '') + '>All time</option></select>' +
      '<input id="tfmFind" type="search" placeholder="Search item, reference, reason…" value="' + E(M.q) + '" style="min-width:200px;background:#101214;color:#f5f6f6;border:1px solid #343a3e;border-radius:10px;padding:8px 10px"></div>' +
      (rows.length ? '<div class="tfm-help" style="display:flex;gap:10px;align-items:flex-start;border:1px solid #3a2a1f;background:rgba(241,90,36,.08);border-radius:10px;padding:9px 12px;margin:0 0 10px;font-size:13px;line-height:1.45"><span style="font-size:18px;line-height:1">📄</span><div><b>Material Transfer Note:</b> tick the stock out, transfer or removed lines in the <b>Note</b> column, then press <b>Make Transfer Note</b> at the bottom. Lines that already have a note show their <b style="color:#F15A24">MTN E-…</b> link – click it to print or export the same note again.</div></div>' + '<div style="max-height:62vh;overflow:auto"><table style="width:100%;min-width:0"><thead><tr><th title="Tick to add to a Material Transfer Note">Note ☑</th><th>Photo</th><th>Item</th><th>Change</th><th>Stock</th><th>Reason</th><th>Reference</th><th>Date</th><th>By</th></tr></thead><tbody>' +
        rows.map(function (m) {
          var it = item(m.furniture_id) || {}, ph = m.furniture_id ? photoOf(m.furniture_id) : '';
          var uid = m.kind === 'transfer' ? m.id : 'sm:' + m.id; M.byUid = M.byUid || {}; M.byUid[uid] = m;
          var okNote = m.kind === 'transfer' || m.kind === 'removed' || (m.kind !== 'correction' && m.kind !== 'restored' && m.change < 0);
          return '<tr data-uid="' + E(uid) + '"><td>' + (okNote ? '<input type="checkbox" class="tfm-pick" data-uid="' + E(uid) + '" style="width:18px;height:18px"><div class="tfm-mtn" data-uid="' + E(uid) + '"></div>' : '') + '</td><td>' + (ph ? '<img src="' + E(ph) + '" style="width:48px;height:48px;object-fit:contain;background:#0c0e0f;border-radius:6px">' : '') + '</td><td><b>' + E(m.item_code || it.item_code || '') + '</b><div class="small">' + E(m.item_name || it.description || it.name || '') + (m.furniture_id ? '' : '<div class="muted small">deleted from the catalogue</div>') + '</div></td>' +
            '<td class="' + cls(m) + '" style="font-size:16px">' + chg(m) + kindTag(m) + '</td><td>' + (tr(m) ? '—' : m.qty_before + ' → ' + m.qty_after) + '</td><td>' + E(m.reason) + whTag(m) + (m.note ? '<div class="muted small">' + E(m.note) + '</div>' : '') + '</td><td>' + E(m.reference || '') + '</td><td>' + E(dmy(m.moved_on)) + '</td><td>' + E(m.created_by_name || '') + '<div class="muted small">' + E(when(m.created_at)) + '</div></td></tr>';
        }).join('') + '</tbody></table></div>'
        : '<div class="empty">No stock changes in this period. Open an item in the catalogue and press <b>± Adjust stock</b> to add or remove pieces.</div>');
    modal('Item Movement', html, '<button type="button" onclick="closeModal()">Close</button><button type="button" class="primary" id="tfmNote" disabled title="Tick lines in the Note column first">Make Transfer Note</button>');
    var root = document.getElementById('modalRoot');
    try { if (window.tfMtnWire) window.tfMtnWire(root, M.byUid || {}); } catch (e) {}
    root.querySelectorAll('.tfm-tab').forEach(function (b) { b.onclick = function () { M.tab = b.dataset.k; movement(); }; });
    var d = root.querySelector('#tfmDays'); if (d) d.onchange = function () { M.days = +d.value; movement(); };
    var f = root.querySelector('#tfmFind'); if (f) f.onchange = function () { M.q = f.value.trim(); movement(); };
  }

  function wrapRpc() {
    if (typeof sb === 'undefined' || !sb || typeof sb.rpc !== 'function' || sb.rpc.__tfs) return;
    var base = sb.rpc.bind(sb), MAP = { set_furniture_item_active: 'set_furniture_item_active_logged', confirm_furniture_deletion_request: 'confirm_furniture_deletion_logged' };
    var w = function (name) { var args = Array.prototype.slice.call(arguments); if (MAP[name]) args[0] = MAP[name]; return base.apply(null, args); };
    w.__tfs = true; sb.rpc = w;
  }
  function wire() {
    wrapRpc(); wrapInfo();
    if (window.tfOpenItemMovement !== movement) { window.tfOpenItemMovement = movement; window.tfSetItemMovementTab = function () { movement(); }; }
  }
  wire();
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wire(); } catch (e) {} }, 300); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
