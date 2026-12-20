/* Lead Management table, rebuilt client-side. v4: column picker fixed.
   - The picker opens as a FIXED panel attached to <body>, so no ancestor
     overflow can clip it; all 13 options always fully visible.
   - Exactly ONE table ever: any previous enhanced mount is removed first,
     and the React table stays hidden.
   - Headers and body cells are built from the SAME visible-key array in one
     pass, so picking two columns shows exactly two columns, with data.
   - Theme-aware (app CSS vars), gold accents, no shadows, plain gold buttons.
   - One search bar (the app's own), sortable headers, persisted choices. */
(function () {
  var GOLD = '#B8966E';
  var FALLBACK = { card: '#0B1F3A', body: '#E8E4D8', muted: '#AEBACB', border: 'rgba(184,150,110,.35)' };

  function v(name, fb) {
    try {
      var val = getComputedStyle(document.documentElement).getPropertyValue(name);
      return (val && val.trim()) || fb;
    } catch (e) { return fb; }
  }

  var ALL_COLUMNS = [
    { key: 'name', label: 'Name' },
    { key: 'company', label: 'Company' },
    { key: 'phone', label: 'Phone' },
    { key: 'email', label: 'Email' },
    { key: 'pipeline', label: 'Pipeline' },
    { key: 'stage', label: 'Stage' },
    { key: 'deal', label: 'Deal Value' },
    { key: 'days', label: 'Days Since Contacted' },
    { key: 'interactions', label: 'Interactions' },
    { key: 'notes', label: 'Notes' },
    { key: 'created', label: 'Created' },
    { key: 'journey', label: 'Target Journey Date' },
    { key: 'destinations', label: 'Target Destinations' },
    { key: 'location', label: 'Location' },
    { key: 'audit', label: 'Audit' }
  ];
  var KEYSET = {};
  ALL_COLUMNS.forEach(function (c) { KEYSET[c.key] = 1; });
  var DEFAULT_VISIBLE = ['name', 'phone', 'email', 'stage', 'deal', 'days', 'interactions', 'notes'];

  function loadVisible() {
    var out = [];
    try {
      var s = JSON.parse(localStorage.getItem('crmVisibleCols') || 'null');
      if (Array.isArray(s)) {
        s.forEach(function (k) { if (KEYSET[k] && out.indexOf(k) === -1) { out.push(k); } });
      }
    } catch (e) {}
    return out.length ? out : DEFAULT_VISIBLE.slice();
  }
  function saveVisible(vv) { try { localStorage.setItem('crmVisibleCols', JSON.stringify(vv)); } catch (e) {} }

  var visible = loadVisible();
  var sortKey = 'name', sortDir = 'asc';
  try {
    sortKey = localStorage.getItem('crmSortKey') || 'name';
    sortDir = localStorage.getItem('crmSortDir') || 'asc';
  } catch (e) {}
  if (!KEYSET[sortKey]) { sortKey = 'name'; }
  var query = '';
  var rows = [];
  var cfg = null;
  var mount = null;
  var menuEl = null;
  var reactSearchBound = null;
  var menuOpen = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cellText(r, key) {
    switch (key) {
      case 'name': return ((r.first_name || '') + ' ' + (r.last_name || '')).trim();
      case 'company': return r.company || '';
      case 'phone': return r.phone || '';
      case 'email': return r.email || '';
      case 'pipeline': return (r.pipeline_id ? 'Arkipelago Journeys' : '');
      case 'stage': return r.stage || '';
      case 'deal': return (parseFloat(r.deal_value) ? '$' + Math.round(parseFloat(r.deal_value)).toLocaleString('en-US') : '$0');
      case 'days': return (r.last_interaction === 0 ? 'today' : (r.last_interaction != null ? r.last_interaction + ' days' : ''));
      case 'interactions': return (r.interactions != null ? String(r.interactions) : '');
      case 'notes': return (r.notes || '').slice(0, 90);
      case 'created': return (r.created_at || '').slice(0, 10);
      case 'journey': return r.journey_start_date || '';
      case 'destinations': return r.travel_dates || '';
      case 'location': return r.location || '';
      case 'audit': return r.audit_status || '';
      default: return '';
    }
  }
  function cellNum(r, key) {
    if (key === 'deal') { var v = parseFloat(r.deal_value); return isNaN(v) ? -1 : v; }
    if (key === 'days') { return r.last_interaction == null ? 1e9 : r.last_interaction; }
    if (key === 'interactions') { return r.interactions == null ? -1 : r.interactions; }
    if (key === 'created') { return r.created_at || ''; }
    return null;
  }

  function findReactTable() {
    try {
      var tables = document.querySelectorAll('table');
      for (var i = 0; i < tables.length; i++) {
        if (tables[i].id === 'lm-table') { continue; }
        var ths = tables[i].querySelectorAll('th');
        for (var j = 0; j < ths.length; j++) {
          var t = ths[j].textContent.trim().toLowerCase();
          if (t === 'audit' || t === 'deal value') { return tables[i]; }
        }
      }
    } catch (e) {}
    return null;
  }

  function hideOriginal() {
    try {
      var rt = findReactTable();
      if (!rt) { return; }
      var host = rt.closest('div');
      if (host) { host.style.display = 'none'; }
    } catch (e) {}
  }

  function bindReactSearch() {
    try {
      var inputs = document.querySelectorAll('input');
      for (var i = 0; i < inputs.length; i++) {
        var ph = (inputs[i].placeholder || '').toLowerCase();
        if (ph.indexOf('search leads') !== -1 && inputs[i] !== reactSearchBound) {
          reactSearchBound = inputs[i];
          (function (inp) {
            inp.addEventListener('input', function (e) {
              query = e.target.value || '';
              try { render(); } catch (err) {}
            });
          })(inputs[i]);
        }
      }
    } catch (e) {}
  }

  /* ---- the column picker as a body-level fixed panel ---- */
  function buildMenu(btn) {
    closeMenu();
    var card = v('--c-bg-card', FALLBACK.card);
    var body = v('--c-text-body', FALLBACK.body);
    var border = v('--c-border', FALLBACK.border);
    menuEl = document.createElement('div');
    menuEl.id = 'lm-colmenu';
    var html = '';
    ALL_COLUMNS.forEach(function (c) {
      html += '<label style="display:flex;gap:9px;align-items:center;padding:7px 10px;color:' + body + ';font-size:12.5px;cursor:pointer;white-space:nowrap">' +
        '<input type="checkbox" data-col="' + c.key + '"' + (visible.indexOf(c.key) !== -1 ? ' checked' : '') + '> ' + c.label + '</label>';
    });
    menuEl.innerHTML = html;
    menuEl.style.cssText = 'position:fixed;z-index:99999;background:' + card + ';border:1px solid ' + border +
      ';border-radius:10px;padding:8px;min-width:200px;max-height:70vh;overflow:auto;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    document.body.appendChild(menuEl);
    var r = btn.getBoundingClientRect();
    var top = Math.min(r.bottom + 6, window.innerHeight - 380);
    var left = Math.min(r.left, window.innerWidth - 230);
    menuEl.style.top = Math.max(10, top) + 'px';
    menuEl.style.left = Math.max(10, left) + 'px';
    menuEl.querySelectorAll('input').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var k = cb.dataset.col;
        if (cb.checked && visible.indexOf(k) === -1) { visible.push(k); }
        if (!cb.checked) { visible = visible.filter(function (x) { return x !== k; }); }
        if (!visible.length) { visible = DEFAULT_VISIBLE.slice(); }
        saveVisible(visible);
        render();
        refreshMenuChecks();
      });
    });
    menuOpen = true;
  }
  function refreshMenuChecks() {
    if (!menuEl) { return; }
    menuEl.querySelectorAll('input').forEach(function (cb) {
      cb.checked = visible.indexOf(cb.dataset.col) !== -1;
    });
  }
  function closeMenu() {
    if (menuEl && menuEl.parentNode) { menuEl.parentNode.removeChild(menuEl); }
    menuEl = null;
    menuOpen = false;
  }

  document.addEventListener('click', function (e) {
    try {
      if (menuEl && !menuEl.contains(e.target) && e.target.id !== 'lm-cols' && e.target.parentNode !== null && e.target.parentNode.id !== 'lm-cols') {
        closeMenu();
      }
    } catch (err) {}
  });

  function render() {
    if (!mount || !mount.isConnected) { return; }
    var body = v('--c-text-body', FALLBACK.body);
    var muted = v('--c-text-muted', FALLBACK.muted);
    var border = v('--c-border', FALLBACK.border);

    var q = query.trim().toLowerCase();
    var view = rows.filter(function (r) {
      if (!q) { return true; }
      for (var i = 0; i < ALL_COLUMNS.length; i++) {
        if (String(cellText(r, ALL_COLUMNS[i].key)).toLowerCase().indexOf(q) !== -1) { return true; }
      }
      return false;
    });
    view.sort(function (a, b) {
      var na = cellNum(a, sortKey), nb = cellNum(b, sortKey);
      var va, vb;
      if (na !== null && nb !== null) { va = na; vb = nb; }
      else { va = String(cellText(a, sortKey)).toLowerCase(); vb = String(cellText(b, sortKey)).toLowerCase(); }
      var m = va < vb ? -1 : va > vb ? 1 : 0;
      return sortDir === 'asc' ? m : -m;
    });

    var cols = visible.slice();
    if (!cols.length) { cols = DEFAULT_VISIBLE.slice(); }

    var html = '<div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;flex-wrap:wrap">' +
      '<button id="lm-cols" style="background:' + GOLD + ';color:#0B1F3A;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:600">Columns &#9662; (' + cols.length + ')</button>' +
      '<span style="color:' + muted + ';font-size:11.5px">' + view.length + ' of ' + rows.length + ' leads</span>' +
      '<button id="lm-refresh" style="background:' + GOLD + ';color:#0B1F3A;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:600">Refresh</button></div>';

    html += '<div style="overflow:auto;border:1px solid ' + border + ';border-radius:12px">' +
      '<table id="lm-table" style="border-collapse:collapse;width:100%;font-size:12.5px"><thead><tr>';
    cols.forEach(function (k) {
      var lbl = (ALL_COLUMNS.filter(function (c) { return c.key === k; })[0] || {}).label || k;
      var arrow = sortKey === k ? (sortDir === 'asc' ? ' &#9650;' : ' &#9660;') : '';
      html += '<th data-sort="' + k + '" style="text-align:left;padding:10px 12px;color:' + GOLD + ';font-weight:600;font-size:11px;letter-spacing:.08em;text-transform:uppercase;border-bottom:1px solid ' + border + ';cursor:pointer;white-space:nowrap">' + lbl + arrow + '</th>';
    });
    html += '</tr></thead><tbody>';
    view.forEach(function (r) {
      html += '<tr data-email="' + esc(r.email || '') + '" style="cursor:pointer">';
      cols.forEach(function (k) {
        var extra = '';
        if (k === 'notes') { extra = ' style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"'; }
        if (k === 'stage') { extra = ' style="color:' + GOLD + '"'; }
        if (k === 'deal') { extra = ' style="font-weight:600;color:' + body + '"'; }
        html += '<td' + extra + ' style="padding:9px 12px;color:' + body + ';border-bottom:1px solid ' + border + ';white-space:nowrap">' + esc(cellText(r, k)) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    mount.innerHTML = html;

    mount.querySelector('#lm-cols').addEventListener('click', function (e) {
      e.stopPropagation();
      if (menuOpen) { closeMenu(); } else { buildMenu(e.target); }
    });
    mount.querySelector('#lm-refresh').addEventListener('click', function () { fetchData(); });
    mount.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.sort;
        if (sortKey === k) { sortDir = sortDir === 'asc' ? 'desc' : 'asc'; }
        else { sortKey = k; sortDir = 'asc'; }
        try {
          localStorage.setItem('crmSortKey', sortKey);
          localStorage.setItem('crmSortDir', sortDir);
        } catch (e) {}
        render();
      });
    });
    mount.querySelectorAll('tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var email = tr.dataset.email;
        if (!email) { return; }
        try {
          var reactRows = document.querySelectorAll('table tbody tr');
          for (var i = 0; i < reactRows.length; i++) {
            if (reactRows[i].id === 'lm-table') { continue; }
            if (reactRows[i].textContent.indexOf(email) !== -1) { reactRows[i].click(); return; }
          }
        } catch (e) {}
      });
    });
  }

  function fetchData() {
    if (!cfg) { return; }
    fetch(cfg.url + '/rest/v1/leads?select=*&limit=1000', { headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (Array.isArray(data)) {
          rows = data;
          if (!menuOpen) { try { render(); } catch (e) {} }
        }
      })
      .catch(function () {});
  }

  var obs = new MutationObserver(function () {
    try {
      hideOriginal();
      bindReactSearch();
      /* exactly one mount ever: kill stale ones */
      var stale = document.querySelectorAll('#lm-enhanced');
      for (var i = 0; i < stale.length; i++) {
        if (stale[i] !== mount) { stale[i].parentNode.removeChild(stale[i]); }
      }
      if ((!mount || !mount.isConnected) && findReactTable()) {
        var rt = findReactTable();
        var host = rt.closest('div');
        mount = document.createElement('div');
        mount.id = 'lm-enhanced';
        host.parentNode.insertBefore(mount, host.nextSibling);
        render();
      }
    } catch (e) {}
  });

  fetch('./assets/index-DOpBbHqr.js').then(function (r) { return r.text(); }).then(function (bundle) {
    var m = bundle.match(/https:\/\/[a-z0-9]+\.supabase\.co/);
    var k = bundle.match(/eyJ[A-Za-z0-9_.-]{80,}/);
    if (m && k) { cfg = { url: m[0], key: k[0] }; }
    obs.observe(document.getElementById('root'), { childList: true, subtree: true });
    fetchData();
    setInterval(fetchData, 60000);
  });
})();
