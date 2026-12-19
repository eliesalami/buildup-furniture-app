/* "Working…" overlay for imports, exports and backups that take a few seconds. */
(function () {
  'use strict';
  if (window.__tfBusy) return; window.__tfBusy = true;
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  var css = document.createElement('style');
  css.textContent = '#tfBusy{position:fixed;inset:0;z-index:2147482000;background:rgba(10,12,13,.55);display:none;align-items:center;justify-content:center}' +
    '#tfBusy.on{display:flex}#tfBusy .box{background:#1b1f22;border:1px solid #2f363a;border-radius:14px;padding:22px 26px;min-width:260px;max-width:90vw;display:flex;gap:16px;align-items:center;box-shadow:0 10px 40px rgba(0,0,0,.45)}' +
    '#tfBusy .ring{flex:none;width:30px;height:30px;border-radius:50%;border:4px solid rgba(255,73,0,.22);border-top-color:#FF4900;animation:tfspin .8s linear infinite}' +
    '#tfBusy b{display:block;color:#f5f6f6;font-size:15px}#tfBusy small{display:block;color:#9aa3a8;margin-top:3px}@keyframes tfspin{to{transform:rotate(360deg)}}';
  document.head.appendChild(css);
  var el = null, count = 0, timer = null;
  function box() {
    if (el && document.body.contains(el)) return el;
    el = document.createElement('div'); el.id = 'tfBusy';
    el.innerHTML = '<div class="box"><div class="ring"></div><div><b></b><small>Please wait, this can take a few seconds.</small></div></div>';
    document.body.appendChild(el); return el;
  }
  window.tfBusy = function (msg, sub) {
    count++; var b = box(); b.querySelector('b').textContent = msg || 'Working…';
    b.querySelector('small').textContent = sub || 'Please wait, this can take a few seconds.';
    if (!timer && !b.classList.contains('on')) timer = setTimeout(function () { timer = null; if (count > 0) b.classList.add('on'); }, 250);
  };
  window.tfIdle = function () {
    count = Math.max(0, count - 1); if (count) return;
    if (timer) { clearTimeout(timer); timer = null; }
    if (el) el.classList.remove('on');
  };
  var JOBS = {
    analyseExcelWorkbook: ['Reading the Excel file…'],
    applyCatalogueImport: ['Importing the catalogue…', 'Please keep this page open until it finishes.'],
    downloadSystemBackup: ['Preparing the backup…'],
    exportCatalogue: ['Preparing the Excel file…'],
    exportBookings: ['Preparing the Excel file…'],
    exportBookingOrder: ['Preparing the Excel file…'],
    exportProjects: ['Preparing the Excel file…'],
    exportProjectOrder: ['Preparing the Excel file…'],
    exportActivity: ['Preparing the Excel file…'],
    tfMtnXlsx: ['Preparing the Excel file…']
  };
  function wrap(name) {
    var f = g(name); if (typeof f !== 'function' || f.__tfBusy) return;
    var w = function () {
      var m = JOBS[name]; window.tfBusy(m[0], m[1]);
      var r; try { r = f.apply(this, arguments); } catch (e) { window.tfIdle(); throw e; }
      if (r && typeof r.then === 'function') r.then(window.tfIdle, window.tfIdle); else window.tfIdle();
      return r;
    };
    w.__tfBusy = true; Object.keys(f).forEach(function (k) { w[k] = f[k]; });
    try { eval(name + ' = w'); } catch (e) {} window[name] = w;
  }
  function all() { Object.keys(JOBS).forEach(wrap); }
  all(); setTimeout(all, 1500); setTimeout(all, 5000); // pick up functions that load a little later
})();
