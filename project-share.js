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

  // ---------- new look: full-width photo + dark info panel ----------
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  async function makeCardNew(i) {
    var W = 1080, P = 60, F = 'Inter, "Segoe UI", Arial, sans-serif';
    var pic = null; try { pic = photos[i.id]; } catch (e) {}
    var im = null; if (pic) { try { im = await loadImg(pic); } catch (e) { im = null; } }
    // photo area follows the photo shape (between landscape 4:3 and square)
    var ph = im ? Math.round(Math.max(W * 0.72, Math.min(W, W * im.height / im.width))) : 620;
    // measure the text first
    var m = document.createElement('canvas').getContext('2d'); m.font = '700 50px ' + F;
    var nameLines = wrap(m, title(i), W - 2 * P, 2);
    var chips = []; if (i.dimension) chips.push(['Size', String(i.dimension)]); chips.push(['In store', Number(i.quantity || 0) + ' ' + (i.unit || '')]);
    var infoH = 40 + 50 + 18 + nameLines.length * 62 + 34 + 64 + 70;
    var H = ph + 10 + infoH, c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, ph);
    if (im) { var pad = 36, s = Math.min((W - 2 * pad) / im.width, (ph - 2 * pad) / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, (W - w) / 2, (ph - h) / 2, w, h); }
    else { x.fillStyle = '#f1f1f1'; x.fillRect(0, 0, W, ph); x.fillStyle = '#9a9a9a'; x.font = '500 34px ' + F; x.textAlign = 'center'; x.fillText('No photo', W / 2, ph / 2); x.textAlign = 'left'; }
    try { var logo = await loadImg('/buildup-logo-dark.svg'), lw = 210, lh = lw * 176 / 687; x.fillStyle = 'rgba(255,255,255,.88)'; rr(x, 26, 24, lw + 32, lh + 22, 14); x.fill(); x.drawImage(logo, 42, 35, lw, lh); } catch (e) {}
    x.fillStyle = '#FF4900'; x.fillRect(0, ph, W, 10);
    var top = ph + 10; x.fillStyle = '#15191b'; x.fillRect(0, top, W, H - top);
    var y = top + 40 + 40;
    x.fillStyle = '#FF4900'; x.font = '700 40px ' + F; x.fillText(i.item_code || 'No code', P, y);
    var cat = catName(i); if (cat) { x.fillStyle = '#9aa3a8'; x.font = '500 28px ' + F; x.textAlign = 'right'; x.fillText(cat, W - P, y); x.textAlign = 'left'; }
    y += 18; x.fillStyle = '#ffffff'; x.font = '700 50px ' + F;
    nameLines.forEach(function (l) { y += 62; x.fillText(l, P, y); });
    y += 34; var cx = P;
    chips.forEach(function (ch) {
      x.font = '500 26px ' + F; var lw2 = x.measureText(ch[0] + '  ').width; x.font = '700 28px ' + F; var vw = x.measureText(ch[1]).width;
      var cw = Math.min(W - P - cx, lw2 + vw + 44); if (cw < 120) return;
      x.fillStyle = '#262c30'; rr(x, cx, y, cw, 64, 32); x.fill();
      x.fillStyle = '#9aa3a8'; x.font = '500 26px ' + F; x.fillText(ch[0], cx + 22, y + 42);
      x.fillStyle = '#ffffff'; x.font = '700 28px ' + F; var t = ch[1]; while (x.measureText(t).width > cw - lw2 - 44 && t.length > 3) t = t.slice(0, -2) + '…';
      x.fillText(t, cx + 22 + lw2, y + 42); cx += cw + 14;
    });
    x.fillStyle = '#6f797e'; x.font = '500 24px ' + F; x.textAlign = 'right'; x.fillText('buildup.ae', W - P, H - 28); x.textAlign = 'left';
    return new Promise(function (ok) { c.toBlob(function (b) { ok(b); }, 'image/jpeg', 0.92); });
  }
  function look() { try { return localStorage.getItem('tfShareLook') || 'new'; } catch (e) { return 'new'; } }
  function setLook(v) { try { localStorage.setItem('tfShareLook', v); } catch (e) {} }

  // ---------- share window ----------
  window.tfShareItem = async function (id, fromInfo) {
    var i = item(id); if (!i) { toast('Furniture item not found.'); return; }
    S.id = id; S.blob = null; if (S.url) { URL.revokeObjectURL(S.url); S.url = ''; }
    var files = canFiles();
    modal('Share picture',
      '<div class="tfsh-look" style="display:flex;gap:6px;justify-content:center;margin-bottom:10px"><button type="button" data-look="new">New look</button><button type="button" data-look="classic">Classic</button></div>' +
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
