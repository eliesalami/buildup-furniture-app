/* Material Transfer Note: turn stock out, transfers, archives and deletions from Item Movement
   into the company's Material Transfer Note form (printable / save as PDF).
   Notes are numbered E-1, E-2, ... and saved in public.transfer_notes, so a reprint keeps its number. */
(function () {
  'use strict';
  if (window.__tfMtn) return; window.__tfMtn = true;
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  function sbc() { return g('sb'); }
  function item(id) { return (g('items') || []).find(function (x) { return x.id === id; }) || null; }
  function photoOf(id) { var p = g('photos') || {}; return p[id] || ''; }
  function dmy(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  var KEY = 'tfMtnDefaults';
  function defs() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function saveDefs(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  var TRASH = /trash|dispos|scrap|damag|broken|throw|discard|write.?off|removed|delet|archiv/i;

  function whName(code, d) { return code === 'uaq' ? 'UMM AL QUWAIN WAREHOUSE' : (d.from_dubai || 'WH - 2 BU STORE'); }

  // ---------- Item Movement wiring ----------
  window.tfMtnWire = function (root, byUid) {
    var btn = root.querySelector('#tfmNote'); if (!btn) return;
    function picked() { return Array.prototype.slice.call(root.querySelectorAll('.tfm-pick:checked')).map(function (c) { return byUid[c.dataset.uid]; }).filter(Boolean); }
    function sync() { var n = picked().length, any = root.querySelectorAll('.tfm-pick').length; btn.disabled = !n; btn.textContent = n ? 'Make Transfer Note (' + n + ')' : (any ? 'Make Transfer Note – tick lines first' : 'Make Transfer Note – no new lines'); btn.title = n ? 'Create a numbered Material Transfer Note for the ticked lines' : (any ? 'Tick lines in the Note column first' : 'All stock out / transfer / removed lines already have a note'); }
    root.querySelectorAll('.tfm-pick').forEach(function (c) { c.addEventListener('change', sync); });
    btn.onclick = async function () {
      var rows = picked(); if (!rows.length) return;
      var ids = rows.map(uidOf);
      var r = await sbc().from('transfer_notes').select('note_no,source_ids').overlaps('source_ids', ids).order('note_no');
      var done = {}; ((r && r.data) || []).forEach(function (n) { (n.source_ids || []).forEach(function (u) { if (done[u] == null) done[u] = n.note_no; }); });
      var fresh = rows.filter(function (m) { return done[uidOf(m)] == null; });
      var old = []; rows.forEach(function (m) { var no = done[uidOf(m)]; if (no != null && old.indexOf(no) < 0) old.push(no); });
      if (!fresh.length) { say('Already in Material Transfer Note ' + old.map(function (x) { return 'E-' + x; }).join(', ') + ' – opening it'); openNote(old[0]); return; }
      form(fresh, old);
    };
    sync();
    var uids = Object.keys(byUid); if (!uids.length) return;
    sbc().from('transfer_notes').select('note_no,source_ids').overlaps('source_ids', uids).then(function (r) {
      if (r.error || !r.data) return;
      r.data.forEach(function (n) {
        (n.source_ids || []).forEach(function (u) {
          var el = root.querySelector('.tfm-mtn[data-uid="' + CSS.escape(u) + '"]'); if (!el || el.querySelector('a')) return;
          var cb = root.querySelector('.tfm-pick[data-uid="' + CSS.escape(u) + '"]'); if (cb) { cb.checked = false; cb.remove(); }
          var a = document.createElement('a'); a.href = '#'; a.textContent = 'MTN E-' + n.note_no; a.title = 'Open Material Transfer Note E-' + n.note_no;
          a.style.cssText = 'display:block;font-size:11px;color:#F15A24;margin-top:3px;white-space:nowrap';
          a.onclick = function (e) { e.preventDefault(); openNote(n.note_no); };
          el.appendChild(a);
        });
      });
      sync();
    });
  };

  // ---------- form ----------
  function uidOf(m) { return m.kind === 'transfer' ? m.id : 'sm:' + m.id; }
  function form(rows, skipped) {
    var d = defs();
    var tr = rows.filter(function (m) { return m.kind === 'transfer'; });
    var anyTrash = rows.some(function (m) { return m.kind === 'removed' || TRASH.test((m.reason || '') + ' ' + (m.note || '')); });
    var fromWh = tr.length ? tr[0].from_wh : (rows[0].warehouse || 'dubai');
    var to = tr.length ? whName(tr[0].to_wh, d) : (anyTrash ? 'TRASH' : '');
    var loc = tr.length ? (tr[0].to_wh === 'uaq' ? 'UMM AL QUWAIN' : 'AL QUOZ') : (anyTrash ? 'AL QUOZ' : '');
    var dates = rows.map(function (m) { return m.moved_on || String(m.created_at || '').slice(0, 10); }).filter(Boolean).sort();
    var date = iso(new Date()); // the date the note is created
    var reasons = []; rows.forEach(function (m) { [m.kind === 'transfer' ? '' : m.reason, m.note].forEach(function (x) { x = String(x || '').trim(); if (x && reasons.indexOf(x) < 0) reasons.push(x); }); });
    var who = []; rows.forEach(function (m) { if (m.created_by_name && who.indexOf(m.created_by_name) < 0) who.push(m.created_by_name); });
    var lines = rows.map(function (m) {
      var it = item(m.furniture_id) || {};
      return { uid: m.kind === 'transfer' ? m.id : 'sm:' + m.id, furniture_id: m.furniture_id || null, item_code: m.item_code || it.item_code || '',
        description: m.item_name || it.description || it.name || '', qty: Math.abs(Number(m.change) || 0) || 1, unit: it.unit || '',
        photo: m.furniture_id ? photoOf(m.furniture_id) : '', remarks: m.kind === 'removed' ? 'Removed from catalogue' : '' };
    });
    var inp = 'style="width:100%;background:#101214;color:#f5f6f6;border:1px solid #343a3e;border-radius:8px;padding:8px"';
    var f = function (id, label, val, full) { return '<div' + (full ? ' style="grid-column:1/-1"' : '') + '><label class="small muted">' + label + '</label><input id="' + id + '" ' + inp + ' value="' + E(val) + '"></div>'; };
    var body = '<div id="tfmnExisting">' + (skipped && skipped.length ? '<div style="border:1px solid #7a5a1a;background:rgba(230,180,60,.12);border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:13px">Lines already in ' + skipped.map(function (x) { return 'MTN E-' + x; }).join(', ') + ' were left out – each movement keeps one note number.</div>' : '') + '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">' +
      f('mnTo', 'TO (person, site or TRASH)', to) + f('mnFrom', 'FROM', whName(fromWh, d)) + f('mnLoc', 'LOCATION', loc) +
      '<div><label class="small muted">DATE</label><input id="mnDate" type="date" ' + inp + ' value="' + E(date) + '"></div>' +
      f('mnReason', 'Reason / note (printed under the items)', reasons.join(' · '), true) +
      f('mnOrdered', 'ORDERED BY', 'ENG. WASEEM ABULKHIER') +
      f('mnPrep', 'PREPARED BY (name)', 'Elie Salami') + f('mnPrepT', 'Prepared by – title', 'Store Manager') +
      f('mnAppr', 'APPROVED BY (name)', 'ENG. WASEEM ABULKHIER') + f('mnApprT', 'Approved by – title', 'Director (Engineering)') +
      '</div><div style="margin-top:12px;max-height:38vh;overflow:auto"><table style="width:100%;min-width:0"><thead><tr><th>Code</th><th>Description</th><th>Qty</th><th>Remarks</th></tr></thead><tbody>' +
      lines.map(function (l, k) { return '<tr><td><b>' + E(l.item_code) + '</b></td><td class="small">' + E(l.description) + '</td><td><input class="mnQty" data-k="' + k + '" type="number" min="1" value="' + l.qty + '" style="width:64px"></td><td><input class="mnRem" data-k="' + k + '" ' + inp + ' value="' + E(l.remarks) + '"></td></tr>'; }).join('') +
      '</tbody></table></div><p class="muted small" style="margin:8px 0 0">The note gets the next number once and is saved. To print or export it again, use its MTN E-… link in Item Movement – it keeps the same number. Stock is not changed by this.</p>';
    modal('Material Transfer Note', body, '<button type="button" id="mnBack">Back</button><button type="button" class="primary" id="mnMake">Create note</button>');
    var root = document.getElementById('modalRoot');
    root.querySelector('#mnBack').onclick = function () { try { window.tfOpenItemMovement(); } catch (e) { closeModal(); } };
    var uids = lines.map(function (l) { return l.uid; });
    if (0) sbc().from('transfer_notes').select('note_no,source_ids').overlaps('source_ids', uids).then(function (r) {
      if (r.error || !r.data || !r.data.length) return;
      var box = root.querySelector('#tfmnExisting'); if (!box) return;
      box.innerHTML = '<div style="border:1px solid #7a5a1a;background:rgba(230,180,60,.12);border-radius:10px;padding:8px 10px;margin-bottom:10px;font-size:13px">Some of these lines are already in ' +
        r.data.map(function (n) { return '<a href="#" data-n="' + n.note_no + '" style="color:#F15A24">MTN E-' + n.note_no + '</a>'; }).join(', ') + '. Open it to reprint.</div>';
      box.querySelectorAll('a[data-n]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); openNote(+a.dataset.n); }; });
    });
    root.querySelector('#mnMake').onclick = async function () {
      var b = this; var v = function (id) { return (root.querySelector('#' + id).value || '').trim(); };
      root.querySelectorAll('.mnQty').forEach(function (q) { lines[+q.dataset.k].qty = Math.max(1, Math.floor(Number(q.value) || 1)); });
      root.querySelectorAll('.mnRem').forEach(function (q) { lines[+q.dataset.k].remarks = q.value.trim(); });
      var rec = { note_date: v('mnDate') || iso(new Date()), to_text: v('mnTo'), from_text: v('mnFrom'), location: v('mnLoc'), reason: v('mnReason'), ordered_by: v('mnOrdered'),
        prepared_by: v('mnPrep'), prepared_title: v('mnPrepT'), approved_by: v('mnAppr'), approved_title: v('mnApprT'),
        lines: lines.map(function (l) { return { furniture_id: l.furniture_id, item_code: l.item_code, description: l.description, qty: l.qty, unit: l.unit, photo: l.photo, remarks: l.remarks }; }),
        source_ids: uids };
      try { var me = g('user'); rec.created_by_name = (me && (me.full_name || me.email)) || null; } catch (e) {}
      var d2 = defs(); d2.ordered_by = rec.ordered_by; d2.prepared_by = rec.prepared_by; d2.prepared_title = rec.prepared_title; d2.approved_by = rec.approved_by; d2.approved_title = rec.approved_title;
      if (fromWh !== 'uaq' && rec.from_text) d2.from_dubai = rec.from_text; saveDefs(d2);
      var win = null; try { win = window.open('', '_blank'); if (win) win.document.write('<p style="font-family:sans-serif;padding:20px">Preparing the note…</p>'); } catch (e) {}
      b.disabled = true; b.textContent = 'Saving…';
      var r = await sbc().from('transfer_notes').insert(rec).select().single();
      if (r.error) { b.disabled = false; b.textContent = 'Create note'; if (win) win.close(); say(r.error.message); return; }
      say('Material Transfer Note E-' + r.data.note_no + ' created');
      show(r.data, win);
      try { window.tfOpenItemMovement(); } catch (e) { closeModal(); }
    };
  }

  async function openNote(no) {
    var win = null; try { win = window.open('', '_blank'); if (win) win.document.write('<p style="font-family:sans-serif;padding:20px">Opening the note…</p>'); } catch (e) {}
    var r = await sbc().from('transfer_notes').select('*').eq('note_no', no).single();
    if (r.error) { if (win) win.close(); say(r.error.message); return; }
    show(r.data, win);
  }
  window.tfMtnOpen = openNote;
  window.tfMtnForm = form;


  // ---------- Excel soft copy (same layout as the paper form) ----------
  function svgPng(url, h) {
    return new Promise(function (res) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { try { var r = (im.naturalWidth || 300) / (im.naturalHeight || 80), c = document.createElement('canvas'); c.height = h * 2; c.width = Math.round(h * 2 * r); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res({ b64: c.toDataURL('image/png'), w: Math.round(h * r), h: h }); } catch (e) { res(null); } };
      im.onerror = function () { res(null); }; im.src = url;
    });
  }
  function photoB64(url) {
    return new Promise(function (res) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () { try { var m = 360, k = Math.min(1, m / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); res({ b64: c.toDataURL('image/jpeg', 0.85), w: c.width, h: c.height }); } catch (e) { res(null); } };
      im.onerror = function () { res(null); }; im.src = url;
    });
  }
  var PX = [61, 96, 229, 61, 257, 159];
  function atX(x) { for (var c = 0; c < PX.length; c++) { if (x < PX[c]) return c + x / PX[c]; x -= PX[c]; } return PX.length - 0.01; }
  async function xlsx(n, doc) {
    doc = doc || document;
    if (!window.ExcelJS) { say('Excel library did not load. Refresh and try again.'); return; }
    say('Preparing Excel file…');
    var wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('MTN E-' + n.note_no, { pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
    ws.columns = [{ width: 8 }, { width: 13 }, { width: 32 }, { width: 8 }, { width: 36 }, { width: 22 }];
    var thin = { style: 'thin', color: { argb: 'FF222222' } }, box = { top: thin, left: thin, bottom: thin, right: thin };
    var F = { name: 'Arial', size: 10 }, red = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFCC0000' } };
    function cell(ref, v, o) { var c = ws.getCell(ref); c.value = v; c.font = (o && o.font) || F; c.alignment = Object.assign({ vertical: 'middle', wrapText: true }, (o && o.al) || {}); if (!o || o.border !== false) c.border = box; return c; }
    function merge(r, v, o) { ws.mergeCells(r); var a = r.split(':'); cell(a[0], v, o); var rng = ws.getCell(a[0]); ws.getCell(a[1]); if (!o || o.border !== false) { var m = /([A-Z])(\d+):([A-Z])(\d+)/.exec(r); for (var col = m[1].charCodeAt(0); col <= m[3].charCodeAt(0); col++) for (var row = +m[2]; row <= +m[4]; row++) ws.getCell(String.fromCharCode(col) + row).border = box; } return rng; }
    ws.mergeCells('A1:F1'); ws.getRow(1).height = 48;
    var lg = await svgPng(location.origin + '/buildup-logo-dark.svg', 40);
    if (lg) { var li = wb.addImage({ base64: lg.b64, extension: 'png' }); var lx = Math.round((863 - lg.w) / 2), lc = 0; while (lc < 5 && lx >= PX[lc]) { lx -= PX[lc]; lc++; } ws.addImage(li, { tl: { nativeCol: lc, nativeColOff: lx * 9525, nativeRow: 0, nativeRowOff: 10 * 9525 }, ext: { width: lg.w, height: lg.h }, editAs: 'oneCell' }); ws.getCell('A1').alignment = { horizontal: 'center' }; }
    merge('A2:F2', 'MATERIAL TRANSFER NOTE', { font: { name: 'Arial', size: 14, bold: true }, al: { horizontal: 'center' } }); ws.getRow(2).height = 24;
    cell('A3', 'TO', { font: { name: 'Arial', size: 10, bold: true }, al: { horizontal: 'center' } }); merge('B3:D3', n.to_text || '', { font: red }); merge('E3:F3', 'SR. NO. - E-' + n.note_no, { font: { name: 'Arial', size: 11, bold: true }, al: { horizontal: 'center' } });
    cell('A4', 'FROM', { font: { name: 'Arial', size: 10, bold: true }, al: { horizontal: 'center' } }); merge('B4:D4', n.from_text || ''); merge('E4:F4', dmy(n.note_date), { al: { horizontal: 'center' } });
    cell('A5', 'LOCATION', { font: { name: 'Arial', size: 9, bold: true }, al: { horizontal: 'center' } }); merge('B5:F5', n.location || '', { font: { name: 'Arial', size: 10, bold: true } });
    [3, 4, 5].forEach(function (r) { ws.getRow(r).height = 22; });
    var hdr = ['SR. NO.', 'CODE', 'PICTURE', 'QTY', 'DESCRIPTION', 'REMARKS'];
    hdr.forEach(function (h, k) { var c = cell(String.fromCharCode(65 + k) + '7', h, { font: { name: 'Arial', size: 9, bold: true }, al: { horizontal: 'center' } }); c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } }; });
    var r = 8, lines = n.lines || [];
    for (var k = 0; k < lines.length; k++) {
      var l = lines[k], q = (l.qty == null ? '' : l.qty);
      var qv = (l.unit && !/^nos$/i.test(l.unit)) ? q + ' ' + l.unit : (isNaN(+q) || q === '' ? q : +q);
      cell('A' + r, k + 1, { al: { horizontal: 'center' } }); cell('B' + r, l.item_code || '', { al: { horizontal: 'center' } }); cell('C' + r, '');
      cell('D' + r, qv, { al: { horizontal: 'center' } }); cell('E' + r, l.description || ''); cell('F' + r, l.remarks || '');
      ws.getRow(r).height = l.photo ? 130 : 40;
      if (l.photo) {
        var ph = await photoB64(l.photo);
        if (ph) { var maxW = 215, maxH = 160, s2 = Math.min(maxW / ph.w, maxH / ph.h); var w = Math.round(ph.w * s2), h = Math.round(ph.h * s2); var id = wb.addImage({ base64: ph.b64, extension: 'jpeg' }); var ox = Math.max(4, Math.round((229 - w) / 2)), oy = Math.max(4, Math.round((173 - h) / 2)), EMU = 9525; ws.addImage(id, { tl: { nativeCol: 2, nativeColOff: ox * EMU, nativeRow: r - 1, nativeRowOff: oy * EMU }, br: { nativeCol: 2, nativeColOff: (ox + w) * EMU, nativeRow: r - 1, nativeRowOff: (oy + h) * EMU }, editAs: 'twoCell' }); }
      }
      r++;
    }
    if (n.reason) { merge('A' + r + ':F' + r, '* ' + n.reason, { font: { name: 'Arial', size: 11, bold: true, color: { argb: 'FFCC0000' } } }); ws.getRow(r).height = Math.max(42, Math.ceil(String(n.reason).length / 85) * 17 + 14); r++; }
    var ob = ws.getCell('A' + r); merge('A' + r + ':F' + r, ''); ob.value = { richText: [{ text: 'ORDERED BY   ', font: F }, { text: n.ordered_by || '', font: { name: 'Arial', size: 10, bold: true } }] }; ws.getRow(r).height = 28; r += 3;
    var B = { name: 'Arial', size: 10, bold: true, underline: true };
    merge('A' + r + ':C' + r, 'PREPARED BY:-', { font: B, border: false }); merge('D' + r + ':F' + r, 'APPROVED BY:-', { font: B, border: false, al: { horizontal: 'right' } }); r++;
    merge('A' + r + ':C' + r, n.prepared_title || '', { border: false }); merge('D' + r + ':F' + r, n.approved_title || '', { border: false, al: { horizontal: 'right' } }); r++;
    merge('A' + r + ':C' + r, n.prepared_by || '', { border: false }); merge('D' + r + ':F' + r, n.approved_by || '', { border: false, al: { horizontal: 'right' } }); r += 3;
    var top = { top: thin };
    ['A', 'B', 'C'].forEach(function (c) { ws.getCell(c + r).border = top; }); ['E', 'F'].forEach(function (c) { ws.getCell(c + r).border = top; });
    cell('A' + r, 'Signature', { border: false, font: { name: 'Arial', size: 9, color: { argb: 'FF555555' } } }); ws.getCell('A' + r).border = top;
    cell('F' + r, 'Signature', { border: false, font: { name: 'Arial', size: 9, color: { argb: 'FF555555' } }, al: { horizontal: 'right' } }); ws.getCell('F' + r).border = top;
    ws.pageSetup.printArea = 'A1:F' + r;
    var buf = await wb.xlsx.writeBuffer();
    var name = ('MTN E-' + n.note_no + ' - ' + (n.to_text || '')).replace(/[^\w .\-]+/g, ' ').replace(/\s+/g, ' ').trim() + '.xlsx';
    var a = doc.createElement('a'); a.href = URL.createObjectURL(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = name;
    doc.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 2000);
    say('Excel file saved: ' + name);
  }
  window.tfMtnXlsx = xlsx;
  // ---------- printable page (same layout as the paper form) ----------
  function page(n) {
    var logo = location.origin + '/buildup-logo-dark.svg';
    var rows = (n.lines || []).map(function (l, k) {
      return '<tr><td class="c">' + (k + 1) + '</td><td class="c">' + E(l.item_code) + '</td><td class="pic">' + (l.photo ? '<img src="' + E(l.photo) + '">' : '') + '</td><td class="c">' + E(l.qty) + (l.unit && !/^nos$/i.test(l.unit) ? ' ' + E(l.unit) : '') + '</td><td>' + E(l.description) + '</td><td>' + E(l.remarks) + '</td></tr>';
    }).join('');
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>MTN E-' + n.note_no + '</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
      '@page{size:A4;margin:14mm}body{font-family:Arial,Helvetica,sans-serif;color:#111;margin:0;background:#f2f2f2}.sheet{background:#fff;max-width:190mm;margin:12px auto;padding:10mm 8mm}' +
      '.logo{text-align:center;margin-bottom:10px}.logo img{height:46px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #222;padding:6px 7px;font-size:12px;vertical-align:middle}' +
      '.title{text-align:center;font-weight:700;font-size:16px;letter-spacing:.5px}.hd th{width:16%;font-size:11px;text-align:center}.red{color:#c00;font-weight:700;font-size:13px}.right{text-align:center;width:22%}' +
      '.items{margin-top:8px}.items th{background:#fafafa;font-size:11px}.c{text-align:center}.pic{width:28%;text-align:center}.pic img{max-width:100%;max-height:120px;object-fit:contain}' +
      '.reason{color:#c00;font-weight:600;padding:8px 7px}.sig{display:flex;justify-content:space-between;margin-top:26px;font-size:12px}.sig>div{width:45%}.sig .r{text-align:right}.sig b{text-decoration:underline}.line{border-top:1px solid #111;margin-top:34px;padding-top:4px;font-size:11px;color:#444;width:70%}.sig .r .line{margin-left:auto}' +
      '.bar{max-width:190mm;margin:10px auto;display:flex;gap:8px;justify-content:flex-end}.bar button{font-size:14px;padding:9px 14px;border-radius:8px;border:0;background:#F15A24;color:#fff;cursor:pointer}' +
      '@media print{body{background:#fff}.sheet{margin:0;padding:0;max-width:none}.bar{display:none}}</style></head><body>' +
      '<div class="bar"><button onclick="window.tfXlsx&&window.tfXlsx()">Export to Excel</button><button onclick="window.print()">Print / Save as PDF</button></div><div class="sheet">' +
      '<div class="logo"><img src="' + E(logo) + '" alt="buildup"></div>' +
      '<table class="hd"><tr><td colspan="3" class="title">MATERIAL TRANSFER NOTE</td></tr>' +
      '<tr><th>TO</th><td class="red">' + E(n.to_text) + '</td><td class="right">SR. NO. - E-' + E(n.note_no) + '</td></tr>' +
      '<tr><th>FROM</th><td>' + E(n.from_text) + '</td><td class="right">' + E(dmy(n.note_date)) + '</td></tr>' +
      '<tr><th>LOCATION</th><td colspan="2"><b>' + E(n.location) + '</b></td></tr></table>' +
      '<table class="items"><thead><tr><th>SR. NO.</th><th>CODE</th><th>PICTURE</th><th>QTY</th><th>DESCRIPTION</th><th>REMARKS</th></tr></thead><tbody>' + rows +
      (n.reason ? '<tr><td colspan="6" class="reason">* ' + E(n.reason) + '</td></tr>' : '') +
      '<tr><td colspan="6">ORDERED BY&nbsp;&nbsp;<b>' + E(n.ordered_by) + '</b></td></tr></tbody></table>' +
      '<div class="sig"><div><b>PREPARED BY:-</b><br>' + E(n.prepared_title) + '<br>' + E(n.prepared_by) + '<div class="line">Signature</div></div>' +
      '<div class="r"><b>APPROVED BY:-</b><br>' + E(n.approved_title) + '<br>' + E(n.approved_by) + '<div class="line">Signature</div></div></div>' +
      '</div></body></html>';
  }
  function show(n, win) {
    var html = page(n);
    if (win && !win.closed) { win.document.open(); win.document.write(html); win.document.close(); try { win.tfXlsx = function () { xlsx(n, win.document); }; } catch (e) {} return; }
    var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(fr); fr.contentDocument.open(); fr.contentDocument.write(html); fr.contentDocument.close();
    setTimeout(function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) {} setTimeout(function () { fr.remove(); }, 60000); }, 900);
  }
})();
