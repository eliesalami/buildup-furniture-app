/* Share one furniture item: picture card + link (store team link or read-only link for outside people). */
(function () {
  'use strict';
  var E = function (v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var S = { id: null, who: 'team', link: '', blob: null, url: '', busy: 0 };

  function item(id) { try { return items.find(function (x) { return x.id === id; }); } catch (e) { return null; } }
  function catName(i) { try { var c = cats.find(function (x) { return String(x.id) === String(i.category_id); }); return c ? c.name : ''; } catch (e) { return ''; } }
  function title(i) { return i.description || i.name || ''; }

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
    // photo
    var py = 150, ph = 760; x.fillStyle = '#f3f3f1'; x.fillRect(P, py, W - 2 * P, ph);
    var pic = null; try { pic = photos[i.id]; } catch (e) {}
    if (pic) { try { var im = await loadImg(pic), s = Math.min((W - 2 * P - 40) / im.width, (ph - 40) / im.height), w = im.width * s, h = im.height * s; x.drawImage(im, (W - w) / 2, py + (ph - h) / 2, w, h); } catch (e) { pic = null; } }
    if (!pic) { x.fillStyle = '#9a9a9a'; x.font = '500 34px ' + F; x.textAlign = 'center'; x.fillText('No photo', W / 2, py + ph / 2); x.textAlign = 'left'; }
    x.fillStyle = '#FF4900'; x.fillRect(P, py + ph, W - 2 * P, 8);
    // text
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

  // ---------- links ----------
  function teamLink(id) { return location.origin + '/?item=' + encodeURIComponent(id); }
  async function outsideLink(id) {
    var r = await sb.rpc('create_item_share', { p_furniture_id: id });
    if (r.error) throw r.error;
    var row = Array.isArray(r.data) ? r.data[0] : r.data;
    S.expires = row && row.expires_at;
    return location.origin + '/share.html?t=' + encodeURIComponent(row.token);
  }
  function message(i) {
    return 'Buildup furniture: ' + (i.item_code ? i.item_code + ' – ' : '') + title(i) +
      (i.dimension ? '\nSize: ' + i.dimension : '') + '\nIn store: ' + Number(i.quantity || 0) + ' ' + (i.unit || '') +
      (S.link ? '\n' + (S.who === 'team' ? 'Open in the app: ' : 'View: ') + S.link : '');
  }
  function fname(i) { return ('Buildup ' + (i.item_code || 'item')).replace(/[^\w .-]/g, '_') + '.jpg'; }

  // ---------- window ----------
  window.tfShareItem = async function (id) {
    var i = item(id); if (!i) { toast('Furniture item not found.'); return; }
    S.id = id; S.who = 'team'; S.link = teamLink(id); S.blob = null; S.expires = null;
    if (S.url) { URL.revokeObjectURL(S.url); S.url = ''; }
    modal('Share item',
      '<div class="tfsh-who"><button type="button" class="tfsh-opt on" data-w="team">👥 Store team<small>Opens the item in the app (login needed)</small></button>' +
      '<button type="button" class="tfsh-opt" data-w="out">🌐 Someone outside<small>Read-only page, no login · photo, code, size, qty · no prices · 30 days</small></button></div>' +
      '<div class="tfsh-link muted small"></div>' +
      '<div class="tfsh-h">Share by</div><div class="tfsh-ch">' +
      (canFiles() ? '<button type="button" class="primary tfsh-wide" data-c="native">📤 Share with picture<small>Choose any app on this device</small></button>' : '') +
      '<button type="button" data-c="wa"><i style="background:#25D366">✆</i>WhatsApp</button>' +
      '<button type="button" data-c="tg"><i style="background:#229ED9">➤</i>Telegram</button>' +
      '<button type="button" data-c="mail"><i style="background:#6b7280">✉</i>Email</button>' +
      '<button type="button" data-c="sms"><i style="background:#3b82f6">💬</i>SMS</button>' +
      '<button type="button" data-c="copy"><i style="background:#4b5563">🔗</i>Copy link</button>' +
      '<button type="button" data-c="text"><i style="background:#4b5563">📋</i>Copy text</button>' +
      '</div><div class="muted small tfsh-tip">' + (canFiles() ? 'WhatsApp, Telegram, Email and SMS send the text and link; the link shows the photos. To send the picture itself, use “Share with picture” or “Save image”.' : 'These send the text and link (the link shows the photos). The picture is saved too, so you can attach it.') + '</div>' +
      '<div class="tfsh-h">Picture</div><div class="tfsh-prev"><span class="muted">Preparing picture…</span></div>',
      '<button onclick="moreInfo(\'' + E(id) + '\')">Back</button><button id="tfshSave">⬇ Save image</button>');
    var box = document.querySelector('#modalRoot .modalbox');
    box.querySelectorAll('.tfsh-opt').forEach(function (b) {
      b.onclick = async function () {
        if (S.busy) return;
        box.querySelectorAll('.tfsh-opt').forEach(function (o) { o.classList.toggle('on', o === b); });
        S.who = b.dataset.w; S.link = '';
        showLink(box);
        if (S.who === 'team') { S.link = teamLink(id); showLink(box); return; }
        S.busy = 1;
        try { S.link = await outsideLink(id); } catch (e) { toast('Could not make the link: ' + (e.message || e)); }
        S.busy = 0; showLink(box);
      };
    });
    box.querySelector('#tfshSave').onclick = function () { save(i); };
    box.querySelectorAll('.tfsh-ch button').forEach(function (bt) { bt.onclick = function () { send(i, bt.dataset.c); }; });
    showLink(box);
    try {
      S.blob = await makeCard(i);
      if (S.id !== id || !document.body.contains(box)) return;
      S.url = URL.createObjectURL(S.blob);
      box.querySelector('.tfsh-prev').innerHTML = '<img src="' + S.url + '" alt="Item card">';
    } catch (e) { box.querySelector('.tfsh-prev').innerHTML = '<span class="muted">Could not prepare the picture. The link can still be shared.</span>'; }
  };
  function showLink(box) {
    var el = box.querySelector('.tfsh-link');
    if (!S.link) { el.textContent = 'Making the link…'; return; }
    el.innerHTML = 'Link: <a href="' + E(S.link) + '" target="_blank" rel="noopener">' + E(S.link) + '</a>' +
      (S.who === 'out' && S.expires ? '<br>Works until ' + E(new Date(S.expires).toLocaleDateString('en-GB')) + '.' : '');
  }
  function save(i) {
    if (!S.blob) { toast('The picture is still being prepared.'); return; }
    var a = document.createElement('a'); a.href = S.url; a.download = fname(i); document.body.appendChild(a); a.click(); a.remove();
  }
  function canFiles() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.jpg', { type: 'image/jpeg' })] })); } catch (e) { return false; }
  }
  function phone() { return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent); }
  function open_(u) { if (/^(mailto|sms):/.test(u)) location.href = u; else window.open(u, '_blank', 'noopener'); }
  async function copy(t) { try { await navigator.clipboard.writeText(t); return true; } catch (e) { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (x) {} a.remove(); return ok; } }
  async function send(i, c) {
    if (!S.link) { toast('The link is still being made.'); return; }
    var text = message(i), subj = 'Buildup furniture: ' + (i.item_code ? i.item_code + ' – ' : '') + title(i);
    if (c === 'native') {
      if (!S.blob) { toast('The picture is still being prepared.'); return; }
      try { await navigator.share({ files: [new File([S.blob], fname(i), { type: 'image/jpeg' })], text: text, title: subj }); }
      catch (e) { if (!e || e.name !== 'AbortError') toast('Could not open sharing: ' + (e && e.message || e)); }
      return;
    }
    if (c === 'copy') { toast((await copy(S.link)) ? 'Link copied.' : 'Could not copy. Select the link above and copy it.'); return; }
    if (c === 'text') { toast((await copy(text)) ? 'Text and link copied.' : 'Could not copy.'); return; }
    var body = text.replace(/\n?(Open in the app|View): .*$/, '');
    var u = { wa: 'https://wa.me/?text=' + encodeURIComponent(text),
      tg: 'https://t.me/share/url?url=' + encodeURIComponent(S.link) + '&text=' + encodeURIComponent(body),
      mail: 'mailto:?subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(text),
      sms: 'sms:' + (/iPhone|iPad|iPod/i.test(navigator.userAgent) ? '&' : '?') + 'body=' + encodeURIComponent(text) }[c];
    if (!u) return;
    if (!canFiles() && S.blob && !phone()) { save(i); toast('Picture saved, so you can attach it.'); }
    open_(u);
  }

  // ---------- Share button in More Info ----------
  function wrapInfo() {
    if (typeof moreInfo !== 'function' || moreInfo.__tfsh) return;
    var base = moreInfo;
    var w = async function (id) {
      var out = await base.apply(this, arguments);
      try {
        var box = document.querySelector('#modalRoot .modalbox'); if (!box || box.querySelector('.tfsh-btn')) return out;
        var foot = box.querySelector(':scope > .row:last-child');
        var b = document.createElement('button'); b.type = 'button'; b.className = 'tfsh-btn'; b.textContent = '📤 Share';
        b.onclick = function () { window.tfShareItem(id); };
        if (foot) foot.insertBefore(b, foot.children[1] || null);
      } catch (e) { console.warn('Share', e); }
      return out;
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfsh = true; window.moreInfo = w; try { moreInfo = w; } catch (e) {}
  }

  // ---------- open a shared item: /?item=<id> ----------
  (function deepLink() {
    var q = new URLSearchParams(location.search), id = q.get('item');
    if (id) {
      try { sessionStorage.setItem('tfOpenItem', id); } catch (e) {}
      q.delete('item'); try { history.replaceState(history.state, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (e) {}
    }
    var want; try { want = sessionStorage.getItem('tfOpenItem'); } catch (e) {}
    if (!want) return;
    var n = 0, t = setInterval(function () {
      n++; if (n > 1200) { clearInterval(t); return; }
      var ready = false; try { ready = !!user && Array.isArray(items) && items.length > 0; } catch (e) {}
      if (!ready) return;
      clearInterval(t); try { sessionStorage.removeItem('tfOpenItem'); } catch (e) {}
      if (item(want)) { try { moreInfo(want); } catch (e) {} } else toast('This item is no longer in the catalogue.');
    }, 500);
  })();

  var css = document.createElement('style');
  css.textContent = '.tfsh-who{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}' +
    '.tfsh-opt{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;padding:12px;font-weight:600}' +
    '.tfsh-opt small{font-weight:400;opacity:.75;font-size:12px;line-height:1.35}' +
    '.tfsh-opt.on{border-color:#FF4900 !important;box-shadow:0 0 0 1px #FF4900 inset;background:rgba(255,73,0,.08) !important}' +
    '.tfsh-prev{display:flex;justify-content:center;align-items:center;min-height:200px;background:rgba(255,255,255,.03);border-radius:10px;padding:10px}' +
    '.tfsh-prev img{max-width:100%;max-height:52vh;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.35)}' +
    '.tfsh-link{margin-top:10px;word-break:break-all}.tfsh-h{margin:16px 0 8px;font-weight:600}.tfsh-ch{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.tfsh-ch button{display:flex;align-items:center;gap:8px;padding:10px;font-weight:600;text-align:left}.tfsh-ch i{font-style:normal;width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;font-size:14px;flex:none}.tfsh-ch .tfsh-wide{grid-column:1/-1;flex-direction:column;align-items:flex-start;gap:2px}.tfsh-ch .tfsh-wide small{font-weight:400;opacity:.85;font-size:12px}.tfsh-tip{margin-top:8px}.tfsh-link a{color:#FF8A5C}' +
    '@media(max-width:760px){.tfsh-who{grid-template-columns:1fr}.tfsh-ch{grid-template-columns:1fr 1fr}.tfsh-prev img{max-height:40vh}}';
  document.head.appendChild(css);

  var tries = 0, iv = setInterval(function () { wrapInfo(); if ((typeof moreInfo === 'function' && moreInfo.__tfsh) || ++tries > 200) clearInterval(iv); }, 100);
  wrapInfo();
})();
