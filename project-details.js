/* Item details: Sub-group, Brand, Model No, Colour (and Old code) in More Info and Edit info.
   Import-only fields (CHECK, ORIGINAL TEXT, review flags, etc.) stay saved but are not shown. */
(function () {
  if (window.__tfDetails) return; window.__tfDetails = true;
  var FIELDS = [
    { label: 'Sub-group', keys: ['sub_group', 'SUB-GROUP'], input: 'cf_sub_group', save: 'sub_group' },
    { label: 'Brand', keys: ['BRAND', 'brand'], input: 'cf_brand', save: 'BRAND' },
    { label: 'Model No', keys: ['MODEL NO', 'model', 'MODEL'], input: 'cf_model', save: 'MODEL NO' },
    { label: 'Colour', keys: ['COLOUR', 'colour', 'COLOR'], input: 'cf_colour', save: 'COLOUR' }
  ];
  var SHOW_ONLY = [{ label: 'Old code', keys: ['old_code', 'OLD CODE'] }];
  var HIDDEN = ['check', 'original text', 'uaq qty', 'more pictures', 'review_flags', 'proposed_import_key', 'record_type',
    'row_note_before', 'condition', 'indoor_detail', 'outdoor_detail', 'quantity_text', 'source sheet', 'source row'];
  window.tfHiddenField = function (k) { return HIDDEN.indexOf(String(k).toLowerCase()) >= 0; };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cf(i) { return i && i.custom_fields && typeof i.custom_fields === 'object' ? i.custom_fields : {}; }
  function val(c, keys) { for (var j = 0; j < keys.length; j++) { var v = c[keys[j]]; if (v != null && String(v).trim() !== '') return String(v).trim(); } return ''; }
  var KNOWN = {}; FIELDS.concat(SHOW_ONLY).forEach(function (f) { f.keys.forEach(function (k) { KNOWN[k.toLowerCase()] = 1; }); });
  window.tfDetailRows = function (i) {
    var c = cf(i), out = '';
    FIELDS.concat(SHOW_ONLY).forEach(function (f) { var v = val(c, f.keys); if (v) out += '<tr><th>' + esc(f.label) + '</th><td>' + esc(v) + '</td></tr>'; });
    // any other extra field someone adds later (not import leftovers) is still shown
    Object.keys(c).forEach(function (k) {
      if (KNOWN[k.toLowerCase()] || window.tfHiddenField(k)) return;
      var v = c[k]; if (v == null || v === '') return;
      out += '<tr><th>' + esc(k) + '</th><td>' + esc(typeof v === 'object' ? JSON.stringify(v) : v) + '</td></tr>';
    });
    return out;
  };
  window.tfDetailInputs = function (i) {
    var c = cf(i);
    return FIELDS.map(function (f) {
      return '<div class="field"><label>' + esc(f.label) + '</label><input name="' + f.input + '" value="' + esc(val(c, f.keys)) + '" placeholder="Optional"></div>';
    }).join('');
  };
  window.tfMergeDetails = function (id, v) {
    var list = (typeof items !== 'undefined' && items) || window.items || [];
    var it = list.find(function (x) { return x.id === id; });
    var c = Object.assign({}, cf(it));
    FIELDS.forEach(function (f) {
      if (!(f.input in v)) return;
      f.keys.forEach(function (k) { delete c[k]; });
      var nv = String(v[f.input] || '').trim();
      if (nv) c[f.save] = nv;
    });
    return c;
  };
})();
