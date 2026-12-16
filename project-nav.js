/* ===== Back button: every page and every window is one step, so the browser / phone back button goes one step back =====
   Pages: Dashboard, Projects, Catalogue, Warehouse, Reports (and each report), Finished projects (each tab),
   Project Schedule, Create project. A window (pop-up) is one extra step: back closes it. */
(function () {
  if (window.__tfNav || !window.history || !history.pushState) return; window.__tfNav = true;
  var restoring = false, depth = 0, cur = { p: 'dashboard' }, deadTop = false;
  function toTop() { try { window.scrollTo(0, 0); var se = document.scrollingElement; if (se) se.scrollTop = 0; } catch (e) {} }
  window.tfScrollTop = toTop;
  function same(a, b) { return a && b && a.p === b.p && (a.k || '') === (b.k || ''); }
  function modalOpen() { return !!document.querySelector('#modalRoot .modal'); }

  // ---------- pages ----------
  var PAGES = {
    navDashboard: function () { return { p: 'dashboard' }; },
    navProjects: function () { return { p: 'projects' }; },
    navCatalogue: function () { return { p: 'catalog' }; },
    navBookings: function () { return { p: 'bookings' }; },
    tfOpenReports: function (k) { return { p: 'reports', k: k || '' }; },
    tfProjectsTab: function (t) { return { p: 'finished', k: t || 'finished' }; },
    openProjectCalendar: function () { return { p: 'calendar' }; },
    dashboardCreateProject: function () { return { p: 'create' }; }
  };
  function go(s) {
    var f = {
      dashboard: function () { navDashboard(); }, projects: function () { navProjects(); }, catalog: function () { navCatalogue(); },
      bookings: function () { navBookings(); }, reports: function () { window.tfOpenReports(s.k || null); },
      finished: function () { window.tfProjectsTab(s.k || 'finished'); }, calendar: function () { window.openProjectCalendar(); },
      create: function () { dashboardCreateProject(); }
    }[s.p];
    restoring = true;
    try { if (f) f(); } catch (e) { console.warn('Back', e); } finally { restoring = false; }
    cur = s; toTop();
  }
  function wrapPage(name) {
    var base = window[name]; if (typeof base !== 'function' || base.__tfNav) return;
    var w = function () {
      depth++;
      try { return base.apply(this, arguments); }
      finally {
        depth--;
        if (depth === 0 && !restoring) {
          var s = PAGES[name].apply(null, arguments);
          if (!same(s, cur)) { history.pushState({ tf: s }, ''); cur = s; deadTop = false; toTop(); }
        }
      }
    };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); // keep the marks of other features so nobody wraps twice
    w.__tfNav = true; window[name] = w;
    try { if (name === 'navDashboard') navDashboard = w; else if (name === 'navProjects') navProjects = w; else if (name === 'navCatalogue') navCatalogue = w; else if (name === 'navBookings') navBookings = w; else if (name === 'dashboardCreateProject') dashboardCreateProject = w; } catch (e) {}
  }

  // ---------- windows ----------
  function wrapModal() {
    if (typeof modal === 'function' && !modal.__tfNav) {
      var bm = modal, wm = function () {
        var was = modalOpen(), out = bm.apply(this, arguments);
        if (!was && !restoring) { history.pushState({ tf: cur, tfModal: true }, ''); deadTop = false; }
        return out;
      };
      Object.keys(bm).forEach(function (k) { wm[k] = bm[k]; }); wm.__tfNav = true; window.modal = wm; try { modal = wm; } catch (e) {}
    }
    if (typeof closeModal === 'function' && !closeModal.__tfNav) {
      var bc = closeModal, wc = function () {
        var was = modalOpen(), out = bc.apply(this, arguments);
        // closed with a button: this step is used up, so back skips it
        if (was && !restoring && history.state && history.state.tfModal) { history.replaceState({ tf: cur, tfDead: true }, ''); deadTop = true; }
        return out;
      };
      Object.keys(bc).forEach(function (k) { wc[k] = bc[k]; }); wc.__tfNav = true; window.closeModal = wc; try { closeModal = wc; } catch (e) {}
    }
  }

  window.addEventListener('popstate', function (e) {
    var s = e.state || {};
    if (modalOpen()) { restoring = true; try { closeModal(); } finally { restoring = false; } if (!s.tfModal && s.tf && !same(s.tf, cur)) go(s.tf); return; }
    // just closed a window with its button: the step behind it is the same page, so go one more step
    if (deadTop && s.tf && same(s.tf, cur)) { deadTop = false; history.back(); return; }
    deadTop = false;
    if (s.tfDead || s.tfModal) { history.back(); return; }   // a window that is already closed: skip it
    if (s.tfWorkGuardV2) { history.back(); return; }        // old unsaved-work marker (the work is saved now): skip it
    if (s.tf) { if (!same(s.tf, cur)) go(s.tf); return; }
    go({ p: 'dashboard' });
  });

  function wire() {
    Object.keys(PAGES).forEach(wrapPage); wrapModal();
    if (!history.state || !history.state.tf) history.replaceState({ tf: cur }, '');
  }
  wire();
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wire(); } catch (e) {} }, 300); })
    .observe(document.documentElement, { childList: true, subtree: true });
  // A new category or a project page always starts at the top of the list.
  document.addEventListener('change', function (e) { if (e.target && e.target.id === 'category') requestAnimationFrame(toTop); }, true);
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('[data-tf-category]');
    if (b) setTimeout(toTop, 0);
  }, true);
  (function wrapDetails() {
    if (typeof viewProjectDetails !== 'function') { setTimeout(wrapDetails, 200); return; }
    if (viewProjectDetails.__tfTop) return;
    var base = viewProjectDetails, w = function () { var out = base.apply(this, arguments); toTop(); if (out && out.then) out.then(toTop); return out; };
    Object.keys(base).forEach(function (k) { w[k] = base[k]; }); w.__tfTop = true; window.viewProjectDetails = w; try { viewProjectDetails = w; } catch (e) {}
  })();
})();
