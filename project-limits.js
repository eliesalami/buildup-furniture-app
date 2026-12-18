/* Quantity boxes never go above their limit: any number box in a window or the catalogue
   that has a maximum is pulled back to that maximum as you type (dispatch, returns, etc.). */
(function () {
  'use strict';
  if (window.__tfLimits) return; window.__tfLimits = true;
  var last = 0;
  window.tfLimitToast = function (max) {
    var now = Date.now(); if (now - last < 1500) return; last = now;
    try { toast('Maximum allowed here is ' + max + '.'); } catch (e) {}
  };
  function clamp(el, done) {
    if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return;
    if (!el.closest('#modalRoot, #items, .modal')) return;
    if (el.value === '') return;
    var v = Number(el.value); if (!isFinite(v)) return;
    var mx = el.getAttribute('max'), mn = el.getAttribute('min');
    if (mx !== null && mx !== '' && isFinite(Number(mx)) && v > Number(mx)) { el.value = String(Number(mx)); window.tfLimitToast(Number(mx)); }
    else if (done && mn !== null && mn !== '' && isFinite(Number(mn)) && v < Number(mn)) el.value = String(Number(mn));
  }
  document.addEventListener('input', function (e) { clamp(e.target, false); }, true);
  document.addEventListener('change', function (e) { clamp(e.target, true); }, true);
})();
