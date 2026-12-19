/* buildup - Project Delivery Order export.
   Fills the original form (header, logo, styles) directly, so the layout always
   matches the template: any number of items, the footer moves down, pictures are
   fitted inside their cell, and the print area follows the content. */
(function (g) {
  var PREPARED_BY = 'Elie Salami';
  var EMU = 9525, COL_F_PX = 110, ROW_PX = 58 * 96 / 72;
  var Q = String.fromCharCode(34);

  function esc(s) {
    var t = Array.from(String(s == null ? '' : s)).filter(function (c) { var k = c.charCodeAt(0); return k >= 32 || k === 9 || k === 10 || k === 13; }).join('');
    return t.split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split(Q).join('&quot;');
  }
  function b64ToBytes(b64) {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(b64, 'base64'));
    var bin = atob(b64), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }

  async function buildupLogoPng() {
    var res = await fetch('/buildup-logo-dark.svg', { cache: 'no-store' });
    if (!res.ok) throw new Error('Build-Up logo could not be loaded.');
    var bmp = await createImageBitmap(await res.blob());
    var cv = document.createElement('canvas'); cv.width = 680; cv.height = 160;
    var cx = cv.getContext('2d'); cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height);
    var sc = Math.min(cv.width / bmp.width, cv.height / bmp.height), dw = bmp.width * sc, dh = bmp.height * sc;
    cx.drawImage(bmp, 0, (cv.height - dh) / 2, dw, dh);
    var out = await new Promise(function (ok) { cv.toBlob(ok, 'image/png'); });
    if (!out) throw new Error('Build-Up logo image could not be prepared.');
    return new Uint8Array(await out.arrayBuffer());
  }
  function serial(d) { return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) + 25569; }
  function str(ref, s, t) { return t === '' || t == null ? `<c r='${ref}' s='${s}'/>` : `<c r='${ref}' s='${s}' t='inlineStr'><is><t xml:space='preserve'>${esc(t)}</t></is></c>`; }
  function num(ref, s, n) { return `<c r='${ref}' s='${s}'><v>${n}</v></c>`; }
  function row(r, ht, cells) { return `<row r='${r}' spans='1:7' ht='${ht}' customHeight='1'>${cells}</row>`; }
  function fill(cols, r, s) { return cols.split('').map(function (c) { return `<c r='${c}${r}' s='${s}'/>`; }).join(''); }

  // split <sheetData> into rows (handles self-closing rows)
  function splitRows(xml) {
    var out = [], pos = 0, k, reNum = new RegExp('r=' + Q + '([0-9]+)' + Q);
    while ((k = xml.indexOf('<row ', pos)) >= 0) {
      var gt = xml.indexOf('>', k), selfClosing = xml.charAt(gt - 1) === '/';
      var end = selfClosing ? gt + 1 : xml.indexOf('</row>', gt) + 6;
      out.push({ r: parseInt(reNum.exec(xml.slice(k, gt))[1], 10), xml: xml.slice(k, end) });
      pos = end;
    }
    return out;
  }
  function setCell(rowXml, ref, text, asNumber) {
    var re = new RegExp('<c r=' + Q + ref + Q + '[^>]*?(?:[/]>|>[^]*?<[/]c>)');
    var m = re.exec(rowXml); if (!m) return rowXml;
    var sm = new RegExp(' s=' + Q + '([0-9]+)' + Q).exec(m[0]), s = sm ? sm[1] : 0;
    return rowXml.replace(re, asNumber ? num(ref, s, text) : str(ref, s, text));
  }
  function toSerialOrText(v) {
    var m = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/.exec(String(v || ''));
    if (m) return { n: serial(new Date(+m[1], +m[2] - 1, +m[3])) };
    return { t: v || '' };
  }

  // Browser: fetch a picture and shrink it to a small JPEG (also converts webp/png).
  async function browserPicture(url, path) {
    var res = await fetch(url); if (!res.ok) throw new Error('Photo request failed: ' + res.status);
    var blob = await res.blob();
    try {
      var bmp = await createImageBitmap(blob), max = 360, sc = Math.min(1, max / Math.max(bmp.width, bmp.height));
      var w = Math.max(1, Math.round(bmp.width * sc)), h = Math.max(1, Math.round(bmp.height * sc));
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); cx.drawImage(bmp, 0, 0, w, h);
      var out = await new Promise(function (ok) { cv.toBlob(ok, 'image/jpeg', 0.85); });
      if (!out) throw new Error('Could not convert the photo.');
      return { bytes: new Uint8Array(await out.arrayBuffer()), ext: 'jpeg', w: w, h: h };
    } catch (e) {
      var ext = String(path || '').split('.').pop().toLowerCase();
      if (ext === 'jpg') ext = 'jpeg';
      if (ext !== 'jpeg' && ext !== 'png') throw e;
      return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: ext, w: 100, h: 69 };
    }
  }

  g.tfBuildDeliveryOrder = async function (ctx) {
    var JSZip = ctx.JSZip, p = ctx.project || {}, requestedBy = ctx.requestedBy || p.requested_by || '', projectReference = p.project_reference || p.delivery_reference || '', deliveryListReference = p.delivery_list_reference || '';
    var zip = await JSZip.loadAsync(b64ToBytes(ctx.templateB64));
    var sheet = await zip.file('xl/worksheets/sheet1.xml').async('string');
    var drawingXml = await zip.file('xl/drawings/drawing1.xml').async('string');
    var workbook = await zip.file('xl/workbook.xml').async('string');
    var types = await zip.file('[Content_Types].xml').async('string');

    var sdStart = sheet.indexOf('<sheetData>') + 11, sdEnd = sheet.indexOf('</sheetData>');
    var rows = splitRows(sheet.slice(sdStart, sdEnd));
    var header = rows.filter(function (r) { return r.r <= 8; }).map(function (r) { return r.xml; });
    header = header.map(function (x) { if (x.indexOf('<row r=' + Q + '7' + Q) === 0) return row(7, 18, str('A7', 10, 'PROJECT REF.') + fill('B', 7, 15) + str('C7', 16, deliveryListReference || projectReference) + fill('DEFG', 7, 18)); if (x.indexOf('<row r=' + Q + '8' + Q) === 0) return row(8, 6, ''); return x; });
    if (!header.some(function (x) { return /^<row r=["']8["']/.test(x); })) header.push(row(8, 6, ''));

    // ---- header fields (rows 3-6)
    var d6 = toSerialOrText(p.start_date);
    function hdr(r, fn) { for (var i = 0; i < header.length; i++) if (header[i].indexOf('<row r=' + Q + r + Q) === 0) header[i] = fn(header[i]); }
    hdr(3, function (x) { return setCell(x, 'C3', p.client_name || ''); });
    hdr(4, function (x) { x = setCell(x, 'C4', p.project_name || ''); return setCell(x, 'F4', serial(new Date()), true); });
    hdr(5, function (x) { return setCell(x, 'C5', p.location || ''); });
    hdr(6, function (x) { x = d6.n ? setCell(x, 'C6', d6.n, true) : setCell(x, 'C6', d6.t); return setCell(x, 'F6', p.stand_size || ''); });

    // ---- group the booked lines by category
    var items = ctx.items || [], cats = ctx.cats || [], grouped = new Map();
    (ctx.lines || []).forEach(function (line) {
      var item = items.find(function (x) { return x.id === line.furniture_id; }) || {};
      var cat = (cats.find(function (x) { return x.id === item.category_id; }) || {}).name || 'OTHER ITEMS';
      if (!grouped.has(cat)) grouped.set(cat, []);
      grouped.get(cat).push({ line: line, item: item });
    });
    var groups = Array.from(grouped.entries()).sort(function (a, b) { var L = ctx.groupLast || [], ra = L.indexOf(a[0]) + 1, rb = L.indexOf(b[0]) + 1; return ra - rb || a[0].localeCompare(b[0], undefined, { numeric: true }); });

    // ---- pictures
    var getPic = ctx.getPicture || browserPicture, pics = new Map(), media = [], anchors = [], rels = [], nextId = 10;
    async function pictureFor(item) {
      var url = (ctx.photos || {})[item.id], path = (ctx.photoPaths || {})[item.id];
      if (!url) return null;
      if (!pics.has(item.id)) {
        try {
          var pic = await getPic(url, path), n = media.length + 1, rid = 'rId' + (100 + n), file = 'photo' + n + '.' + pic.ext;
          media.push({ file: file, bytes: pic.bytes, ext: pic.ext });
          rels.push(`<Relationship Id='${rid}' Type='http://schemas.openxmlformats.org/officeDocument/2006/relationships/image' Target='../media/${file}'/>`);
          pics.set(item.id, { rid: rid, w: pic.w, h: pic.h });
        } catch (e) { if (typeof console !== 'undefined') console.warn('Photo export skipped', item.id, e); pics.set(item.id, null); }
      }
      return pics.get(item.id);
    }
    function anchor(r, pic) {
      var maxW = COL_F_PX - 10, maxH = ROW_PX - 8, sc = Math.min(maxW / pic.w, maxH / pic.h), w = Math.round(pic.w * sc), h = Math.round(pic.h * sc);
      var cx = w * EMU, cy = h * EMU, ox = Math.round((COL_F_PX - w) / 2 * EMU), oy = Math.round((ROW_PX - h) / 2 * EMU), id = nextId++;
      return `<xdr:oneCellAnchor><xdr:from><xdr:col>5</xdr:col><xdr:colOff>${ox}</xdr:colOff><xdr:row>${r - 1}</xdr:row><xdr:rowOff>${oy}</xdr:rowOff></xdr:from><xdr:ext cx='${cx}' cy='${cy}'/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id='${id}' name='Photo ${id}'/><xdr:cNvPicPr><a:picLocks noChangeAspect='1'/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r='http://schemas.openxmlformats.org/officeDocument/2006/relationships' r:embed='${pic.rid}'/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x='0' y='0'/><a:ext cx='${cx}' cy='${cy}'/></a:xfrm><a:prstGeom prst='rect'><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    }

    // ---- item rows (styles come from the form: 8/9 category, 2/3/11 items)
    var body = [], merges = ['A7:B7', 'C7:G7'], r = 9, serialNo = 1, firstItem = null, lastItem = null;
    for (var gi = 0; gi < groups.length; gi++) {
      var name = String(groups[gi][0]).toUpperCase(), entries = groups[gi][1];
      body.push(row(r, 18, str('A' + r, 8, name) + fill('BCDEFG', r, 9)));
      merges.push('A' + r + ':G' + r); r++;
      for (var ei = 0; ei < entries.length; ei++) {
        var line = entries[ei].line, item = entries[ei].item;
        if (firstItem === null) firstItem = r;
        lastItem = r;
        body.push(row(r, 58,
          num('A' + r, 2, serialNo++) +
          str('B' + r, 2, line.item_code || item.item_code || '') +
          str('C' + r, 3, line.description || item.description || item.name || '') +
          num('D' + r, 11, Number(line.quantity || 0)) +
          str('E' + r, 11, item.unit || 'NOS.') +
          `<c r='F${r}' s='2'/>` +
          str('G' + r, 3, item.notes || '')));
        var pic = await pictureFor(item);
        if (pic) anchors.push(anchor(r, pic));
        r++;
      }
    }
    // ---- footer (same look as the form)
    body.push(`<row r='${r}' spans='1:7' ht='6' customHeight='1'/>`); r++;
    var f = r, f1 = f + 1, f2 = f + 2;
    body.push(row(f, 15, str('A' + f, 10, 'REQUESTED BY') + fill('BC', f, 10) + str('D' + f, 10, 'PREPARED BY') + fill('EFG', f, 10)));
    body.push(row(f1, 30, str('A' + f1, 26, requestedBy) + fill('BC', f1, 27) + str('D' + f1, 26, PREPARED_BY) + fill('EFG', f1, 27)));
    body.push(row(f2, 22.05, `<c r='A${f2}' s='4'/>` + fill('BCDEFG', f2, 5)));
    merges.push('A' + f + ':C' + f, 'D' + f + ':G' + f, 'A' + f1 + ':C' + f1, 'D' + f1 + ':G' + f1, 'A' + f2 + ':G' + f2);
    var last = f2;

    // ---- assemble the sheet
    var head = sheet.slice(0, sdStart), tail = sheet.slice(sdEnd);
    head = head.replace(new RegExp('<dimension ref=' + Q + '[^' + Q + ']*' + Q + '[/]>'), `<dimension ref='A1:G${last}'/>`);
    var oldMerges = tail.match(new RegExp('<mergeCell ref=' + Q + '[^' + Q + ']+' + Q + '[/]>', 'g')) || [];
    var keep = oldMerges.filter(function (m) { return parseInt(/[A-Z]+([0-9]+)/.exec(m)[1], 10) <= 8; }).concat(merges.map(function (m) { return `<mergeCell ref='${m}'/>`; }));
    tail = tail.replace(/<mergeCells[^]*?<[/]mergeCells>/, `<mergeCells count='${keep.length}'>${keep.join('')}</mergeCells>`);
    var dv = firstItem ? `<dataValidations count='1'><dataValidation type='list' allowBlank='1' sqref='E${firstItem}:E${lastItem}'><formula1>&quot;NOS.,SET,ROLL,PCS,SQM,BOX&quot;</formula1></dataValidation></dataValidations>` : '';
    tail = tail.replace(/<dataValidations[^]*?<[/]dataValidations>/, dv);
    zip.file('xl/worksheets/sheet1.xml', head + header.join('') + body.join('') + tail);

    // ---- drawing: keep the logo exactly as in the form, add the photos
    var rootEnd = drawingXml.indexOf('>', drawingXml.indexOf('<xdr:wsDr')) + 1;
    var logo = /<xdr:oneCellAnchor>[^]*?<[/]xdr:oneCellAnchor>/.exec(drawingXml)[0];
    zip.file('xl/drawings/drawing1.xml', drawingXml.slice(0, rootEnd) + logo + anchors.join('') + '</xdr:wsDr>');
    var relsPath = 'xl/drawings/_rels/drawing1.xml.rels', relsXml = await zip.file(relsPath).async('string');
    relsXml = relsXml.replace('</Relationships>', rels.join('') + '</Relationships>');
    zip.file(relsPath, relsXml);
    try { zip.file('xl/media/image2.png', await buildupLogoPng()); }
    catch (logoError) { if (typeof console !== 'undefined') console.warn('Build-Up logo replacement skipped; original template logo retained.', logoError); }
    media.forEach(function (m) { zip.file('xl/media/' + m.file, m.bytes); });
    if (media.some(function (m) { return m.ext === 'jpeg'; }) && types.indexOf('Extension=' + Q + 'jpeg' + Q) < 0) {
      types = types.replace('<Default Extension=' + Q + 'png' + Q, '<Default Extension=' + Q + 'jpeg' + Q + ' ContentType=' + Q + 'image/jpeg' + Q + '/><Default Extension=' + Q + 'png' + Q);
    }
    zip.file('[Content_Types].xml', types);
    workbook = workbook.replace(new RegExp('(_xlnm[.]Print_Area' + Q + '[^>]*>[^<]*[$]G[$])[0-9]+'), '$1' + last);
    zip.file('xl/workbook.xml', workbook);
    return await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  };
  if (typeof module !== 'undefined') module.exports = g.tfBuildDeliveryOrder;
})(typeof window !== 'undefined' ? window : globalThis);

/* Load the extra features: areas, team, last change, reports, finished projects, phone layout */
(function () {
  function add() {
    if (document.getElementById('tf-areas-js') || !document.body) return;
    [['tf-areas-js', '/project-areas.js?v=20261214d'], ['tf-team-js', '/project-team.js?v=20261213'], ['tf-last-js', '/project-last-change.js?v=20261213'], ['tf-reports-js', '/project-reports.js?v=20261219b'], ['tf-closeout-js', '/project-closeout.js?v=20261219'], ['tf-mobile-js', '/project-mobile.js?v=20261213'], ['tf-nav-js', '/project-nav.js?v=2'], ['tf-stock-js', '/project-stock.js?v=6'], ['tf-share-js', '/project-share.js?v=10'], ['tf-search-js', '/project-search.js?v=1'], ['tf-warehouse-js', '/project-warehouse.js?v=4'], ['tf-details-js', '/project-details.js?v=1'], ['tf-card-js', '/project-card.js?v=8'], ['tf-limits-js', '/project-limits.js?v=1'], ['tf-mtn-js', '/project-mtn.js?v=7'], ['tf-subgroup-js', '/project-subgroup.js?v=3'], ['tf-addform-js', '/project-addform.js?v=3'], ['tf-busy-js', '/project-busy.js?v=1'], ['tf-back-js', '/project-back.js?v=7']].forEach(function (x) { var s = document.createElement('script'); s.id = x[0]; s.src = x[1]; document.body.appendChild(s); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else setTimeout(add, 0);
})();
