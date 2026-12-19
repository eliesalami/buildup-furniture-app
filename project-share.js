/* Share one furniture item as a picture card (photo + code + name + size + qty). */
(function () {
  'use strict';
  var ICON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>';
  var S = { id: null, blob: null, url: '' };

  function item(id) { try { return items.find(function (x) { return x.id === id; }); } catch (e) { return null; } }
  function catName(i) { try { var c = cats.find(function (x) { return String(x.id) === String(i.category_id); }); return c ? c.name : ''; } catch (e) { return ''; } }
  function title(i) { return i.description || i.name || ''; }
  function fname(i) { return ('Buildup ' + (i.item_code || 'item')).replace(/[^\w .-]/g, '_') + '.jpg'; }
  function canFiles() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.jpg', { type: 'image/jpeg' })] })); } catch (e) { return false; }
  }

  // ---------- picture card ----------
  function loadImg(src) {
    return fetch(src).then(function (r) { if (!r.ok) throw Error('photo'); return r.blob(); })
      .then(function (b) { return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = URL.createObjectURL(b); }); });
  }
  function wrap(ctx, text, maxW, maxLines) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    words.forEach(function (w) { var t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); var l = lines[maxLines - 1]; while (ctx.measureText(l + '…').width > maxW && l.length) l = l.slice(0, -1); lines[maxLines - 1] = l + '…'; }
    return lines;
  }
  async function makeCard(i) {
    var W = 1080, H = 1350, P = 64, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), F = 'Inter, "Segoe UI", Arial, sans-serif';
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    try { var logo = await loadImg('/buildup-logo-dark.svg'); x.drawImage(logo, P - 8, 46, 300, 300 * 176 / 687); } catch (e) { x.fillStyle = '#0a0a0a'; x.font = '700 52px ' + F; x.fillText('Buildup', P, 104); }
    x.fillStyle = '#6b6b6b'; x.font = '500 26px ' + F; x.textAlign = 'right'; x.fillText('Furniture catalogue', W - P, 104); x.textAlign = 'left';
    var py = 150, ph = 760; x.fillStyle = '#f3f3f1'; x.fillRect(P, py, W - 2 * P, ph);
    var pic = null; try { pic = photos[i.id]; } catch (e) {}
    if (pic) { try { var im = await loadImg(pic), s = Math.min((W - 2 * P - 40) / im.width, (ph - 40) / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, (W - w) / 2, py + (ph - h) / 2, w, h); } catch (e) { pic = null; } }
    if (!pic) { x.fillStyle = '#9a9a9a'; x.font = '500 34px ' + F; x.textAlign = 'center'; x.fillText('No photo', W / 2, py + ph / 2); x.textAlign = 'left'; }
    x.fillStyle = '#FF4900'; x.fillRect(P, py + ph, W - 2 * P, 8);
    var y = py + ph + 72;
    x.fillStyle = '#FF4900'; x.font = '700 40px ' + F; x.fillText(i.item_code || 'No code', P, y);
    var cat = catName(i); if (cat) { x.fillStyle = '#6b6b6b'; x.font = '500 28px ' + F; x.textAlign = 'right'; x.fillText(cat, W - P, y); x.textAlign = 'left'; }
    x.fillStyle = '#0a0a0a'; x.font = '700 44px ' + F;
    wrap(x, title(i), W - 2 * P, 2).forEach(function (l) { y += 58; x.fillText(l, P, y); });
    y += 52; x.fillStyle = '#444'; x.font = '500 30px ' + F;
    if (i.dimension) { wrap(x, 'Size: ' + i.dimension, W - 2 * P, 1).forEach(function (l) { x.fillText(l, P, y); }); y += 46; }
    x.fillText('In store: ' + Number(i.quantity || 0) + ' ' + (i.unit || ''), P, y);
    var h2 = Math.min(H, Math.ceil(y + 60)), c2 = document.createElement('canvas'); c2.width = W; c2.height = h2;
    var x2 = c2.getContext('2d'); x2.drawImage(c, 0, 0); x2.fillStyle = '#FF4900'; x2.fillRect(0, h2 - 12, W, 12);
    return new Promise(function (ok) { c2.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.9); });
  }

  // ---------- clean: classic design without the grey box and empty space ----------
  async function makeCardNew(i) {
    var W = 1080, P = 56, F = 'Inter, "Segoe UI", Arial, sans-serif';
    var pic = null; try { pic = photos[i.id]; } catch (e) {}
    var im = null; if (pic) { try { im = await loadImg(pic); } catch (e) { im = null; } }
    var FP = 46, pw = W - 2 * P, fw = W - 2 * FP;
    // photo area follows the photo shape (from wide 16:10 up to a little taller than square)
    var ph = im ? Math.round(Math.max((W - 92) * 0.62, Math.min((W - 92) * 1.05, (W - 112) * im.height / im.width + 20))) : 520;
    var m = document.createElement('canvas').getContext('2d'); m.font = '700 46px ' + F;
    var nameLines = wrap(m, title(i), pw, 2);
    var top = 150, H = top + ph + 8 + 66 + nameLines.length * 58 + 50 + (i.dimension ? 44 : 0) + 40 + 12;
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
    try {
      var logo = await loadImg('/buildup-logo-dark.svg'), lw = 340, lh = lw * 176 / 687, lx = P - 8, ly = 34;
      x.drawImage(logo, lx, ly, lw, lh);
      // make the "buildup" word a little bolder (the square mark stays as it is)
      x.save(); x.beginPath(); x.rect(lx + lh * 1.02, ly - 4, lw, lh + 8); x.clip();
      [[1.2, 0], [0, 0.8], [1.2, 0.8], [0.6, 0.4]].forEach(function (d) { x.drawImage(logo, lx + d[0], ly + d[1], lw, lh); });
      x.restore();
    } catch (e) { x.fillStyle = '#0a0a0a'; x.font = '800 60px ' + F; x.fillText('Buildup', P, 100); }
    x.fillStyle = '#6b6b6b'; x.font = '500 26px ' + F; x.textAlign = 'right'; x.fillText('Furniture catalogue', W - P, 88); x.textAlign = 'left';
    if (im) { var ip = 10, s = Math.min((fw - 2 * ip) / im.width, (ph - 2 * ip) / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, FP + (fw - w) / 2, top + (ph - h) / 2, w, h); }
    else { x.fillStyle = '#f3f3f1'; x.fillRect(FP, top, fw, ph); x.fillStyle = '#9a9a9a'; x.font = '500 34px ' + F; x.textAlign = 'center'; x.fillText('No photo', W / 2, top + ph / 2); x.textAlign = 'left'; }
    x.strokeStyle = '#a9a9a5'; x.lineWidth = 3; x.strokeRect(FP + 1.5, top + 1.5, fw - 3, ph);
    x.fillStyle = '#FF4900'; x.fillRect(FP, top + ph, fw, 8);
    var y = top + ph + 8 + 66;
    x.fillStyle = '#FF4900'; x.font = '700 40px ' + F; x.fillText(i.item_code || 'No code', P, y);
    var cat = catName(i); if (cat) { x.fillStyle = '#6b6b6b'; x.font = '500 28px ' + F; x.textAlign = 'right'; x.fillText(cat, W - P, y); x.textAlign = 'left'; }
    x.fillStyle = '#0a0a0a'; x.font = '700 46px ' + F;
    nameLines.forEach(function (l) { y += 58; x.fillText(l, P, y); });
    y += 50; x.fillStyle = '#444'; x.font = '500 30px ' + F;
    if (i.dimension) { wrap(x, 'Size: ' + i.dimension, pw, 1).forEach(function (l) { x.fillText(l, P, y); }); y += 44; }
    x.fillText('In store: ' + Number(i.quantity || 0) + ' ' + (i.unit || ''), P, y);
    x.fillStyle = '#FF4900'; x.fillRect(0, H - 12, W, 12);
    return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.92); });
  }
  function look() { try { return localStorage.getItem('tfShareLook2') || 'new'; } catch (e) { return 'new'; } }
  function setLook(v) { try { localStorage.setItem('tfShareLook2', v); } catch (e) {} }

  // ---------- share window ----------
  window.tfShareItem = async function (id, fromInfo) {
    var i = item(id); if (!i) { toast('Furniture item not found.'); return; }
    S.id = id; S.blob = null; if (S.url) { URL.revokeObjectURL(S.url); S.url = ''; }
    var files = canFiles();
    modal('Share picture',
      '<div class="tfsh-look" style="display:flex;gap:6px;justify-content:center;margin-bottom:10px"><button type="button" data-look="new">Clean</button><button type="button" data-look="classic">Classic</button></div>' +
      '<div class="tfsh-prev"><span class="muted">Preparing picture…</span></div>' +
      (files ? '' : '<div class="muted small" style="margin-top:8px">This browser can\'t send pictures to other apps. Save the picture and attach it in WhatsApp, email or any app.</div>'),
      (fromInfo ? '<button id="tfshBack">Back</button>' : '<button onclick="closeModal()">Close</button>') +
      (files ? '<button id="tfshSave">Save image</button><button class="primary tfsh-go" id="tfshGo">' + ICON + ' Share</button>'
             : '<button class="primary" id="tfshSave">Save image</button>'));
    var box = document.querySelector('#modalRoot .modalbox');
    var back = box.querySelector('#tfshBack'); if (back) back.onclick = function () { moreInfo(id); };
    box.querySelector('#tfshSave').onclick = function () { save(i); };
    var go = box.querySelector('#tfshGo'); if (go) go.onclick = function () { share(i); };
    var build = async function () {
      var lk = look();
      box.querySelectorAll('.tfsh-look button').forEach(function (b) { var on = b.dataset.look === lk; b.className = on ? 'primary' : ''; });
      S.blob = null;
      try {
        var blob = lk === 'classic' ? await makeCard(i) : await makeCardNew(i);
        if (S.id !== id || !document.body.contains(box) || look() !== lk) return;
        if (S.url) URL.revokeObjectURL(S.url);
        S.blob = blob; S.url = URL.createObjectURL(blob);
        box.querySelector('.tfsh-prev').innerHTML = '<img src="' + S.url + '" alt="Item picture">';
      } catch (e) { box.querySelector('.tfsh-prev').innerHTML = '<span class="muted">Could not prepare the picture. Please try again.</span>'; }
    };
    box.querySelectorAll('.tfsh-look button').forEach(function (b) { b.onclick = function () { if (look() === b.dataset.look) return; setLook(b.dataset.look); box.querySelector('.tfsh-prev').innerHTML = '<span class="muted">Preparing picture…</span>'; build(); }; });
    await build();
  };
  function save(i) {
    if (!S.blob) { toast('The picture is still being prepared.'); return; }
    var a = document.createElement('a'); a.href = S.url; a.download = fname(i); document.body.appendChild(a); a.click(); a.remove();
  }
  async function share(i) {
    if (!S.blob) { toast('The picture is still being prepared.'); return; }
    try { await navigator.share({ files: [new File([S.blob], fname(i), { type: 'image/jpeg' })] }); }
    catch (e) { if (!e || e.name !== 'AbortError') { toast('Could not open sharing, so the picture was saved instead.'); save(i); } }
  }

  // ---------- Share button inside More Info ----------
  function wrapInfo() {
    if (typeof moreInfo !== 'function' || moreInfo.__tfsh) return;
    var base = moreInfo;
    var w = async function (id) {
      var out = await base.apply(this, arguments);
      try {
        var box = document.querySelector('#modalRoot .modalbox'); if (!box || box.querySelector('.tfsh-btn')) return out;
        var foot = box.querySelector(':scope > .row:last-child');
        var b = document.createElement('button'); b.type = 'button'; b.className = 'tfsh-btn'; b.innerHTML = ICON + ' Share';
        b.onclick = function () { window.tfShareItem(id, true); };
        if (foot) foot.insertBefore(b, foot.children[1] || null);
      } catch (e) { console.warn('Share', e); }
      return out;
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfsh = true; window.moreInfo = w; try { moreInfo = w; } catch (e) {}
  }

  // ---------- Share icon to the left of "More Info" on each catalogue card ----------
  function addIcons(root) {
    (root || document).querySelectorAll('#items article.item button[onclick^="moreInfo("]').forEach(function (more) {
      var prev = more.previousElementSibling; if (prev && prev.classList.contains('tfsh-ico')) return;
      var m = more.getAttribute('onclick').match(/moreInfo\('([^']+)'\)/); if (!m) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'tfsh-ico'; b.title = 'Share picture'; b.setAttribute('aria-label', 'Share picture'); b.innerHTML = ICON;
      b.onclick = function (ev) { ev.stopPropagation(); window.tfShareItem(m[1]); };
      more.parentNode.insertBefore(b, more);
    });
  }
  var obsOn = false;
  function watch() {
    var host = document.getElementById('items'); if (!host) return false; if (obsOn) return true;
    obsOn = true; addIcons(host);
    new MutationObserver(function () { addIcons(host); }).observe(host, { childList: true, subtree: true });
    return true;
  }

  var css = document.createElement('style');
  css.textContent = '.tfsh-prev{display:flex;justify-content:center;align-items:center;min-height:200px;background:rgba(255,255,255,.03);border-radius:10px;padding:10px}' +
    '.tfsh-prev img{max-width:100%;max-height:62vh;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.35)}' +
    '.tfsh-btn,.tfsh-go{display:inline-flex;align-items:center;gap:6px}' +
    '.tfsh-ico{display:inline-flex;align-items:center;justify-content:center;padding:0 !important;width:38px;min-width:38px;height:38px;flex:none}' +
    '.tfsh-ico:hover{color:#FF4900;border-color:#FF4900}';
  document.head.appendChild(css);

  var tries = 0, iv = setInterval(function () {
    wrapInfo(); var ok = watch();
    if (((typeof moreInfo === 'function' && moreInfo.__tfsh) && ok) || ++tries > 600) clearInterval(iv);
  }, 100);
  wrapInfo(); watch();
})();
