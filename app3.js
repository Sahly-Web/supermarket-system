/* Sahly Super — app3: extra features built overnight (loaded after app2.js).
   Everything here hooks into the first half through window.__SMX and never
   rewrites the existing code: views are wrapped, new report tabs are added. */
(function () {
  'use strict';
  var X = window.__SMX;
  if (!X) { if (window.console) console.warn('app3.js: app.js did not expose __SMX'); return; }
  var SM = X.SM, V = X.V, t = X.t, esc = X.esc, money = X.money, num = X.num, table = X.table,
      badge = X.badge, dts = X.dts, ic = X.ic, toast = X.toast, L = X.L, $ = X.$, rerender = X.rerender;
  function DB() { return X.db; }
  /* bilingual text without touching i18n.js */
  function A(ar, en) { return SM.isAr() ? ar : en; }
  function kpi(label, val, sub, kind) {
    return '<div class="kpi ' + (kind || '') + '"><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<i>' + sub + '</i>' : '') + '</div>';
  }
  function bars(items, aria) {
    var max = Math.max.apply(null, items.map(function (x) { return x.v || 0; }).concat([1]));
    return '<div class="bars" role="img" aria-label="' + esc(aria || '') + '">' + items.map(function (x) {
      return '<div class="bar"><i style="height:' + Math.max(2, Math.round((x.v || 0) / max * 100)) + '%" title="' + esc(x.title || '') + '"></i><span>' + esc(x.label || '') + '</span></div>';
    }).join('') + '</div>';
  }
  function pname(p) { return esc(L(p.name)); }
  function pct(v) { return SM.pct(v); }
  function range(d) { return d.r; }
  function inRange(ts, r) { return ts >= r[0] && ts <= r[1]; }
  function monthStart() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1).getTime(); }
  function addDays(ts, n) { return ts + n * 86400e3; }

  /* ================= 64: best selling hours ================= */
  V.reports.t_hours = function () {
    var d = this.data(), r = range(d), rev = {}, ord = {}, qty = {};
    DB().sales.forEach(function (s) {
      if (!inRange(s.ts, r) || s.status !== 'done') return;
      var h = new Date(s.ts).getHours();
      rev[h] = (rev[h] || 0) + s.total; ord[h] = (ord[h] || 0) + 1;
      s.lines.forEach(function (l) { qty[h] = (qty[h] || 0) + l.qty; });
    });
    var hours = [], i;
    for (i = 0; i < 24; i++) hours.push(i);
    var total = hours.reduce(function (s, h) { return s + (rev[h] || 0); }, 0);
    var best = hours.slice().sort(function (a, b) { return (rev[b] || 0) - (rev[a] || 0); })[0];
    var items = hours.map(function (h) {
      var lbl = (h % 3 === 0) ? (h < 10 ? '0' + h : h) : '';
      return { v: rev[h] || 0, label: lbl, title: (h < 10 ? '0' + h : h) + ':00 — ' + SM.moneyTxt(rev[h] || 0) };
    });
    var rows = hours.filter(function (h) { return (rev[h] || 0) > 0 || (ord[h] || 0) > 0; }).sort(function (a, b) { return (rev[b] || 0) - (rev[a] || 0); }).map(function (h) {
      return [(h < 10 ? '0' + h : h) + ':00', num(ord[h] || 0), money(rev[h] || 0), money(ord[h] ? rev[h] / ord[h] : 0), total ? pct((rev[h] || 0) / total * 100) : '-'];
    });
    return '<div class="kpis">' +
      kpi(A('أقوى ساعة', 'Best hour'), total ? ((best < 10 ? '0' + best : best) + ':00') : '-', A('مبيعاتها', 'Sales') + ': ' + money(rev[best] || 0), 'ok') +
      kpi(A('إجمالي الفترة', 'Period sales'), money(total), num(d.a.orders) + ' ' + A('فاتورة', 'invoices')) +
      kpi(A('متوسط الفاتورة', 'Avg basket'), money(d.a.orders ? total / d.a.orders : 0)) +
      kpi(A('أهدأ ساعة', 'Quietest hour'), (function () { var w = hours.filter(function (h) { return (ord[h] || 0) > 0; }).sort(function (a, b) { return (ord[a] || 0) - (ord[b] || 0); })[0]; return w == null ? '-' : (w < 10 ? '0' + w : w) + ':00'; })(), A('أقل زحمة', 'lowest traffic'), 'warn') +
      '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('المبيعات على مدار اليوم', 'Sales through the day') + '</h3><span class="sub">' + esc(SM.dateF(r[0]) + ' — ' + SM.dateF(r[1])) + '</span></div>' + bars(items, A('ساعات البيع', 'Sales by hour')) + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('ترتيب الساعات', 'Hours ranked') + '</h3></div>' +
      table([{ h: A('الساعة', 'Hour') }, { h: A('فواتير', 'Invoices'), c: 'n' }, { h: A('المبيعات', 'Sales'), c: 'n' }, { h: A('متوسط الفاتورة', 'Avg basket'), c: 'n' }, { h: '%', c: 'n' }], rows, { empty: t('no_data') }) +
      '<p class="hint">' + A('بيقولك أقوى وقت في المحل — رتّب عليه الموظفين وأوقات التوريد.', 'Shows the strongest hours, so you can plan staff and deliveries around them.') + '</p></div>';
  };

  /* ================= 48: ABC classification ================= */
  V.reports.t_abc = function () {
    var d = this.data(), a = d.a;
    var rows = Object.keys(a.byProd).map(function (k) { return { p: SM.prod(k), v: a.byProd[k] }; }).filter(function (x) { return x.p; });
    var total = rows.reduce(function (s, x) { return s + Math.max(0, x.v.rev); }, 0);
    rows.sort(function (x, y) { return y.v.rev - x.v.rev; });
    var cum = 0, cls = { A: { n: 0, rev: 0, qty: 0 }, B: { n: 0, rev: 0, qty: 0 }, C: { n: 0, rev: 0, qty: 0 } };
    var out = rows.map(function (x) {
      cum += Math.max(0, x.v.rev);
      var share = total ? cum / total * 100 : 100;
      var k = share <= 80 ? 'A' : (share <= 95 ? 'B' : 'C');
      cls[k].n++; cls[k].rev += Math.max(0, x.v.rev); cls[k].qty += x.v.qty;
      return { p: x.p, v: x.v, k: k, share: share, own: total ? Math.max(0, x.v.rev) / total * 100 : 0 };
    });
    function clsRow(k, label) {
      return [badge(k, k === 'A' ? 'ok' : (k === 'B' ? 'warn' : '')), esc(label), num(cls[k].n), money(cls[k].rev), total ? pct(cls[k].rev / total * 100) : '-'];
    }
    return '<div class="kpis">' +
      kpi('A', num(cls.A.n) + ' ' + A('صنف', 'items'), total ? pct(cls.A.rev / total * 100) + ' ' + A('من المبيعات', 'of sales') : '-', 'ok') +
      kpi('B', num(cls.B.n) + ' ' + A('صنف', 'items'), total ? pct(cls.B.rev / total * 100) + ' ' + A('من المبيعات', 'of sales') : '-', 'warn') +
      kpi('C', num(cls.C.n) + ' ' + A('صنف', 'items'), total ? pct(cls.C.rev / total * 100) + ' ' + A('من المبيعات', 'of sales') : '-') +
      kpi(A('إجمالي الأصناف', 'Items sold'), num(rows.length), A('مبيعات الفترة', 'Period sales') + ': ' + money(total)) +
      '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('توزيع الأصناف', 'Distribution') + '</h3></div>' +
      table([{ h: A('الفئة', 'Class') }, { h: A('المعنى', 'Meaning') }, { h: A('أصناف', 'Items'), c: 'n' }, { h: A('مبيعات', 'Sales'), c: 'n' }, { h: '%', c: 'n' }], [
        clsRow('A', A('أول 80% من مبيعاتك — الأصناف اللي عليها الشغل', 'First 80% of sales — the ones that matter')),
        clsRow('B', A('الـ 15% اللي بعدها', 'The next 15%')),
        clsRow('C', A('آخر 5% — بضاعة كتير ومكسب قليل', 'Last 5% — lots of items, little money'))
      ]) + '<p class="hint">' + A('ركّز على فئة A في التوريد والرف، وفكر تقلل فئة C.', 'Keep A always in stock, and review whether C items earn their shelf space.') + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('الأصناف بالترتيب', 'Items in order') + '</h3></div>' +
      table([{ h: A('الفئة', 'Class') }, { h: t('product') }, { h: t('category') }, { h: t('qty'), c: 'n' }, { h: t('revenue'), c: 'n' }, { h: '%', c: 'n' }, { h: A('تراكمي', 'Cumulative'), c: 'n' }],
        out.slice(0, 60).map(function (x) { return [badge(x.k, x.k === 'A' ? 'ok' : (x.k === 'B' ? 'warn' : '')), '<b>' + pname(x.p) + '</b>', esc(SM.catName(x.p.cat)), num(SM.r3(x.v.qty)), money(x.v.rev), pct(x.own), pct(x.share)]; }),
        { empty: t('no_data') }) + '</div>';
  };

  /* ================= 71: most returned items ================= */
  V.reports.t_returns = function () {
    var d = this.data(), r = range(d), a = d.a, by = {}, tot = 0, cnt = 0;
    (DB().returns || []).forEach(function (ret) {
      if (!inRange(ret.ts, r)) return;
      cnt++; tot += ret.refund || 0;
      (ret.lines || []).forEach(function (l) {
        var b = by[l.pid] || (by[l.pid] = { qty: 0, amt: 0, n: 0, reasons: {} });
        b.qty += l.qty; b.amt += l.amt || 0; b.n++; b.reasons[ret.reason || '-'] = (b.reasons[ret.reason || '-'] || 0) + 1;
      });
    });
    var rows = Object.keys(by).map(function (k) { return { p: SM.prod(k), b: by[k], sold: (a.byProd[k] || {}).qty || 0 }; })
      .filter(function (x) { return x.p; }).sort(function (x, y) { return y.b.amt - x.b.amt; });
    var topReason = {};
    Object.keys(by).forEach(function (k) { Object.keys(by[k].reasons).forEach(function (rr) { topReason[rr] = (topReason[rr] || 0) + by[k].reasons[rr]; }); });
    var reasonRows = Object.keys(topReason).sort(function (x, y) { return topReason[y] - topReason[x]; }).map(function (k) { return [esc(reasonName(k)), num(topReason[k]), pct(cnt ? topReason[k] / cnt * 100 : 0)]; });
    return '<div class="kpis">' +
      kpi(A('مرتجعات الفترة', 'Refunds'), money(tot), num(cnt) + ' ' + A('عملية', 'returns'), tot ? 'warn' : '') +
      kpi(A('نسبة من المبيعات', 'Share of sales'), pct(a.revenue ? tot / (a.revenue + tot) * 100 : 0), A('من إجمالي البيع', 'of gross sales')) +
      kpi(A('أصناف مرتجعة', 'Items returned'), num(rows.length), A('صنف مختلف', 'different items')) +
      kpi(A('أكتر صنف رجوع', 'Worst item'), rows.length ? pname(rows[0].p) : '-', rows.length ? money(rows[0].b.amt) : '') +
      '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('المرتجعات لكل صنف', 'Returns by item') + '</h3></div>' +
      table([{ h: t('product') }, { h: A('مرتجع', 'Returned'), c: 'n' }, { h: A('اتباع', 'Sold'), c: 'n' }, { h: A('نسبة الرجوع', 'Return rate'), c: 'n' }, { h: A('قيمة', 'Value'), c: 'n' }],
        rows.map(function (x) { return ['<b>' + pname(x.p) + '</b>', num(SM.r3(x.b.qty)), num(SM.r3(x.sold)), x.sold > 0 ? pct(x.b.qty / x.sold * 100) : '-', money(x.b.amt)]; }), { empty: t('no_data') }) + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('أسباب الرجوع', 'Return reasons') + '</h3></div>' +
      table([{ h: A('السبب', 'Reason') }, { h: A('مرات', 'Times'), c: 'n' }, { h: '%', c: 'n' }], reasonRows, { empty: t('no_data') }) +
      '<p class="hint">' + A('صنف بيرجع كتير يبقى المشكلة فيه أو في المورد، مش في الكاشير.', 'An item that keeps coming back is usually a product or supplier problem, not the cashier.') + '</p></div>';
  };
  function reasonName(k) {
    var m = { changed: A('العميل غيّر رأيه', 'Changed mind'), damaged: A('تالف', 'Damaged'), wrong: A('صنف غلط', 'Wrong item'), expired: A('منتهي', 'Expired') };
    return m[k] || k;
  }

  /* ================= 66: discounts report ================= */
  V.reports.t_disc = function () {
    var d = this.data(), r = range(d), withDisc = [], lineDisc = 0, lineDiscAmt = 0, byCashier = {}, sum = 0;
    DB().sales.forEach(function (s) {
      if (!inRange(s.ts, r) || s.status !== 'done') return;
      (s.lines || []).forEach(function (l) { if (l.disc > 0) { lineDisc++; lineDiscAmt += (l.net || 0) * l.disc / 100; } });
      if ((s.cd || 0) > 0.004) {
        withDisc.push(s); sum += s.cd;
        var ck = s.cashier || '-'; byCashier[ck] = (byCashier[ck] || 0) + s.cd;
      }
    });
    withDisc.sort(function (x, y) { return y.cd - x.cd; });
    var gross = d.a.revenue + sum;
    return '<div class="kpis">' +
      kpi(A('إجمالي الخصومات', 'Total discounts'), money(SM.r2(sum + lineDiscAmt)), A('فواتير فيها خصم', 'Invoices with a discount') + ': ' + num(withDisc.length), sum ? 'warn' : '') +
      kpi(A('نسبة من البيع', 'Share of sales'), pct(gross ? (sum + lineDiscAmt) / gross * 100 : 0), A('قبل الخصم', 'before discount') + ': ' + money(gross)) +
      kpi(A('متوسط الخصم', 'Avg discount'), money(withDisc.length ? sum / withDisc.length : 0), A('على الفاتورة', 'per invoice')) +
      kpi(A('خصم على أصناف', 'Line discounts'), num(lineDisc), money(lineDiscAmt)) +
      '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('الخصومات لكل كاشير', 'Discounts by cashier') + '</h3></div>' +
      table([{ h: t('cashier') }, { h: A('قيمة الخصم', 'Discount value'), c: 'n' }], Object.keys(byCashier).sort(function (x, y) { return byCashier[y] - byCashier[x]; }).map(function (k) { return [esc(k), money(byCashier[k])]; }), { empty: t('no_data') }) + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('أكبر الفواتير بخصم', 'Biggest discounted invoices') + '</h3></div>' +
      table([{ h: A('فاتورة', 'Invoice') }, { h: t('date') }, { h: t('cashier') }, { h: A('قبل', 'Before'), c: 'n' }, { h: A('الخصم', 'Discount'), c: 'n' }, { h: A('بعد', 'After'), c: 'n' }],
        withDisc.slice(0, 30).map(function (s) {
          return ['<span class="ltr">' + esc(s.no) + '</span>', esc(dts(s.ts)), esc(s.cashier || '-'), money(SM.r2(s.sub || (s.total + s.cd))), '<b class="neg">' + money(s.cd) + '</b>', money(s.total)];
        }), { empty: t('no_data') }) + '</div>';
  };

  /* add the four tabs to the reports view without touching app.js */
  var TABS = [['hours', A('الساعات', 'Hours')], ['abc', A('ABC', 'ABC')], ['returns', A('المرتجعات', 'Returns')], ['disc', A('الخصومات', 'Discounts')]];
  var oldRep = V.reports.render;
  V.reports.render = function () {
    var html = oldRep.apply(this, arguments), st = X.S;
    var extra = TABS.map(function (x) {
      return '<button role="tab" class="tab' + (st.tab === x[0] ? ' on' : '') + '" data-tab="' + x[0] + '" aria-selected="' + (st.tab === x[0]) + '">' + esc(x[1]) + '</button>';
    }).join('');
    return html.replace(/(<button role="tab"[^>]*data-tab="cmp"[^>]*>[\s\S]*?<\/button>)/, '$1' + extra);
  };

  /* ================= 47: overstock / money tied up ================= */
  function coverDays() { var s = DB().settings; if (!(s.coverDays > 0)) s.coverDays = 60; return s.coverDays; }
  function overRows() {
    var from = Date.now() - 30 * 86400e3, sold = {}, rev = {};
    DB().sales.forEach(function (s) {
      if (s.ts < from || s.status !== 'done') return;
      (s.lines || []).forEach(function (l) { sold[l.pid] = (sold[l.pid] || 0) + l.qty; rev[l.pid] = (rev[l.pid] || 0) + (l.amt || 0); });
    });
    var lim = coverDays(), out = [];
    DB().products.forEach(function (p) {
      var q = SM.stockTotal(p.id); if (q <= 0) return;
      var perDay = (sold[p.id] || 0) / 30;
      var cover = perDay > 0 ? q / perDay : Infinity;
      if (cover < lim) return;
      out.push({ p: p, q: q, perDay: perDay, cover: cover, val: q * SM.costOf(p), sold30: sold[p.id] || 0 });
    });
    out.sort(function (x, y) { return y.val - x.val; });
    return out;
  }
  function overCard() {
    var rows = overRows(), tot = rows.reduce(function (s, x) { return s + x.val; }, 0), lim = coverDays();
    return '<div class="card"><div class="cardhead"><h3>' + A('بضاعة راكدة — فلوس محبوسة', 'Overstock — money tied up') + '</h3>' + badge(money(tot), tot ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + A('أصناف عندها مخزون يكفي أكتر من ' + num(lim) + ' يوم بيع. الفلوس دي واقفة على الرف.', 'Items whose stock covers more than ' + num(lim) + ' days of sales. That money is sitting on the shelf.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('أكتر من كام يوم بيع؟', 'More than how many days of stock?') + '</span><input id="ov_days" type="number" min="7" max="365" value="' + lim + '"></label>' +
      '<button class="btn ghost" data-x3="ovsave">' + t('save') + '</button></div>' +
      table([{ h: t('product') }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: A('اتباع 30 يوم', 'Sold 30d'), c: 'n' }, { h: A('يكفي كام يوم', 'Days cover'), c: 'n' }, { h: A('قيمة التكلفة', 'Cost value'), c: 'n' }],
        rows.slice(0, 40).map(function (x) {
          return ['<b>' + pname(x.p) + '</b>', num(SM.r3(x.q)), num(SM.r3(x.sold30)), x.cover === Infinity ? A('مش بيتباع', 'not selling') : num(Math.round(x.cover)), money(x.val)];
        }), { empty: A('مفيش بضاعة راكدة — تمام', 'No overstock — all good') }) + '</div>';
  }
  var oldInv = V.inventory.render;
  V.inventory.render = function () { return oldInv.apply(this, arguments) + overCard(); };

  /* ================= 68: monthly sales target ================= */
  function goal() { var s = DB().settings; return s.monthGoal > 0 ? +s.monthGoal : 0; }
  function goalCard() {
    var g = goal(), from = monthStart(), a = SM.agg(from, Date.now());
    var done = a.revenue, p = g > 0 ? Math.min(100, done / g * 100) : 0;
    var daysIn = Math.max(1, Math.ceil((Date.now() - from) / 86400e3));
    var daysLeft = Math.max(0, Math.ceil((new Date(new Date().getFullYear(), new Date().getMonth() + 1, 1).getTime() - Date.now()) / 86400e3));
    var need = g > 0 && daysLeft > 0 ? Math.max(0, (g - done) / daysLeft) : 0;
    return '<div class="card"><div class="cardhead"><h3>' + A('هدف الشهر', 'Monthly target') + '</h3>' + (g > 0 ? badge(p >= 100 ? A('اتحقق', 'reached') : pct(p), p >= 100 ? 'ok' : (p >= 60 ? 'warn' : '')) : '') + '</div>' +
      (g > 0 ?
        '<div class="kpis">' + kpi(A('الهدف', 'Target'), money(g)) + kpi(A('اللي اتعمل', 'Achieved'), money(done), num(daysIn) + ' ' + A('يوم', 'days in')) + kpi(A('الباقي', 'Remaining'), money(Math.max(0, g - done)), num(daysLeft) + ' ' + A('يوم باقي', 'days left')) + kpi(A('محتاج في اليوم', 'Need per day'), money(need), A('عشان توصل', 'to hit it'), need > 0 ? 'warn' : 'ok') + '</div>' +
        '<div style="height:16px;background:#e8eef5;border-radius:9px;overflow:hidden;margin:4px 0 10px"><i style="display:block;height:100%;width:' + p.toFixed(1) + '%;background:linear-gradient(90deg,#0D3B66,#2b7cd3)"></i></div>' +
        '<p class="hint">' + A('وصلت ' + pct(p) + ' من هدف الشهر.', 'You are at ' + pct(p) + ' of this month\'s target.') + '</p>'
        : '<p class="hint">' + A('محددتش هدف للشهر. اكتب هدف مبيعات الشهر وهتابع تقدمك من هنا.', 'No target set yet. Enter this month\'s sales target and progress shows up here.') + '</p>') +
      '<div class="inrow"><label class="fld"><span>' + A('هدف الشهر (ج.م)', 'Monthly target (EGP)') + '</span><input id="goal_v" type="number" min="0" step="100" value="' + (g || '') + '" placeholder="' + A('مثلاً 150000', 'e.g. 150000') + '"></label>' +
      '<button class="btn pri" data-x3="goalsave">' + t('save') + '</button></div></div>';
  }
  var oldDash = V.dash.render;
  V.dash.render = function () { return oldDash.apply(this, arguments) + goalCard(); };

  /* one delegated handler for everything this file adds */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3]') : null;
    if (!b) return;
    var act = b.getAttribute('data-x3');
    if (act === 'goalsave') {
      var el = document.getElementById('goal_v'), v = el ? Math.max(0, X.readNum(el)) : 0;
      DB().settings.monthGoal = SM.r2(v); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'ovsave') {
      var el2 = document.getElementById('ov_days'), d2 = el2 ? Math.round(X.readNum(el2)) : 0;
      if (!(d2 >= 7)) { toast(A('اكتب رقم 7 أو أكتر', 'Enter 7 or more'), 'warn'); return; }
      DB().settings.coverDays = Math.min(365, d2); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
  });

  window.__SMX_EXT = { build: '2026-12-11', ver: 2, tabs: TABS.map(function (x) { return x[0]; }) };
  /* the first paint happened before this file loaded, so re-render the current view once */
  try { if (X.view) X.show(X.view); } catch (e) {}
})();
