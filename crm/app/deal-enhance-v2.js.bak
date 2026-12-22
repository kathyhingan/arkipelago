/* Lead Management table, rebuilt client-side. v2 per Kathy:
   - ONE search bar: the app's own; my table follows its query (no duplicate toolbar)
   - Transparent backgrounds (no blue/navy boxes): the app's original surface, gold accents only
   - No shadows anywhere, no added thumbnails; buttons plain gold
   - Location and Audit columns removed; Days Since Contacted + Interactions added
   - Sortable headers, column picker (persisted), Refresh, row click opens the edit panel */
(function () {
  var GOLD = '#D4A96A';
  var LIGHT = '#E8E4D8';
  var MUTED = '#AEBACB';

  var DEFAULT_VISIBLE = ['name', 'phone', 'email', 'stage', 'deal', 'days', 'interactions', 'notes'];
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
    { key: 'location', label: 'Location' },
    { key: 'audit', label: 'Audit' }
  ];

  function loadVisible() {
    try {
      var s = JSON.parse(localStorage.getItem('crmVisibleCols') || 'null');
      if (Array.isArray(s) && s.length) { return s; }
    } catch (e) {}
    return DEFAULT_VISIBLE.slice();
  }
  function saveVisible(v) { localStorage.setItem('crmVisibleCols', JSON.stringify(v)); }

  var visible = loadVisible();
  var sortKey = localStorage.getItem('crmSortKey') || 'name';
  var sortDir = localStorage.getItem('crmSortDir') || 'asc';
  var query = '';
  var rows = [];
  var cfg = null;
  var mount = null;
  var reactSearchBound = null;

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
    var tables = document.querySelectorAll('table');
    for (var i = 0; i < tables.length; i++) {
      var ths = tables[i].querySelectorAll('th');
      for (var j = 0; j < ths.length; j++) {
        var t = ths[j].textContent.trim().toLowerCase();
        if (t === 'audit' || t === 'deal value') { return tables[i]; }
      }
    }
    return null;
  }

  function hideOriginal() {
    var rt = findReactTable();
    if (!rt) { return null; }
    var host = rt.closest('div');
    if (host) { host.style.display = 'none'; }
    return rt;
  }

  function bindReactSearch() {
    var inputs = document.querySelectorAll('input');
    for (var i = 0; i < inputs.length; i++) {
      var ph = (inputs[i].placeholder || '').toLowerCase();
      if (ph.indexOf('search leads') !== -1 && inputs[i] !== reactSearchBound) {
        reactSearchBound = inputs[i];
        inputs[i].addEventListener('input', function (e) {
          query = e.target.value || '';
          render();
        });
      }
    }
  }

  function render() {
    if (!mount || !mount.isConnected) { return; }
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

    var html = '<div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;flex-wrap:wrap">' +
      '<div style="position:relative"><button id="lm-cols" style="background:' + GOLD + ';color:#0B1F3A;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:600">Columns &#9662;</button>' +
      '<div id="lm-colmenu" style="display:none;position:absolute;right:0;top:110%;z-index:30;background:#101d33;border:1px solid rgba(212,169,106,.45);border-radius:10px;padding:8px;min-width:190px">';
    ALL_COLUMNS.forEach(function (c) {
      html += '<label style="display:flex;gap:8px;align-items:center;padding:5px 6px;color:' + LIGHT + ';font-size:12.5px;cursor:pointer">' +
        '<input type="checkbox" data-col="' + c.key + '"' + (visible.indexOf(c.key) !== -1 ? ' checked' : '') + '> ' + c.label + '</label>';
    });
    html += '</div></div>' +
      '<span style="color:' + MUTED + ';font-size:11.5px">' + view.length + ' of ' + rows.length + ' leads</span>' +
      '<button id="lm-refresh" style="background:' + GOLD + ';color:#0B1F3A;border:none;border-radius:8px;padding:8px 14px;font-size:12.5px;font-weight:600">Refresh</button></div>';

    html += '<div style="overflow:auto;border:1px solid rgba(212,169,106,.35);border-radius:12px">' +
      '<table style="border-collapse:collapse;width:100%;font-size:12.5px"><thead><tr>';
    visible.forEach(function (k) {
      var lbl = (ALL_COLUMNS.filter(function (c) { return c.key === k; })[0] || {}).label || k;
      var arrow = sortKey === k ? (sortDir === 'asc' ? ' &#9650;' : ' &#9660;') : '';
      html += '<th data-sort="' + k + '" style="text-align:left;padding:10px 12px;color:' + GOLD + ';font-weight:600;font-size:11px;letter-spacing:.08em;text-transform:uppercase;border-bottom:1px solid rgba(212,169,106,.4);cursor:pointer;white-space:nowrap">' + lbl + arrow + '</th>';
    });
    html += '</tr></thead><tbody>';
    view.forEach(function (r) {
      html += '<tr data-email="' + esc(r.email || '') + '" style="cursor:pointer">';
      visible.forEach(function (k) {
        var extra = '';
        if (k === 'notes') { extra = ' style="max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"'; }
        if (k === 'stage') { extra = ' style="color:' + GOLD + '"'; }
        if (k === 'deal') { extra = ' style="font-weight:600;color:' + LIGHT + '"'; }
        html += '<td' + extra + ' style="padding:9px 12px;color:' + LIGHT + ';border-bottom:1px solid rgba(148,163,184,.16);white-space:nowrap">' + esc(cellText(r, k)) + '</td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    mount.innerHTML = html;

    mount.querySelector('#lm-cols').addEventListener('click', function (e) {
      e.stopPropagation();
      var m = mount.querySelector('#lm-colmenu');
      m.style.display = m.style.display === 'none' ? 'block' : 'none';
    });
    mount.querySelector('#lm-refresh').addEventListener('click', function () { fetchData(); });
    mount.querySelectorAll('#lm-colmenu input').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var k = cb.dataset.col;
        if (cb.checked && visible.indexOf(k) === -1) { visible.push(k); }
        if (!cb.checked) { visible = visible.filter(function (x) { return x !== k; }); }
        if (!visible.length) { visible = DEFAULT_VISIBLE.slice(); }
        saveVisible(visible); render();
      });
    });
    mount.querySelectorAll('th[data-sort]').forEach(function (th) {
      th.addEventListener('click', function () {
        var k = th.dataset.sort;
        if (sortKey === k) { sortDir = sortDir === 'asc' ? 'desc' : 'asc'; }
        else { sortKey = k; sortDir = 'asc'; }
        localStorage.setItem('crmSortKey', sortKey);
        localStorage.setItem('crmSortDir', sortDir);
        render();
      });
    });
    mount.querySelectorAll('tbody tr').forEach(function (tr) {
      tr.addEventListener('click', function () {
        var email = tr.dataset.email;
        if (!email) { return; }
        var reactRows = document.querySelectorAll('table tbody tr');
        for (var i = 0; i < reactRows.length; i++) {
          if (reactRows[i].textContent.indexOf(email) !== -1) { reactRows[i].click(); return; }
        }
      });
    });
  }

  document.addEventListener('click', function (e) {
    var menu = mount && mount.querySelector && mount.querySelector('#lm-colmenu');
    if (menu && menu.style.display === 'block' && !menu.contains(e.target)) { menu.style.display = 'none'; }
  });

  function fetchData() {
    if (!cfg) { return; }
    fetch(cfg.url + '/rest/v1/leads?select=*&limit=1000', { headers: { apikey: cfg.key, Authorization: 'Bearer ' + cfg.key } })
      .then(function (r) { return r.json(); })
      .then(function (data) { if (Array.isArray(data)) { rows = data; render(); } })
      .catch(function () {});
  }

  var obs = new MutationObserver(function () {
    hideOriginal();
    bindReactSearch();
    if ((!mount || !mount.isConnected) && findReactTable()) {
      var rt = findReactTable();
      var host = rt.closest('div');
      mount = document.createElement('div');
      mount.id = 'lm-enhanced';
      host.parentNode.insertBefore(mount, host.nextSibling);
      render();
    }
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
