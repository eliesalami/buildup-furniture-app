/* ===== "Last change: name · date" next to the project / delivery list references ===== */
(function () {
  if (window.__tfLast) return; window.__tfLast = true;
  function E(s) { try { return esc(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); } }
  function me() { try { return user && user.id; } catch (e) { return null; } }
  function allProjects() { try { return projects || []; } catch (e) { return []; } }
  var last = {}, loadedAt = 0, busy = false;
  function when(t) {
    var d = new Date(t); if (isNaN(d)) return '';
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function text(id) { var x = last[id]; return x ? x.changed_by + ' · ' + when(x.changed_at) : ''; }
  async function load(force) {
    if (busy || !me() || (!force && Date.now() - loadedAt < 8000)) return;
    busy = true;
    try {
      var r = await sb.rpc('project_last_changes'); if (r.error) throw r.error;
      var m = {}; (r.data || []).forEach(function (x) { m[x.project_id] = x; }); last = m; loadedAt = Date.now(); paint();
    } catch (e) { console.warn('Last changes not loaded', e); } finally { busy = false; }
  }
  window.tfRefreshLastChanges = function () { return load(true); };

  // The reference boxes in the Projects and Bookings lists
  function paintBlocks() {
    document.querySelectorAll('.tf-project-references').forEach(function (block) {
      var tr = block.closest('tr'); if (!tr) return;
      var id = null, b = tr.querySelector('button[onclick*="loadProject"],button[onclick*="Project("]');
      var m = b && (b.getAttribute('onclick') || '').match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
      if (m && allProjects().some(function (p) { return p.id === m[0]; })) id = m[0];
      if (!id) { // Bookings list: find the project from the reference shown in the box
        var ref = (block.textContent.match(/BU-\d{4}-D-\d+/) || [])[0];
        var p = ref && allProjects().find(function (x) { return x.delivery_reference === ref; }); id = p && p.id;
      }
      var t = id ? text(id) : '';
      var line = block.querySelector('.tfl-last');
      if (!t) { if (line) line.remove(); return; }
      if (!line) { line = document.createElement('div'); line.className = 'tfl-last'; block.appendChild(line); }
      var html = '<strong>LAST CHANGE:</strong> ' + E(t);
      if (line.innerHTML !== html) line.innerHTML = html;
    });
  }
  // The small reference badge next to the project selector (while a project is open)
  function paintBadge() {
    var badge = document.getElementById('tfDeliveryRefBadge'), sel = document.getElementById('projectSelect');
    var extra = document.getElementById('tflLastBadge');
    var t = badge && sel && badge.style.display !== 'none' && sel.value ? text(sel.value) : '';
    if (!t) { if (extra) extra.remove(); return; }
    if (!extra) { extra = document.createElement('span'); extra.id = 'tflLastBadge'; extra.style.cssText = 'margin-left:8px;color:#aab3b8;font-size:11px;font-weight:400;white-space:nowrap'; }
    if (extra.previousSibling !== badge) badge.parentNode.insertBefore(extra, badge.nextSibling);
    var v = 'Last change: ' + t; if (extra.textContent !== v) extra.textContent = v;
  }
  function paint() { try { paintBlocks(); paintBadge(); } catch (e) { console.warn('Last change display', e); } }

  // Refresh whenever the lists are re-drawn (after saves, confirmations, cancellations), at most every 8 seconds.
  var t = null;
  new MutationObserver(function () {
    if (t) return;
    t = setTimeout(function () { t = null; load(false); paint(); }, 120);
  }).observe(document.documentElement, { childList: true, subtree: true });
  var boot = setInterval(function () { if (me()) { clearInterval(boot); load(true); } }, 1000);
})();
