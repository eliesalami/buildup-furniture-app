/* Same "← Back" button on every page (not the Dashboard). It returns to the page you came from;
   the phone back gesture / browser back button does the same inside the app. */
(function () {
  'use strict';
  if (window.__tfBack) return; window.__tfBack = true;
  function g(n) { try { return eval(n); } catch (e) { return window[n]; } }
  function call(n) { var f = g(n); if (typeof f === 'function') { f(); return true; } return false; }
  var PAGES = ['tf-project-calendar-view', 'tfReportsView', 'dashboardView', 'projectDetailsPage', 'catalogView', 'bookingsView', 'projectsView', 'activityView'];
  function current() {
    for (var k = 0; k < PAGES.length; k++) { var el = document.getElementById(PAGES[k]); if (el && !el.classList.contains('hidden')) return PAGES[k]; }
    return null;
  }
  function open(page) {
    switch (page) {
      case 'dashboardView': return call('navDashboard');
      case 'catalogView': return call('navCatalogue');
      case 'projectsView': return call('navProjects');
      case 'bookingsView': return call('navBookings');
      case 'tf-project-calendar-view': if (window.openProjectCalendar) { window.openProjectCalendar(); return true; } return false;
      case 'tfReportsView': if (window.tfOpenReports) { window.tfOpenReports(); return true; } return false;
      case 'activityView': {
        var el = document.getElementById('activityView'); if (!el) return false;
        try { g('hideAppPages')(); } catch (e) {} el.classList.remove('hidden');
        try { g('renderActivity')(); } catch (e) {} return true;
      }
      default: return false; // the new-project form is not reopened: it would lose what was typed
    }
  }
  var stack = [], last = null, goingBack = false;
  function changed() {
    var now = current(); if (!now || now === last) return;
    if (last && !goingBack) {
      if (stack[stack.length - 1] !== last) stack.push(last);
      if (stack.length > 25) stack.shift();
      try { history.pushState({ tfPage: now }, ''); } catch (e) {}
    }
    goingBack = false; last = now; decorate();
  }
  function back() {
    // a report open inside Reports goes back to the list of reports first
    var rb = document.getElementById('tfrBack');
    if (current() === 'tfReportsView' && rb) { rb.click(); return; }
    while (stack.length) {
      var p = stack.pop();
      if (p !== last && p !== 'projectDetailsPage') { goingBack = true; if (open(p)) { window.scrollTo(0, 0); return; } goingBack = false; }
    }
    goingBack = true; if (!open('dashboardView')) goingBack = false; window.scrollTo(0, 0);
  }
  window.tfBack = back;

  function decorate() {
    var page = current(); if (!page || page === 'dashboardView') return;
    var view = document.getElementById(page); if (!view) return;
    // turn any existing "← Back to Dashboard" / "← All reports" button into the same Back button
    view.querySelectorAll('button').forEach(function (b) {
      var t = (b.textContent || '').trim();
      if (!b.classList.contains('tf-back') && (/^←\s*(Back to )?Dashboard$/i.test(t) || b.id === 'tfrBack')) {
        if (b.id === 'tfrBack') { b.style.display = 'none'; return; }
        b.style.display = 'none';
      }
    });
    if (page === 'catalogView') { catBack(); return; }
    if (view.querySelector('.tf-back')) return;
    var h1 = view.querySelector('h1');
    if (!h1) return;
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'tf-back'; btn.innerHTML = '<span aria-hidden="true">←</span> Back'; btn.title = 'Back to the previous page';
    btn.onclick = function (e) { e.preventDefault(); back(); };
    var holder = h1.parentNode;
    if (holder && holder.classList && holder.classList.contains('row')) holder.insertBefore(btn, holder.firstChild);
    else { var wrap = document.createElement('div'); wrap.className = 'tf-back-wrap'; h1.parentNode.insertBefore(wrap, h1); wrap.appendChild(btn); wrap.appendChild(h1); }
  }

  // catalogue: Back sits in the (sticky) search box line, so it is visible on computer and phone
  function catBack() {
    if (document.getElementById('tfBackCat')) return;
    var input = document.getElementById('search'); if (!input || !input.parentNode) return;
    var row = document.createElement('div'); row.className = 'tf-searchrow';
    input.parentNode.insertBefore(row, input);
    var b = document.createElement('button'); b.type = 'button'; b.id = 'tfBackCat'; b.className = 'tf-back'; b.innerHTML = '<span aria-hidden="true">←</span> Back'; b.title = 'Back to the previous page';
    b.onclick = function (e) { e.preventDefault(); back(); };
    row.appendChild(b); row.appendChild(input);
  }
  var css = document.createElement('style');
  css.textContent = '.tf-back{display:inline-flex !important;align-items:center;gap:6px;margin-right:12px;padding:7px 14px !important;border-radius:999px !important;border:1px solid #3a4246 !important;background:#1b1f22 !important;color:#f5f6f6 !important;font-weight:600;font-size:13px !important;cursor:pointer;white-space:nowrap;flex:none}' +
    '.tf-back:hover{border-color:#FF4900 !important;color:#FF4900 !important}.tf-back span{font-size:15px;line-height:1}' +
    '.tf-back-wrap{display:flex;align-items:center;gap:0;flex-wrap:wrap}.tf-back-wrap>h1{margin:0}.tf-searchrow{display:flex !important;gap:8px;align-items:center;width:100%;min-width:0}.tf-searchrow>#search{flex:1 1 auto;min-width:0}.tf-searchrow>.tf-back{margin-right:0;height:34px;padding:0 12px !important}';
  document.head.appendChild(css);

  // phone back gesture / browser back button
  try { history.replaceState({ tfPage: current() }, ''); } catch (e) {}
  window.addEventListener('popstate', function () {
    var m = document.querySelector('#modalRoot .modal, #modalRoot .modalbox');
    if (m && document.getElementById('modalRoot').children.length) { try { g('closeModal')(); } catch (e) {} try { history.pushState({ tfPage: current() }, ''); } catch (e) {} return; }
    if (!current() || current() === 'dashboardView' && !stack.length) return;
    back();
  });

  var t = null;
  var mo = new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { changed(); decorate(); } catch (e) { console.warn('Back button', e); } }, 60); });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  changed();
})();
