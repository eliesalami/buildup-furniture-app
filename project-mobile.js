/* ===== Phone layout: same app, same link. Only screens up to 760px wide change; the laptop is untouched. =====
   - compact header, menu at the bottom (Dashboard, Projects, Catalogue, Finished, More)
   - tables become cards, windows open full screen, 2 furniture photos per row, filters behind one button */
(function () {
  if (window.__tfMobile) return; window.__tfMobile = true;
  var MQ = '(max-width: 760px)';
  var mq = window.matchMedia ? window.matchMedia(MQ) : { matches: false, addListener: function () {} };
  function small() { return mq.matches; }
  function boss() { try { return role === 'owner' || role === 'manager'; } catch (e) { return false; } }

  var css = [
    /* laptop: phone-only buttons stay hidden (the phone rules below come later and win) */
    'html body #tf-sticky-shell>#appNavigation button.tfm-more,html body #tf-sticky-shell>#appNavigation button.tfm-fin,#appNavigation .tfm-more,#appNavigation .tfm-fin,.filters .tfm-filter-btn{display:none !important}',
    '@media ' + MQ + '{',
    /* page */
    'html,body{overflow-x:hidden}',
    '#app.wrap{padding:0 12px calc(78px + env(safe-area-inset-bottom)) !important;max-width:100% !important}',
    'input,select,textarea{font-size:16px !important}',
    'button{min-height:40px}',
    'h1{font-size:24px !important;line-height:1.2 !important}',
    /* header: one compact line that scrolls away */
    '#tf-sticky-shell{position:relative !important;top:auto !important;left:auto !important;right:auto !important;box-shadow:none !important;padding:8px 0 0 !important;margin:0 !important;width:auto !important;background:transparent !important}',
    '#tf-sticky-shell header{padding:4px 0 8px !important;gap:8px !important;flex-wrap:nowrap !important}',
    '#tf-sticky-shell header img{width:118px !important;height:32px !important}',
    '#tf-sticky-shell header .muted.small,#userLabel,#excelImportBtn,#tfUsersBtn,#signOut{display:none !important}',
    'body{padding-top:0 !important}',
    /* bottom menu */
    '#appNavigation{position:fixed !important;left:0;right:0;bottom:0;top:auto !important;z-index:9000;display:flex !important;gap:0 !important;margin:0 !important;padding:6px 4px calc(6px + env(safe-area-inset-bottom)) !important;background:#15191b !important;border-top:1px solid #2c3236 !important;border-radius:0 !important;box-shadow:0 -6px 18px rgba(0,0,0,.35) !important;overflow:visible !important}',
    '#appNavigation button,html body #tf-sticky-shell>#appNavigation button{flex:1 1 0 !important;min-width:0 !important;display:flex !important;flex-direction:column !important;align-items:center !important;justify-content:center !important;gap:2px !important;padding:4px 2px !important;min-height:52px !important;border:0 !important;background:transparent !important;color:#9aa3a8 !important;font-size:11px !important;line-height:1.1 !important;border-radius:10px !important;white-space:nowrap !important}',
    '#appNavigation button .tfm-i{font-size:20px;line-height:1}',
    '#appNavigation button.active,#appNavigation button.tfm-on{color:#F15A24 !important;background:rgba(241,90,36,.10) !important}',
    '#appNavigation button .tfm-long{display:none}',
    'html body #tf-sticky-shell>#appNavigation button.tfm-more,html body #tf-sticky-shell>#appNavigation button.tfm-fin,#appNavigation .tfm-more,#appNavigation .tfm-fin{display:flex !important}',
    /* dashboard */
    '.tf-dash-head h1{font-size:24px !important}',
    '.tf-dash-actions{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:10px !important}',
    '.tf-dash-row,.tf-dash-row-other{display:contents !important}',
    '.tf-dash-action{min-height:96px !important;padding:12px !important;gap:6px !important}',
    '.tf-dash-action .ico{font-size:24px !important}',
    '.tf-dash-action b{font-size:14px !important}',
    '.tf-dash-action small{font-size:11px !important;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.tf-dash-primary{padding:14px !important}',
    /* tables become cards */
    '.tablewrap{overflow:visible !important;padding:0 !important;background:transparent !important;border:0 !important}',
    'table.tfm-cards{min-width:0 !important;width:100% !important;border:0 !important;background:transparent !important}',
    'table.tfm-cards>thead{display:none !important}',
    'table.tfm-cards>tbody{display:block !important}',
    'table.tfm-cards>tbody>tr{display:block !important;background:#1b1f22 !important;border:1px solid #30363a !important;border-radius:14px !important;padding:12px 14px !important;margin:0 0 12px !important;opacity:1 !important}',
    'table.tfm-cards>tbody>tr>td{display:block !important;width:auto !important;max-width:none !important;border:0 !important;padding:4px 0 !important;text-align:left !important;position:static !important}',
    'table.tfm-cards>tbody>tr>td:first-child{font-size:15px}',
    'table.tfm-cards>tbody>tr>td[data-label]:not(:first-child)::before{content:attr(data-label);display:block;font-size:10.5px;letter-spacing:.04em;text-transform:uppercase;color:#7f898e;margin:4px 0 2px}',
    'table.tfm-cards>tbody>tr>td:empty{display:none !important}',
    'table.tfm-cards>tbody>tr>td:last-child .row,table.tfm-cards>tbody>tr>td:last-child{gap:8px}',
    'table.tfm-cards>tbody>tr>td:last-child .row{display:flex !important;flex-wrap:wrap !important}',
    'table.tfm-cards>tbody>tr>td:last-child button{flex:1 1 calc(50% - 8px) !important;min-width:0 !important}',
    'table.tfm-cards .item-list{display:inline-flex !important;align-items:center;gap:6px;width:calc(50% - 6px);vertical-align:top;margin:0 0 6px !important}',
    'table.tfm-cards .item-list img{width:40px !important;height:40px !important}',
    'table.tfm-cards .item-list .muted.small{display:none !important}',
    'table.tfm-cards img{max-width:100%}',
    'table.tfm-cards td.tfm-photo{float:right;margin:0 0 6px 10px}',
    'table.tfm-cards td.tfm-photo img{width:76px !important;height:76px !important}',
    'table.tfm-cards td table{min-width:0 !important}',
    '#tfcBar input,#tfcBar .grow{min-width:0 !important;width:100% !important;flex:1 1 100% !important}',
    '#tfcBar .tfc-tab{flex:1 1 0}',
    /* reports */
    '#tfReportsView .row{flex-wrap:wrap !important}',
    '#tfReportsView [style*="max-height:62vh"]{max-height:none !important;overflow:visible !important}',
    /* windows full screen */
    '.modal{padding:0 !important;align-items:stretch !important;overflow-y:auto !important;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}',
    'body:has(#modalRoot .modal){overflow:hidden !important}',
    'body:has(#modalRoot .modal) #tfFloatingSelectionButton,body:has(#modalRoot .modal) #appNavigation{display:none !important}',
    '.modalbox>*{flex-shrink:0 !important}',
    '.modalbox [style*="overflow:auto"],.modalbox [style*="overflow: auto"]{overflow:visible !important;max-height:none !important}',
    '.modalbox input:not([type=checkbox]):not([type=radio]){max-width:100% !important}',
    '#tfaNew{flex:1 1 auto;width:auto !important;min-width:0}',
    '.modalbox{width:100% !important;max-width:100% !important;min-height:100% !important;max-height:none !important;margin:0 !important;border-radius:0 !important;border:0 !important;padding:14px 14px 0 !important;display:flex;flex-direction:column}',
    '.modalbox>.row:first-child{position:sticky;top:-14px;z-index:2;background:#1b1f22;padding:8px 0;margin:-6px 0 6px}',
    '.modalbox>.row:first-child h2{font-size:18px !important}',
    '.modalbox>.row:last-child{position:sticky;bottom:0;background:#1b1f22;padding:10px 0 calc(12px + env(safe-area-inset-bottom)) !important;margin-top:auto !important;border-top:1px solid #30363a;flex-wrap:wrap}',
    '.modalbox>.row:last-child button{flex:1 1 40%}',
    '.modalbox [style*="max-height:60vh"],.modalbox [style*="max-height:66vh"]{max-height:none !important}',
    /* catalogue */
    '#tf-catalog-sticky-filters .filters,#tf-catalog-controls{display:grid !important;grid-template-columns:1fr 1fr !important;gap:8px !important}',
    'body:not(.tfm-filters-open) #tf-catalog-sticky-filters .filters>.field:not(:first-child),body:not(.tfm-filters-open) #tf-catalog-controls{display:none !important}',
    '#tf-catalog-sticky-filters .filters>.field:first-child{grid-column:1/-1}',
    'body:not(.tfm-filters-open) #tf-catalog-sticky-filters .filters{display:flex !important}',
    'body:not(.tfm-filters-open) #tf-catalog-sticky-filters .filters>.field:first-child{flex:1}',
    '.filters .tfm-filter-btn{display:inline-flex !important;align-self:flex-end;white-space:nowrap}',
    '.modalbox input[type=number],.modalbox input[type=text],#tfReportsView select{background:#101214 !important;color:#f5f6f6 !important;border:1px solid #343a3e !important;border-radius:10px !important;padding:9px 10px !important;width:100% !important;box-sizing:border-box}',
    '#tfReportsView select{width:auto !important}',
    'html body.tf-catalog-active #tf-sticky-shell{position:fixed !important;top:0 !important;left:0 !important;right:0 !important;background:#101214 !important;padding:6px 12px 8px !important;border-bottom:1px solid #2c3236 !important;box-shadow:0 6px 14px rgba(0,0,0,.35) !important;z-index:8000 !important}',
    'html body.tf-catalog-active #tf-sticky-shell header{display:none !important}',
    '#tf-catalog-sticky-filters label{font-size:11px !important;margin:0 0 3px !important}',
    /* display size: Large = 1 per row, Medium = 2, Small = 3 */
    '#items.grid{grid-template-columns:1fr !important;gap:12px !important}',
    '#items.grid.size-medium{grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:10px !important}',
    '#items.grid.size-small{grid-template-columns:repeat(3,minmax(0,1fr)) !important;gap:6px !important}',
    '#items.grid.size-small .item .body{padding:6px !important;font-size:10.5px}',
    '#items.grid.size-small .item .body p,#items.grid.size-small .item .body .muted{display:none !important}',
    '#items.grid.size-small .item button{font-size:11px !important;padding:4px 6px !important;min-height:32px}',
    '#items.grid .item .photo{height:auto !important;aspect-ratio:1/1}',
    '#items.grid .item .body{padding:8px !important;font-size:12px}',
    '#items.grid .item .body .muted,#items.grid .item .body p{font-size:11px !important}',
    '#items.grid .item button{min-height:36px;font-size:12px;padding:6px 8px}',
    '.tf-catalog-layout{display:block !important}',
    '#tfFloatingSelectionButton{bottom:calc(76px + env(safe-area-inset-bottom)) !important;left:12px !important;right:12px !important;width:auto !important}',
    '#toastRoot{bottom:calc(140px + env(safe-area-inset-bottom)) !important}',
    /* forms */
    '.project-form-grid,.project-date-pair{grid-template-columns:1fr !important}',
    '.project-page-heading{flex-direction:column;align-items:flex-start !important;gap:10px}',
    '}',
    /* laptop: phone-only buttons stay hidden */
    '#tfcSearch{background:#101214;color:#f5f6f6;border:1px solid #343a3e;border-radius:10px;padding:9px 12px;outline:none}',
    '#tfcSearch:focus{border-color:#F15A24}',
    '.tfm-sheet a,.tfm-sheet button{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:14px 12px;margin:0 0 8px;font-size:15px;border-radius:12px}',
    '.tfm-sheet .tfm-i{font-size:20px;width:26px;text-align:center}'
  ].join('\n');
  var st = document.createElement('style'); st.id = 'tf-mobile-style'; st.textContent = css; document.head.appendChild(st);

  // ---------- bottom menu ----------
  var SHORT = { dashboard: ['⌂', 'Home'], projects: ['▤', 'Projects'], catalog: ['▦', 'Catalogue'], bookings: ['📦', 'Warehouse'] };
  function nav() {
    var n = document.getElementById('appNavigation'); if (!n) return;
    Array.from(n.querySelectorAll('button[data-page]')).forEach(function (b) {
      if (b.dataset.tfm) return;
      var s = SHORT[b.dataset.page]; if (!s) return;
      var txt = b.textContent.trim();
      b.dataset.tfm = '1';
      b.innerHTML = '<span class="tfm-i" style="display:none">' + s[0] + '</span><span class="tfm-long">' + txt + '</span><span class="tfm-short" style="display:none">' + s[1] + '</span>';
    });
    if (!n.querySelector('.tfm-fin') && typeof window.tfProjectsTab === 'function') {
      var f = document.createElement('button'); f.type = 'button'; f.className = 'tfm-fin';
      f.innerHTML = '<span class="tfm-i">🏁</span><span>Finished</span>';
      f.onclick = function () { window.tfProjectsTab('finished'); mark('fin'); };
      var mo = n.querySelector('.tfm-more'); if (mo) n.insertBefore(f, mo); else n.appendChild(f);
    }
    if (!n.querySelector('.tfm-more')) {
      var m = document.createElement('button'); m.type = 'button'; m.className = 'tfm-more';
      m.innerHTML = '<span class="tfm-i">☰</span><span>More</span>';
      m.onclick = openMore; n.appendChild(m);
    }
  }
  var st2 = document.createElement('style');
  st2.textContent = '@media ' + MQ + '{#appNavigation .tfm-i{display:block !important}#appNavigation .tfm-short{display:block !important}}';
  document.head.appendChild(st2);
  function mark(k) {
    var n = document.getElementById('appNavigation'); if (!n) return;
    n.querySelectorAll('.tfm-on').forEach(function (b) { b.classList.remove('tfm-on'); });
    if (k === 'fin') { n.querySelectorAll('button.active').forEach(function (b) { b.classList.remove('active'); }); var f = n.querySelector('.tfm-fin'); if (f) f.classList.add('tfm-on'); }
  }
  function click(id) { var e = document.getElementById(id); if (e) e.click(); }
  function visible(id) { var e = document.getElementById(id); return !!e && e.style.display !== 'none' && !e.classList.contains('hidden'); }
  function openMore() {
    var items = [];
    if (typeof window.tfProjectsTab === 'function') items.push(['🏁', 'Finished projects', function () { window.tfProjectsTab('finished'); mark('fin'); }]);
    if (typeof window.openProjectCalendar === 'function') items.push(['🗓', 'Project Schedule', function () { window.openProjectCalendar(); }]);
    if (boss() && typeof window.navBookings === 'function') items.push(['📦', 'Warehouse Activity', function () { window.navBookings(); }]);
    if (boss() && typeof window.tfOpenItemMovement === 'function') items.push(['↕', 'Item Movement', function () { window.tfOpenItemMovement(); }]);
    if (boss() && typeof window.tfOpenReports === 'function') items.push(['📈', 'Reports', function () { window.tfOpenReports(); }]);
    if (boss() && typeof window.openAddFurniture === 'function') items.push(['＋', 'Add New Furniture', function () { window.openAddFurniture(); }]);
    if (visible('excelImportBtn')) items.push(['📊', 'Excel Import', function () { click('excelImportBtn'); }]);
    if (visible('tfUsersBtn')) items.push(['👥', 'Users', function () { click('tfUsersBtn'); }]);
    var who = (document.getElementById('userLabel') || {}).textContent || '';
    var html = '<div class="tfm-sheet">' + (who ? '<p class="muted small" style="margin:0 0 12px">Signed in as ' + who.replace(/[<>&]/g, '') + '</p>' : '') +
      items.map(function (x, i) { return '<button type="button" data-i="' + i + '"><span class="tfm-i">' + x[0] + '</span>' + x[1] + '</button>'; }).join('') +
      '<button type="button" data-i="out" class="danger" style="margin-top:14px"><span class="tfm-i">⎋</span>Sign out</button></div>';
    try { modal('Menu', html, '<button type="button" onclick="closeModal()">Close</button>'); } catch (e) { return; }
    document.querySelectorAll('#modalRoot .tfm-sheet button').forEach(function (b) {
      b.onclick = function () { closeModal(); if (b.dataset.i === 'out') click('signOut'); else { try { items[+b.dataset.i][2](); } catch (e) { console.warn(e); } } window.scrollTo(0, 0); };
    });
  }

  // ---------- tables → cards (labels from the header row) ----------
  function cards() {
    document.querySelectorAll('#projectsTable table, #bookingsTable table, #activityTable table, #tfReportsView table, .modalbox table, #tf-project-calendar-view table').forEach(function (t) {
      var head = t.tHead && t.tHead.rows[0]; if (!head) return;
      var labels = Array.from(head.cells).map(function (c) { return c.textContent.trim(); });
      if (labels.length < 3) return;
      if (!t.classList.contains('tfm-cards')) t.classList.add('tfm-cards');
      Array.from(t.tBodies).forEach(function (tb) {
        Array.from(tb.rows).forEach(function (tr) {
          if (tr.dataset.tfm === String(tr.cells.length)) return;
          tr.dataset.tfm = String(tr.cells.length);
          Array.from(tr.cells).forEach(function (td, i) {
            var l = labels[i] || ''; if (l && !td.hasAttribute('data-label')) td.setAttribute('data-label', l);
            if (/^photo$/i.test(l)) td.classList.add('tfm-photo');
          });
        });
      });
    });
  }

  // ---------- catalogue filters behind one button ----------
  function filters() {
    var box = document.querySelector('#tf-catalog-sticky-filters .filters'); if (!box || box.querySelector('.tfm-filter-btn')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tfm-filter-btn'; b.textContent = '⚙ Filters';
    b.onclick = function () { var on = document.body.classList.toggle('tfm-filters-open'); b.textContent = on ? '✕ Close' : '⚙ Filters'; };
    box.appendChild(b);
  }

  var ro = null, sized = false;
  function catalogBar() {
    var sh = document.getElementById('tf-sticky-shell'); if (!sh) return;
    var set = function () { if (document.body.classList.contains('tf-catalog-active')) document.documentElement.style.setProperty('--tf-catalog-shell-height', Math.ceil(sh.getBoundingClientRect().height) + 'px'); };
    if (!ro && window.ResizeObserver) { ro = new ResizeObserver(set); ro.observe(sh); }
    set();
    var ds = document.getElementById('displaySize');
    if (small() && ds && !sized) { sized = true; if (ds.value === 'large') { ds.value = 'medium'; try { renderItems(); } catch (e) {} } }
  }

  function wire() { nav(); cards(); filters(); catalogBar(); }
  wire();
  var t = null;
  new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; try { wire(); } catch (e) { console.warn('Mobile', e); } }, 120); })
    .observe(document.documentElement, { childList: true, subtree: true });
  // nav highlight goes back to normal when a normal page opens
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('#appNavigation button[data-page]'); if (b) mark(''); }, true);
})();
