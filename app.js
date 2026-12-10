/* Sahly Super — app (UI, print, views, POS). Browser only, localStorage. */
(function () {
  'use strict';
  var SM = window.SM, t = SM.t, L = SM.L, esc = SM.esc, money = SM.money, num = SM.num, r2 = SM.r2;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var db = SM.load();
  var SS = window.SS;
  if (SS) { SS.boot(db, SM.load.mirrored); SS.start(db); SS.registerSW(); }
  SM.afterSync = function () { if (!/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).nodeName || '')) { try { rerender(); } catch (e) {} } };
  var V = {}, view = 'dash', S = {}; /* S = per-view UI state */
  var cart = { lines: [], disc: { type: 'pct', v: 0 }, cust: null, sel: -1 };
  var posMsg = null;

  /* ---------- icons ---------- */
  var IC = {
    pos: '<path d="M4 5h16v9H4z"/><path d="M3 19h18"/><path d="M8 10h.01M12 10h.01M16 10h.01"/>',
    dash: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 8h6V4h-6z"/>',
    products: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    inventory: '<path d="M3 21V9l9-6 9 6v12"/><path d="M8 21v-7h8v7"/><path d="M8 17h8"/>',
    waste: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/><path d="M10 11l4 5M14 11l-4 5"/>',
    stocktake: '<path d="M5 4h14v17H5z"/><path d="M9 4v3h6V4"/><path d="M8.5 13l2 2 4-4"/>',
    purchases: '<path d="M3 7h18l-1.5 12H4.5z"/><path d="M8 7V5a4 4 0 018 0v2"/>',
    suppliers: '<path d="M3 17V7h11v10"/><path d="M14 10h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    customers: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 11a3 3 0 100-6"/><path d="M17.5 14.2c2 .6 3.5 2.3 3.5 4.8"/>',
    sales: '<path d="M6 3h9l3 3v15H6z"/><path d="M9 9h6M9 13h6M9 17h4"/>',
    shifts: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    reports: '<path d="M4 19V5"/><path d="M4 19h16"/><path d="M8 19v-6M12 19V9M16 19v-9M20 19v-4"/>',
    labels: '<path d="M4 5v14M7 5v14M10 5v14M13 5v14M17 5v14M20 5v14"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 00-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 00-2-1.2L14 3h-4l-.6 2.6a7 7 0 00-2 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 005 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 002 1.2L10 21h4l.6-2.6a7 7 0 002-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l5 5"/>', print: '<path d="M7 9V3h10v6"/><path d="M7 17H4v-7h16v7h-3"/><path d="M7 14h10v7H7z"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    user: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>', pause: '<path d="M8 5v14M16 5v14"/>', check: '<path d="M5 12l4 4 10-10"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>', download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>', swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>', clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
    cash: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>', card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>', offers: '<path d="M20 12l-8 8-9-9V4h7l10 8z"/><circle cx="7.5" cy="8.5" r="1.2"/>', instapay: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', wallet: '<path d="M4 7h14a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2h11"/><circle cx="16" cy="13.5" r="1"/>', credit: '<path d="M6 3h12v18H6z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    daily: '<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.5 18-4-8.5-8.5-4z"/>',
    staff: '<circle cx="12" cy="8" r="3.2"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/>',
    devices: '<rect x="3" y="4" width="13" height="10" rx="2"/><path d="M7 18h9a2 2 0 002-2v-6"/><path d="M19 8h2v4h-2z"/>',
    chev: '<path d="M9 6l6 6-6 6"/>', box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>'
  };
  function ic(n, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>'; }

  /* ---------- toast + sound ---------- */
  function toast(msg, kind) {
    var root = $('#toasts'); if (!root) return;
    var el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.setAttribute('role', 'status'); el.innerHTML = esc(msg);
    root.appendChild(el); setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 300); }, 2600);
  }
  var actx = null;
  function beep(ok) {
    if (!db.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var tone = function (f, st, d) { var o = actx.createOscillator(), g = actx.createGain(); o.type = 'square'; o.frequency.value = f; g.gain.value = 0.04; o.connect(g); g.connect(actx.destination); o.start(actx.currentTime + st); o.stop(actx.currentTime + st + d); };
      if (ok) tone(1250, 0, 0.07); else { tone(240, 0, 0.16); tone(180, 0.2, 0.22); }
    } catch (e) {}
  }

  /* ---------- modal ---------- */
  var curModal = null;
  function closeModal() {
    if (!curModal) return; var m = curModal; curModal = null;
    if (m.el.parentNode) m.el.parentNode.removeChild(m.el);
    document.removeEventListener('keydown', m.key, true);
    document.body.classList.remove('modal-open');
    if (m.onClose) m.onClose();
    if (m.opener && document.body.contains(m.opener) && !m.skipRestore) { try { m.opener.focus(); } catch (e) {} }
    if (view === 'pos') focusScan();
  }
  function modal(o) {
    var opener = document.activeElement; closeModal();
    var el = document.createElement('div'); el.className = 'ov';
    var foot = (o.foot || []).map(function (b, i) { return '<button type="button" class="btn ' + (b.cls || '') + '" data-mb="' + i + '"' + (b.id ? ' id="' + b.id + '"' : '') + '>' + b.label + '</button>'; }).join('');
    el.innerHTML = '<div class="dlg ' + (o.wide ? 'wide ' : '') + (o.cls || '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title || '') + '">' +
      '<div class="dlg-h"><h3>' + (o.title || '') + '</h3>' + (o.noX ? '' : '<button type="button" class="x" data-mx aria-label="' + esc(t('close')) + '">' + ic('x') + '</button>') + '</div>' +
      '<div class="dlg-b">' + (o.body || '') + '</div>' + (foot ? '<div class="dlg-f">' + foot + '</div>' : '') + '</div>';
    var m = curModal = { el: el, opener: opener, onClose: o.onClose, skipRestore: o.skipRestore };
    m.key = function (e) {
      if (e.key === 'Escape' && !o.noEsc) { e.preventDefault(); e.stopPropagation(); closeModal(); return; }
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey) {
        var tg = e.target, tn = tg.tagName;
        if (tn === 'TEXTAREA' || tn === 'SELECT' || (tn === 'BUTTON' && !tg.hasAttribute('data-primary'))) return;
        if (tg.hasAttribute && tg.hasAttribute('data-noenter')) return;
        var pb = $('[data-primary]', el) || $('.btn.pri', el);
        if (pb && !pb.disabled) { e.preventDefault(); pb.click(); }
      }
      if (e.key === 'Tab') { /* keep focus inside */
        var f = $$('button,input,select,textarea,[tabindex="0"]', el).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
        if (!f.length) return; var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', m.key, true);
    el.addEventListener('mousedown', function (e) { if (e.target === el && !o.noEsc) closeModal(); });
    el.addEventListener('click', function (e) {
      if (e.target.closest('[data-mx]')) { closeModal(); return; }
      var b = e.target.closest('[data-mb]');
      if (b) { var h = o.foot[+b.dataset.mb]; if (h && h.fn) h.fn(b, el); }
    });
    document.body.appendChild(el); document.body.classList.add('modal-open');
    if (o.onOpen) o.onOpen(el);
    var af = $('[data-autofocus]', el) || $('input:not([type=hidden]):not([type=checkbox]),select', el);
    if (af && !o.noFocus) { af.focus(); if (af.select && af.tagName === 'INPUT' && af.type !== 'number') try { af.select(); } catch (e) {} }
    return m;
  }
  function confirmBox(msg, yes, o) {
    o = o || {};
    modal({ title: o.title || t('confirm'), body: '<p class="msg">' + msg + '</p>', foot: [
      { label: o.yes || t('yes'), cls: (o.danger ? 'danger' : 'pri') + ' pri', fn: function () { closeModal(); yes(); } },
      { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    var cb = $('.dlg-f .ghost'); if (o.focusCancel && cb) cb.focus();
  }
  function alertBox(title, msg, o) {
    o = o || {};
    modal({ title: title, cls: o.cls || '', body: '<p class="msg">' + msg + '</p>', foot: [{ label: t('ok'), cls: 'pri', id: 'alertOk', fn: closeModal }] });
    var b = $('#alertOk'); if (b) { b.setAttribute('data-primary', ''); b.focus(); }
  }

  /* ---------- small builders ---------- */
  function head(titleKey, subKey, actions) {
    return '<div class="pagehead"><div><h1>' + t(titleKey) + '</h1>' + (subKey ? '<p>' + t(subKey) + '</p>' : '') + '</div><div class="pagehead-a">' + (actions || '') + '</div></div>';
  }
  function table(cols, rows, o) {
    o = o || {};
    var h = '<div class="tw"><table class="tbl' + (o.stack === false ? '' : ' stack') + (o.cls ? ' ' + o.cls : '') + '"><thead><tr>' + cols.map(function (c) { return '<th class="' + (c.c || '') + '">' + (c.h || '') + '</th>'; }).join('') + '</tr></thead><tbody>';
    if (!rows.length) h += '<tr class="empty"><td colspan="' + cols.length + '">' + (o.empty || t('no_data')) + '</td></tr>';
    rows.forEach(function (r) {
      h += '<tr' + (r.attr ? ' ' + r.attr : '') + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.map(function (c, i) {
        var col = cols[i] || {};
        var v = c == null ? '' : String(c);
        if (col.c === 'n' && v && !/^(<span class="sub">)?—/.test(v) && !/class="(bdg|chip|sub)/.test(v) && !/<(button|input|select|a )/.test(v)) v = '<span class="nv">' + v + '</span>';
        return '<td class="' + (col.c || '') + '" data-label="' + esc((col.h || '').replace(/<[^>]*>/g, '')) + '">' + v + '</td>';
      }).join('') + '</tr>';
    });
    return h + '</tbody></table></div>';
  }
  function field(label, inner, cls, hint) { return '<label class="fld ' + (cls || '') + '"><span>' + label + '</span>' + inner + (hint ? '<small>' + hint + '</small>' : '') + '</label>'; }
  function badge(txt, kind) { return '<span class="bdg ' + (kind || '') + '">' + txt + '</span>'; }
  function kpi(label, val, sub, kind) { return '<div class="kpi ' + (kind || '') + '"><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<i>' + sub + '</i>' : '') + '</div>'; }
  function opts(arr, sel) { return arr.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (String(o[0]) === String(sel) ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join(''); }
  function catOpts(sel, all) { var a = (all ? [['', t('all_cats')]] : []); SM.CATS.forEach(function (c) { a.push([c[0], c[SM.isAr() ? 1 : 2]]); }); return opts(a, sel); }
  function pname(p) { return esc(L(p.name)); }
  function unitName(u) { return t('unit_' + u); }
  function trimNum(q, dec) {
    var v = +q || 0, d = 0;
    for (d = 0; d < dec; d++) { if (Math.abs(v * Math.pow(10, d) - Math.round(v * Math.pow(10, d))) < 1e-6) break; }
    return num(v, d);
  }
  function qtyF(q, u) { return trimNum(q, u === 'kg' ? 3 : 0); }
  function qty2(q) { return trimNum(q, 2); }
  function dtcell(v) { return '<span class="dt">' + esc(SM.dateF(v)) + '</span><div class="sub dt">' + esc(SM.timeF(v)) + '</div>'; }
  function dts(v) { return '<span class="dt">' + esc(SM.dtF(v)) + '</span>'; }
  function dtsD(v) { return '<span class="dt">' + esc(SM.dateF(v)) + '</span>'; }
  function qtyS(q) { return trimNum(q, Math.abs(q % 1) < 1e-9 ? 0 : 3); }
  function saleLineName(l) { return esc(L(l.name)); }
  function supName(id) { var s = SM.find('suppliers', id); return s ? esc(L(s.name)) : '-'; }
  function custName(id) { var c = id && SM.find('customers', id); return c ? esc(L(c.name)) : t('walkin'); }
  function stockBadge(p) {
    var f = SM.stock(p.id, 'floor'), rm = SM.stock(p.id, 'room'), ll = SM.lowLocs(p);
    if (f < 0 || rm < 0) return badge(t('st_neg'), 'bad');
    if (f <= 0 && rm <= 0) return badge(t('st_out'), 'bad');
    if (ll.length === 2) return badge(t('st_low_both'), 'warn');
    if (ll.length === 1) return badge(t(ll[0] === 'floor' ? 'st_low_shelf' : 'st_low_room'), 'warn');
    return badge(t('st_ok'), 'ok');
  }
  function debounce(fn, ms) { var h; return function () { var a = arguments, s = this; clearTimeout(h); h = setTimeout(function () { fn.apply(s, a); }, ms); }; }
  function normAr(s) { return String(s || '').toLowerCase().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim(); }
  function digitsToLatin(s) { return String(s).replace(/[\u0660-\u0669]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[\u06F0-\u06F9]/g, function (d) { return d.charCodeAt(0) - 0x6F0; }); }
  function searchProducts(q, only) {
    q = normAr(digitsToLatin(q)); if (!q) return [];
    var res = [];
    db.products.forEach(function (p) {
      if (only && !only(p)) return;
      var hay = normAr(p.name[0] + ' ' + p.name[1] + ' ' + p.code);
      var i = hay.indexOf(q); if (i < 0) { var ws = q.split(/\s+/); if (ws.length < 2 || !ws.every(function (w) { return hay.indexOf(w) >= 0; })) return; i = 50; }
      res.push([p, (p.code === q ? -100 : 0) + (normAr(p.name[0]).indexOf(q) === 0 || normAr(p.name[1]).indexOf(q) === 0 ? -20 : 0) + i]);
    });
    res.sort(function (a, b) { return a[1] - b[1]; });
    return res.map(function (x) { return x[0]; });
  }
  function readNum(el, dflt) { var v = parseFloat(digitsToLatin(el && el.value).replace(',', '.')); return isFinite(v) ? v : (dflt == null ? 0 : dflt); }

  /* ---------- shell ---------- */
  var NAV = [['pos', 'nav_pos', ''], ['dash', 'nav_dash', 'canReports'], ['products', 'nav_products', ''], ['inventory', 'nav_inventory', 'canStock'], ['expiry', 'nav_expiry', 'canStock'], ['waste', 'nav_waste', 'canStock'], ['stocktake', 'nav_stocktake', 'canStock'], ['purchases', 'nav_purchases', 'canPurchases'], ['suppliers', 'nav_suppliers', 'canPurchases'], ['customers', 'nav_customers', ''], ['offers', 'nav_offers', 'canEdit'], ['sales', 'nav_sales', 'canReports'], ['shifts', 'nav_shifts', ''], ['daily', 'nav_daily', 'canReports'], ['reports', 'nav_reports', 'canReports'], ['labels', 'nav_labels', ''], ['staff', 'nav_staff', 'canSettings'], ['devices', 'nav_devices', 'canSettings'], ['settings', 'nav_settings', 'canSettings']];
  var NAVP = {}; NAV.forEach(function (n) { NAVP[n[0]] = n[2]; });
  function allowed(n) { var k = NAVP[n]; return !k || SM.can(k); }
  function homeView() { return allowed('dash') ? 'dash' : 'pos'; }
  function renderShell() {
    var ar = SM.isAr();
    document.documentElement.lang = ar ? 'ar' : 'en'; document.documentElement.dir = ar ? 'rtl' : 'ltr';
    document.title = t('app_title');
    $('#app').innerHTML =
      '<div class="ribbon" role="note"><b>' + t('demo_title') + '</b> <span>' + t('demo_text') + '</span></div>' +
      '<header class="appbar"><button type="button" class="iconbtn navtoggle" id="navToggle" aria-label="' + esc(t('menu')) + '">' + ic('menu') + '</button>' +
      '<a class="brand" href="#/' + homeView() + '"><span class="mark">' + ic('box') + '</span><span class="brandtxt"><b>' + t('brand') + '</b><i>' + t('brand_sub') + '</i></span></a>' +
      '<span class="sp"></span><button type="button" class="rolechip" id="roleChip"></button><span class="shiftchip" id="shiftChip"></span>' +
      '<button type="button" class="syncchip" id="syncChip" title="' + esc(t('sync_settings')) + '"></button>' +
      '<div class="langsw" role="group" aria-label="' + esc(t('language')) + '"><button type="button" data-lang="ar" class="' + (ar ? 'on' : '') + '" lang="ar">العربية</button><button type="button" data-lang="en" class="' + (!ar ? 'on' : '') + '" lang="en">English</button></div>' +
      '<a class="btn ghost sm hide-s" href="https://sahly-web.github.io/sahlyweb/">' + t('site') + '</a></header>' +
      '<div class="shell"><aside class="side" id="side"><nav aria-label="' + esc(t('sections')) + '">' + NAV.filter(function (n) { return allowed(n[0]); }).map(function (n) {
        var nlow = n[0] === 'inventory' ? db.products.filter(function (p) { return SM.isLow(p); }).length : 0;
        return '<a class="navitem" href="#/' + n[0] + '" data-view="' + n[0] + '">' + ic(n[0]) + '<span>' + t(n[1]) + '</span>' + (nlow ? '<b class="navbadge" title="' + esc(t('low_badge')) + '">' + num(nlow) + '</b>' : '') + '</a>';
      }).join('') + '</nav><div class="side-note"><b>' + t('demo_title') + '</b><p>' + t('side_note') + '</p></div></aside>' +
      '<div class="scrim" id="scrim"></div><main id="main" tabindex="-1"></main></div><div id="toasts" aria-live="polite"></div>';
    $('#navToggle').addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
    $('#scrim').addEventListener('click', function () { document.body.classList.remove('nav-open'); });
    $$('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { if (SM.lang() === b.dataset.lang) return; SM.setLang(b.dataset.lang); closeModal(); pfClose(); renderShell(); show(view, true); }); });
    $('#roleChip').addEventListener('click', staffSwitch);
    $('#main').addEventListener('click', function (e) {
      if (SM.can('canEdit')) return;
      var b = e.target.closest('[data-act]'); if (!b) return;
      var x = b.dataset.act;
      if (x === 'edit' || x === 'del' || x === 'bulk' || (x === 'new' && view !== 'customers')) { e.preventDefault(); e.stopPropagation(); toast(t('no_perm_act'), 'warn'); }
    }, true);
    updateShiftChip(); updateRoleChip();
  }
  function updateShiftChip() {
    var c = $('#shiftChip'); if (!c) return; var sh = SM.openShift();
    c.innerHTML = sh ? '<i class="dot on"></i>' + t('shift_open_chip', esc(L(sh.cashier))) : '<i class="dot"></i>' + t('shift_closed_chip');
    c.className = 'shiftchip hide-s ' + (sh ? 'on' : '');
  }

  /* ---------- idle auto lock (idea 29) ---------- */
  var idleTimer = null, isLocked = false;
  function resetIdle() {
    clearTimeout(idleTimer);
    var mins = +db.settings.lockMin || 0;
    if (!mins || isLocked) return;
    idleTimer = setTimeout(lockNow, mins * 60000);
  }
  function lockNow() {
    if (isLocked) return;
    var mins = +db.settings.lockMin || 0;
    if (!mins) return;
    if (curModal || PF) { resetIdle(); return; }
    var anyPin = (db.staff || []).some(function (s) { return s.active !== false && s.pin; });
    if (!anyPin) return;
    isLocked = true;
    var el = document.createElement('div');
    el.id = 'lockScr'; el.className = 'lockscr';
    el.innerHTML = '<div class="lockbox">' + ic('key', 'big') + '<h2>' + t('locked_title') + '</h2><p class="hint">' + t('locked_hint') + '</p>' +
      '<input id="lpin" type="password" inputmode="numeric" maxlength="6" class="ltr" autocomplete="off"><div class="formerr" id="lerr" role="alert"></div>' +
      '<button class="btn pri block" id="lgo">' + t('unlock') + '</button></div>';
    document.body.appendChild(el);
    var inp = $('#lpin');
    setTimeout(function () { if (inp) inp.focus(); }, 60);
    if (inp) inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); tryUnlock(); } });
    $('#lgo').addEventListener('click', tryUnlock);
    function tryUnlock() {
      var v = digitsToLatin(inp.value).replace(/\D/g, ''), hit = null;
      (db.staff || []).forEach(function (s) { if (!hit && s.active !== false && s.pin && String(s.pin) === v) hit = s; });
      if (!hit) { $('#lerr').textContent = t('pin_wrong'); inp.value = ''; inp.focus(); return; }
      isLocked = false; el.parentNode.removeChild(el);
      if (hit.id !== db.settings.staffId) { db.settings.staffId = hit.id; SM.audit('unlock', L(hit.name)); SM.save(); renderShell(); show(allowed(view) ? view : homeView(), true); }
      else { SM.audit('unlock', L(hit.name)); SM.save(); }
      resetIdle();
    }
  }

  /* ---------- staff / role chip / permission guard (idea 15) ---------- */
  function updateRoleChip() {
    var c = $('#roleChip'); if (!c) return; var me = SM.staff();
    c.innerHTML = ic('staff') + '<b>' + esc(L(me.name)) + '</b><i>' + esc(L(SM.roleName(me.role))) + '</i>';
    c.title = t('role_chip_title'); c.setAttribute('aria-label', t('role_chip_title') + ': ' + L(me.name) + ' — ' + L(SM.roleName(me.role)));
    c.className = 'rolechip' + (me.role === 'owner' ? ' owner' : '');
  }
  function guardView() {
    var m = $('#main'); if (!m) return;
    var drop = function (sel) { $$(sel, m).forEach(function (b) { b.parentNode.removeChild(b); }); };
    if (!SM.can('canEdit')) { drop('[data-act="edit"],[data-act="del"],[data-act="bulk"]'); if (view !== 'customers') drop('[data-act="new"]'); }
    if (!SM.can('seeCost') && view === 'products') drop('[data-act="exp"]');
    document.body.setAttribute('data-cost', SM.can('seeCost') ? '1' : '0');
  }
  function staffSwitch() {
    var me = SM.staff();
    var rows = db.staff.filter(function (s) { return s.active !== false; }).map(function (s) {
      var on = s.id === me.id;
      return '<button type="button" class="staffpick' + (on ? ' on' : '') + '" data-sid="' + s.id + '"><b>' + esc(L(s.name)) + '</b><i>' + esc(L(SM.roleName(s.role))) + '</i>' + (on ? '<em>' + t('staff_now') + '</em>' : '') + '</button>';
    }).join('');
    modal({ title: t('who_working'), body: '<p class="hint">' + t('who_working_hint') + '</p><div class="staffpick-grid">' + rows + '</div>', foot: [{ label: t('close'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
      $$('[data-sid]', el).forEach(function (b) { b.addEventListener('click', function () { pinAsk(b.dataset.sid); }); });
    } });
  }
  function pinAsk(sid) {
    var s = SM.staffById(sid); if (!s) return;
    if (!s.pin) { setStaff(sid); return; }
    modal({ title: t('pin_title') + ' — ' + esc(L(s.name)), body: field(t('pin'), '<input id="pinv" type="password" inputmode="numeric" maxlength="6" data-autofocus autocomplete="off" class="ltr">', '', t('pin_hint')) + '<div class="formerr" id="perr" role="alert"></div>', foot: [
      { label: t('enter'), cls: 'pri', fn: function () {
        var v = digitsToLatin($('#pinv').value).replace(/\D/g, '');
        if (v !== String(s.pin)) { $('#perr').textContent = t('pin_wrong'); $('#pinv').value = ''; $('#pinv').focus(); return; }
        setStaff(sid);
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function managerAsk(title, onOk) {
    var mgrs = SM.managers();
    if (!mgrs.length) {
      if (SM.isOwner()) { onOk(SM.staff()); return; }
      alertBox(t('mgr_none_title'), t('mgr_none_msg')); return;
    }
    modal({ title: title, body: '<p class="hint">' + t('mgr_pin_hint') + '</p>' + field(t('mgr_pin'), '<input id="mpin" type="password" inputmode="numeric" maxlength="6" data-autofocus autocomplete="off" class="ltr">') + '<div class="formerr" id="mperr" role="alert"></div>',
      foot: [{ label: t('enter'), cls: 'pri', fn: go }, { label: t('cancel'), cls: 'ghost', fn: closeModal }],
      onOpen: function (el) { var i = $('#mpin', el); if (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } }); i.focus(); } } });
    function go() {
      var s = SM.managerPin($('#mpin') ? $('#mpin').value : '');
      if (!s) { if ($('#mperr')) $('#mperr').textContent = t('pin_wrong'); var i = $('#mpin'); if (i) { i.value = ''; i.focus(); } return; }
      closeModal(); onOk(s);
    }
  }
  function setStaff(sid) {
    db.settings.staffId = sid; SM.audit('role', L(SM.staff().name) + ' — ' + L(SM.roleName(SM.staff().role))); SM.save(); closeModal(); var v = view;
    renderShell(); show(allowed(v) ? v : homeView(), true);
    toast(t('staff_switched', L(SM.staff().name)), 'ok');
  }

  /* ---------- router ---------- */
  function routeFromHash() { var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0]; return V[h] ? h : homeView(); }
  function show(name, keep) {
    if (!V[name]) name = homeView();
    if (!allowed(name)) { toast(t('no_perm_view'), 'warn'); name = homeView(); }
    if (name !== view || !keep) { if (name !== view) S = {}; }
    view = name;
    document.body.classList.remove('nav-open');
    document.body.setAttribute('data-view', name);
    $$('.navitem').forEach(function (a) { a.classList.toggle('on', a.dataset.view === name); a.setAttribute('aria-current', a.dataset.view === name ? 'page' : 'false'); });
    var m = $('#main'); m.innerHTML = V[name].render(); if (V[name].bind) V[name].bind(m);
    updateShiftChip();
    if (!keep) { window.scrollTo(0, 0); }
    guardView(); updateRoleChip();
    if (name === 'pos') focusScan();
  }
  function rerender() { var y = window.scrollY; var m = $('#main'); m.innerHTML = V[view].render(); if (V[view].bind) V[view].bind(m); guardView(); updateShiftChip(); updateRoleChip(); window.scrollTo(0, y); if (view === 'pos') focusScan(); }
  window.addEventListener('hashchange', function () { var n = routeFromHash(); if (n !== view) show(n); });
  function paintSync(st) {
    var el = document.getElementById('syncChip'); if (!el) return;
    var txt, cls;
    if (!st || !st.enabled) { el.className = 'syncchip'; el.textContent = t('sync_off'); el.title = t('sync_settings'); return; }
    if (!st.online) { txt = t('sync_offline'); cls = 'off'; }
    else if (st.pending) { txt = t('sync_pending'); cls = 'wait'; }
    else if (st.error) { txt = t('sync_error'); cls = 'warn'; }
    else { txt = t('sync_ok'); cls = 'ok'; }
    el.className = 'syncchip ' + cls;
    el.textContent = txt;
    el.title = st.lastPush ? t('sync_last', SM.timeF(st.lastPush)) : '';
  }
  if (SS) SS.on(paintSync);
  function syncSettings() {
    var c = SS ? SS.config() : { url: '', token: '', enabled: false };
    var body = field(t('sync_url'), '<input id="sy_u" class="ltr" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec" value="' + esc(c.url || (SS && SS.defaultUrl) || '') + '">', 'full', t('sync_hint')) +
      field(t('sync_token'), '<input id="sy_t" class="ltr" dir="ltr" value="' + esc(c.token || '') + '">', 'full', t('sync_token_hint')) +
      '<div class="hint">' + (c.enabled ? t('sync_on') : t('sync_off')) + '</div><div class="formerr" id="ferr" role="alert"></div>';
    var foot = [{ label: t('sync_save'), cls: 'pri', fn: save }];
    if (c.enabled) foot.push({ label: t('sync_disable'), cls: 'ghost', fn: function () { SS.setConfig({ enabled: false }); closeModal(); toast(t('sync_off')); } });
    foot.push({ label: t('cancel'), cls: 'ghost', fn: closeModal });
    modal({ title: t('sync_settings'), body: body, foot: foot });
    function save() {
      var u = document.getElementById('sy_u').value.trim();
      var k = document.getElementById('sy_t').value.trim();
      var fe = document.getElementById('ferr');
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(u)) { fe.textContent = t('sync_bad_url'); return; }
      if (k.length < 12) { fe.textContent = t('sync_bad_token'); return; }
      SS.setConfig({ url: u, token: k, enabled: true });
      if (SS.start) SS.start(SM.db());
      closeModal();
      toast(t('sync_saved'));
      SS.flush().then(function () { return SS.pull(); });
    }
  }
  /* one-tap setup: #pair=CODE is exchanged once for the sync token */
  (function pairFromLink() {
    var m = /[#&]pair=([A-Za-z0-9]{6,12})/.exec(location.hash || '');
    if (!m || !SS || !SS.defaultUrl) return;
    var code = m[1];
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    fetch(SS.defaultUrl + '?pair=' + encodeURIComponent(code), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (res) {
      if (!res || res.ok !== true || !res.token) { toast(t('pair_bad'), 'warn'); return; }
      SS.setConfig({ url: SS.defaultUrl, token: res.token, enabled: true });
      if (SS.start) SS.start(SM.db());
      toast(t('pair_ok'));
      SS.flush().then(function () { return SS.pull(); });
    }).catch(function () { toast(t('pair_bad'), 'warn'); });
  })();
  document.addEventListener('click', function (e) {
    var c = e.target && e.target.closest ? e.target.closest('#syncChip') : null;
    if (c) syncSettings();
  });
  function go(n) { if (location.hash !== '#/' + n) location.hash = '#/' + n; else show(n); }

  /* ---------- print system (A4 / A5 / thermal 80 / thermal 58) ---------- */
  var PF = null;
  var FMTS = [
    { k: 'a4', key: 'fmt_a4', w: 210, h: 297, m: 12, t: 'wide' },
    { k: 'a5', key: 'fmt_a5', w: 148, h: 210, m: 8, t: 'wide' },
    { k: 't80', key: 'fmt_t80', w: 80, h: 0, m: 3, t: 'thermal' },
    { k: 't58', key: 'fmt_t58', w: 58, h: 0, m: 2, t: 'thermal t58' }
  ];
  function fmtLabel(f) { return t(f.key); }
  /* doc: {title,no,date,meta,cols:[{h,c}],rows,totals,barcode,foot,lang} */
  function docHTML(o) {
    var s = db.settings;
    var h = '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(s.name)) + '</div><div class="sm">' + esc(L(s.addr)) + '</div><div class="sm"><bdi class="ltr">' + esc(s.phone) + '</bdi>' + (s.taxNo ? ' · ' + t('tax_no') + ': <bdi class="ltr">' + esc(s.taxNo) + '</bdi>' : '') + '</div></div>' +
      '<div class="dno"><div class="dtitle">' + esc(o.title) + '</div>' + (o.no ? '<b class="ltr">' + esc(o.no) + '</b>' : '') + (o.ts ? '<div class="sm">' + esc(SM.dtF(o.ts)) + '</div>' : '') + '</div></div>';
    var meta = (o.meta && o.meta.length) ? '<div class="dmeta">' + o.meta.map(function (m) { return '<div><span>' + esc(m[0]) + ':</span> <b>' + m[1] + '</b></div>'; }).join('') + '</div>' : '';
    var tb = '';
    if (o.cols) {
      tb = '<table class="dt"><thead><tr>' + o.cols.map(function (c) { return '<th class="' + (c.c || '') + '">' + esc(c.h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        o.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td class="' + (o.cols[i].c || '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    }
    var tot = '<div class="dtot">' + (o.totals || []).map(function (x) { return '<div class="r' + (x[2] ? ' big' : '') + '"><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    return h + meta + tb + tot + (o.barcode ? SM.bcBlock(o.barcode, 11) : '') + (o.foot ? '<div class="dfoot">' + o.foot + '</div>' : '');
  }
  /* builder(lang) => html ; opts: formats, lang toggle */
  function pfOpen(title, builder, o) {
    o = o || {}; pfClose();
    var fm = o.formats || FMTS;
    PF = { title: title, builder: builder, fmts: fm, cur: null, lang: SM.lang(), noLang: !!o.noLang, kind: o.kind || 'doc' };
    var root = document.createElement('div'); root.id = 'printRoot'; root.className = 'on';
    root.innerHTML = '<div id="printBar"><b class="pt">' + esc(t('print_preview')) + '</b><div class="seg" id="pfFmts" role="group" aria-label="' + esc(t('paper')) + '">' +
      fm.map(function (f) { return '<button type="button" class="fbtn" data-pf="' + f.k + '">' + esc(f.label || fmtLabel(f)) + '</button>'; }).join('') + '</div>' +
      (PF.noLang ? '' : '<div class="seg" role="group" aria-label="' + esc(t('language')) + '"><button type="button" class="fbtn" data-pl="ar" lang="ar">عربي</button><button type="button" class="fbtn" data-pl="en" lang="en">EN</button></div>') +
      '<span class="sp"></span><button type="button" class="fbtn go" id="pfGo">' + ic('print') + ' ' + esc(t('print')) + '</button><button type="button" class="x" id="pfX" aria-label="' + esc(t('close')) + '">' + ic('x') + '</button></div>' +
      '<div class="paperwrap"><div class="paper"><div class="doc" id="pfDoc"></div></div></div>';
    document.body.appendChild(root);
    root.addEventListener('click', function (e) {
      var f = e.target.closest('[data-pf]'); if (f) { pfSet(f.dataset.pf); return; }
      var l = e.target.closest('[data-pl]'); if (l) { PF.lang = l.dataset.pl; pfSet(PF.cur); return; }
      if (e.target.closest('#pfGo')) { pfPrint(); return; } if (e.target.closest('#pfX')) pfClose();
    });
    document.addEventListener('keydown', pfKeys);
    pfSet(o.start || (PF.fmts[0].k));
    var go = $('#pfGo'); if (go) go.focus();
  }
  function pfKeys(e) { if (e.key === 'Escape' && !curModal) pfClose(); }
  function pfSet(k) {
    if (!PF) return; var f = PF.fmts[0], i;
    for (i = 0; i < PF.fmts.length; i++) if (PF.fmts[i].k === k) f = PF.fmts[i];
    PF.cur = f.k; var root = $('#printRoot'), paper = $('.paper', root), doc = $('#pfDoc', root);
    var lg = PF.lang;
    doc.innerHTML = SM.withLang(lg, function () { return PF.builder(f); });
    doc.setAttribute('dir', lg === 'ar' ? 'rtl' : 'ltr'); doc.setAttribute('lang', lg);
    root.setAttribute('data-t', f.t || 'wide'); root.setAttribute('data-k', f.k);
    $$('#pfFmts .fbtn', root).forEach(function (b) { b.classList.toggle('on', b.dataset.pf === f.k); b.setAttribute('aria-pressed', b.dataset.pf === f.k); });
    $$('[data-pl]', root).forEach(function (b) { b.classList.toggle('on', b.dataset.pl === lg); });
    paper.style.width = f.w + 'mm'; paper.style.padding = f.m + 'mm'; paper.style.minHeight = f.h ? f.h + 'mm' : '0';
    var h = f.h;
    if (!h) { var padPx = f.m * 2 * 96 / 25.4, inner = paper.scrollHeight - padPx; h = Math.max(40, Math.ceil(inner * 25.4 / 96) + f.m * 2 + 4); paper.style.minHeight = h + 'mm'; }
    var st = $('#pfPage'); if (!st) { st = document.createElement('style'); st.id = 'pfPage'; document.head.appendChild(st); }
    st.textContent = '@page{size:' + f.w + 'mm ' + h + 'mm;margin:' + f.m + 'mm}';
    PF.size = { w: f.w, h: h, m: f.m };
    fitPaper();
  }
  function fitPaper() { /* shrink the preview to fit narrow screens (screen only; print is unaffected) */
    var wrap = $('.paperwrap'), paper = $('.paper'); if (!wrap || !paper) return;
    paper.style.zoom = ''; var avail = wrap.clientWidth - 24, pw = paper.offsetWidth; if (pw > avail && avail > 100) paper.style.zoom = (avail / pw).toFixed(3);
  }
  window.addEventListener('resize', fitPaper);
  function pfPrint() {
    if (!PF) return; var old = document.title; document.title = PF.title; document.body.classList.add('pf-on');
    var back = function () { document.body.classList.remove('pf-on'); document.title = old; window.removeEventListener('afterprint', back); };
    window.addEventListener('afterprint', back); window.print(); setTimeout(back, 1500);
  }
  function pfClose() {
    var r = $('#printRoot'); if (r) r.remove(); var st = $('#pfPage'); if (st) st.remove();
    document.body.classList.remove('pf-on'); document.removeEventListener('keydown', pfKeys); PF = null;
    if (view === 'pos') focusScan();
  }
  window.SM_print = { open: pfOpen, state: function () { return PF; } };
  /* choose-format dialog buttons: used wherever a document can be printed */
  function printButtons(id, lbl) {
    return '<div class="pfbtns" data-pfb="' + esc(id) + '"><span class="pfl">' + ic('print') + ' ' + (lbl || t('print_as')) + '</span>' +
      FMTS.map(function (f) { return '<button type="button" class="btn ghost sm" data-pfmt="' + f.k + '">' + esc(fmtLabel(f)) + '</button>'; }).join('') + '</div>';
  }
  function bindPrintButtons(root, fnFor) {
    $$('[data-pfb]', root).forEach(function (box) {
      box.addEventListener('click', function (e) { var b = e.target.closest('[data-pfmt]'); if (!b) return; var f = fnFor(box.dataset.pfb); if (f) { db.settings.fmt = b.dataset.pfmt; SM.save(); f(b.dataset.pfmt); } });
    });
  }

  /* ================= documents ================= */
  function payLabel(m) { return t('pay_' + m); }
  function saleDocBuilder(s) {
    return function (f) {
      var thermal = /thermal/.test(f.t), rows = s.lines.map(function (l, i) {
        return [num(i + 1), saleLineName(l) + '<div class="sub ltr">' + esc(l.code) + '</div>', '<bdi class="ltr">' + esc(l.code) + '</bdi>', qtyF(l.qty, l.unit) + ' ' + unitName(l.unit), money(l.price), l.disc ? num(l.disc) + '%' : '-', money(l.amt != null ? l.net : l.net), '<bdi>' + qtyF(l.qty, l.unit) + ' × ' + money(l.price) + (l.disc ? ' (-' + num(l.disc) + '%)' : '') + '</bdi>'];
      });
      var cols = [{ h: '#', c: 'k-no n' }, { h: t('item'), c: 'k-nm' }, { h: t('code'), c: 'k-code' }, { h: t('qty'), c: 'k-qty n' }, { h: t('price'), c: 'k-price n' }, { h: t('disc'), c: 'k-disc n' }, { h: t('amount'), c: 'k-line n' }, { h: '', c: 'k-calc' }];
      var tot = [[t('subtotal'), money(s.sub)]];
      if (s.cd > 0) tot.push([t('discount') + (s.discType === 'pct' ? ' (' + num(s.discV) + '%)' : ''), '-' + money(s.cd)]);
      tot.push([t('total'), money(s.total), 1]);
      if (s.tax > 0) tot.push([t('vat_incl', num(db.settings.vat) + '%'), money(s.tax)]);
      for (var m in s.pay) if (s.pay[m]) tot.push([payLabel(m), money(s.pay[m])]);
      if (s.change > 0) tot.push([t('change'), money(s.change)]);
      var meta = [[t('cashier'), esc(L(s.cashier))]];
      if (s.cust) meta.push([t('customer'), custName(s.cust)]);
      var ret = SM.saleReturned(s); if (ret > 0) meta.push([t('returned'), money(ret)]);
      var head = thermal ? t('doc_receipt') : (db.settings.taxNo ? t('doc_tax_invoice') : t('doc_invoice'));
      return docHTML({ title: head, no: s.no, ts: s.ts, meta: meta, cols: cols, rows: rows, totals: tot, barcode: s.no, foot: esc(L(db.settings.footer)) });
    };
  }
  /* idea 25: the drawer is kicked by the receipt printer, so opening it means sending a print job.
     The slip is tiny on purpose; a printer set to open the drawer on print opens it here. */
  function drawerOpen() {
    SM.audit('drawer', L(db.settings.name));
    SM.save();
    pfOpen(t('drawer_title'), function () {
      return '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(db.settings.name)) + '</div></div>' +
        '<div class="dno"><div class="dtitle">' + t('drawer_title') + '</div><div class="sm">' + esc(SM.dtF(Date.now())) + '</div></div></div>' +
        '<p class="hint">' + t('drawer_slip') + '</p>';
    }, { noLang: true, kind: 'doc', start: 't80', formats: [FMTS[2], FMTS[3]] });
  }
  /* idea 26: the customer's invoice as a WhatsApp message */
  function saleWaText(s) {
    var ar = SM.isAr(), L2 = [];
    L2.push(t('wa_inv_head', L(db.settings.name), s.no));
    L2.push(SM.dateF(s.ts) + ' ' + SM.timeF(s.ts));
    s.lines.forEach(function (l) { L2.push('• ' + L(l.name) + ' — ' + qtyF(l.qty, l.unit) + ' ' + unitName(l.unit) + ' — ' + SM.moneyTxt(l.amt)); });
    if (s.cd > 0) L2.push(t('discount') + ': -' + SM.moneyTxt(s.cd));
    L2.push(t('total') + ': ' + SM.moneyTxt(s.total));
    if (s.tax > 0) L2.push(t('vat_incl', num(db.settings.vat) + '%') + ': ' + SM.moneyTxt(s.tax));
    L2.push(t('wa_inv_foot', L(db.settings.name)));
    return L2.join('\n');
  }
  function printSale(s, fmt) { pfOpen(s.no, saleDocBuilder(s), { start: fmt || db.settings.fmt }); }
  function returnDocBuilder(r) {
    return function (f) {
      var rows = r.lines.map(function (l, i) { return [num(i + 1), saleLineName(l), '<bdi class="ltr">' + esc(l.code) + '</bdi>', qtyF(l.qty, l.unit), money(l.qty ? l.amt / l.qty : 0), '-', money(l.amt), '<bdi>' + qtyF(l.qty, l.unit) + ' × ' + money(l.qty ? l.amt / l.qty : 0) + '</bdi>']; });
      var cols = [{ h: '#', c: 'k-no n' }, { h: t('item'), c: 'k-nm' }, { h: t('code'), c: 'k-code' }, { h: t('qty'), c: 'k-qty n' }, { h: t('price'), c: 'k-price n' }, { h: '', c: 'k-disc n' }, { h: t('amount'), c: 'k-line n' }, { h: '', c: 'k-calc' }];
      var s = SM.find('sales', r.sale);
      return docHTML({ title: t('doc_return'), no: r.no, ts: r.ts, meta: [[t('invoice'), '<bdi class="ltr">' + esc(s ? s.no : '') + '</bdi>'], [t('reason'), esc(t('rr_' + r.reason))], [t('refund_method'), esc(payLabel(r.method))]], cols: cols, rows: rows, totals: [[t('refund_total'), money(r.refund), 1]], barcode: r.no, foot: esc(L(db.settings.footer)) });
    };
  }
  function poDocBuilder(po) {
    return function (f) {
      var rows = po.lines.map(function (l, i) { var p = SM.prod(l.pid); return [num(i + 1), p ? pname(p) : '', '<bdi class="ltr">' + esc(p ? p.code : '') + '</bdi>', qtyF(l.qty, p && p.unit), money(l.cost), '-', money(SM.r2(l.qty * l.cost)), '<bdi>' + qtyF(l.qty, p && p.unit) + ' × ' + money(l.cost) + '</bdi>']; });
      var cols = [{ h: '#', c: 'k-no n' }, { h: t('item'), c: 'k-nm' }, { h: t('code'), c: 'k-code' }, { h: t('qty'), c: 'k-qty n' }, { h: t('cost'), c: 'k-price n' }, { h: '', c: 'k-disc n' }, { h: t('amount'), c: 'k-line n' }, { h: '', c: 'k-calc' }];
      var tot = [[t('total'), money(po.total), 1]]; if (po.status === 'received') { tot.push([t('paid'), money(po.paid)]); tot.push([t('due_supplier'), money(SM.r2(po.total - po.paid))]); }
      return docHTML({ title: t('doc_po'), no: po.no, ts: po.ts, meta: [[t('supplier'), supName(po.sup)], [t('status'), esc(t('po_' + po.status))], [t('receive_to'), esc(SM.locName(po.loc))]], cols: cols, rows: rows, totals: tot, barcode: po.no });
    };
  }
  function shiftDocBuilder(sh) {
    return function (f) {
      var tt = SM.shiftTotals(sh), closed = !!sh.closedAt;
      var tot = [[t('opening_cash'), money(sh.opening)], [t('cash_sales'), money(tt.cash)], [t('card_sales'), money(tt.card)], [t('wallet_sales'), money(tt.wallet)]].concat(Object.keys(tt.walletBy || {}).map(function (k) { return ['   ← ' + k, money(tt.walletBy[k])]; })).concat([[t('instapay_sales'), money(tt.instapay || 0)], [t('credit_sales'), money(tt.credit || 0)], [t('total_sales'), money(tt.sales), 1], [t('cash_refunds'), '-' + money(tt.refCash)], [t('cash_in'), money(tt.cin)], [t('cash_out'), '-' + money(tt.cout)], [t('expected_cash'), money(tt.expected), 1]]);
      if (closed) { tot.push([t('counted_cash'), money(sh.counted)]); tot.push([t('difference'), money(r2(sh.counted - tt.expected)), 1]); }
      return docHTML({ title: t('doc_shift'), no: '#' + sh.no, ts: sh.openedAt, meta: [[t('cashier'), esc(L(sh.cashier))], [t('opened'), esc(SM.dtF(sh.openedAt))], [t('closed'), closed ? esc(SM.dtF(sh.closedAt)) : '-'], [t('orders'), num(tt.orders)]], totals: tot, barcode: 'SH' + sh.no });
    };
  }
  function tableDocBuilder(title, meta, cols, rows, totals) {
    return function (f) { return docHTML({ title: title, ts: Date.now(), meta: meta, cols: cols.map(function (c, i) { return { h: c.h, c: (c.c || '') + (i === 0 ? ' k-nm' : '') + (i === cols.length - 1 ? ' k-line' : '') }; }), rows: rows.map(function (r) { return r.map(function (x) { return x; }); }), totals: totals || [] }); };
  }

  /* ================= PRODUCTS ================= */
  /* ---- bulk price edit + price log (تعديل أسعار جماعي) ---- */
  function bulkForm() {
    var st = { cat: S.cat || '', dir: 'up', pct: 5, step: 0.25 };
    modal({ title: t('bulk_btn'), wide: true, body: '<div class="grid2">' + field(t('category'), '<select id="b_c">' + catOpts(st.cat, true) + '</select>') + field(t('bulk_dir'), '<select id="b_d">' + opts([['up', t('bulk_up')], ['down', t('bulk_down')]], 'up') + '</select>') +
      field(t('bulk_pct'), '<input id="b_p" type="number" min="0" max="100" step="0.5" value="5">') + field(t('bulk_round'), '<select id="b_s">' + opts([[0.25, t('bulk_r25')], [0.5, t('bulk_r50')], [1, t('bulk_r1')], [0, t('bulk_r0')]], 0.25) + '</select>') +
      '</div><div id="b_pv"></div><div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('bulk_apply'), cls: 'pri', id: 'b_go', fn: apply }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
        var draw = function () {
          st.cat = $('#b_c', el).value; st.dir = $('#b_d', el).value; st.pct = Math.max(0, Math.min(100, readNum($('#b_p', el)))); st.step = +$('#b_s', el).value; st.plan = SM.bulkPlan(st.cat, st.dir, st.pct, st.step);
          var below = st.plan.filter(function (x) { return x.nw < SM.costOf(x.p); }).length;
          $('#b_pv', el).innerHTML = '<p class="msg">' + t('bulk_count', num(st.plan.length)) + (below ? ' · <b class="neg">' + t('bulk_below', num(below)) + '</b>' : '') + '</p>' +
            '<div class="tw"><table class="tbl"><thead><tr><th>' + t('product') + '</th><th class="n">' + t('plog_old') + '</th><th class="n">' + t('plog_new') + '</th></tr></thead><tbody>' + st.plan.slice(0, 6).map(function (x) { return '<tr><td>' + pname(x.p) + '</td><td class="n">' + money(x.old) + '</td><td class="n"><b>' + money(x.nw) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' + (st.plan.length > 6 ? '<p class="hint">' + t('bulk_more', num(st.plan.length - 6)) + '</p>' : '');
          $('#b_go', el).disabled = !st.plan.length || !(st.pct > 0);
        };
        el.addEventListener('input', draw); el.addEventListener('change', draw); draw();
      } });
    function apply() {
      if (!st.plan || !st.plan.length || !(st.pct > 0)) return; var n = st.plan.length;
      SM.bulkApply(st.plan, 'bulk'); closeModal(); toast(t('bulk_done', num(n)), 'ok'); rerender();
    }
  }
  function priceLogView() {
    var log = db.priceLog || [], batches = {}; log.forEach(function (r) { if (r.batch && r.via === 'bulk') batches[r.batch] = (batches[r.batch] || 0) + 1; });
    var lastB = log.filter(function (r) { return r.via === 'bulk'; })[0];
    var rows = log.slice(0, 80).map(function (r) { return '<tr><td>' + esc(SM.timeF ? SM.dateF(r.ts) + ' ' + SM.timeF(r.ts) : '') + '</td><td>' + esc(r.who) + '</td><td>' + esc(L(r.name)) + '</td><td class="n">' + money(r.old) + '</td><td class="n"><b>' + money(r.nw) + '</b></td><td>' + t('plog_via_' + r.via) + '</td></tr>'; }).join('');
    modal({ title: t('plog_btn'), wide: true, body: log.length ? '<div class="tw"><table class="tbl plog"><thead><tr><th>' + t('plog_when') + '</th><th>' + t('plog_who') + '</th><th>' + t('product') + '</th><th class="n">' + t('plog_old') + '</th><th class="n">' + t('plog_new') + '</th><th>' + t('plog_via') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<p class="hint">' + t('plog_empty') + '</p>',
      foot: (lastB ? [{ label: t('bulk_undo'), cls: 'ghost', id: 'b_undo', fn: function () { confirmBox(t('bulk_undo_confirm', num(batches[lastB.batch])), function () { var n = SM.bulkUndo(lastB.batch); toast(t('bulk_undone', num(n)), 'ok'); rerender(); }); } }] : []).concat([{ label: t('close'), cls: 'ghost', fn: closeModal }]) });
  }

  V.products = {
    render: function () {
      S.q = S.q || ''; S.cat = S.cat || ''; S.st = S.st || '';
      return head('nav_products', 'products_sub', '<button class="btn ghost" data-act="bulk">' + ic('edit') + t('bulk_btn') + '</button><button class="btn ghost" data-act="plog">' + ic('shifts') + t('plog_btn') + '</button><button class="btn ghost" data-act="exp">' + ic('download') + t('export_csv') + '</button><button class="btn pri" data-act="new">' + ic('plus') + t('add_product') + '</button>') +
        '<div class="card"><div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_products')) + '" value="' + esc(S.q) + '" autocomplete="off"></div>' +
        '<select id="fcat" aria-label="' + esc(t('category')) + '">' + catOpts(S.cat, true) + '</select><select id="fst" aria-label="' + esc(t('status')) + '">' + opts([['', t('all_status')], ['low', t('st_low')], ['out', t('st_out')], ['inactive', t('inactive')]], S.st) + '</select></div><div id="res">' + this.list() + '</div></div>';
    },
    list: function () {
      var q = S.q, rows = (q ? searchProducts(q) : db.products.slice()).filter(function (p) {
        if (S.cat && p.cat !== S.cat) return false; if (S.st === 'low') return SM.isLow(p) && SM.stockTotal(p.id) > 0; if (S.st === 'out') return p.active && SM.stockTotal(p.id) <= 0; if (S.st === 'inactive') return !p.active; return true;
      });
      var cols = [{ h: t('barcode') }, { h: t('product') }, { h: t('category') }, { h: t('price'), c: 'n' }, { h: t('cost'), c: 'n' }, { h: t('pack_price'), c: 'n' }, { h: t('loc_floor'), c: 'n' }, { h: t('loc_room'), c: 'n' }, { h: t('status') }, { h: '', c: 'act' }];
      var body =
        rows.map(function (p) {
          var r = ['<div class="bcmini">' + SM.bcSVG(p.code, 6, 'mini') + '<span class="cd">' + esc(p.code) + '</span></div>', '<b>' + pname(p) + '</b><div class="sub">' + esc(L(p.name.slice().reverse())) + ((p.pack || 1) > 1 ? ' · ' + num(p.pack) + ' ' + t('per_pack') : '') + '</div>',
            '<span class="catdot" style="background:' + SM.catColor(p.cat) + '"></span>' + esc(SM.catName(p.cat)), money(p.price), money(SM.costOf(p)), ((p.pack || 1) > 1 ? money(p.price * p.pack) : '—'), qtyS(SM.stock(p.id, 'floor')), qtyS(SM.stock(p.id, 'room')), p.active ? stockBadge(p) : badge(t('inactive'), ''),
            SM.can('canEdit') ? '<button class="btn ghost sm" data-act="edit" data-id="' + p.id + '">' + ic('edit') + t('edit') + '</button>' : ''];
          r.attr = 'data-id="' + p.id + '"'; return r;
        });
      if (!SM.can('seeCost')) { cols.splice(4, 1); body.forEach(function (r) { r.splice(4, 1); }); }
      return table(cols, body, { empty: t('no_products') });
    },
    bind: function (m) {
      var self = this, res = $('#res', m);
      var upd = function () { res.innerHTML = self.list(); };
      $('#q', m).addEventListener('input', debounce(function (e) { S.q = e.target.value; upd(); }, 120));
      $('#fcat', m).addEventListener('change', function (e) { S.cat = e.target.value; upd(); });
      $('#fst', m).addEventListener('change', function (e) { S.st = e.target.value; upd(); });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'new') productForm(null); else if (b.dataset.act === 'edit') productForm(SM.prod(b.dataset.id));
        else if (b.dataset.act === 'exp') exportProducts(); else if (b.dataset.act === 'bulk') bulkForm(); else if (b.dataset.act === 'plog') priceLogView();
      });
    }
  };
  function exportProducts() {
    if (!SM.can('seeCost')) { toast(t('no_perm_act'), 'warn'); return; }
    var rows = [['code', 'name_ar', 'name_en', 'category', 'unit', 'cost', 'price', 'taxable', 'shelf_min', 'room_min', 'floor', 'stockroom', 'active']];
    db.products.forEach(function (p) { rows.push([p.code, p.name[0], p.name[1], p.cat, p.unit, SM.costOf(p), p.price, p.tax ? 1 : 0, SM.thr(p, 'floor'), SM.thr(p, 'room'), SM.stock(p.id, 'floor'), SM.stock(p.id, 'room'), p.active ? 1 : 0]); });
    SM.download('products.csv', SM.csv(rows));
  }
  function nextCode() {
    var n = 0, c;
    do { n++; c = SM.ean13('622' + String(900000000 + db.seq.prod * 13 + n).slice(-9)); } while (SM.byCode(c));
    return c;
  }
  function supPriceBlock(p) {
    if (!p || !p.supCost) return '';
    var rows = Object.keys(p.supCost).filter(function (k) { return p.supCost[k] && p.supCost[k].c > 0; });
    if (!rows.length) return '';
    var cheap = SM.supCheapest(p);
    rows.sort(function (a, b) { return p.supCost[a].c - p.supCost[b].c; });
    return '<div class="full"><div class="sub" style="margin-top:10px">' + t('sup_prices') + '</div>' +
      '<div class="chips" style="margin-top:6px">' + rows.map(function (k) {
        return '<span class="chip' + (cheap && cheap.sup === k ? ' on' : '') + '">' + supName(k) + ' · ' + money(p.supCost[k].c) + '</span>';
      }).join('') + '</div></div>';
  }
  function productForm(p) {
    var isNew = !p; p = p || { code: '', name: ['', ''], cat: 'staples', unit: 'pc', cost: 0, price: 0, tax: false, min: db.settings.lowDefault, minF: Math.max(1, Math.round(db.settings.lowDefault / 2)), minR: db.settings.lowDefault, sup: 's1', active: true };
    var sups = db.suppliers.map(function (s) { return [s.id, L(s.name)]; });
    var body = '<div class="grid2">' +
      '<div class="full scanreg"><label class="fld"><span>' + t('barcode') + ' — ' + t('scan_register') + '</span><div class="inrow">' + ic('labels') + '<input id="f_code" class="ltr bigin" data-autofocus data-noenter value="' + esc(isNew ? '' : p.code) + '" maxlength="30" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(t('scan_here')) + '"><button type="button" class="btn ghost sm" id="f_gen">' + t('generate_own') + '</button></div><small>' + t('code_hint') + '</small></label><div class="codestat" id="codestat" role="status"></div></div>' +
      '<div class="full bcprev" id="bcprev"></div>' +
      field(t('name_ar'), '<input id="f_n0" value="' + esc(p.name[0]) + '" lang="ar" dir="rtl">') + field(t('name_en'), '<input id="f_n1" value="' + esc(p.name[1]) + '" lang="en" dir="ltr">') +
      field(t('category'), '<select id="f_cat">' + catOpts(p.cat) + '</select>') + field(t('unit'), '<select id="f_unit">' + opts([['pc', t('unit_pc')], ['kg', t('unit_kg')]], p.unit) + '</select>') +
      (SM.can('seeCost') ? field(t('cost'), '<input id="f_cost" type="number" step="0.01" min="0" value="' + p.cost + '">', '', isNew ? '' : t('avg_cost') + ': ' + money(SM.costOf(p))) : '') + field(t('price'), '<input id="f_price" type="number" step="0.01" min="0" value="' + p.price + '">') + SM.tierDefs().map(function (x) { return field(t('tier_price_f', L(x.name)), '<input id="f_tp_' + x.id + '" type="number" step="0.01" min="0" placeholder="' + SM.tierPrice({ price: p.price }, x.id) + '" value="' + ((p.tp && p.tp[x.id]) || '') + '">'); }).join('') +
      field(t('shelf_min'), '<input id="f_minF" type="number" step="1" min="0" value="' + SM.thr(p, 'floor') + '">') + field(t('room_min'), '<input id="f_minR" type="number" step="1" min="0" value="' + SM.thr(p, 'room') + '">') + field(t('supplier'), '<select id="f_sup">' + opts(sups, p.sup) + '</select>') + field(t('exp_date'), '<input id="f_exp" type="date" value="' + esc(p.exp || '') + '">', '', t('exp_date_hint')) + field(t('pack_label'), '<input id="f_pack" type="number" min="1" step="1" value="' + (p.pack || 1) + '">', '', t('pack_hint')) +
      (isNew ? field(t('open_floor'), '<input id="f_sf" type="number" step="any" min="0" value="0">') + field(t('open_room'), '<input id="f_sr" type="number" step="any" min="0" value="0">') : '') +
      '<label class="chk full"><input id="f_tax" type="checkbox"' + (p.tax ? ' checked' : '') + '> ' + t('taxable', num(db.settings.vat) + '%') + '</label>' +
      '<label class="chk full"><input id="f_act" type="checkbox"' + (p.active ? ' checked' : '') + '> ' + t('active_sell') + '</label>' + (SM.can('seeCost') ? supPriceBlock(p) : '') + '</div><div class="formerr" id="ferr" role="alert"></div>';
    modal({
      title: isNew ? t('add_product') : t('edit_product'), body: body, wide: true, foot: [
        { label: t('save'), cls: 'pri', fn: save }, { label: t('cancel'), cls: 'ghost', fn: closeModal }].concat(isNew ? [] : [{ label: t('delete'), cls: 'danger-o', fn: del }]),
      onOpen: function (el) {
        var up = function () {
          var v = $('#f_code', el).value.trim(), st = $('#codestat', el), ty = v ? SM.codeType(v) : '', dup = v && SM.byCode(v);
          $('#bcprev', el).innerHTML = v && ty !== 'bad' ? SM.bcSVG(v, 14) + '<div class="cd">' + esc(v) + '</div>' : '';
          if (!v) { st.className = 'codestat'; st.textContent = t('code_waiting'); }
          else if (dup && dup !== p) { st.className = 'codestat bad'; st.textContent = t('err_code_dup', L(dup.name)); }
          else if (ty === 'bad') { st.className = 'codestat bad'; st.textContent = /^\d+$/.test(v) ? t('err_code_check') : t('err_code_chars'); }
          else { st.className = 'codestat ok'; st.textContent = t('code_ok', ty); }
        };
        $('#f_code', el).addEventListener('input', up); up();
        $('#f_code', el).addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); up(); var v = this.value.trim(); if (v && SM.codeType(v) !== 'bad' && !(SM.byCode(v) && SM.byCode(v) !== p)) { beep(true); $('#f_n0', el).focus(); } else beep(false); } });
        $('#f_gen', el).addEventListener('click', function () { $('#f_code', el).value = nextCode(); up(); $('#f_n0', el).focus(); });
      }
    });
    function err(msg, id) { $('#ferr').textContent = msg; var x = $(id); if (x) x.focus(); }
    function save() {
      if (!SM.can('canEdit')) { closeModal(); toast(t('no_perm_act'), 'warn'); return; }
      var code = $('#f_code').value.trim(), n0 = $('#f_n0').value.trim(), n1 = $('#f_n1').value.trim();
      if (!code) return err(t('err_code'), '#f_code'); if (SM.codeType(code) === 'bad') return err(/^\d+$/.test(code) ? t('err_code_check') : t('err_code_chars'), '#f_code');
      var dup = SM.byCode(code); if (dup && dup !== p) return err(t('err_code_dup', L(dup.name)), '#f_code');
      if (!n0 && !n1) return err(t('err_name'), '#f_n0'); if (!n0) n0 = n1; if (!n1) n1 = n0;
      var price = readNum($('#f_price')), cost = $('#f_cost') ? readNum($('#f_cost')) : (p.cost || 0); if (price <= 0) return err(t('err_price'), '#f_price');
      var o = { code: code, name: [n0, n1], cat: $('#f_cat').value, unit: $('#f_unit').value, cost: cost, price: price, tax: $('#f_tax').checked, minF: readNum($('#f_minF')), minR: readNum($('#f_minR')), sup: $('#f_sup').value, exp: ($('#f_exp') ? $('#f_exp').value : ''), pack: Math.max(1, Math.round(readNum($('#f_pack')) || 1)), active: $('#f_act').checked };
      o.tp = {}; SM.tierDefs().forEach(function (x) { var v = readNum($('#f_tp_' + x.id)); if (v > 0) o.tp[x.id] = v; });
      o.min = Math.max(o.minF, o.minR);
      function commit() {
        if (isNew) {
          o.id = SM.id('p', 'prod'); db.products.push(o); db.stock[o.id] = { floor: 0, room: 0 };
          var sf = readNum($('#f_sf')), sr = readNum($('#f_sr')); if (sf > 0) SM.move(o.id, 'floor', sf, 'opening', '', ''); if (sr > 0) SM.move(o.id, 'room', sr, 'opening', '', '');
        } else { if (Math.abs((p.price || 0) - o.price) > 0.0049) SM.logPrice(p, p.price, o.price, 'edit'); Object.keys(o).forEach(function (k) { p[k] = o[k]; }); }
        SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender();
      }
      if (o.price < o.cost && o.cost > 0) { closeModal(); confirmBox(t('warn_below_cost'), function () { commit(); }); return; }
      commit();
    }
    function del() {
      if (!SM.can('canEdit')) { closeModal(); toast(t('no_perm_act'), 'warn'); return; }
      var used = db.sales.some(function (s) { return s.lines.some(function (l) { return l.pid === p.id; }); }) || SM.stockTotal(p.id) !== 0;
      if (used) { closeModal(); confirmBox(t('delete_used'), function () { p.active = false; SM.save(); toast(t('saved'), 'ok'); rerender(); }, { yes: t('deactivate') }); return; }
      closeModal(); confirmBox(t('delete_confirm'), function () { db.products = db.products.filter(function (x) { return x !== p; }); delete db.stock[p.id]; SM.save(); toast(t('deleted'), 'ok'); rerender(); }, { danger: true, yes: t('delete') });
    }
  }

  /* ================= LABELS ================= */
  var LSIZES = { '50x30': [50, 30], '40x25': [40, 25], '38x25': [38, 25], '60x40': [60, 40], '100x50': [100, 50] };
  function labelHTML(p, w, h) {
    var small = w <= 40, bh = Math.max(6, Math.round(h * (small ? 0.36 : 0.4)));
    return '<div class="lbl' + (small ? ' sm' : '') + (w >= 100 ? ' xl' : '') + '" style="width:' + w + 'mm;height:' + h + 'mm"><div class="ln">' + esc(L(p.name)) + '</div>' + SM.bcSVG(p.code, bh) + '<div class="lc cd">' + esc(p.code) + '</div><div class="lp">' + money(p.price) + (p.unit === 'kg' ? '<small>/' + unitName('kg') + '</small>' : '') + '</div></div>';
  }
  function labelsDoc(items, size) {
    var w = size[0], h = size[1];
    return function (f) {
      var all = []; items.forEach(function (it) { for (var i = 0; i < it.copies; i++) all.push(it.p); });
      if (f.k === 'roll') return all.map(function (p) { return '<div class="rollpage" style="width:' + w + 'mm;height:' + h + 'mm">' + labelHTML(p, w, h) + '</div>'; }).join('');
      var cols = Math.max(1, Math.floor((210 - 16) / w));
      return '<div class="lsheet" style="grid-template-columns:repeat(' + cols + ',' + w + 'mm)">' + all.map(function (p) { return labelHTML(p, w, h); }).join('') + '</div>';
    };
  }
  function wLabelHTML(p, grams, w, h) {
    var small = w <= 40, bh = Math.max(6, Math.round(h * (small ? 0.36 : 0.4)));
    var kg = SM.r3(grams / 1000), code = SM.wCode(p, grams);
    return '<div class="lbl' + (small ? ' sm' : '') + (w >= 100 ? ' xl' : '') + '" style="width:' + w + 'mm;height:' + h + 'mm">' +
      '<div class="ln">' + esc(L(p.name)) + '</div>' + SM.bcSVG(code, bh) + '<div class="lc cd">' + esc(code) + '</div>' +
      '<div class="lc wlw"><b>' + qtyF(kg, 'kg') + ' ' + t('unit_kg') + '</b><span>' + money(SM.r2(kg * p.price)) + '</span></div></div>';
  }
  function weightLabelForm() {
    var kgs = db.products.filter(function (p) { return p.active && p.unit === 'kg'; });
    if (!kgs.length) { toast(t('wl_none'), 'warn'); return; }
    modal({ title: t('wl_title'), body: '<p class="hint">' + t('wl_hint') + '</p>' +
      field(t('product'), '<select id="wl_p">' + opts(kgs.map(function (p) { return [p.id, L(p.name)]; }), kgs[0].id) + '</select>') +
      field(t('wl_weight'), '<input id="wl_w" type="number" min="0.001" step="0.001" value="1" data-autofocus>') +
      field(t('copies'), '<input id="wl_c" type="number" min="1" max="200" step="1" value="1">'),
      foot: [{ label: t('print_labels'), cls: 'pri', fn: go }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    function go() {
      var p = SM.prod($('#wl_p').value), g = Math.round(readNum($('#wl_w')) * 1000), n = Math.max(1, Math.min(200, Math.floor(readNum($('#wl_c')))));
      if (!p || g <= 0) { toast(t('wl_bad'), 'warn'); return; }
      closeModal();
      var size = LSIZES[db.settings.lblSize || '50x30'];
      pfOpen(t('wl_title'), function (f) {
        var one = wLabelHTML(p, g, size[0], size[1]), all = [], i;
        for (i = 0; i < n; i++) all.push(one);
        if (f.k === 'roll') return all.map(function (x) { return '<div class="rollpage" style="width:' + size[0] + 'mm;height:' + size[1] + 'mm">' + x + '</div>'; }).join('');
        var cols = Math.max(1, Math.floor((210 - 16) / size[0]));
        return '<div class="lsheet" style="grid-template-columns:repeat(' + cols + ',' + size[0] + 'mm)">' + all.join('') + '</div>';
      }, { noLang: true, kind: 'labels', start: 'sheet', formats: [
        { k: 'sheet', label: t('lbl_sheet'), w: 210, h: 297, m: 8, t: 'lbl-sheet' }, { k: 'roll', label: t('lbl_roll'), w: size[0], h: size[1], m: 0, t: 'lbl-roll' }] });
    }
  }
  V.labels = {
    render: function () {
      S.sel = S.sel || {}; S.q = S.q || ''; var size = db.settings.lblSize || '50x30';
      return head('nav_labels', 'labels_sub', '<button class="btn ghost" data-act="wlabel">' + ic('labels') + t('wl_btn') + '</button><button class="btn pri" data-act="print" id="lblPrint">' + ic('print') + t('print_labels') + '</button>') +
        '<div class="two"><div class="card"><div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_products')) + '" value="' + esc(S.q) + '" autocomplete="off"></div>' +
        '<button class="btn ghost sm" data-act="selall">' + t('select_all') + '</button><button class="btn ghost sm" data-act="sellow">' + t('select_low') + '</button><button class="btn ghost sm" data-act="selnone">' + t('clear') + '</button></div><div id="res">' + this.list() + '</div></div>' +
        '<div class="card sticky"><h3>' + t('label_setup') + '</h3>' + field(t('label_size'), '<select id="lsize">' + opts(Object.keys(LSIZES).map(function (k) { return [k, k.replace('x', ' × ') + ' mm']; }), size) + '</select>') +
        '<div class="lblsum" id="lblsum"></div><div class="lblprev" id="lblprev"></div><p class="hint">' + t('label_hint') + '</p></div></div>';
    },
    list: function () {
      var rows = (S.q ? searchProducts(S.q) : db.products.slice()).filter(function (p) { return p.active; });
      return table([{ h: '' }, { h: t('product') }, { h: t('barcode') }, { h: t('price'), c: 'n' }, { h: t('copies'), c: 'n' }], rows.map(function (p) {
        var c = S.sel[p.id] || 0; var r = ['<input type="checkbox" data-pick="' + p.id + '"' + (c ? ' checked' : '') + ' aria-label="' + esc(L(p.name)) + '">', '<b>' + pname(p) + '</b>', '<span class="cd">' + esc(p.code) + '</span>', money(p.price), '<input class="copies" type="number" min="0" max="500" step="1" value="' + c + '" data-copies="' + p.id + '" aria-label="' + esc(t('copies')) + '">'];
        r.attr = 'data-id="' + p.id + '"'; return r;
      }));
    },
    bind: function (m) {
      var self = this, res = $('#res', m);
      var sum = function () {
        var n = 0, k = 0; Object.keys(S.sel).forEach(function (id) { if (S.sel[id] > 0) { n += S.sel[id]; k++; } });
        $('#lblsum', m).innerHTML = t('label_sum', num(k), num(n)); var size = LSIZES[$('#lsize', m).value], first = null;
        for (var id in S.sel) if (S.sel[id] > 0) { first = SM.prod(id); break; }
        first = first || db.products[0]; $('#lblprev', m).innerHTML = '<div class="lblframe">' + labelHTML(first, size[0], size[1]) + '</div>';
      };
      sum();
      $('#q', m).addEventListener('input', debounce(function (e) { S.q = e.target.value; res.innerHTML = self.list(); }, 120));
      $('#lsize', m).addEventListener('change', function (e) { db.settings.lblSize = e.target.value; SM.save(); sum(); });
      res.addEventListener('change', function (e) {
        var pk = e.target.dataset.pick, cp = e.target.dataset.copies;
        if (pk) { S.sel[pk] = e.target.checked ? Math.max(1, S.sel[pk] || 1) : 0; var ci = $('[data-copies="' + pk + '"]', res); ci.value = S.sel[pk]; }
        if (cp) { var v = Math.max(0, Math.min(500, Math.floor(readNum(e.target)))); S.sel[cp] = v; e.target.value = v; $('[data-pick="' + cp + '"]', res).checked = v > 0; }
        sum();
      });
      res.addEventListener('input', function (e) { var cp = e.target.dataset.copies; if (cp) { var v = Math.max(0, Math.min(500, Math.floor(readNum(e.target)))); S.sel[cp] = v; $('[data-pick="' + cp + '"]', res).checked = v > 0; sum(); } });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act;
        if (a === 'selall') { db.products.forEach(function (p) { if (p.active) S.sel[p.id] = 1; }); res.innerHTML = self.list(); sum(); }
        else if (a === 'sellow') { S.sel = {}; db.products.forEach(function (p) { if (p.active && SM.isLow(p)) S.sel[p.id] = 1; }); res.innerHTML = self.list(); sum(); }
        else if (a === 'selnone') { S.sel = {}; res.innerHTML = self.list(); sum(); }
        else if (a === 'wlabel') { weightLabelForm(); }
        else if (a === 'print') {
          var items = []; Object.keys(S.sel).forEach(function (id) { if (S.sel[id] > 0) items.push({ p: SM.prod(id), copies: S.sel[id] }); });
          if (!items.length) { toast(t('pick_labels'), 'warn'); return; }
          var size = LSIZES[$('#lsize', m).value];
          pfOpen(t('nav_labels'), labelsDoc(items, size), { noLang: true, kind: 'labels', start: 'sheet', formats: [
            { k: 'sheet', label: t('lbl_sheet'), w: 210, h: 297, m: 8, t: 'lbl-sheet' }, { k: 'roll', label: t('lbl_roll'), w: size[0], h: size[1], m: 0, t: 'lbl-roll' }] });
        }
      });
    }
  };

  /* ================= product picker (shared: scan/search to add a line) ================= */
  /* returns html for a scan/search input + dropdown; wire with wirePicker(root, onPick, {filter}) */
  function pickerHTML(id, ph) { return '<div class="picker"><div class="searchbox">' + ic('search') + '<input id="' + id + '" type="search" data-noenter placeholder="' + esc(ph || t('scan_or_search')) + '" autocomplete="off"></div><div class="pickres" id="' + id + '_r" hidden></div></div>'; }
  function wirePicker(root, id, onPick, o) {
    o = o || {}; var inp = $('#' + id, root), box = $('#' + id + '_r', root), hits = [], cur = 0;
    function draw() {
      if (!hits.length) { box.hidden = true; return; }
      box.hidden = false; box.innerHTML = hits.slice(0, 8).map(function (p, i) { return '<button type="button" class="pickrow' + (i === cur ? ' on' : '') + '" data-i="' + i + '"><b>' + pname(p) + '</b><span class="cd">' + esc(p.code) + '</span></button>'; }).join('');
    }
    inp.addEventListener('input', function () { var q = inp.value; hits = q.trim() ? searchProducts(q, o.filter) : []; cur = 0; draw(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); cur = Math.min(cur + 1, Math.min(hits.length, 8) - 1); draw(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(cur - 1, 0); draw(); }
      else if (e.key === 'Enter') {
        e.preventDefault(); e.stopPropagation(); var q = inp.value.trim(); if (!q) return;
        var ex = SM.byCode(digitsToLatin(q)); var pick = ex || hits[cur];
        if (!pick) { beep(false); toast(t('not_found_short', q), 'bad'); inp.select(); return; }
        if (o.filter && !o.filter(pick)) { beep(false); toast(t('not_found_short', q), 'bad'); return; }
        inp.value = ''; hits = []; draw(); beep(true); onPick(pick);
      } else if (e.key === 'Escape' && hits.length) { e.stopPropagation(); hits = []; draw(); }
    });
    box.addEventListener('mousedown', function (e) { e.preventDefault(); });
    box.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b) return; var p = hits[+b.dataset.i]; inp.value = ''; hits = []; draw(); onPick(p); inp.focus(); });
  }

  /* ================= INVENTORY ================= */
  V.inventory = {
    render: function () {
      S.tab = S.tab || 'levels'; S.q = S.q || ''; S.cat = S.cat || ''; S.st = S.st || ''; S.mt = S.mt || '';
      var lowF = db.products.filter(function (p) { return SM.isLowAt(p, 'floor'); }).length;
      var lowR = db.products.filter(function (p) { return SM.isLowAt(p, 'room'); }).length;
      var low = lowF + lowR;
      var tabs = '<div class="tabs" role="tablist">' + ['levels', 'moves', 'low', 'report', 'shortdays'].map(function (k) { return '<button role="tab" class="tab' + (S.tab === k ? ' on' : '') + '" data-tab="' + k + '" aria-selected="' + (S.tab === k) + '">' + t('inv_' + k) + '</button>'; }).join('') + '</div>';
      return head('nav_inventory', 'inventory_sub', '<button class="btn ghost" data-act="adjust">' + ic('edit') + t('adjust_stock') + '</button><button class="btn pri" data-act="transfer">' + ic('swap') + t('transfer_stock') + '</button>') +
        (low ? '<div class="alertbar">' + ic('alert') + '<span>' + t('low_alert2', num(lowF), num(lowR)) + '</span><button class="btn sm ghost" data-act="showlow">' + t('show') + '</button><button class="btn sm ghost" data-act="po">' + t('create_po') + '</button></div>' : '') +
        tabs + ((S.tab === 'levels' || S.tab === 'moves') ? '<div class="card">' + this[S.tab]() + '</div>' : this[S.tab]());
    },
    levels: function () {
      return '<div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_products')) + '" value="' + esc(S.q) + '" autocomplete="off"></div><select id="fcat" aria-label="' + esc(t('category')) + '">' + catOpts(S.cat, true) + '</select><select id="fst" aria-label="' + esc(t('status')) + '">' + opts([['', t('all_status')], ['low', t('st_low')], ['out', t('st_out')], ['neg', t('st_neg')]], S.st) + '</select><button class="btn ghost sm" data-act="exp">' + ic('download') + t('export_csv') + '</button></div><div id="res">' + this.levelList() + '</div>';
    },
    levelList: function () {
      var rows = (S.q ? searchProducts(S.q) : db.products.slice()).filter(function (p) {
        if (!p.active) return false; if (S.cat && p.cat !== S.cat) return false; var tot = SM.stockTotal(p.id);
        if (S.st === 'low') return SM.isLow(p) && tot > 0; if (S.st === 'out') return tot <= 0; if (S.st === 'neg') return tot < 0 || SM.stock(p.id, 'floor') < 0 || SM.stock(p.id, 'room') < 0; return true;
      });
      var val = 0; rows.forEach(function (p) { val += Math.max(0, SM.stockTotal(p.id)) * SM.costOf(p); });
      return table([{ h: t('product') }, { h: t('loc_floor'), c: 'n' }, { h: t('loc_room'), c: 'n' }, { h: t('total'), c: 'n' }, { h: t('value_cost'), c: 'n' }, { h: t('status') }, { h: '', c: 'act' }],
        rows.map(function (p) {
          var f = SM.stock(p.id, 'floor'), rm = SM.stock(p.id, 'room'), tot = SM.stockTotal(p.id);
          var fLow = f <= SM.thr(p, 'floor'), rLow = rm <= SM.thr(p, 'room');
          var r = ['<b>' + pname(p) + '</b><div class="sub cd">' + esc(p.code) + '</div>',
            '<b class="' + (f < 0 || fLow ? 'neg' : '') + '">' + qtyS(f) + '</b><div class="sub">' + t('shelf_min') + ' ' + qtyS(SM.thr(p, 'floor')) + '</div>',
            '<b class="' + (rm < 0 || rLow ? 'neg' : '') + '">' + qtyS(rm) + '</b><div class="sub">' + t('room_min') + ' ' + qtyS(SM.thr(p, 'room')) + '</div>',
            '<b>' + qtyS(tot) + '</b> ' + unitName(p.unit), money(Math.max(0, tot) * SM.costOf(p)), stockBadge(p),
            '<button class="btn ghost sm" data-act="tr1" data-id="' + p.id + '">' + ic('swap') + t('transfer') + '</button> <button class="btn ghost sm" data-act="adj1" data-id="' + p.id + '">' + ic('edit') + t('adjust') + '</button> <button class="btn ghost sm" data-act="hist" data-id="' + p.id + '">' + ic('clock') + t('move_log') + '</button>'];
          return r;
        }), { empty: t('no_products') }) + '<div class="tfoot">' + t('stock_value_cost') + ': ' + money(val) + '</div>';
    },
    moves: function () {
      var types = ['', 'sale', 'return', 'receive', 'transfer', 'adjust', 'stocktake', 'opening'];
      return '<div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_products')) + '" value="' + esc(S.q) + '" autocomplete="off"></div><select id="fmt" aria-label="' + esc(t('type')) + '">' + opts(types.map(function (x) { return [x, x ? t('mv_' + x) : t('all_types')]; }), S.mt) + '</select></div><div id="res">' + this.moveList() + '</div>';
    },
    moveList: function () {
      var ids = S.q ? searchProducts(S.q).map(function (p) { return p.id; }) : null;
      var lim = S.mlim || 200, all = db.moves.slice().reverse().filter(function (m) { return (!S.mt || m.type === S.mt) && (!ids || ids.indexOf(m.pid) >= 0); }), rows = all.slice(0, lim);
      return table([{ h: t('date') }, { h: t('product') }, { h: t('location') }, { h: t('type') }, { h: t('qty_change'), c: 'n' }, { h: t('balance'), c: 'n' }, { h: t('reference') }], rows.map(function (m) {
        var p = SM.prod(m.pid); return [esc(SM.dtF(m.ts)), p ? pname(p) : '-', esc(SM.locName(m.loc)), badge(t('mv_' + m.type), m.qty < 0 ? 'warn' : 'ok'), '<b class="' + (m.qty < 0 ? 'neg' : 'pos') + ' ltr">' + (m.qty > 0 ? '+' : '') + qtyS(m.qty) + '</b>', m.bal == null ? '-' : qtyS(m.bal), '<span class="ltr">' + esc(m.ref || '') + '</span>' + (m.note ? '<div class="sub">' + esc(m.note) + '</div>' : '')];
      }), { empty: t('no_data') }) + (all.length > lim ? '<div class="tfoot">' + t('showing_n', num(lim), num(all.length)) + ' <button class="btn ghost sm" data-act="moreMoves">' + t('show_more') + '</button></div>' : '');
    },

    low: function () {
      return '<div class="hintbar">' + ic('alert') + '<span>' + esc(t('low_sub')) + '</span></div>' +
        '<div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_products')) + '" value="' + esc(S.q) + '" autocomplete="off"></div>' +
        '<button class="btn ghost sm" data-act="expLow">' + ic('download') + t('export_csv') + '</button>' +
        '<button class="btn pri sm" data-act="poSel">' + ic('box') + t('make_po_sel') + '</button>' +
        '<button class="btn ghost sm" data-act="shopList">' + ic('doc') + t('shop_list') + '</button>' +
        '<a class="btn ghost sm" id="shopWa" target="_blank" rel="noopener">' + ic('daily') + t('shop_wa') + '</a></div><div id="res">' + this.lowList() + '</div>';
    },
    lowList: function () {
      var vel = invVel(30), sel = S.sel || {}, q = S.q ? searchProducts(S.q).map(function (p) { return p.id; }) : null;
      var inc = onOrder(), shelf = [], room = [];
      db.products.forEach(function (p) {
        if (!p.active) return; if (q && q.indexOf(p.id) < 0) return;
        var f = SM.stock(p.id, 'floor'), rm = SM.stock(p.id, 'room'), tot = SM.stockTotal(p.id), daily = (vel[p.id] || 0) / 30;
        if (SM.isLowAt(p, 'floor')) shelf.push({ p: p, f: f, rm: rm, refill: shelfRefill(p) });
        if (SM.isLowAt(p, 'room')) room.push({ p: p, rm: rm, tot: tot, daily: daily, days: daily > 0 ? tot / daily : null, onOrder: inc[p.id] || 0, sug: lowSuggest(p, tot, daily, inc[p.id] || 0) });
      });
      shelf.sort(function (a, b) { return a.f - b.f; });
      room.sort(function (a, b) { return (a.days === null ? 1e9 : a.days) - (b.days === null ? 1e9 : b.days); });
      var shelfCard = '<div class="card"><div class="cardhead"><h3>' + t('shelf_short') + ' <span class="sub">(' + num(shelf.length) + ')</span></h3><span class="sub">' + esc(t('shelf_short_hint')) + '</span></div>' +
        table([{ h: t('product') }, { h: t('loc_floor'), c: 'n' }, { h: t('shelf_min'), c: 'n' }, { h: t('from_room'), c: 'n' }, { h: t('refill_qty'), c: 'n' }, { h: '', c: 'act' }],
          shelf.map(function (x) {
            return ['<b>' + pname(x.p) + '</b><div class="sub cd">' + esc(x.p.code) + '</div>',
              '<b class="' + (x.f <= 0 ? 'neg' : '') + '">' + qtyS(x.f) + '</b>', qtyS(SM.thr(x.p, 'floor')), qtyS(x.rm), '<b>' + qtyS(x.refill) + '</b>',
              x.refill > 0 ? '<button class="btn ghost sm" data-act="tofloor" data-id="' + x.p.id + '">' + ic('swap') + t('move_to_shelf') + '</button>' : '<span class="sub">' + t('nothing_in_room') + '</span>'];
          }), { empty: t('no_shelf_short') }) + '</div>';
      var roomCard = '<div class="card"><div class="cardhead"><h3>' + t('room_short') + ' <span class="sub">(' + num(room.length) + ')</span></h3><span class="sub">' + esc(t('room_short_hint')) + '</span></div>' +
        table([{ h: '' }, { h: t('product') }, { h: t('loc_room'), c: 'n' }, { h: t('room_min'), c: 'n' }, { h: t('avg_daily'), c: 'n' }, { h: t('days_left'), c: 'n' }, { h: t('on_order'), c: 'n' }, { h: t('suggest_qty'), c: 'n' }],
          room.map(function (x) {
            return ['<input type="checkbox" class="chk" data-sel="' + x.p.id + '"' + (sel[x.p.id] ? ' checked' : '') + ' aria-label="' + esc(t('select')) + '">',
              '<b>' + pname(x.p) + '</b><div class="sub cd">' + esc(x.p.code) + '</div>',
              '<b class="' + (x.rm <= 0 ? 'neg' : '') + '">' + qtyS(x.rm) + '</b>', qtyS(SM.thr(x.p, 'room')),
              x.daily ? num(x.daily, 2) : '—',
              x.days === null ? '<span class="sub">' + t('no_sales_30') + '</span>' : '<b class="' + (x.days < 7 ? 'neg' : '') + '">' + num(Math.floor(x.days)) + '</b>',
              x.onOrder ? '<b class="pos">' + qtyS(x.onOrder) + '</b>' : '<span class="sub">—</span>',
              x.sug ? '<b>' + qtyS(x.sug) + '</b>' : badge(t('covered_by_order'), 'ok')];
          }), { empty: t('no_room_short') }) + '</div>';
      return '<div class="two">' + shelfCard + roomCard + '</div>' +
        '<div class="tfoot">' + t('low_total') + ': ' + t('shelf_short') + ' <b>' + num(shelf.length) + '</b> · ' + t('room_short') + ' <b>' + num(room.length) + '</b></div>';
    },
    repData: function () {
      var vel = invVel(30), dvel = invVel(S.deadDays || 30);
      var o = { cost: 0, retail: 0, units: 0, items: 0, low: 0, lowF: 0, lowR: 0, zero: 0, deadVal: 0, cats: {}, top: [], dead: [], mv: {} };
      db.products.forEach(function (p) {
        if (!p.active) return;
        var q = Math.max(0, SM.stockTotal(p.id)); o.items++;
        o.units += q; o.cost += q * SM.costOf(p); o.retail += q * p.price;
        var c = o.cats[p.cat] || (o.cats[p.cat] = { n: 0, qty: 0, cost: 0, retail: 0 });
        c.n++; c.qty += q; c.cost += q * SM.costOf(p); c.retail += q * p.price;
        if (SM.isLowAt(p, 'floor')) o.lowF++;
        if (SM.isLowAt(p, 'room')) o.lowR++;
        if (SM.isLow(p)) o.low++;
        if (SM.stockTotal(p.id) <= 0) o.zero++;
        if (q > 0) {
          o.top.push({ p: p, q: q, val: q * SM.costOf(p) });
          if (!(dvel[p.id] > 0)) { o.dead.push({ p: p, q: q, val: q * SM.costOf(p) }); o.deadVal += q * SM.costOf(p); }
        }
      });
      o.top.sort(function (a, b) { return b.val - a.val; });
      o.dead.sort(function (a, b) { return b.val - a.val; });
      var from = Date.now() - 30 * 86400e3;
      db.moves.forEach(function (m) {
        if (m.ts < from) return;
        var t2 = o.mv[m.type] || (o.mv[m.type] = { inq: 0, outq: 0, n: 0 });
        t2.n++; if (m.qty >= 0) t2.inq += m.qty; else t2.outq -= m.qty;
      });
      return o;
    },
    shortdays: function () {
      var log = db.shortLog || {}, keys = Object.keys(log).sort().reverse();
      function rec(k) { var r = log[k] || {}; if (Array.isArray(r)) r = { f: r, r: [] }; return { f: r.f || [], r: r.r || [] }; }
      S.day = S.day && log[S.day] ? S.day : (keys[0] || SM.dayKey(Date.now()));
      var strip = keys.length ? '<div class="daystrip">' + keys.slice(0, 14).map(function (k) {
        var r = rec(k);
        return '<button class="chip' + (k === S.day ? ' on' : '') + '" data-day="' + k + '">' + esc(SM.dayLabel(k)) + ' <b>' + num(r.f.length + r.r.length) + '</b></button>';
      }).join('') + '</div>' : '';
      var day = rec(S.day), tf = 0, tr = 0;
      keys.forEach(function (k) { var r = rec(k); tf += r.f.length; tr += r.r.length; });
      function card(list, loc, emptyKey) {
        var rows = list.map(function (e) {
          var p = SM.prod(e.pid); if (!p) return null;
          return ['<b>' + pname(p) + '</b><div class="sub cd">' + esc(p.code) + '</div>', '<b class="' + (e.stock <= 0 ? 'neg' : '') + '">' + qtyS(e.stock) + '</b>', qtyS(e.min), e.stock <= 0 ? badge(t('st_out'), 'bad') : badge(t('st_low'), 'warn')];
        }).filter(function (x) { return !!x; });
        return '<div class="card"><div class="cardhead"><h3>' + t(loc === 'floor' ? 'shelf_short' : 'room_short') + ' — ' + esc(SM.dayLabel(S.day)) + ' <span class="sub">(' + num(list.length) + ')</span></h3></div>' +
          table([{ h: t('product') }, { h: t('stock_that_day'), c: 'n' }, { h: t(loc === 'floor' ? 'shelf_min' : 'room_min'), c: 'n' }, { h: t('status') }], rows, { empty: t(emptyKey) }) + '</div>';
      }
      return '<div class="hintbar">' + ic('alert') + '<span>' + esc(t('short_log_note')) + '</span></div>' +
        '<div class="filters">' + strip + '</div>' +
        '<div class="kpis">' + kpi(t('days_logged'), num(keys.length)) + kpi(t('short_shelf_day'), num(day.f.length)) + kpi(t('short_room_day'), num(day.r.length)) + kpi(t('short_avg'), t('shelf_short') + ' ' + num(keys.length ? SM.r2(tf / keys.length) : 0) + ' · ' + t('room_short') + ' ' + num(keys.length ? SM.r2(tr / keys.length) : 0)) + '</div>' +
        '<div class="two">' + card(day.f, 'floor', 'no_short_shelf_day') + card(day.r, 'room', 'no_short_room_day') + '</div>';
    },
    report: function () {
      var d = this.repData(), cats = Object.keys(d.cats).sort(function (a, b) { return d.cats[b].cost - d.cats[a].cost; });
      var mvKeys = ['receive', 'sale', 'return', 'transfer', 'adjust', 'stocktake', 'opening'].filter(function (k) { return d.mv[k]; });
      return '<div class="filters"><button class="btn ghost sm" data-act="expRep">' + ic('download') + t('export_csv') + '</button><button class="btn ghost sm" data-act="printRep">' + ic('print') + t('print') + '</button></div>' +
        '<div class="kpis">' +
        kpi(t('value_cost'), money(d.cost), t('stock_units') + ': ' + qtyS(SM.r3(d.units))) +
        kpi(t('value_retail'), money(d.retail), t('potential_profit') + ': ' + money(d.retail - d.cost), 'ok') +
        kpi(t('dead_stock_val'), money(d.deadVal), num(d.dead.length) + ' ' + t('items_word'), d.deadVal ? 'warn' : '') +
        kpi(t('low_stock_items'), num(d.low), t('shelf_short') + ': ' + num(d.lowF) + ' · ' + t('room_short') + ': ' + num(d.lowR), d.low ? 'warn' : '') + '</div>' +
        '<div class="two">' +
        '<div class="card"><div class="cardhead"><h3>' + t('by_cat_stock') + '</h3></div>' +
        table([{ h: t('category') }, { h: t('products'), c: 'n' }, { h: t('units'), c: 'n' }, { h: t('value_cost'), c: 'n' }, { h: t('share'), c: 'n' }],
          cats.map(function (k) { var c = d.cats[k]; return [esc(SM.catName(k)), num(c.n), qtyS(SM.r3(c.qty)), money(c.cost), SM.pct(d.cost ? c.cost / d.cost * 100 : 0)]; }), { empty: t('no_data') }) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('movement_30') + '</h3></div>' +
        table([{ h: t('type') }, { h: t('mv_in'), c: 'n' }, { h: t('mv_out'), c: 'n' }],
          mvKeys.map(function (k) { var m = d.mv[k]; return [badge(t('mv_' + k), k === 'sale' ? 'warn' : 'ok'), qtyS(SM.r3(m.inq)), qtyS(SM.r3(m.outq))]; }), { empty: t('no_data') }) + '</div></div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('top_value') + '</h3></div>' +
        table([{ h: t('product') }, { h: t('total'), c: 'n' }, { h: t('value_cost'), c: 'n' }],
          d.top.slice(0, 10).map(function (x) { return [pname(x.p), qtyS(x.q), money(x.val)]; }), { empty: t('no_data') }) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('dead_stock') + '</h3><span class="sub">' + esc(t('dead_stock_hint_n', num(S.deadDays || 30))) + '</span><span class="deadpick">' + [30, 60, 90].map(function (d) {
          return '<button class="chip' + ((S.deadDays || 30) === d ? ' on' : '') + '" data-dead="' + d + '">' + num(d) + ' ' + t('days_word') + '</button>';
        }).join('') + '</span></div>' +
        table([{ h: t('product') }, { h: t('total'), c: 'n' }, { h: t('value_cost'), c: 'n' }],
          d.dead.slice(0, 10).map(function (x) { return [pname(x.p), qtyS(x.q), money(x.val)]; }), { empty: t('all_good') }) + '</div>';
    },
    bind: function (m) {
      var self = this;
      m.addEventListener('click', function (e) {
        var tb = e.target.closest('[data-tab]'); if (tb) { S.tab = tb.dataset.tab; S.q = ''; rerender(); return; }
        var dc = e.target.closest('[data-day]'); if (dc) { S.day = dc.dataset.day; rerender(); return; }
        var dd = e.target.closest('[data-dead]'); if (dd) { S.deadDays = +dd.dataset.dead; rerender(); return; }
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act;
        if (a === 'moreMoves') { S.mlim = (S.mlim || 200) + 200; $('#res', m).innerHTML = self.moveList(); return; }
        if (a === 'transfer') transferForm(); else if (a === 'adjust') adjustForm(); else if (a === 'tr1') transferForm(b.dataset.id); else if (a === 'adj1') adjustForm(b.dataset.id)
        else if (a === 'hist') histModal(b.dataset.id);
        else if (a === 'poSel') poFromLow();
        else if (a === 'shopList') shopList();
        else if (a === 'tofloor') toShelf(b.dataset.id);
        else if (a === 'expLow') expLow();
        else if (a === 'expRep') expRep();
        else if (a === 'printRep') printRep();
        else if (a === 'expDays') expDays();
        else if (a === 'showlow') { S.tab = 'levels'; S.st = 'low'; rerender(); } else if (a === 'po') { go('purchases'); setTimeout(function () { poForm(null, true); }, 50); }
        else if (a === 'exp') {       var rows = [['code', 'name', 'floor', 'shelf_min', 'stockroom', 'room_min', 'total', 'cost_value']]; db.products.forEach(function (p) { rows.push([p.code, L(p.name), SM.stock(p.id, 'floor'), SM.thr(p, 'floor'), SM.stock(p.id, 'room'), SM.thr(p, 'room'), SM.stockTotal(p.id), SM.r2(Math.max(0, SM.stockTotal(p.id)) * p.cost)]); }); SM.download('stock.csv', SM.csv(rows)); }
      });
      var res = $('#res', m), q = $('#q', m); if (!q) return;
      q.addEventListener('input', debounce(function (e) { S.q = e.target.value; res.innerHTML = S.tab === 'levels' ? self.levelList() : self.moveList(); }, 120));
      var fc = $('#fcat', m); if (fc) fc.addEventListener('change', function (e) { S.cat = e.target.value; res.innerHTML = self.levelList(); });
      var fs = $('#fst', m); if (fs) fs.addEventListener('change', function (e) { S.st = e.target.value; res.innerHTML = self.levelList(); });
      var ft = $('#fmt', m); if (ft) ft.addEventListener('change', function (e) { S.mt = e.target.value; res.innerHTML = self.moveList(); });
      var sw = $('#shopWa', m); if (sw) sw.setAttribute('href', waHref(shopListText()));
      m.addEventListener('change', function (e) {
        var c = e.target.closest('[data-sel]'); if (!c) return;
        S.sel = S.sel || {}; if (c.checked) S.sel[c.dataset.sel] = 1; else delete S.sel[c.dataset.sel];
      });
    }
  };

  /* ---------- inventory: velocity, shortages, history ---------- */
  function invVel(days) {
    var to = Date.now(), from = to - (days || 30) * 86400e3, a = SM.agg(from, to), v = {};
    Object.keys(a.byProd).forEach(function (k) { v[k] = a.byProd[k].qty; });
    return v;
  }
  function onOrder() {
    var m = {};
    (db.pos || []).forEach(function (po) {
      if (po.status === 'received' || po.status === 'cancelled') return;
      (po.lines || []).forEach(function (l) { m[l.pid] = (m[l.pid] || 0) + (+l.qty || 0); });
    });
    return m;
  }
  function lowSuggest(p, tot, daily, incoming) {
    var need = Math.max(SM.thr(p, 'room') * 2 - tot, daily * 14 - tot, 1);
    return Math.max(0, Math.ceil(need - (+incoming || 0)));
  }
  function shelfRefill(p) {
    var f = SM.stock(p.id, 'floor'), rm = SM.stock(p.id, 'room');
    var want = Math.ceil(SM.thr(p, 'floor') * 2) - f;
    return Math.max(0, Math.min(Math.ceil(rm), Math.ceil(want)));
  }
  function toShelf(pid) {
    var p = SM.prod(pid); if (!p) return;
    var q = shelfRefill(p);
    if (q <= 0) { toast(t('nothing_in_room'), 'warn'); return; }
    SM.move(pid, 'room', -q, 'transfer', '', t('transfer_to_shelf'));
    SM.move(pid, 'floor', q, 'transfer', '', t('transfer_to_shelf'));
    SM.save(); toast(t('moved_to_shelf', qtyS(q)), 'ok'); rerender();
  }
  /* idea 34: the minimum level turns into a ready shopping list the owner can print or send */
  function shopItems() {
    var vel = invVel(30), inc = onOrder(), out = [];
    db.products.forEach(function (p) {
      if (!p.active || !SM.isLow(p)) return;
      var tot = SM.stockTotal(p.id), daily = (vel[p.id] || 0) / 30;
      out.push({ p: p, tot: tot, daily: daily, onOrder: inc[p.id] || 0, sug: Math.max(1, lowSuggest(p, tot, daily, inc[p.id] || 0)) });
    });
    out.sort(function (a, b) { return a.tot - b.tot; });
    return out;
  }
  function shopListText() {
    var list = shopItems(), ar = SM.isAr(), L2 = [];
    L2.push(t('shop_head', L(db.settings.name), SM.dateF(Date.now())));
    list.forEach(function (x, i) { L2.push(num(i + 1) + ') ' + L(x.p.name) + ' — ' + qtyF(x.sug, x.p.unit) + ' ' + unitName(x.p.unit) + (x.tot <= 0 ? ' (' + t('st_out') + ')' : '')); });
    if (!list.length) L2.push(t('shop_empty'));
    L2.push(t('shop_foot'));
    return L2.join('\n');
  }
  function shopList() {
    var list = shopItems();
    if (!list.length) { toast(t('shop_empty'), 'warn'); return; }
    pfOpen(t('shop_list'), function () {
      return docHTML({ title: t('shop_list'), no: SM.dateF(Date.now()), ts: Date.now(), meta: [[t('shop_count'), num(list.length)]],
        cols: [{ h: t('#'), c: 'k-no n' }, { h: t('product'), c: 'k-nm' }, { h: t('code'), c: 'k-code' }, { h: t('on_hand'), c: 'n' }, { h: t('min_level'), c: 'n' }, { h: t('suggest_qty'), c: 'n' }],
        rows: list.map(function (x, i) { return [num(i + 1), esc(L(x.p.name)), '<bdi class="ltr">' + esc(x.p.code) + '</bdi>', qtyF(x.tot, x.p.unit), qtyF(SM.thr(x.p, 'room'), x.p.unit), '<b>' + qtyF(x.sug, x.p.unit) + '</b>']; }),
        totals: [[t('shop_count'), num(list.length), 1]], foot: esc(L(db.settings.footer)) });
    }, { noLang: true, start: 'a4' });
  }
  function poFromLow() {
    var vel = invVel(30), inc = onOrder(), bySup = {}, n = 0;
    db.products.forEach(function (p) {
      if (!p.active || !S.sel || !S.sel[p.id]) return;
      var tot = SM.stockTotal(p.id), sug = lowSuggest(p, tot, (vel[p.id] || 0) / 30, inc[p.id] || 0);
      if (sug <= 0) return;
      var sup = p.sup || (db.suppliers[0] && db.suppliers[0].id) || 's1';
      (bySup[sup] = bySup[sup] || []).push({ pid: p.id, qty: sug, cost: p.cost });
      n++;
    });
    if (!n) { toast(t('nothing_selected'), 'warn'); return; }
    Object.keys(bySup).forEach(function (sup) {
      var o = { id: SM.id('po', 'poid'), no: 'PO-' + (++db.seq.po), ts: Date.now(), sup: sup, status: 'ordered', recvAt: null, loc: 'room', lines: bySup[sup], paid: 0, note: t('po_from_low') };
      o.total = SM.r2(o.lines.reduce(function (a, l) { return a + l.qty * l.cost; }, 0));
      db.pos.push(o);
    });
    S.sel = {}; SM.save(); toast(t('po_created', num(n)), 'ok'); go('purchases');
  }
  function expLow() {
    var vel = invVel(30), rows = [['location', 'code', 'product', 'on_hand_there', 'min_there', 'avg_per_day', 'days_left', 'on_order', 'suggested']];
    db.products.forEach(function (p) {
      if (!p.active) return;
      var tot = SM.stockTotal(p.id), daily = (vel[p.id] || 0) / 30;
      if (SM.isLowAt(p, 'floor')) rows.push(['floor', p.code, L(p.name), SM.stock(p.id, 'floor'), SM.thr(p, 'floor'), SM.r2(daily), daily > 0 ? Math.floor(tot / daily) : '', '', shelfRefill(p)]);
      if (SM.isLowAt(p, 'room')) rows.push(['stockroom', p.code, L(p.name), SM.stock(p.id, 'room'), SM.thr(p, 'room'), SM.r2(daily), daily > 0 ? Math.floor(tot / daily) : '', onOrder()[p.id] || 0, lowSuggest(p, tot, daily, onOrder()[p.id] || 0)]);
    });
    SM.download('shortages.csv', SM.csv(rows));
  }
  function expRep() {
    var d = V.inventory.repData(), rows = [['category', 'products', 'units', 'cost_value', 'retail_value']];
    Object.keys(d.cats).forEach(function (k) { var c = d.cats[k]; rows.push([k, c.n, SM.r3(c.qty), SM.r2(c.cost), SM.r2(c.retail)]); });
    rows.push([]); rows.push(['dead_stock', 'units', 'cost_value']);
    d.dead.forEach(function (x) { rows.push([L(x.p.name), x.q, SM.r2(x.val)]); });
    SM.download('stock-report.csv', SM.csv(rows));
  }
  function expDays() {
    var log = SM.db().shortLog || {}, rows = [['day', 'location', 'code', 'product', 'stock_at_day_end', 'min', 'status']];
    function rec(k) { var r = log[k] || {}; if (Array.isArray(r)) r = { f: r, r: [] }; return { f: r.f || [], r: r.r || [] }; }
    Object.keys(log).sort().forEach(function (k) {
      var r = rec(k);
      [['floor', r.f], ['stockroom', r.r]].forEach(function (pair) {
        pair[1].forEach(function (e) {
          var p = SM.prod(e.pid); if (!p) return;
          rows.push([k, pair[0], p.code, L(p.name), e.stock, e.min, e.stock <= 0 ? 'out' : 'low']);
        });
      });
    });
    SM.download('shortage-log.csv', SM.csv(rows));
  }
  function printRep() {
    var d = V.inventory.repData(), cats = Object.keys(d.cats).sort(function (a, b) { return d.cats[b].cost - d.cats[a].cost; });
    pfOpen(t('inv_report'), function () {
      return docHTML({
        title: t('inv_report'), ts: Date.now(), meta: [[t('period'), esc(SM.dateF(Date.now()))]],
        cols: [{ h: t('category'), c: 'k-nm' }, { h: t('products'), c: 'n' }, { h: t('units'), c: 'n' }, { h: t('value_cost'), c: 'n' }, { h: t('value_retail'), c: 'n k-line' }],
        rows: cats.map(function (k) { var c = d.cats[k]; return [esc(SM.catName(k)), num(c.n), qtyS(SM.r3(c.qty)), money(c.cost), money(c.retail)]; }),
        totals: [[t('value_cost'), money(d.cost), 1], [t('value_retail'), money(d.retail)], [t('dead_stock_val'), money(d.deadVal)]]
      });
    }, { start: 'a4' });
  }
  function histModal(pid) {
    var p = SM.prod(pid); if (!p) return;
    var rows = db.moves.filter(function (m) { return m.pid === pid; }).slice(-60).reverse();
    modal({
      title: t('prod_moves') + ' — ' + L(p.name), wide: true,
      body: table([{ h: t('date') }, { h: t('type') }, { h: t('location') }, { h: t('qty_change'), c: 'n' }, { h: t('balance'), c: 'n' }, { h: t('reference') }],
        rows.map(function (m) {
          return [esc(SM.dtF(m.ts)), badge(t('mv_' + m.type), m.qty < 0 ? 'warn' : 'ok'), esc(SM.locName(m.loc)),
            '<b class="' + (m.qty < 0 ? 'neg' : 'pos') + ' ltr">' + (m.qty > 0 ? '+' : '') + qtyS(m.qty) + '</b>',
            m.bal == null ? '-' : qtyS(m.bal), '<span class="ltr">' + esc(m.ref || '') + '</span>' + (m.note ? '<div class="sub">' + esc(m.note) + '</div>' : '')];
        }), { empty: t('no_moves') }),
      foot: [{ label: t('close'), cls: 'ghost', fn: closeModal }]
    });
  }

  function transferForm(pid) {
    var T = { from: 'room', to: 'floor', lines: [] };
    function addLine(p, q) { var l = T.lines.filter(function (x) { return x.pid === p.id; })[0]; if (l) l.qty = SM.r3(l.qty + (q || 1)); else T.lines.push({ pid: p.id, qty: q || 1 }); draw(); }
    if (pid) T.lines.push({ pid: pid, qty: 1 });
    var m = modal({ title: t('transfer_stock'), wide: true, body: '<div id="trb"></div>', foot: [{ label: t('do_transfer'), cls: 'pri', fn: commit }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    function draw() {
      if (T.to === T.from) T.to = SM.allLocs().filter(function (l) { return l !== T.from; })[0] || 'floor';
      var locOpts = SM.allLocs().map(function (l) { return [l, SM.locName(l)]; });
      $('#trb').innerHTML = '<div class="grid2">' + field(t('from_loc'), '<select id="tr_from">' + opts(locOpts, T.from) + '</select>') + field(t('to_loc'), '<select id="tr_to">' + opts(locOpts, T.to) + '</select>') + '</div>' +
        '<div class="inrow trdir"><b>' + esc(SM.locName(T.from)) + '</b>' + ic('swap') + '<b>' + esc(SM.locName(T.to)) + '</b><button type="button" class="btn ghost sm" id="trflip">' + t('flip') + '</button><button type="button" class="btn ghost sm" id="trsug">' + t('suggest_refill') + '</button></div>' +
        pickerHTML('trp') + table([{ h: t('product') }, { h: t('available'), c: 'n' }, { h: t('qty'), c: 'n' }, { h: '', c: 'act' }], T.lines.map(function (l) {
          var p = SM.prod(l.pid), av = SM.stock(l.pid, T.from);
          return [pname(p) + '<div class="sub cd">' + esc(p.code) + '</div>', '<span class="' + (l.qty > av ? 'neg' : '') + '">' + qtyS(av) + '</span>', '<input class="qty" type="number" min="0" step="' + (p.unit === 'kg' ? '0.001' : '1') + '" value="' + l.qty + '" data-q="' + l.pid + '">', '<button class="iconbtn" data-rm="' + l.pid + '" aria-label="' + esc(t('remove')) + '">' + ic('trash') + '</button>'];
        }), { empty: t('add_lines_hint'), stack: false }) + '<div class="formerr" id="ferr" role="alert"></div>';
      var el = $('#trb');
      $('#tr_from', el).onchange = function (e) { T.from = e.target.value; if (T.to === T.from) T.to = SM.allLocs().filter(function (l) { return l !== T.from; })[0] || 'floor'; draw(); };
      $('#tr_to', el).onchange = function (e) { T.to = e.target.value; draw(); };
      $('#trflip', el).onclick = function () { var was = T.from; T.from = T.to; T.to = was; T.lines.forEach(function (l) { l.qty = Math.min(l.qty, Math.max(0, SM.stock(l.pid, T.from))) || l.qty; }); draw(); };
      $('#trsug', el).onclick = function () {
        T.from = 'room'; T.to = 'floor'; T.lines = []; db.products.forEach(function (p) { if (!p.active) return; var f = SM.stock(p.id, 'floor'), r = SM.stock(p.id, 'room'); if (f <= SM.thr(p, 'floor') && r > 0) { var want = Math.min(r, Math.max(1, Math.ceil(SM.thr(p, 'floor') * 2 - f))); T.lines.push({ pid: p.id, qty: want }); } });
        if (!T.lines.length) toast(t('no_refill'), 'ok'); draw();
      };
      wirePicker(el, 'trp', function (p) { addLine(p, 1); setTimeout(function () { var i = $('#trp'); if (i) i.focus(); }, 0); });
      $$('[data-q]', el).forEach(function (i) { i.addEventListener('change', function () { var l = T.lines.filter(function (x) { return x.pid === i.dataset.q; })[0]; l.qty = Math.max(0, readNum(i)); draw(); }); });
      $$('[data-rm]', el).forEach(function (b) { b.onclick = function () { T.lines = T.lines.filter(function (x) { return x.pid !== b.dataset.rm; }); draw(); }; });
    }
    draw(); setTimeout(function () { var i = $('#trp'); if (i) i.focus(); }, 30);
    function commit() {
      var to = T.to, ls = T.lines.filter(function (l) { return l.qty > 0; });
      if (T.from === T.to) { $('#ferr').textContent = t('transfer_same_loc'); return; }
      if (!ls.length) { $('#ferr').textContent = t('add_lines_hint'); return; }
      for (var i = 0; i < ls.length; i++) { var av = SM.stock(ls[i].pid, T.from); if (ls[i].qty > av) { $('#ferr').textContent = t('err_transfer_over', L(SM.prod(ls[i].pid).name), qtyS(av)); return; } }
      var ref = 'TR-' + String(SM.id('', 'tr')).padStart(3, '0');
      ls.forEach(function (l) { SM.move(l.pid, T.from, -l.qty, 'transfer', ref, SM.locName(T.from) + ' → ' + SM.locName(to)); SM.move(l.pid, to, l.qty, 'transfer', ref, SM.locName(T.from) + ' → ' + SM.locName(to)); });
      SM.audit('transfer', ref + ' · ' + SM.locName(T.from) + ' → ' + SM.locName(to) + ' · ' + num(ls.length));
      SM.save(); closeModal(); toast(t('transfer_done', ref), 'ok'); rerender();
    }
  }

  function adjustForm(pid) {
    var A = { pid: pid || null };
    var body = '<div class="grid2"><div class="full">' + (pid ? '<b id="adjname">' + pname(SM.prod(pid)) + '</b>' : pickerHTML('adp', t('scan_or_search'))) + '<div id="adinfo" class="hint"></div></div>' +
      field(t('location'), '<select id="a_loc">' + opts([['floor', t('loc_floor')], ['room', t('loc_room')]], db.settings.posLoc) + '</select>') + field(t('adj_mode'), '<select id="a_mode">' + opts([['add', t('mode_add')], ['remove', t('mode_remove')], ['set', t('mode_set')]], 'remove') + '</select>') +
      field(t('qty'), '<input id="a_qty" type="number" min="0" step="any" value="1">') + field(t('reason'), '<select id="a_why">' + opts(['damaged', 'expired', 'lost', 'correction', 'found', 'other'].map(function (k) { return [k, t('ar_' + k)]; }), 'damaged') + '</select>') +
      field(t('note'), '<input id="a_note" maxlength="80">', 'full') + '</div><div class="formerr" id="ferr" role="alert"></div>';
    modal({ title: t('adjust_stock'), body: body, foot: [{ label: t('save'), cls: 'pri', fn: commit }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
      if (!pid) wirePicker(el, 'adp', function (p) { A.pid = p.id; $('#adp', el).value = L(p.name); upd(); $('#a_qty', el).focus(); });
      ['a_loc', 'a_mode', 'a_qty'].forEach(function (i) { $('#' + i, el).addEventListener('input', upd); }); upd();
    } });
    function upd() { if (!A.pid) { $('#adinfo').textContent = ''; return; } var p = SM.prod(A.pid); $('#adinfo').textContent = t('current_stock') + ': ' + t('loc_floor') + ' ' + qtyS(SM.stock(A.pid, 'floor')) + ' · ' + t('loc_room') + ' ' + qtyS(SM.stock(A.pid, 'room')); }
    function commit() {
      if (!A.pid) { $('#ferr').textContent = t('pick_product'); return; }
      var l = $('#a_loc').value, mode = $('#a_mode').value, q = readNum($('#a_qty')), cur = SM.stock(A.pid, l), delta = mode === 'add' ? q : (mode === 'remove' ? -q : q - cur);
      if (!(q >= 0) || delta === 0) { $('#ferr').textContent = t('err_qty'); return; }
      var go = function () { SM.move(A.pid, l, delta, 'adjust', '', t('ar_' + $('#a_why').value) + ($('#a_note').value ? ' — ' + $('#a_note').value : '')); SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender(); };
      if (cur + delta < 0) { var p = SM.prod(A.pid); closeModal(); confirmBox(t('warn_negative', L(p.name), qtyS(cur + delta)), go, { danger: true, yes: t('go_negative'), focusCancel: true }); return; }
      go();
    }
  }

  /* ================= STOCKTAKE ================= */
  V.stocktake = {
    render: function () {
      if (S.cur) return this.session(SM.find('stocktakes', S.cur));
      return head('nav_stocktake', 'stocktake_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('new_count') + '</button>') + '<div class="card">' +
        table([{ h: t('number') }, { h: t('date') }, { h: t('location') }, { h: t('scope') }, { h: t('items'), c: 'n' }, { h: t('variance_value'), c: 'n' }, { h: t('status') }, { h: '', c: 'act' }], db.stocktakes.slice().reverse().map(function (s) {
          var r = ['<b class="ltr">' + esc(s.no) + '</b>', dts(s.ts), esc(SM.locName(s.loc)), s.scope ? esc(SM.catName(s.scope)) : t('all_cats'), num(s.lines.length), s.status === 'applied' ? money(s.varValue) : '-', badge(t('stk_' + s.status), s.status === 'applied' ? 'ok' : 'warn'), '<button class="btn ghost sm" data-act="open" data-id="' + s.id + '">' + t(s.status === 'applied' ? 'view' : 'continue') + '</button>'];
          return r;
        }), { empty: t('no_counts') }) + '</div>';
    },
    session: function (st) {
      var applied = st.status === 'applied', blind = st.blind && !applied, rows = st.lines.filter(function (l) { return !S.stq || searchProducts(S.stq).some(function (p) { return p.id === l.pid; }); });
      var counted = st.lines.filter(function (l) { return l.counted != null; }).length;
      return head('nav_stocktake', null, '<button class="btn ghost" data-act="back">' + t('back') + '</button><button class="btn ghost" data-act="print">' + ic('print') + t('print_sheet') + '</button>' + (applied ? '' : '<button class="btn pri" data-act="apply">' + ic('check') + t('apply_count') + '</button>')) +
        '<div class="card"><div class="stkhead"><div><b class="ltr">' + esc(st.no) + '</b> · ' + esc(SM.locName(st.loc)) + ' · ' + (st.scope ? esc(SM.catName(st.scope)) : t('all_cats')) + (st.blind ? ' · ' + t('blind') : '') + '</div><div>' + t('counted_n', num(counted), num(st.lines.length)) + '</div></div>' +
        (applied ? '' : '<div class="scanrow">' + ic('labels') + '<input id="stscan" type="text" inputmode="text" autocomplete="off" placeholder="' + esc(t('scan_to_count')) + '" aria-label="' + esc(t('scan_to_count')) + '"></div><div class="scanmsg" id="stmsg" role="alert"></div>') +
        '<div id="res">' + this.sessList(st) + '</div></div>';
    },
    sessList: function (st) {
      var applied = st.status === 'applied', blind = st.blind && !applied;
      return table([{ h: t('product') }, { h: t('system_qty'), c: 'n' }, { h: t('counted'), c: 'n' }, { h: t('variance'), c: 'n' }], st.lines.map(function (l) {
        var p = SM.prod(l.pid), diff = l.counted == null ? null : SM.r3(l.counted - l.exp);
        var r = ['<b>' + pname(p) + '</b><div class="sub cd">' + esc(p.code) + '</div>', blind ? '<span class="muted">•••</span>' : qtyS(l.exp), applied ? (l.counted == null ? '-' : qtyS(l.counted)) : '<input class="qty" type="number" min="0" step="any" data-cnt="' + l.pid + '" value="' + (l.counted == null ? '' : l.counted) + '" aria-label="' + esc(L(p.name)) + '">',
          blind || diff == null ? '-' : '<b class="' + (diff < 0 ? 'neg' : (diff > 0 ? 'pos' : '')) + ' ltr">' + (diff > 0 ? '+' : '') + qtyS(diff) + '</b>'];
        r.attr = 'data-row="' + l.pid + '"'; return r;
      }), { stack: false });
    },
    bind: function (m) {
      var self = this;
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act;
        if (a === 'new') newCount(); else if (a === 'open') { S.cur = b.dataset.id; rerender(); } else if (a === 'back') { S.cur = null; rerender(); }
        else if (a === 'print') printSheet(SM.find('stocktakes', S.cur)); else if (a === 'apply') applyCount(SM.find('stocktakes', S.cur));
      });
      if (!S.cur) return; var st = SM.find('stocktakes', S.cur), sc = $('#stscan', m), msg = $('#stmsg', m);
      var refresh = function (keepFocus) { var res = $('#res', m); res.innerHTML = self.sessList(st); };
      m.addEventListener('change', function (e) { var c = e.target.dataset && e.target.dataset.cnt; if (!c) return; var l = st.lines.filter(function (x) { return x.pid === c; })[0]; l.counted = e.target.value === '' ? null : Math.max(0, readNum(e.target)); SM.save(); refresh(); });
      if (sc) {
        sc.focus();
        sc.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter') return; e.preventDefault(); var code = digitsToLatin(sc.value).trim(); if (!code) return; sc.value = '';
          var p = SM.byCode(code), l = p && st.lines.filter(function (x) { return x.pid === p.id; })[0];
          if (!p) { beep(false); msg.className = 'scanmsg bad'; msg.textContent = t('not_found_msg', code); return; }
          if (!l) { beep(false); msg.className = 'scanmsg bad'; msg.textContent = t('not_in_count', L(p.name)); return; }
          l.counted = SM.r3((l.counted || 0) + 1); SM.save(); beep(true); msg.className = 'scanmsg ok'; msg.textContent = L(p.name) + ' → ' + qtyS(l.counted); refresh();
          var row = $('[data-row="' + p.id + '"]', m); if (row) { row.classList.add('flash'); row.scrollIntoView({ block: 'nearest' }); }
        });
      }
    }
  };
  function newCount() {
    modal({ title: t('new_count'), body: '<div class="grid2">' + field(t('location'), '<select id="n_loc">' + opts([['floor', t('loc_floor')], ['room', t('loc_room')]], 'floor') + '</select>') + field(t('scope'), '<select id="n_cat">' + catOpts('', true) + '</select>') +
      '<label class="chk full"><input type="checkbox" id="n_blind"> ' + t('blind_count') + '</label></div>', foot: [{ label: t('start_count'), cls: 'pri', fn: function () {
        var loc = $('#n_loc').value, cat = $('#n_cat').value, ls = [];
        db.products.forEach(function (p) { if (p.active && (!cat || p.cat === cat)) ls.push({ pid: p.id, exp: SM.stock(p.id, loc), counted: null }); });
        var st = { id: SM.id('st', 'st'), no: 'ST-' + String(db.seq.st).padStart(3, '0'), ts: Date.now(), loc: loc, scope: cat, blind: $('#n_blind').checked, lines: ls, status: 'draft', varValue: 0 };
        db.stocktakes.push(st); SM.save(); S.cur = st.id; closeModal(); rerender();
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function printSheet(st) {
    pfOpen(st.no, function (f) {
      var rows = st.lines.map(function (l) { var p = SM.prod(l.pid); return [pname(p) + '<div class="sub cd">' + esc(p.code) + '</div>', st.blind ? '' : qtyS(l.exp), l.counted == null ? '______' : qtyS(l.counted)]; });
      return docHTML({ title: t('doc_stocktake'), no: st.no, ts: st.ts, meta: [[t('location'), esc(SM.locName(st.loc))], [t('scope'), st.scope ? esc(SM.catName(st.scope)) : t('all_cats')]], cols: [{ h: t('product'), c: 'k-nm' }, { h: t('system_qty'), c: 'n k-qty' }, { h: t('counted'), c: 'n k-line' }], rows: rows, totals: [] });
    }, { start: 'a4' });
  }
  function applyCount(st) {
    var un = st.lines.filter(function (l) { return l.counted == null; }).length, cnt = st.lines.length - un;
    if (!cnt) { toast(t('nothing_counted'), 'warn'); return; }
    var body = '<p class="msg">' + t('apply_msg', num(cnt)) + '</p>' + (un ? '<label class="chk"><input type="checkbox" id="un0"> ' + t('uncounted_zero', num(un)) + '</label>' : '');
    modal({ title: t('apply_count'), body: body, foot: [{ label: t('apply_count'), cls: 'pri', fn: function () {
      var zero = $('#un0') && $('#un0').checked, val = 0;
      st.lines.forEach(function (l) {
        var c = l.counted == null ? (zero ? 0 : null) : l.counted; if (c == null) return; l.counted = c;
        var cur = SM.stock(l.pid, st.loc), diff = SM.r3(c - cur); l.applied = diff; if (diff !== 0) { SM.move(l.pid, st.loc, diff, 'stocktake', st.no, ''); val += diff * SM.prod(l.pid).cost; }
      });
      st.status = 'applied'; st.varValue = SM.r2(val); SM.save(); closeModal(); toast(t('count_applied'), 'ok'); rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  /* ================= PURCHASES + SUPPLIERS ================= */
  V.purchases = {
    render: function () {
      return head('nav_purchases', 'purchases_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('new_po') + '</button>') + '<div class="card">' +
        table([{ h: t('number') }, { h: t('date') }, { h: t('supplier') }, { h: t('items'), c: 'n' }, { h: t('total'), c: 'n' }, { h: t('status') }, { h: '', c: 'act' }], db.pos.slice().reverse().map(function (po) {
          var r = ['<b class="ltr">' + esc(po.no) + '</b>', dtsD(po.ts), supName(po.sup), num(po.lines.length), money(po.total), badge(t('po_' + po.status), po.status === 'received' ? 'ok' : 'warn'), '<button class="btn ghost sm" data-act="open" data-id="' + po.id + '">' + t('view') + '</button>'];
          return r;
        }), { empty: t('no_data') }) + '</div>';
    },
    bind: function (m) { m.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'new') poForm(); else if (b.dataset.act === 'open') poView(SM.find('pos', b.dataset.id)); }); }
  };
  function poForm(po, lowFill) {
    var P = { sup: 's1', loc: 'room', lines: [], note: '' };
    if (lowFill) { var bySup = {}; db.products.forEach(function (p) { if (p.active && SM.isLowAt(p, 'room')) { (bySup[p.sup] = bySup[p.sup] || []).push(p); } }); var k = Object.keys(bySup).sort(function (a, b) { return bySup[b].length - bySup[a].length; })[0]; if (k) { P.sup = k; bySup[k].forEach(function (p) { P.lines.push({ pid: p.id, qty: Math.max(1, Math.ceil(SM.thr(p, 'room') * 2 - SM.stock(p.id, 'room'))), cost: p.cost }); }); } }
    var m = modal({ title: t('new_po'), wide: true, body: '<div id="pob"></div>', foot: [{ label: t('save_order'), cls: 'ghost', fn: function () { commit(false); } }, { label: t('save_receive'), cls: 'pri', fn: function () { commit(true); } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    function total() { return SM.r2(P.lines.reduce(function (a, l) { return a + l.qty * l.cost; }, 0)); }
    function draw() {
      $('#pob').innerHTML = '<div class="grid2">' + field(t('supplier'), '<select id="p_sup">' + opts(db.suppliers.map(function (s) { return [s.id, L(s.name)]; }), P.sup) + '</select>') + field(t('receive_to'), '<select id="p_loc">' + opts([['room', t('loc_room')], ['floor', t('loc_floor')]], P.loc) + '</select>') + '</div>' +
        pickerHTML('pop') + table([{ h: t('product') }, { h: t('qty'), c: 'n' }, { h: t('unit_cost'), c: 'n' }, { h: t('amount'), c: 'n' }, { h: '', c: 'act' }], P.lines.map(function (l) {
          var p = SM.prod(l.pid), last = SM.supPrice(p, P.sup), cheap = SM.supCheapest(p), hint = '';
          if (last) hint = t('last_price') + ': ' + money(last) + (l.cost > last + 0.001 ? ' · <b class="neg">' + t('price_up_short') + '</b>' : '');
          if (cheap && cheap.sup !== P.sup) hint += (hint ? ' · ' : '') + t('cheapest_from') + ' ' + supName(cheap.sup) + ': ' + money(cheap.c);
          if ((p.pack || 1) > 1) hint += (hint ? ' · ' : '') + num(p.pack) + ' ' + t('per_pack');
          return [pname(p) + '<div class="sub cd">' + esc(p.code) + '</div>' + (hint ? '<div class="sub">' + hint + '</div>' : ''), '<input class="qty" type="number" min="0" step="any" value="' + l.qty + '" data-q="' + l.pid + '">', '<input class="qty" type="number" min="0" step="0.01" value="' + l.cost + '" data-c="' + l.pid + '">', money(SM.r2(l.qty * l.cost)), ((p.pack || 1) > 1 ? '<button class="btn ghost sm" data-carton="' + l.pid + '">+ ' + num(p.pack) + '</button> ' : '') + '<button class="iconbtn" data-rm="' + l.pid + '" aria-label="' + esc(t('remove')) + '">' + ic('trash') + '</button>'];
        }), { empty: t('add_lines_hint'), stack: false }) + '<div class="tfoot">' + t('total') + ': <b>' + money(total()) + '</b></div><div class="formerr" id="ferr" role="alert"></div>';
      var el = $('#pob');
      $('#p_sup', el).onchange = function (e) { P.sup = e.target.value; }; $('#p_loc', el).onchange = function (e) { P.loc = e.target.value; };
      wirePicker(el, 'pop', function (p) { var l = P.lines.filter(function (x) { return x.pid === p.id; })[0]; if (l) l.qty++; else P.lines.push({ pid: p.id, qty: 1, cost: (SM.supPrice(p, P.sup) || p.cost) }); draw(); setTimeout(function () { $('#pop').focus(); }, 0); });
      $$('[data-q]', el).forEach(function (i) { i.onchange = function () { P.lines.filter(function (x) { return x.pid === i.dataset.q; })[0].qty = Math.max(0, readNum(i)); draw(); }; });
      $$('[data-c]', el).forEach(function (i) { i.onchange = function () { P.lines.filter(function (x) { return x.pid === i.dataset.c; })[0].cost = Math.max(0, readNum(i)); draw(); }; });
      $$('[data-rm]', el).forEach(function (b) { b.onclick = function () { P.lines = P.lines.filter(function (x) { return x.pid !== b.dataset.rm; }); draw(); }; });
      $$('[data-carton]', el).forEach(function (b) { b.onclick = function () { var l = P.lines.filter(function (x) { return x.pid === b.dataset.carton; })[0], pk = SM.prod(l.pid).pack || 1; l.qty = SM.r3(l.qty + pk); draw(); }; });
    }
    draw();
    function commit(recv) {
      var ls = P.lines.filter(function (l) { return l.qty > 0; }); if (!ls.length) { $('#ferr').textContent = t('add_lines_hint'); return; }
      var o = { id: SM.id('po', 'poid'), no: 'PO-' + (++db.seq.po), ts: Date.now(), sup: P.sup, status: 'ordered', recvAt: null, loc: P.loc, lines: ls.map(function (l) { return { pid: l.pid, qty: l.qty, cost: l.cost }; }), paid: 0, note: '' };
      o.total = SM.r2(ls.reduce(function (a, l) { return a + l.qty * l.cost; }, 0)); db.pos.push(o); SM.save(); closeModal();
      if (recv) receivePO(o); else { toast(t('saved'), 'ok'); rerender(); }
    }
  }
  function poView(po) {
    var body = '<div class="kvs"><div><span>' + t('supplier') + '</span><b>' + supName(po.sup) + '</b></div><div><span>' + t('date') + '</span><b>' + dts(po.ts) + '</b></div><div><span>' + t('receive_to') + '</span><b>' + esc(SM.locName(po.loc)) + '</b></div><div><span>' + t('status') + '</span><b>' + badge(t('po_' + po.status), po.status === 'received' ? 'ok' : 'warn') + '</b></div></div>' +
      table([{ h: t('product') }, { h: t('qty'), c: 'n' }, { h: t('unit_cost'), c: 'n' }, { h: t('amount'), c: 'n' }], po.lines.map(function (l) { var p = SM.prod(l.pid); return [pname(p), qtyS(l.qty), money(l.cost), money(SM.r2(l.qty * l.cost))]; })) +
      '<div class="tfoot">' + t('total') + ': <b>' + money(po.total) + '</b>' + (po.status === 'received' ? ' · ' + t('paid') + ': ' + money(po.paid) + ' · ' + t('due_supplier') + ': ' + money(SM.r2(po.total - po.paid)) : '') + '</div>' + printButtons(po.id);
    var foot = [{ label: t('wa_po'), cls: 'ghost', fn: function () { waPO(po); } }]; if (po.status === 'ordered') { foot.push({ label: t('receive_goods'), cls: 'pri', fn: function () { closeModal(); receivePO(po); } }); foot.push({ label: t('delete'), cls: 'danger-o', fn: function () { closeModal(); confirmBox(t('delete_confirm'), function () { db.pos = db.pos.filter(function (x) { return x !== po; }); SM.save(); rerender(); }, { danger: true, yes: t('delete') }); } }); }
    foot.push({ label: t('close'), cls: 'ghost', fn: closeModal });
    modal({ title: t('doc_po') + ' ' + esc(po.no), wide: true, body: body, foot: foot, onOpen: function (el) { bindPrintButtons(el, function () { return function (f) { pfOpen(po.no, poDocBuilder(po), { start: f }); }; }); } });
  }
  /* purchase order as a ready WhatsApp message to the supplier */
  function waText(po) {
    var sup = SM.find('suppliers', po.sup), out = [];
    out.push(t('wa_po_head', po.no, L(db.settings.name)));
    po.lines.forEach(function (l) {
      var p = SM.prod(l.pid); if (!p) return;
      out.push('• ' + L(p.name) + ': ' + qtyS(l.qty) + ' ' + unitName(p.unit) + (((p.pack || 1) > 1) ? ' (' + num(l.qty / p.pack) + ' ' + t('carton_word') + ')' : ''));
    });
    out.push(t('total') + ': ' + num(SM.r2(po.total)) + ' ' + t('egp_short'));
    out.push(t('wa_po_tail'));
    return out.join('\n');
  }
  function waPO(po) {
    var sup = SM.find('suppliers', po.sup);
    var phone = String((sup && sup.phone) || '').replace(/[^0-9]/g, '');
    var url = 'https://wa.me/' + (phone ? phone : '') + '?text=' + encodeURIComponent(waText(po));
    try { window.open(url, '_blank', 'noopener'); } catch (e) {}
  }
  function receivePO(po) {
    var rows = po.lines.map(function (l) {
      var p = SM.prod(l.pid); if (!p) return '';
      var rem = SM.r3(l.qty - (l.recv || 0)), shown = digitsToLatin(qtyF(rem > 0 ? rem : 0, p.unit));
      return '<tr><td>' + pname(p) + '</td><td class="n">' + qtyS(l.qty) + '</td><td class="n"><input class="qty" type="number" min="0" step="any" value="' + shown + '" data-rq="' + l.pid + '" aria-label="' + esc(t('received_qty')) + '"></td></tr>';
    }).join('');
    var body = '<p class="msg">' + t('receive_msg', esc(po.no), money(po.total), esc(SM.locName(po.loc))) + '</p>' +
      '<div class="tw"><table class="tbl"><thead><tr><th>' + t('product') + '</th><th class="n">' + t('ordered_qty') + '</th><th class="n">' + t('received_qty') + '</th></tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="hint">' + t('receive_partial_hint') + '</p>' +
      field(t('paid_now'), '<input id="r_paid" type="number" min="0" step="0.01" value="0" data-autofocus>', '', t('paid_hint'));
    modal({ title: t('receive_goods'), body: body, foot: [{ label: t('confirm_receive'), cls: 'pri', fn: function () {
      var paid = Math.min(po.total, Math.max(0, readNum($('#r_paid'))));
      var ups = [], short = 0;
      po.lines.forEach(function (l) {
        var inp = document.querySelector('[data-rq="' + l.pid + '"]'), rem = Math.max(0, l.qty - (l.recv || 0));
        var want = inp ? Math.min(rem, Math.max(0, readNum(inp))) : rem;
        var p = SM.prod(l.pid), qtyBefore = p ? Math.max(0, SM.stockTotal(p.id)) : 0;
        if (want > 0) SM.move(l.pid, po.loc, want, 'receive', po.no, '');
        l.recv = SM.r3((l.recv || 0) + want); if (l.recv < l.qty - 1e-9) short++;
        if (p && l.cost > 0 && want > 0) { var old = SM.supPrice(p, po.sup); if (old && l.cost > old + 0.001) ups.push({ n: L(p.name), old: old, c: l.cost }); SM.rememberSupCost(p, po.sup, l.cost); SM.receiveCost(p, qtyBefore, want, l.cost); p.cost = l.cost; }
      });
      var got = po.lines.reduce(function (a, l) { return a + l.cost * (l.recv || 0); }, 0);
      if (short) { po.status = 'ordered'; po.partial = true; } else { po.status = 'received'; po.recvAt = Date.now(); }
      po.paid = SM.r2(Math.min(paid, SM.r2(got))); var s = SM.find('suppliers', po.sup); if (s) s.balance = SM.r2(s.balance + po.total - paid);
      SM.save(); closeModal();
      ordersCheck();
      var base = short ? t('received_partial_ok', po.no, num(short)) : t('received_ok', po.no);
      if (ups.length) toast(base + ' · ' + t('price_up', num(ups.length), ups[0].n, num(ups[0].old), num(ups[0].c)), 'warn');
      else toast(base, short ? 'warn' : 'ok');
      rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  /* ================= OFFERS (عروض مؤقتة) ================= */
  function offerStateBadge(o) { var st = SM.offerState(o); return badge(t('of_st_' + st), st === 'live' ? 'ok' : (st === 'soon' ? 'war' : '')); }
  function offerTarget(o) { if (o.scope === 'invoice') return t('of_on_invoice') + (o.min > 0 ? ' · ' + t('of_min') + ' ' + money(o.min) : ''); var p = SM.prod(o.pid); return p ? pname(p) : '-'; }
  function dayF(ds) { return ds ? dtsD(Date.parse(ds + 'T12:00:00')) : '-'; }
  V.offers = {
    render: function () {
      var rows = (db.offers || []).slice().sort(function (x, y) { return (SM.offerState(x) === 'live' ? 0 : 1) - (SM.offerState(y) === 'live' ? 0 : 1) || String(x.from).localeCompare(y.from); });
      var live = rows.filter(function (o) { return SM.offerState(o) === 'live'; }).length;
      return head('nav_offers', 'offers_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('of_new') + '</button>') +
        '<div class="kpis">' + kpi(t('of_live'), num(live), t('of_total', num(rows.length)), live ? 'ok' : '') + '</div><div class="card">' +
        table([{ h: t('of_name') }, { h: t('of_target') }, { h: t('of_value'), c: 'n' }, { h: t('from') }, { h: t('to') }, { h: t('status') }, { h: '', c: 'act' }], rows.map(function (o) {
          return ['<b>' + esc(L(o.name)) + '</b>', offerTarget(o), o.type === 'pct' ? num(o.v) + '%' : money(o.v), dayF(o.from), dayF(o.to), offerStateBadge(o), '<button class="btn ghost sm" data-act="edit" data-id="' + o.id + '">' + ic('edit') + t('edit') + '</button> <button class="btn ghost sm" data-act="stop" data-id="' + o.id + '">' + (o.active === false ? t('of_resume') : t('of_pause')) + '</button> <button class="iconbtn" data-act="del" data-id="' + o.id + '" aria-label="' + esc(t('delete')) + '">' + ic('trash') + '</button>'];
        }), { empty: t('no_data') }) + '</div><p class="hint">' + t('of_hint') + '</p>';
    },
    bind: function (m) {
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act, o = b.dataset.id && (db.offers || []).filter(function (x) { return x.id === b.dataset.id; })[0];
        if (a === 'new') offerForm(); else if (a === 'edit' && o) offerForm(o);
        else if (a === 'stop' && o) { o.active = o.active === false; SM.save(); toast(t('saved'), 'ok'); rerender(); }
        else if (a === 'del' && o) confirmBox(t('of_del_confirm'), function () { db.offers = db.offers.filter(function (x) { return x !== o; }); SM.save(); toast(t('deleted'), 'ok'); rerender(); }, { danger: true });
      });
    }
  };
  function offerForm(o) {
    var isNew = !o, today = SM.todayStr(); o = o || { name: ['', ''], scope: 'item', pid: (db.products[0] || {}).id, type: 'pct', v: 10, min: 0, from: today, to: SM.todayStr(Date.now() + 7 * 86400000), active: true };
    modal({ title: isNew ? t('of_new') : t('edit'), body: '<div class="grid2">' + field(t('of_name'), '<input id="o_n" lang="ar" value="' + esc(L(o.name)) + '">', 'full') +
      field(t('of_scope'), '<select id="o_sc">' + opts([['item', t('of_on_item')], ['invoice', t('of_on_invoice')]], o.scope) + '</select>') +
      field(t('product'), '<select id="o_p">' + opts(db.products.filter(function (p) { return p.active; }).map(function (p) { return [p.id, L(p.name)]; }), o.pid) + '</select>') +
      field(t('of_type'), '<select id="o_t">' + opts([['pct', t('of_pct')], ['amt', t('of_amt')]], o.type) + '</select>') + field(t('of_value'), '<input id="o_v" type="number" min="0" step="0.01" value="' + o.v + '">') +
      field(t('of_min'), '<input id="o_m" type="number" min="0" step="1" value="' + (o.min || 0) + '">', 'full', t('of_min_hint')) +
      field(t('from'), '<input id="o_f" type="date" value="' + (o.from || '') + '">') + field(t('to'), '<input id="o_to" type="date" value="' + (o.to || '') + '">') + '</div><div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('save'), cls: 'pri', fn: function () {
        var n = $('#o_n').value.trim(), v = readNum($('#o_v')), f = $('#o_f').value, to = $('#o_to').value, sc = $('#o_sc').value, ty = $('#o_t').value;
        if (!n) { $('#ferr').textContent = t('err_name'); return; } if (!(v > 0) || (ty === 'pct' && v > 100)) { $('#ferr').textContent = t('of_err_value'); return; } if (f && to && to < f) { $('#ferr').textContent = t('of_err_dates'); return; }
        if (isNew) { o = { id: SM.id('of', 'of'), active: true }; db.offers.push(o); }
        o.name = [n, n]; o.scope = sc; o.pid = sc === 'item' ? $('#o_p').value : ''; o.type = ty; o.v = v; o.min = sc === 'invoice' ? Math.max(0, readNum($('#o_m'))) : 0; o.from = f; o.to = to;
        SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender();
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  /* ================= supplier returns (idea 33) ================= */
  function supRetForm(s) {
    if (!s) return;
    var T = { lines: [] };
    modal({ title: t('sup_ret') + ' — ' + esc(L(s.name)), wide: true, body: '<div id="srb"></div>',
      foot: [{ label: t('sup_ret_do'), cls: 'pri', fn: commit }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    draw();
    function draw() {
      var tot = T.lines.reduce(function (a, l) { var p = SM.prod(l.pid); return a + (p ? SM.costOf(p) * l.qty : 0); }, 0);
      $('#srb').innerHTML = '<p class="hint">' + t('sup_ret_hint') + '</p>' + pickerHTML('srp') +
        table([{ h: t('product') }, { h: t('on_hand'), c: 'n' }, { h: t('qty'), c: 'n' }, { h: t('cost'), c: 'n' }, { h: '', c: 'act' }], T.lines.map(function (l, i) {
          var p = SM.prod(l.pid); if (!p) return ['', '', '', '', ''];
          return [pname(p) + '<div class="sub cd">' + esc(p.code) + '</div>', qtyS(SM.stockTotal(p.id)), '<input class="qty" type="number" min="0" step="' + (p.unit === 'kg' ? '0.001' : '1') + '" value="' + l.qty + '" data-rq="' + i + '">', money(p.cost), '<button class="iconbtn" data-rm="' + i + '" aria-label="' + esc(t('remove')) + '">' + ic('trash') + '</button>'];
        }), { empty: t('add_lines_hint'), stack: false }) +
        '<div class="grid2">' + field(t('reason'), '<select id="sr_why">' + opts(['damaged', 'expired', 'wrong', 'other'].map(function (k) { return [k, t('srr_' + k)]; }), 'damaged') + '</select>') + field(t('note'), '<input id="sr_note" maxlength="80">') + '</div>' +
        '<div class="invtot"><div class="big"><span>' + t('total') + '</span><b>' + money(tot) + '</b></div></div><div class="formerr" id="ferr" role="alert"></div>';
      wirePicker($('#srb'), 'srp', function (p) { var l = T.lines.filter(function (x) { return x.pid === p.id; })[0]; if (l) l.qty += 1; else T.lines.push({ pid: p.id, qty: 1 }); draw(); });
      $('#srb').addEventListener('input', function (e) { var i = e.target.dataset.rq; if (i != null) { T.lines[+i].qty = Math.max(0, readNum(e.target)); } });
      $('#srb').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (b) { T.lines.splice(+b.dataset.rm, 1); draw(); } });
    }
    function commit() {
      var why = $('#sr_why').value, note = $('#sr_note').value.trim();
      var lines = T.lines.filter(function (l) { return l.qty > 0 && SM.prod(l.pid); });
      if (!lines.length) { $('#ferr').textContent = t('err_qty'); return; }
      db.seq.supret = (db.seq.supret || 0) + 1;
      var no = 'SR-' + db.seq.supret, tot = 0;
      var rows = lines.map(function (l) {
        var p = SM.prod(l.pid), amt = SM.r2(SM.costOf(p) * l.qty); tot += amt;
        SM.move(l.pid, 'room', -l.qty, 'supret', no, t('srr_' + why));
        return { pid: l.pid, qty: SM.r3(l.qty), cost: SM.costOf(p), amt: amt };
      });
      tot = SM.r2(tot);
      s.balance = SM.r2(s.balance - tot);
      db.supRet.unshift({ id: SM.id('sr', 'supret'), no: no, ts: Date.now(), sup: s.id, lines: rows, total: tot, reason: why, note: note, who: SM.actor() });
      SM.audit('sup_ret', no + ' · ' + L(s.name) + ' · ' + SM.moneyTxt(tot));
      SM.save(); closeModal(); toast(t('sup_ret_done', no), 'ok'); rerender();
    }
  }

  /* ================= customer orders (idea 43) ================= */
  function orderNo() { db.seq.custOrder = (db.seq.custOrder || 0) + 1; return 'CO-' + db.seq.custOrder; }
  function ordersWaiting() { return (db.custOrders || []).filter(function (o) { return o.status === 'waiting'; }); }
  function ordersReady() { return (db.custOrders || []).filter(function (o) { return o.status === 'ready'; }); }
  function ordersCheck() {
    var hit = [];
    ordersWaiting().forEach(function (o) { if (SM.stockTotal(o.pid) > 0) { o.status = 'ready'; o.readyTs = Date.now(); hit.push(o); } });
    if (hit.length) { SM.save(); toast(t('order_arrived_n', num(hit.length)), 'ok'); }
    return hit;
  }
  function orderForm() {
    var custOpts = db.customers.map(function (c) { return [c.id, L(c.name)]; });
    var T = { pid: '' };
    modal({ title: t('order_new'), body: '<p class="hint">' + t('order_hint') + '</p>' +
      field(t('customer'), '<select id="co_cust">' + opts([['', t('walkin')]].concat(custOpts), '') + '</select>') +
      pickerHTML('co_p', t('product')) + '<div id="co_sel" class="hint"></div>' +
      field(t('qty'), '<input id="co_qty" type="number" min="0.001" step="0.001" value="1">') +
      field(t('note'), '<input id="co_note" maxlength="80">', 'full') + '<div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('save'), cls: 'pri', fn: go }, { label: t('cancel'), cls: 'ghost', fn: closeModal }],
      onOpen: function (el) {
        wirePicker(el, 'co_p', function (p) { T.pid = p.id; $('#co_sel', el).innerHTML = pname(p) + ' · ' + t('on_hand') + ': ' + qtyS(SM.stockTotal(p.id)); });
      } });
    function go() {
      if (!T.pid) { $('#ferr').textContent = t('order_need_item'); return; }
      var q = Math.max(0.001, readNum($('#co_qty')));
      db.custOrders.unshift({ id: SM.id('co', 'cord'), no: orderNo(), ts: Date.now(), cust: $('#co_cust').value || '', pid: T.pid, qty: SM.r3(q), note: $('#co_note').value.trim(), status: 'waiting', who: SM.actor() });
      SM.audit('order_new', orderNo() + ' · ' + L(SM.prod(T.pid).name));
      SM.save(); closeModal(); toast(t('order_saved'), 'ok'); rerender();
    }
  }
  function ordersCard() {
    var list = (db.custOrders || []).filter(function (o) { return o.status !== 'done' && o.status !== 'cancelled'; });
    var ready = list.filter(function (o) { return o.status === 'ready'; }).length;
    return '<div class="cardhead"><h3>' + t('orders_title') + ' <span class="sub">(' + num(list.length) + (ready ? ' · ' + t('orders_ready_n', num(ready)) : '') + ')</span></h3>' +
      '<button class="btn ghost sm" data-act="order">' + ic('plus') + t('order_new') + '</button></div>' +
      table([{ h: t('order_no') }, { h: t('customer') }, { h: t('product') }, { h: t('qty'), c: 'n' }, { h: t('date') }, { h: t('status') }, { h: '', c: 'act' }], list.map(function (o) {
        var p = SM.prod(o.pid), c = o.cust ? SM.find('customers', o.cust) : null;
        return ['<b class="ltr">' + esc(o.no) + '</b>', c ? esc(L(c.name)) : t('walkin'), p ? pname(p) : '-', qtyF(o.qty, p ? p.unit : 'pc'), dts(o.ts),
          o.status === 'ready' ? badge(t('order_ready'), 'ok') : badge(t('order_wait'), 'warn'),
          (o.status === 'ready' ? '<button class="btn ghost sm" data-act="orddone" data-id="' + o.id + '">' + t('order_done') + '</button> ' : '') + '<button class="btn ghost sm" data-act="ordcancel" data-id="' + o.id + '">' + t('cancel') + '</button>'];
      }), { empty: t('orders_empty') });
  }

  V.suppliers = {
    render: function () {
      return head('nav_suppliers', 'suppliers_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('add_supplier') + '</button>') + '<div class="card">' +
        table([{ h: t('supplier') }, { h: t('phone') }, { h: t('orders'), c: 'n' }, { h: t('balance_due'), c: 'n' }, { h: '', c: 'act' }], db.suppliers.map(function (s) {
          var n = db.pos.filter(function (p) { return p.sup === s.id; }).length;
          return ['<b>' + esc(L(s.name)) + '</b>', '<span class="ltr">' + esc(s.phone) + '</span>', num(n), '<b class="' + (s.balance > 0 ? 'neg' : '') + '">' + money(s.balance) + '</b>', '<button class="btn ghost sm" data-act="stmt" data-id="' + s.id + '">' + ic('doc') + t('sup_stmt') + '</button> <button class="btn ghost sm" data-act="sret" data-id="' + s.id + '">' + ic('trash') + t('sup_ret') + '</button> <button class="btn ghost sm" data-act="edit" data-id="' + s.id + '">' + ic('edit') + t('edit') + '</button> <button class="btn ghost sm" data-act="pay" data-id="' + s.id + '">' + ic('cash') + t('pay_supplier') + '</button>'];
        })) + '</div>';
    },
    bind: function (m) { m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act; if (a === 'new') partyForm('suppliers'); else if (a === 'edit') partyForm('suppliers', SM.find('suppliers', b.dataset.id)); else if (a === 'pay') supPayForm(SM.find('suppliers', b.dataset.id)); else if (a === 'stmt') supStatement(SM.find('suppliers', b.dataset.id)); else if (a === 'sret') supRetForm(SM.find('suppliers', b.dataset.id)); }); }
  };
  /* idea 42: what this supplier supplied, what was paid, and what is still owed */
  function supStatementRows(s) {
    var rows = [];
    db.pos.forEach(function (po) { if (po.sup !== s.id) return; rows.push({ ts: po.ts, kind: t('sup_row_po'), ref: po.no, amt: SM.r2(po.total || 0), dir: 1 }); });
    (db.supRet || []).forEach(function (r) { if (r.sup !== s.id) return; rows.push({ ts: r.ts, kind: t('sup_row_ret'), ref: r.no, amt: SM.r2(r.total || 0), dir: -1 }); });
    (db.supPays || []).forEach(function (p) { if (p.sup !== s.id) return; rows.push({ ts: p.ts, kind: t('sup_row_pay'), ref: '', amt: SM.r2(p.amt || 0), dir: -1 }); });
    rows.sort(function (a, b) { return a.ts - b.ts; });
    return rows;
  }
  function supStatement(s) {
    if (!s) return;
    var rows = supStatementRows(s), run = 0;
    var body = rows.map(function (r) { run = SM.r2(run + (r.dir > 0 ? r.amt : -r.amt)); return [dts(r.ts), esc(r.kind), '<span class="ltr">' + esc(r.ref) + '</span>', (r.dir > 0 ? '<b>' + money(r.amt) + '</b>' : '<span class="neg">-' + money(r.amt) + '</span>'), '<b>' + money(run) + '</b>']; });
    modal({ title: t('sup_stmt') + ' — ' + esc(L(s.name)), wide: true,
      body: '<div class="kpis">' + kpi(t('balance_due'), money(s.balance)) + kpi(t('sup_po_count'), num(db.pos.filter(function (p) { return p.sup === s.id; }).length)) + kpi(t('sup_paid_total'), money((db.supPays || []).filter(function (p) { return p.sup === s.id; }).reduce(function (a, p) { return a + p.amt; }, 0))) + '</div>' +
        table([{ h: t('date') }, { h: t('type') }, { h: t('reference') }, { h: t('amount'), c: 'n' }, { h: t('balance'), c: 'n' }], body, { empty: t('no_data') }),
      foot: [{ label: t('print'), cls: 'ghost', fn: function () { supStatementPrint(s); } }, { label: t('close'), cls: 'ghost', fn: closeModal }] });
  }
  function supStatementPrint(s) {
    var rows = supStatementRows(s), run = 0;
    pfOpen(t('sup_stmt'), function () {
      var body = rows.map(function (r) { run = SM.r2(run + (r.dir > 0 ? r.amt : -r.amt)); return [dts(r.ts), r.kind, r.ref, (r.dir > 0 ? '' : '-') + SM.moneyTxt(r.amt), SM.moneyTxt(run)]; });
      return docHTML({ title: t('sup_stmt'), no: L(s.name), ts: Date.now(), meta: [[t('phone'), '<bdi class="ltr">' + esc(s.phone) + '</bdi>'], [t('balance_due'), SM.moneyTxt(s.balance)]],
        cols: [{ h: t('date') }, { h: t('type') }, { h: t('reference') }, { h: t('amount'), c: 'n' }, { h: t('balance'), c: 'n' }], rows: body, totals: [[t('balance_due'), SM.moneyTxt(s.balance), 1]], foot: esc(L(db.settings.footer)) });
    }, { noLang: true, start: 'a4' });
  }
  function supPayForm(s) {
    modal({ title: t('pay_supplier') + ' — ' + esc(L(s.name)), body: '<p class="msg">' + t('balance_due') + ': <b>' + money(s.balance) + '</b></p>' + field(t('amount'), '<input id="pa" type="number" min="0" step="0.01" value="' + Math.max(0, s.balance) + '" data-autofocus>') + '<div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('save'), cls: 'pri', fn: function () {
      var v = readNum($('#pa')); if (v <= 0) { $('#ferr').textContent = t('err_qty'); return; }
      s.balance = SM.r2(s.balance - v);
      db.supPays.unshift({ id: SM.id('sp', 'supay'), ts: Date.now(), sup: s.id, amt: SM.r2(v), who: SM.actor() });
      SM.audit('sup_pay', L(s.name) + ' · ' + SM.moneyTxt(v));
      SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function partyForm(coll, o) {
    var isNew = !o, sup = coll === 'suppliers'; o = o || { name: ['', ''], phone: '', note: '' };
    modal({ title: (isNew ? t(sup ? 'add_supplier' : 'add_customer') : t('edit')), body: '<div class="grid2">' + field(t('name_ar'), '<input id="p_n0" lang="ar" dir="rtl" value="' + esc(L(o.name[0] || '')) + '">') + field(t('name_en'), '<input id="p_n1" lang="en" dir="ltr" value="' + esc(o.name[1] || '') + '">') + field(t('phone'), '<input id="p_ph" class="ltr" inputmode="tel" value="' + esc(o.phone) + '">', 'full') + (sup ? '' : field(t('tier_label'), '<select id="p_tier"><option value="">' + t('tier_retail') + '</option>' + SM.tierDefs().map(function (x) { return '<option value="' + x.id + '"' + (o.tier === x.id ? ' selected' : '') + '>' + esc(L(x.name)) + '</option>'; }).join('') + '</select>', 'full')) + '</div><div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('save'), cls: 'pri', fn: function () {
        var n0 = $('#p_n0').value.trim(), n1 = $('#p_n1').value.trim(); if (!n0 && !n1) { $('#ferr').textContent = t('err_name'); return; } if (!n0) n0 = n1; if (!n1) n1 = n0;
        if (isNew) { o = sup ? { id: SM.id('s', 'sup'), balance: 0, note: '' } : { id: SM.id('c', 'cust'), points: 0, spent: 0, orders: 0, note: '' }; db[coll].push(o); }
        o.name = [n0, n1]; o.phone = $('#p_ph').value.trim(); if (!sup && $('#p_tier')) o.tier = $('#p_tier').value; SM.save(); closeModal(); toast(t('saved'), 'ok'); if (view === 'pos') rerender(); else rerender();
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  /* ================= CUSTOMERS ================= */
  V.customers = {
    render: function () {
      S.q = S.q || '';
      var open = db.credits.filter(function (c) { return !c.paid; });
      var openTot = open.reduce(function (a, c) { return a + c.amt; }, 0);
      var balTot = db.customers.reduce(function (a, c) { return a + (c.bal || 0); }, 0);
      return head('nav_customers', 'customers_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('add_customer') + '</button>') +
        '<div class="kpis">' + kpi(t('credit_balance'), money(balTot), t('nav_customers') + ': ' + num(db.customers.length)) + kpi(t('credit_note'), money(openTot), t('credit_open_n', num(open.length)), open.length ? 'warn' : '') + '</div>' +
        '<div class="card"><div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_customers')) + '" value="' + esc(S.q) + '" autocomplete="off"></div></div><div id="res">' + this.list() + '</div></div>' +
        '<div class="card">' + ordersCard() + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('credit_note') + '</h3><button class="btn ghost sm" data-act="cnote">' + ic('plus') + t('credit_add') + '</button></div><p class="hint">' + t('credit_note_sub') + '</p>' + this.notes() + '</div>';
    },
    list: function () {
      var q = normAr(digitsToLatin(S.q));
      var rows = db.customers.filter(function (c) { return !q || normAr(c.name[0] + ' ' + c.name[1] + ' ' + c.phone).indexOf(q) >= 0; });
      return table([{ h: t('customer') }, { h: t('phone') }, { h: t('orders'), c: 'n' }, { h: t('total_spent'), c: 'n' }, { h: t('points'), c: 'n' }, { h: t('credit_bal'), c: 'n' }, { h: '', c: 'act' }], rows.map(function (c) {
        return ['<b>' + esc(L(c.name)) + '</b>', '<span class="ltr">' + esc(c.phone) + '</span>', num(c.orders), money(c.spent), num(c.points), (c.bal > 0 ? '<b class="neg">' + money(c.bal) + '</b>' : money(0)), '<button class="btn ghost sm" data-act="view" data-id="' + c.id + '">' + t('view') + '</button>' + (SM.can('canEdit') ? ' <button class="btn ghost sm" data-act="edit" data-id="' + c.id + '">' + ic('edit') + '</button>' : '')];
      }), { empty: t('no_data') });
    },
    notes: function () {
      return table([{ h: t('credit_person') }, { h: t('credit_amt'), c: 'n' }, { h: t('date') }, { h: t('status') }, { h: '', c: 'act' }], db.credits.slice().reverse().map(function (c) {
        return ['<b>' + esc(c.name) + '</b>' + (c.note ? '<div class="sub">' + esc(c.note) + '</div>' : ''), money(c.amt), dts(c.ts), c.paid ? badge(t('credit_paid'), 'ok') : badge(t('credit_owe'), 'warn'), c.paid ? '' : '<button class="btn ghost sm" data-act="cpaid" data-id="' + c.id + '">' + ic('check') + t('credit_mark_paid') + '</button>'];
      }), { empty: t('credit_none') });
    },
    bind: function (m) {
      var self = this; $('#q', m).addEventListener('input', debounce(function (e) { S.q = e.target.value; $('#res', m).innerHTML = self.list(); }, 120));
      m.addEventListener('click', function (e) {
        var ob = e.target.closest('[data-act]');
        if (ob && ob.dataset.act === 'order') { orderForm(); return; }
        if (ob && ob.dataset.act === 'orddone') { var o1 = SM.find('custOrders', ob.dataset.id); if (o1) { o1.status = 'done'; o1.doneTs = Date.now(); SM.audit('order_done', o1.no); SM.save(); toast(t('saved'), 'ok'); rerender(); } return; }
        if (ob && ob.dataset.act === 'ordcancel') { var o2 = SM.find('custOrders', ob.dataset.id); if (o2) { o2.status = 'cancelled'; SM.audit('order_cancel', o2.no); SM.save(); rerender(); } return; }
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act;
        if (a === 'new') partyForm('customers'); else if (a === 'edit') partyForm('customers', SM.find('customers', b.dataset.id));
        else if (a === 'view') custView(SM.find('customers', b.dataset.id));
        else if (a === 'cnote') creditNoteForm();
        else if (a === 'cpaid') { var cd = db.credits.filter(function (x) { return x.id === b.dataset.id; })[0]; if (cd) settleCredit(cd); }
      });
    }
  };
  function creditNoteForm() {
    modal({ title: t('credit_add'), body: field(t('credit_person'), '<input id="cd_n" maxlength="60" data-autofocus>') + field(t('credit_amt'), '<input id="cd_a" type="number" min="0" step="0.01">') + field(t('note'), '<input id="cd_t" maxlength="80">') + '<div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('save'), cls: 'pri', fn: function () {
      var n = $('#cd_n').value.trim(), a = SM.r2(readNum($('#cd_a')));
      if (!n) { $('#ferr').textContent = t('err_name'); return; }
      if (a <= 0) { $('#ferr').textContent = t('err_qty'); return; }
      db.credits.push({ id: 'cd' + (++db.seq.cd), name: n, phone: '', amt: a, note: $('#cd_t').value.trim(), ts: Date.now(), paid: false, paidAt: null });
      SM.save(); closeModal(); toast(t('credit_saved'), 'ok'); rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function settleCredit(cd) {
    var sh = SM.openShift();
    if (!sh) { toast(t('need_shift'), 'warn'); openShiftForm(function () { rerender(); }); return; }
    cd.paid = true; cd.paidAt = Date.now();
    db.cashmoves.push({ id: SM.id('cm', 'cm'), ts: cd.paidAt, shift: sh.id, amount: SM.r2(cd.amt), reason: t('credit_mark_paid') + ': ' + cd.name });
    SM.save(); toast(t('credit_paid_ok'), 'ok'); rerender();
  }
  function creditPayForm(c) {
    modal({ title: t('receive_payment') + ' — ' + esc(L(c.name)), body: '<p class="msg">' + t('credit_balance') + ': <b>' + money(c.bal) + '</b></p>' + field(t('amount'), '<input id="cp_a" type="number" min="0" step="0.01" value="' + c.bal + '" data-autofocus>', '', t('credit_pay_hint')) + '<div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('save'), cls: 'pri', fn: function () {
      var sh = SM.openShift(); if (!sh) { closeModal(); toast(t('need_shift'), 'warn'); openShiftForm(function () { rerender(); }); return; }
      var v = SM.r2(readNum($('#cp_a'))); if (v <= 0) { $('#ferr').textContent = t('err_qty'); return; }
      if (v > c.bal + 0.001) { $('#ferr').textContent = t('err_qty'); return; }
      c.bal = SM.r2(c.bal - v); c.ledger = c.ledger || []; c.ledger.push({ ts: Date.now(), type: 'pay', amt: -v, ref: '', shift: sh.id });
      db.cashmoves.push({ id: SM.id('cm', 'cm'), ts: Date.now(), shift: sh.id, amount: v, reason: t('credit_row_pay') + ': ' + L(c.name) });
      SM.save(); closeModal(); toast(t('credit_paid_ok'), 'ok'); rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function custView(c) {
    var ss = db.sales.filter(function (s) { return s.cust === c.id; }).reverse();
    var lg = (c.ledger || []).slice().reverse();
    var led = lg.length ? table([{ h: t('date') }, { h: t('note') }, { h: t('amount'), c: 'n' }], lg.slice(0, 20).map(function (x) {
      return [dts(x.ts), (x.type === 'sale' ? t('credit_row_sale') : (x.type === 'return' ? t('credit_row_ret') : t('credit_row_pay'))) + (x.ref ? ' <span class="ltr sub">' + esc(x.ref) + '</span>' : ''), (x.amt > 0 ? '<b class="neg">' + money(x.amt) + '</b>' : '<b class="pos">' + money(-x.amt) + '</b>')];
    })) : '';
    modal({ title: esc(L(c.name)), wide: true, body: '<div class="kvs"><div><span>' + t('phone') + '</span><b class="ltr">' + esc(c.phone) + '</b></div><div><span>' + t('orders') + '</span><b>' + num(c.orders) + '</b></div><div><span>' + t('total_spent') + '</span><b>' + money(c.spent) + '</b></div><div><span>' + t('points') + '</span><b>' + num(c.points) + '</b></div><div><span>' + t('credit_bal') + '</span><b class="' + (c.bal > 0 ? 'neg' : '') + '">' + money(c.bal || 0) + '</b></div></div>' +
      (led ? '<h3>' + t('credit_stmt') + '</h3>' + led : '') +
      table([{ h: t('invoice') }, { h: t('date') }, { h: t('total'), c: 'n' }, { h: '' }], ss.slice(0, 30).map(function (s) { return ['<b class="ltr">' + esc(s.no) + '</b>', dts(s.ts), money(s.total), '<button class="btn ghost sm" data-sid="' + s.id + '">' + t('view') + '</button>']; })),
      foot: (c.bal > 0 ? [{ label: t('receive_payment'), cls: 'pri', fn: function () { closeModal(); creditPayForm(c); } }] : []).concat([{ label: t('close'), cls: 'ghost', fn: closeModal }]), onOpen: function (el) { el.addEventListener('click', function (e) { var b = e.target.closest('[data-sid]'); if (b) { closeModal(); invoiceView(SM.find('sales', b.dataset.sid)); } }); } });
  }

  /* ================= SALES / INVOICES / RETURNS ================= */
  function soldReturnedQty(sale, pid) { var q = 0; db.returns.forEach(function (r) { if (r.sale === sale.id) r.lines.forEach(function (l) { if (l.pid === pid) q += l.qty; }); }); return SM.r3(q); }
  function payStateBadge(s) {
    var st = s.payStatus || ((s.pay && s.pay.credit) ? 'partial' : 'paid');
    if (st === 'paid') return badge(t('pay_state_paid'), 'ok');
    if (st === 'unpaid') return badge(t('pay_state_unpaid'), 'warn');
    return badge(t('pay_state_partial', money(s.due || 0)), 'warn');
  }
  function saleStatus(s) { if (s.status === 'void') return badge(t('st_void'), 'bad'); var r = SM.saleReturned(s); if (r <= 0) return badge(t('st_done'), 'ok'); return r >= s.total - 0.005 ? badge(t('st_returned'), 'bad') : badge(t('st_part_ret'), 'warn'); }
  V.sales = {
    render: function () {
      S.tab = S.tab || 'inv'; S.q = S.q || ''; S.pm = S.pm || ''; S.from = S.from || ''; S.to = S.to || '';
      var tabs = '<div class="tabs" role="tablist">' + ['inv', 'ret'].map(function (k) { return '<button role="tab" class="tab' + (S.tab === k ? ' on' : '') + '" data-tab="' + k + '" aria-selected="' + (S.tab === k) + '">' + t('tab_' + k) + '</button>'; }).join('') + '</div>';
      var filters = S.tab === 'inv' ? '<div class="filters"><div class="searchbox">' + ic('search') + '<input id="q" type="search" placeholder="' + esc(t('search_invoices')) + '" value="' + esc(S.q) + '" autocomplete="off"></div><select id="fpm" aria-label="' + esc(t('payment')) + '">' + opts([['', t('all_pay')], ['cash', t('pay_cash')], ['card', t('pay_card')], ['wallet', t('pay_wallet')], ['instapay', t('pay_instapay')], ['credit', t('pay_credit')]], S.pm) + '</select><label class="dl">' + t('from') + ' <input type="date" id="dfrom" value="' + S.from + '"></label><label class="dl">' + t('to') + ' <input type="date" id="dto" value="' + S.to + '"></label></div>' : '';
      return head('nav_sales', 'sales_sub', '<button class="btn ghost" data-act="exp">' + ic('download') + t('export_csv') + '</button>') + tabs + '<div class="card">' + filters + '<div id="res">' + (S.tab === 'inv' ? this.list() : this.rets()) + '</div></div>';
    },
    list: function () {
      var q = S.q.trim().toLowerCase(), from = S.from ? new Date(S.from + 'T00:00:00').getTime() : 0, to = S.to ? new Date(S.to + 'T23:59:59').getTime() : Infinity;
      var rows = db.sales.slice().reverse().filter(function (s) {
        if (S.pm && !s.pay[S.pm]) return false; if (s.ts < from || s.ts > to) return false;
        if (q) { var c = s.cust && SM.find('customers', s.cust); if ((s.no + ' ' + (c ? c.name.join(' ') : '')).toLowerCase().indexOf(q) < 0) return false; } return true;
      });
      var tot = rows.reduce(function (a, s) { return a + s.total; }, 0), lim = S.lim || 150;
      return table([{ h: t('invoice') }, { h: t('date') }, { h: t('cashier') }, { h: t('customer') }, { h: t('items'), c: 'n' }, { h: t('total'), c: 'n' }, { h: t('payment') }, { h: t('status') }, { h: '', c: 'act' }], rows.slice(0, lim).map(function (s) {
        var r = ['<b class="ltr">' + esc(s.no) + '</b>', dts(s.ts), esc(L(s.cashier)), custName(s.cust), num(s.lines.length), '<b>' + money(s.total) + '</b>', Object.keys(s.pay).filter(function (k) { return s.pay[k]; }).map(payLabel).join(' + '), saleStatus(s), '<button class="btn ghost sm" data-act="view" data-id="' + s.id + '">' + t('view') + '</button>'];
        r.attr = 'data-id="' + s.id + '"'; return r;
      }), { empty: t('no_data') }) + '<div class="tfoot">' + t('n_invoices', num(rows.length)) + ' · ' + t('total') + ': <b>' + money(tot) + '</b>' + (rows.length > lim ? ' · ' + t('showing_n', num(lim), num(rows.length)) + ' <button class="btn ghost sm" data-act="more">' + t('show_more') + '</button>' : '') + '</div>';
    },
    rets: function () {
      return table([{ h: t('number') }, { h: t('date') }, { h: t('invoice') }, { h: t('reason') }, { h: t('refund_method') }, { h: t('refund_total'), c: 'n' }, { h: '', c: 'act' }], db.returns.slice().reverse().map(function (r) {
        var s = SM.find('sales', r.sale); return ['<b class="ltr">' + esc(r.no) + '</b>', dts(r.ts), '<span class="ltr">' + esc(s ? s.no : '') + '</span>', esc(t('rr_' + r.reason)), esc(payLabel(r.method)), '<b>' + money(r.refund) + '</b>', printButtons(r.id, '')];
      }), { empty: t('no_returns') });
    },
    bind: function (m) {
      var self = this, res = $('#res', m), up = function () { res.innerHTML = S.tab === 'inv' ? self.list() : self.rets(); if (S.tab === 'ret') bindRetPrint(); };
      function bindRetPrint() { bindPrintButtons(res, function (id) { var r = SM.find('returns', id); return function (f) { pfOpen(r.no, returnDocBuilder(r), { start: f }); }; }); }
      if (S.tab === 'ret') bindRetPrint();
      m.addEventListener('click', function (e) {
        var tb = e.target.closest('[data-tab]'); if (tb) { S.tab = tb.dataset.tab; rerender(); return; }
        var b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'more') { S.lim = (S.lim || 150) + 150; up(); return; }
        if (b.dataset.act === 'view') invoiceView(SM.find('sales', b.dataset.id));
        if (b.dataset.act === 'exp') { var rows = [['invoice', 'date', 'cashier', 'customer', 'items', 'subtotal', 'discount', 'vat', 'total', 'cash', 'card', 'wallet', 'instapay', 'returned']]; db.sales.forEach(function (s) { var c = s.cust && SM.find('customers', s.cust); rows.push([s.no, new Date(s.ts).toISOString(), L(s.cashier), c ? L(c.name) : '', s.lines.length, s.sub, s.cd, s.tax, s.total, s.pay.cash || 0, s.pay.card || 0, s.pay.wallet || 0, s.pay.instapay || 0, SM.saleReturned(s)]); }); SM.download('invoices.csv', SM.csv(rows)); }
      });
      var q = $('#q', m); if (!q) return;
      q.addEventListener('input', debounce(function (e) { S.q = e.target.value; up(); }, 120));
      $('#fpm', m).addEventListener('change', function (e) { S.pm = e.target.value; up(); });
      $('#dfrom', m).addEventListener('change', function (e) { S.from = e.target.value; up(); }); $('#dto', m).addEventListener('change', function (e) { S.to = e.target.value; up(); });
    }
  };
  function invoiceView(s) {
    if (!s) return;
    var ret = SM.saleReturned(s);
    var body = '<div class="kvs"><div><span>' + t('date') + '</span><b>' + dts(s.ts) + '</b></div><div><span>' + t('cashier') + '</span><b>' + esc(L(s.cashier)) + '</b></div><div><span>' + t('customer') + '</span><b>' + custName(s.cust) + '</b></div>' + (s.offer ? '<div><span>' + t('offer_word') + '</span><b>' + esc(L(s.offerName)) + '</b></div>' : '') + (s.tier ? '<div><span>' + t('tier_label') + '</span><b>' + esc(SM.tierName(s.tier)) + '</b></div>' : '') + '<div><span>' + t('status') + '</span><b>' + saleStatus(s) + '</b></div><div><span>' + t('inv_paystate') + '</span><b>' + payStateBadge(s) + '</b></div><div><span>' + t('pay_methods') + '</span><b>' + (Object.keys(s.pay || {}).filter(function (k) { return s.pay[k]; }).map(function (k) { return payLabel(k) + ' ' + money(s.pay[k]) + (k === 'wallet' && s.walletTo ? ' ← ' + s.walletTo : ''); }).join(' · ') || '-') + '</b></div></div>' +
      table([{ h: t('item') }, { h: t('qty'), c: 'n' }, { h: t('price'), c: 'n' }, { h: t('disc'), c: 'n' }, { h: t('amount'), c: 'n' }, { h: t('returned'), c: 'n' }], s.lines.map(function (l) { return [saleLineName(l) + '<div class="sub cd">' + esc(l.code) + '</div>', qtyF(l.qty, l.unit), money(l.price), l.disc ? num(l.disc) + '%' : '-', money(l.net), qtyS(soldReturnedQty(s, l.pid))]; })) +
      '<div class="invtot"><div><span>' + t('subtotal') + '</span><b>' + money(s.sub) + '</b></div>' + (s.cd ? '<div><span>' + t('discount') + '</span><b>-' + money(s.cd) + '</b></div>' : '') + '<div><span>' + t('vat_incl', num(db.settings.vat) + '%') + '</span><b>' + money(s.tax) + '</b></div><div class="big"><span>' + t('total') + '</span><b>' + money(s.total) + '</b></div>' +
      Object.keys(s.pay).filter(function (k) { return s.pay[k]; }).map(function (k) { return '<div><span>' + payLabel(k) + '</span><b>' + money(s.pay[k]) + '</b></div>'; }).join('') + (s.change ? '<div><span>' + t('change') + '</span><b>' + money(s.change) + '</b></div>' : '') + (ret ? '<div class="neg"><span>' + t('returned') + '</span><b>' + money(ret) + '</b></div>' : '') + '</div>' + printButtons(s.id);
    var cu = s.cust ? SM.find('customers', s.cust) : null;
    var vfoot = s.status === 'void' ? [{ label: t('voided_badge'), cls: 'ghost', fn: function () { closeModal(); } }] : [{ label: ic('trash') + t('return_items'), cls: 'ghost', fn: function () { closeModal(); returnForm(s); } }, { label: t('void_inv'), cls: 'ghost', fn: function () { closeModal(); voidForm(s); } }];
    if (cu && cu.phone) vfoot.unshift({ label: t('wa_send'), cls: 'ghost', fn: function () { window.open(waHref(saleWaText(s), cu.phone), '_blank'); } });
    else vfoot.unshift({ label: t('wa_send'), cls: 'ghost', fn: function () { toast(t('wa_need_phone'), 'warn'); } });
    modal({ title: t('invoice') + ' <span class="ltr">' + esc(s.no) + '</span>', wide: true, body: body, foot: vfoot.concat([{ label: t('close'), cls: 'ghost', fn: closeModal }]), onOpen: function (el) { bindPrintButtons(el, function () { return function (f) { printSale(s, f); }; }); } });
  }
  function voidForm(s) {
    if (!s || s.status === 'void') return;
    modal({ title: t('void_inv') + ' — ' + esc(s.no), body: '<p class="hint">' + t('void_hint') + '</p>' +
      field(t('reason'), '<select id="vd_why">' + opts(['wrong', 'changed', 'damaged', 'dup', 'other'].map(function (k) { return [k, t('vr_' + k)]; }), 'wrong') + '</select>') +
      field(t('note'), '<input id="vd_note" maxlength="80">', 'full'),
      foot: [{ label: t('void_inv'), cls: 'pri', fn: go }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    function go() {
      var why = $('#vd_why').value, note = $('#vd_note').value.trim();
      closeModal();
      managerAsk(t('void_inv') + ' — ' + s.no, function (mgr) {
        s.status = 'void'; s.voidWhy = why; s.voidNote = note; s.voidBy = L(mgr.name); s.voidTs = Date.now();
        s.lines.forEach(function (l) { SM.move(l.pid, db.settings.posLoc, l.qty, 'void', s.no, ''); });
        SM.audit('void_invoice', s.no + ' · ' + t('vr_' + why) + (note ? ' · ' + note : '') + ' · ' + SM.moneyTxt(s.total) + ' · ' + L(mgr.name));
        SM.save(); toast(t('void_done', s.no), 'ok'); rerender();
      });
    }
  }
  function returnForm(s) {
    var sh = SM.openShift();
    var ls = s.lines.map(function (l) { return { l: l, max: SM.r3(l.qty - soldReturnedQty(s, l.pid)) }; });
    if (!ls.some(function (x) { return x.max > 0; })) { alertBox(t('return_items'), t('nothing_to_return')); return; }
    var body = '<p class="hint">' + t('return_hint') + '</p>' + table([{ h: t('item') }, { h: t('sold'), c: 'n' }, { h: t('can_return'), c: 'n' }, { h: t('return_qty'), c: 'n' }], ls.map(function (x, i) {
      return [saleLineName(x.l), qtyF(x.l.qty, x.l.unit), qtyS(x.max), x.max > 0 ? '<input class="qty" type="number" min="0" max="' + x.max + '" step="' + (x.l.unit === 'kg' ? '0.001' : '1') + '" value="0" data-i="' + i + '">' : '-'];
    }), { stack: false }) + '<div class="grid2">' + field(t('reason'), '<select id="rt_why">' + opts(['changed', 'damaged', 'wrong', 'expired'].map(function (k) { return [k, t('rr_' + k)]; }), 'changed') + '</select>') +
      field(t('refund_method'), '<select id="rt_m">' + opts(Object.keys(s.pay).filter(function (k) { return s.pay[k]; }).concat(s.pay.cash ? [] : ['cash']).map(function (k) { return [k, payLabel(k)]; }), s.pay.cash ? 'cash' : Object.keys(s.pay)[0]) + '</select>') + '</div>' +
      '<label class="chk"><input type="checkbox" id="rt_restock" checked> ' + t('restock_floor') + '</label><div class="invtot"><div class="big"><span>' + t('refund_total') + '</span><b id="rt_total">' + money(0) + '</b></div></div><div class="formerr" id="ferr" role="alert"></div>';
    modal({ title: t('return_items') + ' — ' + esc(s.no), wide: true, body: body, foot: [{ label: t('confirm_return'), cls: 'pri', fn: commit }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
      el.addEventListener('input', upd);
    } });
    function vals() { return ls.map(function (x, i) { var inp = $('[data-i="' + i + '"]'); var q = inp ? Math.max(0, Math.min(x.max, readNum(inp))) : 0; return q; }); }
    function refund() { var q = vals(), tot = 0; q.forEach(function (v, i) { var l = ls[i].l; tot += l.amt * v / l.qty; }); return SM.r2(tot); }
    function upd() { $('#rt_total').innerHTML = money(refund()); }
    function commit() {
      var q = vals(), tot = refund(); if (tot <= 0) { $('#ferr').textContent = t('err_qty'); return; }
      var method = $('#rt_m').value; if (method === 'cash' && !sh) { $('#ferr').textContent = t('err_need_shift'); return; }
      var r = { id: SM.id('r', 'ret'), no: 'RET-' + String(db.seq.ret).padStart(3, '0'), ts: Date.now(), sale: s.id, shift: sh ? sh.id : null, method: method, reason: $('#rt_why').value, refund: tot, lines: [] };
      q.forEach(function (v, i) { if (v > 0) { var l = ls[i].l; r.lines.push({ pid: l.pid, code: l.code, name: l.name, unit: l.unit, qty: v, amt: SM.r2(l.amt * v / l.qty), tax: SM.r2(l.tax * v / l.qty), cost: l.cost }); if ($('#rt_restock').checked) SM.move(l.pid, 'floor', v, 'return', r.no, s.no); } });
      db.returns.push(r); if (s.cust) { var c = SM.find('customers', s.cust); if (c) { c.spent = SM.r2(Math.max(0, c.spent - tot)); var pt = Math.min(c.points, Math.floor(tot / 10)); c.points -= pt; if (method === 'credit') { c.bal = SM.r2(Math.max(0, (c.bal || 0) - tot)); (c.ledger = c.ledger || []).push({ ts: r.ts, type: 'return', amt: -tot, ref: r.no, shift: sh ? sh.id : null }); } } }
      SM.save(); closeModal(); toast(t('return_done', r.no), 'ok'); rerender(); setTimeout(function () { pfOpen(r.no, returnDocBuilder(r), { start: db.settings.fmt }); }, 50);
    }
  }

  /* ================= SHIFTS ================= */
  function openShiftForm(after) {
    modal({ title: t('open_shift'), body: field(t('opening_cash'), '<input id="os" type="number" min="0" step="0.01" value="500" data-autofocus>', '', t('opening_hint')) + field(t('cashier'), '<input id="oc" value="' + esc(L(SM.staff().role === 'cashier' ? SM.staff().name : db.settings.cashier)) + '">'), foot: [{ label: t('open_shift'), cls: 'pri', fn: function () {
      var v = Math.max(0, readNum($('#os'))), nm = $('#oc').value.trim() || L(db.settings.cashier);
      var sh = { id: SM.id('sh', 'shift'), no: db.seq.shift, cashier: nm, openedAt: Date.now(), opening: SM.r2(v), closedAt: null, counted: null, expected: null, diff: null, note: '' };
      db.shifts.push(sh); SM.save(); closeModal(); toast(t('shift_opened'), 'ok'); if (after) after(); else rerender(); updateShiftChip();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  V.shifts = {
    render: function () {
      var sh = SM.openShift(), h = head('nav_shifts', 'shifts_sub', sh ? '<button class="btn ghost" data-act="cashmove">' + ic('cash') + t('cash_move') + '</button><button class="btn danger" data-act="close">' + t('close_shift') + '</button>' : '<button class="btn pri" data-act="open">' + ic('plus') + t('open_shift') + '</button>');
      var cur = '';
      if (sh) {
        var tt = SM.shiftTotals(sh);
        cur = '<div class="card"><div class="cardhead"><h3>' + t('current_shift') + ' #' + num(sh.no) + '</h3>' + badge(t('shift_open'), 'ok') + '</div><div class="kvs"><div><span>' + t('cashier') + '</span><b>' + esc(L(sh.cashier)) + '</b></div><div><span>' + t('opened') + '</span><b>' + esc(SM.dtF(sh.openedAt)) + '</b></div><div><span>' + t('orders') + '</span><b>' + num(tt.orders) + '</b></div><div><span>' + t('total_sales') + '</span><b>' + money(tt.sales) + '</b></div></div>' + this.recon(sh, tt) + '</div>';
      } else cur = '<div class="card empty-state">' + ic('shifts', 'big') + '<h3>' + t('no_open_shift') + '</h3><p>' + t('no_open_shift_text') + '</p></div>';
      var hist = db.shifts.filter(function (x) { return x.closedAt; }).slice().reverse().slice(0, 40);
      return h + cur + '<div class="card"><h3>' + t('shift_history') + '</h3>' + table([{ h: '#' }, { h: t('cashier') }, { h: t('opened') }, { h: t('closed') }, { h: t('expected_cash'), c: 'n' }, { h: t('counted_cash'), c: 'n' }, { h: t('difference'), c: 'n' }, { h: '', c: 'act' }], hist.map(function (x) {
        var diff = SM.r2(x.counted - x.expected);
        return ['<b>' + num(x.no) + '</b>', esc(L(x.cashier)), dtcell(x.openedAt), dtcell(x.closedAt), money(x.expected), money(x.counted), '<b class="' + (diff < 0 ? 'neg' : (diff > 0 ? 'pos' : '')) + '">' + (diff > 0 ? '+' : '') + money(diff) + '</b>', '<button class="btn ghost sm" data-act="rep" data-id="' + x.id + '">' + ic('print') + t('report') + '</button>'];
      }), { empty: t('no_data'), cls: 'tfx' }) + '</div>';
    },
    recon: function (sh, tt) {
      return '<table class="recon"><tbody><tr><td>' + t('opening_cash') + '</td><td>' + money(sh.opening) + '</td></tr><tr><td>' + t('cash_sales') + '</td><td>' + money(tt.cash) + '</td></tr><tr><td>' + t('cash_refunds') + '</td><td>-' + money(tt.refCash) + '</td></tr><tr><td>' + t('cash_in') + '</td><td>' + money(tt.cin) + '</td></tr><tr><td>' + t('cash_out') + '</td><td>-' + money(tt.cout) + '</td></tr><tr class="big"><td>' + t('expected_cash') + '</td><td>' + money(tt.expected) + '</td></tr><tr class="sep"><td>' + t('card_sales') + '</td><td>' + money(tt.card) + '</td></tr><tr><td>' + t('wallet_sales') + '</td><td>' + money(tt.wallet) + '</td></tr>' + Object.keys(tt.walletBy || {}).map(function (k) { return '<tr class="walby"><td>&nbsp;&nbsp;' + t('wallet_to') + ' <span class="ltr">' + esc(k) + '</span></td><td>' + money(tt.walletBy[k]) + '</td></tr>'; }).join('') + '<tr><td>' + t('instapay_sales') + '</td><td>' + money(tt.instapay || 0) + '</td></tr><tr><td>' + t('credit_sales') + '</td><td>' + money(tt.credit || 0) + '</td></tr></tbody></table>';
    },
    bind: function (m) {
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act, sh = SM.openShift();
        if (a === 'open') openShiftForm(); else if (a === 'cashmove') cashMoveForm(sh); else if (a === 'close') closeShiftForm(sh);
        else if (a === 'rep') { var x = SM.find('shifts', b.dataset.id); pfOpen('Shift ' + x.no, shiftDocBuilder(x), { start: db.settings.fmt }); }
      });
    }
  };
  function cashMoveForm(sh) {
    modal({ title: t('cash_move'), body: '<div class="grid2">' + field(t('type'), '<select id="cm_t">' + opts([['in', t('cash_in')], ['out', t('cash_out')]], 'out') + '</select>') + field(t('amount'), '<input id="cm_a" type="number" min="0" step="0.01" data-autofocus>') + field(t('reason'), '<input id="cm_r" maxlength="60">', 'full') + '</div><div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('save'), cls: 'pri', fn: function () {
      var a = readNum($('#cm_a')); if (a <= 0) { $('#ferr').textContent = t('err_qty'); return; } var out = $('#cm_t').value === 'out';
      db.cashmoves.push({ id: SM.id('cm', 'cm'), ts: Date.now(), shift: sh.id, amount: out ? -a : a, reason: $('#cm_r').value }); SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender();
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function closeShiftForm(sh) {
    var tt = SM.shiftTotals(sh);
    modal({ title: t('close_shift'), body: V.shifts.recon(sh, tt) + field(t('counted_cash'), '<input id="cs_c" type="number" min="0" step="0.01" data-autofocus>', '', t('count_hint')) + '<div class="diffbox" id="cs_d">' + t('difference') + ': —</div>' + field(t('note'), '<input id="cs_n" maxlength="100">') + '<div class="formerr" id="ferr" role="alert"></div>', foot: [{ label: t('close_shift'), cls: 'danger', fn: function () {
      var v = $('#cs_c').value; if (v === '') { $('#ferr').textContent = t('err_count'); $('#cs_c').focus(); return; }
      v = SM.r2(readNum($('#cs_c'))); sh.counted = v; sh.expected = tt.expected; sh.diff = SM.r2(v - tt.expected); sh.closedAt = Date.now(); sh.note = $('#cs_n').value; SM.save(); closeModal(); cart = { lines: [], disc: { type: 'pct', v: 0 }, cust: null, sel: -1 }; toast(t('shift_closed'), 'ok'); rerender(); updateShiftChip();
      setTimeout(function () { pfOpen('Shift ' + sh.no, shiftDocBuilder(sh), { start: db.settings.fmt }); }, 50);
    } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
      $('#cs_c', el).addEventListener('input', function (e) { var d = SM.r2(readNum(e.target) - tt.expected), box = $('#cs_d', el); box.className = 'diffbox ' + (d === 0 ? 'ok' : (d < 0 ? 'bad' : 'warn')); box.innerHTML = t('difference') + ': <b>' + (d > 0 ? '+' : '') + money(d) + '</b> · ' + t(d === 0 ? 'balanced' : (d < 0 ? 'short' : 'over')); });
    } });
  }

  /* ================= DASHBOARD ================= */
  function startOfDay(off) { var d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (off || 0)); return d.getTime(); }
  function barChart(byDay, days) {
    var keys = [], i; for (i = days - 1; i >= 0; i--) keys.push(SM.dayKey(startOfDay(i)));
    var max = Math.max.apply(null, keys.map(function (k) { return byDay[k] || 0; }).concat([1]));
    return '<div class="bars" role="img" aria-label="' + esc(t('sales_by_day')) + '">' + keys.map(function (k, idx) {
      var v = byDay[k] || 0; return '<div class="bar"><i style="height:' + Math.max(2, Math.round(v / max * 100)) + '%" title="' + esc(SM.dayLabel(k) + ': ' + SM.moneyTxt(v)) + '"></i><span>' + (days <= 14 || idx % 5 === 0 ? esc(SM.dayLabel(k)) : '') + '</span></div>';
    }).join('') + '</div>';
  }
  V.dash = {
    render: function () {
      var today = SM.agg(startOfDay(0), Date.now()), yest = SM.agg(startOfDay(1), startOfDay(0) - 1), wk = SM.agg(startOfDay(13), Date.now());
      var low = db.products.filter(function (p) { return SM.isLow(p); }).sort(function (a, b) { return SM.stockTotal(a.id) - SM.stockTotal(b.id); });
      var val = 0; db.products.forEach(function (p) { val += Math.max(0, SM.stockTotal(p.id)) * SM.costOf(p); });
      var delta = yest.revenue > 0 ? Math.round((today.revenue - yest.revenue) / yest.revenue * 100) : 0;
      var top = Object.keys(wk.byProd).map(function (k) { return [k, wk.byProd[k]]; }).sort(function (a, b) { return b[1].rev - a[1].rev; }).slice(0, 6);
      var sh = SM.openShift();
      return head('nav_dash', 'dash_sub', '<a class="btn pri" href="#/pos">' + ic('pos') + t('open_pos') + '</a>') +
        '<div class="kpis">' + kpi(t('sales_today'), money(today.revenue), t('vs_yesterday', (delta >= 0 ? '+' : '') + num(delta) + '%')) + kpi(t('orders_today'), num(today.orders), t('avg_basket') + ': ' + money(today.orders ? today.revenue / today.orders : 0)) + kpi(t('profit_today'), money(today.profit), t('margin') + ': ' + SM.pct(today.revenue ? today.profit / today.revenue * 100 : 0)) + kpi(t('low_stock_items'), num(low.length), t('stock_value_cost') + ': ' + money(val), low.length ? 'warn' : '') + '</div>' +
        '<div class="two"><div class="card"><div class="cardhead"><h3>' + t('last_14') + '</h3></div>' + barChart(wk.byDay, 14) + '</div><div class="card"><div class="cardhead"><h3>' + t('shift_now') + '</h3></div>' + (sh ? '<p>' + badge(t('shift_open'), 'ok') + ' ' + esc(L(sh.cashier)) + ' · ' + esc(SM.timeF(sh.openedAt)) + '</p><p>' + t('expected_cash') + ': <b>' + money(SM.shiftTotals(sh).expected) + '</b></p><p>' + t('credit_sales') + ': <b>' + money(SM.shiftTotals(sh).credit || 0) + '</b></p><a class="btn ghost sm" href="#/shifts">' + t('nav_shifts') + '</a>' : '<p>' + badge(t('shift_closed_chip'), 'warn') + '</p><a class="btn pri sm" href="#/shifts">' + t('open_shift') + '</a>') + '</div></div>' +
        '<div class="two"><div class="card"><div class="cardhead"><h3>' + t('low_stock') + '</h3><a href="#/inventory" class="lnk">' + t('view_all') + '</a></div>' + table([{ h: t('product') }, { h: t('loc_floor'), c: 'n' }, { h: t('loc_room'), c: 'n' }, { h: t('status') }], low.slice(0, 7).map(function (p) { return [pname(p), '<b class="' + (SM.stock(p.id, 'floor') <= SM.thr(p, 'floor') ? 'neg' : '') + '">' + qtyS(SM.stock(p.id, 'floor')) + '</b>', '<b class="' + (SM.stock(p.id, 'room') <= SM.thr(p, 'room') ? 'neg' : '') + '">' + qtyS(SM.stock(p.id, 'room')) + '</b>', stockBadge(p)]; }), { empty: t('all_good') }) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('top_products') + ' <small>(' + t('last_14') + ')</small></h3></div>' + table([{ h: t('product') }, { h: t('qty'), c: 'n' }, { h: t('revenue'), c: 'n' }], top.map(function (x) { var p = SM.prod(x[0]); return [p ? pname(p) : '-', qtyS(x[1].qty), money(x[1].rev)]; })) + '</div></div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('exp_card') + '</h3><a href="#/expiry" class="lnk">' + t('view_all') + '</a></div>' + table([{ h: t('product') }, { h: t('exp_date') }, { h: t('days_left'), c: 'n' }, { h: t('status') }], expList().filter(function (x) { return x.d <= 30; }).slice(0, 6).map(function (x) { return [pname(x.p), '<span class="cd">' + esc(x.p.exp) + '</span>', '<b class="' + (x.d < 0 ? 'neg' : '') + '" dir="ltr">' + num(x.d) + '</b>', expBadge(x.d)]; }), { empty: t('exp_none') }) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('recent_sales') + '</h3><a href="#/sales" class="lnk">' + t('view_all') + '</a></div>' + table([{ h: t('invoice') }, { h: t('date') }, { h: t('customer') }, { h: t('total'), c: 'n' }, { h: t('payment') }], db.sales.slice(-6).reverse().map(function (s) { return ['<b class="ltr">' + esc(s.no) + '</b>', dts(s.ts), custName(s.cust), money(s.total), Object.keys(s.pay).filter(function (k) { return s.pay[k]; }).map(payLabel).join(' + ')]; })) + '</div>';
    }
  };

  /* ================= REPORTS ================= */
  function range(k) {
    var e = Date.now(); if (k === 'today') return [startOfDay(0), e]; if (k === 'yesterday') return [startOfDay(1), startOfDay(0) - 1]; if (k === '7') return [startOfDay(6), e]; if (k === '30') return [startOfDay(29), e];
    if (k === 'month') { var d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return [+d, e]; }
    return [S.from ? new Date(S.from + 'T00:00:00').getTime() : 0, S.to ? new Date(S.to + 'T23:59:59').getTime() : e];
  }
  V.reports = {
    render: function () {
      S.tab = S.tab || 'sales'; S.rk = S.rk || '7'; S.from = S.from || ''; S.to = S.to || '';
      var tabs = '<div class="tabs" role="tablist">' + ['sales', 'products', 'profit', 'stockval', 'cmp'].map(function (k) { return '<button role="tab" class="tab' + (S.tab === k ? ' on' : '') + '" data-tab="' + k + '" aria-selected="' + (S.tab === k) + '">' + t('rep_' + k) + '</button>'; }).join('') + '</div>';
      var chips = S.tab === 'stockval' ? '' : '<div class="chips" role="group" aria-label="' + esc(t('period')) + '">' + ['today', 'yesterday', '7', '30', 'month', 'custom'].map(function (k) { return '<button class="chip' + (S.rk === k ? ' on' : '') + '" data-rk="' + k + '">' + t('per_' + k) + '</button>'; }).join('') + (S.rk === 'custom' ? '<input type="date" id="dfrom" value="' + S.from + '" aria-label="' + esc(t('from')) + '"><input type="date" id="dto" value="' + S.to + '" aria-label="' + esc(t('to')) + '">' : '') + '</div>';
      return head('nav_reports', 'reports_sub', '<button class="btn ghost" data-act="exp">' + ic('download') + t('export_csv') + '</button><button class="btn pri" data-act="print">' + ic('print') + t('print') + '</button>') + tabs + chips + '<div id="res">' + this['t_' + S.tab]() + '</div>';
    },
    data: function () { var r = range(S.rk); return { r: r, a: SM.agg(r[0], r[1]) }; },
    t_sales: function () {
      var d = this.data(), a = d.a, days = Math.max(1, Math.min(30, Math.round((d.r[1] - d.r[0]) / 86400e3)));
      var keys = Object.keys(a.byDay).sort().reverse();
      return '<div class="kpis">' + kpi(t('revenue'), money(a.revenue), t('net_of_returns')) + kpi(t('orders'), num(a.orders), t('avg_basket') + ': ' + money(a.orders ? a.revenue / a.orders : 0)) + kpi(t('items_sold'), qty2(a.items)) + kpi(t('refunds'), money(a.refunds), t('discounts') + ': ' + money(a.disc)) + '</div>' +
        '<div class="two"><div class="card"><div class="cardhead"><h3>' + t('sales_by_day') + '</h3></div>' + barChart(a.byDay, Math.min(30, Math.max(7, days))) + '</div><div class="card"><div class="cardhead"><h3>' + t('by_payment') + '</h3></div>' + table([{ h: t('payment') }, { h: t('amount'), c: 'n' }, { h: '%', c: 'n' }], ['cash', 'card', 'wallet', 'instapay'].map(function (k) { var v = a.pay[k] || 0; return [payLabel(k), money(v), SM.pct(a.revenue ? v / a.revenue * 100 : 0)]; })) + '</div></div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('daily_table') + '</h3></div>' + table([{ h: t('date') }, { h: t('revenue'), c: 'n' }, { h: t('cogs'), c: 'n' }, { h: t('profit'), c: 'n' }], keys.map(function (k) { return [esc(SM.dayLabel(k)), money(a.byDay[k]), money(a.byDayCost[k] || 0), '<b class="' + ((a.byDayProfit[k] || 0) < 0 ? 'neg' : 'pos') + '">' + money(a.byDayProfit[k] || 0) + '</b>']; })) + '</div>';
    },
    prodRows: function () { var a = this.data().a; return Object.keys(a.byProd).map(function (k) { return [SM.prod(k), a.byProd[k]]; }).filter(function (x) { return x[0]; }).sort(function (x, y) { return y[1].rev - x[1].rev; }); },
    t_products: function () {
      var rows = this.prodRows();
      return '<div class="card"><div class="cardhead"><h3>' + t('best_sellers') + '</h3></div>' + table([{ h: '#' }, { h: t('product') }, { h: t('category') }, { h: t('qty'), c: 'n' }, { h: t('revenue'), c: 'n' }, { h: t('profit'), c: 'n' }], rows.map(function (x, i) { return [num(i + 1), '<b>' + pname(x[0]) + '</b>', esc(SM.catName(x[0].cat)), qtyS(x[1].qty), money(x[1].rev), money(x[1].profit)]; }), { empty: t('no_data') }) + '</div>';
    },
    expRows: function (r) { return (db.expenses || []).filter(function (e) { return e.ts >= r[0] && e.ts <= r[1]; }).sort(function (x, y) { return y.ts - x.ts; }); },
    t_profit: function () {
      var a = this.data().a, r = this.data().r, cats = Object.keys(a.byCat).map(function (k) { return [k, a.byCat[k]]; }).sort(function (x, y) { return y[1].profit - x[1].profit; }), net = a.revenue - a.tax;
      var exps = this.expRows(r), exp = SM.r2(exps.reduce(function (s2, e) { return s2 + (e.amt || 0); }, 0)), netAfter = SM.r2(a.profit - exp);
      return '<div class="kpis">' + kpi(t('revenue'), money(a.revenue)) + kpi(t('vat_collected'), money(a.tax), t('net_sales') + ': ' + money(net)) + kpi(t('cogs'), money(a.cost), t('cost_basis_avg')) + kpi(t('gross_profit'), money(a.gross), t('margin') + ': ' + SM.pct(net ? a.gross / net * 100 : 0)) + kpi(t('waste_loss'), money(a.waste), '', a.waste ? 'warn' : '') + kpi(t('expenses'), money(exp), num(exps.length) + ' ' + t('expense_n'), exp ? 'warn' : '') + kpi(t('net_after_exp'), money(netAfter), t('net_profit') + ': ' + money(a.profit), netAfter >= 0 ? 'ok' : 'bad') + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('expenses') + '</h3><button class="btn ghost sm" data-act="expadd">' + ic('plus') + t('expense_add') + '</button></div>' +
        table([{ h: t('date') }, { h: t('expense_cat') }, { h: t('note') }, { h: t('amount'), c: 'n' }, { h: '', c: 'act' }], exps.map(function (e) {
          return [esc(SM.dtF(e.ts)), esc(t('exp_' + e.cat)), esc(e.note || '-'), money(e.amt), '<button class="btn ghost sm" data-act="expdel" data-id="' + e.id + '">' + ic('trash') + '</button>'];
        }), { empty: t('expenses_none') }) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('profit_by_cat') + '</h3></div>' + table([{ h: t('category') }, { h: t('net_sales'), c: 'n' }, { h: t('profit'), c: 'n' }, { h: t('margin'), c: 'n' }], cats.map(function (x) { return [esc(SM.catName(x[0])), money(x[1].rev), money(x[1].profit), SM.pct(x[1].rev ? x[1].profit / x[1].rev * 100 : 0)]; }), { empty: t('no_data') }) + '</div>' +
        (function () {
          var all = this.prodRows().slice().sort(function (x, y) { return y[1].profit - x[1].profit; });
          var lim = S.plim || 25, shown = all.slice(0, lim);
          return '<div class="card"><div class="cardhead"><h3>' + t('profit_by_prod') + ' <span class="sub">(' + num(shown.length) + ' / ' + num(all.length) + ')</span></h3></div>' +
            table([{ h: t('product') }, { h: t('qty'), c: 'n' }, { h: t('net_sales'), c: 'n' }, { h: t('waste_loss'), c: 'n' }, { h: t('profit'), c: 'n' }, { h: t('margin'), c: 'n' }], shown.map(function (x) { return [pname(x[0]), qtyS(x[1].qty), money(x[1].rev), money(x[1].waste || 0), money(x[1].profit), SM.pct(x[1].rev ? x[1].profit / x[1].rev * 100 : 0)]; }), { empty: t('no_data') }) +
            (all.length > shown.length ? '<div class="rowbtns"><button class="btn ghost" data-act="pmore">' + t('show_more') + ' (+' + num(Math.min(25, all.length - shown.length)) + ')</button></div>' : '') + '</div>';
        }).call(this);
    },
    cmpBlock: function (title, r1, r2, lbl1, lbl2) {
      var a = SM.agg(r1[0], r1[1]), b = SM.agg(r2[0], r2[1]);
      var e1 = SM.expensesTotal(r1[0], r1[1]), e2 = SM.expensesTotal(r2[0], r2[1]);
      function row(label, v1, v2, money1) {
        var d2 = v1 - v2, pct = v2 ? (d2 / v2 * 100) : 0, cls = d2 > 0.005 ? 'pos' : (d2 < -0.005 ? 'neg' : '');
        return [esc(label), money1 ? money(v1) : num(v1), money1 ? money(v2) : num(v2), '<b class="' + cls + '">' + (d2 > 0 ? '+' : '') + (money1 ? money(d2) : num(d2)) + '</b><div class="sub">' + (v2 ? SM.pct(pct) : '-') + '</div>'];
      }
      var rows = [
        row(t('revenue'), a.revenue, b.revenue, true),
        row(t('orders'), a.orders, b.orders, false),
        row(t('avg_basket'), a.orders ? a.revenue / a.orders : 0, b.orders ? b.revenue / b.orders : 0, true),
        row(t('cogs'), a.cost, b.cost, true),
        row(t('profit'), a.profit, b.profit, true),
        row(t('expenses'), e1, e2, true),
        row(t('net_after_exp'), a.profit - e1, b.profit - e2, true)
      ];
      return '<div class="card"><div class="cardhead"><h3>' + esc(title) + '</h3><span class="sub">' + esc(lbl2) + ' → ' + esc(lbl1) + '</span></div>' +
        table([{ h: t('item') }, { h: lbl1, c: 'n' }, { h: lbl2, c: 'n' }, { h: t('cmp_change'), c: 'n' }], rows) + '</div>';
    },
    t_cmp: function () {
      var r = this.data().r, span = r[1] - r[0] + 1;
      var prev = [r[0] - span, r[0] - 1];
      var t0 = new Date(); t0.setHours(0, 0, 0, 0);
      var today = [t0.getTime(), Date.now()], lw = [today[0] - 7 * 86400e3, today[1] - 7 * 86400e3];
      var d1 = SM.dateF(r[0]) + ' - ' + SM.dateF(r[1]), d2 = SM.dateF(prev[0]) + ' - ' + SM.dateF(prev[1]);
      return '<p class="hint">' + t('cmp_hint') + '</p>' +
        this.cmpBlock(t('cmp_vs_prev'), r, prev, t('cmp_now'), t('cmp_prev')) +
        this.cmpBlock(t('cmp_vs_lw'), today, lw, t('today'), t('cmp_lw_day')) +
        '<div class="card"><div class="cardhead"><h3>' + t('cmp_periods') + '</h3></div>' +
        table([{ h: t('item') }, { h: t('value') }], [[t('cmp_now'), esc(d1)], [t('cmp_prev'), esc(d2)]]) + '</div>';
    },
    stockRows: function () {
      var by = {}; db.products.forEach(function (p) { var q = Math.max(0, SM.stockTotal(p.id)), c = by[p.cat] || (by[p.cat] = { n: 0, qty: 0, cost: 0, retail: 0 }); c.n++; c.qty += q; c.cost += q * SM.costOf(p); c.retail += q * p.price; }); return by;
    },
    t_stockval: function () {
      var by = this.stockRows(), tot = { qty: 0, cost: 0, retail: 0 }; Object.keys(by).forEach(function (k) { tot.qty += by[k].qty; tot.cost += by[k].cost; tot.retail += by[k].retail; });
      var low = db.products.filter(function (p) { return SM.isLow(p); }), neg = db.products.filter(function (p) { return SM.stockTotal(p.id) < 0 || SM.stock(p.id, 'floor') < 0 || SM.stock(p.id, 'room') < 0; });
      return '<div class="kpis">' + kpi(t('value_cost'), money(tot.cost), t('cost_basis_avg')) + kpi(t('value_retail'), money(tot.retail)) + kpi(t('potential_profit'), money(tot.retail - tot.cost), '', 'ok') + kpi(t('low_stock_items'), num(low.length), t('negative_items') + ': ' + num(neg.length), low.length ? 'warn' : '') + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('stock_by_cat') + '</h3></div>' + table([{ h: t('category') }, { h: t('products'), c: 'n' }, { h: t('units'), c: 'n' }, { h: t('value_cost'), c: 'n' }, { h: t('value_retail'), c: 'n' }], Object.keys(by).map(function (k) { return [esc(SM.catName(k)), num(by[k].n), qtyS(SM.r3(by[k].qty)), money(by[k].cost), money(by[k].retail)]; })) + '</div>' +
        '<div class="card"><div class="cardhead"><h3>' + t('low_stock') + '</h3></div>' + table([{ h: t('product') }, { h: t('loc_floor'), c: 'n' }, { h: t('loc_room'), c: 'n' }, { h: t('status') }, { h: t('supplier') }], low.map(function (p) { return [pname(p), qtyS(SM.stock(p.id, 'floor')) + ' / ' + qtyS(SM.thr(p, 'floor')), qtyS(SM.stock(p.id, 'room')) + ' / ' + qtyS(SM.thr(p, 'room')), stockBadge(p), supName(p.sup)]; }), { empty: t('all_good') }) + '</div>';
    },
    bind: function (m) {
      var self = this; var up = function () { $('#res', m).innerHTML = self['t_' + S.tab](); };
      m.addEventListener('click', function (e) {
        var tb = e.target.closest('[data-tab]'); if (tb) { S.tab = tb.dataset.tab; rerender(); return; }
        var rk = e.target.closest('[data-rk]'); if (rk) { S.rk = rk.dataset.rk; rerender(); return; }
        var b = e.target.closest('[data-act]'); if (!b) return;
        if (b.dataset.act === 'exp') self.exportCSV();
        else if (b.dataset.act === 'print') self.printIt();
        else if (b.dataset.act === 'pmore') { S.plim = (S.plim || 25) + 25; $('#res', m).innerHTML = self.t_profit(); }
        else if (b.dataset.act === 'expadd') expenseForm(function () { rerender(); });
        else if (b.dataset.act === 'expdel') {
          var ex = (db.expenses || []).filter(function (x) { return x.id === b.dataset.id; })[0];
          if (!ex) return;
          confirmBox(t('exp_del_confirm') + ' ' + money(ex.amt), function () {
            db.expenses = (db.expenses || []).filter(function (x) { return x.id !== ex.id; });
            SM.audit('expense_del', t('exp_' + ex.cat) + ' - ' + ex.amt); SM.save(); toast(t('saved'), 'ok'); rerender();
          }, { danger: true, yes: t('delete') });
        }
      });
      var f = $('#dfrom', m), to = $('#dto', m); if (f) { f.addEventListener('change', function (e) { S.from = e.target.value; up(); }); to.addEventListener('change', function (e) { S.to = e.target.value; up(); }); }
    },
    exportCSV: function () {
      var tab = S.tab, rows = [], d = tab === 'stockval' ? null : this.data();
      rows.push([t('rep_' + tab) + ' - ' + L(db.settings.name)]);
      if (d) rows.push([t('period'), SM.dateF(d.r[0]) + ' - ' + SM.dateF(d.r[1])]);
      rows.push([]);
      if (tab === 'sales') {
        var a = d.a;
        rows.push([t('revenue'), SM.r2(a.revenue)], [t('orders'), a.orders], [t('items_sold'), SM.r3(a.items)], [t('refunds'), SM.r2(a.refunds)], [t('discounts'), SM.r2(a.disc)], [t('profit'), SM.r2(a.profit)]);
        rows.push([]); rows.push(['date', 'revenue', 'cogs', 'profit']);
        Object.keys(a.byDay).sort().forEach(function (k) { rows.push([k, SM.r2(a.byDay[k]), SM.r2(a.byDayCost[k] || 0), SM.r2(a.byDayProfit[k] || 0)]); });
      } else if (tab === 'products' || tab === 'profit') {
        var a2 = d.a, exp = SM.expensesTotal(d.r[0], d.r[1]);
        rows.push([t('net_sales'), SM.r2(a2.revenue - a2.tax)], [t('cogs'), SM.r2(a2.cost)], [t('gross_profit'), SM.r2(a2.gross)], [t('waste_loss'), SM.r2(a2.waste)], [t('expenses'), SM.r2(exp)], [t('net_after_exp'), SM.r2(a2.profit - exp)]);
        rows.push([]); rows.push(['code', 'product', 'category', 'qty', 'net_sales', 'profit']);
        this.prodRows().forEach(function (x) { rows.push([x[0].code, L(x[0].name), SM.catName(x[0].cat), SM.r3(x[1].qty), SM.r2(x[1].rev), SM.r2(x[1].profit)]); });
        if (tab === 'profit') {
          rows.push([]); rows.push([t('profit_by_cat')]); rows.push(['category', 'net_sales', 'profit']);
          Object.keys(a2.byCat).forEach(function (k) { rows.push([SM.catName(k), SM.r2(a2.byCat[k].rev), SM.r2(a2.byCat[k].profit)]); });
          rows.push([]); rows.push([t('expenses')]); rows.push([t('date'), t('expense_cat'), t('note'), t('amount')]);
          this.expRows(d.r).forEach(function (e) { rows.push([SM.dtF(e.ts), t('exp_' + e.cat), e.note || '', SM.r2(e.amt)]); });
        }
      } else if (tab === 'cmp') {
        var rr = d.r, span = rr[1] - rr[0] + 1, prev = [rr[0] - span, rr[0] - 1];
        var now = SM.agg(rr[0], rr[1]), was = SM.agg(prev[0], prev[1]);
        rows.push([t('cmp_vs_prev'), SM.dateF(prev[0]) + ' - ' + SM.dateF(prev[1])]); rows.push([]);
        rows.push([t('item'), t('cmp_now'), t('cmp_prev'), t('cmp_change')]);
        [['revenue', now.revenue, was.revenue], ['orders', now.orders, was.orders], ['cogs', now.cost, was.cost], ['profit', now.profit, was.profit]].forEach(function (x) { rows.push([t(x[0]), SM.r2(x[1]), SM.r2(x[2]), SM.r2(x[1] - x[2])]); });
      } else {
        var by = this.stockRows(), tc = 0, tr = 0;
        rows.push(['category', 'products', 'units', 'avg_cost_value', 'retail_value']);
        Object.keys(by).forEach(function (k) { tc += by[k].cost; tr += by[k].retail; rows.push([SM.catName(k), by[k].n, SM.r3(by[k].qty), SM.r2(by[k].cost), SM.r2(by[k].retail)]); });
        rows.push([]); rows.push([t('value_cost'), SM.r2(tc)], [t('value_retail'), SM.r2(tr)]);
      }
      SM.download('sahly-' + tab + '-' + (d ? SM.dateF(d.r[0]) + '_' + SM.dateF(d.r[1]) : SM.dateF(Date.now())) + '.csv', SM.csv(rows));
    },
    printIt: function () {
      var self = this, tab = S.tab, d = tab === 'stockval' ? null : this.data(), per = d ? SM.dateF(d.r[0]) + ' – ' + SM.dateF(d.r[1]) : SM.dateF(Date.now());
      pfOpen(t('rep_' + tab), function (f) {
        var cols, rows, tot = [];
        if (tab === 'sales') { var a = d.a; cols = [{ h: t('date') }, { h: t('revenue'), c: 'n' }]; rows = Object.keys(a.byDay).sort().map(function (k) { return [esc(SM.dayLabel(k)), money(a.byDay[k])]; }); tot = [[t('revenue'), money(a.revenue), 1], [t('orders'), num(a.orders)], [t('refunds'), money(a.refunds)]]; }
        else if (tab === 'cmp') {
          var rr2 = d.r, span2 = rr2[1] - rr2[0] + 1, prev2 = [rr2[0] - span2, rr2[0] - 1], now2 = SM.agg(rr2[0], rr2[1]), was2 = SM.agg(prev2[0], prev2[1]);
          cols = [{ h: t('item') }, { h: t('cmp_now'), c: 'n' }, { h: t('cmp_prev'), c: 'n' }, { h: t('cmp_change'), c: 'n' }];
          rows = [[t('revenue'), money(now2.revenue), money(was2.revenue), money(now2.revenue - was2.revenue)], [t('orders'), num(now2.orders), num(was2.orders), num(now2.orders - was2.orders)], [t('profit'), money(now2.profit), money(was2.profit), money(now2.profit - was2.profit)]];
        }
        else if (tab === 'stockval') { var by = self.stockRows(); cols = [{ h: t('category') }, { h: t('units'), c: 'n' }, { h: t('value_cost'), c: 'n' }]; var tc = 0; rows = Object.keys(by).map(function (k) { tc += by[k].cost; return [esc(SM.catName(k)), qtyS(SM.r3(by[k].qty)), money(by[k].cost)]; }); tot = [[t('value_cost'), money(tc), 1]]; }
        else { cols = [{ h: t('product') }, { h: t('qty'), c: 'n' }, { h: t(tab === 'profit' ? 'profit' : 'revenue'), c: 'n' }]; rows = self.prodRows().slice(0, 40).map(function (x) { return [pname(x[0]), qtyS(x[1].qty), money(tab === 'profit' ? x[1].profit : x[1].rev)]; }); if (tab === 'profit') tot = [[t('gross_profit'), money(d.a.gross)], [t('waste_loss'), '-' + money(d.a.waste)], [t('net_profit'), money(d.a.profit), 1]]; }
        return docHTML({ title: t('rep_' + tab), ts: Date.now(), meta: [[t('period'), esc(per)]], cols: cols.map(function (c, i) { return { h: c.h, c: (c.c || '') + (i === 0 ? ' k-nm' : '') + (i === cols.length - 1 ? ' k-line' : '') }; }), rows: rows, totals: tot });
      }, { start: 'a4' });
    }
  };

  /* ================= DEVICES (idea 41: test the hardware before selling) ================= */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  function devResult(k) { return (db.devTests || {})[k] || null; }
  function devMark(k, ok, note) { db.devTests = db.devTests || {}; db.devTests[k] = { ok: !!ok, ts: Date.now(), note: note || '' }; SM.save(); }
  V.devices = {
    render: function () {
      function row(k, label) {
        var r = devResult(k);
        return [esc(label), r ? (r.ok ? badge(t('dev_ok'), 'ok') : badge(t('dev_bad'), 'bad')) : badge(t('dev_todo'), 'warn'), r ? esc(SM.dtF(r.ts)) : '-', r && r.note ? esc(r.note) : '-'];
      }
      return head('nav_devices', 'devices_sub', '') +
        '<div class="card"><h3>' + t('dev_scanner') + '</h3><p class="hint">' + t('dev_scanner_hint') + '</p>' +
        '<div class="searchbox">' + ic('search') + '<input id="d_scan" type="text" autocomplete="off" placeholder="' + esc(t('dev_scanner_ph')) + '"></div><div id="d_scan_res" class="hint"></div></div>' +
        '<div class="card"><h3>' + t('dev_printer') + '</h3><p class="hint">' + t('dev_printer_hint') + '</p>' +
        '<div class="rowbtns"><button class="btn ghost" data-act="devprint">' + ic('print') + t('dev_print_test') + '</button><button class="btn ghost" data-act="devprintok">' + t('dev_yes') + '</button><button class="btn ghost" data-act="devprintno">' + t('dev_no_btn') + '</button></div></div>' +
        '<div class="card"><h3>' + t('dev_drawer') + '</h3><p class="hint">' + t('dev_drawer_hint') + '</p>' +
        '<div class="rowbtns"><button class="btn ghost" data-act="devdrawer">' + ic('cash') + t('dev_drawer_open') + '</button><button class="btn ghost" data-act="devdrawerok">' + t('dev_yes') + '</button><button class="btn ghost" data-act="devdrawerno">' + t('dev_no_btn') + '</button></div></div>' +
        '<div class="card"><h3>' + t('dev_screen') + '</h3>' +
        table([{ h: t('item') }, { h: t('value') }], [
          [t('dev_size'), '<span class="ltr">' + esc(window.innerWidth + ' x ' + window.innerHeight) + '</span>'],
          [t('dev_touch'), navigator.maxTouchPoints ? t('dev_yes') : t('dev_no_btn')],
          [t('dev_pixel'), '<span class="ltr">' + esc(String(window.devicePixelRatio || 1)) + '</span>'],
          [t('dev_browser'), '<span class="ltr">' + esc(String(navigator.userAgent).slice(0, 70)) + '</span>']
        ]) + '</div>' +
        '<div class="card"><h3>' + t('dev_install') + '</h3><p class="hint">' + t('dev_install_hint') + '</p>' +
        '<div class="rowbtns">' + (deferredPrompt ? '<button class="btn pri" data-act="devinstall">' + ic('download') + t('dev_install_btn') + '</button>' : '<span class="hint">' + t('dev_install_manual') + '</span>') + '</div></div>' +
        '<div class="card"><h3>' + t('dev_summary') + '</h3>' +
        table([{ h: t('dev_device') }, { h: t('status') }, { h: t('date') }, { h: t('note') }], [row('scan', t('dev_scanner')), row('print', t('dev_printer')), row('drawer', t('dev_drawer'))]) +
        '<div class="rowbtns"><button class="btn ghost" data-act="devclear">' + t('dev_clear') + '</button></div></div>';
    },
    bind: function (m) {
      var st = { t0: 0, n: 0 };
      var inp = $('#d_scan', m);
      if (inp) {
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            var v = inp.value.trim(), dt = st.t0 ? (Date.now() - st.t0) : 0, keys = st.n;
            st.t0 = 0; st.n = 0;
            if (!v) return;
            var fast = keys >= 4 && dt < 500;
            var line = (fast ? t('dev_scan_fast') : t('dev_scan_manual')) + ' · ' + v + (dt ? ' · ' + num(dt) + ' ms' : '');
            var p = SM.prod ? db.products.filter(function (x) { return x.code === v; })[0] : null;
            $('#d_scan_res', m).innerHTML = esc(line) + (p ? ' · ' + pname(p) : ' · ' + t('dev_scan_noprod'));
            devMark('scan', true, line);
            inp.value = ''; e.preventDefault();
          } else if (e.key && e.key.length === 1) { if (!st.t0) st.t0 = Date.now(); st.n++; }
        });
        setTimeout(function () { inp.focus(); }, 50);
      }
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var act = b.dataset.act;
        if (act === 'devprint') {
          pfOpen(t('dev_print_test'), function () {
            return '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(db.settings.name)) + '</div><div class="sm">' + esc(L(db.settings.addr)) + '</div></div>' +
              '<div class="dno"><div class="dtitle">' + t('dev_print_test') + '</div><div class="sm">' + esc(SM.dtF(Date.now())) + '</div></div></div>' +
              '<p class="hint">' + t('dev_print_body') + '</p>';
          }, { noLang: true, kind: 'doc', start: db.settings.fmt, formats: FMTS });
        } else if (act === 'devprintok') { devMark('print', true, ''); toast(t('dev_saved'), 'ok'); rerender(); }
        else if (act === 'devprintno') { devMark('print', false, ''); toast(t('dev_saved'), 'warn'); rerender(); }
        else if (act === 'devdrawer') { drawerOpen(); }
        else if (act === 'devdrawerok') { devMark('drawer', true, ''); toast(t('dev_saved'), 'ok'); rerender(); }
        else if (act === 'devdrawerno') { devMark('drawer', false, ''); toast(t('dev_saved'), 'warn'); rerender(); }
        else if (act === 'devinstall') {
          if (!deferredPrompt) return;
          deferredPrompt.prompt();
          deferredPrompt.userChoice.then(function () { deferredPrompt = null; rerender(); });
        }
        else if (act === 'devclear') { db.devTests = {}; SM.save(); toast(t('dev_saved'), 'ok'); rerender(); }
      });
    }
  };

  /* ================= SETTINGS ================= */
  V.settings = {
    render: function () {
      var s = db.settings;
      return head('nav_settings', 'settings_sub', '') + '<div class="two"><div class="card"><h3>' + t('store_info') + '</h3><div class="grid2">' + field(t('store_name_ar'), '<input id="s_n0" lang="ar" dir="rtl" value="' + esc(s.name[0]) + '">') + field(t('store_name_en'), '<input id="s_n1" lang="en" dir="ltr" value="' + esc(s.name[1]) + '">') +
        field(t('addr_ar'), '<input id="s_a0" lang="ar" dir="rtl" value="' + esc(s.addr[0]) + '">') + field(t('addr_en'), '<input id="s_a1" lang="en" dir="ltr" value="' + esc(s.addr[1]) + '">') + field(t('phone'), '<input id="s_ph" class="ltr" value="' + esc(s.phone) + '">') + field(t('tax_no'), '<input id="s_tx" class="ltr" value="' + esc(s.taxNo) + '">') +
        field(t('footer_ar'), '<input id="s_f0" lang="ar" dir="rtl" value="' + esc(s.footer[0]) + '">') + field(t('footer_en'), '<input id="s_f1" lang="en" dir="ltr" value="' + esc(s.footer[1]) + '">') + '</div></div>' +
        '<div class="card"><h3>' + t('pos_settings') + '</h3><div class="grid2">' + field(t('vat_rate'), '<input id="s_vat" type="number" min="0" max="50" step="0.5" value="' + s.vat + '">') + field(t('pos_loc'), '<select id="s_loc">' + opts([['floor', t('loc_floor')], ['room', t('loc_room')]], s.posLoc) + '</select>', '', t('pos_loc_hint')) +
        field(t('default_fmt'), '<select id="s_fmt">' + opts(FMTS.map(function (f) { return [f.k, fmtLabel(f)]; }), s.fmt) + '</select>') + field(t('max_disc'), '<input id="s_mdisc" type="number" min="0" max="100" step="1" value="' + (+s.maxDisc || 0) + '">') + field(t('lock_min'), '<input id="s_lock" type="number" min="0" max="60" step="1" value="' + (+s.lockMin || 0) + '">') + field(t('tax_no'), '<input id="s_taxno" class="ltr" maxlength="20" value="' + esc(s.taxNo || '') + '">') + field(t('low_default'), '<input id="s_low" type="number" min="0" value="' + s.lowDefault + '">') + '<label class="chk full"><input type="checkbox" id="s_snd"' + (s.sound ? ' checked' : '') + '> ' + t('scan_sound') + '</label></div>' +
        '<div class="rowbtns"><button class="btn pri" data-act="save">' + t('save') + '</button></div></div></div>' +
        '<div class="card"><h3>' + t('branches_title') + '</h3><p class="hint">' + t('branches_hint') + '</p>' +
        table([{ h: t('branch_name') }, { h: t('qty'), c: 'n' }, { h: '', c: 'act' }], SM.branches().map(function (b) {
          var units = db.products.reduce(function (x, p) { return x + SM.stock(p.id, b.id); }, 0);
          return ['<b>' + esc(L(b.name)) + '</b>', qtyS(units), '<button class="btn ghost sm" data-act="bred" data-id="' + b.id + '">' + t('edit') + '</button> <button class="btn ghost sm" data-act="brdel" data-id="' + b.id + '">' + t('delete') + '</button>'];
        }), { empty: t('branches_none') }) +
        '<div class="rowbtns"><button class="btn ghost" data-act="bradd">' + ic('plus') + t('branch_add') + '</button></div></div>' +
        '<div class="card"><h3>' + t('tiers_title') + '</h3><p class="hint">' + t('tiers_hint') + '</p><div class="grid2">' + s.tiers.map(function (x) { return field(t('tier_pct_f', L(x.name)), '<input id="s_tier_' + x.id + '" type="number" min="0" max="90" step="0.5" value="' + x.pct + '">'); }).join('') + '</div></div>' +
        '<div class="card"><h3>' + t('audit_title') + '</h3><p class="hint">' + t('audit_hint') + '</p><div class="rowbtns"><button class="btn ghost" data-act="audit">' + ic('clock') + t('audit_btn') + '</button></div></div>' +
        '<div class="card"><h3>' + t('data_title') + '</h3><p class="hint">' + t('data_hint') + '</p><div class="rowbtns"><button class="btn ghost" data-act="backup">' + ic('download') + t('backup') + '</button><label class="btn ghost filebtn">' + t('restore') + '<input type="file" id="s_file" accept="application/json" hidden></label><button class="btn danger-o" data-act="reset">' + t('reset_demo') + '</button></div></div>' +
        '<div class="card demo"><h3>' + t('demo_title') + '</h3><p>' + t('demo_long') + '</p></div>';
    },
    bind: function (m) {
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var a = b.dataset.act, s = db.settings;
        if (a === 'save') {
          s.name = [$('#s_n0').value.trim() || s.name[0], $('#s_n1').value.trim() || s.name[1]]; s.addr = [$('#s_a0').value.trim(), $('#s_a1').value.trim()]; s.phone = $('#s_ph').value.trim(); s.taxNo = $('#s_tx').value.trim(); s.footer = [$('#s_f0').value.trim(), $('#s_f1').value.trim()];
          s.maxDisc = Math.max(0, Math.min(100, readNum($('#s_mdisc')))); s.lockMin = Math.max(0, Math.min(60, readNum($('#s_lock')))); s.taxNo = ($('#s_taxno').value || '').trim(); SM.audit('settings', t('nav_settings')); s.vat = Math.max(0, readNum($('#s_vat'))); s.posLoc = $('#s_loc').value; s.fmt = $('#s_fmt').value; s.lowDefault = Math.max(0, readNum($('#s_low'))); s.sound = $('#s_snd').checked; s.tiers.forEach(function (x) { var el = $('#s_tier_' + x.id); if (el) x.pct = Math.min(90, Math.max(0, readNum(el))); }); SM.save(); toast(t('saved'), 'ok');
        } else if (a === 'bradd') branchForm(null);
        else if (a === 'bred') branchForm(SM.branches().filter(function (x) { return x.id === b.dataset.id; })[0]);
        else if (a === 'brdel') {
          var bid = b.dataset.id, bn = SM.locName(bid);
          var units = db.products.reduce(function (x, p) { return x + SM.stock(p.id, bid); }, 0);
          if (units > 0.0005) { toast(t('branch_has_stock', bn, qtyS(units)), 'warn'); return; }
          confirmBox(t('branch_del_confirm', bn), function () {
            db.settings.branches = SM.branches().filter(function (x) { return x.id !== bid; });
            SM.audit('branch_del', bn); SM.save(); toast(t('saved'), 'ok'); rerender();
          }, { danger: true, yes: t('delete') });
        } else if (a === 'audit') auditModal();
        else if (a === 'backup') SM.download('sahly-super-backup.json', JSON.stringify(db), 'application/json');
        else if (a === 'reset') confirmBox(t('reset_confirm'), function () { SM.reset(); db = SM.db(); cart = { lines: [], disc: { type: 'pct', v: 0 }, cust: null, sel: -1 }; toast(t('reset_done'), 'ok'); show('dash'); }, { danger: true, yes: t('reset_demo') });
      });
      $('#s_file', m).addEventListener('change', function (e) {
        var f = e.target.files[0]; if (!f) return; var r = new FileReader();
        r.onload = function () { try { var d = JSON.parse(r.result); if (d.v !== 1 || !d.products || !d.sales) throw 0; SM.replace(d); db = SM.db(); toast(t('restore_ok'), 'ok'); show('dash'); } catch (x) { toast(t('restore_bad'), 'bad'); } }; r.readAsText(f);
      });
    }
  };

  /* idea 32: add / rename a branch (extra stock location) */
  function branchForm(b) {
    var isNew = !b;
    modal({ title: isNew ? t('branch_add') : t('branch_edit'),
      body: field(t('branch_name'), '<input id="b_n0" lang="ar" dir="rtl" maxlength="40" data-autofocus value="' + esc(b ? b.name[0] : '') + '">') +
        field(t('branch_name_en'), '<input id="b_n1" lang="en" dir="ltr" maxlength="40" value="' + esc(b ? b.name[1] : '') + '">') +
        '<p class="hint">' + t('branch_hint') + '</p><div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('save'), cls: 'pri', fn: function () {
        var n0 = $('#b_n0').value.trim(), n1 = $('#b_n1').value.trim();
        if (!n0 && !n1) { $('#ferr').textContent = t('err_name'); return; }
        if (!n0) n0 = n1; if (!n1) n1 = n0;
        db.settings.branches = db.settings.branches || [];
        if (isNew) db.settings.branches.push({ id: SM.id('br', 'br'), name: [n0, n1] });
        else b.name = [n0, n1];
        SM.audit(isNew ? 'branch_add' : 'branch_edit', n0); SM.save(); closeModal(); toast(t('saved'), 'ok'); rerender();
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  /* idea 21: book an expense against the shop */
  function expenseForm(done) {
    var cats = ['rent', 'power', 'buffet', 'daily', 'other'];
    modal({ title: t('expense_add'),
      body: '<div class="grid2">' + field(t('expense_cat'), '<select id="ex_cat">' + opts(cats.map(function (k) { return [k, t('exp_' + k)]; }), 'daily') + '</select>') +
        field(t('expense_amt'), '<input id="ex_amt" type="number" min="0" step="0.01" data-autofocus>') + '</div>' +
        field(t('note'), '<input id="ex_note" maxlength="80">', 'full') + '<div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('save'), cls: 'pri', fn: function () {
        var amt = SM.r2(readNum($('#ex_amt')));
        if (!(amt > 0)) { $('#ferr').textContent = t('err_qty'); return; }
        var e = { id: SM.id('ex', 'ex'), ts: Date.now(), cat: $('#ex_cat').value, amt: amt, note: $('#ex_note').value.trim(), who: SM.me ? SM.me() : '' };
        db.expenses = db.expenses || []; db.expenses.push(e);
        SM.audit('expense', t('exp_' + e.cat) + ' - ' + amt); SM.save(); closeModal(); toast(t('expense_saved'), 'ok');
        if (done) done(); else rerender();
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }

  function auditModal() {
    var rows = (db.audit || []).slice(0, 400);
    modal({ title: t('audit_title'), wide: true, body: '<p class="hint">' + t('audit_hint') + '</p>' +
      table([{ h: t('date') }, { h: t('who') }, { h: t('act') }, { h: t('detail') }], rows.map(function (r) {
        return [dts(r.ts), esc(r.who) + '<div class="sub">' + esc(L(SM.roleName(r.role))) + '</div>', esc(t('au_' + r.act)), esc(r.detail)];
      }), { empty: t('audit_empty') }), foot: [{ label: t('close'), cls: 'ghost', fn: closeModal }] });
  }

  /* ================= STAFF & PERMISSIONS (idea 15) ================= */
  V.staff = {
    render: function () {
      var me = SM.staff();
      var roles = Object.keys(SM.ROLES).map(function (k) { return [k, L(SM.roleName(k))]; });
      var cards = db.staff.map(function (s) {
        var perm = SM.rolePreset(s.role); if (s.perm) Object.keys(s.perm).forEach(function (k) { if (s.perm[k] != null) perm[k] = !!s.perm[k]; });
        var boxes = SM.PERM_KEYS.map(function (k) {
          return '<label class="permrow"><span>' + t('perm_' + k) + '</span><input type="checkbox" data-sid="' + s.id + '" data-perm="' + k + '"' + (perm[k] ? ' checked' : '') + (s.role === 'owner' ? ' disabled' : '') + '></label>';
        }).join('');
        return '<div class="card staffcard"><div class="cardhead"><h3>' + esc(L(s.name)) + ' ' + badge(L(SM.roleName(s.role)), s.role === 'owner' ? 'ok' : '') + (s.active === false ? ' ' + badge(t('inactive'), 'warn') : '') + '</h3>' +
          '<div class="rowbtns">' + (s.id === me.id ? '<span class="bdg ok">' + t('staff_now') + '</span>' : '<button class="btn ghost sm" data-act="pick" data-id="' + s.id + '">' + ic('staff') + t('switch_to') + '</button>') + '</div></div>' +
          '<div class="grid2">' + field(t('name_ar'), '<input class="st_n0" data-id="' + s.id + '" lang="ar" dir="rtl" value="' + esc(s.name[0]) + '">') + field(t('name_en'), '<input class="st_n1" data-id="' + s.id + '" lang="en" dir="ltr" value="' + esc(s.name[1]) + '">') +
          field(t('role'), '<select class="st_role" data-id="' + s.id + '">' + opts(roles, s.role) + '</select>') + field(t('pin'), '<input class="st_pin ltr" data-id="' + s.id + '" maxlength="6" inputmode="numeric" autocomplete="off" value="' + esc(s.pin || '') + '">', '', t('pin_hint')) + '</div>' +
          '<div class="perms"><div class="sub">' + t('perms_title') + '</div><div class="permgrid">' + boxes + '</div></div>' +
          '<div class="rowbtns"><button class="btn pri sm" data-act="save" data-id="' + s.id + '">' + t('save') + '</button>' + (s.id === me.id ? '' : '<button class="btn ghost sm" data-act="drop" data-id="' + s.id + '">' + t('deactivate') + '</button>') + '</div></div>';
      }).join('');
      return head('nav_staff', 'staff_sub', '<button class="btn pri" data-act="add">' + ic('plus') + t('add_staff') + '</button>') +
        '<div class="card demo"><p>' + t('staff_hint') + '</p></div>' + cards;
    },
    bind: function (m) {
      $$('.st_role', m).forEach(function (sel) {
        sel.addEventListener('change', function () {
          var pre = SM.rolePreset(sel.value);
          $$('[data-sid="' + sel.dataset.id + '"][data-perm]', m).forEach(function (cb) { cb.checked = !!pre[cb.dataset.perm]; cb.disabled = sel.value === 'owner'; });
        });
      });
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var x = b.dataset.act, id = b.dataset.id;
        if (x === 'pick') { pinAsk(id); return; }
        if (x === 'add') { addStaff(); return; }
        var s = SM.staffById(id); if (!s) return;
        if (x === 'save') {
          var n0 = $('.st_n0[data-id="' + id + '"]', m).value.trim(), n1 = $('.st_n1[data-id="' + id + '"]', m).value.trim();
          if (!n0 && !n1) { toast(t('staff_name_req'), 'warn'); return; }
          s.name = [n0 || n1, n1 || n0]; s.role = $('.st_role[data-id="' + id + '"]', m).value;
          s.pin = digitsToLatin($('.st_pin[data-id="' + id + '"]', m).value).replace(/\D/g, '').slice(0, 6);
          s.perm = {}; $$('[data-sid="' + id + '"][data-perm]', m).forEach(function (cb) { s.perm[cb.dataset.perm] = cb.checked; });
          if (s.role === 'owner') s.perm = SM.rolePreset('owner');
          SM.save(); toast(t('saved'), 'ok'); rerender(); return;
        }
        if (x === 'drop') {
          confirmBox(t('staff_drop_confirm', L(s.name)), function () { s.active = false; SM.save(); toast(t('staff_deactivated'), 'ok'); rerender(); });
        }
      });
    }
  };
  function addStaff() {
    var s = { id: SM.id('st', 'staff'), name: ['موظف جديد', 'New staff'], role: 'cashier', pin: '', active: true, perm: SM.rolePreset('cashier') };
    db.staff.push(s); SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= DAILY WHATSAPP SUMMARY (idea 18) ================= */
  function waDigits(v) {
    var d = digitsToLatin(v || '').replace(/\D/g, '');
    if (!d) return '';
    if (d.charAt(0) === '0') d = '20' + d.slice(1);
    return d;
  }
  function dailyText() {
    var ar = SM.isAr(), today = SM.agg(startOfDay(0), Date.now());
    var sh = SM.openShift(), st = sh ? SM.shiftTotals(sh) : null;
    var low = db.products.filter(function (p) { return p.active && SM.isLow(p); }).sort(function (a, b) { return SM.stockTotal(a.id) - SM.stockTotal(b.id); });
    var top = Object.keys(today.byProd).map(function (k) { return [k, today.byProd[k]]; }).sort(function (x, y) { return y[1].rev - x[1].rev; }).slice(0, 5);
    var day = SM.dateF(Date.now()), L2 = [];
    L2.push((ar ? '📊 ملخص يوم ' : '📊 Summary for ') + day + ' — ' + L(db.settings.name));
    L2.push((ar ? '💰 المبيعات: ' : '💰 Sales: ') + SM.moneyTxt(today.revenue) + (ar ? ' (' + num(today.orders) + ' فاتورة)' : ' (' + num(today.orders) + ' invoices)'));
    L2.push((ar ? '👛 التحصيل: كاش ' : '👛 Collected: cash ') + SM.moneyTxt(today.pay.cash) + (ar ? ' · بطاقة ' : ' · card ') + SM.moneyTxt(today.pay.card) + (ar ? ' · محفظة ' : ' · wallet ') + SM.moneyTxt(today.pay.wallet) + (ar ? ' · إنستاباي ' : ' · InstaPay ') + SM.moneyTxt(today.pay.instapay));
    if (top.length) {
      L2.push(ar ? '🏆 أعلى الأصناف:' : '🏆 Top items:');
      top.forEach(function (x, i) {
        var p = SM.prod(x[0]); if (!p) return;
        L2.push(num(i + 1) + ') ' + L(p.name) + ' — ' + qtyF(SM.r3(x[1].qty), p.unit) + ' ' + unitName(p.unit) + ' (' + SM.moneyTxt(x[1].rev) + ')');
      });
    }
    L2.push((ar ? '⚠️ النواقص: ' : '⚠️ Low stock: ') + num(low.length) + (low.length ? (ar ? ' صنف — ' : ' items — ') + low.slice(0, 6).map(function (p) { return L(p.name); }).join(ar ? '، ' : ', ') + (low.length > 6 ? (ar ? ' وغيرهم' : ' and more') : '') : (ar ? ' مفيش' : ' none')));
    if (st) L2.push((ar ? '🧾 كاش الدرج المتوقع: ' : '🧾 Expected cash in drawer: ') + SM.moneyTxt(st.expected) + (ar ? ' (وردية ' : ' (shift ') + num(sh.no) + ')');
    else L2.push(ar ? '🧾 مفيش وردية مفتوحة دلوقتي' : '🧾 No shift open right now');
    L2.push(ar ? '— اتبعت من سيستم ' + L(db.settings.name) : '— sent from ' + L(db.settings.name));
    return L2.join('\n');
  }
  function waHref(txt, numv) {
    var d = waDigits(numv == null ? db.settings.ownerWa : numv);
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(txt);
  }
  V.daily = {
    render: function () {
      var txt = dailyText(), wa = waHref(txt);
      return head('nav_daily', 'daily_sub', '<button class="btn ghost" data-act="refresh">' + ic('swap') + t('daily_refresh') + '</button>') +
        '<div class="card"><p class="hint">' + t('daily_note') + '</p>' +
        '<label class="fld"><span>' + t('daily_text') + '</span><textarea id="daily_txt" rows="14" spellcheck="false" dir="auto">' + esc(txt) + '</textarea></label>' +
        '<div class="rowbtns"><button class="btn ghost" data-act="copy">' + ic('sales') + t('daily_copy') + '</button>' +
        '<a class="btn pri" id="waLink" href="' + esc(wa) + '" target="_blank" rel="noopener">' + ic('daily') + t('daily_wa') + '</a></div>' +
        '<p class="hint">' + t('daily_wa_hint') + '</p></div>' +
        '<div class="card">' +
        field(t('daily_num'), '<input id="daily_num" class="ltr" inputmode="tel" autocomplete="off" placeholder="201234567890" value="' + esc(db.settings.ownerWa || '') + '">', '', t('daily_num_hint')) +
        '<div class="rowbtns"><button class="btn pri" data-act="savenum">' + t('save') + '</button></div></div>' +
        '<div class="card demo"><h3>' + t('demo_title') + '</h3><p>' + t('demo_long') + '</p></div>';
    },
    bind: function (m) {
      var txtEl = $('#daily_txt', m), link = $('#waLink', m);
      var sync = function () { link.setAttribute('href', waHref(txtEl.value)); };
      txtEl.addEventListener('input', sync);
      m.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]'); if (!b) return; var x = b.dataset.act;
        if (x === 'copy') {
          var v = txtEl.value;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(v).then(function () { toast(t('daily_copied'), 'ok'); }, function () { txtEl.select(); try { document.execCommand('copy'); } catch (er) {} toast(t('daily_copied'), 'ok'); });
          } else { txtEl.select(); try { document.execCommand('copy'); } catch (er) {} toast(t('daily_copied'), 'ok'); }
        } else if (x === 'refresh') { rerender(); }
        else if (x === 'savenum') {
          db.settings.ownerWa = waDigits($('#daily_num', m).value); SM.save(); toast(t('saved'), 'ok'); rerender();
        }
      });
    }
  };

  /* ================= WASTE / DAMAGED & EXPIRED (توالف) ================= */
  function expBadge(d) {
    if (d === null) return '';
    if (d < 0) return badge(t('exp_expired'), 'danger');
    if (d <= 7) return badge(t('exp_soon'), 'warn');
    if (d <= 30) return badge(t('exp_near'), '');
    return badge(t('exp_ok'), 'ok');
  }
  function expList() {
    return db.products.filter(function (p) { return p.active && p.exp; })
      .map(function (p) { return { p: p, d: SM.expDays(p) }; })
      .filter(function (x) { return x.d !== null; })
      .sort(function (a, b) { return a.d - b.d; });
  }
  V.expiry = {
    render: function () {
      S.ex = S.ex || '30';
      var all = expList();
      var list = all.filter(function (x) {
        if (S.ex === 'expired') return x.d < 0;
        if (S.ex === 'all') return true;
        return x.d <= +S.ex;
      });
      var expired = all.filter(function (x) { return x.d < 0; }).length;
      var soon = all.filter(function (x) { return x.d >= 0 && x.d <= 7; }).length;
      var chips = '<div class="chips" role="group" aria-label="' + esc(t('exp_window')) + '">' +
        [['7', t('exp_7')], ['30', t('exp_30')], ['90', t('exp_90')], ['expired', t('exp_expired')], ['all', t('exp_all')]].map(function (k) {
          return '<button class="chip' + (S.ex === k[0] ? ' on' : '') + '" data-ex="' + k[0] + '">' + k[1] + '</button>';
        }).join('') + '</div>';
      var rows = list.map(function (x) {
        var p = x.p;
        return [pname(p) + '<div class="sub cd">' + esc(p.code) + '</div>',
          qtyS(SM.stock(p.id, 'floor')), qtyS(SM.stock(p.id, 'room')),
          '<span class="cd">' + esc(p.exp) + '</span>',
          '<b class="' + (x.d < 0 ? 'neg' : '') + '" dir="ltr">' + num(x.d) + '</b>',
          expBadge(x.d)];
      });
      return head('nav_expiry', 'exp_sub', '<button class="btn ghost" data-act="exp">' + ic('download') + t('export_csv') + '</button>') +
        ((expired || soon) ? '<div class="alertbar">' + ic('alert') + '<span>' + t('exp_alert', num(expired), num(soon)) + '</span></div>' : '') +
        chips + '<div class="card">' + table([{ h: t('product') }, { h: t('loc_floor'), c: 'n' }, { h: t('loc_room'), c: 'n' }, { h: t('exp_date') }, { h: t('days_left'), c: 'n' }, { h: t('status') }], rows, { empty: t('exp_none') }) + '</div>';
    },
    bind: function (m) {
      m.addEventListener('click', function (e) {
        var c = e.target.closest('[data-ex]');
        if (c) { S.ex = c.dataset.ex; rerender(); return; }
        var b = e.target.closest('[data-act]');
        if (!b || b.dataset.act !== 'exp') return;
        var out = [['code', 'name', 'category', 'expiry', 'days_left', 'floor', 'room']];
        expList().forEach(function (x) { var p = x.p; out.push([p.code, L(p.name), p.cat, p.exp, x.d, SM.stock(p.id, 'floor'), SM.stock(p.id, 'room')]); });
        SM.download('expiry.csv', SM.csv(out));
      });
    }
  };

  V.waste = {
    render: function () {
      S.rk = S.rk || '30';
      var chips = '<div class="chips" role="group">' + ['today', '7', '30', 'month'].map(function (k) { return '<button class="chip' + (S.rk === k ? ' on' : '') + '" data-rk="' + k + '">' + t('per_' + k) + '</button>'; }).join('') + '</div>';
      var r = range(S.rk), a = SM.agg(r[0], r[1]);
      var rows = db.waste.slice().reverse().filter(function (w) { return w.ts >= r[0] && w.ts <= r[1]; });
      var reasons = Object.keys(a.byReason);
      return head('nav_waste', 'waste_sub', '<button class="btn pri" data-act="new">' + ic('plus') + t('record_waste') + '</button>') + chips +
        '<div class="kpis">' + kpi(t('waste_loss'), money(a.waste), t('net_profit_note'), a.waste ? 'warn' : '') + kpi(t('waste_units'), qtyS(SM.r3(a.wasteQty))) + kpi(t('gross_profit'), money(a.gross)) + kpi(t('net_profit'), money(a.profit), t('after_waste'), 'ok') + '</div>' +
        (reasons.length ? '<div class="card"><div class="cardhead"><h3>' + t('waste_by_reason') + '</h3></div>' + table([{ h: t('reason') }, { h: t('waste_loss'), c: 'n' }], reasons.map(function (k) { return [esc(t('wr_' + k)), money(a.byReason[k])]; })) + '</div>' : '') +
        '<div class="card">' + table([{ h: t('date') }, { h: t('product') }, { h: t('location') }, { h: t('qty'), c: 'n' }, { h: t('reason') }, { h: t('waste_loss'), c: 'n' }], rows.map(function (w) { var p = SM.prod(w.pid); return [esc(SM.dtF(w.ts)), p ? pname(p) : '-', esc(SM.locName(w.loc)), qtyS(w.qty), badge(t('wr_' + w.reason), w.reason === 'expired' ? 'warn' : 'bad') + (w.note ? '<div class="sub">' + esc(w.note) + '</div>' : ''), '<b class="neg">' + money(SM.r2(w.qty * w.cost)) + '</b>']; }), { empty: t('no_waste') }) + '</div>';
    },
    bind: function (m) {
      m.addEventListener('click', function (e) { var k = e.target.closest('[data-rk]'); if (k) { S.rk = k.dataset.rk; rerender(); return; } if (e.target.closest('[data-act="new"]')) wasteForm(); });
    }
  };
  function wasteForm() {
    var W = { pid: null };
    modal({ title: t('record_waste'), body: '<div class="grid2"><div class="full">' + pickerHTML('wp') + '<div id="winfo" class="hint"></div></div>' + field(t('location'), '<select id="w_loc">' + opts([['floor', t('loc_floor')], ['room', t('loc_room')]], db.settings.posLoc) + '</select>') + field(t('qty'), '<input id="w_q" type="number" min="0" step="any" value="1">') +
      field(t('reason'), '<select id="w_r">' + opts(['expired', 'damaged', 'spoiled', 'other'].map(function (k) { return [k, t('wr_' + k)]; }), 'expired') + '</select>') + field(t('note'), '<input id="w_n" maxlength="80">') + '</div><div class="invtot"><div class="big"><span>' + t('waste_loss') + '</span><b id="w_loss">' + money(0) + '</b></div></div><div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: t('record_waste'), cls: 'pri', fn: commit }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
        wirePicker(el, 'wp', function (p) { W.pid = p.id; $('#wp', el).value = L(p.name); upd(); $('#w_q', el).focus(); }); ['w_loc', 'w_q'].forEach(function (i) { $('#' + i, el).addEventListener('input', upd); }); upd(); } });
    function upd() { if (!W.pid) return; var p = SM.prod(W.pid), q = readNum($('#w_q')); $('#winfo').textContent = t('current_stock') + ': ' + t('loc_floor') + ' ' + qtyS(SM.stock(W.pid, 'floor')) + ' · ' + t('loc_room') + ' ' + qtyS(SM.stock(W.pid, 'room')); $('#w_loss').innerHTML = money(SM.r2(q * p.cost)); }
    function commit() {
      if (!W.pid) { $('#ferr').textContent = t('pick_product'); return; } var p = SM.prod(W.pid), l = $('#w_loc').value, q = readNum($('#w_q')); if (q <= 0) { $('#ferr').textContent = t('err_qty'); return; }
      var go = function () { var w = { id: SM.id('w', 'waste'), ts: Date.now(), pid: p.id, qty: q, loc: l, reason: $('#w_r').value, cost: SM.costOf(p), note: $('#w_n').value }; db.waste.push(w); SM.move(p.id, l, -q, 'waste', w.id, t('wr_' + w.reason)); SM.save(); closeModal(); toast(t('waste_saved'), 'ok'); rerender(); };
      if (SM.stock(p.id, l) - q < 0) { closeModal(); confirmBox(t('warn_negative', L(p.name), qtyS(SM.stock(p.id, l) - q)), go, { danger: true, yes: t('go_negative'), focusCancel: true }); return; } go();
    }
  }

  /* ================= POS ================= */
  function focusScan() { var s = $('#scan'); if (s && !curModal && !PF) { s.focus(); } }
  function cartCalc() { return SM.buildSale(db, cart); }
  function cartCount() { return cart.lines.reduce(function (a, l) { return a + (SM.prod(l.pid).unit === 'kg' ? 1 : l.qty); }, 0); }
  function setMsg(kind, text) { posMsg = text ? { k: kind, t: text } : null; var el = $('#scanmsg'); if (el) { el.className = 'scanmsg ' + (posMsg ? posMsg.k : ''); el.textContent = posMsg ? posMsg.t : ''; } }
  function availAt(p) { return SM.stock(p.id, db.settings.posLoc); }
  function addToCart(p, qty, force) {
    if (!SM.openShift()) { toast(t('need_shift'), 'warn'); openShiftForm(function () { rerender(); }); return false; }
    var l = cart.lines.filter(function (x) { return x.pid === p.id; })[0], nq = SM.r3((l ? l.qty : 0) + qty), av = availAt(p);
    if (nq > av && !(l && l.ack) && !force) {
      var other = SM.stock(p.id, db.settings.posLoc === 'floor' ? 'room' : 'floor');
      modal({ title: t('stock_warn_title'), cls: 'warnmodal', noEsc: false, body: '<p class="msg">' + t('stock_warn', esc(L(p.name)), qtyS(av), esc(SM.locName(db.settings.posLoc)), qtyS(nq), qtyS(other), esc(SM.locName(db.settings.posLoc === 'floor' ? 'room' : 'floor'))) + '</p>', foot: [
        { label: t('cancel'), cls: 'ghost pri', id: 'swCancel', fn: closeModal }, { label: t('sell_anyway'), cls: 'danger-o', fn: function () { closeModal(); addToCart(p, qty, true); } }] });
      var c = $('#swCancel'); if (c) { c.setAttribute('data-primary', ''); c.focus(); } beep(false); return false;
    }
    if (l) { l.qty = nq; if (force) l.ack = true; } else { l = { pid: p.id, qty: qty, disc: 0, ack: !!force }; cart.lines.push(l); }
    cart.sel = cart.lines.indexOf(l); drawCart(); flashLine(l.pid); return true;
  }
  function flashLine(pid) { var el = $('[data-line="' + pid + '"]'); if (el) { el.classList.add('flash'); el.scrollIntoView({ block: 'nearest' }); setTimeout(function () { el.classList.remove('flash'); }, 700); } }
  function askWeight(p) {
    modal({ title: esc(L(p.name)), body: '<p class="hint">' + t('weight_hint', money(p.price)) + '</p>' + field(t('weight_kg'), '<input id="wk" type="number" min="0.001" step="0.001" inputmode="decimal" data-autofocus>'), foot: [{ label: t('add'), cls: 'pri', fn: function () { var w = readNum($('#wk')); if (w <= 0) return; closeModal(); addToCart(p, SM.r3(w)); } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  /* the scan/search field entry point */
  function handleScan(raw) {
    var q = digitsToLatin(raw).trim(); if (!q) return;
    var mult = 1, mm = q.match(/^(\d*\.?\d+)\s*[*xX×]\s*(.+)$/);
    if (mm) { mult = parseFloat(mm[1]); q = mm[2].trim(); }
    /* a weight label carries its own weight: scan it and the kg lands in the cart */
    var wq = SM.wParse(q);
    if (wq) {
      if (!wq.p.active) return notFound(q, t('item_inactive', L(wq.p.name)));
      setMsg('ok', L(wq.p.name) + ' · ' + qtyF(wq.kg, 'kg') + ' ' + t('unit_kg') + ' ✓'); beep(true);
      addToCart(wq.p, wq.kg); return;
    }
    var p = SM.byCode(q);
    if (p) {
      if (!p.active) return notFound(q, t('item_inactive', L(p.name)));
      setMsg('ok', L(p.name) + ' ✓'); beep(true);
      if (p.unit === 'kg' && !mm) { askWeight(p); return; } addToCart(p, mult); return;
    }
    var looksCode = /^[A-Za-z0-9\-]{6,}$/.test(q) && /\d/.test(q);
    if (looksCode) return notFound(q);
    var hits = searchProducts(q, function (x) { return x.active; });
    if (hits.length) { var sel = S.hi || 0; var pick = hits[Math.min(sel, hits.length - 1)]; if (pick.unit === 'kg' && !mm) { askWeight(pick); } else addToCart(pick, mult); setMsg('ok', L(pick.name) + ' ✓'); beep(true); return; }
    notFound(q);
  }
  function notFound(code, custom) {
    beep(false); var msg = custom || t('not_found_msg', code); setMsg('bad', msg);
    var s = $('#scan'); if (s) s.value = ''; hideResults();
    modal({ title: t('not_found_title'), cls: 'errmodal', body: '<div class="nf"><div class="nfi">' + ic('alert') + '</div><p class="msg big">' + esc(msg) + '</p><p class="hint">' + t('not_found_hint') + '</p></div>', foot: [{ label: t('ok'), cls: 'pri', id: 'nfOk', fn: closeModal }] });
    var b = $('#nfOk'); if (b) { b.setAttribute('data-primary', ''); b.focus(); }
  }
  function hideResults() { var r = $('#sres'); if (r) { r.hidden = true; r.innerHTML = ''; } S.hi = 0; S.hits = []; }
  function showResults(q) {
    var r = $('#sres'); if (!r) return; var hits = q.trim() && !/^\d{6,}$/.test(digitsToLatin(q).trim()) ? searchProducts(q, function (x) { return x.active; }).slice(0, 7) : [];
    S.hits = hits; S.hi = 0; if (!hits.length) { r.hidden = true; r.innerHTML = ''; return; }
    r.hidden = false; r.innerHTML = hits.map(function (p, i) { return '<button type="button" class="pickrow' + (i === 0 ? ' on' : '') + '" data-pid="' + p.id + '"><span><b>' + pname(p) + '</b><i class="cd">' + esc(p.code) + '</i></span><span>' + money(SM.unitPrice(p, cart.tier)) + ' <small>(' + qtyS(availAt(p)) + ')</small></span></button>'; }).join('');
  }
  function lineHTML(l, i) {
    var p = SM.prod(l.pid), c = cartCalc().lines[i];
    return '<div class="cl' + (i === cart.sel ? ' sel' : '') + (l.ack ? ' ack' : '') + '" data-line="' + l.pid + '" data-i="' + i + '"><div class="cl-main"><b>' + pname(p) + '</b><span class="sub">' + money(SM.unitPrice(p, cart.tier)) + ' / ' + unitName(p.unit) + (SM.itemOffer(p.id, SM.tierPrice(p, cart.tier)) ? ' · <em class="ofr">' + t('offer_word') + '</em>' : '') + (l.disc ? ' · -' + num(l.disc) + '%' : '') + (l.ack ? ' · <em class="neg">' + t('oversold') + '</em>' : '') + '</span>' + ((p.pack || 1) > 1 ? '<button type="button" class="btn ghost sm mini" data-carton="' + p.id + '">+ ' + num(p.pack) + ' ' + t('carton_word') + '</button>' : '') + '</div>' +
      '<div class="stepper"><button type="button" data-q="-1" aria-label="' + esc(t('decrease')) + '">' + ic('minus') + '</button><input class="qin" data-qi value="' + qtyF(l.qty, p.unit) + '" inputmode="decimal" aria-label="' + esc(t('qty')) + '"><button type="button" data-q="1" aria-label="' + esc(t('increase')) + '">' + ic('plus') + '</button></div>' +
      '<div class="cl-t">' + money(c ? c.net : 0) + '</div><button type="button" class="iconbtn" data-edit aria-label="' + esc(t('edit')) + '">' + ic('edit') + '</button><button type="button" class="iconbtn" data-del aria-label="' + esc(t('remove')) + '">' + ic('trash') + '</button></div>';
  }
  function drawCart() {
    var box = $('#cartlines'); if (!box) return; var c = cartCalc();
    box.innerHTML = cart.lines.length ? cart.lines.map(lineHTML).join('') : '<div class="cartempty">' + ic('pos', 'big') + '<p>' + t('cart_empty') + '</p><small>' + t('cart_empty_hint') + '</small></div>';
    $('#ctot').innerHTML = '<div><span>' + t('subtotal') + '</span><b>' + money(c.sub) + '</b></div>' + (c.cd ? '<div><span>' + t('discount') + (c.offer ? ' (' + t('offer_word') + ')' : '') + '</span><b>-' + money(c.cd) + '</b></div>' : '') + (c.tax ? '<div class="muted"><span>' + t('vat_incl', num(db.settings.vat) + '%') + '</span><b>' + money(c.tax) + '</b></div>' : '') + '<div class="grand"><span>' + t('total') + '</span><b>' + money(c.total) + '</b></div>';
    var n = cart.lines.length; $('#paybtn').disabled = !n; $('#paytot').innerHTML = n ? money(c.total) : ''; var cc = $('#cartcount'); if (cc) cc.textContent = num(n); var mt = $('#mobtotal'); if (mt) mt.innerHTML = money(c.total);
    var ts = $('#tiersel'); if (ts) { ts.value = cart.tier || ''; ts.classList.toggle('on', !!cart.tier); } var cu = $('#custbtn'); if (cu) cu.innerHTML = ic('user') + '<span>' + (cart.cust ? custName(cart.cust) : t('walkin')) + '</span>';
    var pk = $('#parkbtn'); if (pk) pk.querySelector('.pn').textContent = db.parked.length ? ' (' + num(db.parked.length) + ')' : '';
  }
  V.pos = {
    render: function () {
      S.cat = S.cat || ''; var sh = SM.openShift();
      var tiles = db.products.filter(function (p) { return p.active && (!S.cat || p.cat === S.cat); }).map(function (p) {
        var av = availAt(p); return '<button type="button" class="tile' + (av <= 0 ? ' out' : '') + '" data-pid="' + p.id + '" style="--c:' + SM.catColor(p.cat) + '"><span class="tn">' + pname(p) + '</span><span class="tp">' + (SM.itemOffer(p.id, p.price) ? '<s class="was">' + money(p.price) + '</s> ' + money(SM.unitPrice(p, '')) : money(p.price)) + (p.unit === 'kg' ? '/' + unitName('kg') : '') + '</span><span class="ts">' + (av <= 0 ? t('st_out') : qtyS(av)) + '</span></button>';
      }).join('');
      return '<div class="pos' + (S.showCart ? ' show-cart' : '') + '" id="posroot">' +
        (sh ? '' : '<div class="alertbar warn">' + ic('alert') + '<span>' + t('need_shift') + '</span><button class="btn sm pri" data-act="openshift">' + t('open_shift') + '</button></div>') +
        '<div class="postabs"><button type="button" data-ptab="items" class="on">' + t('products') + '</button><button type="button" data-ptab="cart">' + t('cart') + ' (<span id="cartcount">0</span>) <b id="mobtotal"></b></button></div>' +
        '<div class="pos-l"><div class="scanrow">' + ic('labels') + '<input id="scan" type="text" inputmode="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(t('scan_ph')) + '" aria-label="' + esc(t('scan_ph')) + '" data-noenter><kbd class="hide-s">F2</kbd></div><div class="scanmsg" id="scanmsg" role="alert"></div><div class="pickres" id="sres" hidden></div>' +
        '<div class="chips scroll" role="group" aria-label="' + esc(t('category')) + '"><button class="chip' + (!S.cat ? ' on' : '') + '" data-cat="">' + t('all_cats') + '</button>' + SM.CATS.map(function (c) { return '<button class="chip' + (S.cat === c[0] ? ' on' : '') + '" data-cat="' + c[0] + '">' + c[SM.isAr() ? 1 : 2] + '</button>'; }).join('') + '</div><div class="tiles">' + tiles + '</div></div>' +
        '<aside class="pos-r"><div class="cart-h"><button type="button" class="btn ghost sm" id="custbtn"></button><select id="tiersel" class="tiersel" aria-label="' + esc(t('tier_label')) + '"><option value="">' + t('tier_retail') + '</option>' + SM.tierDefs().map(function (x) { return '<option value="' + x.id + '">' + esc(L(x.name)) + '</option>'; }).join('') + '</select><button type="button" class="btn ghost sm" id="parkbtn">' + ic('pause') + t('hold') + '<span class="pn"></span></button><button type="button" class="btn ghost sm" id="clearbtn">' + ic('trash') + t('clear') + '</button></div><div class="cartlines" id="cartlines"></div>' +
        '<div class="cart-f"><div class="ctot" id="ctot"></div><div class="cart-b"><button type="button" class="btn ghost" id="drawerbtn" title="' + esc(t('drawer_hint')) + '">' + ic('box') + ' ' + t('drawer_btn') + '</button><button type="button" class="btn ghost" id="discbtn">% ' + t('discount') + ' <kbd>F4</kbd></button><button type="button" class="btn pri big" id="paybtn" disabled>' + t('pay') + ' <span id="paytot"></span> <kbd>F9</kbd></button></div></div></aside></div>';
    },
    bind: function (m) {
      drawCart(); if (posMsg) setMsg(posMsg.k, posMsg.t);
      var sc = $('#scan', m);
      sc.addEventListener('input', function () { showResults(sc.value); });
      sc.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); var v = sc.value; sc.value = ''; var hs = S.hits || []; if (hs.length && !/^\d{6,}$/.test(digitsToLatin(v).trim()) && !SM.byCode(digitsToLatin(v).trim())) { var pk = hs[S.hi || 0]; hideResults(); if (pk.unit === 'kg') askWeight(pk); else { addToCart(pk, 1); beep(true); setMsg('ok', L(pk.name) + ' ✓'); } } else { hideResults(); handleScan(v); } }
        else if (e.key === 'ArrowDown' && S.hits && S.hits.length) { e.preventDefault(); S.hi = Math.min((S.hi || 0) + 1, S.hits.length - 1); $$('#sres .pickrow').forEach(function (b, i) { b.classList.toggle('on', i === S.hi); }); }
        else if (e.key === 'ArrowUp' && S.hits && S.hits.length) { e.preventDefault(); S.hi = Math.max((S.hi || 0) - 1, 0); $$('#sres .pickrow').forEach(function (b, i) { b.classList.toggle('on', i === S.hi); }); }
        else if (e.key === 'ArrowDown' && !sc.value && cart.lines.length) { e.preventDefault(); cart.sel = Math.min(cart.sel + 1, cart.lines.length - 1); drawCart(); }
        else if (e.key === 'ArrowUp' && !sc.value && cart.lines.length) { e.preventDefault(); cart.sel = Math.max(cart.sel - 1, 0); drawCart(); }
        else if ((e.key === '+' || e.key === '-') && !sc.value && cart.sel >= 0 && cart.lines[cart.sel]) { e.preventDefault(); chgQty(cart.sel, e.key === '+' ? 1 : -1); }
        else if (e.key === 'Delete' && !sc.value && cart.sel >= 0) { e.preventDefault(); cart.lines.splice(cart.sel, 1); cart.sel = Math.min(cart.sel, cart.lines.length - 1); drawCart(); }
        else if (e.key === 'Escape') { sc.value = ''; hideResults(); setMsg('', ''); }
      });
      $('#sres', m).addEventListener('mousedown', function (e) { e.preventDefault(); });
      $('#sres', m).addEventListener('click', function (e) { var b = e.target.closest('[data-pid]'); if (!b) return; var p = SM.prod(b.dataset.pid); sc.value = ''; hideResults(); if (p.unit === 'kg') askWeight(p); else addToCart(p, 1); focusScan(); });
      m.addEventListener('click', function (e) {
        var tile = e.target.closest('.tile'); if (tile) { var p = SM.prod(tile.dataset.pid); if (p.unit === 'kg') askWeight(p); else addToCart(p, 1); if (!curModal) focusScan(); return; }
        var ct = e.target.closest('[data-cat]'); if (ct) { S.cat = ct.dataset.cat; var showC = S.showCart; rerender(); return; }
        var pt = e.target.closest('[data-ptab]'); if (pt) { S.showCart = pt.dataset.ptab === 'cart'; $('#posroot').classList.toggle('show-cart', S.showCart); $$('[data-ptab]').forEach(function (b) { b.classList.toggle('on', b === pt); }); return; }
        var ac = e.target.closest('[data-act]'); if (ac && ac.dataset.act === 'openshift') { openShiftForm(); return; }
        var ln = e.target.closest('.cl'); if (ln) {
          var i = +ln.dataset.i; if (e.target.closest('[data-carton]')) { var pk = (SM.prod(cart.lines[i].pid).pack || 1); cart.lines[i].qty = SM.r3(cart.lines[i].qty + pk); drawCart(); flashLine(cart.lines[i].pid); return; }
          if (e.target.closest('[data-q]')) { chgQty(i, +e.target.closest('[data-q]').dataset.q); } else if (e.target.closest('[data-del]')) { cart.lines.splice(i, 1); cart.sel = Math.min(cart.sel, cart.lines.length - 1); drawCart(); focusScan(); } else if (e.target.closest('[data-edit]')) editLine(i); else if (!e.target.closest('[data-qi]')) { cart.sel = i; drawCart(); focusScan(); }
        }
      });
      m.addEventListener('change', function (e) { var qi = e.target.closest('[data-qi]'); if (!qi) return; var i = +qi.closest('.cl').dataset.i, v = readNum(qi); setQty(i, v); focusScan(); });
      m.addEventListener('keydown', function (e) { if (e.target.matches('[data-qi]') && e.key === 'Enter') { e.preventDefault(); e.target.blur(); } });
      $('#drawerbtn', m).addEventListener('click', drawerOpen);
      $('#paybtn', m).addEventListener('click', payForm); $('#discbtn', m).addEventListener('click', discountForm); $('#custbtn', m).addEventListener('click', custPicker); $('#tiersel', m).addEventListener('change', function (e) { cart.tier = e.target.value || ''; drawCart(); });
      $('#clearbtn', m).addEventListener('click', function () { if (!cart.lines.length) return; confirmBox(t('clear_cart_confirm'), function () { cart.lines = []; cart.disc = { type: 'pct', v: 0 }; cart.cust = null; cart.sel = -1; drawCart(); }, { danger: true, yes: t('clear') }); });
      $('#parkbtn', m).addEventListener('click', parkMenu);
    }
  };
  function chgQty(i, d) { var l = cart.lines[i], p = SM.prod(l.pid), step = p.unit === 'kg' ? 0.5 : 1; setQty(i, SM.r3(l.qty + d * step)); }
  function setQty(i, v) {
    var l = cart.lines[i]; if (!l) return; var p = SM.prod(l.pid);
    if (v <= 0) { cart.lines.splice(i, 1); cart.sel = Math.min(cart.sel, cart.lines.length - 1); drawCart(); return; }
    if (v > l.qty && v > availAt(p) && !l.ack) { var old = l.qty; l.qty = old; addToCartSet(p, l, v); return; }
    l.qty = v; drawCart();
  }
  function addToCartSet(p, l, v) {
    var av = availAt(p);
    modal({ title: t('stock_warn_title'), cls: 'warnmodal', body: '<p class="msg">' + t('stock_warn', esc(L(p.name)), qtyS(av), esc(SM.locName(db.settings.posLoc)), qtyS(v), qtyS(SM.stock(p.id, db.settings.posLoc === 'floor' ? 'room' : 'floor')), esc(SM.locName(db.settings.posLoc === 'floor' ? 'room' : 'floor'))) + '</p>', foot: [{ label: t('cancel'), cls: 'ghost pri', id: 'swCancel', fn: function () { closeModal(); drawCart(); } }, { label: t('sell_anyway'), cls: 'danger-o', fn: function () { l.qty = v; l.ack = true; closeModal(); drawCart(); } }] });
    var c = $('#swCancel'); if (c) { c.setAttribute('data-primary', ''); c.focus(); } beep(false);
  }
  function editLine(i) {
    var l = cart.lines[i], p = SM.prod(l.pid);
    modal({ title: esc(L(p.name)), body: '<div class="grid2">' + field(t('qty'), '<input id="el_q" type="number" step="any" min="0" value="' + l.qty + '" data-autofocus>') + field(t('line_disc'), '<input id="el_d" type="number" min="0" max="100" step="1" value="' + l.disc + '">') + '</div>', foot: [{ label: t('save'), cls: 'pri', fn: function () { var q = readNum($('#el_q')), d = Math.max(0, Math.min(100, readNum($('#el_d')))); closeModal(); l.disc = d; setQty(i, q); drawCart(); } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
  }
  function discountForm() {
    var D = cart.disc;
    modal({ title: t('discount'), body: '<div class="grid2">' + field(t('type'), '<select id="d_t">' + opts([['pct', t('disc_pct')], ['amt', t('disc_amt')]], D.type) + '</select>') + field(t('value'), '<input id="d_v" type="number" min="0" step="0.01" value="' + (D.v || '') + '" data-autofocus>') + '</div>', foot: [{ label: t('apply'), cls: 'pri', fn: go }, { label: t('remove_disc'), cls: 'ghost', fn: function () { cart.disc = { type: 'pct', v: 0 }; closeModal(); drawCart(); } }] });
    function go() {
      var ty = $('#d_t').value, v = Math.max(0, readNum($('#d_v'))), cap = +db.settings.maxDisc || 0;
      var apply = function () { cart.disc = { type: ty, v: v }; closeModal(); drawCart(); };
      var over = !SM.isOwner() && v > 0 && (ty === 'amt' || v > cap);
      if (!over) { if (v > 0) { SM.audit('discount', (ty === 'pct' ? v + '%' : SM.moneyTxt(v))); SM.save(); } apply(); return; }
      closeModal();
      managerAsk(t('disc_over'), function (mgr) {
        SM.audit('discount_override', (ty === 'pct' ? v + '%' : SM.moneyTxt(v)) + ' · ' + L(mgr.name));
        SM.save(); apply();
      });
    }
  }
  function custPicker() {
    var body = '<div class="searchbox">' + ic('search') + '<input id="cp_q" type="search" data-noenter autocomplete="off" placeholder="' + esc(t('search_customers')) + '"></div><div id="cp_l" class="pickres inline"></div><div class="rowbtns"><button class="btn ghost" id="cp_new">' + ic('plus') + t('add_customer') + '</button><button class="btn ghost" id="cp_walk">' + t('walkin') + '</button></div>';
    modal({ title: t('customer'), body: body, onOpen: function (el) {
      var draw = function () { var q = normAr(digitsToLatin($('#cp_q', el).value)); $('#cp_l', el).innerHTML = db.customers.filter(function (c) { return !q || normAr(c.name[0] + ' ' + c.name[1] + ' ' + c.phone).indexOf(q) >= 0; }).slice(0, 8).map(function (c) { return '<button type="button" class="pickrow" data-c="' + c.id + '"><b>' + esc(L(c.name)) + '</b><span class="ltr">' + esc(c.phone) + ' · ' + num(c.points) + ' ★</span></button>'; }).join(''); };
      draw(); $('#cp_q', el).addEventListener('input', draw);
      el.addEventListener('click', function (e) { var b = e.target.closest('[data-c]'); if (b) { cart.cust = b.dataset.c; var cc = SM.find('customers', cart.cust); cart.tier = (cc && cc.tier) || ''; closeModal(); drawCart(); } if (e.target.closest('#cp_walk')) { cart.cust = null; cart.tier = ''; closeModal(); drawCart(); } if (e.target.closest('#cp_new')) { closeModal(); partyForm('customers'); } });
    } });
  }
  function parkMenu() {
    var rows = db.parked.map(function (p, i) { return '<div class="parkrow"><div><b>' + t('held_n', num(i + 1)) + '</b><span class="sub">' + num(p.lines.length) + ' ' + t('items') + ' · ' + esc(SM.timeF(p.ts)) + '</span></div><button class="btn sm pri" data-rec="' + i + '">' + t('recall') + '</button><button class="iconbtn" data-rm="' + i + '" aria-label="' + esc(t('remove')) + '">' + ic('trash') + '</button></div>'; }).join('') || '<p class="hint">' + t('no_held') + '</p>';
    modal({ title: t('hold'), body: (cart.lines.length ? '<button class="btn pri block" id="hold_now">' + ic('pause') + t('hold_current') + '</button>' : '') + '<div class="parklist">' + rows + '</div>', onOpen: function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('#hold_now')) { db.parked.push({ ts: Date.now(), lines: cart.lines, disc: cart.disc, cust: cart.cust, tier: cart.tier || '' }); cart = { lines: [], disc: { type: 'pct', v: 0 }, cust: null, sel: -1 }; SM.save(); closeModal(); drawCart(); toast(t('held_ok'), 'ok'); return; }
        var r = e.target.closest('[data-rec]'); if (r) { if (cart.lines.length) { toast(t('finish_first'), 'warn'); return; } var p = db.parked.splice(+r.dataset.rec, 1)[0]; cart = { lines: p.lines, disc: p.disc, cust: p.cust, tier: p.tier || '', sel: 0 }; SM.save(); closeModal(); drawCart(); return; }
        var d = e.target.closest('[data-rm]'); if (d) { db.parked.splice(+d.dataset.rm, 1); SM.save(); closeModal(); parkMenu(); }
      });
    } });
  }
  /* payment */
  function payForm() {
    if (!cart.lines.length) return; if (!SM.openShift()) { openShiftForm(); return; }
    var c = cartCalc(), total = c.total, quick = [], seen = {};
    [50, 100, 200, 500].forEach(function (n) { var v = Math.ceil(total / n) * n; if (v >= total && !seen[v]) { seen[v] = 1; quick.push(v); } });
    var body = '<div class="paytotal"><span>' + t('amount_due') + '</span><b>' + money(total) + '</b></div><div class="payrows">' +
      ['cash', 'card', 'wallet', 'instapay'].concat(cart.cust ? ['credit'] : []).map(function (k) { return '<label class="payrow"><span>' + ic(k) + payLabel(k) + '</span><input type="number" min="0" step="0.01" inputmode="decimal" data-pm="' + k + '" ' + (k === 'cash' ? 'data-autofocus' : '') + ' placeholder="0"></label>'; }).join('') + '</div>' + (cart.cust ? '' : '<p class="hint">' + t('credit_hint') + '</p>') +
      '<div class="quick"><button type="button" class="btn ghost sm" data-ex="cash">' + t('exact_cash') + '</button><button type="button" class="btn ghost sm" data-ex="card">' + t('exact_card') + '</button><button type="button" class="btn ghost sm" data-ex="wallet">' + t('exact_wallet') + '</button><button type="button" class="btn ghost sm" data-ex="instapay">' + t('exact_instapay') + '</button>' + quick.map(function (v) { return '<button type="button" class="btn ghost sm" data-qc="' + v + '">' + money(v) + '</button>'; }).join('') + '</div>' +
      '<label class="payrow walrow" id="walrow" style="display:none"><span>' + ic('wallet') + t('wallet_to') + '</span><input type="tel" inputmode="numeric" dir="ltr" id="walnum" maxlength="11" placeholder="01XXXXXXXXX" autocomplete="off"></label><div class="paysum" id="paysum"></div><div class="paystate" id="paystate"></div><div class="formerr" id="ferr" role="alert"></div>';
    modal({ title: t('payment'), body: body, cls: 'paymodal', foot: [{ label: t('complete_sale') + ' <kbd>Enter</kbd>', cls: 'pri', id: 'payGo', fn: finish }, { label: t('cancel'), cls: 'ghost', fn: closeModal }], onOpen: function (el) {
      var vals = function () { var o = {}; $$('[data-pm]', el).forEach(function (i) { o[i.dataset.pm] = Math.max(0, readNum(i)); }); return o; };
      var upd = function () {
        var ci = $('[data-pm="credit"]', el);
        if (ci && cart.cust && !el._cman) { var pre = vals(); ci.value = String(SM.r2(Math.max(0, total - (pre.cash + pre.card + pre.wallet + (pre.instapay || 0))))); }
        var v = vals(), nc = v.card + v.wallet + (v.instapay || 0) + (v.credit || 0), paid = v.cash + nc, need = SM.r2(total - nc), box = $('#paysum', el), go = $('#payGo', el), ok = true, msg;
        if (nc > total + 0.001) { ok = false; msg = '<span class="neg">' + t('noncash_over') + '</span>'; } else if (v.cash + 0.001 < need) { ok = false; msg = t('remaining') + ': <b class="neg">' + money(SM.r2(need - v.cash)) + '</b>'; } else { msg = t('change') + ': <b class="pos big">' + money(SM.r2(v.cash - need)) + '</b>'; }
        var wr = $('#walrow', el), wn = $('#walnum', el), wOk = true; if (wr) { wr.style.display = v.wallet > 0 ? '' : 'none'; var wd = String(wn.value || '').replace(/\D/g, ''); if (v.wallet > 0 && !/^01[0-9]{9}$/.test(wd)) { wOk = false; if (ok) msg = '<span class="neg">' + t('wallet_to_need') + '</span>'; } el._wn = wd; }
        box.innerHTML = msg; go.disabled = !(ok && wOk); el._v = v;
        var sb = $('#paystate', el);
        if (sb) {
          var nonCredit = SM.r2(v.cash + v.card + v.wallet + (v.instapay || 0)), cr = SM.r2(v.credit || 0), rest = SM.r2(total - nonCredit - cr);
          var cls = rest <= 0.005 ? (cr > 0 ? 'warn' : 'ok') : 'bad';
          var head = rest > 0.005 ? t('pay_state_unpaid') : (cr > 0 ? (nonCredit > 0 ? t('pay_state_partial', money(cr)) : t('pay_state_credit', money(cr))) : t('pay_state_paid'));
          var mth = [];
          if (v.cash > 0) mth.push(t('pay_cash') + ' ' + money(v.cash));
          if (v.card > 0) mth.push(t('pay_card') + ' ' + money(v.card));
          if (v.wallet > 0) mth.push(t('pay_wallet') + ' ' + money(v.wallet) + (el._wn ? ' ← ' + el._wn : ''));
          if (v.instapay > 0) mth.push(t('pay_instapay') + ' ' + money(v.instapay));
          if (cr > 0) mth.push(t('pay_credit') + ' ' + money(cr));
          sb.className = 'paystate ' + cls;
          sb.innerHTML = '<b>' + head + '</b>' + (mth.length ? '<span class="pm">' + t('pay_methods') + ': ' + mth.join(' · ') + '</span>' : '') + (cr > 0 && cart.cust ? '<span class="pm">' + t('due_on_cust', custName(cart.cust)) + '</span>' : '');
        }
      };
      el.addEventListener('input', function (e) { if (e.target && e.target.dataset && e.target.dataset.pm === 'credit') el._cman = true; upd(); }); upd();
      el.addEventListener('click', function (e) {
        var ex = e.target.closest('[data-ex]'), qc = e.target.closest('[data-qc]');
        if (ex) { var v = vals(), other = (v.cash + v.card + v.wallet + (v.instapay || 0)) - (v[ex.dataset.ex] || 0); $('[data-pm="' + ex.dataset.ex + '"]', el).value = Math.max(0, SM.r2(total - other)); upd(); }
        if (qc) { $('[data-pm="cash"]', el).value = qc.dataset.qc; upd(); }
      });
      $('[data-pm="cash"]', el).addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.target.value) { e.target.value = total; upd(); } });
    } });
    function finish() {
      var el = curModal.el, v = el._v, nc = v.card + v.wallet + (v.instapay || 0) + (v.credit || 0), need = SM.r2(total - nc); if (nc > total + 0.001 || v.cash + 0.001 < need) return; if (v.wallet > 0 && !/^01[0-9]{9}$/.test(el._wn || '')) return;
      /* stock check at completion: anything still short and not acknowledged stops here */
      var short = cart.lines.filter(function (l) { return !l.ack && l.qty > availAt(SM.prod(l.pid)); });
      if (short.length) { closeModal(); modal({ title: t('stock_warn_title'), cls: 'warnmodal', body: '<p class="msg">' + t('short_lines') + '</p><ul>' + short.map(function (l) { var p = SM.prod(l.pid); return '<li>' + pname(p) + ': ' + qtyS(l.qty) + ' / ' + qtyS(availAt(p)) + '</li>'; }).join('') + '</ul>', foot: [{ label: t('cancel'), cls: 'ghost pri', id: 'swCancel', fn: closeModal }, { label: t('sell_anyway'), cls: 'danger-o', fn: function () { short.forEach(function (l) { l.ack = true; }); closeModal(); payForm(); } }] }); var cb = $('#swCancel'); if (cb) { cb.setAttribute('data-primary', ''); cb.focus(); } return; }
      var sh = SM.openShift(), sale = SM.buildSale(db, cart); sale.id = 'inv' + (db.seq.sale + 1); sale.no = 'INV-' + (++db.seq.sale); sale.ts = Date.now(); sale.shift = sh.id; sale.cashier = sh.cashier; sale.cust = cart.cust; sale.tier = cart.tier || ''; sale.offer = sale.offer || '';
      sale.pay = {}; if (v.cash > 0) sale.pay.cash = SM.r2(v.cash); if (v.card > 0) sale.pay.card = SM.r2(v.card); if (v.wallet > 0) { sale.pay.wallet = SM.r2(v.wallet); sale.walletTo = el._wn; } if (v.instapay > 0) sale.pay.instapay = SM.r2(v.instapay); if (v.credit > 0 && cart.cust) sale.pay.credit = SM.r2(v.credit);
      sale.change = SM.r2(Math.max(0, v.cash - need)); sale.paid = SM.r2(v.cash + nc); sale.status = 'done'; sale.pts = 0;
      var crAmt = SM.r2(sale.pay.credit || 0), cashPart = SM.r2(sale.paid - crAmt);
      sale.payStatus = crAmt <= 0.005 ? 'paid' : (cashPart > 0.005 ? 'partial' : 'unpaid'); sale.due = crAmt;
      sale.lines.forEach(function (l) { SM.move(l.pid, db.settings.posLoc, -l.qty, 'sale', sale.no, l.ack ? 'oversold' : ''); });
      if (cart.cust) { var cu = SM.find('customers', cart.cust); if (cu) { sale.pts = Math.floor(sale.total / 10); cu.points += sale.pts; cu.spent = SM.r2(cu.spent + sale.total); cu.orders++; if (sale.pay.credit > 0) { cu.bal = SM.r2((cu.bal || 0) + sale.pay.credit); cu.ledger = cu.ledger || []; cu.ledger.push({ ts: sale.ts, type: 'sale', amt: sale.pay.credit, ref: sale.no, shift: sh.id }); } } }
      db.sales.push(sale); SM.save(); cart = { lines: [], disc: { type: 'pct', v: 0 }, cust: null, sel: -1 }; setMsg('', ''); beep(true);
      closeModal(); doneModal(sale); drawCart();
    }
  }
  function doneModal(sale) {
    modal({ title: t('sale_done'), cls: 'donemodal', noX: true, body: '<div class="done"><div class="ok-i">' + ic('check') + '</div><div class="invno ltr">' + esc(sale.no) + '</div><div class="dtot2"><span>' + t('total') + '</span><b>' + money(sale.total) + '</b></div>' + (sale.change > 0 ? '<div class="chg"><span>' + t('change') + '</span><b>' + money(sale.change) + '</b></div>' : '') + (sale.pts ? '<div class="sub">+' + num(sale.pts) + ' ' + t('points') + '</div>' : '') + '</div>' + printButtons(sale.id, t('print_receipt')),
      foot: [{ label: t('new_sale') + ' <kbd>Enter</kbd>', cls: 'pri', id: 'newSale', fn: closeModal }], onOpen: function (el) { bindPrintButtons(el, function () { return function (f) { printSale(sale, f); }; }); var b = $('#newSale', el); b.setAttribute('data-primary', ''); b.focus(); } });
  }
  /* global keys */
  document.addEventListener('keydown', function (e) {
    if (view !== 'pos' || curModal || PF) return;
    if (e.key === 'F2') { e.preventDefault(); focusScan(); return; }
    if (e.key === 'F4') { e.preventDefault(); discountForm(); return; }
    if (e.key === 'F9' || (e.key === 'Enter' && e.ctrlKey)) { e.preventDefault(); payForm(); return; }
    var tg = e.target, tn = tg && tg.tagName;
    if (tn === 'INPUT' || tn === 'TEXTAREA' || tn === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.length === 1) focusScan();
  });
  document.addEventListener('keydown', function (e) {
    if (view !== 'pos' || curModal || PF) return;
    if (e.key === 'Enter') { var s = $('#scan'); if (s && document.activeElement !== s && !(document.activeElement && /BUTTON|A/.test(document.activeElement.tagName))) { s.focus(); } }
  });

  /* ================= boot ================= */
  V.pos.__v = 1;
  renderShell(); show(routeFromHash());
  /* idle auto-lock (idea 29): any activity restarts the clock */
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, function () { if (!isLocked) resetIdle(); }, true); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && !isLocked) resetIdle(); });
  resetIdle();
  if (!sessionStorage.getItem('sahly-super-demo')) {
    modal({ title: t('demo_title'), body: '<p class="msg">' + t('demo_long') + '</p>', noX: true, noEsc: false, noFocus: false, foot: [{ label: t('demo_ok'), cls: 'pri', id: 'demoOk', fn: function () { try { sessionStorage.setItem('sahly-super-demo', '1'); } catch (e) {} closeModal(); } }], onClose: function () { try { sessionStorage.setItem('sahly-super-demo', '1'); } catch (e) {} } });
  }
  SM.onSaveError = function () { toast(t('storage_full'), 'bad'); };
  window.SM_app = { go: go, db: function () { return db; }, view: function () { return view; } };
})();
