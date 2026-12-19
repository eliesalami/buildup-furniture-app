/* ===== Reports (Owner / Manager): most used, not used, project manager record, highest value, damaged & missing ===== */
(function () {
  if (window.__tfReports) return; window.__tfReports = true;
  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function boss() { try { return role === 'owner' || role === 'manager'; } catch (e) { return false; } }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function D(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; }
  function iso(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function fmt(d) { return d ? d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : ''; }
  function num(n) { return Number(n || 0).toLocaleString(); }
  var DAY = 86400000;
  var R = { tab: null, months: 6, pmPeriod: 'all', top: 20, rank: 'unit', open: {}, dmg: 'wait', att: 'all', month: '' };
  var THEAD = 'position:sticky;top:0;background:#1b1f22;z-index:1';

  // ---------- data ----------
  function allBookings() { try { return arr(bookings).filter(function (b) { return b.status !== 'cancelled'; }); } catch (e) { return []; } }
  function lines(b) { try { return arr(bl(b.id)); } catch (e) { return []; } }
  function itemsAll() { try { return arr(items); } catch (e) { return []; } }
  function catName(id) { try { var c = arr(cats).find(function (x) { return String(x.id) === String(id); }); return c ? c.name : ''; } catch (e) { return ''; } }
  function photoOf(id) { try { return photos[id] || ''; } catch (e) { return ''; } }
  function thumb(u) { return u ? '<img src="' + E(u) + '" loading="lazy" style="width:56px;height:56px;object-fit:contain;background:#0c0e0f;border-radius:6px;cursor:zoom-in" onclick="try{zoom(this.src,\'Photo\')}catch(e){window.open(this.src)}">' : '<span class="muted small">No photo</span>'; }
  function projectsAll() { try { return arr(projects); } catch (e) { return []; } }
  function bStart(b) { return D(b.required_from || b.start_date); }
  function bEnd(b) { return D(b.required_until || b.end_date) || bStart(b); }
  function periodStart() { var d = new Date(); d.setHours(0, 0, 0, 0); d.setMonth(d.getMonth() - R.months); return d; }
  function firstUse() { var f = null; allBookings().forEach(function (b) { var c = D(b.created_at); if (c && (!f || c < f)) f = c; }); return f; }

  // ---------- 1. most used ----------
  function mostUsed() {
    var from = periodStart(), to = new Date(); to.setHours(23, 59, 59, 0); to = new Date(to.getTime() + 90 * DAY); // include confirmed bookings of the next 3 months
    var span = Math.max(1, Math.round((to - from) / DAY));
    var m = new Map();
    allBookings().forEach(function (b) {
      var s = bStart(b), e = bEnd(b); if (!s || e < from || s > to) return;
      var os = s < from ? from : s, oe = e > to ? to : e, days = Math.max(1, Math.round((oe - os) / DAY) + 1);
      lines(b).forEach(function (l) {
        var x = m.get(l.furniture_id) || { id: l.furniture_id, projects: new Set(), pieces: 0, pieceDays: 0 };
        x.projects.add(b.project_id); x.pieces += Number(l.quantity) || 0; x.pieceDays += (Number(l.quantity) || 0) * days; m.set(l.furniture_id, x);
      });
    });
    var list = Array.from(m.values()).map(function (x) {
      var it = itemsAll().find(function (i) { return i.id === x.id; }) || {};
      var stock = Number(it.quantity) || 0;
      return { photo: photoOf(x.id), code: it.item_code || '', name: it.name || it.description || '', cat: catName(it.category_id), stock: stock, projects: x.projects.size, pieces: x.pieces, use: stock ? Math.min(100, Math.round(100 * x.pieceDays / (stock * span))) : 0 };
    });
    list.sort(function (a, b) { return b.projects - a.projects || b.pieces - a.pieces; });
    return list;
  }
  // ---------- 2. not used ----------
  function notUsed() {
    var from = periodStart(), used = new Set();
    allBookings().forEach(function (b) { var e = bEnd(b); if (e && e >= from) lines(b).forEach(function (l) { used.add(l.furniture_id); }); });
    return itemsAll().filter(function (i) { return i.active !== false && !used.has(i.id); }).map(function (i) {
      return { photo: photoOf(i.id), code: i.item_code || '', name: i.name || i.description || '', cat: catName(i.category_id), stock: Number(i.quantity) || 0, shelf: i.shelf_location || '' };
    }).sort(function (a, b) { return b.stock - a.stock; });
  }
  // ---------- page ----------
  // ---------- Excel download with the photos inside (real .xlsx, built in the browser) ----------
  function xe(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function colName(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  async function smallJpeg(url) {
    var r = await fetch(url); if (!r.ok) throw new Error('photo ' + r.status);
    var bmp = await createImageBitmap(await r.blob()), max = 160, sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
    var w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
    var b = await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.82); });
    return { bytes: new Uint8Array(await b.arrayBuffer()), w: w, h: h };
  }
  async function excel(x, btn) {
    if (!window.JSZip) { say('Excel tools are still loading. Try again in a moment.'); return; }
    var label = btn.textContent; btn.disabled = true;
    try {
      var withPhotos = !!x.photos, pics = [], done = 0, total = withPhotos ? x.photos.filter(Boolean).length : 0;
      if (withPhotos) {
        var queue = x.photos.map(function (u, i) { return { u: u, i: i }; }).filter(function (q) { return q.u; });
        var worker = async function () {
          while (queue.length) {
            var q = queue.shift();
            try { pics[q.i] = await smallJpeg(q.u); } catch (e) { pics[q.i] = null; }
            done++; btn.textContent = 'Preparing photos ' + done + ' / ' + total + '…';
          }
        };
        await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
      }
      btn.textContent = 'Building Excel…';
      var ROWPT = withPhotos ? 60 : 18, PXW = 120, PXH = 76, EMU = 9525;
      var widths = x.head.map(function (h, i) { return withPhotos && i === 0 ? 17 : Math.min(48, Math.max(10, h.length + 2, ...x.rows.slice(0, 300).map(function (r) { return String(r[i] == null ? '' : r[i]).length + 2; }))); });
      var cols = '<cols>' + widths.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>';
      var title = '<row r="1" ht="24" customHeight="1"><c r="A1" t="inlineStr" s="3"><is><t>' + xe(x.name + ' — ' + fmt(new Date())) + '</t></is></c></row>';
      var head = '<row r="2" ht="20" customHeight="1">' + x.head.map(function (h, i) { return '<c r="' + colName(i) + '2" t="inlineStr" s="1"><is><t>' + xe(h) + '</t></is></c>'; }).join('') + '</row>';
      var body = x.rows.map(function (r, ri) {
        var rn = ri + 3;
        return '<row r="' + rn + '" ht="' + ROWPT + '" customHeight="1">' + r.map(function (v, ci) {
          var ref = colName(ci) + rn;
          if (typeof v === 'number') return '<c r="' + ref + '" s="' + (x.pct === ci ? 4 : 2) + '"><v>' + v + '</v></c>';
          return '<c r="' + ref + '" t="inlineStr" s="2"><is><t xml:space="preserve">' + xe(v) + '</t></is></c>';
        }).join('') + '</row>';
      }).join('');
      var lastCol = colName(x.head.length - 1), lastRow = x.rows.length + 2;
      var anchors = [], rels = [], media = [];
      if (withPhotos) pics.forEach(function (p, i) {
        if (!p) return;
        var n = media.length + 1, sc = Math.min(PXW / p.w, PXH / p.h), w = Math.round(p.w * sc), h = Math.round(p.h * sc);
        var ox = Math.round((PXW - w) / 2 + 4) * EMU, oy = Math.round((ROWPT * 96 / 72 - h) / 2) * EMU;
        media.push(p.bytes);
        rels.push('<Relationship Id="rId' + n + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image' + n + '.jpeg"/>');
        anchors.push('<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>' + ox + '</xdr:colOff><xdr:row>' + (i + 2) + '</xdr:row><xdr:rowOff>' + Math.max(0, oy) + '</xdr:rowOff></xdr:from><xdr:ext cx="' + w * EMU + '" cy="' + h * EMU + '"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="' + (n + 1) + '" name="Photo ' + n + '"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId' + n + '"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + w * EMU + '" cy="' + h * EMU + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>');
      });
      var hasDrawing = anchors.length > 0;
      var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        '<dimension ref="A1:' + lastCol + lastRow + '"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="2" topLeftCell="A3" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' + cols +
        '<sheetData>' + title + head + body + '</sheetData><autoFilter ref="A2:' + lastCol + lastRow + '"/><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>' + (hasDrawing ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
      var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        '<numFmts count="1"><numFmt numFmtId="164" formatCode="0%"/></numFmts>' +
        '<fonts count="3"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="13"/><name val="Arial"/></font></fonts>' +
        '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2B3136"/><bgColor indexed="64"/></patternFill></fill></fills>' +
        '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D4D7"/></left><right style="thin"><color rgb="FFD0D4D7"/></right><top style="thin"><color rgb="FFD0D4D7"/></top><bottom style="thin"><color rgb="FFD0D4D7"/></bottom><diagonal/></border></borders>' +
        '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
        '<cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
        '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf>' +
        '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf>' +
        '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
        '<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf></cellXfs>' +
        '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
      var sheetName = xe(x.name).slice(0, 31);
      var zip = new JSZip();
      zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + (hasDrawing ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : '') + '</Types>');
      zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
      zip.file('xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + sheetName + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + sheetName + '\'!$A$2:$' + lastCol + '$' + lastRow + '</definedName></definedNames></workbook>');
      zip.file('xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
      zip.file('xl/styles.xml', styles);
      zip.file('xl/worksheets/sheet1.xml', sheet);
      if (hasDrawing) {
        zip.file('xl/worksheets/_rels/sheet1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>');
        zip.file('xl/drawings/drawing1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' + anchors.join('') + '</xdr:wsDr>');
        zip.file('xl/drawings/_rels/drawing1.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + rels.join('') + '</Relationships>');
        media.forEach(function (b, i) { zip.file('xl/media/image' + (i + 1) + '.jpeg', b); });
      }
      var blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = x.name + ' ' + iso(new Date()) + '.xlsx';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    } catch (e) { console.error('Report export failed', e); say('The Excel file could not be built: ' + (e.message || e)); }
    finally { btn.disabled = false; btn.textContent = label; }
  }
  function say(t) { try { toast(t); } catch (e) { alert(t); } }
  function table(head, rows, aligns) {
    if (!rows.length) return '<div class="empty">Nothing to show for this period.</div>';
    return '<div style="max-height:62vh;overflow:auto"><table style="width:100%;min-width:0"><thead><tr>' + head.map(function (h, i) { return '<th style="' + THEAD + (aligns && aligns[i] ? ';text-align:' + aligns[i] : '') + '">' + h + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td' + (aligns && aligns[i] ? ' style="text-align:' + aligns[i] + '"' : '') + '>' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }
  function bar(pct) { return '<div style="display:flex;align-items:center;gap:6px"><div style="flex:1;min-width:60px;height:8px;background:#2a3034;border-radius:4px;overflow:hidden"><div style="width:' + pct + '%;height:100%;background:#F15A24"></div></div><span class="small">' + pct + '%</span></div>'; }

  // ---------- 3. project manager record ----------
  var people = null;
  async function loadPeople() {
    if (people) return people;
    var r = await sb.rpc('list_team_candidates'); people = {};
    (r.data || []).forEach(function (x) { people[x.id] = x; });
    return people;
  }
  var ROLE = { owner: 'Owner', manager: 'Manager', project_manager: 'PM', viewer: 'Viewer' };
  function pmFrom() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    if (R.pmPeriod === 'all') return null;
    if (R.pmPeriod === 'month') { d.setDate(1); return d; }
    d.setMonth(d.getMonth() - Number(R.pmPeriod)); return d;
  }
  async function perPM() {
    var ppl = await loadPeople(), from = pmFrom(), m = new Map();
    projectsAll().forEach(function (p) {
      var c = p.created_at ? new Date(p.created_at) : null; if (from && (!c || c < from)) return;
      var k = p.created_by || 'unknown', x = m.get(k);
      if (!x) { var who = ppl[k] || {}; x = { id: k, name: who.name || 'Unknown user', role: ROLE[who.role] || '', list: [] }; m.set(k, x); }
      x.list.push(p);
    });
    var out = Array.from(m.values());
    out.forEach(function (x) { x.list.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); }); });
    out.sort(function (a, b) { return b.list.length - a.list.length || a.name.localeCompare(b.name); });
    return out;
  }
  // ---------- 4. highest value items ----------
  function byValue() {
    var priced = [], missing = 0;
    itemsAll().forEach(function (i) {
      if (i.active === false) return;
      var price = Number(i.unit_price) || 0, qty = Number(i.quantity) || 0;
      if (price <= 0) { missing++; return; }
      priced.push({ photo: photoOf(i.id), code: i.item_code || '', name: i.name || i.description || '', cat: catName(i.category_id), price: price, qty: qty, total: price * qty, shelf: i.shelf_location || '' });
    });
    priced.sort(function (a, b) { return R.rank === 'unit' ? (b.price - a.price || b.total - a.total) : (b.total - a.total || b.price - a.price); });
    return { list: priced.slice(0, R.top), missing: missing, priced: priced.length };
  }
  // ---------- 5. damaged & missing (from Check return) ----------
  function damaged() {
    var out = [];
    projectsAll().forEach(function (p) {
      var c = window.tfCloseout ? window.tfCloseout(p) : null; if (!c || c.status !== 'completed') return;
      arr(c.returns).forEach(function (r) {
        [['damaged', 'Damaged'], ['missing', 'Missing']].forEach(function (k) {
          var q = Number(r[k[0]]) || 0; if (!q) return;
          out.push({ pid: p.id, fid: r.fid, type: k[0], problem: k[1], qty: q, photo: String(r.fid).indexOf('x:') === 0 ? '' : photoOf(r.fid), code: r.code || '', name: r.name || '', extra: !!r.extra, project: p.project_name || '', note: r.note || '', by: r.recorded_by || c.completed_by_name || '', at: r.recorded_at || c.completed_at || '', ap: r['approved_' + k[0]] || null });
        });
      });
    });
    out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return out;
  }
  async function approve(pid, fid, type, btn) {
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      var m = (user && user.user_metadata) || {}, name = m.full_name || m.name || m.display_name || (user && user.email) || '';
      await window.tfSaveCloseout(pid, function (c) { c.returns = arr(c.returns).map(function (r) { if (r.fid === fid) { r = Object.assign({}, r); r['approved_' + type] = { at: new Date().toISOString(), by: user && user.id, name: name }; } return r; }); return c; });
      render();
      var row = damaged().find(function (x) { return x.pid === pid && x.fid === fid && x.type === type; });
      if (window.tfAdjustStock && String(fid).indexOf('x:') !== 0 && row) {
        say('Approved. Now confirm the stock out for this item.');
        window.tfAdjustStock(fid, { dir: 'out', qty: row.qty, reason: type === 'missing' ? 'Missing' : 'Damaged', reference: row.project, note: row.note, after: function () { render(); } });
      } else say('Marked as approved – removed.');
    } catch (e) { btn.disabled = false; btn.textContent = 'Approved – removed'; say('Could not save: ' + (e.message || e)); }
  }
  function aed(n) { return 'AED ' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 }); }
  function dt(v) { var d = v ? new Date(v) : null; return d && !isNaN(d) ? fmt(d) : ''; }

  // ---------- the reports ----------
  var REPORTS = [
    { k: 'used', ico: '⭐', name: 'Most used items', desc: 'Items booked most often: worth buying more' },
    { k: 'unused', ico: '💤', name: 'Not used items', desc: 'Items that did not go to any project' },
    { k: 'pm', ico: '👤', name: 'Project Manager Record', desc: 'Each project manager and the projects he made' },
    { k: 'value', ico: '💎', name: 'Highest value items', desc: 'The most expensive items in the store' },
    { k: 'damaged', ico: '⚠️', name: 'Damaged & missing items', desc: 'Recorded in return checks: waiting for approval' },
    { k: 'attention', ico: '🛠️', name: 'Needs attention', desc: 'Items missing a photo or price, zero stock, quantities to check' },
    { k: 'monthly', ico: '🗓️', name: 'Monthly report', desc: 'What went out, came in, was transferred or trashed in a month' }
  ];
  function sel(id, opts, cur) { return '<select id="' + id + '">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; }
  function months() { return '<span class="muted small">Period</span>' + sel('tfrMonths', [[3, 'Last 3 months'], [6, 'Last 6 months'], [12, 'Last 12 months']], R.months); }

  async function body() {
    var note = '';
    var fu = firstUse(); if (fu && periodStart() < fu && (R.tab === 'used' || R.tab === 'unused')) note = '<p class="muted small" style="margin:0 0 8px">The app has been in use since ' + fmt(fu) + ', so this report only covers bookings made in the app since then.</p>';
    if (R.tab === 'used') {
      var u = mostUsed(); R.export = { name: 'Most used items', head: ['Photo', 'Code', 'Item', 'Category', 'Stock', 'Projects', 'Pieces booked', 'Booked % of time'], rows: u.map(function (x) { return ['', x.code, x.name, x.cat, x.stock, x.projects, x.pieces, x.use / 100]; }), photos: u.map(function (x) { return x.photo; }), pct: 7 };
      return { tools: months(), html: note + '<p class="muted" style="margin:0 0 8px">Items booked most often in the period and in confirmed bookings for the next 3 months. A high "booked % of time" means the item is almost always out: worth buying more.</p>' +
        table(['Photo', 'Code', 'Item', 'Category', 'Stock', 'Projects', 'Pieces', 'Booked % of time'], u.map(function (x) { return [thumb(x.photo), '<b>' + E(x.code) + '</b>', E(x.name), E(x.cat), num(x.stock), num(x.projects), num(x.pieces), bar(x.use)]; }), [0, 0, 0, 0, 'center', 'center', 'center', 0]) };
    }
    if (R.tab === 'unused') {
      var n = notUsed(), pcs = n.reduce(function (s, x) { return s + x.stock; }, 0);
      R.export = { name: 'Items not used', head: ['Photo', 'Code', 'Item', 'Category', 'Stock', 'Shelf location'], rows: n.map(function (x) { return ['', x.code, x.name, x.cat, x.stock, x.shelf]; }), photos: n.map(function (x) { return x.photo; }) };
      return { tools: months(), html: note + '<p class="muted" style="margin:0 0 8px"><b>' + num(n.length) + '</b> catalogue items (' + num(pcs) + ' pieces) did not go to any project in the period. Candidates to sell, clear or move. Biggest quantities first.</p>' +
        table(['Photo', 'Code', 'Item', 'Category', 'Stock', 'Shelf'], n.slice(0, 500).map(function (x) { return [thumb(x.photo), '<b>' + E(x.code) + '</b>', E(x.name), E(x.cat), num(x.stock), E(x.shelf)]; }), [0, 0, 0, 0, 'center', 0]) +
        (n.length > 500 ? '<p class="muted small">Showing the first 500. The download has all ' + num(n.length) + '.</p>' : '') };
    }
    if (R.tab === 'pm') {
      var list = await perPM(), total = list.reduce(function (s, x) { return s + x.list.length; }, 0);
      R.export = { name: 'Project Manager Record', head: ['Project manager', 'Role', 'Projects made', 'Project', 'Client', 'Created on', 'Delivery date'],
        rows: [].concat.apply([], list.map(function (x) { return x.list.map(function (p, i) { var d = p.project_details || {}; return [i ? '' : x.name, i ? '' : x.role, i ? '' : x.list.length, p.project_name || '', p.client_name || '', dt(p.created_at), d.furniture_delivery_date ? fmt(D(d.furniture_delivery_date)) : '']; }); })), photos: null };
      var html = '<p class="muted" style="margin:0 0 8px"><b>' + num(total) + '</b> projects made in this period. Click a project manager to see his projects. Cancelled projects are not counted.</p>';
      if (!list.length) html += '<div class="empty">No projects made in this period.</div>';
      else html += '<table style="width:100%;min-width:0"><thead><tr><th style="' + THEAD + '">Project manager</th><th style="' + THEAD + '">Role</th><th style="' + THEAD + ';text-align:center">Projects made</th><th style="' + THEAD + '"></th></tr></thead><tbody>' +
        list.map(function (x) {
          var open = !!R.open[x.id], w = Math.round(100 * x.list.length / list[0].list.length);
          var row = '<tr class="tfr-pm" data-id="' + E(x.id) + '" style="cursor:pointer"><td><b>' + (open ? '▾ ' : '▸ ') + E(x.name) + '</b></td><td>' + E(x.role) + '</td><td style="text-align:center;font-size:16px"><b>' + x.list.length + '</b></td><td style="width:35%">' + '<div style="height:8px;background:#2a3034;border-radius:4px;overflow:hidden"><div style="width:' + w + '%;height:100%;background:#F15A24"></div></div></td></tr>';
          if (open) row += '<tr><td colspan="4" style="padding:0 0 10px 22px"><table style="width:100%;min-width:0"><thead><tr><th>Project</th><th>Client</th><th>Created on</th><th>Delivery</th></tr></thead><tbody>' +
            x.list.map(function (p) { var d = p.project_details || {}; return '<tr><td>' + E(p.project_name || '') + '</td><td>' + E(p.client_name || '') + '</td><td>' + E(dt(p.created_at)) + '</td><td>' + E(d.furniture_delivery_date ? fmt(D(d.furniture_delivery_date)) : '—') + '</td></tr>'; }).join('') + '</tbody></table></td></tr>';
          return row;
        }).join('') + '</tbody></table>';
      return { tools: '<span class="muted small">Period</span>' + sel('tfrPm', [['month', 'This month'], [3, 'Last 3 months'], [6, 'Last 6 months'], [12, 'Last 12 months'], ['all', 'All time']], R.pmPeriod), html: html };
    }
    if (R.tab === 'value') {
      var v = byValue();
      R.export = { name: 'Highest value items', head: ['Photo', 'Code', 'Item', 'Category', 'Unit price (AED)', 'Quantity', 'Total value (AED)', 'Shelf location'], rows: v.list.map(function (x) { return ['', x.code, x.name, x.cat, x.price, x.qty, x.total, x.shelf]; }), photos: v.list.map(function (x) { return x.photo; }) };
      return { tools: '<span class="muted small">Show</span>' + sel('tfrTop', [[20, 'Top 20'], [30, 'Top 30'], [50, 'Top 50']], R.top) + sel('tfrRank', [['unit', 'Most expensive per piece'], ['total', 'Highest total value (price × qty)']], R.rank),
        html: '<p class="muted" style="margin:0 0 8px">' + (R.rank === 'unit' ? 'The most expensive items per piece.' : 'Where most of the money sits: unit price × quantity in stock.') + ' Handle these with extra care when loading and returning.</p>' +
          table(['Photo', 'Code', 'Item', 'Category', 'Unit price', 'Qty', 'Total value', 'Shelf'], v.list.map(function (x) { return [thumb(x.photo), '<b>' + E(x.code) + '</b>', E(x.name), E(x.cat), '<b>' + aed(x.price) + '</b>', num(x.qty), aed(x.total), E(x.shelf)]; }), [0, 0, 0, 0, 'right', 'center', 'right', 0]) +
          (v.missing ? '<p class="muted small" style="margin-top:10px">' + num(v.missing) + ' catalogue items have no price yet, so they are not in this ranking (' + num(v.priced) + ' items have a price).</p>' : '') };
    }
    if (R.tab === 'damaged') {
      var all = damaged(), list2 = all.filter(function (x) { return R.dmg === 'all' || (R.dmg === 'wait' ? !x.ap : !!x.ap); });
      var stat = function (x) { return x.ap ? 'Approved – removed by ' + (x.ap.name || '') + ' · ' + dt(x.ap.at) : 'Waiting approval'; };
      R.export = { name: 'Damaged and missing items', head: ['Photo', 'Code', 'Item', 'Problem', 'Qty', 'Project', 'Note', 'Recorded by', 'Recorded on', 'Status'], rows: list2.map(function (x) { return ['', x.code, x.name, x.problem, x.qty, x.project, x.note, x.by, dt(x.at), stat(x)]; }), photos: list2.map(function (x) { return x.photo; }) };
      var waiting = all.filter(function (x) { return !x.ap; }).length;
      return { tools: '<span class="muted small">Show</span>' + sel('tfrDmg', [['wait', 'Waiting approval'], ['done', 'Approved – removed'], ['all', 'All']], R.dmg),
        html: '<p class="muted" style="margin:0 0 8px"><b>' + num(waiting) + '</b> waiting for approval. Download the Excel to send for approval. After approval press <b>Approved – removed</b>: the app then opens the stock out for that item so you can confirm it.</p>' +
          table(['Photo', 'Code', 'Item', 'Problem', 'Qty', 'Project', 'Note', 'Recorded', 'Status'], list2.map(function (x) {
            return [thumb(x.photo), '<b>' + E(x.code) + '</b>' + (x.extra ? ' <span class="muted small">General</span>' : ''), E(x.name), '<b style="color:' + (x.type === 'missing' ? '#e5534b' : '#F15A24') + '">' + x.problem + '</b>', num(x.qty), E(x.project), E(x.note), E(x.by) + '<div class="muted small">' + E(dt(x.at)) + '</div>',
              x.ap ? '<span class="small" style="color:#4caf50">✓ Approved – removed</span><div class="muted small">' + E(x.ap.name || '') + ' · ' + E(dt(x.ap.at)) + '</div>' : '<button type="button" class="tfr-approve" data-pid="' + E(x.pid) + '" data-fid="' + E(x.fid) + '" data-type="' + x.type + '">Approved – removed</button>'];
          }), [0, 0, 0, 0, 'center', 0, 0, 0, 0]) };
    }
    if (R.tab === 'attention') {
      var A = attention(), pick = A.list.filter(function (x) { return R.att === 'all' || x.f[R.att]; });
      var chip = function (x) { var c = { photo: '#7aa7ff', price: '#e0b84c', zero: '#e5534b', qty: '#F15A24' }[x]; return '<span style="display:inline-block;border:1px solid ' + c + ';color:' + c + ';border-radius:10px;padding:1px 7px;margin:1px 3px 1px 0;font-size:11px;white-space:nowrap">' + ATT[x] + '</span>'; };
      var probs = function (x) { return Object.keys(ATT).filter(function (k) { return x.f[k]; }); };
      R.export = { name: 'Needs attention' + (R.att === 'all' ? '' : ' - ' + ATT[R.att]), head: ['Photo', 'Code', 'Item', 'Category', 'Stock', 'Needs'], rows: pick.map(function (x) { return ['', x.code, x.name, x.cat, x.stock, probs(x).map(function (k) { return ATT[k]; }).join(', ')]; }), photos: pick.map(function (x) { return x.photo; }) };
      var cards = Object.keys(ATT).map(function (k) { return '<button type="button" class="tfr-att" data-k="' + k + '" style="text-align:left;padding:10px 12px;border-radius:10px;' + (R.att === k ? 'outline:2px solid #F15A24' : '') + '"><div class="muted small">' + ATT[k] + '</div><b style="font-size:20px">' + num(A.n[k]) + '</b></button>'; }).join('');
      return { tools: '<span class="muted small">Show</span>' + sel('tfrAtt', [['all', 'Everything (' + num(A.list.length) + ' items)']].concat(Object.keys(ATT).map(function (k) { return [k, ATT[k] + ' (' + num(A.n[k]) + ')']; })), R.att),
        html: '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin-bottom:10px">' + cards + '</div>' +
          '<p class="muted" style="margin:0 0 8px">Press <b>Fix</b> to open the item and add the photo, price or correct quantity. Fixed items leave this list automatically. "Quantity to check" = items whose quantity could not be read at import (set to 0).</p>' +
          (pick.length ? table(['Photo', 'Code', 'Item', 'Category', 'Stock', 'Needs', ''], pick.slice(0, 500).map(function (x) { return [thumb(x.photo), '<b>' + E(x.code) + '</b>', E(x.name), E(x.cat), num(x.stock), probs(x).map(chip).join(''), '<button type="button" onclick="moreInfo(\'' + E(x.id) + '\')">Fix</button>']; }), [0, 0, 0, 0, 'center', 0, 0]) : '<div class="empty">Nothing here – all good.</div>') +
          (pick.length > 500 ? '<p class="muted small">Showing the first 500. The download has all ' + num(pick.length) + '.</p>' : '') };
    }
    if (R.tab === 'monthly') {
      var M = await monthly();
      var cardsM = [['Stock out', M.t.out, '#F15A24'], ['Sent to trash', M.t.trash, '#e5534b'], ['Stock in', M.t.inn, '#4caf50'], ['Transferred', M.t.tr, '#7aa7ff'], ['Transfer notes', M.t.notes, '#e0b84c'], ['Bookings made', M.t.book, '#b48cff']]
        .map(function (c) { return '<div style="border:1px solid #2c3236;border-radius:10px;padding:10px 12px"><div class="muted small">' + c[0] + '</div><b style="font-size:20px;color:' + c[2] + '">' + num(c[1]) + '</b>' + (/Stock|trash|Transf/.test(c[0]) && c[0] !== 'Transfer notes' ? ' <span class="muted small">pcs</span>' : '') + '</div>'; }).join('');
      R.export = { name: 'Monthly report ' + M.label, head: ['Photo', 'Date', 'Type', 'Code', 'Item', 'Qty', 'Details', 'Transfer note', 'By'], rows: M.rows.map(function (r) { return ['', r.date, r.type, r.code, r.name, r.qty, r.det, r.mtn, r.by]; }), photos: M.rows.map(function (r) { return r.photo; }) };
      var tcol = { 'Stock out': '#F15A24', 'Sent to trash': '#e5534b', 'Stock in': '#4caf50', 'Transfer': '#7aa7ff' };
      var html = '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:12px">' + cardsM + '</div>' +
        '<h3 style="margin:6px 0">Stock movements – ' + E(M.label) + '</h3>' +
        (M.rows.length ? table(['Photo', 'Date', 'Type', 'Code', 'Item', 'Qty', 'Details', 'MTN', 'By'], M.rows.map(function (r) { return [thumb(r.photo), E(r.date), '<b style="color:' + (tcol[r.type] || '#ccc') + '">' + r.type + '</b>', '<b>' + E(r.code) + '</b>', E(r.name), num(r.qty), E(r.det), E(r.mtn), E(r.by)]; }), [0, 0, 0, 0, 0, 'center', 0, 0, 0]) : '<div class="empty">No stock movements in this month.</div>') +
        '<h3 style="margin:14px 0 6px">Bookings made – ' + E(M.label) + '</h3>' +
        (M.books.length ? table(['Project', 'Customer', 'Period', 'Items', 'Status'], M.books.map(function (b) { return [E(b.project_name || '') + '<div class="muted small">' + E(b.project_code || '') + '</div>', E(b.customer || ''), E(fmt(D(b.required_from || b.start_date))) + ' → ' + E(fmt(D(b.required_until || b.end_date))), num(lines(b).reduce(function (s, l) { return s + Number(l.quantity || 0); }, 0)) + ' pcs', E(b.status || '')]; })) : '<div class="empty">No bookings made in this month.</div>');
      return { tools: '<span class="muted small">Month</span>' + sel('tfrMonth', M.options, M.key), html: html };
    }
    return { tools: '', html: '' };
  }

  // ---------- needs attention ----------
  var ATT = { photo: 'No photo', price: 'No price', zero: 'Zero stock', qty: 'Quantity to check' };
  function cfo(i) { var c = i && i.custom_fields; if (typeof c === 'string') { try { c = JSON.parse(c); } catch (e) { c = {}; } } return c || {}; }
  function attention() {
    var n = { photo: 0, price: 0, zero: 0, qty: 0 }, list = [];
    itemsAll().forEach(function (i) {
      if (i.active === false) return;
      var f = { photo: !photoOf(i.id), price: !(Number(i.unit_price) > 0), zero: !(Number(i.quantity) > 0), qty: /^QTY_REVIEW/i.test(String(cfo(i).review_flags || '')) };
      var any = false; Object.keys(f).forEach(function (k) { if (f[k]) { n[k]++; any = true; } });
      if (any) list.push({ id: i.id, f: f, code: i.item_code || '', name: i.description || i.name || '', cat: catName(i.category_id), stock: Number(i.quantity) || 0, photo: photoOf(i.id) });
    });
    list.sort(function (a, b) { return String(a.code).localeCompare(String(b.code), undefined, { numeric: true }); });
    return { n: n, list: list };
  }

  // ---------- monthly ----------
  var TRASHRX = /trash|dispos|scrap|damag|broken|throw|discard|write.?off/i;
  async function monthly() {
    var now = new Date(), opts = [];
    for (var k = 0; k < 13; k++) { var d = new Date(now.getFullYear(), now.getMonth() - k, 1); opts.push([iso(d).slice(0, 7), d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })]); }
    var key = R.month || opts[0][0]; R.month = key;
    var y = +key.slice(0, 4), m = +key.slice(5, 7), a = new Date(y, m - 1, 1), b = new Date(y, m, 1);
    var A = iso(a), B = iso(b), wideA = iso(new Date(y, m - 2, 1)), wideB = iso(new Date(y, m + 1, 1));
    var inM = function (x) { var d = String(x.moved_on || x.created_at || '').slice(0, 10); return d >= A && d < B; };
    var db = (function () { try { return sb; } catch (e) { return null; } })(); if (!db) throw new Error('Not connected');
    var res = await Promise.all([
      db.from('stock_movements').select('*').gte('created_at', wideA).lt('created_at', wideB).order('created_at'),
      db.from('warehouse_transfers').select('*').gte('created_at', wideA).lt('created_at', wideB).order('created_at'),
      db.from('transfer_notes').select('note_no,note_date,source_ids')
    ]);
    res.forEach(function (r) { if (r.error) throw r.error; });
    var mtn = {}; (res[2].data || []).forEach(function (n) { (n.source_ids || []).forEach(function (u) { mtn[u] = (mtn[u] ? mtn[u] + ', ' : '') + 'E-' + n.note_no; }); });
    var WH = function (w) { return w === 'uaq' ? 'Umm Al Quwain' : 'Dubai'; };
    var it = function (id) { return itemsAll().find(function (i) { return i.id === id; }) || {}; };
    var rows = [], t = { out: 0, trash: 0, inn: 0, tr: 0, notes: 0, book: 0 };
    (res[0].data || []).filter(inM).forEach(function (x) {
      var c = Number(x.change) || 0; if (!c) return;
      var txt = [x.reason, x.note].filter(Boolean).join(' – ');
      var type = c > 0 ? 'Stock in' : (TRASHRX.test(txt) ? 'Sent to trash' : 'Stock out');
      if (type === 'Stock in') t.inn += c; else if (type === 'Sent to trash') t.trash += -c; else t.out += -c;
      var i = it(x.furniture_id);
      rows.push({ d: x.moved_on || x.created_at, date: fmt(D(x.moved_on || x.created_at)), type: type, code: x.item_code || i.item_code || '', name: x.item_name || i.description || i.name || '', qty: Math.abs(c), det: txt + (x.reference ? ' (ref ' + x.reference + ')' : '') + (x.warehouse === 'uaq' ? ' · UAQ' : ''), mtn: mtn['sm:' + x.id] || '', by: x.created_by_name || '', photo: photoOf(x.furniture_id) });
    });
    (res[1].data || []).filter(inM).forEach(function (x) {
      var q = Number(x.qty) || 0; t.tr += q; var i = it(x.furniture_id);
      rows.push({ d: x.moved_on || x.created_at, date: fmt(D(x.moved_on || x.created_at)), type: 'Transfer', code: x.item_code || i.item_code || '', name: x.item_name || i.description || i.name || '', qty: q, det: WH(x.from_wh) + ' → ' + WH(x.to_wh) + (x.note ? ' – ' + x.note : ''), mtn: mtn['wt:' + x.id] || mtn[x.id] || '', by: x.created_by_name || '', photo: photoOf(x.furniture_id) });
    });
    rows.sort(function (p, q) { return String(p.d).localeCompare(String(q.d)); });
    t.notes = (res[2].data || []).filter(function (n) { var d = String(n.note_date || ''); return d >= A && d < B; }).length;
    var books = allBookings().filter(function (bk) { var d = String(bk.created_at || '').slice(0, 10); return d >= A && d < B; });
    t.book = books.length;
    return { key: key, label: opts.find(function (o) { return o[0] === key; })[1], options: opts, rows: rows, books: books, t: t };
  }

  var view = null;
  function ensureView() {
    if (view && document.body.contains(view)) return view;
    var anchor = document.getElementById('projectsView'); if (!anchor) return null;
    view = document.createElement('section'); view.id = 'tfReportsView'; view.className = 'hidden';
    anchor.parentNode.insertBefore(view, anchor.nextSibling); return view;
  }
  function home() {
    return '<div class="row"><h1 class="grow">Reports</h1><button type="button" onclick="navDashboard()">← Back to Dashboard</button></div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px;margin-top:6px">' +
      REPORTS.map(function (r) {
        return '<button type="button" class="tf-dash-action tfr-card" data-k="' + r.k + '" style="text-align:left;min-height:120px"><span class="ico" style="font-size:30px">' + r.ico + '</span><b>' + E(r.name) + '</b><small>' + E(r.desc) + '</small></button>';
      }).join('') + '</div>';
  }
  async function render() {
    var v = ensureView(); if (!v) return;
    if (!R.tab) {
      v.innerHTML = home();
      v.querySelectorAll('.tfr-card').forEach(function (b) { b.onclick = function () { window.tfOpenReports(b.dataset.k); }; });
      return;
    }
    var rep = REPORTS.find(function (r) { return r.k === R.tab; }) || REPORTS[0];
    v.innerHTML = '<div class="row"><button type="button" id="tfrBack">← All reports</button><h1 class="grow" style="margin-left:10px">' + rep.ico + ' ' + E(rep.name) + '</h1><button type="button" id="tfrCsv">⇩ Download Excel' + (R.tab === 'pm' ? '' : ' (with photos)') + '</button></div>' +
      '<div class="panel"><div class="row" id="tfrTools" style="gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px;justify-content:flex-end"></div><div id="tfrBody"><div class="empty">Loading…</div></div></div>';
    v.querySelector('#tfrBack').onclick = function () { window.tfOpenReports(); };
    var dl = v.querySelector('#tfrCsv'); dl.onclick = function () { if (R.export && !dl.disabled) excel(R.export, dl); };
    try {
      var out = await body();
      v.querySelector('#tfrTools').innerHTML = out.tools; v.querySelector('#tfrBody').innerHTML = out.html;
      var on = function (id, fn) { var e = v.querySelector('#' + id); if (e) e.onchange = function () { fn(e.value); render(); }; };
      on('tfrMonths', function (x) { R.months = +x; });
      on('tfrPm', function (x) { R.pmPeriod = x === 'all' || x === 'month' ? x : +x; R.open = {}; });
      on('tfrTop', function (x) { R.top = +x; });
      on('tfrRank', function (x) { R.rank = x; });
      on('tfrDmg', function (x) { R.dmg = x; });
      on('tfrAtt', function (x) { R.att = x; });
      on('tfrMonth', function (x) { R.month = x; });
      v.querySelectorAll('.tfr-att').forEach(function (b) { b.onclick = function () { R.att = R.att === b.dataset.k ? 'all' : b.dataset.k; render(); }; });
      v.querySelectorAll('.tfr-approve').forEach(function (b) { b.onclick = function () { approve(b.dataset.pid, b.dataset.fid, b.dataset.type, b); }; });
      v.querySelectorAll('.tfr-pm').forEach(function (tr) { tr.onclick = function () { var id = tr.dataset.id; R.open[id] = !R.open[id]; render(); }; });
    } catch (e) { v.querySelector('#tfrBody').innerHTML = '<div class="empty">Could not build the report: ' + E(e.message || e) + '</div>'; }
  }
  window.tfOpenReports = function (k) {
    if (!boss()) return;
    R.tab = k || null;
    try { hideAppPages(); } catch (e) {}
    var v = ensureView(); if (!v) return; v.classList.remove('hidden');
    try { setActiveNav(''); } catch (e) {}
    try { document.body.classList.remove('tf-catalog-active'); var sf = document.getElementById('tf-catalog-sticky-filters'); if (sf) sf.style.display = 'none'; } catch (e) {}
    people = null; render(); window.scrollTo(0, 0);
  };

  // ---------- dashboard button (last line) + hide the page when another page opens ----------
  function wire() {
    // the buildup logo / name at the top goes back to the Dashboard (everyone)
    var brand = document.querySelector('header > div:first-child');
    if (brand && !brand.dataset.tfHome && typeof navDashboard === 'function') {
      brand.dataset.tfHome = '1'; brand.style.cursor = 'pointer'; brand.title = 'Back to Dashboard';
      brand.addEventListener('click', function () { try { navDashboard(); window.scrollTo(0, 0); } catch (e) {} });
    }
    if (!boss()) return;
    if (typeof hideAppPages === 'function' && !hideAppPages.__tfr) {
      var base = hideAppPages, w = function () { var v = document.getElementById('tfReportsView'); if (v) v.classList.add('hidden'); return base.apply(this, arguments); };
      w.__tfr = true; window.hideAppPages = w;
    }
    var actions = document.querySelector('#dashboardView .tf-dash-actions');
    if (actions && !actions.querySelector('.tfr-dash')) {
      var row = actions.querySelector('.tf-dash-row-reports'); if (!row) { row = document.createElement('div'); row.className = 'tf-dash-row tf-dash-row-reports'; }
      var d = document.createElement('button'); d.type = 'button'; d.className = 'tf-dash-action tfr-dash';
      d.innerHTML = '<span class="ico">📈</span><b>Reports</b><small>Most used, not used, PM record, value, damaged &amp; missing, needs attention, monthly</small>';
      d.onclick = function () { window.tfOpenReports(); }; row.appendChild(d); if (!row.parentNode) actions.appendChild(row);
    }
  }
  window.tfReportsDash = function () { try { wire(); } catch (e) {} };
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wire(); } catch (e) { console.warn('Reports', e); } }, 150); })
    .observe(document.documentElement, { childList: true, subtree: true });
})();
