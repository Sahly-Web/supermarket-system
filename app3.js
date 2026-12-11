/* Sahly Super — app3: extra features built overnight (loaded after app2.js).
   Everything here hooks into the first half through window.__SMX and never
   rewrites the existing code: views are wrapped, new report tabs are added. */
(function () {
  'use strict';
  var X = window.__SMX;
  if (!X) { if (window.console) console.warn('app3.js: app.js did not expose __SMX'); return; }
  var SM = X.SM, V = X.V, t = X.t, esc = X.esc, money = X.money, num = X.num, table = X.table,
      badge = X.badge, dts = X.dts, ic = X.ic, toast = X.toast, L = X.L, $ = X.$, rerender = X.rerender, qtyS = X.qtyS;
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
  var TABS = [['hours', A('الساعات', 'Hours')], ['abc', A('ABC', 'ABC')], ['returns', A('المرتجعات', 'Returns')], ['disc', A('الخصومات', 'Discounts')], ['suppliers', A('الموردين', 'Suppliers')], ['branches', A('الفروع', 'Branches')]];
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
      table([{ h: t('product') }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: A('اتباع 30 يوم', 'Sold 30d'), c: 'n' }, { h: A('يكفي كام يوم', 'Days cover'), c: 'n' }, { h: A('الحد الأقصى', 'Max'), c: 'n' }, { h: A('قيمة التكلفة', 'Cost value'), c: 'n' }],
        rows.slice(0, 40).map(function (x) {
          var over = x.p.max > 0 && x.q > x.p.max;
          return ['<b>' + pname(x.p) + '</b>' + (over ? ' ' + badge(A('فوق الحد', 'over max'), 'bad') : ''), num(SM.r3(x.q)), num(SM.r3(x.sold30)), x.cover === Infinity ? A('مش بيتباع', 'not selling') : num(Math.round(x.cover)),
            '<input class="qty" type="number" min="0" step="10" value="' + (x.p.max || '') + '" data-x3m="' + esc(x.p.id) + '"> <button class="btn ghost sm" data-x3="maxsave" data-id="' + esc(x.p.id) + '">' + t('save') + '</button>', money(x.val)];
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
  document.addEventListener('change', function (e) {
    var gsel = e.target.closest && e.target.closest('[data-grp]');
    if (gsel) {
      var cid = gsel.getAttribute('data-grp'), cu = SM.find('customers', cid), g = gsel.value ? groupOf(gsel.value) : null;
      if (cu) {
        cu.group = gsel.value || '';
        if (g && g.tier) cu.tier = g.tier;
        SM.audit('cust_group', L(cu.name) + ' → ' + (g ? L(g.name) : A('بدون مجموعة', 'no group')));
        SM.save(); toast(t('saved'), 'ok');
      }
      return;
    }
    var fin = e.target.closest && e.target.closest('[data-imf]');
    if (fin && fin.files && fin.files[0]) {
      var rd = new FileReader();
      rd.onload = function () { var box = document.getElementById('im_csv'); if (box) { box.value = String(rd.result || ''); toast(A('الملف اتقرأ، دوس استورد', 'File read, press Import'), 'ok'); } };
      rd.readAsText(fin.files[0]);
    }
  });
  document.addEventListener('click', function (e) {
    var x3c = e.target.closest && e.target.closest('[data-c]');
    if (x3c && x3c.dataset.c) { window.__X3CUST = x3c.dataset.c; setTimeout(function () { refreshPts(); applyLevelDiscount(); }, 600); }
    if (e.target.closest && e.target.closest('#cp_walk')) { window.__X3CUST = null; setTimeout(refreshPts, 300); }
    if (e.target.closest && e.target.closest('#clearbtn')) { window.__X3CUST = null; setTimeout(refreshPts, 400); }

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

  /* ================= 80/81: reprint a receipt ================= */
  function docBox(o) {
    var s = DB().settings;
    var h = '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(s.name)) + '</div><div class="sm">' + esc(L(s.addr)) + '</div><div class="sm"><bdi class="ltr">' + esc(s.phone || '') + '</bdi></div></div>' +
      '<div class="dno"><div class="dtitle">' + esc(o.title) + '</div><b class="ltr">' + esc(o.no || '') + '</b><div class="sm">' + esc(SM.dtF(o.ts)) + '</div></div></div>';
    var tb = '<table class="dt"><thead><tr>' + o.cols.map(function (c) { return '<th class="' + (c.c || '') + '">' + esc(c.h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      o.rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return '<td class="' + (o.cols[i].c || '') + '">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    var tot = '<div class="dtot">' + (o.totals || []).map(function (x) { return '<div class="r' + (x[2] ? ' big' : '') + '"><span>' + esc(x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>';
    return h + tb + tot + (o.barcode ? SM.bcBlock(o.barcode, 11) : '') + '<div class="dfoot">' + esc(A('شكرًا لتعاملكم معنا', 'Thank you for shopping with us')) + '</div>';
  }
  function reprintSale(s) {
    X.pfOpen(s.no, function () {
      return docBox({
        title: A('فاتورة', 'Invoice'), no: s.no, ts: s.ts,
        cols: [{ h: '#', c: 'n' }, { h: t('item') }, { h: t('qty'), c: 'n' }, { h: t('price'), c: 'n' }, { h: t('amount'), c: 'n' }],
        rows: s.lines.map(function (l, i) { return [num(i + 1), esc(L(l.name)), qtyS(l.qty), money(l.price), money(l.amt)]; }),
        totals: [[A('الإجمالي', 'Total'), money(s.total), 1], [A('المدفوع', 'Paid'), money(s.paid || s.total)], [A('الباقي', 'Change'), money(s.change || 0)], [A('الكاشير', 'Cashier'), esc(s.cashier || '-')]],
        barcode: s.no
      });
    }, { start: DB().settings.fmt });
  }
  function salesCard() {
    var list = (DB().sales || []).slice(-12).reverse();
    return '<div class="card"><div class="cardhead"><h3>' + A('إعادة طباعة فاتورة', 'Reprint an invoice') + '</h3><span class="sub">' + A('آخر ١٢ فاتورة', 'last 12 invoices') + '</span></div>' +
      table([{ h: A('فاتورة', 'Invoice') }, { h: t('date') }, { h: t('customer') }, { h: A('الإجمالي', 'Total'), c: 'n' }, { h: '', c: 'act' }],
        list.map(function (s) {
          var cu = s.cust ? SM.find('customers', s.cust) : null;
          return ['<span class="ltr">' + esc(s.no) + '</span>', esc(dts(s.ts)), cu ? esc(L(cu.name)) : A('عميل نقدي', 'Cash customer'), money(s.total),
            '<button class="btn ghost sm" data-x3="rpt" data-id="' + esc(s.id) + '">' + ic('print') + A('طباعة', 'Print') + '</button>'];
        }), { empty: t('no_data') }) + '</div>';
  }

  /* ================= 57/62: customer card + their invoices ================= */
  function custCard() {
    var cs = (DB().customers || []).slice(0, 40);
    return '<div class="card"><div class="cardhead"><h3>' + A('كروت العملاء وفواتيرهم', 'Customer cards and invoices') + '</h3></div>' +
      '<p class="hint">' + A('اطبع كارت للعميل بباركوده عشان الكاشير يقراه، أو افتح آخر فواتيره.', 'Print a barcoded card so the cashier can scan it, or open the customer\'s last invoices.') + '</p>' +
      table([{ h: t('customer') }, { h: t('phone') }, { h: t('points'), c: 'n' }, { h: A('الآجل', 'Credit'), c: 'n' }, { h: '', c: 'act' }],
        cs.map(function (c) {
          return ['<b>' + esc(L(c.name)) + '</b>', '<span class="ltr">' + esc(c.phone || '-') + '</span>', num(c.points || 0), money(c.bal || 0),
            '<button class="btn ghost sm" data-x3="ccard" data-id="' + esc(c.id) + '">' + ic('user') + A('كارت', 'Card') + '</button> ' +
            '<button class="btn ghost sm" data-x3="cinv" data-id="' + esc(c.id) + '">' + A('فواتيره', 'Invoices') + '</button>'];
        }), { empty: t('no_data') }) + '</div>';
  }
  function printCustCard(c) {
    var code = String(c.phone || c.id).replace(/\D/g, '') || String(c.id);
    X.pfOpen(A('كارت عميل', 'Customer card'), function () {
      return '<div class="dhead"><div class="biz"><div class="nm">' + esc(L(DB().settings.name)) + '</div><div class="sm">' + A('كارت عميل', 'Customer card') + '</div></div></div>' +
        '<div style="padding:10px 0"><div style="font-size:22px;font-weight:900">' + esc(L(c.name)) + '</div>' +
        '<div style="font-size:14px"><bdi class="ltr">' + esc(c.phone || '') + '</bdi></div>' +
        '<div style="font-size:14px;margin-top:6px">' + A('النقاط', 'Points') + ': <b>' + num(c.points || 0) + '</b> · ' + A('الآجل', 'Credit') + ': <b>' + money(c.bal || 0) + '</b></div></div>' +
        SM.bcBlock(code, 14);
    }, { start: 'label' });
  }
  function custInvoices(c) {
    var mine = (DB().sales || []).filter(function (s) { return s.cust === c.id; }).sort(function (x, y) { return y.ts - x.ts; });
    var rows = mine.slice(0, 10).map(function (s) {
      return ['<span class="ltr">' + esc(s.no) + '</span>', esc(dts(s.ts)), num((s.lines || []).length), money(s.total), s.payStatus === 'paid' ? badge(A('مدفوعة', 'Paid'), 'ok') : badge(A('آجل', 'Credit'), 'warn')];
    });
    X.modal({
      title: A('آخر فواتير', 'Last invoices') + ' — ' + L(c.name), wide: true,
      body: '<div class="kpis">' + kpi(A('عدد الفواتير', 'Invoices'), num(c.orders || mine.length)) + kpi(A('إجمالي المشتريات', 'Total spent'), money(c.spent || 0)) + kpi(A('النقاط', 'Points'), num(c.points || 0)) + kpi(A('الآجل', 'Credit'), money(c.bal || 0), '', (c.bal || 0) > 0 ? 'warn' : '') + '</div>' +
        table([{ h: A('فاتورة', 'Invoice') }, { h: t('date') }, { h: A('أصناف', 'Items'), c: 'n' }, { h: A('الإجمالي', 'Total'), c: 'n' }, { h: A('الحالة', 'Status') }], rows, { empty: t('no_data') }),
      noFocus: true
    });
  }

  /* ================= 45: supplier price comparison ================= */
  V.reports.t_suppliers = function () {
    var by = {};
    (DB().pos || []).forEach(function (po) {
      (po.lines || []).forEach(function (l) {
        var o = by[l.pid] || (by[l.pid] = {}), e = o[po.sup];
        if (!e || po.ts > e.ts) o[po.sup] = { c: l.cost, ts: po.ts };
      });
    });
    var rows = [], save = 0;
    Object.keys(by).forEach(function (pid) {
      var p = SM.prod(pid); if (!p) return;
      var sups = Object.keys(by[pid]).map(function (k) { return { sup: k, c: by[pid][k].c, ts: by[pid][k].ts }; }).filter(function (x) { return x.c > 0; });
      if (sups.length < 2) return;
      sups.sort(function (a, b) { return a.c - b.c; });
      var lo = sups[0], hi = sups[sups.length - 1], d = hi.c - lo.c;
      save += d;
      rows.push({ p: p, lo: lo, hi: hi, d: d, n: sups.length });
    });
    rows.sort(function (x, y) { return y.d - x.d; });
    return '<div class="kpis">' + kpi(A('أصناف لها أكتر من مورد', 'Items with 2+ suppliers'), num(rows.length)) +
      kpi(A('فرق السعر الكلي', 'Total price gap'), money(SM.r2(save)), A('على الوحدة', 'per unit'), save ? 'warn' : '') +
      kpi(A('أكبر فرق', 'Biggest gap'), rows.length ? pname(rows[0].p) : '-', rows.length ? money(rows[0].d) : '') +
      kpi(A('موردين متسجلين', 'Suppliers'), num((DB().suppliers || []).length)) + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('مين أرخص في كل صنف', 'Who is cheapest per item') + '</h3></div>' +
      table([{ h: t('product') }, { h: A('موردين', 'Suppliers'), c: 'n' }, { h: A('الأرخص', 'Cheapest') }, { h: A('الأغلى', 'Dearest') }, { h: A('الفرق', 'Gap'), c: 'n' }, { h: '%', c: 'n' }],
        rows.slice(0, 50).map(function (x) {
          return ['<b>' + pname(x.p) + '</b>', num(x.n), esc(supNameOf(x.lo.sup)) + '<div class="sub">' + money(x.lo.c) + '</div>', esc(supNameOf(x.hi.sup)) + '<div class="sub">' + money(x.hi.c) + '</div>', '<b class="neg">' + money(x.d) + '</b>', x.lo.c ? pct(x.d / x.lo.c * 100) : '-'];
        }), { empty: A('لسه مفيش صنف اتشرا من أكتر من مورد', 'No item bought from two suppliers yet') }) +
      '<p class="hint">' + A('الفرق محسوب على آخر سعر شراء من كل مورد. كل ما تشتري من الأرخص تكسب الفرق ده.', 'Gap uses the last purchase price from each supplier.') + '</p></div>';
  };
  function supNameOf(id) { var s = SM.find('suppliers', id); return s ? L(s.name) : A('بدون مورد', 'no supplier'); }

  /* ================= 49: substitute suggestion ================= */
  function subCard() {
    var low = DB().products.filter(function (p) { return p.active !== false && SM.isLow(p); });
    var rows = low.map(function (p) {
      var alt = DB().products.filter(function (q) { return q.id !== p.id && q.active !== false && q.cat === p.cat && !SM.isLow(q) && SM.stockTotal(q.id) > 0; })
        .sort(function (a, b) { return SM.stockTotal(b.id) - SM.stockTotal(a.id); })[0];
      return { p: p, alt: alt };
    });
    return '<div class="card"><div class="cardhead"><h3>' + A('بدائل للأصناف الناقصة', 'Substitutes for low items') + '</h3>' + badge(num(rows.filter(function (r) { return r.alt; }).length), 'warn') + '</div>' +
      '<p class="hint">' + A('لو الصنف خلص، اقترح على العميل الصنف ده من نفس القسم بدل ما يخرج من غير حاجة.', 'When an item runs out, offer the customer this in-stock item from the same category.') + '</p>' +
      table([{ h: A('الصنف الناقص', 'Low item') }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: A('البديل المقترح', 'Suggested substitute') }, { h: A('مخزونه', 'In stock'), c: 'n' }],
        rows.slice(0, 25).map(function (r) {
          return ['<b>' + pname(r.p) + '</b>', qtyS(SM.stockTotal(r.p.id)), r.alt ? '<b class="pos">' + pname(r.alt) + '</b>' : A('مفيش بديل متاح', 'no substitute'), r.alt ? qtyS(SM.stockTotal(r.alt.id)) : '-'];
        }), { empty: A('كل الأصناف مخزونها تمام', 'Everything is in stock') }) + '</div>';
  }

  /* ================= 103: offline banner ================= */
  function netBanner() {
    var d = document.getElementById('x3net');
    if (!d) {
      d = document.createElement('div'); d.id = 'x3net';
      d.style.cssText = 'position:fixed;bottom:14px;inset-inline-start:14px;z-index:9999;background:#b3261e;color:#fff;padding:10px 14px;border-radius:12px;font-weight:800;font-size:14px;box-shadow:0 8px 24px rgba(0,0,0,.28);max-width:320px';
      document.body.appendChild(d);
    }
    d.textContent = A('النت قطع — البيع شغال عادي، وأول ما يرجع هيتم المزامنة لوحدها.', 'Offline — selling still works. It will sync as soon as the connection is back.');
    d.style.display = navigator.onLine ? 'none' : 'block';
  }
  window.addEventListener('online', netBanner);
  window.addEventListener('offline', netBanner);

  /* ================= 102: Latin or Arabic digits ================= */
  var ARD = '٠١٢٣٤٥٦٧٨٩';
  function wantLatin() { return DB().settings.digits === 'en'; }
  function toLat(v) {
    if (!wantLatin()) return v;
    return String(v).replace(/[٠-٩]/g, function (c) { return String(ARD.indexOf(c)); })
      .replace(/\u066B/g, '.').replace(/\u066C/g, ',');
  }
  var oNum = SM.num, oMoney = SM.money, oMTxt = SM.moneyTxt, oPct = SM.pct, oDateF = SM.dateF, oTimeF = SM.timeF, oDtF = SM.dtF;
  SM.num = function () { return toLat(oNum.apply(null, arguments)); };
  SM.money = function () { return toLat(oMoney.apply(null, arguments)); };
  SM.moneyTxt = function () { return toLat(oMTxt.apply(null, arguments)); };
  SM.pct = function () { return toLat(oPct.apply(null, arguments)); };
  SM.dateF = function () { return toLat(oDateF.apply(null, arguments)); };
  SM.timeF = function () { return toLat(oTimeF.apply(null, arguments)); };
  SM.dtF = function () { return toLat(oDtF.apply(null, arguments)); };
  /* the rest of the app captured SM.num/SM.money at load time, so overriding them
     changes nothing there. Convert the rendered text instead, right after each render. */
  function convDigits(root) {
    if (!wantLatin() || !root) return 0;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, c = 0;
    while ((n = w.nextNode())) { if (/[\u0660-\u0669]/.test(n.nodeValue)) { n.nodeValue = toLat(n.nodeValue); c++; } }
    return c;
  }
  var dgMo = null, dgT = 0;
  function watchDigits() {
    if (!wantLatin()) { if (dgMo) { dgMo.disconnect(); dgMo = null; } return; }
    if (!dgMo) {
      dgMo = new MutationObserver(function () {
        dgMo.disconnect(); clearTimeout(dgT);
        dgT = setTimeout(function () { convDigits(document.body); dgMo.observe(document.body, { childList: true, subtree: true, characterData: true }); }, 40);
      });
    }
    dgMo.disconnect();
    convDigits(document.body);
    dgMo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  function digitsCard() {
    var d = DB().settings.digits === 'en' ? 'en' : 'ar';
    return '<div class="card"><div class="cardhead"><h3>' + A('شكل الأرقام', 'Number format') + '</h3></div>' +
      '<p class="hint">' + A('اختار أرقام عربي (١٢٣) أو إنجليزي (123) في كل السيستم والفواتير.', 'Choose Arabic-Indic (١٢٣) or Latin (123) digits everywhere.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('الأرقام', 'Digits') + '</span><select id="dg_v">' +
      '<option value="ar"' + (d === 'ar' ? ' selected' : '') + '>' + A('عربي ١٢٣', 'Arabic ١٢٣') + '</option>' +
      '<option value="en"' + (d === 'en' ? ' selected' : '') + '>English 123</option></select></label>' +
      '<button class="btn pri" data-x3="dgsave">' + t('save') + '</button></div></div>';
  }

  /* ================= 63: per-customer credit limit ================= */
  function creditCard() {
    var cs = (DB().customers || []), over = 0, exposure = 0;
    cs.forEach(function (c) { var b = c.bal || 0; exposure += Math.max(0, b); if (c.limit > 0 && b > c.limit) over++; });
    return '<div class="card"><div class="cardhead"><h3>' + A('حد الآجل لكل عميل', 'Credit limit per customer') + '</h3>' + (over ? badge(num(over) + ' ' + A('تعدوا الحد', 'over limit'), 'bad') : '') + '</div>' +
      '<p class="hint">' + A('حدد أقصى مبلغ آجل لكل عميل. اللي يتعدى حده يظهر بالأحمر عشان تتابعه قبل ما يكبر.', 'Set the maximum credit per customer. Anyone over the limit shows in red.') + '</p>' +
      '<div class="kpis">' + kpi(A('إجمالي الآجل', 'Total credit out'), money(SM.r2(exposure)), num(cs.length) + ' ' + A('عميل', 'customers')) + kpi(A('تعدوا الحد', 'Over limit'), num(over), '', over ? 'bad' : 'ok') + '</div>' +
      table([{ h: t('customer') }, { h: A('الآجل', 'Credit'), c: 'n' }, { h: A('الحد', 'Limit'), c: 'n' }, { h: A('الحالة', 'Status') }, { h: '', c: 'act' }],
        cs.slice(0, 40).map(function (c) {
          var lim = c.limit || 0, bal = c.bal || 0;
          return ['<b>' + esc(L(c.name)) + '</b>', money(bal),
            '<input class="qty" type="number" min="0" step="50" value="' + (lim || '') + '" data-x3l="' + esc(c.id) + '">',
            lim > 0 ? (bal > lim ? badge(A('تعدى الحد', 'over'), 'bad') : badge(pct(bal / lim * 100), 'ok')) : A('من غير حد', 'no limit'),
            '<button class="btn ghost sm" data-x3="climsave" data-id="' + esc(c.id) + '">' + t('save') + '</button>'];
        }), { empty: t('no_data') }) + '</div>';
  }

  /* ================= 82: shelf poster ================= */
  function posterCard() {
    var ps = DB().products.filter(function (p) { return p.active !== false; }).slice(0, 200);
    return '<div class="card"><div class="cardhead"><h3>' + A('لافتة عرض للرف', 'Shelf poster') + '</h3></div>' +
      '<p class="hint">' + A('اختار صنف واطبع لافتة كبيرة للرف فيها الاسم والسعر — تنفع للعروض والأصناف الجديدة.', 'Pick an item and print a big shelf poster with its name and price.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + t('product') + '</span><select id="ps_v">' + X.opts(ps.map(function (p) { return [p.id, L(p.name) + ' — ' + SM.moneyTxt(p.price)]; }), '') + '</select></label>' +
      '<button class="btn pri" data-x3="psprint">' + ic('print') + A('طباعة لافتة', 'Print poster') + '</button></div></div>';
  }
  function printPoster(p) {
    var off = SM.itemOffer ? SM.itemOffer(p, p.price, DB()) : null;
    var price = off ? off.price : p.price;
    X.pfOpen(A('لافتة', 'Poster'), function () {
      return '<div style="text-align:center;padding:14px 8px">' +
        '<div style="font-size:13px;font-weight:800;color:#555">' + esc(L(DB().settings.name)) + '</div>' +
        '<div style="font-size:34px;font-weight:900;line-height:1.25;margin:10px 0 4px">' + esc(L(p.name)) + '</div>' +
        (off ? '<div style="display:inline-block;background:#0D3B66;color:#fff;font-weight:900;font-size:18px;padding:4px 14px;border-radius:20px;margin-bottom:6px">' + A('عرض', 'OFFER') + '</div>' : '') +
        '<div style="font-size:52px;font-weight:900;color:#0D3B66;margin:8px 0">' + money(price) + '</div>' +
        (off && off.price < p.price ? '<div style="font-size:18px;color:#888;text-decoration:line-through">' + money(p.price) + '</div>' : '') +
        '<div style="font-size:14px;color:#555;margin-top:6px">' + A('السعر للوحدة', 'Price per unit') + ': ' + esc(unitNameOf(p.unit)) + '</div>' +
        (p.code ? '<div style="margin-top:10px">' + SM.bcBlock(p.code, 10) + '</div>' : '') + '</div>';
    }, { start: 'label' });
  }
  function unitNameOf(u) { return t('unit_' + (u || 'pc')); }

  /* tabs row: 10 tabs in one row overflowed and clipped the last one */
  (function () {
    var st = document.createElement('style'); st.id = 'x3css';
    st.textContent = '.tabs{flex-wrap:wrap;row-gap:6px;overflow:visible}' + '.qrow{display:flex;gap:8px;align-items:stretch;overflow-x:auto;padding:8px 2px 4px;scrollbar-width:thin}' + '.qrow .qh{display:flex;align-items:center;gap:4px;font-size:12px;font-weight:800;color:#0D3B66;white-space:nowrap;padding:0 4px}' + '.qrow .tile.q{min-width:96px;flex:0 0 auto}';
    document.head.appendChild(st);
  })();

  /* ================= 69: branch comparison ================= */
  function branchName(id) {
    var brs = SM.branches(), i;
    for (i = 0; i < brs.length; i++) if (brs[i].id === id) return L(brs[i].name);
    return SM.locName(id);
  }
  V.reports.t_branches = function () {
    var d = this.data(), r = range(d), map = {}, order = [];
    DB().sales.forEach(function (s) {
      if (!inRange(s.ts, r) || s.status !== 'done') return;
      var bid = s.branch || DB().settings.posLoc || 'floor';
      if (!map[bid]) { map[bid] = { id: bid, rev: 0, ord: 0, qty: 0, cust: 0 }; order.push(bid); }
      var b = map[bid]; b.rev += s.total; b.ord++;
      (s.lines || []).forEach(function (l) { b.qty += l.qty; });
    });
    var rows = order.map(function (k) { return map[k]; });
    var tot = rows.reduce(function (a, x) { return a + x.rev; }, 0), totOrd = rows.reduce(function (a, x) { return a + x.ord; }, 0);
    rows.sort(function (x, y) { return y.rev - x.rev; });
    var top = rows[0];
    return '<div class="kpis">' +
      kpi(A('إجمالي المبيعات', 'Total sales'), money(tot), num(rows.length) + ' ' + A('فرع', 'branches')) +
      kpi(A('عدد الفواتير', 'Invoices'), num(totOrd), '') +
      kpi(A('متوسط الفاتورة', 'Avg basket'), money(totOrd ? tot / totOrd : 0), '') +
      kpi(A('أقوى فرع', 'Top branch'), top ? esc(branchName(top.id)) : '-', top ? money(top.rev) : '', 'ok') + '</div>' +
      '<div class="card"><div class="cardhead"><h3>' + A('مقارنة الفروع', 'Branch comparison') + '</h3></div>' +
      '<p class="hint">' + A('كل فرع مبيعاته وعدد فواتيره ونصيبه من إجمالي المحل في الفترة المختارة.', 'Each branch: sales, invoices and its share of the shop total for the chosen period.') + '</p>' +
      table([{ h: A('الفرع', 'Branch') }, { h: t('revenue'), c: 'n' }, { h: A('فواتير', 'Invoices'), c: 'n' }, { h: A('متوسط الفاتورة', 'Avg basket'), c: 'n' }, { h: A('وحدات', 'Units'), c: 'n' }, { h: A('النصيب', 'Share'), c: 'n' }],
        rows.map(function (x) {
          return ['<b>' + esc(branchName(x.id)) + '</b>', money(x.rev), num(x.ord), money(x.ord ? x.rev / x.ord : 0), num(SM.r3(x.qty)), tot ? pct(x.rev / tot * 100) : '-'];
        }), { empty: A('مفيش مبيعات في الفترة دي', 'No sales in this period') }) + '</div>';
  };

  /* ================= 128: claim the supplier for waste ================= */
  function supNameOf2(id) { var s = id ? SM.find('suppliers', id) : null; return s ? L(s.name) : A('بدون مورد', 'no supplier'); }
  function claimRows(days) {
    var from = Date.now() - days * 86400e3, bySup = {}, order = [];
    DB().waste.forEach(function (w) {
      if (w.ts < from) return;
      var p = SM.prod(w.pid); if (!p) return;
      var sid = p.sup || '';
      if (!bySup[sid]) { bySup[sid] = { id: sid, qty: 0, val: 0, items: {} }; order.push(sid); }
      var o = bySup[sid]; o.qty += w.qty; o.val += w.qty * (w.cost || SM.costOf(p)); o.items[p.id] = (o.items[p.id] || 0) + w.qty;
    });
    var rows = order.map(function (k) { return bySup[k]; });
    rows.forEach(function (x) { x.n = Object.keys(x.items).length; });
    rows.sort(function (a, b) { return b.val - a.val; });
    return rows;
  }
  function claimCard() {
    var rows = claimRows(90), tot = rows.reduce(function (a, x) { return a + x.val; }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('مطالبة المورد بالتالف', 'Claim the supplier for waste') + '</h3>' + badge(money(tot), tot ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + A('توالف آخر 90 يوم مجموعة على المورد. اطبع المطالبة وسلّمها للمورد عشان تخصمها من فاتورته.', 'Waste from the last 90 days grouped by supplier. Print the claim and hand it to the supplier to deduct from their invoice.') + '</p>' +
      table([{ h: A('المورد', 'Supplier') }, { h: A('أصناف', 'Items'), c: 'n' }, { h: A('وحدات', 'Units'), c: 'n' }, { h: A('قيمة التالف', 'Waste value'), c: 'n' }, { h: '', c: 'act' }],
        rows.map(function (x) {
          return ['<b>' + esc(supNameOf2(x.id)) + '</b>', num(x.n), num(SM.r3(x.qty)), money(x.val),
            '<button class="btn ghost sm" data-x3="wclaim" data-id="' + esc(x.id) + '">' + ic('print') + ' ' + A('مطالبة', 'Claim') + '</button>'];
        }), { empty: A('مفيش توالف في آخر 90 يوم', 'No waste in the last 90 days') }) + '</div>';
  }
  function printClaim(sid) {
    var rows = claimRows(90).filter(function (x) { return x.id === sid; })[0];
    if (!rows) return;
    var detail = [];
    DB().waste.forEach(function (w) {
      if (w.ts < Date.now() - 90 * 86400e3) return;
      var p = SM.prod(w.pid); if (!p || (p.sup || '') !== sid) return;
      detail.push([esc(SM.dtF(w.ts)), pname(p), qtyS(w.qty), money(SM.r2(w.qty * (w.cost || SM.costOf(p)))), esc(t('wr_' + w.reason))]);
    });
    X.pfOpen(A('مطالبة تالف', 'Waste claim'), function () {
      return '<h2 style="margin:0 0 4px">' + A('مطالبة بتالف بضاعة', 'Waste claim') + '</h2>' +
        '<div style="color:#555;font-size:13px;margin-bottom:8px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        '<div style="font-size:15px;margin-bottom:10px">' + A('المورد', 'Supplier') + ': <b>' + esc(supNameOf2(sid)) + '</b></div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        [A('التاريخ', 'Date'), t('product'), t('qty'), A('القيمة', 'Value'), A('السبب', 'Reason')].map(function (h) { return '<th style="text-align:start;border-bottom:1px solid #ccc;padding:4px">' + h + '</th>'; }).join('') +
        '</tr></thead><tbody>' + detail.map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:4px">' + c + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:12px;font-size:15px">' + A('الإجمالي المطلوب خصمه', 'Total to deduct') + ': <b>' + money(rows.val) + '</b></div>' +
        '<div style="margin-top:24px;font-size:12px;color:#555">' + A('توقيع المستلم', 'Received by') + ': ______________________</div>';
    }, { start: 'a4' });
  }

  /* ================= 133: waste by section ================= */
  function wasteCatCard() {
    var from = Date.now() - 30 * 86400e3, by = {}, tot = 0;
    DB().waste.forEach(function (w) {
      if (w.ts < from) return;
      var p = SM.prod(w.pid); if (!p) return;
      var c = p.cat || 'other';
      var v = w.qty * (w.cost || SM.costOf(p));
      by[c] = (by[c] || 0) + v; tot += v;
    });
    var rows = Object.keys(by).map(function (k) { return { cat: k, v: by[k] }; }).sort(function (a, b) { return b.v - a.v; });
    var worst = rows[0];
    return '<div class="card"><div class="cardhead"><h3>' + A('توالف كل قسم', 'Waste by section') + '</h3>' + (worst ? badge(A('أكبر خسارة: ', 'Biggest: ') + catName(worst.cat), 'bad') : '') + '</div>' +
      '<p class="hint">' + A('آخر 30 يوم. تعرف أي قسم بيضيّع أكتر وتتابع مع المسؤول عنه.', 'Last 30 days. See which section loses the most and follow up with whoever runs it.') + '</p>' +
      (rows.length ? bars(rows.map(function (x) { return { label: catName(x.cat), v: x.v, title: catName(x.cat) + ' — ' + money(x.v) }; }), A('توالف كل قسم', 'Waste by section')) : '') +
      table([{ h: A('القسم', 'Section') }, { h: A('قيمة التالف', 'Waste value'), c: 'n' }, { h: A('النصيب', 'Share'), c: 'n' }],
        rows.map(function (x) { return ['<b>' + esc(catName(x.cat)) + '</b>', money(x.v), tot ? pct(x.v / tot * 100) : '-']; }), { empty: A('مفيش توالف في آخر 30 يوم', 'No waste in the last 30 days') }) + '</div>';
  }
  function catName(id) {
    var i; for (i = 0; i < SM.CATS.length; i++) if (SM.CATS[i][0] === id) return SM.CATS[i][SM.isAr() ? 1 : 2];
    return id || '-';
  }
  var oldWaste = V.waste.render;
  V.waste.render = function () { return oldWaste.apply(this, arguments) + claimCard() + wasteCatCard(); };

  /* ================= 74: quick sell row on the POS ================= */
  function topSellers(n) {
    var from = Date.now() - 30 * 86400e3, q = {};
    DB().sales.forEach(function (s) {
      if (s.ts < from || s.status !== 'done') return;
      (s.lines || []).forEach(function (l) { q[l.pid] = (q[l.pid] || 0) + l.qty; });
    });
    var ids = Object.keys(q).sort(function (a, b) { return q[b] - q[a]; }), out = [];
    ids.forEach(function (id) {
      if (out.length >= n) return;
      var p = SM.prod(id);
      if (p && p.active !== false) out.push(p);
    });
    if (out.length < n) {
      DB().products.forEach(function (p) { if (out.length < n && p.active !== false && out.indexOf(p) < 0) out.push(p); });
    }
    return out;
  }
  var oldPos = V.pos.render;
  V.pos.render = function () {
    var html = oldPos.apply(this, arguments), top = topSellers(8);
    if (!top.length) return html;
    var strip = '<div class="qrow" role="group" aria-label="' + esc(A('الأكثر مبيعًا', 'Best sellers')) + '"><span class="qh">' + ic('star') + ' ' + A('الأكثر مبيعًا', 'Best sellers') + '</span>' +
      top.map(function (p) {
        var av = SM.stockTotal(p.id);
        return '<button type="button" class="tile q' + (av <= 0 ? ' out' : '') + '" data-pid="' + p.id + '" style="--c:' + SM.catColor(p.cat) + '"><span class="tn">' + pname(p) + '</span><span class="tp">' + money(SM.unitPrice(p, '')) + '</span></button>';
      }).join('') + '</div>';
    return html.replace('<div class="tiles">', strip + '<div class="tiles">');
  };

  /* ================= delivery group: 104 list, 105 zones, 106 status, 107 courier commission ================= */
  (function () {
    window.__SMX_ERR = window.__SMX_ERR || [];
    window.addEventListener('error', function (e) { window.__SMX_ERR.push(String((e && e.message) || 'error')); });
    window.addEventListener('unhandledrejection', function (e) { window.__SMX_ERR.push('promise:' + String((e && e.reason && e.reason.message) || e.reason || '')); });
  })();
  function todayStart() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(); }
  function dList() { var d = DB(); d.deliveries = d.deliveries || []; return d.deliveries; }
  function dZones() {
    var s = DB().settings; if (!s.deliveryZones || !s.deliveryZones.length) s.deliveryZones = [{ id: 'z1', name: A('وسط البلد', 'Town centre'), fee: 10 }, { id: 'z2', name: A('الدقي', 'Dokki'), fee: 15 }, { id: 'z3', name: A('الهرم', 'Haram'), fee: 20 }];
    return s.deliveryZones;
  }
  function commPct() { var s = DB().settings; if (!(s.deliveryComm > 0)) s.deliveryComm = 5; return s.deliveryComm; }
  var DST = { new: [A('جديد', 'New'), 'warn'], onway: [A('في الطريق', 'On the way'), 'warn'], done: [A('تم التسليم', 'Delivered'), 'ok'], back: [A('مرتجع', 'Returned'), 'bad'] };
  function dStat(st) { var x = DST[st] || DST.new; return badge(x[0], x[1]); }
  function todayDeliveries() { var t0 = todayStart(); return dList().filter(function (x) { return x.ts >= t0; }); }
  function deliveryCard() {
    var rows = dlFiltered(todayDeliveries().slice().sort(function (a, b) { return b.ts - a.ts; }));
    var fees = rows.reduce(function (a, x) { return a + (x.fee || 0); }, 0);
    var done = rows.filter(function (x) { return x.status === 'done'; }).length;
    var back = rows.filter(function (x) { return x.status === 'back'; }).length;
    var zs = dZones();
    return '<div class="card"><div class="cardhead"><h3>' + A('توصيلات النهاردة', "Today's deliveries") + '</h3>' + badge(num(rows.length) + ' ' + A('طلب', 'orders'), rows.length ? 'ok' : '') + '</div>' +
      '<p class="hint">' + A('سجل التوصيلات، تابع حالتها، واعرف كل مندوب عمل كام في اليوم.', 'Log deliveries, track their status, and see what each courier did today.') + '</p>' +
      '<div class="kpis">' + kpi(A('عدد التوصيلات', 'Deliveries'), num(rows.length)) + kpi(A('رسوم التوصيل', 'Delivery fees'), money(fees), '') + kpi(A('اتسلّمت', 'Delivered'), num(done), '', 'ok') + kpi(A('مرتجعة', 'Returned'), num(back), '', back ? 'bad' : '') + '</div>' + slotSummary() +
      '<div class="inrow">' +
      '<label class="fld"><span>' + A('العميل', 'Customer') + '</span><input id="dl_cust" type="text" placeholder="' + esc(A('اسم العميل', 'name')) + '"></label>' +
      '<label class="fld"><span>' + A('التليفون', 'Phone') + '</span><input id="dl_phone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx"></label>' +
      '<label class="fld"><span>' + A('العنوان', 'Address') + '</span><input id="dl_addr" type="text" placeholder="' + esc(A('الشارع والعمارة', 'street, building')) + '"></label>' +
      '<label class="fld"><span>' + A('المنطقة', 'Zone') + '</span><select id="dl_zone">' + zs.map(function (z) { return '<option value="' + z.id + '">' + esc(L(z.name)) + ' — ' + money(z.fee) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('نوع الطلب', 'Order type') + '</span><select id="dl_type"><option value="delivery">' + A('توصيل', 'Delivery') + '</option><option value="pickup">' + A('استلام من الفرع', 'Pickup from branch') + '</option></select></label>' + '<label class="fld"><span>' + A('موعد التوصيل', 'Time slot') + '</span><select id="dl_slot">' + ['فوري|ASAP','١٢–٣|12–3','٣–٦|3–6','٦–٩|6–9'].map(function (o) { var p2 = o.split('|'); return '<option value="' + esc(A(p2[0], p2[1])) + '">' + esc(A(p2[0], p2[1])) + '</option>'; }).join('') + '</select></label>' + '<label class="fld"><span>' + A('المندوب', 'Courier') + '</span><input id="dl_courier" type="text" placeholder="' + esc(A('اسم المندوب', 'courier name')) + '"></label>' +
      '<label class="fld"><span>' + A('إجمالي الطلب', 'Order total') + '</span><input id="dl_total" type="number" min="0" step="0.5" placeholder="0"></label>' +
      '<button class="btn pri" data-x3="dladd">' + ic('plus') + A('أضف توصيل', 'Add delivery') + '</button></div>' +
      '<div class="inrow"><label class="fld"><span>' + A('الحد الأدنى للطلب الأونلاين', 'Minimum online order') + '</span><input id="dl_min" type="number" min="0" step="5" value="' + (minOrder() || '') + '"></label>' +
      '<button class="btn ghost" data-x3="dlsave">' + t('save') + '</button></div>' +
      dlChips() +
      table([{ h: A('الطلب', 'Order') }, { h: A('العميل', 'Customer') }, { h: A('المنطقة', 'Zone') }, { h: A('الرسوم', 'Fee'), c: 'n' }, { h: A('الإجمالي', 'Total'), c: 'n' }, { h: A('المندوب', 'Courier') }, { h: A('الحالة', 'Status') }, { h: '', c: 'act' }],
        rows.slice(0, 40).map(function (x) {
          return ['<b dir="ltr">' + esc(x.no) + '</b><div class="sub">' + esc(x.slot || '') + '</div>',
            esc(x.cust) + (x.phone ? '<div class="sub" dir="ltr">' + esc(x.phone) + '</div>' : ''),
            esc(x.zoneName || '-') + (x.type === 'pickup' ? '<div class="sub">' + A('استلام', 'pickup') + '</div>' : ''), money(x.fee || 0), money(x.total || 0), esc(x.courier || '-'), dStat(x.status),
            (x.status === 'done' ? '' : '<button class="btn ghost sm" data-x3="dlst" data-id="' + x.id + '" data-st="done">' + A('تم', 'Done') + '</button>') +
            (x.status === 'back' ? '<div class="sub">' + esc(backLabel(x.backReason)) + '</div>' : '<button class="btn ghost sm" data-x3="dlback" data-id="' + x.id + '">' + A('مرتجع', 'Return') + '</button>') +
            (x.phone ? '<button class="btn ghost sm" data-x3="dlwa" data-id="' + x.id + '">' + A('واتساب', 'WhatsApp') + '</button>' : '')];
        }), { empty: A('مفيش توصيلات النهاردة', 'No deliveries today') }) + '</div>';
  }
  function zonesCard() {
    var zs = dZones();
    return '<div class="card"><div class="cardhead"><h3>' + A('مناطق التوصيل ورسومها', 'Delivery zones and fees') + '</h3>' + badge(num(zs.length) + ' ' + A('منطقة', 'zones'), '') + '</div>' +
      '<p class="hint">' + A('كل منطقة ورسوم التوصيل بتاعتها. الرسوم بتتحسب تلقائي لما تختار المنطقة في التوصيل.', 'Each zone with its delivery fee. The fee is picked automatically when you choose the zone.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('منطقة جديدة', 'New zone') + '</span><input id="dz_name" type="text" placeholder="' + esc(A('اسم المنطقة', 'zone name')) + '"></label>' +
      '<label class="fld"><span>' + A('الرسوم', 'Fee') + '</span><input id="dz_fee" type="number" min="0" step="1" placeholder="10"></label>' +
      '<button class="btn ghost" data-x3="dzadd">' + ic('plus') + A('أضف منطقة', 'Add zone') + '</button></div>' +
      table([{ h: A('المنطقة', 'Zone') }, { h: A('الرسوم', 'Fee'), c: 'n' }, { h: '', c: 'act' }],
        zs.map(function (z) { return [esc(L(z.name)), money(z.fee), '<button class="btn ghost sm" data-x3="dzdel" data-id="' + z.id + '">' + ic('trash') + '</button>']; }), { empty: t('no_data') }) + '</div>';
  }
  function courierCard() {
    var rows = todayDeliveries(), by = {}, order = [];
    rows.forEach(function (x) {
      var k = x.courier || A('بدون مندوب', 'unassigned');
      if (!by[k]) { by[k] = { k: k, n: 0, done: 0, fees: 0, tot: 0 }; order.push(k); }
      var o = by[k]; o.n++; o.fees += x.fee || 0; o.tot += x.total || 0; if (x.status === 'done') o.done++;
    });
    var p = commPct(), list = order.map(function (k) { return by[k]; });
    list.forEach(function (x) { x.comm = SM.r2(x.fees * p / 100); });
    list.sort(function (a, b) { return b.done - a.done; });
    var totComm = list.reduce(function (a, x) { return a + x.comm; }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('عمولة المندوبين النهاردة', "Couriers' commission today") + '</h3>' + badge(money(totComm), totComm ? 'warn' : '') + '</div>' +
      '<p class="hint">' + A('العمولة نسبة من رسوم التوصيل اللي اتسلّمت. غيّر النسبة تحت لو حسابك مختلف.', 'Commission is a share of the delivery fees actually delivered. Change the share below if yours differs.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('نسبة العمولة %', 'Commission %') + '</span><input id="dc_pct" type="number" min="0" max="50" step="1" value="' + p + '"></label>' +
      '<button class="btn ghost" data-x3="dcsave">' + t('save') + '</button>' +
      '<button class="btn ghost" data-x3="dlprint">' + ic('print') + A('اطبع كشف اليوم', "Print today's sheet") + '</button></div>' +
      table([{ h: A('المندوب', 'Courier') }, { h: A('طلبات', 'Orders'), c: 'n' }, { h: A('اتسلّم', 'Delivered'), c: 'n' }, { h: A('رسوم', 'Fees'), c: 'n' }, { h: A('العمولة', 'Commission'), c: 'n' }],
        list.map(function (x) { return ['<b>' + esc(x.k) + '</b>', num(x.n), num(x.done), money(x.fees), '<b>' + money(x.comm) + '</b>']; }), { empty: A('مفيش توصيلات النهاردة', 'No deliveries today') }) + '</div>';
  }
  function printDeliveryDay() {
    var rows = todayDeliveries().slice().sort(function (a, b) { return a.ts - b.ts; });
    var fees = rows.reduce(function (a, x) { return a + (x.fee || 0); }, 0);
    var p = commPct();
    X.pfOpen(A('توصيلات اليوم', "Today's deliveries"), function () {
      return '<h2 style="margin:0 0 4px">' + A('كشف توصيلات اليوم', "Today's delivery sheet") + '</h2>' +
        '<div style="color:#555;font-size:13px;margin-bottom:8px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        [A('الطلب', 'Order'), A('العميل', 'Customer'), A('المنطقة', 'Zone'), A('المندوب', 'Courier'), A('الرسوم', 'Fee'), A('الإجمالي', 'Total'), A('الحالة', 'Status')].map(function (h) { return '<th style="text-align:start;border-bottom:1px solid #ccc;padding:4px">' + h + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rows.map(function (x) {
          return '<tr>' + [esc(x.no), esc(x.cust), esc(x.zoneName || '-'), esc(x.courier || '-'), money(x.fee || 0), money(x.total || 0), dStat(x.status)].map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:4px">' + c + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:10px;font-size:14px">' + A('عدد التوصيلات', 'Deliveries') + ': <b>' + num(rows.length) + '</b> · ' + A('إجمالي الرسوم', 'Fees') + ': <b>' + money(fees) + '</b> · ' + A('العمولة', 'Commission') + ' (' + num(p) + '%): <b>' + money(SM.r2(fees * p / 100)) + '</b></div>';
    }, { start: 'a4' });
  }
  function addDelivery() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    var cust = (g('dl_cust') || '').trim(), phone = (g('dl_phone') || '').trim(), addr = (g('dl_addr') || '').trim();
    if (!cust && !phone) { toast(A('اكتب اسم العميل أو تليفونه', 'Enter the customer name or phone'), 'warn'); return; }
    var type = g('dl_type') === 'pickup' ? 'pickup' : 'delivery';
    var zid = g('dl_zone'), z = dZones().filter(function (x) { return x.id === zid; })[0] || { id: '', name: '', fee: 0 };
    var tot = SM.r2(X.readNum(document.getElementById('dl_total')) || 0);
    var mo = minOrder();
    if (type === 'delivery' && mo > 0 && tot > 0 && tot < mo) { toast(A('الحد الأدنى للطلب الأونلاين ' + SM.moneyTxt(mo), 'Minimum online order is ' + SM.moneyTxt(mo)), 'warn'); return; }
    if (type === 'pickup') { z = { id: '', name: A('استلام من الفرع', 'Pickup'), fee: 0 }; }
    var d = DB(); d.seq.dl = (d.seq.dl || 0) + 1;
    dList().push({
      id: 'dl' + d.seq.dl, no: 'DL-' + (1000 + d.seq.dl), ts: Date.now(), cust: cust || phone, phone: phone, addr: addr,
      zone: z.id, zoneName: L(z.name), fee: SM.r2(z.fee || 0), total: tot, type: type,
      courier: (g('dl_courier') || '').trim(), slot: (g('dl_slot') || '').trim(), status: 'new', note: ''
    });
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function setDeliveryStatus(id, st) {
    var x = dList().filter(function (y) { return y.id === id; })[0]; if (!x) return;
    x.status = st; if (st === 'done') x.doneAt = Date.now();
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function addZone() {
    var n = (document.getElementById('dz_name') || {}).value || '', f = X.readNum(document.getElementById('dz_fee'));
    if (!n.trim()) { toast(A('اكتب اسم المنطقة', 'Enter the zone name'), 'warn'); return; }
    var d = DB(); d.seq.dz = (d.seq.dz || 0) + 1;
    dZones().push({ id: 'z' + d.seq.dz + 'x', name: [n.trim(), n.trim()], fee: SM.r2(f || 0) });
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function delZone(id) {
    var s = DB().settings; s.deliveryZones = dZones().filter(function (z) { return z.id !== id; });
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function deliveryCards() { return deliveryCard() + courierCard() + zonesCard(); }
  var oldSalesD = V.sales.render;
  V.sales.render = function () { return oldSalesD.apply(this, arguments) + deliveryCards(); };

  /* ================= 72: shift handover sheet ================= */
  function handoverCard() {
    var sh = SM.openShift();
    if (!sh) return '';
    var tt = SM.shiftTotals(sh);
    return '<div class="card"><div class="cardhead"><h3>' + A('تسليم الوردية', 'Shift handover') + '</h3>' + badge('#' + num(sh.no), 'ok') + '</div>' +
      '<p class="hint">' + A('قبل ما تسيب الكاشير، اطبع ورقة التسليم: الكاش اللي بدأت بيه، المبيعات، المتوقع في الدرج، وملاحظة للكاشير اللي بعدك.', 'Before you leave the till, print the handover: opening cash, sales, what should be in the drawer, and a note for the next cashier.') + '</p>' +
      '<div class="kpis">' + kpi(A('كاش البداية', 'Opening cash'), money(sh.opening)) + kpi(A('مبيعات الوردية', 'Shift sales'), money(tt.sales), num(tt.orders) + ' ' + A('فاتورة', 'invoices')) +
      kpi(A('المتوقع في الدرج', 'Expected in drawer'), money(tt.expected), '', 'ok') + kpi(A('كاش/كارت/محفظة', 'Cash / card / wallet'), money(tt.cash) + ' / ' + money(tt.card) + ' / ' + money(tt.wallet), '') + '</div>' +
      '<div class="inrow"><label class="fld"><span>' + A('ملاحظة للكاشير اللي بعدك', 'Note for the next cashier') + '</span><input id="sh_note" type="text" maxlength="120" value="' + esc(sh.note || '') + '" placeholder="' + esc(A('مثال: فيه فكة ناقصة، العميل فلان مستني طلب', 'e.g. short on change, customer X waiting for an order')) + '"></label>' +
      '<button class="btn pri" data-x3="shprint">' + ic('print') + A('اطبع ورقة التسليم', 'Print handover') + '</button></div></div>';
  }
  function printHandover() {
    var sh = SM.openShift();
    if (!sh) { toast(A('مفيش وردية مفتوحة', 'No open shift'), 'warn'); return; }
    var tt = SM.shiftTotals(sh), ne = document.getElementById('sh_note');
    if (ne) { sh.note = ne.value; SM.save(); }
    var rows = [
      [A('الكاشير', 'Cashier'), esc(L(sh.cashier))],
      [A('الفرع', 'Branch'), esc(SM.locName(sh.branch || 'floor'))],
      [A('وقت الفتح', 'Opened'), esc(SM.dtF(sh.openedAt))],
      [A('كاش البداية', 'Opening cash'), money(sh.opening)],
      [A('عدد الفواتير', 'Invoices'), num(tt.orders)],
      [A('إجمالي المبيعات', 'Total sales'), money(tt.sales)],
      [A('مبيعات كاش', 'Cash sales'), money(tt.cash)],
      [A('مبيعات كارت', 'Card sales'), money(tt.card)],
      [A('مبيعات محفظة', 'Wallet sales'), money(tt.wallet)],
      [A('إنستاباي', 'InstaPay'), money(tt.instapay || 0)],
      [A('آجل', 'Credit'), money(tt.credit || 0)],
      [A('كاش داخل', 'Cash in'), money(tt.cin)],
      [A('كاش خارج', 'Cash out'), '-' + money(tt.cout)],
      [A('المتوقع في الدرج', 'Expected in drawer'), '<b>' + money(tt.expected) + '</b>']
    ];
    X.pfOpen(A('تسليم وردية', 'Shift handover'), function () {
      return '<h2 style="margin:0 0 4px">' + A('ورقة تسليم وردية', 'Shift handover sheet') + ' #' + num(sh.no) + '</h2>' +
        '<div style="color:#555;font-size:13px;margin-bottom:10px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px"><tbody>' +
        rows.map(function (r) { return '<tr><td style="padding:5px 4px;border-bottom:1px solid #eee;color:#444">' + r[0] + '</td><td style="padding:5px 4px;border-bottom:1px solid #eee;text-align:end">' + r[1] + '</td></tr>'; }).join('') +
        '</tbody></table>' +
        (sh.note ? '<div style="margin-top:10px;font-size:13px">' + A('ملاحظة', 'Note') + ': ' + esc(sh.note) + '</div>' : '') +
        '<div style="margin-top:26px;display:flex;gap:40px;font-size:13px"><div>' + A('سلّم', 'Handed over by') + ': ______________</div><div>' + A('استلم', 'Received by') + ': ______________</div></div>';
    }, { start: 'a4' });
  }
  var oldShifts = V.shifts.render;
  V.shifts.render = function () { return oldShifts.apply(this, arguments) + handoverCard(); };

  /* ================= 126: sell the oldest first ================= */
  function daysTo(exp) {
    if (!exp) return null;
    var d = new Date(exp + 'T23:59:59').getTime();
    if (isNaN(d)) return null;
    return Math.round((d - Date.now()) / 86400e3);
  }
  function fefoRows(max) {
    var out = [];
    DB().products.forEach(function (p) {
      if (p.active === false) return;
      var dd = daysTo(p.exp);
      if (dd === null || dd < 0 || dd > max) return;
      var q = SM.stockTotal(p.id);
      if (q <= 0) return;
      out.push({ p: p, d: dd, q: q, val: SM.r2(q * SM.costOf(p)) });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }
  function fefoCard() {
    var rows = fefoRows(45), val = rows.reduce(function (a, x) { return a + x.val; }, 0);
    var soon = rows.filter(function (x) { return x.d <= 7; }).length;
    return '<div class="card"><div class="cardhead"><h3>' + A('بضاعة تتباع الأول', 'Sell these first') + '</h3>' + (soon ? badge(num(soon) + ' ' + A('أقل من أسبوع', 'under a week'), 'bad') : badge(num(rows.length) + ' ' + A('صنف', 'items'), '')) + '</div>' +
      '<p class="hint">' + A('الأصناف اللي صلاحيتها أقرب، بالترتيب. خلي الكاشير والرف يبيعوها الأول قبل ما تخسر قيمتها (' + money(val) + ' في الخطر).', 'Closest expiry first. Get the till and the shelf to sell these before they are written off (' + money(val) + ' at risk).') + '</p>' +
      table([{ h: t('product') }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: t('exp_date') }, { h: A('باقي أيام', 'Days left'), c: 'n' }, { h: A('القيمة', 'Value'), c: 'n' }],
        rows.slice(0, 25).map(function (x) { return ['<b>' + pname(x.p) + '</b>', qtyS(x.q), '<span class="cd">' + esc(x.p.exp) + '</span>', '<b class="' + (x.d <= 7 ? 'neg' : '') + '" dir="ltr">' + num(x.d) + '</b>', money(x.val)]; }),
        { empty: A('مفيش أصناف قرب انتهاء صلاحيتها', 'Nothing close to expiry') }) + '</div>';
  }
  var oldExp = V.expiry.render;
  V.expiry.render = function () { return oldExp.apply(this, arguments) + fefoCard(); };

  /* ================= 109: delivery time slots ================= */
  function slotSummary() {
    var rows = todayDeliveries(), by = {};
    rows.forEach(function (x) { var k = x.slot || A('فوري', 'ASAP'); by[k] = (by[k] || 0) + 1; });
    var keys = Object.keys(by);
    if (!keys.length) return '';
    return '<div class="hint">' + A('مواعيد النهاردة', "Today's slots") + ': ' + keys.map(function (k) { return esc(k) + ' ' + num(by[k]); }).join(' · ') + '</div>';
  }

  /* ================= 133: waste holding bin before disposal ================= */
  function backLabel(k) { var i; for (i = 0; i < BACKR.length; i++) if (BACKR[i][0] === k) return BACKR[i][1]; return k || ''; }
  function heldWaste() {
    (DB().waste || []).forEach(function (w, i) { if (!w.id) w.id = 'wauto' + i; });
    var from = Date.now() - 60 * 86400e3;
    return (DB().waste || []).filter(function (w) { return !w.dumped && w.ts >= from; });
  }
  function binCard() {
    var held = heldWaste().slice().sort(function (a, b) { return b.ts - a.ts; });
    var val = held.reduce(function (a, w) { var p = SM.prod(w.pid); return a + w.qty * (w.cost || (p ? SM.costOf(p) : 0)); }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('سلة التالف — حجز قبل الإعدام', 'Waste bin — held before disposal') + '</h3>' + badge(money(SM.r2(val)), val ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + A('التالف مبيتباعش وميرجعش للرف. بيتحجز هنا لحد ما يتعدم، ووقتها بنسجل الإعدام بورقة بتتوقع. ده المكان المنفصل للتالف.', 'Damaged goods never go back on the shelf. They wait here until they are destroyed, and the disposal is signed off on paper. This is the separate waste place.') + '</p>' +
      '<div class="inrow"><button class="btn ghost" data-x3="wslip">' + ic('print') + A('اطبع ورقة إعدام', 'Print disposal slip') + '</button>' +
      (held.length ? '<button class="btn danger" data-x3="wdumpall">' + ic('trash') + A('أعدم الكل', 'Dispose all') + '</button>' : '') + '</div>' +
      table([{ h: t('date') }, { h: t('product') }, { h: t('location') }, { h: t('qty'), c: 'n' }, { h: t('reason') }, { h: A('القيمة', 'Value'), c: 'n' }, { h: '', c: 'act' }],
        held.slice(0, 40).map(function (w) {
          var p = SM.prod(w.pid);
          return [esc(SM.dtF(w.ts)), p ? pname(p) : '-', esc(SM.locName(w.loc)), qtyS(w.qty), badge(t('wr_' + w.reason), 'warn'),
            money(SM.r2(w.qty * (w.cost || (p ? SM.costOf(p) : 0)))), '<button class="btn ghost sm" data-x3="wdump" data-id="' + w.id + '">' + A('أُعدم', 'Disposed') + '</button>'];
        }), { empty: A('السلة فاضية — مفيش تالف محجوز', 'Bin is empty — nothing held') }) + '</div>';
  }
  function printWasteSlip() {
    var held = heldWaste(), val = held.reduce(function (a, w) { var p = SM.prod(w.pid); return a + w.qty * (w.cost || (p ? SM.costOf(p) : 0)); }, 0);
    X.pfOpen(A('ورقة إعدام تالف', 'Waste disposal slip'), function () {
      return '<h2 style="margin:0 0 4px">' + A('ورقة إعدام تالف', 'Waste disposal slip') + '</h2>' +
        '<div style="color:#555;font-size:13px;margin-bottom:10px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        [A('التاريخ', 'Date'), t('product'), t('qty'), A('السبب', 'Reason'), A('القيمة', 'Value')].map(function (h) { return '<th style="text-align:start;border-bottom:1px solid #ccc;padding:4px">' + h + '</th>'; }).join('') +
        '</tr></thead><tbody>' + held.map(function (w) {
          var p = SM.prod(w.pid);
          return '<tr>' + [esc(SM.dtF(w.ts)), p ? pname(p) : '-', qtyS(w.qty), esc(t('wr_' + w.reason)), money(SM.r2(w.qty * (w.cost || (p ? SM.costOf(p) : 0))))].map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:4px">' + c + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:10px;font-size:14px">' + A('إجمالي القيمة المعدومة', 'Total value destroyed') + ': <b>' + money(SM.r2(val)) + '</b></div>' +
        '<div style="margin-top:26px;display:flex;gap:40px;font-size:13px"><div>' + A('المسؤول', 'Supervisor') + ': ______________</div><div>' + A('الشاهد', 'Witness') + ': ______________</div></div>';
    }, { start: 'a4' });
  }
  function dumpWaste(id) {
    var w = (DB().waste || []).filter(function (x) { return x.id === id; })[0];
    if (!w) return;
    w.dumped = Date.now(); SM.save(); toast(A('تم تسجيل الإعدام', 'Disposal recorded'), 'ok'); rerender();
  }
  function dumpAllWaste() {
    var n = 0; heldWaste().forEach(function (w) { w.dumped = Date.now(); n++; });
    SM.save(); toast(num(n) + ' ' + A('صنف اتعدم', 'items disposed'), 'ok'); rerender();
  }
  var oldWaste2 = V.waste.render;
  V.waste.render = function () { return oldWaste2.apply(this, arguments) + binCard(); };

  /* ================= 108: returned delivery with a reason ================= */
  var BACKR = [['refused', A('العميل رفض', 'Customer refused')], ['wrongaddr', A('العنوان غلط', 'Wrong address')], ['noanswer', A('مردش', 'No answer')], ['damaged', A('وصل تالف', 'Arrived damaged')]];
  function backReasonForm(id) {
    var x = dList().filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    X.modal({
      title: A('توصيل مرتجع', 'Returned delivery') + ' ' + x.no,
      body: '<div class="grid2">' + X.field(A('السبب', 'Reason'), '<select id="br_r">' + BACKR.map(function (r) { return '<option value="' + r[0] + '">' + esc(r[1]) + '</option>'; }).join('') + '</select>') +
        X.field(A('ملاحظة', 'Note'), '<input id="br_n" maxlength="80">', 'full') + '</div>',
      foot: [{ label: t('cancel'), cls: 'ghost pri', fn: function () { closeModal(); } },
        { label: A('سجّل المرتجع', 'Record return'), cls: 'danger', fn: function () {
          var r = document.getElementById('br_r'), n = document.getElementById('br_n');
          x.status = 'back'; x.backReason = r ? r.value : ''; x.backNote = n ? n.value : ''; x.backAt = Date.now();
          SM.save(); toast(A('اتسجل المرتجع', 'Return recorded'), 'ok');
          closeModal();
          rerender();
        } }]
    });
  }
  /* ================= 113: WhatsApp order confirmation ================= */
  function waConfirm(id) {
    var x = dList().filter(function (y) { return y.id === id; })[0];
    if (!x) return;
    var shop = L(DB().settings.name), sum = SM.r2((x.total || 0) + (x.fee || 0));
    var txt = A(
      'أهلاً ' + x.cust + '،\nطلبك ' + x.no + ' من ' + shop + ' جاهز.\nالإجمالي: ' + SM.moneyTxt(x.total || 0) + '\nالتوصيل (' + (x.zoneName || '-') + '): ' + SM.moneyTxt(x.fee || 0) + '\nالمطلوب: ' + SM.moneyTxt(sum) + '\nالمندوب: ' + (x.courier || '-') + '\nشكراً ليك.',
      'Hello ' + x.cust + ',\nyour order ' + x.no + ' from ' + shop + ' is ready.\nTotal: ' + SM.moneyTxt(x.total || 0) + '\nDelivery (' + (x.zoneName || '-') + '): ' + SM.moneyTxt(x.fee || 0) + '\nTo pay: ' + SM.moneyTxt(sum) + '\nCourier: ' + (x.courier || '-') + '\nThank you.');
    if (!x.phone) { toast(A('مفيش رقم تليفون للعميل', 'No phone for this customer'), 'warn'); return; }
    window.open(X.waHref(txt, x.phone), '_blank');
  }

  /* ================= 110: shop catalogue to print or share ================= */
  function catGroups() {
    var by = {}, order = [];
    DB().products.forEach(function (p) {
      if (p.active === false) return;
      var c = p.cat || 'other';
      if (!by[c]) { by[c] = []; order.push(c); }
      by[c].push(p);
    });
    return order.map(function (c) { return { cat: c, items: by[c].sort(function (a, b) { return L(a.name).localeCompare(L(b.name)); }) }; });
  }
  function catalogueCard() {
    var g = catGroups(), n = g.reduce(function (a, x) { return a + x.items.length; }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('كتالوج المحل', 'Shop catalogue') + '</h3>' + badge(num(n) + ' ' + A('صنف', 'items'), '') + '</div>' +
      '<p class="hint">' + A('كتالوج بالأصناف والأسعار، بالأقسام. اطبعه للعميل أو ابعتهوله واتساب عشان يطلب من غير ما يجي المحل.', 'A catalogue of items and prices by section. Print it for a customer or send it on WhatsApp so they can order without coming in.') + '</p>' +
      '<div class="inrow"><button class="btn pri" data-x3="catprint">' + ic('print') + A('اطبع الكتالوج', 'Print catalogue') + '</button>' +
      '<button class="btn ghost" data-x3="catwa">' + A('ابعته واتساب', 'Send on WhatsApp') + '</button></div></div>';
  }
  function printCatalogue() {
    var g = catGroups();
    X.pfOpen(A('كتالوج المحل', 'Shop catalogue'), function () {
      return '<h2 style="margin:0 0 4px">' + esc(L(DB().settings.name)) + '</h2>' +
        '<div style="color:#555;font-size:12px;margin-bottom:10px">' + esc(L(DB().settings.addr)) + ' — ' + esc(DB().settings.phone || '') + '</div>' +
        g.map(function (grp) {
          return '<div style="margin-top:10px"><div style="font-weight:800;font-size:14px;border-bottom:1px solid #ccc;padding-bottom:3px">' + esc(catName(grp.cat)) + '</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:12px">' + grp.items.map(function (p) {
              return '<tr><td style="padding:3px 2px;border-bottom:1px solid #f0f0f0">' + esc(L(p.name)) + '</td><td style="padding:3px 2px;border-bottom:1px solid #f0f0f0;text-align:end;white-space:nowrap">' + money(SM.unitPrice(p, '')) + '</td></tr>';
            }).join('') + '</table></div>';
        }).join('') +
        '<div style="margin-top:12px;font-size:11px;color:#666">' + A('الأسعار سارية لغاية ' + esc(SM.dtF(Date.now())), 'Prices valid as of ' + esc(SM.dtF(Date.now()))) + '</div>';
    }, { start: 'a4' });
  }
  function waCatalogue() {
    var g = catGroups(), lines = [L(DB().settings.name) + ' — ' + A('الكتالوج', 'catalogue')], n = 0;
    g.forEach(function (grp) {
      if (n >= 40) return;
      lines.push(''); lines.push('*' + catName(grp.cat) + '*');
      grp.items.forEach(function (p) { if (n < 40) { lines.push('• ' + L(p.name) + ' — ' + SM.moneyTxt(SM.unitPrice(p, ''))); n++; } });
    });
    lines.push(''); lines.push(A('للطلب كلمنا على ' + (DB().settings.phone || ''), 'To order call ' + (DB().settings.phone || '')));
    var own = DB().settings.ownerWa || DB().settings.phone;
    if (!own) { toast(A('ضيف رقم واتساب المحل من الإعدادات الأول', 'Add the shop WhatsApp number in settings first'), 'warn'); return; }
    window.open(X.waHref(lines.join('\n'), own), '_blank');
  }
  var oldOffers2 = V.offers.render;
  V.offers.render = function () { return oldOffers2.apply(this, arguments) + catalogueCard(); };

  /* ================= 111: pickup from the branch + 115: minimum online order ================= */
  function minOrder() { var s = DB().settings; if (!(s.minOrder > 0)) s.minOrder = 0; return s.minOrder; }

  /* ================= 118 + 121: produce trimming, real cost per sellable kilo ================= */
  function trimList() { var d = DB(); d.trims = d.trims || []; return d.trims; }
  function kgItems() { return DB().products.filter(function (p) { return p.active !== false && p.unit === 'kg'; }); }
  function trimCard() {
    var items = kgItems(), rows = trimList().slice().reverse().slice(0, 20);
    var totLoss = rows.reduce(function (a, x) { return a + (x.lossKg || 0); }, 0);
    var totVal = rows.reduce(function (a, x) { return a + (x.lossVal || 0); }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('تصفية الخضار والفاكهة', 'Produce trimming') + '</h3>' + badge(money(totVal), totVal ? 'warn' : '') + '</div>' +
      '<p class="hint">' + A('الخضار بتفقد وزن وهي بتتصفى. احسب الكيلو الحقيقي بعد التصفية عشان تعرف تكسب كام فعلًا وتحط سعر صح.', 'Produce loses weight when trimmed. Work out the real cost per sellable kilo so you price it right.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('الصنف', 'Item') + '</span><select id="tr_p">' + items.map(function (p) { return '<option value="' + p.id + '">' + esc(L(p.name)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('الوزن قبل (كجم)', 'Weight before (kg)') + '</span><input id="tr_b" type="number" min="0" step="0.1" placeholder="10"></label>' +
      '<label class="fld"><span>' + A('سعر الشراء/كجم', 'Cost per kg') + '</span><input id="tr_c" type="number" min="0" step="0.5" placeholder="0"></label>' +
      '<label class="fld"><span>' + A('الوزن بعد (كجم)', 'Weight after (kg)') + '</span><input id="tr_a" type="number" min="0" step="0.1" placeholder="8"></label>' +
      '<label class="fld"><span>' + A('هامش الربح %', 'Margin %') + '</span><input id="tr_m" type="number" min="0" max="200" step="1" value="20"></label>' +
      '<button class="btn pri" data-x3="trimcalc">' + A('احسب', 'Calculate') + '</button>' +
      '<button class="btn ghost" data-x3="trimsave">' + A('احفظ في السجل', 'Save to log') + '</button></div>' +
      '<div id="trimres" class="hint"></div>' +
      table([{ h: t('date') }, { h: t('product') }, { h: A('قبل', 'Before'), c: 'n' }, { h: A('بعد', 'After'), c: 'n' }, { h: A('الفاقد', 'Loss'), c: 'n' }, { h: A('كيلو حقيقي', 'Real /kg'), c: 'n' }],
        rows.map(function (x) {
          var p = SM.prod(x.pid);
          return [esc(SM.dtF(x.ts)), p ? pname(p) : '-', qtyS(x.before), qtyS(x.after), pct(x.lossPct || 0), money(x.real || 0)];
        }), { empty: A('مفيش تصفية مسجلة', 'No trimming logged') }) + '</div>';
  }
  function trimRead() {
    var pid = (document.getElementById('tr_p') || {}).value;
    var p = SM.prod(pid);
    var b = X.readNum(document.getElementById('tr_b')), c = X.readNum(document.getElementById('tr_c')), a = X.readNum(document.getElementById('tr_a')), m = X.readNum(document.getElementById('tr_m'));
    if (!p) return null;
    if (!c) c = SM.costOf(p);
    if (!(b > 0) || !(a >= 0) || a > b) return null;
    var lossKg = SM.r3(b - a), lossPct = b ? lossKg / b * 100 : 0, total = SM.r2(b * c);
    var real = a > 0 ? SM.r2(total / a) : 0;
    var sell = m >= 0 ? SM.r2(real * (1 + m / 100)) : 0;
    return { p: p, before: b, after: a, cost: c, margin: m, lossKg: lossKg, lossPct: lossPct, lossVal: SM.r2(lossKg * c), real: real, sell: sell, total: total };
  }
  function trimCalc() {
    var r = trimRead(), box = document.getElementById('trimres');
    if (!r) { if (box) box.textContent = A('اكتب الأوزان الأول (الوزن بعد التصفية لازم يكون أقل من قبله)', 'Enter the weights first (after must be less than before)'); return null; }
    if (box) {
      box.innerHTML = '<b>' + esc(L(r.p.name)) + '</b>: ' + A('الفاقد', 'loss') + ' ' + qtyS(r.lossKg) + ' (' + pct(r.lossPct) + ') · ' +
        A('تكلفة الكيلو الحقيقي', 'real cost per kg') + ' <b>' + money(r.real) + '</b> · ' +
        A('سعر البيع المقترح', 'suggested price') + ' <b>' + money(r.sell) + '</b> (' + A('هامش', 'margin') + ' ' + num(r.margin) + '%)';
    }
    return r;
  }
  function trimSave() {
    var r = trimCalc(); if (!r) return;
    var d = DB(); d.seq.tr2 = (d.seq.tr2 || 0) + 1;
    trimList().push({ id: 'tr' + d.seq.tr2, ts: Date.now(), pid: r.p.id, before: r.before, after: r.after, cost: r.cost, margin: r.margin, lossKg: r.lossKg, lossPct: r.lossPct, lossVal: r.lossVal, real: r.real, sell: r.sell });
    SM.save(); toast(A('اتحفظت في السجل', 'Saved to the log'), 'ok'); rerender();
  }
  var oldInv9 = V.inventory.render;
  V.inventory.render = function () { return oldInv9.apply(this, arguments) + trimCard(); };

  /* ================= 120: price per kilo and per box ================= */
  function packCard() {
    var rows = DB().products.filter(function (p) { return p.active !== false && ((p.pack || 1) > 1 || p.unit === 'kg'); });
    return '<div class="card"><div class="cardhead"><h3>' + A('سعر الكيلو والعلبة', 'Price per kilo and per box') + '</h3>' + badge(num(rows.length) + ' ' + A('صنف', 'items'), '') + '</div>' +
      '<p class="hint">' + A('العلبة فيها كام؟ والكيلو بكام؟ عشان تعرف تبيع بالعلبة أو بالكيلو من غير ما تخسر.', 'How many in a box, and what does a kilo cost? So you can sell by box or by weight without losing.') + '</p>' +
      table([{ h: t('product') }, { h: A('الوحدة', 'Unit') }, { h: A('في العلبة', 'Per box'), c: 'n' }, { h: A('سعر الوحدة', 'Unit price'), c: 'n' }, { h: A('سعر العلبة', 'Box price'), c: 'n' }, { h: A('تكلفة الوحدة', 'Unit cost'), c: 'n' }],
        rows.slice(0, 40).map(function (p) {
          var pk = p.pack || 1;
          return ['<b>' + pname(p) + '</b>', esc(t('unit_' + (p.unit || 'pc'))), num(pk), money(SM.unitPrice(p, '')), money(SM.r2(SM.unitPrice(p, '') * pk)), money(SM.costOf(p))];
        }), { empty: t('no_data') }) + '</div>';
  }
  var oldProd9 = V.products.render;
  V.products.render = function () { return oldProd9.apply(this, arguments) + packCard(); };

  /* ================= 123 + 124: expiry bands and a suggested clearance discount ================= */
  var BANDS = [[0, 2, 50], [3, 7, 40], [8, 14, 25], [15, 30, 10]];
  function discFor(d) { var i; for (i = 0; i < BANDS.length; i++) if (d >= BANDS[i][0] && d <= BANDS[i][1]) return BANDS[i][2]; return 0; }
  function expBandRows(max) {
    var out = [];
    DB().products.forEach(function (p) {
      if (p.active === false) return;
      var d = daysTo(p.exp);
      if (d === null || d < 0 || d > (max || 30)) return;
      var q = SM.stockTotal(p.id);
      if (q <= 0) return;
      var price = SM.unitPrice(p, ''), disc = discFor(d);
      out.push({ p: p, d: d, q: q, val: SM.r2(q * price), disc: disc, newPrice: SM.r2(price * (1 - disc / 100)), recover: SM.r2(q * price * (1 - disc / 100)) });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }
  function expBandCard() {
    var rows = expBandRows(30);
    var bandTotals = BANDS.map(function (b) {
      var sel = rows.filter(function (x) { return x.d >= b[0] && x.d <= b[1]; });
      return { b: b, n: sel.length, val: sel.reduce(function (a, x) { return a + x.val; }, 0) };
    });
    var atRisk = rows.reduce(function (a, x) { return a + x.val; }, 0);
    var recover = rows.reduce(function (a, x) { return a + x.recover; }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('الصلاحية بالأيام + خصم تصريف مقترح', 'Expiry by days + suggested clearance') + '</h3>' + badge(money(atRisk), atRisk ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + A('كل صنف باقي له كام يوم، والخصم المقترح اللي يخلصه قبل ما يخسر. لو بعت بالخصم ده تسترجع ' + money(recover) + ' من ' + money(atRisk) + '.', 'How many days each item has left, and the discount that should clear it. Selling at these discounts recovers ' + money(recover) + ' of ' + money(atRisk) + '.') + '</p>' +
      '<div class="kpis">' + bandTotals.map(function (x) {
        return kpi(A('باقي ' + x.b[0] + '-' + x.b[1] + ' يوم', x.b[0] + '-' + x.b[1] + ' days'), num(x.n) + ' ' + A('صنف', 'items'), money(x.val), x.b[1] <= 7 ? 'bad' : 'warn');
      }).join('') + '</div>' +
      table([{ h: t('product') }, { h: A('باقي أيام', 'Days'), c: 'n' }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: A('السعر', 'Price'), c: 'n' }, { h: A('الخصم المقترح', 'Suggested'), c: 'n' }, { h: A('سعر بعد الخصم', 'After'), c: 'n' }, { h: A('تسترجع', 'Recovers'), c: 'n' }],
        rows.slice(0, 30).map(function (x) {
          return ['<b>' + pname(x.p) + '</b>', '<b class="' + (x.d <= 7 ? 'neg' : '') + '" dir="ltr">' + num(x.d) + '</b>', qtyS(x.q), money(x.p.price), badge('-' + num(x.disc) + '%', x.disc >= 40 ? 'bad' : 'warn'), money(x.newPrice), money(x.recover)];
        }), { empty: A('مفيش أصناف قرب انتهاء الصلاحية', 'Nothing close to expiry') }) + '</div>';
  }
  var oldExp10 = V.expiry.render;
  V.expiry.render = function () { return oldExp10.apply(this, arguments) + expBandCard(); };

  /* ================= 122: purchase batches per item ================= */
  function lotRows() {
    var out = [];
    (DB().pos || []).forEach(function (po) {
      if (po.status !== 'received' && !po.recvAt) return;
      (po.lines || []).forEach(function (l) {
        var p = SM.prod(l.pid);
        if (!p) return;
        out.push({ p: p, ts: po.recvAt || po.ts, qty: l.qty, cost: l.cost, sup: po.sup, no: po.no });
      });
    });
    out.sort(function (a, b) { return b.ts - a.ts; });
    return out;
  }
  function lotsCard() {
    var rows = lotRows(), val = rows.reduce(function (a, x) { return a + x.qty * x.cost; }, 0);
    var items = {};
    rows.forEach(function (x) { items[x.p.id] = 1; });
    return '<div class="card"><div class="cardhead"><h3>' + A('دفعات لكل صنف', 'Batches per item') + '</h3>' + badge(num(rows.length) + ' ' + A('دفعة', 'batches'), '') + '</div>' +
      '<p class="hint">' + A('كل استلام من مورد بيتسجل كدفعة لوحده بسعرها وتاريخها. تعرف البضاعة اللي عندك جاية من أنهي دفعة وبكام (' + money(val) + ' إجمالي الدفعات).', 'Every supplier receipt is its own batch with its own cost and date, so you know which batch your stock came from and at what price (' + money(val) + ' across all batches).') + '</p>' +
      table([{ h: t('date') }, { h: t('product') }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('سعر الوحدة', 'Unit cost'), c: 'n' }, { h: A('المورد', 'Supplier') }, { h: A('الصلاحية', 'Expiry') }],
        rows.slice(0, 30).map(function (x) {
          return [esc(SM.dtF(x.ts)), '<b>' + pname(x.p) + '</b><div class="sub" dir="ltr">' + esc(x.no) + '</div>', qtyS(x.qty), money(x.cost), esc(supNameOf2(x.sup)), x.p.exp ? '<span class="cd">' + esc(x.p.exp) + '</span>' : '-'];
        }), { empty: A('مفيش دفعات مسجلة — أول استلام من مورد هيظهر هنا', 'No batches yet') }) + '</div>';
  }
  var oldInv10 = V.inventory.render;
  V.inventory.render = function () { return oldInv10.apply(this, arguments) + lotsCard(); };

  /* ================= 114: online orders section filter ================= */
  var DLFILTER = 'all';
  function dlFiltered(rows) {
    if (DLFILTER === 'delivery') return rows.filter(function (x) { return (x.type || 'delivery') === 'delivery'; });
    if (DLFILTER === 'pickup') return rows.filter(function (x) { return x.type === 'pickup'; });
    if (DLFILTER === 'back') return rows.filter(function (x) { return x.status === 'back'; });
    return rows;
  }
  function dlChips() {
    var rows = todayDeliveries();
    var n = function (k) { return k === 'all' ? rows.length : rows.filter(function (x) { return k === 'delivery' ? (x.type || 'delivery') === 'delivery' : k === 'pickup' ? x.type === 'pickup' : x.status === 'back'; }).length; };
    return '<div class="chips scroll" role="group" aria-label="' + esc(A('فلترة الطلبات', 'Filter orders')) + '">' +
      [['all', A('كل الطلبات', 'All orders')], ['delivery', A('توصيل', 'Delivery')], ['pickup', A('استلام', 'Pickup')], ['back', A('مرتجع', 'Returned')]].map(function (c) {
        return '<button type="button" class="chip' + (DLFILTER === c[0] ? ' on' : '') + '" data-x3="dlfilter" data-id="' + c[0] + '">' + esc(c[1]) + ' (' + num(n(c[0])) + ')</button>';
      }).join('') + '</div>';
  }

  /* ================= 127: alert when received goods are close to expiry ================= */
  function nearExpLots(days) {
    var out = [], from = Date.now() - 30 * 86400e3;
    (DB().pos || []).forEach(function (po) {
      if (po.status !== 'received' && !po.recvAt) return;
      var ts = po.recvAt || po.ts;
      if (ts < from) return;
      (po.lines || []).forEach(function (l) {
        var p = SM.prod(l.pid); if (!p || !p.exp) return;
        var d = daysTo(p.exp);
        if (d === null || d > days) return;
        out.push({ p: p, d: d, qty: l.qty, cost: l.cost, no: po.no, sup: po.sup, ts: ts });
      });
    });
    out.sort(function (a, b) { return a.d - b.d; });
    return out;
  }
  function nearExpCard() {
    var rows = nearExpLots(30), val = rows.reduce(function (a, x) { return a + x.qty * x.cost; }, 0);
    var late = rows.filter(function (x) { return x.d <= 7; }).length;
    return '<div class="card"><div class="cardhead"><h3>' + A('تنبيه: بضاعة وصلت قريبة الانتهاء', 'Alert: goods arrived close to expiry') + '</h3>' + (late ? badge(num(late) + ' ' + A('أقل من أسبوع', 'under a week'), 'bad') : badge(num(rows.length) + ' ' + A('صنف', 'items'), 'warn')) + '</div>' +
      '<p class="hint">' + A('أصناف استلمتها من موردين في آخر 30 يوم وصلت وهي قريبة تنتهي. راجعها مع المورد قبل ما تدفع الفاتورة كاملة (' + money(SM.r2(val)) + ' في الخطر).', 'Items received from suppliers in the last 30 days that arrived close to expiry. Take it up with the supplier before paying the invoice in full (' + money(SM.r2(val)) + ' at risk).') + '</p>' +
      table([{ h: A('الفاتورة', 'PO') }, { h: A('المورد', 'Supplier') }, { h: t('product') }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('الصلاحية', 'Expiry') }, { h: A('باقي أيام', 'Days'), c: 'n' }, { h: A('القيمة', 'Value'), c: 'n' }],
        rows.slice(0, 25).map(function (x) {
          return ['<b dir="ltr">' + esc(x.no) + '</b>', esc(supNameOf2(x.sup)), pname(x.p), qtyS(x.qty), '<span class="cd">' + esc(x.p.exp) + '</span>', '<b class="' + (x.d <= 7 ? 'neg' : '') + '" dir="ltr">' + num(x.d) + '</b>', money(SM.r2(x.qty * x.cost))];
        }), { empty: A('مفيش بضاعة وصلت قريبة الانتهاء', 'No goods arrived close to expiry') }) + '</div>';
  }
  var oldPur11 = V.purchases.render;
  V.purchases.render = function () { return oldPur11.apply(this, arguments) + nearExpCard(); };

  /* ================= 99 + 100: font size and night mode ================= */
  (function () {
    var st = document.createElement('style'); st.id = 'x3darkcss';
    st.textContent = 'html.x3dark{--bg:#0e1822;--card:#16232f;--ice:#132030;--ice2:#1b2c3d;--ink:#e9eff7;--ink2:#9db0c4;--hair:#25384a}' +
      'html.x3dark body{background:#0e1822;color:#e9eff7}' +
      'html.x3dark .appbar,html.x3dark .card,html.x3dark .pos-r,html.x3dark .pos-l{background:#16232f;border-color:#25384a}' +
      'html.x3dark .cardhead h3,html.x3dark h1,html.x3dark h2,html.x3dark h3{color:#cfe3ff}' +
      'html.x3dark table th{color:#9db0c4;border-color:#25384a}html.x3dark table td{border-color:#1e2f40}' +
      'html.x3dark input,html.x3dark select,html.x3dark textarea{background:#0f1c27;color:#e9eff7;border-color:#2b4157}' +
      'html.x3dark .tile{background:#1b2c3d;color:#e9eff7;border-color:#25384a}' +
      'html.x3dark .kpi{background:#16232f;border-color:#25384a}' +
      'html.x3dark .hint,html.x3dark .sub{color:#9db0c4}';
    document.head.appendChild(st);
  })();
  function uiApply() {
    var s = DB().settings, z = s.uiFont === 'sm' ? 0.92 : (s.uiFont === 'lg' ? 1.12 : 1);
    document.body.style.zoom = z;
    document.documentElement.classList.toggle('x3dark', !!s.dark);
  }
  function uiCard() {
    var s = DB().settings;
    return '<div class="card"><div class="cardhead"><h3>' + A('شكل الشاشة', 'Screen appearance') + '</h3></div>' +
      '<p class="hint">' + A('كبّر الخط لو الشاشة بعيدة عن عين الكاشير، وشغّل الوضع الليلي لو المحل إضاءته واطية.', 'Make the text bigger if the screen is far from the cashier, and switch on night mode if the shop is dim.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('حجم الخط', 'Text size') + '</span><select id="ui_font">' +
      [['sm', A('صغير', 'Small')], ['md', A('عادي', 'Normal')], ['lg', A('كبير', 'Large')]].map(function (o) { return '<option value="' + o[0] + '"' + ((s.uiFont || 'md') === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('الوضع الليلي', 'Night mode') + '</span><select id="ui_dark">' +
      [['0', A('مقفول', 'Off')], ['1', A('شغال', 'On')]].map(function (o) { return '<option value="' + o[0] + '"' + (!!s.dark === (o[0] === '1') ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn pri" data-x3="uisave">' + t('save') + '</button></div></div>';
  }
  var oldSet12 = V.settings.render;
  V.settings.render = function () { return oldSet12.apply(this, arguments) + uiCard(); };

  /* ================= 44 + 112: hold stock for a customer or an online order ================= */
  function resList() { var d = DB(); d.reserves = d.reserves || []; return d.reserves; }
  function resCard() {
    var rows = resList().filter(function (x) { return x.status === 'held'; }).slice().reverse();
    var units = rows.reduce(function (a, x) { return a + (x.qty || 0); }, 0);
    var custs = DB().customers.slice(0, 60), prods = DB().products.filter(function (p) { return p.active !== false; });
    var orders = todayDeliveries().filter(function (x) { return x.status !== 'back'; });
    return '<div class="card"><div class="cardhead"><h3>' + A('حجز بضاعة لعميل أو طلب', 'Hold stock for a customer or order') + '</h3>' + badge(num(rows.length) + ' ' + A('حجز', 'holds'), rows.length ? 'warn' : '') + '</div>' +
      '<p class="hint">' + A('لما عميل يحجز صنف أو يطلب أونلاين، احجزه هنا عشان الرف ما يبيعهوش لحد تاني. اللي محجوز مبيتحركش من المخزون لحد ما يتم البيع أو يتلغي.', 'When a customer reserves an item or orders online, hold it here so the shelf does not sell it to someone else. A hold is released when it is sold or cancelled.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('العميل', 'Customer') + '</span><select id="rs_c"><option value="">' + A('بدون عميل', 'no customer') + '</option>' + custs.map(function (c) { return '<option value="' + c.id + '">' + esc(L(c.name)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('الطلب الأونلاين', 'Online order') + '</span><select id="rs_o"><option value="">' + A('مش طلب أونلاين', 'not an online order') + '</option>' + orders.map(function (o) { return '<option value="' + o.id + '">' + esc(o.no) + ' — ' + esc(o.cust) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('الصنف', 'Item') + '</span><select id="rs_p">' + prods.map(function (p) { return '<option value="' + p.id + '">' + esc(L(p.name)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('الكمية', 'Qty') + '</span><input id="rs_q" type="number" min="0.25" step="0.25" placeholder="1"></label>' +
      '<button class="btn pri" data-x3="resadd">' + ic('plus') + A('احجز', 'Hold') + '</button></div>' +
      '<div class="kpis">' + kpi(A('حجوزات شغالة', 'Active holds'), num(rows.length), num(SM.r3(units)) + ' ' + A('وحدة', 'units')) +
      kpi(A('قيمة المحجوز', 'Held value'), money(SM.r2(rows.reduce(function (a, x) { var p = SM.prod(x.pid); return a + x.qty * (p ? SM.unitPrice(p, '') : 0); }, 0))), '') + '</div>' +
      table([{ h: t('date') }, { h: t('product') }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('لمين', 'For') }, { h: A('الحالة', 'Status') }, { h: '', c: 'act' }],
        rows.map(function (x) {
          var p = SM.prod(x.pid), c = x.cust ? SM.find('customers', x.cust) : null, o = x.order ? dList().filter(function (y) { return y.id === x.order; })[0] : null;
          var who = o ? A('طلب ', 'order ') + o.no : (c ? L(c.name) : A('بدون عميل', 'no customer'));
          return [esc(SM.dtF(x.ts)), p ? pname(p) : '-', qtyS(x.qty), esc(who), badge(A('محجوز', 'held'), 'warn'),
            '<button class="btn ghost sm" data-x3="resdone" data-id="' + x.id + '">' + A('تم البيع', 'Sold') + '</button>' +
            '<button class="btn ghost sm" data-x3="rescancel" data-id="' + x.id + '">' + A('إلغاء', 'Cancel') + '</button>'];
        }), { empty: A('مفيش حجوزات شغالة', 'No active holds') }) + '</div>';
  }
  function resAdd() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.value : ''; };
    var pid = g('rs_p'), q = X.readNum(document.getElementById('rs_q'));
    if (!pid || !(q > 0)) { toast(A('اختار صنف واكتب كمية', 'Pick an item and a quantity'), 'warn'); return; }
    var d = DB(); d.seq.rs = (d.seq.rs || 0) + 1;
    resList().push({ id: 'rs' + d.seq.rs, ts: Date.now(), pid: pid, qty: q, cust: g('rs_c'), order: g('rs_o'), status: 'held' });
    SM.save(); toast(A('اتحجز', 'Held'), 'ok'); rerender();
  }
  function resSet(id, st) {
    var r = resList().filter(function (x) { return x.id === id; })[0]; if (!r) return;
    r.status = st; r.closedAt = Date.now(); SM.save(); toast(A(st === 'sold' ? 'اتسجل البيع' : 'اتلغى الحجز', st === 'sold' ? 'Marked sold' : 'Hold cancelled'), 'ok'); rerender();
  }
  var oldSales13 = V.sales.render;
  V.sales.render = function () { return oldSales13.apply(this, arguments) + resCard(); };

  /* ================= 51: weekly order draft from low stock ================= */
  function lowBySup() {
    var low = DB().products.filter(function (p) { return p.active !== false && SM.isLow(p); });
    var by = {}, order = [];
    low.forEach(function (p) {
      var s = p.sup || '';
      if (!by[s]) { by[s] = []; order.push(s); }
      var st = SM.stockTotal(p.id), mn = p.min || DB().settings.lowDefault || 10;
      var sug = Math.max(1, Math.ceil((mn * 2 - st) / Math.max(1, p.pack || 1)) * Math.max(1, p.pack || 1));
      by[s].push({ p: p, st: st, mn: mn, sug: sug });
    });
    return order.map(function (k) { return { sup: k, items: by[k] }; });
  }
  function draftCard() {
    var g = lowBySup(), n = g.reduce(function (a, x) { return a + x.items.length; }, 0);
    var val = 0;
    g.forEach(function (x) { x.items.forEach(function (it) { val += it.sug * (it.p.cost || 0); }); });
    return '<div class="card"><div class="cardhead"><h3>' + A('مسودة طلب أسبوعي', 'Weekly order draft') + '</h3>' + badge(num(n) + ' ' + A('صنف ناقص', 'low items'), n ? 'warn' : 'ok') + '</div>' +
      '<p class="hint">' + A('كل الأصناف اللي تحت الحد، مجموعة على المورد، بكمية مقترحة توصل لضعف الحد. اطبعها كمسودة أمر شراء (' + money(SM.r2(val)) + ' تقديري).', 'Every item below its minimum, grouped by supplier, with a suggested quantity that refills to twice the minimum. Print it as a purchase-order draft (' + money(SM.r2(val)) + ' estimated).') + '</p>' +
      '<div class="inrow"><button class="btn pri" data-x3="podraft">' + ic('print') + A('اطبع المسودة', 'Print draft') + '</button></div>' +
      table([{ h: A('المورد', 'Supplier') }, { h: t('product') }, { h: A('المخزون', 'Stock'), c: 'n' }, { h: A('الحد', 'Min'), c: 'n' }, { h: A('الكمية المقترحة', 'Suggested'), c: 'n' }, { h: A('التكلفة', 'Cost'), c: 'n' }],
        [].concat.apply([], g.map(function (x) {
          return x.items.map(function (it) { return [esc(supNameOf2(x.sup)), pname(it.p), num(SM.r3(it.st)), num(it.mn), '<b>' + num(it.sug) + '</b>', money(SM.r2(it.sug * (it.p.cost || 0)))]; });
        })), { empty: A('مفيش أصناف ناقصة — المخزون تمام', 'Nothing low - stock is fine') }) + '</div>';
  }
  function printDraft() {
    var g = lowBySup();
    X.pfOpen(A('مسودة طلب أسبوعي', 'Weekly order draft'), function () {
      return '<h2 style="margin:0 0 4px">' + A('مسودة طلب أسبوعي', 'Weekly order draft') + '</h2>' +
        '<div style="color:#555;font-size:12px;margin-bottom:10px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        g.map(function (x) {
          return '<div style="margin-top:10px"><div style="font-weight:800;font-size:13px">' + esc(supNameOf2(x.sup)) + '</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
            [t('product'), A('المخزون', 'Stock'), A('الحد', 'Min'), A('الكمية', 'Qty'), A('سعر', 'Cost')].map(function (h) { return '<th style="text-align:start;border-bottom:1px solid #ccc;padding:3px">' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + x.items.map(function (it) {
              return '<tr>' + [pname(it.p), num(SM.r3(it.st)), num(it.mn), num(it.sug), money(it.p.cost || 0)].map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:3px">' + c + '</td>'; }).join('') + '</tr>';
            }).join('') + '</tbody></table></div>';
        }).join('') +
        '<div style="margin-top:16px;font-size:13px">' + A('توقيع المسؤول', 'Approved by') + ': ______________</div>';
    }, { start: 'a4' });
  }

  /* ================= 52 + 55: match the supplier invoice, with a supplier discount ================= */
  function poList() { return (DB().pos || []).slice().reverse().slice(0, 12); }
  function matchCard() {
    var rows = poList(), bad = rows.filter(function (o) { return o.matchDiff != null && Math.abs(o.matchDiff) > 0.5; }).length;
    return '<div class="card"><div class="cardhead"><h3>' + A('مطابقة فاتورة المورد + خصمه', 'Supplier invoice match + discount') + '</h3>' + (bad ? badge(num(bad) + ' ' + A('فرق', 'mismatch'), 'bad') : badge(A('مطابق', 'matched'), 'ok')) + '</div>' +
      '<p class="hint">' + A('اكتب مبلغ الفاتورة اللي المورد باعتها والخصم اللي اداهولك، والنظام يقارنها بأمر الشراء ويطلع الفرق.', 'Enter the invoice amount the supplier sent and any discount they gave, and the system compares it with the purchase order.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('أمر الشراء', 'Purchase order') + '</span><select id="pm_po">' + rows.map(function (o) { return '<option value="' + o.id + '">' + esc(o.no) + ' — ' + esc(supNameOf2(o.sup)) + ' — ' + money(o.total) + '</option>'; }).join('') + '</select></label>' +
      '<label class="fld"><span>' + A('مبلغ الفاتورة', 'Invoice amount') + '</span><input id="pm_amt" type="number" min="0" step="0.5"></label>' +
      '<label class="fld"><span>' + A('خصم المورد %', 'Supplier discount %') + '</span><input id="pm_disc" type="number" min="0" max="100" step="0.5" value="0"></label>' +
      '<button class="btn pri" data-x3="pomatch">' + A('طابق', 'Match') + '</button></div>' +
      '<div id="pm_res" class="hint"></div>' +
      table([{ h: A('أمر الشراء', 'PO') }, { h: A('المورد', 'Supplier') }, { h: A('قيمة الأمر', 'PO total'), c: 'n' }, { h: A('خصم', 'Disc'), c: 'n' }, { h: A('الفاتورة', 'Invoice'), c: 'n' }, { h: A('الفرق', 'Diff'), c: 'n' }, { h: A('الحالة', 'Status') }],
        rows.map(function (o) {
          var d = o.matchDiff;
          return ['<b dir="ltr">' + esc(o.no) + '</b>', esc(supNameOf2(o.sup)), money(o.total), o.disc ? pct(o.disc) : '-',
            o.invoiceAmt != null ? money(o.invoiceAmt) : '-',
            d != null ? '<b class="' + (Math.abs(d) > 0.5 ? 'neg' : 'pos') + '">' + (d > 0 ? '+' : '') + money(d) + '</b>' : '-',
            d == null ? badge(A('لسه', 'pending'), 'warn') : (Math.abs(d) > 0.5 ? badge(A('فرق', 'mismatch'), 'bad') : badge(A('مطابق', 'matched'), 'ok'))];
        }), { empty: A('مفيش أوامر شراء', 'No purchase orders') }) + '</div>';
  }
  function poMatch() {
    var sel = document.getElementById('pm_po'), amtEl = document.getElementById('pm_amt'), dEl = document.getElementById('pm_disc');
    if (!sel) return;
    var po = (DB().pos || []).filter(function (o) { return o.id === sel.value; })[0];
    if (!po) return;
    var amt = X.readNum(amtEl), disc = X.readNum(dEl);
    if (!(amt > 0)) { toast(A('اكتب مبلغ الفاتورة', 'Enter the invoice amount'), 'warn'); return; }
    po.disc = Math.max(0, Math.min(100, disc || 0));
    po.invoiceAmt = SM.r2(amt);
    po.matchDiff = SM.r2(amt - po.total * (1 - po.disc / 100));
    SM.save();
    var box = document.getElementById('pm_res');
    if (box) box.innerHTML = esc(po.no) + ': ' + A('المتوقع', 'expected') + ' ' + money(SM.r2(po.total * (1 - po.disc / 100))) + ' · ' + A('الفاتورة', 'invoice') + ' ' + money(po.invoiceAmt) + ' · ' + A('الفرق', 'difference') + ' <b>' + money(po.matchDiff) + '</b>';
    toast(t('saved'), 'ok');
    rerender();
  }

  /* ================= 54: supplier payment schedule ================= */
  function dueCard() {
    var rows = (DB().pos || []).filter(function (o) { return (o.status === 'received' || o.recvAt) && !o.paidFull; }).slice().sort(function (a, b) { return (a.due || 9e15) - (b.due || 9e15); });
    var overdue = rows.filter(function (o) { return o.due && new Date(o.due + 'T23:59:59').getTime() < Date.now(); });
    var due = rows.reduce(function (a, o) { return a + (o.total || 0) - (o.paid || 0); }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('جدول استحقاقات الموردين', 'Supplier payment schedule') + '</h3>' + (overdue.length ? badge(num(overdue.length) + ' ' + A('متأخر', 'overdue'), 'bad') : badge(money(SM.r2(due)), 'warn')) + '</div>' +
      '<p class="hint">' + A('كل أمر شراء مستلم ومعاه تاريخ استحقاق. اللي عدّى تاريخه بيظهر بالأحمر عشان تدفعه أو تكلم المورد.', 'Every received purchase order with its due date. Anything past due shows in red so you can pay it or call the supplier.') + '</p>' +
      table([{ h: A('أمر الشراء', 'PO') }, { h: A('المورد', 'Supplier') }, { h: A('المستحق', 'Due'), c: 'n' }, { h: A('تاريخ الاستحقاق', 'Due date') }, { h: A('الحالة', 'Status') }],
        rows.slice(0, 25).map(function (o) {
          var late = o.due && new Date(o.due + 'T23:59:59').getTime() < Date.now();
          return ['<b dir="ltr">' + esc(o.no) + '</b>', esc(supNameOf2(o.sup)), money(SM.r2((o.total || 0) - (o.paid || 0))),
            '<input type="date" value="' + esc(o.due || '') + '" data-x3d="' + esc(o.id) + '"> <button class="btn ghost sm" data-x3="podue" data-id="' + esc(o.id) + '">' + t('save') + '</button>',
            late ? badge(A('متأخر', 'overdue'), 'bad') : (o.due ? badge(A('مجدول', 'scheduled'), 'ok') : badge(A('من غير تاريخ', 'no date'), 'warn'))];
        }), { empty: A('مفيش مستحقات', 'Nothing outstanding') }) + '</div>';
  }
  function poDue(id) {
    var po = (DB().pos || []).filter(function (o) { return o.id === id; })[0];
    var el = document.querySelector('[data-x3d="' + id + '"]');
    if (!po || !el) return;
    po.due = el.value || ''; SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  var oldPur14 = V.purchases.render;
  V.purchases.render = function () { return oldPur14.apply(this, arguments) + draftCard() + matchCard() + dueCard() + transitCard(); };
  var oldStaff3 = V.staff.render;
  V.staff.render = function () { return oldStaff3.apply(this, arguments) + commCard() + perfCard() + loginCard() + staffBranchCard(); };
  var oldShifts3 = V.shifts.render;
  V.shifts.render = function () { return oldShifts3.apply(this, arguments) + targetCard() + speedCard() + attendCard() + rosterCard() + noteCard(); };

  /* ================= 129 + 131: return policy on the receipt, no-receipt returns ================= */
  function retCfg() {
    var s = DB().settings;
    if (s.retDays == null) s.retDays = 14;
    if (s.retNote == null) s.retNote = '';
    if (s.noRecBlock == null) s.noRecBlock = true;
    return s;
  }
  function policyLine() {
    var s = retCfg(), days = Math.max(0, Math.round(s.retDays || 0)), note = (s.retNote || '').trim();
    if (!days && !note) return '';
    var l1 = days ? A('الاسترجاع خلال ' + num(days) + ' يوم بالإيصال فقط والصنف بحالته.', 'Returns within ' + num(days) + ' days with this receipt only, item in its original condition.') : '';
    return l1 + (note ? (l1 ? ' — ' : '') + note : '');
  }
  function policyCard() {
    var s = retCfg();
    return '<div class="card"><div class="cardhead"><h3>' + A('سياسة الاسترجاع', 'Return policy') + '</h3>' + badge(s.retDays ? num(s.retDays) + ' ' + A('يوم', 'days') : A('مقفول', 'off'), s.retDays ? 'ok' : 'warn') + '</div>' +
      '<p class="hint">' + A('اللي تكتبه هنا بيتطبع تحت كل إيصال وفي معاينة طباعة الفاتورة.', 'What you write here prints under every receipt and on the invoice print preview.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('خلال كام يوم', 'Within days') + '</span><input id="rp_days" type="number" min="0" max="90" value="' + (s.retDays || 0) + '"></label>' +
      '<label class="fld"><span>' + A('شروط إضافية', 'Extra conditions') + '</span><input id="rp_note" maxlength="120" value="' + esc(s.retNote || '') + '" placeholder="' + esc(A('مثال: المنتجات المبردة غير قابلة للاسترجاع', 'e.g. chilled goods excluded')) + '"></label>' +
      '<button class="btn pri" data-x3="polsave">' + t('save') + '</button></div>' +
      '<label class="chk"><input type="checkbox" id="rp_block" ' + (s.noRecBlock ? 'checked' : '') + '> ' + A('امنع الاسترجاع بدون إيصال إلا بموافقة المدير', 'Block no-receipt returns unless a manager approves') + '</label>' +
      '<p class="hint">' + A('كل استرجاع بدون إيصال بيتسجل باسم الموظف والمدير اللي وافق.', 'Every no-receipt return is logged with the cashier and the manager who approved it.') + '</p></div>';
  }
  function policySave() {
    var s = retCfg();
    s.retDays = Math.max(0, Math.min(90, Math.round(X.readNum(document.getElementById('rp_days')))));
    s.retNote = (document.getElementById('rp_note').value || '').trim().slice(0, 120);
    var b = document.getElementById('rp_block');
    s.noRecBlock = b ? !!b.checked : true;
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  /* the receipt itself is built inside app.js, so the policy line is appended to the
     preview document after it renders (and re-added when the paper size or language changes) */
  var polObs = new MutationObserver(function () {
    try {
      var st = window.SM_print && window.SM_print.state();
      if (!st || !st.title) return;
      var line = policyLine(); if (!line) return;
      var isSale = (DB().sales || []).some(function (x) { return x.no === st.title; });
      if (!isSale) return;
      var doc = document.getElementById('pfDoc');
      if (!doc || doc.querySelector('#x3_pol')) return;
      var d = document.createElement('div');
      d.id = 'x3_pol'; d.className = 'dfoot';
      d.style.cssText = 'border-top:1px dashed #bbb;margin-top:6px;padding-top:4px;font-size:11px';
      d.textContent = line;
      doc.appendChild(d);
    } catch (e) {}
  });
  polObs.observe(document.body, { childList: true, subtree: true });

  /* ================= 130: swap one item for another ================= */
  function prodOpts(sel) {
    return (DB().products || []).filter(function (p) { return p.active !== false; }).map(function (p) {
      return '<option value="' + esc(p.id) + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(L(p.name)) + ' — ' + money(p.price) + '</option>';
    }).join('');
  }
  function excCard() {
    var rows = (DB().exchanges || []).slice().reverse().slice(0, 8);
    return '<div class="card"><div class="cardhead"><h3>' + A('استبدال صنف بصنف', 'Swap one item for another') + '</h3>' + badge(A('يحسب الفرق', 'works out the difference'), 'ok') + '</div>' +
      '<p class="hint">' + A('العميل رجّع صنف وواخد غيره. اكتب الاتنين والكميات، والنظام يحسب الفرق: العميل يدفع ولا يسترد.', 'The customer brings one item back and takes another. Enter both and the system works out the difference: the customer pays or gets a refund.') + '</p>' +
      '<div class="inrow">' +
      '<label class="fld"><span>' + A('الصنف الراجع', 'Item returned') + '</span><select id="ex_out">' + prodOpts() + '</select></label>' +
      '<label class="fld"><span>' + A('كمية الراجع', 'Qty back') + '</span><input id="ex_oq" type="number" min="0" step="0.001" value="1"></label>' +
      '<label class="fld"><span>' + A('الصنف الجديد', 'New item') + '</span><select id="ex_in">' + prodOpts() + '</select></label>' +
      '<label class="fld"><span>' + A('كمية الجديد', 'Qty out') + '</span><input id="ex_iq" type="number" min="0" step="0.001" value="1"></label>' +
      '<button class="btn pri" data-x3="excgo">' + A('نفّذ الاستبدال', 'Do the swap') + '</button></div>' +
      '<div id="ex_res" class="hint"></div>' +
      table([{ h: A('رقم', 'No') }, { h: A('التاريخ', 'Date') }, { h: A('رجع', 'Returned') }, { h: A('اتاخد', 'Taken') }, { h: A('الفرق', 'Diff'), c: 'n' }, { h: '', c: 'act' }],
        rows.map(function (x) {
          return ['<b class="ltr">' + esc(x.no) + '</b>', dts(x.ts), esc(x.outName) + ' × ' + qtyS(x.outQty), esc(x.inName) + ' × ' + qtyS(x.inQty),
            '<b class="' + (x.diff >= 0 ? 'pos' : 'neg') + '">' + (x.diff >= 0 ? A('يدفع ', 'pays ') : A('استرداد ', 'refund ')) + money(Math.abs(x.diff)) + '</b>',
            '<button class="btn ghost sm" data-x3="excprint" data-id="' + esc(x.id) + '">' + A('اطبع', 'Print') + '</button>'];
        }), { empty: A('مفيش استبدالات', 'No swaps yet') }) + '</div>';
  }
  function excGo() {
    var a = SM.prod(document.getElementById('ex_out').value), b = SM.prod(document.getElementById('ex_in').value);
    var oq = X.readNum(document.getElementById('ex_oq')), iq = X.readNum(document.getElementById('ex_iq'));
    if (!a || !b) return;
    if (!(oq > 0) || !(iq > 0)) { toast(A('اكتب الكميات', 'Enter the quantities'), 'warn'); return; }
    var oTot = SM.r2(a.price * oq), iTot = SM.r2(b.price * iq), diff = SM.r2(iTot - oTot);
    DB().seq = DB().seq || {}; DB().seq.exc = (DB().seq.exc || 0) + 1;
    var x = { id: SM.id('x', 'exc'), no: 'EXC-' + String(DB().seq.exc).padStart(3, '0'), ts: Date.now(),
      outPid: a.id, outName: L(a.name), outQty: oq, outAmt: oTot, inPid: b.id, inName: L(b.name), inQty: iq, inAmt: iTot, diff: diff };
    (DB().exchanges = DB().exchanges || []).push(x);
    SM.move(a.id, 'floor', oq, 'return', x.no, '');
    SM.move(b.id, 'floor', -iq, 'exchange', x.no, '');
    SM.audit('exchange', x.no + ' · ' + L(a.name) + ' × ' + qtyS(oq) + ' → ' + L(b.name) + ' × ' + qtyS(iq) + ' · ' + SM.moneyTxt(Math.abs(diff)) + ' ' + (diff >= 0 ? 'pay' : 'refund'));
    SM.save();
    var box = document.getElementById('ex_res');
    if (box) box.innerHTML = A('الفرق ', 'Difference ') + '<b>' + money(Math.abs(diff)) + '</b> — ' + (diff >= 0 ? A('العميل يدفع', 'customer pays') : A('استرداد للعميل', 'refund to the customer'));
    toast(A('تم الاستبدال ', 'Swap done ') + x.no, 'ok');
    rerender();
  }
  function excPrint(id) {
    var x = (DB().exchanges || []).filter(function (y) { return y.id === id; })[0]; if (!x) return;
    X.pfOpen(A('إيصال استبدال ', 'Exchange slip ') + x.no, function () {
      var rows = [[esc(x.outName), qtyS(x.outQty), money(x.outAmt)], [esc(x.inName), qtyS(x.inQty), money(x.inAmt)]];
      return '<h2 style="margin:0 0 4px">' + esc(A('إيصال استبدال', 'Exchange slip')) + ' — ' + esc(x.no) + '</h2>' +
        '<div style="color:#555;font-size:12px;margin-bottom:8px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(x.ts)) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' +
        [A('الصنف', 'Item'), A('الكمية', 'Qty'), A('القيمة', 'Value')].map(function (h) { return '<th style="text-align:start;border-bottom:1px solid #ccc;padding:3px">' + esc(h) + '</th>'; }).join('') +
        '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td style="border-bottom:1px solid #eee;padding:3px">' + c + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>' +
        '<div style="margin-top:10px;font-size:13px;font-weight:700">' + (x.diff >= 0 ? esc(A('العميل يدفع ', 'Customer pays ')) : esc(A('استرداد للعميل ', 'Refund to customer '))) + money(Math.abs(x.diff)) + '</div>' +
        '<div style="margin-top:14px;font-size:12px">' + esc(A('توقيع الموظف', 'Staff')) + ': __________ &nbsp;&nbsp; ' + esc(A('توقيع العميل', 'Customer')) + ': __________</div>';
    });
  }

  /* ================= 131: no-receipt return, with manager approval and a log ================= */
  function mgrAsk(title, onOk) {
    var mgrs = SM.managers();
    if (!mgrs.length) { if (SM.isOwner()) { onOk(SM.staff()); return; } toast(A('مفيش مدير متسجل', 'No manager on the staff list'), 'warn'); return; }
    X.modal({ title: title, body: '<p class="hint">' + A('كود المدير مطلوب للموافقة', 'A manager code is needed to approve') + '</p>' +
        X.field(A('كود المدير', 'Manager code'), '<input id="x3mp" type="password" inputmode="numeric" maxlength="6" class="ltr" autocomplete="off">') +
        '<div class="formerr" id="x3me" role="alert"></div>',
      foot: [{ label: t('enter'), cls: 'pri', fn: go }, { label: t('cancel'), cls: 'ghost', fn: function () { closeModal(); } }],
      onOpen: function (el) { var i = document.getElementById('x3mp'); if (i) i.focus(); } });
    function go() {
      var s = SM.managerPin(document.getElementById('x3mp') ? document.getElementById('x3mp').value : '');
      if (!s) { var e2 = document.getElementById('x3me'); if (e2) e2.textContent = A('الكود غلط', 'Wrong code'); var i2 = document.getElementById('x3mp'); if (i2) { i2.value = ''; i2.focus(); } return; }
      closeModal();
      onOk(s);
    }
  }
  function nrCard() {
    var s = retCfg(), rows = (DB().noRecExc || []).slice().reverse().slice(0, 8);
    return '<div class="card"><div class="cardhead"><h3>' + A('استرجاع بدون إيصال', 'No-receipt return') + '</h3>' + (s.noRecBlock ? badge(A('موافقة المدير مطلوبة', 'manager approval required'), 'warn') : badge(A('مسموح', 'allowed'), 'ok')) + '</div>' +
      '<p class="hint">' + A('لو العميل مش معاه إيصال. مع الإعداد المقفول لازم مدير يوافق، وكل حالة بتتسجل تحت.', 'For a customer without the receipt. With the setting locked a manager must approve, and every case is logged below.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('الصنف', 'Item') + '</span><select id="nr_p">' + prodOpts() + '</select></label>' +
      '<label class="fld"><span>' + A('الكمية', 'Qty') + '</span><input id="nr_q" type="number" min="0" step="0.001" value="1"></label>' +
      '<label class="fld"><span>' + A('السبب', 'Reason') + '</span><select id="nr_w">' + X.opts([['wrong', A('صنف غلط', 'wrong item')], ['damaged', A('تالف', 'damaged')], ['changed', A('غيّر رأيه', 'changed mind')], ['other', A('تاني', 'other')]]) + '</select></label>' +
      '<button class="btn ghost" data-x3="nrgo">' + A('سجّل الاسترجاع', 'Record the return') + '</button></div>' +
      table([{ h: A('التاريخ', 'Date') }, { h: A('الصنف', 'Item') }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('القيمة', 'Value'), c: 'n' }, { h: A('الموظف', 'Cashier') }, { h: A('وافق', 'Approved by') }],
        rows.map(function (r) { return [dts(r.ts), esc(r.name), qtyS(r.qty), money(r.amt), esc(r.cashier), esc(r.mgr)]; }),
        { empty: A('مفيش استرجاع بدون إيصال', 'No no-receipt returns') }) + '</div>';
  }
  function nrGo() {
    var p = SM.prod(document.getElementById('nr_p').value), q = X.readNum(document.getElementById('nr_q'));
    var why = document.getElementById('nr_w').value;
    if (!p || !(q > 0)) { toast(A('اختار صنف وكمية', 'Pick an item and a quantity'), 'warn'); return; }
    var amt = SM.r2(p.price * q);
    var run = function (mgr) {
      var rec = { id: SM.id('nr', 'nret'), ts: Date.now(), pid: p.id, name: L(p.name), qty: q, amt: amt, why: why, cashier: L(SM.staff().name), mgr: mgr ? L(mgr.name) : '-' };
      (DB().noRecExc = DB().noRecExc || []).push(rec);
      SM.move(p.id, 'floor', q, 'return', 'NORET', '');
      SM.audit('return_no_receipt', L(p.name) + ' × ' + qtyS(q) + ' · ' + SM.moneyTxt(amt) + ' · ' + why + ' · ' + (mgr ? L(mgr.name) : '-'));
      SM.save(); toast(A('اتسجل ', 'Logged ') + money(amt), 'ok'); rerender();
    };
    if (retCfg().noRecBlock) mgrAsk(A('استرجاع بدون إيصال', 'No-receipt return'), run); else run(null);
  }

  /* ================= 53: goods in transit ================= */
  function dayStart() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); }
  function etaLate(o) { if (!o.eta) return null; var d = new Date(o.eta + 'T23:59:59').getTime(); return d < Date.now() ? Math.ceil((Date.now() - d) / 86400e3) : 0; }
  function transitCard() {
    var rows = (DB().pos || []).filter(function (o) { return o.status !== 'received'; }).sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });
    var val = rows.reduce(function (a, o) { return a + (o.total || 0); }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('بضاعة في الطريق', 'Goods in transit') + '</h3>' + (rows.length ? badge(num(rows.length) + ' · ' + money(SM.r2(val)), 'warn') : badge(A('مفيش', 'none'), 'ok')) + '</div>' +
      '<p class="hint">' + A('كل أمر شراء اتطلب ولسه ماوصلش. حدد يوم الاستلام المتوقع والنظام ينبهك لو عدّى.', 'Every purchase order placed and not yet received. Set the expected day and the system flags anything past it.') + '</p>' +
      table([{ h: A('أمر الشراء', 'PO') }, { h: A('المورد', 'Supplier') }, { h: A('القيمة', 'Value'), c: 'n' }, { h: A('اتطلب', 'Ordered') }, { h: A('الاستلام المتوقع', 'Expected') }, { h: A('الحالة', 'Status') }],
        rows.map(function (o) {
          var late = etaLate(o);
          return ['<b class="ltr">' + esc(o.no) + '</b>', esc(supNameOf2(o.sup)), money(o.total || 0), dts(o.ts),
            '<input type="date" value="' + esc(o.eta || '') + '" data-x3e="' + esc(o.id) + '"> <button class="btn ghost sm" data-x3="poeta" data-id="' + esc(o.id) + '">' + t('save') + '</button>',
            late === null ? badge(A('من غير تاريخ', 'no date'), 'warn') : (late ? badge(num(late) + ' ' + A('يوم متأخر', 'days late'), 'bad') : badge(A('في الميعاد', 'on time'), 'ok'))];
        }), { empty: A('كل الأوامر وصلت', 'Everything has arrived') }) + '</div>';
  }
  function poEta(id) {
    var po = (DB().pos || []).filter(function (o) { return o.id === id; })[0];
    var el = document.querySelector('[data-x3e="' + id + '"]');
    if (!po || !el) return;
    po.eta = el.value || ''; SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 134: commission on sales ================= */
  function commCard() {
    var m0 = monthStart();
    var rows = (DB().staff || []).filter(function (s) { return s.active !== false; }).map(function (s) {
      var full = (s.name || []).join(',');
      var tot = (DB().sales || []).reduce(function (a, x) { var c = x.cashier || ''; var mine = c === L(s.name) || c === full || c.indexOf(L(s.name)) >= 0; return a + (x.status === 'void' ? 0 : (x.ts >= m0 && mine ? x.total : 0)); }, 0);
      var rate = s.comm || 0;
      return { s: s, tot: SM.r2(tot), rate: rate, comm: SM.r2(tot * rate / 100) };
    }).sort(function (a, b) { return b.comm - a.comm; });
    var totC = rows.reduce(function (a, r) { return a + r.comm; }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('عمولة على المبيعات', 'Commission on sales') + '</h3>' + badge(money(SM.r2(totC)) + ' ' + A('الشهر ده', 'this month'), 'ok') + '</div>' +
      '<p class="hint">' + A('حدد نسبة لكل موظف، والنظام يحسبها من مبيعاته من أول الشهر.', 'Set a rate per staff member and the system works it out from their sales since the first of the month.') + '</p>' +
      table([{ h: A('الموظف', 'Staff') }, { h: A('النسبة %', 'Rate %') }, { h: A('مبيعاته', 'Their sales'), c: 'n' }, { h: A('العمولة', 'Commission'), c: 'n' }, { h: '', c: 'act' }],
        rows.map(function (r) {
          return [esc(L(r.s.name)) + '<div class="sub">' + esc(L(SM.roleName(r.s.role))) + '</div>',
            '<input class="qty" type="number" min="0" max="20" step="0.5" value="' + r.rate + '" data-x3k="' + esc(r.s.id) + '">',
            money(r.tot), '<b>' + money(r.comm) + '</b>',
            '<button class="btn ghost sm" data-x3="commsave" data-id="' + esc(r.s.id) + '">' + t('save') + '</button>'];
        }), { empty: A('مفيش موظفين', 'No staff') }) + '</div>';
  }
  function commSave(id) {
    var s = SM.staffById(id), el = document.querySelector('[data-x3k="' + id + '"]');
    if (!s || !el) return;
    s.comm = Math.max(0, Math.min(20, X.readNum(el))); SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 135: shift target and bonus ================= */
  function tgtCfg() {
    var s = DB().settings;
    if (s.shiftTarget == null) s.shiftTarget = 5000;
    if (s.shiftBonus == null) s.shiftBonus = 100;
    return s;
  }
  function targetCard() {
    var s = tgtCfg(), d0 = dayStart();
    var today = (DB().sales || []).reduce(function (a, x) { return a + (x.status === 'void' ? 0 : (x.ts >= d0 ? x.total : 0)); }, 0);
    today = SM.r2(today);
    var pctv = s.shiftTarget ? Math.min(100, Math.round(today / s.shiftTarget * 100)) : 0;
    var hit = s.shiftTarget && today >= s.shiftTarget;
    return '<div class="card"><div class="cardhead"><h3>' + A('هدف اليوم والمكافأة', 'Day target and bonus') + '</h3>' + (hit ? badge(A('الهدف اتحقق', 'target hit'), 'ok') : badge(num(pctv) + '%', pctv > 60 ? 'warn' : 'bad')) + '</div>' +
      '<p class="hint">' + A('حدد هدف مبيعات لليوم ومكافأة الفريق لو اتحقق. الشريط بيتحرك مع المبيعات.', 'Set a sales target for the day and a team bonus when it is met. The bar follows the day\'s sales.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('هدف اليوم', 'Day target') + '</span><input id="tg_v" type="number" min="0" step="100" value="' + s.shiftTarget + '"></label>' +
      '<label class="fld"><span>' + A('المكافأة', 'Bonus') + '</span><input id="tg_b" type="number" min="0" step="10" value="' + s.shiftBonus + '"></label>' +
      '<button class="btn pri" data-x3="tgtsave">' + t('save') + '</button></div>' +
      '<div class="bars" role="img" aria-label="' + esc(A('تقدم اليوم', 'progress today')) + '"><div class="bar"><i style="height:' + Math.max(2, pctv) + '%"></i><span>' + esc(A('اليوم', 'Today')) + '</span></div></div>' +
      '<p class="hint">' + A('مبيعات النهارده', 'Sales today') + ': <b>' + money(today) + '</b> ' + A('من', 'of') + ' <b>' + money(s.shiftTarget) + '</b>' +
      (hit ? ' · ' + A('المكافأة المستحقة', 'bonus earned') + ': <b>' + money(s.shiftBonus) + '</b>' : ' · ' + A('ناقص', 'still short') + ' <b>' + money(SM.r2(Math.max(0, s.shiftTarget - today))) + '</b>') + '</p></div>';
  }
  function tgtSave() {
    var s = tgtCfg();
    s.shiftTarget = Math.max(0, X.readNum(document.getElementById('tg_v')));
    s.shiftBonus = Math.max(0, X.readNum(document.getElementById('tg_b')));
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 136: cashier speed ================= */
  function nameHit(c, nm) { var a = L(nm), full = (nm || []).join(','); return c === a || c === full || (c || '').indexOf(a) >= 0; }
  function speedCard() {
    var m0 = monthStart(), by = {};
    (DB().sales || []).forEach(function (s) { if (s.status === 'void' || s.ts < m0) return; var k = s.cashier || '-'; (by[k] = by[k] || []).push(s); });
    var rows = Object.keys(by).map(function (k) {
      var arr = by[k].slice().sort(function (a, b) { return a.ts - b.ts; });
      var gaps = 0, i;
      for (i = 1; i < arr.length; i++) gaps += (arr[i].ts - arr[i - 1].ts);
      var avg = arr.length > 1 ? (gaps / (arr.length - 1)) / 60000 : 0;
      var spanH = arr.length > 1 ? (arr[arr.length - 1].ts - arr[0].ts) / 3600000 : 0;
      return { k: k, n: arr.length, avg: avg, perH: spanH > 0 ? arr.length / spanH : 0, tot: arr.reduce(function (a, x) { return a + x.total; }, 0) };
    }).sort(function (a, b) { return b.perH - a.perH; });
    return '<div class="card"><div class="cardhead"><h3>' + A('سرعة الكاشير', 'Cashier speed') + '</h3>' + badge(rows.length ? num(rows.length) + ' ' + A('كاشير', 'cashiers') : A('مفيش', 'none'), 'ok') + '</div>' +
      '<p class="hint">' + A('متوسط الوقت بين فاتورة والتانية، وعدد الفواتير في الساعة، من أول الشهر.', 'Average time between invoices and invoices per hour, since the first of the month.') + '</p>' +
      table([{ h: A('الكاشير', 'Cashier') }, { h: A('فواتير', 'Invoices'), c: 'n' }, { h: A('متوسط الوقت', 'Avg time'), c: 'n' }, { h: A('في الساعة', 'Per hour'), c: 'n' }, { h: A('إجمالي', 'Total'), c: 'n' }],
        rows.map(function (r) {
          return [esc(r.k), num(r.n), num(Math.round(r.avg)) + ' ' + A('دقيقة', 'min'), num(SM.r2(r.perH)), money(SM.r2(r.tot))];
        }), { empty: A('مفيش فواتير الشهر ده', 'No invoices this month') }) + '</div>';
  }

  /* ================= 137: staff attendance against shift times ================= */
  function attCfg() { var s = DB().settings; if (s.openTime == null) s.openTime = '08:00'; if (s.graceMin == null) s.graceMin = 15; return s; }
  function lateMin(ts, hhmm, grace) {
    var p = String(hhmm || '08:00').split(':');
    var d = new Date(ts), t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), +p[0] || 0, +p[1] || 0, 0).getTime();
    return Math.max(0, Math.round((ts - t0 - grace * 60000) / 60000));
  }
  function attendCard() {
    var s = attCfg();
    var rows = (DB().shifts || []).slice().reverse().slice(0, 10).map(function (sh) {
      var late = lateMin(sh.openedAt, s.openTime, s.graceMin);
      var hrs = sh.closedAt ? SM.r2((sh.closedAt - sh.openedAt) / 3600000) : null;
      return [esc(L(sh.cashier)), SM.dtF(sh.openedAt), sh.closedAt ? SM.dtF(sh.closedAt) : A('لسه فاتح', 'still open'),
        hrs == null ? '-' : num(hrs) + ' ' + A('ساعة', 'h'),
        late ? badge(num(late) + ' ' + A('دقيقة متأخر', 'min late'), 'bad') : badge(A('في الميعاد', 'on time'), 'ok')];
    });
    return '<div class="card"><div class="cardhead"><h3>' + A('حضور الموظفين', 'Staff attendance') + '</h3>' + badge(A('مقارنة بمواعيد العمل', 'against shift times'), 'warn') + '</div>' +
      '<p class="hint">' + A('وقت فتح وقفل كل وردية، وعدد الساعات، والتأخير عن ميعاد الفتح بعد سماح محدد.', 'When each shift opened and closed, hours worked, and how late the opening was past the allowed grace.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('ميعاد الفتح', 'Opening time') + '</span><input id="at_t" type="time" value="' + esc(s.openTime) + '"></label>' +
      '<label class="fld"><span>' + A('سماح بالدقايق', 'Grace minutes') + '</span><input id="at_g" type="number" min="0" max="120" value="' + (s.graceMin || 0) + '"></label>' +
      '<button class="btn pri" data-x3="attsave">' + t('save') + '</button></div>' +
      table([{ h: A('الموظف', 'Staff') }, { h: A('فتح', 'Opened') }, { h: A('قفل', 'Closed') }, { h: A('الساعات', 'Hours'), c: 'n' }, { h: A('الحالة', 'Status') }],
        rows, { empty: A('مفيش ورديات', 'No shifts yet') }) + '</div>';
  }
  function attSave() {
    var s = attCfg();
    s.openTime = (document.getElementById('at_t').value || '08:00');
    s.graceMin = Math.max(0, Math.min(120, X.readNum(document.getElementById('at_g'))));
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 139: per-staff performance ================= */
  var PFSEL = null;
  function perfRows() {
    var m0 = monthStart(), out = [];
    (DB().staff || []).filter(function (s) { return s.active !== false; }).forEach(function (st) {
      var mine = (DB().sales || []).filter(function (x) { return x.ts >= m0 && nameHit(x.cashier, st.name); });
      var live = mine.filter(function (x) { return x.status !== 'void'; });
      var voided = mine.filter(function (x) { return x.status === 'void'; });
      var tot = live.reduce(function (a, x) { return a + x.total; }, 0);
      var disc = live.reduce(function (a, x) { return a + (x.cd || 0); }, 0);
      var rets = (DB().returns || []).filter(function (r) { var sh = SM.find('shifts', r.shift); return sh && r.ts >= m0 && nameHit(sh.cashier, st.name); });
      out.push({ st: st, n: live.length, tot: SM.r2(tot), disc: SM.r2(disc), ret: SM.r2(rets.reduce(function (a, r) { return a + r.refund; }, 0)), voids: voided.length, avg: live.length ? SM.r2(tot / live.length) : 0 });
    });
    return out;
  }
  function perfCard() {
    var rows = perfRows();
    if (!PFSEL && rows.length) PFSEL = rows[0].st.id;
    var one = rows.filter(function (r) { return r.st.id === PFSEL; })[0] || rows[0];
    var sel = '<div class="inrow"><label class="fld"><span>' + A('الموظف', 'Staff') + '</span><select id="pf_s">' +
      rows.map(function (r) { return '<option value="' + esc(r.st.id) + '"' + (one && r.st.id === one.st.id ? ' selected' : '') + '>' + esc(L(r.st.name)) + '</option>'; }).join('') +
      '</select></label><button class="btn pri" data-x3="pfpick">' + A('اعرض', 'Show') + '</button></div>';
    var detail = one ? '<div class="kpis">' + kpi(A('مبيعاته', 'Their sales'), money(one.tot), num(one.n) + ' ' + A('فاتورة', 'invoices')) +
      kpi(A('متوسط الفاتورة', 'Avg basket'), money(one.avg), '') +
      kpi(A('خصومات', 'Discounts'), money(one.disc), '') +
      kpi(A('مرتجعات', 'Returns'), money(one.ret), '') +
      kpi(A('فواتير ملغية', 'Voided'), num(one.voids), '') + '</div>' : '<p class="hint">' + A('مفيش موظفين', 'No staff') + '</p>';
    return '<div class="card"><div class="cardhead"><h3>' + A('أداء الموظف', 'Staff performance') + '</h3>' + badge(A('الشهر ده', 'this month'), 'ok') + '</div>' +
      sel + detail +
      table([{ h: A('الموظف', 'Staff') }, { h: A('مبيعات', 'Sales'), c: 'n' }, { h: A('فواتير', 'Inv'), c: 'n' }, { h: A('متوسط', 'Avg'), c: 'n' }, { h: A('خصومات', 'Disc'), c: 'n' }, { h: A('مرتجعات', 'Returns'), c: 'n' }, { h: A('ملغية', 'Void'), c: 'n' }],
        rows.map(function (r) { return [esc(L(r.st.name)), money(r.tot), num(r.n), money(r.avg), money(r.disc), money(r.ret), num(r.voids)]; }), { empty: A('مفيش موظفين', 'No staff') }) + '</div>';
  }

  /* ================= 138: weekly shift roster ================= */
  var DOW = [['الأحد', 'Sun'], ['الاتنين', 'Mon'], ['التلاتا', 'Tue'], ['الأربعا', 'Wed'], ['الخميس', 'Thu'], ['الجمعة', 'Fri'], ['السبت', 'Sat']];
  function rosCfg() { var st = DB().settings; if (!st.roster) st.roster = {}; return st.roster; }
  function rosterCard() {
    var R = rosCfg(), staff = (DB().staff || []).filter(function (x) { return x.active !== false; });
    var rows = staff.map(function (st) {
      var days = R[st.id] || [];
      var cells = [esc(L(st.name))];
      DOW.forEach(function (d, i) {
        cells.push('<input type="checkbox" data-x3r="' + esc(st.id) + '" data-day="' + i + '" ' + (days.indexOf(i) >= 0 ? 'checked' : '') + ' aria-label="' + esc(A(d[0], d[1])) + '">');
      });
      return cells;
    });
    var cols = [{ h: A('الموظف', 'Staff') }].concat(DOW.map(function (d) { return { h: A(d[0], d[1]) }; }));
    return '<div class="card"><div class="cardhead"><h3>' + A('جدول الورديات الأسبوعي', 'Weekly shift roster') + '</h3>' + badge(A('علم على الأيام', 'tick the days'), 'ok') + '</div>' +
      '<p class="hint">' + A('علم على الأيام اللي كل موظف شغال فيها، احفظ، واطبع الجدول يعلق في المحل.', 'Tick the days each person works, save, and print the sheet for the shop wall.') + '</p>' +
      '<div class="inrow"><button class="btn pri" data-x3="rosave">' + t('save') + '</button><button class="btn ghost" data-x3="roprint">' + A('اطبع الجدول', 'Print roster') + '</button></div>' +
      table(cols, rows, { empty: A('مفيش موظفين', 'No staff'), stack: false }) + '</div>';
  }
  function rosSave() {
    var R = rosCfg(), seen = {};
    [].slice.call(document.querySelectorAll('[data-x3r]')).forEach(function (cb) {
      var id = cb.getAttribute('data-x3r'), d = +cb.getAttribute('data-day');
      if (!seen[id]) { seen[id] = true; R[id] = []; }
      if (cb.checked) R[id].push(d);
    });
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function rosPrint() {
    var R = rosCfg(), staff = (DB().staff || []).filter(function (x) { return x.active !== false; });
    X.pfOpen(A('جدول الورديات', 'Shift roster'), function () {
      return '<h2 style="margin:0 0 4px">' + esc(A('جدول الورديات الأسبوعي', 'Weekly shift roster')) + '</h2>' +
        '<div style="color:#555;font-size:12px;margin-bottom:10px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr><th style="text-align:start;border-bottom:1px solid #ccc;padding:4px">' + esc(A('الموظف', 'Staff')) + '</th>' +
        DOW.map(function (d) { return '<th style="border-bottom:1px solid #ccc;padding:4px">' + esc(A(d[0], d[1])) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        staff.map(function (st) {
          var days = R[st.id] || [];
          return '<tr><td style="border-bottom:1px solid #eee;padding:4px">' + esc(L(st.name)) + '</td>' +
            DOW.map(function (d, i) { return '<td style="border-bottom:1px solid #eee;padding:4px;text-align:center">' + (days.indexOf(i) >= 0 ? '✓' : '') + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table>' +
        '<div style="margin-top:16px;font-size:12px">' + esc(A('توقيع المدير', 'Manager')) + ': ______________</div>';
    });
  }

  /* ================= 60: birthday greeting ================= */
  function bdayCard() {
    var m = new Date().getMonth() + 1;
    var cs = (DB().customers || []).slice();
    var thisM = cs.filter(function (c) { return c.bday && parseInt(String(c.bday).split('-')[0], 10) === m; });
    var withPhone = thisM.filter(function (c) { return c.phone; }).length;
    return '<div class="card"><div class="cardhead"><h3>' + A('تهنئة عيد ميلاد', 'Birthday greeting') + '</h3>' + badge(num(thisM.length) + ' ' + A('الشهر ده', 'this month'), thisM.length ? 'ok' : 'warn') + '</div>' +
      '<p class="hint">' + A('اكتب تاريخ الميلاد (شهر-يوم) لكل عميل، والشهر ده يظهرلك مين عيد ميلاده وتبعتله رسالة واتساب جاهزة.', 'Enter each customer birthday as month-day; this month\'s list appears with a ready WhatsApp greeting.') + '</p>' +
      table([{ h: A('العميل', 'Customer') }, { h: A('الموبايل', 'Phone') }, { h: A('عيد الميلاد', 'Birthday') }, { h: '', c: 'act' }],
        cs.slice(0, 40).map(function (c) {
          return [esc(L(c.name)), '<span class="ltr">' + esc(c.phone || '-') + '</span>',
            '<input class="qty ltr" maxlength="5" placeholder="MM-DD" value="' + esc(c.bday || '') + '" data-x3b="' + esc(c.id) + '">',
            '<button class="btn ghost sm" data-x3="bdsave" data-id="' + esc(c.id) + '">' + t('save') + '</button>' + (c.phone ? ' <button class="btn ghost sm" data-x3="bdwa" data-id="' + esc(c.id) + '">' + A('واتساب', 'WhatsApp') + '</button>' : '')];
        }), { empty: A('مفيش عملاء', 'No customers') }) +
      '<p class="hint">' + A('الشهر ده', 'This month') + ': <b>' + num(thisM.length) + '</b> ' + A('عميل', 'customers') + ' · ' + num(withPhone) + ' ' + A('بموبايل', 'with a phone') + '</p></div>';
  }
  function bdSave(id) {
    var c = SM.find('customers', id), el = document.querySelector('[data-x3b="' + id + '"]');
    if (!c || !el) return;
    var v = (el.value || '').trim().replace(/[^0-9-]/g, '');
    var m = v.match(/^(\d{1,2})-(\d{1,2})$/);
    if (v && (!m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > 31)) { toast(A('اكتب التاريخ شهر-يوم مثال 11-11', 'Use month-day, e.g. 11-11'), 'warn'); return; }
    c.bday = v; SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function bdWa(id) {
    var c = SM.find('customers', id);
    if (!c || !c.phone) { toast(A('مفيش موبايل', 'No phone'), 'warn'); return; }
    var txt = A('كل سنة وأنت طيب يا ' + L(c.name) + '! من ' + L(DB().settings.name) + ' — خصم ١٠٪ على زيارتك الجاية بمناسبة عيد ميلادك.',
      'Happy birthday ' + L(c.name) + '! From ' + L(DB().settings.name) + ' — 10% off your next visit.');
    window.open(X.waHref(txt, c.phone), '_blank');
  }

  /* ================= 46: supplier rating ================= */
  function supRateCard() {
    var rows = (DB().suppliers || []).map(function (sp) {
      var pos = (DB().pos || []).filter(function (o) { return o.sup === sp.id; });
      var rec = pos.filter(function (o) { return o.status === 'received' || o.recvAt; });
      var short = rec.filter(function (o) { return o.partial; }).length;
      var delays = rec.filter(function (o) { return o.eta && o.recvAt; }).map(function (o) { return (o.recvAt - new Date(o.eta + 'T23:59:59').getTime()) / 86400e3; });
      var avg = delays.length ? delays.reduce(function (a, b) { return a + b; }, 0) / delays.length : null;
      var shortPct = rec.length ? Math.round(short / rec.length * 100) : 0;
      return { sp: sp, n: pos.length, rec: rec.length, short: short, shortPct: shortPct, avg: avg };
    }).filter(function (r) { return r.n > 0; }).sort(function (a, b) { return (b.shortPct + (b.avg || 0) * 5) - (a.shortPct + (a.avg || 0) * 5); });
    return '<div class="card"><div class="cardhead"><h3>' + A('تقييم المورد', 'Supplier rating') + '</h3>' + badge(rows.length ? num(rows.length) + ' ' + A('مورد', 'suppliers') : A('مفيش', 'none'), 'ok') + '</div>' +
      '<p class="hint">' + A('نسبة الطلبات اللي وصلت ناقصة، ومتوسط التأخير عن يوم الاستلام المتوقع. اللي فوق أول واحد محتاج كلام.', 'How often an order arrives short, and the average delay past the expected day. The worst is at the top.') + '</p>' +
      table([{ h: A('المورد', 'Supplier') }, { h: A('أوامر', 'Orders'), c: 'n' }, { h: A('مستلم', 'Received'), c: 'n' }, { h: A('ناقص', 'Short'), c: 'n' }, { h: A('نسبة النقص', 'Short %'), c: 'n' }, { h: A('متوسط التأخير', 'Avg delay'), c: 'n' }, { h: A('التقييم', 'Rating') }],
        rows.map(function (r) {
          var score = r.shortPct + (r.avg && r.avg > 0 ? r.avg * 5 : 0);
          var rt = score <= 10 ? badge(A('ممتاز', 'good'), 'ok') : (score <= 25 ? badge(A('متوسط', 'fair'), 'warn') : badge(A('محتاج متابعة', 'needs work'), 'bad'));
          return [esc(supNameOf2(r.sp.id)), num(r.n), num(r.rec), num(r.short), num(r.shortPct) + '%', r.avg == null ? '-' : num(Math.round(r.avg * 10) / 10) + ' ' + A('يوم', 'days'), rt];
        }), { empty: A('مفيش أوامر شراء', 'No purchase orders') }) + '</div>';
  }

  /* ================= 61: customer groups with a discount ================= */
  function groupsCfg() { var st = DB().settings; if (!st.custGroups) st.custGroups = [{ id: 'g1', name: ['جملة', 'Wholesale'], disc: 5 }, { id: 'g2', name: ['توصيل', 'Delivery'], disc: 3 }, { id: 'g3', name: ['جيران', 'Neighbours'], disc: 2 }]; return st.custGroups; }
  function groupName(gid) {
    var g = groupsCfg().filter(function (x) { return x.id === gid; })[0];
    return g ? L(g.name) : '-';
  }
  function groupsCard() {
    var G = groupsCfg(), cs = (DB().customers || []).slice(0, 40);
    var gopts = function (cur) { return X.opts([['', A('بدون مجموعة', 'no group')]].concat(G.map(function (g) { return [g.id, L(g.name) + ' — ' + num(g.disc) + '%']; })), cur || ''); };
    return '<div class="card"><div class="cardhead"><h3>' + A('مجموعات العملاء', 'Customer groups') + '</h3>' + badge(num(G.length) + ' ' + A('مجموعة', 'groups'), 'ok') + '</div>' +
      '<p class="hint">' + A('جملة، توصيل، جيران… حدد خصم لكل مجموعة ووزّع العملاء عليها. الخصم بيظهر للكاشير مع العميل وبيتطبق على الفاتورة.', 'Wholesale, delivery, neighbours… set a discount per group and put customers in it. The discount shows with the customer at the till.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('مجموعة جديدة', 'New group') + '</span><input id="cg_n" maxlength="20" placeholder="' + esc(A('اسم المجموعة', 'group name')) + '"></label>' +
      '<label class="fld"><span>' + A('الخصم %', 'Discount %') + '</span><input id="cg_d" type="number" min="0" max="50" step="0.5" value="0"></label>' +
      '<button class="btn pri" data-x3="cgadd">' + A('أضف', 'Add') + '</button></div>' +
      table([{ h: A('المجموعة', 'Group') }, { h: A('الخصم', 'Discount'), c: 'n' }, { h: A('عملاء', 'Customers'), c: 'n' }, { h: '', c: 'act' }],
        G.map(function (g) {
          var n = (DB().customers || []).filter(function (c) { return c.group === g.id; }).length;
          return [esc(L(g.name)), num(g.disc) + '%', num(n), '<button class="btn ghost sm" data-x3="cgdel" data-id="' + esc(g.id) + '">' + ic('trash') + '</button>'];
        }), { empty: A('مفيش مجموعات', 'No groups') }) +
      table([{ h: A('العميل', 'Customer') }, { h: A('المجموعة', 'Group') }, { h: A('الخصم', 'Discount'), c: 'n' }, { h: '', c: 'act' }],
        cs.map(function (c) {
          var g = G.filter(function (x) { return x.id === c.group; })[0];
          return [esc(L(c.name)), '<select data-x3g="' + esc(c.id) + '">' + gopts(c.group) + '</select>', g ? num(g.disc) + '%' : '-',
            '<button class="btn ghost sm" data-x3="cgsave" data-id="' + esc(c.id) + '">' + t('save') + '</button>'];
        }), { empty: A('مفيش عملاء', 'No customers') }) + '</div>';
  }
  function cgAdd() {
    var G = groupsCfg(), n = (document.getElementById('cg_n').value || '').trim();
    var d = Math.max(0, Math.min(50, X.readNum(document.getElementById('cg_d'))));
    if (!n) { toast(A('اكتب اسم المجموعة', 'Enter a group name'), 'warn'); return; }
    G.push({ id: 'g' + (Date.now() % 100000), name: [n, n], disc: d });
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }
  function cgDel(id) {
    var st = DB().settings;
    st.custGroups = groupsCfg().filter(function (g) { return g.id !== id; });
    (DB().customers || []).forEach(function (c) { if (c.group === id) c.group = ''; });
    SM.save(); rerender();
  }
  function cgSave(id) {
    var c = SM.find('customers', id), el = document.querySelector('[data-x3g="' + id + '"]');
    if (!c || !el) return;
    c.group = el.value || ''; SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 93: staff login log ================= */
  function loginCard() {
    var rows = (DB().audit || []).filter(function (a) { return a.act === 'role' || a.act === 'login'; }).slice(0, 12);
    return '<div class="card"><div class="cardhead"><h3>' + A('سجل دخول الموظفين', 'Staff login log') + '</h3>' + badge(num(rows.length) + ' ' + A('حركة', 'entries'), 'ok') + '</div>' +
      '<p class="hint">' + A('كل تبديل مستخدم على الجهاز بيتسجل هنا: مين، امتى، وبأي صلاحية.', 'Every user switch on this device is logged here: who, when and with which role.') + '</p>' +
      table([{ h: A('الوقت', 'Time') }, { h: A('الموظف', 'Staff') }, { h: A('التفاصيل', 'Detail') }],
        rows.map(function (a) { return [SM.dtF(a.ts), esc(a.who || '-'), esc(a.detail || '')]; }), { empty: A('مفيش حركات', 'No entries') }) + '</div>';
  }

  /* ================= 93: log the sign-in on every app load ================= */
  function logLogin() {
    try {
      if (sessionStorage.getItem('x3_login_logged') === '1') return;
      var me = SM.staff();
      SM.audit('login', L(me.name) + ' · ' + L(SM.roleName(me.role)));
      SM.save();
      sessionStorage.setItem('x3_login_logged', '1');
    } catch (e) {}
  }

  /* ================= 67: movement history for one item ================= */
  var MOVSEL = null;
  function moveCard() {
    var prods = (DB().products || []).filter(function (p) { return p.active !== false; });
    if (!MOVSEL && prods.length) MOVSEL = prods[0].id;
    var p = SM.prod(MOVSEL) || prods[0];
    var rows = (DB().moves || []).filter(function (m) { return m.pid === (p && p.id); }).slice().reverse().slice(0, 30);
    var inQ = 0, outQ = 0;
    rows.forEach(function (m) { if (m.qty > 0) inQ += m.qty; else outQ -= m.qty; });
    var TYPES = { sale: [A('بيع', 'sale'), 'bad'], return: [A('مرتجع', 'return'), 'ok'], void: [A('إلغاء', 'void'), 'warn'], purchase: [A('شراء', 'purchase'), 'ok'], recv: [A('استلام', 'receipt'), 'ok'], waste: [A('تالف', 'waste'), 'bad'], adjust: [A('تسوية', 'adjust'), 'warn'], opening: [A('افتتاحي', 'opening'), 'ok'], exchange: [A('استبدال', 'exchange'), 'warn'], stocktake: [A('جرد', 'stocktake'), 'warn'] };
    return '<div class="card"><div class="cardhead"><h3>' + A('حركة صنف واحد', 'One item\'s movements') + '</h3>' + badge(A('آخر ٣٠ حركة', 'last 30'), 'ok') + '</div>' +
      '<p class="hint">' + A('كل حركة على الصنف: البيع، الاستلام، التالف، التسوية — بالتاريخ والمرجع والرصيد بعدها.', 'Every movement on the item: sales, receipts, waste, adjustments, with date, reference and the balance after.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('الصنف', 'Item') + '</span><select id="mv_p">' +
      prods.map(function (x) { return '<option value="' + esc(x.id) + '"' + (p && x.id === p.id ? ' selected' : '') + '>' + esc(L(x.name)) + '</option>'; }).join('') +
      '</select></label><button class="btn pri" data-x3="mvpick">' + A('اعرض', 'Show') + '</button></div>' +
      '<p class="hint">' + A('داخل', 'In') + ': <b>' + num(SM.r3(inQ)) + '</b> · ' + A('خارج', 'Out') + ': <b>' + num(SM.r3(outQ)) + '</b> · ' + A('الرصيد دلوقتي', 'Balance now') + ': <b>' + num(SM.stockTotal(p ? p.id : '')) + '</b></p>' +
      table([{ h: A('التاريخ', 'Date') }, { h: A('النوع', 'Type') }, { h: A('المكان', 'Place') }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('بعدها', 'After'), c: 'n' }, { h: A('المرجع', 'Reference') }],
        rows.map(function (m) {
          var ty = TYPES[m.type] || [m.type || '-', 'warn'];
          return [SM.dtF(m.ts), badge(ty[0], ty[1]), esc(SM.locName(m.loc)), (m.qty > 0 ? '+' : '') + num(m.qty), num(m.bal), '<span class="ltr">' + esc(m.ref || '-') + '</span>'];
        }), { empty: A('مفيش حركة للصنف ده', 'No movements for this item') }) + '</div>';
  }

  /* ================= 78: note on the shift ================= */
  function noteCard() {
    var sh = SM.openShift();
    var last = (DB().shifts || []).filter(function (x) { return x.closedAt; }).slice(-1)[0];
    var rows = [sh, last].filter(Boolean).map(function (x) {
      var isOpen = !x.closedAt;
      return [ '<b>' + num(x.no) + '</b>', esc(L(x.cashier)), isOpen ? badge(A('مفتوحة', 'open'), 'ok') : badge(A('مقفولة', 'closed'), 'warn'),
        '<input id="sn_' + esc(x.id) + '" maxlength="120" value="' + esc(x.note || '') + '" placeholder="' + esc(A('مثال: خلص اللبن قبل الفجر', 'e.g. milk ran out before dawn')) + '">',
        '<button class="btn ghost sm" data-x3="snsave" data-id="' + esc(x.id) + '">' + t('save') + '</button>' ];
    });
    return '<div class="card"><div class="cardhead"><h3>' + A('ملاحظة على الوردية', 'Note on the shift') + '</h3>' + (sh ? badge(A('الوردية شغالة', 'shift open'), 'ok') : badge(A('مفيش وردية', 'no shift'), 'warn')) + '</div>' +
      '<p class="hint">' + A('أي حاجة لازم اللي بعدك يعرفها: صنف خلص، مشكلة في الماكينة، عميل مستني.', 'Anything the next person must know: an item ran out, a machine problem, a waiting customer.') + '</p>' +
      table([{ h: A('وردية', 'Shift') }, { h: A('الموظف', 'Staff') }, { h: A('الحالة', 'State') }, { h: A('الملاحظة', 'Note') }, { h: '', c: 'act' }],
        rows, { empty: A('مفيش ورديات', 'No shifts yet') }) + '</div>';
  }
  function snSave(id) {
    var sh = SM.find('shifts', id), el = document.getElementById('sn_' + id);
    if (!sh || !el) return;
    sh.note = (el.value || '').slice(0, 120); SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 83: sync status ================= */
  function syncCard() {
    var st = (window.SS && window.SS.status) ? window.SS.status() : null;
    if (!st) return '<div class="card"><div class="cardhead"><h3>' + A('حالة المزامنة', 'Sync status') + '</h3>' + badge(A('مش متاحة', 'not available'), 'warn') + '</div><p class="hint">' + A('موديول المزامنة مش محمّل في النسخة دي.', 'The sync module is not loaded in this build.') + '</p></div>';
    var online = st.online !== false && navigator.onLine !== false;
    var lastP = st.lastPush ? SM.dtF(st.lastPush) : A('لسه', 'never');
    var lastL = st.lastPull ? SM.dtF(st.lastPull) : A('لسه', 'never');
    return '<div class="card"><div class="cardhead"><h3>' + A('حالة المزامنة', 'Sync status') + '</h3>' +
      (st.enabled ? (online ? badge(A('متصل', 'online'), 'ok') : badge(A('من غير نت', 'offline'), 'bad')) : badge(A('المزامنة مقفولة', 'sync off'), 'warn')) + '</div>' +
      '<p class="hint">' + A('المزامنة بتشتغل في الخلفية. لو في تغييرات مستنية أو آخر مرة كانت من زمان، اضغط مزامنة دلوقتي.', 'Sync runs in the background. If changes are waiting or the last run is old, sync now.') + '</p>' +
      '<div class="kpis">' + kpi(A('مستني يطلع', 'Waiting to push'), num(st.pending || 0), st.pending ? A('فيه تغييرات', 'changes pending') : A('كله طالع', 'all pushed')) +
      kpi(A('آخر رفع', 'Last push'), lastP, '') + kpi(A('آخر سحب', 'Last pull'), lastL, '') +
      kpi(A('الجهاز', 'Device'), '<span class="ltr">' + esc(st.device || '-') + '</span>', '') + '</div>' +
      (st.error ? '<p class="hint"><b class="neg">' + esc(st.error) + '</b></p>' : '') +
      '<div class="inrow"><button class="btn pri" data-x3="syncnow">' + A('زامن دلوقتي', 'Sync now') + '</button></div></div>';
  }
  function syncNow() {
    if (!(window.SS && window.SS.flush)) { toast(A('المزامنة مش متاحة', 'Sync is not available'), 'warn'); return; }
    if (!window.SS.status().enabled) { toast(A('المزامنة مقفولة من الإعدادات', 'Sync is turned off in settings'), 'warn'); return; }
    toast(A('بزامن…', 'Syncing…'), 'ok');
    Promise.resolve(window.SS.flush()).then(function () { return window.SS.pull ? window.SS.pull() : null; })
      .then(function () { toast(A('خلصت المزامنة', 'Sync finished'), 'ok'); rerender(); })
      .catch(function () { toast(A('المزامنة فشلت', 'Sync failed'), 'bad'); });
  }

  /* ================= 85: a dated backup kept every day ================= */
  var BK_PRE = 'sahly-bk-';
  function bkKeys() { var out = [], i, k; for (i = 0; i < localStorage.length; i++) { k = localStorage.key(i); if (k && k.indexOf(BK_PRE) === 0) out.push(k); } return out.sort().reverse(); }
  function bkSaveDaily() {
    try {
      var d = new Date();
      var key = BK_PRE + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (localStorage.getItem(key)) return;
      var ks = bkKeys();
      while (ks.length >= 3) { localStorage.removeItem(ks.pop()); ks = bkKeys(); }
      localStorage.setItem(key, JSON.stringify({ ts: Date.now(), db: DB() }));
    } catch (e) {}
  }
  function bkCard() {
    var ks = bkKeys();
    var rows = ks.map(function (k) {
      var raw = localStorage.getItem(k) || '', size = Math.round(raw.length / 1024);
      var at = k.replace(BK_PRE, '');
      return ['<b class="ltr">' + esc(at) + '</b>', num(size) + ' KB',
        '<button class="btn ghost sm" data-x3="bkdl" data-id="' + esc(k) + '">' + ic('download') + A('نزّل', 'Download') + '</button> ' +
        '<button class="btn ghost sm" data-x3="bkrestore" data-id="' + esc(k) + '">' + A('رجّع', 'Restore') + '</button> ' +
        '<button class="btn ghost sm" data-x3="bkdel" data-id="' + esc(k) + '">' + ic('trash') + '</button>'];
    });
    return '<div class="card"><div class="cardhead"><h3>' + A('نسخة احتياطية يومية', 'Daily backup') + '</h3>' + badge(num(ks.length) + ' ' + A('نسخة', 'copies'), ks.length ? 'ok' : 'warn') + '</div>' +
      '<p class="hint">' + A('السيستم بيحفظ نسخة من تلقاء نفسه أول ما تفتحه كل يوم، وبيحتفظ بآخر ٣. تنزّل أي واحدة على جهازك أو ترجعها.', 'The app saves a copy by itself the first time it opens each day and keeps the last three. Download any of them or restore one.') + '</p>' +
      '<div class="inrow"><button class="btn pri" data-x3="bknew">' + A('خد نسخة دلوقتي', 'Back up now') + '</button></div>' +
      table([{ h: A('التاريخ', 'Date') }, { h: A('الحجم', 'Size'), c: 'n' }, { h: '', c: 'act' }], rows, { empty: A('مفيش نسخ محفوظة', 'No backups yet') }) + '</div>';
  }
  function bkNew() {
    try { localStorage.removeItem(BK_PRE + new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0') + '-' + String(new Date().getDate()).padStart(2, '0')); } catch (e) {}
    bkSaveDaily(); toast(A('اتحفظت نسخة', 'Backup saved'), 'ok'); rerender();
  }
  function bkDl(k) {
    var raw = localStorage.getItem(k); if (!raw) return;
    SM.download('sahly-' + k.replace(BK_PRE, '') + '.json', raw, 'application/json');
  }
  function bkRestore(k) {
    var raw = localStorage.getItem(k); if (!raw) return;
    try {
      var d = JSON.parse(raw).db;
      if (!d || !d.products || !d.sales) throw 0;
      SM.replace(d); toast(A('اترجع النسخة', 'Backup restored'), 'ok'); rerender();
    } catch (e) { toast(A('النسخة مش سليمة', 'That backup is not valid'), 'bad'); }
  }
  function bkDel(k) { try { localStorage.removeItem(k); } catch (e) {} rerender(); }

  /* ================= 70: export what is on screen as PDF ================= */
  function pdfCard() {
    return '<div class="card"><div class="cardhead"><h3>' + A('تصدير PDF', 'PDF export') + '</h3>' + badge(A('من الشاشة', 'from the screen'), 'ok') + '</div>' +
      '<p class="hint">' + A('بيفتح معاينة طباعة لكل الجداول اللي في الشاشة دي. في نافذة الطباعة اختار "حفظ كـ PDF" وخلاص.', 'Opens a print preview of every table on this screen. In the print dialog choose "Save as PDF".') + '</p>' +
      '<div class="inrow"><button class="btn pri" data-x3="pdfgo">' + ic('print') + A('اطبع / احفظ PDF', 'Print / save PDF') + '</button></div></div>';
  }
  function pdfGo() {
    var tables = [].slice.call(document.querySelectorAll('#main table'));
    if (!tables.length) { toast(A('الشاشة دي مفيش فيها جدول', 'No table on this screen'), 'warn'); return; }
    var title = (document.querySelector('#main h1, #main h2') || {}).innerText || A('تقرير', 'Report');
    var html = tables.map(function (t) { return t.outerHTML; }).join('<div style="height:10px"></div>');
    X.pfOpen(title, function () {
      return '<h2 style="margin:0 0 4px">' + esc(title) + '</h2>' +
        '<div style="color:#555;font-size:12px;margin-bottom:10px">' + esc(L(DB().settings.name)) + ' — ' + esc(SM.dtF(Date.now())) + '</div>' + html;
    }, { start: 'a4' });
  }

  /* ================= 87: import products from a file ================= */
  var IMPROWS = null;
  function impCard() {
    var tpl = 'code,name,price,cost,qty\n1001,شاي أخضر 250 جم,45,32,24\n1002,عسل نحل 500 جم,120,95,12';
    return '<div class="card"><div class="cardhead"><h3>' + A('استيراد أصناف من ملف', 'Import items from a file') + '</h3>' + badge(A('CSV أو نص', 'CSV or text'), 'ok') + '</div>' +
      '<p class="hint">' + A('اختار ملف أو الصق السطور. الترتيب: الكود، الاسم، سعر البيع، سعر التكلفة، الكمية. الكود المتكرر أو السعر الصفر بيترفض قبل ما يتحفظ أي حاجة.', 'Pick a file or paste the lines. Order: code, name, selling price, cost, quantity. A repeated code or a zero price is rejected before anything is saved.') + '</p>' +
      '<div class="inrow"><label class="btn ghost filebtn">' + A('اختار ملف', 'Choose file') + '<input type="file" id="imp_f" accept=".csv,.txt,text/plain,text/csv" hidden></label>' +
      '<button class="btn ghost" data-x3="imptpl">' + A('حط مثال', 'Fill example') + '</button>' +
      '<button class="btn pri" data-x3="impprev">' + A('معاينة', 'Preview') + '</button></div>' +
      '<label class="fld"><span>' + A('السطور', 'Lines') + '</span><textarea id="imp_t" rows="4" dir="ltr" placeholder="' + esc(tpl) + '"></textarea></label>' +
      '<div id="imp_out"></div></div>';
  }
  function impTpl() {
    var el = document.getElementById('imp_t');
    if (el) el.value = 'code,name,price,cost,qty\n1001,شاي أخضر 250 جم,45,32,24\n1002,عسل نحل 500 جم,120,95,12\n1003,مكرونة 400 جم,0,12,30';
    toast(A('المثال جاهز — اضغط معاينة', 'Example ready — press preview'), 'ok');
  }
  function impParse() {
    var raw = (document.getElementById('imp_t') || {}).value || '';
    var lines = raw.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(function (x) { return x; });
    var out = [], seen = {}, bad = 0;
    lines.forEach(function (ln, i) {
      var parts = ln.split(/[,\t;]/).map(function (x) { return x.trim(); });
      if (i === 0 && /code/i.test(parts[0] || '')) return;
      var code = parts[0] || '', name = parts[1] || '', price = parseFloat(parts[2]), cost = parseFloat(parts[3]), qty = parseFloat(parts[4] || '0');
      var err = '';
      if (!code) err = A('مفيش كود', 'no code');
      else if (!name) err = A('مفيش اسم', 'no name');
      else if (!(price > 0)) err = A('السعر صفر', 'price is zero');
      else if (SM.byCode(code)) err = A('الكود موجود بالفعل', 'code already exists');
      else if (seen[code]) err = A('الكود مكرر في الملف', 'code repeated in the file');
      if (err) bad++; else seen[code] = true;
      out.push({ code: code, name: name, price: price || 0, cost: cost || 0, qty: qty || 0, err: err });
    });
    return { rows: out, bad: bad };
  }
  function impPrev() {
    var r = impParse();
    IMPROWS = r.rows.filter(function (x) { return !x.err; });
    var html = table([{ h: A('الكود', 'Code') }, { h: A('الاسم', 'Name') }, { h: A('السعر', 'Price'), c: 'n' }, { h: A('التكلفة', 'Cost'), c: 'n' }, { h: A('الكمية', 'Qty'), c: 'n' }, { h: A('الحالة', 'State') }],
      r.rows.map(function (x) { return ['<span class="ltr">' + esc(x.code) + '</span>', esc(x.name), money(x.price), money(x.cost), num(x.qty), x.err ? badge(x.err, 'bad') : badge(A('تمام', 'ok'), 'ok')]; }),
      { empty: A('مفيش سطور', 'No lines') }) +
      '<p class="hint">' + A('جاهز للاستيراد', 'Ready to import') + ': <b>' + num(IMPROWS.length) + '</b> · ' + A('مرفوض', 'Rejected') + ': <b>' + num(r.bad) + '</b></p>' +
      (IMPROWS.length ? '<div class="inrow"><button class="btn pri" data-x3="impgo">' + A('استورد', 'Import') + ' ' + num(IMPROWS.length) + '</button></div>' : '');
    var box = document.getElementById('imp_out');
    if (box) box.innerHTML = html;
  }
  function impGo() {
    if (!IMPROWS || !IMPROWS.length) { toast(A('اعمل معاينة الأول', 'Preview first'), 'warn'); return; }
    var n = 0;
    IMPROWS.forEach(function (x) {
      if (SM.byCode(x.code)) return;
      var p = { id: SM.id('p', 'prod'), code: x.code, name: [x.name, x.name], cat: 'staples', unit: 'pc', cost: x.cost, price: x.price, tax: false,
        min: DB().settings.lowDefault || 10, minF: 5, minR: DB().settings.lowDefault || 10, sup: 's1', active: true, pack: 1 };
      DB().products.push(p);
      if (x.qty > 0) SM.move(p.id, 'floor', x.qty, 'opening', 'import', '');
      n++;
    });
    SM.audit('import_products', num(n) + ' ' + A('صنف من ملف', 'items from a file'));
    SM.save(); IMPROWS = null;
    toast(A('اتضاف ', 'Added ') + n + A(' صنف', ' items'), 'ok');
    rerender();
  }

  /* ================= 89: stock across all branches ================= */
  function branchStockCard() {
    var locs = SM.allLocs();
    var rows = (DB().products || []).filter(function (p) { return p.active !== false; }).map(function (p) {
      var cells = locs.map(function (l) { return SM.stock(p.id, l); });
      return { p: p, cells: cells, tot: cells.reduce(function (a, b) { return a + b; }, 0) };
    }).filter(function (r) { return r.tot > 0; }).sort(function (a, b) { return b.tot - a.tot; }).slice(0, 40);
    var cols = [{ h: A('الصنف', 'Item') }].concat(locs.map(function (l) { return { h: SM.locName(l), c: 'n' }; })).concat([{ h: A('الإجمالي', 'Total'), c: 'n' }]);
    return '<div class="card"><div class="cardhead"><h3>' + A('مخزون كل الأفرع', 'Stock in every branch') + '</h3>' + badge(num(locs.length) + ' ' + A('مكان', 'places'), 'ok') + '</div>' +
      '<p class="hint">' + A('كل صنف وكل مكان في جدول واحد: المحل، المخزن، وكل فرع، والإجمالي.', 'Every item in every place in one table: shop, store, each branch, and the total.') + '</p>' +
      table(cols, rows.map(function (r) {
        return [pname(r.p)].concat(r.cells.map(function (c) { return c ? num(c) : '-'; })).concat(['<b>' + num(r.tot) + '</b>']);
      }), { empty: A('مفيش مخزون', 'No stock') }) + '</div>';
  }

  /* ================= 90: one staff member per branch ================= */
  function staffBranchCard() {
    var B = SM.branches(), staff = (DB().staff || []).filter(function (x) { return x.active !== false; });
    if (!B.length) return '<div class="card"><div class="cardhead"><h3>' + A('موظف لكل فرع', 'Staff per branch') + '</h3>' + badge(A('مفيش فروع', 'no branches'), 'warn') + '</div><p class="hint">' + A('ضيف فرع من الإعدادات الأول، وبعدها تقدر تحدد كل موظف في فرع.', 'Add a branch in settings first, then you can put each staff member in one.') + '</p></div>';
    return '<div class="card"><div class="cardhead"><h3>' + A('موظف لكل فرع', 'Staff per branch') + '</h3>' + badge(num(staff.length) + ' ' + A('موظف', 'staff'), 'ok') + '</div>' +
      '<p class="hint">' + A('حدد الفرع اللي كل موظف شغال فيه، عشان التقارير والورديات تبقى واضحة.', 'Set the branch each person works in so reports and shifts stay clear.') + '</p>' +
      table([{ h: A('الموظف', 'Staff') }, { h: A('الفرع', 'Branch') }, { h: '', c: 'act' }],
        staff.map(function (st) {
          var cur = st.branch || '';
          return [esc(L(st.name)), '<select data-x3s="' + esc(st.id) + '">' + X.opts([['', A('من غير فرع', 'no branch')]].concat(B.map(function (b) { return [b.id, L(b.name)]; })), cur) + '</select>',
            '<button class="btn ghost sm" data-x3="sbsave" data-id="' + esc(st.id) + '">' + t('save') + '</button>'];
        }), { empty: A('مفيش موظفين', 'No staff') }) + '</div>';
  }
  function sbSave(id) {
    var st = SM.staffById(id), el = document.querySelector('[data-x3s="' + id + '"]');
    if (!st || !el) return;
    st.branch = el.value || ''; SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* ================= 91: move an invoice to another branch ================= */
  function moveInvCard() {
    var B = SM.branches();
    if (!B.length) return '';
    var rows = (DB().sales || []).slice(-12).reverse();
    return '<div class="card"><div class="cardhead"><h3>' + A('نقل فاتورة لفرع', 'Move an invoice to a branch') + '</h3>' + badge(A('آخر ١٢ فاتورة', 'last 12'), 'ok') + '</div>' +
      '<p class="hint">' + A('لو الفاتورة اتسجلت على الفرع الغلط، انقلها هنا. التقارير حسب الفرع هتتعدل، والحركة بتتسجل في السجل.', 'If an invoice was tagged to the wrong branch, move it here. Branch reports follow, and the change is written to the audit log.') + '</p>' +
      table([{ h: A('الفاتورة', 'Invoice') }, { h: A('التاريخ', 'Date') }, { h: A('الإجمالي', 'Total'), c: 'n' }, { h: A('الفرع', 'Branch') }, { h: '', c: 'act' }],
        rows.map(function (x) {
          return ['<b class="ltr">' + esc(x.no) + '</b>', dts(x.ts), money(x.total),
            '<select data-x3i="' + esc(x.id) + '">' + X.opts(SM.allLocs().map(function (l) { return [l, SM.locName(l)]; }), x.branch || 'floor') + '</select>',
            '<button class="btn ghost sm" data-x3="imvsave" data-id="' + esc(x.id) + '">' + t('save') + '</button>'];
        }), { empty: A('مفيش فواتير', 'No invoices') }) + '</div>';
  }
  function imvSave(id) {
    var sale = SM.find('sales', id), el = document.querySelector('[data-x3i="' + id + '"]');
    if (!sale || !el) return;
    var was = sale.branch || 'floor';
    if (was === el.value) { toast(A('نفس الفرع', 'Same branch'), 'warn'); return; }
    sale.branch = el.value;
    SM.audit('sale_branch', sale.no + ' · ' + SM.locName(was) + ' → ' + SM.locName(el.value));
    SM.save(); toast(t('saved'), 'ok'); rerender();
  }

  /* wire the new cards into the existing views */
  var oldCust2 = V.customers.render;
  V.customers.render = function () { return oldCust2.apply(this, arguments) + custCard() + creditCard() + bdayCard() + groupsCard(); };
  var oldSup3 = V.suppliers.render;
  V.suppliers.render = function () { return oldSup3.apply(this, arguments) + supRateCard(); };
  var oldSales2 = V.sales.render;
  V.sales.render = function () { return oldSales2.apply(this, arguments) + salesCard() + excCard() + nrCard() + moveInvCard(); };
  var oldSet3 = V.settings.render;
  V.settings.render = function () { return oldSet3.apply(this, arguments) + policyCard() + syncCard() + bkCard(); };
  var oldInv3 = V.inventory.render;
  V.inventory.render = function () { return oldInv3.apply(this, arguments) + subCard() + moveCard() + branchStockCard(); };
  var oldRep3 = V.reports.render;
  V.reports.render = function () { return oldRep3.apply(this, arguments) + pdfCard(); };
  var oldProd3 = V.products.render;
  V.products.render = function () { return oldProd3.apply(this, arguments) + impCard(); };
  var oldOffers = V.offers.render;
  V.offers.render = function () { return oldOffers.apply(this, arguments) + posterCard(); };
  var oldDash2 = V.dash.render;
  V.dash.render = function () { return oldDash2.apply(this, arguments) + digitsCard(); };

  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3]') : null;
    if (!b) return;
    var act = b.getAttribute('data-x3'), id = b.getAttribute('data-id');
    if (act === 'rpt') { var s = SM.find('sales', id); if (s) reprintSale(s); e.preventDefault(); return; }
    if (act === 'ccard') { var c = SM.find('customers', id); if (c) printCustCard(c); e.preventDefault(); return; }
    if (act === 'cinv') { var c2 = SM.find('customers', id); if (c2) custInvoices(c2); e.preventDefault(); return; }
    if (act === 'climsave') {
      var inp = document.querySelector('[data-x3l="' + id + '"]'), c3 = SM.find('customers', id);
      if (!inp || !c3) return;
      c3.limit = Math.max(0, SM.r2(X.readNum(inp))); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'dladd') { addDelivery(); e.preventDefault(); return; }
    if (act === 'dlst') { setDeliveryStatus(id, b.getAttribute('data-st')); e.preventDefault(); return; }
    if (act === 'dzadd') { addZone(); e.preventDefault(); return; }
    if (act === 'dzdel') { delZone(id); e.preventDefault(); return; }
    if (act === 'dcsave') { var pe = document.getElementById('dc_pct'); DB().settings.deliveryComm = Math.max(0, Math.min(50, X.readNum(pe) || 0)); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return; }
    if (act === 'dlprint') { printDeliveryDay(); e.preventDefault(); return; }
    if (act === 'catprint') { printCatalogue(); e.preventDefault(); return; }
    if (act === 'trimcalc') { trimCalc(); e.preventDefault(); return; }
    if (act === 'dlfilter') { DLFILTER = id || 'all'; rerender(); e.preventDefault(); return; }
    if (act === 'podraft') { printDraft(); e.preventDefault(); return; }
    if (act === 'pomatch') { poMatch(); e.preventDefault(); return; }
    if (act === 'podue') { poDue(id); e.preventDefault(); return; }
    if (act === 'polsave') { policySave(); e.preventDefault(); return; }
    if (act === 'excgo') { excGo(); e.preventDefault(); return; }
    if (act === 'excprint') { excPrint(id); e.preventDefault(); return; }
    if (act === 'nrgo') { nrGo(); e.preventDefault(); return; }
    if (act === 'poeta') { poEta(id); e.preventDefault(); return; }
    if (act === 'commsave') { commSave(id); e.preventDefault(); return; }
    if (act === 'tgtsave') { tgtSave(); e.preventDefault(); return; }
    if (act === 'attsave') { attSave(); e.preventDefault(); return; }
    if (act === 'pfpick') { var ps = document.getElementById('pf_s'); if (ps) PFSEL = ps.value; rerender(); e.preventDefault(); return; }
    if (act === 'rosave') { rosSave(); e.preventDefault(); return; }
    if (act === 'roprint') { rosPrint(); e.preventDefault(); return; }
    if (act === 'bdsave') { bdSave(id); e.preventDefault(); return; }
    if (act === 'bdwa') { bdWa(id); e.preventDefault(); return; }
    if (act === 'cgadd') { cgAdd(); e.preventDefault(); return; }
    if (act === 'cgdel') { cgDel(id); e.preventDefault(); return; }
    if (act === 'cgsave') { cgSave(id); e.preventDefault(); return; }
    if (act === 'mvpick') { var ms = document.getElementById('mv_p'); if (ms) MOVSEL = ms.value; rerender(); e.preventDefault(); return; }
    if (act === 'snsave') { snSave(id); e.preventDefault(); return; }
    if (act === 'syncnow') { syncNow(); e.preventDefault(); return; }
    if (act === 'bknew') { bkNew(); e.preventDefault(); return; }
    if (act === 'bkdl') { bkDl(id); e.preventDefault(); return; }
    if (act === 'bkrestore') { bkRestore(id); e.preventDefault(); return; }
    if (act === 'bkdel') { bkDel(id); e.preventDefault(); return; }
    if (act === 'pdfgo') { pdfGo(); e.preventDefault(); return; }
    if (act === 'imptpl') { impTpl(); e.preventDefault(); return; }
    if (act === 'impprev') { impPrev(); e.preventDefault(); return; }
    if (act === 'impgo') { impGo(); e.preventDefault(); return; }
    if (act === 'sbsave') { sbSave(id); e.preventDefault(); return; }
    if (act === 'imvsave') { imvSave(id); e.preventDefault(); return; }
    if (act === 'resadd') { resAdd(); e.preventDefault(); return; }
    if (act === 'resdone') { resSet(id, 'sold'); e.preventDefault(); return; }
    if (act === 'rescancel') { resSet(id, 'canceled'); e.preventDefault(); return; }
    if (act === 'gsave') {
      groups().forEach(function (g) {
        var ts2 = document.querySelector('[data-gtier="' + g.id + '"]'), dc = document.querySelector('[data-gdisc="' + g.id + '"]');
        if (ts2) g.tier = ts2.value || '';
        if (dc) g.disc = Math.min(30, Math.max(0, X.readNum(dc)));
      });
      SM.audit('groups_cfg', groups().map(function (g) { return L(g.name) + ' ' + (g.tier ? SM.tierName(g.tier) : '-') + ':' + (g.disc || 0) + '%'; }).join(' · '));
      SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'gadd') {
      var g0 = (document.getElementById('g_n0').value || '').trim(), g1 = (document.getElementById('g_n1').value || '').trim();
      if (!g0 && !g1) { toast(A('اكتب اسم المجموعة', 'Type the group name'), 'warn'); return; }
      if (!g0) g0 = g1; if (!g1) g1 = g0;
      groups().push({ id: 'g' + Date.now().toString(36), name: [g0, g1], tier: '', disc: 0 });
      SM.audit('group_add', g0); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'imdo') { importRun(); e.preventDefault(); return; }
    if (act === 'imtpl') {
      SM.download('products-template.csv', 'code,name_ar,name_en,cat,unit,cost,price,stock\n6221000111111,لبن جهينة ١ لتر,Juhayna milk 1L,dairy,pc,20,25,24\n6221000222222,طماطم,Tomatoes,produce,kg,12,16,30\n', 'text/csv');
      e.preventDefault(); return;
    }
    if (act === 'ptuse') { usePoints(); e.preventDefault(); return; }
    if (act === 'lvsave') {
      var stt = DB().settings;
      levels().forEach(function (l) {
        var mn = document.querySelector('[data-lvmin="' + l.id + '"]'), pc = document.querySelector('[data-lvpct="' + l.id + '"]');
        if (mn) l.min = Math.max(0, X.readNum(mn));
        if (pc) l.pct = Math.min(50, Math.max(0, X.readNum(pc)));
      });
      var pv = document.getElementById('lv_pt');
      stt.ptValue = pv ? Math.max(0, X.readNum(pv)) : 0.05;
      syncLevels(true);
      SM.audit('levels_cfg', levels().map(function (l) { return L(l.name) + ' ' + l.min + ':' + l.pct + '%'; }).join(' · '));
      SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'priv') { window.__SMX_PRIV = !window.__SMX_PRIV; applyPriv(); e.preventDefault(); return; }
    if (act === 'lock') { lockScreen(); e.preventDefault(); return; }
    if (act === 'cpn') { couponEntry(); e.preventDefault(); return; }
    if (act === 'cpadd') {
      var cd = (document.getElementById('cp_code').value || '').trim().toUpperCase();
      var cv = Math.max(0, X.readNum(document.getElementById('cp_v')));
      if (!cd) { toast(A('اكتب الكود', 'Type the code'), 'warn'); return; }
      if (!(cv > 0)) { toast(A('اكتب قيمة الخصم', 'Type the discount value'), 'warn'); return; }
      var list = coupons();
      var ex = list.filter(function (x) { return String(x.code).toUpperCase() === cd; })[0];
      var item = { code: cd, type: document.getElementById('cp_type').value, v: cv, from: document.getElementById('cp_from').value || '', to: document.getElementById('cp_to').value || '', active: true, used: (ex && ex.used) || 0 };
      if (ex) { list[list.indexOf(ex)] = item; } else { list.push(item); }
      SM.audit('coupon_add', cd); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'cpdel') {
      var dd = b.dataset.id;
      DB().settings.coupons = coupons().filter(function (x) { return x.code !== dd; });
      SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'rdsave') {
      var rs = document.getElementById('rd_step');
      DB().settings.roundTo = rs ? (+rs.value || 0) : 0;
      SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'uisave') {
      var f = document.getElementById('ui_font'), dk = document.getElementById('ui_dark');
      DB().settings.uiFont = f ? f.value : 'md'; DB().settings.dark = dk ? dk.value === '1' : false;
      SM.save(); uiApply(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'maxsave') {
      var mp = SM.prod(id), mi = document.querySelector('[data-x3m="' + id + '"]');
      if (!mp || !mi) return; mp.max = Math.max(0, X.readNum(mi)); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return;
    }
    if (act === 'trimsave') { trimSave(); e.preventDefault(); return; }
    if (act === 'catwa') { waCatalogue(); e.preventDefault(); return; }
    if (act === 'dlsave') { DB().settings.minOrder = Math.max(0, X.readNum(document.getElementById('dl_min')) || 0); SM.save(); toast(t('saved'), 'ok'); rerender(); e.preventDefault(); return; }
    if (act === 'shprint') { printHandover(); e.preventDefault(); return; }
    if (act === 'wslip') { printWasteSlip(); e.preventDefault(); return; }
    if (act === 'wdump') { dumpWaste(id); e.preventDefault(); return; }
    if (act === 'wdumpall') { dumpAllWaste(); e.preventDefault(); return; }
    if (act === 'dlback') { backReasonForm(id); e.preventDefault(); return; }
    if (act === 'dlwa') { waConfirm(id); e.preventDefault(); return; }
    if (act === 'wclaim') { printClaim(id); e.preventDefault(); return; }
    if (act === 'psprint') {
      var sel = document.getElementById('ps_v'); if (!sel) return;
      var pr = SM.prod(sel.value); if (pr) printPoster(pr); e.preventDefault(); return;
    }
    if (act === 'dgsave') {
      var el = document.getElementById('dg_v'); if (!el) return;
      DB().settings.digits = el.value === 'en' ? 'en' : 'ar'; SM.save(); toast(t('saved'), 'ok'); rerender();
      setTimeout(watchDigits, 60); e.preventDefault(); return;
    }
  });
  uiApply();
  setTimeout(netBanner, 1200);
  setTimeout(watchDigits, 900);
  setTimeout(logLogin, 1500);
  setTimeout(bkSaveDaily, 2500);
  setTimeout(quickBar, 900);


  /* ================= 77: round the invoice total + log the difference ================= */
  function roundStep() {
    var s = DB().settings, v = +s.roundTo;
    if (!(v > 0)) return 0;
    return (v === 0.25 || v === 0.5 || v === 1) ? v : 1;
  }
  var origBS = SM.buildSale;
  SM.buildSale = function () {
    var s = origBS.apply(this, arguments);
    try {
      var step = roundStep();
      if (step > 0 && s && isFinite(s.total) && s.total > 0 && s.round == null) {
        var r = Math.round(s.total / step) * step, diff = SM.r2(r - s.total);
        if (Math.abs(diff) >= 0.005) { s.round = diff; s.raw = s.total; s.total = SM.r2(r); }
      }
    } catch (e) {}
    return s;
  };
  function roundCard() {
    var s = DB().settings, cur = roundStep();
    return '<div class="card"><div class="cardhead"><h3>' + A('تقريب إجمالي الفاتورة', 'Round the invoice total') + '</h3>' + badge(cur ? A('لأقرب ' + num(cur) + ' ج.م', 'to nearest ' + num(cur)) : A('مقفول', 'Off'), cur ? 'ok' : '') + '</div>' +
      '<p class="hint">' + A('لو شغال، إجمالي كل فاتورة يتقرّب لأقرب جنيه، والفرق بيتسجل ويتجمع في تقرير لوحده عشان يبان في حساب الدرج.', 'When on, every invoice total is rounded to the nearest pound; the difference is stored and totalled in its own report so the drawer still balances.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('التقريب', 'Rounding') + '</span><select id="rd_step">' +
      [[0, A('مقفول', 'Off')], [1, A('لأقرب جنيه', 'Nearest pound')], [0.5, A('لأقرب ٥٠ قرش', 'Nearest 50 piasters')], [0.25, A('لأقرب ٢٥ قرش', 'Nearest 25 piasters')]].map(function (o) {
        return '<option value="' + o[0] + '"' + (cur === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select></label><button class="btn pri" data-x3="rdsave">' + t('save') + '</button></div></div>';
  }
  function roundReport() {
    var d = DB(), step = roundStep(), rows = [], up = 0, dn = 0, n = 0;
    d.sales.forEach(function (s) {
      if (s.status !== 'done' || s.round == null || !s.round) return;
      n++; if (s.round > 0) up = SM.r2(up + s.round); else dn = SM.r2(dn + s.round);
    });
    var net = SM.r2(up + dn);
    return '<div class="card"><div class="cardhead"><h3>' + A('فروق تقريب الفواتير', 'Invoice rounding') + '</h3>' + badge(step ? A('شغال', 'On') : A('مقفول', 'Off'), step ? 'ok' : '') + '</div>' +
      '<p class="hint">' + A('كل فرق بين الإجمالي الحقيقي والإجمالي المقرّب، مجموع على كل الفواتير. الزيادة العميل دفعها، والنقص خصمناه.', 'Every difference between the real total and the rounded one, summed over all invoices. Up means the customer paid a little more, down means it was waived.') + '</p>' +
      '<div class="kpis">' + kpi(A('فواتير مقرّبة', 'Rounded invoices'), num(n)) + kpi(A('زيادة محصلة', 'Collected up'), money(up)) + kpi(A('نقص متسامح', 'Waived down'), money(Math.abs(dn))) + kpi(A('الصافي', 'Net'), money(net), '', net >= 0 ? 'pos' : 'neg') + '</div></div>';
  }
  var oldSet13 = V.settings.render;
  V.settings.render = function () { return oldSet13.apply(this, arguments) + roundCard(); };
  var oldRep13 = V.reports.render;
  V.reports.render = function () { return oldRep13.apply(this, arguments) + roundReport(); };

  /* ================= base-app hardening: unique ids + demo branches ================= */
  var origId = SM.id;
  SM.id = function (pfx, key) {
    var id = origId.apply(this, arguments), d = DB(), tries = 0;
    function used(x) {
      if (!x) return false;
      if ((d.settings.branches || []).some(function (b) { return b.id === x; })) return true;
      var cols = ['products', 'sales', 'pos', 'returns', 'customers', 'suppliers', 'expenses', 'parked', 'credits', 'shifts', 'moves', 'stocktakes', 'waste', 'reserves'];
      for (var i = 0; i < cols.length; i++) {
        var a = d[cols[i]];
        if (a && a.length) for (var j = 0; j < a.length; j++) if (a[j] && a[j].id === x) return true;
      }
      return false;
    }
    while (used(id) && tries < 60) { id = origId(pfx, key); tries++; }
    return id;
  };
  (function demoBranches() {
    var d = DB();
    if (!d || !d.settings || d.settings.demoMode !== true) return;
    d.settings.branches = d.settings.branches || [];
    if (d.settings.branches.length) return;
    d.settings.branches.push({ id: 'br1', name: ['فرع الدقي', 'Dokki'] }, { id: 'br2', name: ['فرع الهرم', 'Haram'] });
    d.seq = d.seq || {}; d.seq.br = Math.max(d.seq.br || 0, 2);
    try { SM.save(); } catch (e) {}
  })();
  /* repair: an older seed could write the same branch id twice, which collided in stock and reports */
  (function fixBranchIds() {
    var d = DB(); if (!d || !d.settings) return;
    var bs = d.settings.branches || [], seen = {}, changed = false, n = 0;
    bs.forEach(function (b) {
      if (!b.id || seen[b.id]) {
        do { n++; b.id = 'br' + n; } while (seen[b.id]);
        changed = true;
      }
      seen[b.id] = 1;
    });
    if (changed) { try { SM.save(); } catch (e) {} }
  })();


  /* ================= 94 + 96: customer-facing mode and a quick screen lock ================= */
  /* modal helpers: app3 has no direct access to the base modal/closeModal */
  var modal = X.modal;
  function closeModal() {
    if (X.closeModal) { X.closeModal(); return; }
    var b = document.querySelector('.ov [data-mx]');
    if (b) b.click();
  }
  var SVG_LOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8 10.5V7a4 4 0 018 0v3.5"/></svg>';
  var SVG_EYE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/></svg>';
  (function privCss() {
    var st = document.createElement('style');
    st.textContent = 'body.x3priv .kpi{filter:blur(7px)}' +
      'body.x3priv [data-cost]{display:none!important}' +
      '.x3grp{display:inline-flex;gap:2px;margin:0 4px;align-items:center}' +
      '.x3grp .btn{padding:4px 8px}' +
      'body.x3priv #x3priv{background:#ffe9a8;border-color:#e2b93b}' +
      '.x3pts{padding:6px 8px}' +
      '.x3ptsin{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;background:#f3f7fb;border:1px solid #dbe6f0;border-radius:10px;padding:8px 10px;font-size:13px}' +
      '.x3ptsin .x3lv{background:#e7f3ff;border-radius:6px;padding:1px 6px;font-style:normal;font-weight:700;font-size:12px;color:#1c5f9e}' +
      'html.x3dark .x3ptsin{background:#12202c;border-color:#25384a}' +
      '#x3lock{position:fixed;inset:0;z-index:9999;background:rgba(10,20,30,.97);display:flex;align-items:center;justify-content:center}' +
      '#x3lock .lk{background:#fff;border-radius:14px;padding:22px;width:min(360px,90vw);text-align:center}' +
      'html.x3dark #x3lock .lk{background:#16232f;color:#e9eff7}';
    document.head.appendChild(st);
  })();
  var origCan = SM.can;
  SM.can = function (perm) {
    if (perm === 'seeCost' && window.__SMX_PRIV) return false;
    return origCan.apply(this, arguments);
  };
  function privOn() { return !!window.__SMX_PRIV; }
  function applyPriv() {
    document.body.classList.toggle('x3priv', privOn());
    var b = document.getElementById('x3priv');
    if (b) b.innerHTML = SVG_EYE + (privOn() ? A('وضع العميل شغال', 'Customer mode on') : A('وضع العميل', 'Customer mode'));
    try { X.show(X.view); } catch (e) {}
  }
  function lockScreen() {
    if (document.getElementById('x3lock')) return;
    var el = document.createElement('div'); el.id = 'x3lock';
    el.innerHTML = '<div class="lk"><h3 style="margin:0 0 6px">' + A('الشاشة مقفولة', 'Screen locked') + '</h3>' +
      '<p style="margin:0 0 12px;font-size:13px;opacity:.75">' + A('ادخل الرقم السري بتاع أي موظف عشان تفتحها.', 'Enter any staff PIN to unlock.') + '</p>' +
      '<input id="x3pin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" style="width:100%;padding:12px;font-size:20px;text-align:center;letter-spacing:6px;border:1px solid #ccd;border-radius:10px">' +
      '<div id="x3lkerr" style="color:#c22;min-height:18px;font-size:13px;margin-top:8px"></div>' +
      '<button class="btn pri" id="x3lkgo" style="width:100%">' + A('فتح', 'Unlock') + '</button></div>';
    document.body.appendChild(el);
    var tries = 0;
    function go() {
      var inp = document.getElementById('x3pin'), err = document.getElementById('x3lkerr');
      var pin = (inp.value || '').trim();
      var st = (DB().staff || []).filter(function (x) { return x.active !== false && x.pin && x.pin === pin; })[0];
      if (!st) { tries++; err.textContent = A('الرقم غلط (' + tries + ')', 'Wrong PIN (' + tries + ')'); inp.value = ''; inp.focus(); return; }
      SM.audit('screen_unlock', L(st.name)); SM.save();
      if (el.parentNode) el.parentNode.removeChild(el);
      toast(A('اتفتحت', 'Unlocked'), 'ok');
    }
    document.getElementById('x3lkgo').addEventListener('click', go);
    document.getElementById('x3pin').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    setTimeout(function () { var i = document.getElementById('x3pin'); if (i) i.focus(); }, 80);
  }
  function quickBar() {
    if (document.getElementById('x3priv')) return;
    var bar = document.querySelector('.appbar');
    if (!bar) return;
    var wrap = document.createElement('span'); wrap.className = 'x3grp';
    wrap.innerHTML = '<button type="button" class="btn ghost sm" id="x3priv" data-x3="priv" title="' + A('وضع العميل: يخفي التكلفة والأرباح', 'Customer mode: hides cost and profit') + '">' + SVG_EYE + '<span class="hide-s">' + A('وضع العميل', 'Customer mode') + '</span></button>' +
      '<button type="button" class="btn ghost sm" id="x3lockbtn" data-x3="lock" title="' + A('قفل الشاشة', 'Lock screen') + '">' + SVG_LOCK + '<span class="hide-s">' + A('قفل', 'Lock') + '</span></button>';
    var anchor = document.getElementById('syncChip');
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    else bar.appendChild(wrap);
    if (privOn()) document.body.classList.add('x3priv');
  }
  var oldShow15 = X.show;
  X.show = function () { var r = oldShow15.apply(this, arguments); quickBar(); return r; };

  /* ================= 144: discount codes ================= */
  function coupons() { var st = DB().settings; st.coupons = st.coupons || []; return st.coupons; }
  function cpLive(c) {
    var now = Date.now();
    if (c.active === false) return false;
    if (c.from && now < new Date(c.from + 'T00:00:00').getTime()) return false;
    if (c.to && now > new Date(c.to + 'T23:59:59').getTime()) return false;
    return true;
  }
  function couponCard() {
    var rows = coupons();
    return '<div class="card"><div class="cardhead"><h3>' + A('أكواد الخصم', 'Discount codes') + '</h3>' + badge(num(rows.length) + ' ' + A('كود', 'codes'), rows.length ? 'ok' : '') + '</div>' +
      '<p class="hint">' + A('كود لفترة معينة (رمضان، العيد، عرض أسبوعي). الكاشير بيدخله من شاشة البيع والخصم بيتطبق لوحده، والاستخدام بيتسجل.', 'A code for a set period (Ramadan, Eid, a weekly offer). The cashier enters it on the sales screen, the discount applies, and each use is recorded.') + '</p>' +
      table([{ h: A('الكود', 'Code') }, { h: A('الخصم', 'Discount'), c: 'n' }, { h: A('من', 'From') }, { h: A('إلى', 'To') }, { h: A('استخدم', 'Used'), c: 'n' }, { h: '', c: 'act' }],
        rows.map(function (c) {
          return ['<bdi class="ltr">' + esc(c.code) + '</bdi>' + (cpLive(c) ? '' : ' <span class="sub">' + A('مقفول', 'off') + '</span>'),
            c.type === 'pct' ? num(c.v) + '%' : money(c.v), esc(c.from || '—'), esc(c.to || '—'), num(c.used || 0),
            '<button class="btn ghost sm" data-x3="cpdel" data-id="' + esc(c.code) + '">' + t('delete') + '</button>'];
        }), { empty: A('مفيش أكواد لسه', 'No codes yet') }) +
      '<div class="inrow"><label class="fld"><span>' + A('الكود', 'Code') + '</span><input id="cp_code" class="ltr" maxlength="16" placeholder="RAMADAN"></label>' +
      '<label class="fld"><span>' + A('النوع', 'Type') + '</span><select id="cp_type"><option value="pct">' + A('نسبة %', 'Percent %') + '</option><option value="amt">' + A('مبلغ', 'Amount') + '</option></select></label>' +
      '<label class="fld"><span>' + A('القيمة', 'Value') + '</span><input id="cp_v" type="number" min="0" step="0.5"></label>' +
      '<label class="fld"><span>' + A('من', 'From') + '</span><input id="cp_from" type="date"></label>' +
      '<label class="fld"><span>' + A('إلى', 'To') + '</span><input id="cp_to" type="date"></label>' +
      '<button class="btn pri" data-x3="cpadd">' + t('save') + '</button></div></div>';
  }
  function applyDisc(c) {
    var b = document.getElementById('discbtn');
    if (!b) { toast(A('افتح شاشة البيع الأول', 'Open the sales screen first'), 'warn'); return; }
    b.click();
    setTimeout(function () {
      var ty = document.getElementById('d_t'), v = document.getElementById('d_v');
      if (!ty || !v) return;
      ty.value = c.type === 'pct' ? 'pct' : 'amt';
      v.value = String(c.v);
      var ap = [].slice.call(document.querySelectorAll('.ov .btn')).filter(function (x) { return (x.innerText || '').trim() === t('apply'); })[0];
      if (ap) ap.click();
      c.used = (c.used || 0) + 1;
      SM.audit('coupon', c.code + ' · ' + (c.type === 'pct' ? c.v + '%' : SM.moneyTxt(c.v)));
      SM.save();
      var pb = document.getElementById('x3cpn');
      if (pb) pb.innerHTML = ic('offers') + esc(c.code);
      toast(A('اتطبق كود ' + c.code, 'Code applied: ' + c.code), 'ok');
    }, 400);
  }
  function couponEntry() {
    modal({ title: A('كود خصم', 'Discount code'),
      body: '<p class="hint">' + A('اكتب الكود واضغط تطبيق. لو الكود مش شغال هيعرفك.', 'Type the code and apply. If it is not valid you will be told.') + '</p>' +
        '<input id="cp_in" class="ltr" maxlength="16" autocomplete="off" style="width:100%;padding:12px;font-size:18px;text-align:center;letter-spacing:2px;border:1px solid #ccd;border-radius:10px"><div class="formerr" id="ferr" role="alert"></div>',
      foot: [{ label: A('تطبيق', 'Apply'), cls: 'pri', fn: function () {
        var code = (document.getElementById('cp_in').value || '').trim().toUpperCase();
        var c = coupons().filter(function (x) { return String(x.code).toUpperCase() === code; })[0];
        var err = document.getElementById('ferr');
        if (!c) { err.textContent = A('الكود مش موجود', 'Code not found'); return; }
        if (!cpLive(c)) { err.textContent = A('الكود مش شغال دلوقتي', 'That code is not active now'); return; }
        closeModal();
        applyDisc(c);
      } }, { label: t('cancel'), cls: 'ghost', fn: closeModal }] });
    setTimeout(function () { var i = document.getElementById('cp_in'); if (i) i.focus(); }, 80);
  }
  var oldPos14 = V.pos.render;
  V.pos.render = function () {
    var h = oldPos14.apply(this, arguments);
    return h.replace('<button type="button" class="btn ghost" id="discbtn">', '<button type="button" class="btn ghost" id="x3cpn" data-x3="cpn">' + ic('offers') + A('كود خصم', 'Code') + '</button><button type="button" class="btn ghost" id="discbtn">');
  };
  var oldSet14 = V.settings.render;
  V.settings.render = function () { return oldSet14.apply(this, arguments) + couponCard(); };


  /* ================= 58 + 59 + 145: loyalty levels, points at the till, balances ================= */
  function levels() {
    var st = DB().settings;
    if (!st.levels || !st.levels.length) st.levels = [{ id: 'lv1', name: ['فضي', 'Silver'], min: 500, pct: 2 }, { id: 'lv2', name: ['ذهبي', 'Gold'], min: 1500, pct: 5 }];
    return st.levels;
  }
  function ptValue() { var v = +DB().settings.ptValue; return v > 0 ? v : 0.05; }
  function levelFor(pts) {
    var best = '';
    levels().forEach(function (l) { if ((+l.min || 0) <= pts) best = l.id; });
    return best;
  }
  function levelOf(id) { return levels().filter(function (l) { return l.id === id; })[0] || null; }
  function levelsCard() {
    var rows = levels(), st = DB().settings;
    return '<div class="card"><div class="cardhead"><h3>' + A('مستويات العملاء', 'Customer levels') + '</h3>' + badge(num(rows.length) + ' ' + A('مستوى', 'levels'), 'ok') + '</div>' +
      '<p class="hint">' + A('كل ما العميل يجمع نقاط أكتر يطلع مستوى أعلى لوحده، وبياخد خصم المستوى على الفاتورة. النقاط بتتحسب نقطة لكل ١٠ جنيه.', 'The more points a customer collects the higher their level, and the level discount applies to their invoice. Points accrue at one point per 10 EGP.') + '</p>' +
      table([{ h: A('المستوى', 'Level') }, { h: A('من نقاط', 'From points'), c: 'n' }, { h: A('خصم %', 'Discount %'), c: 'n' }],
        rows.map(function (l) {
          return ['<b>' + esc(L(l.name)) + '</b>',
            '<input type="number" min="0" step="50" data-lvmin="' + l.id + '" value="' + (+l.min || 0) + '" style="width:90px">',
            '<input type="number" min="0" max="50" step="0.5" data-lvpct="' + l.id + '" value="' + (+l.pct || 0) + '" style="width:80px">'];
        }), { empty: A('مفيش مستويات', 'No levels') }) +
      '<div class="inrow"><label class="fld"><span>' + A('قيمة النقطة (ج.م)', 'Point value (EGP)') + '</span><input id="lv_pt" type="number" min="0" step="0.01" value="' + ptValue() + '"></label>' +
      '<button class="btn pri" data-x3="lvsave">' + t('save') + '</button></div>' +
      '<p class="hint">' + A('قيمة النقطة هي اللي الكاشير بيحوّلها لخصم لما العميل يستخدم نقاطه في شاشة البيع.', 'The point value is what the cashier turns into a discount when the customer uses points at the till.') + '</p></div>';
  }
  function balancesCard() {
    var d = DB();
    var owing = d.customers.filter(function (c) { return (c.bal || 0) > 0.005; }).sort(function (a, b) { return b.bal - a.bal; });
    var credits = (d.credits || []).filter(function (c) { return !c.paid; });
    var owed = owing.reduce(function (a, c) { return a + (c.bal || 0); }, 0);
    var cred = credits.reduce(function (a, c) { return a + (+c.amt || 0); }, 0);
    return '<div class="card"><div class="cardhead"><h3>' + A('أرصدة العملاء', 'Customer balances') + '</h3>' + badge(num(owing.length + credits.length) + ' ' + A('حساب', 'accounts'), (owing.length + credits.length) ? 'warn' : '') + '</div>' +
      '<p class="hint">' + A('كل اللي ليه فلوس عند المحل (آجل) واللي ليه فلوس عندنا (رصيد دائن) في مكان واحد.', 'Everyone who owes the shop (on account) and everyone the shop owes (credit) in one place.') + '</p>' +
      '<div class="kpis">' + kpi(A('آجل على العملاء', 'Owed by customers'), money(owed), num(owing.length) + ' ' + A('عميل', 'customers'), owed ? 'warn' : '') +
      kpi(A('رصيد دائن عندنا', 'Credit we owe'), money(cred), num(credits.length) + ' ' + A('حالة', 'entries')) +
      kpi(A('إجمالي العملاء', 'Customers'), num(d.customers.length)) + '</div>' +
      table([{ h: A('العميل', 'Customer') }, { h: A('الهاتف', 'Phone') }, { h: A('آجل', 'On account'), c: 'n' }, { h: A('النقاط', 'Points'), c: 'n' }, { h: A('المستوى', 'Level') }],
        owing.slice(0, 12).map(function (c) { return ['<b>' + esc(L(c.name)) + '</b>', '<bdi class="ltr">' + esc(c.phone || '—') + '</bdi>', money(c.bal), num(c.points || 0), esc(c.level ? (levelOf(c.level) ? L(levelOf(c.level).name) : '') : '—')]; }),
        { empty: A('مفيش أرصدة آجلة', 'Nothing on account') }) +
      table([{ h: A('الاسم', 'Name') }, { h: A('المبلغ', 'Amount'), c: 'n' }, { h: A('ملاحظة', 'Note') }],
        credits.slice(0, 12).map(function (c) { return ['<b>' + esc(c.name) + '</b>', money(c.amt), esc(c.note || '')]; }),
        { empty: A('مفيش أرصدة دائنة', 'No credit balances') }) +
      '<p class="hint">' + A('كروت الهدايا هتيجي مع فكرة كارت الهدية (١٤٠) لما تتبني.', 'Gift cards will appear here once the gift-card idea (140) is built.') + '</p></div>';
  }
  /* --- auto level on sale + points redemption settle --- */
  var x3lastSale = (function () { var a = DB().sales; return a.length ? a[a.length - 1].id : null; })();
  var x3saving = false;
  var x3origSave = SM.save;
  SM.save = function () {
    var r = x3origSave.apply(this, arguments);
    if (!x3saving) { x3saving = true; try { x3afterSave(); } catch (e) {} x3saving = false; }
    return r;
  };
  function x3afterSave() {
    var d = DB(), a = d.sales; if (!a.length) return;
    var last = a[a.length - 1];
    if (last.id === x3lastSale) return;
    x3lastSale = last.id;
    var c = last.cust ? SM.find('customers', last.cust) : null;
    if (window.__X3REDEEM && c && window.__X3REDEEM.cust === c.id) {
      var rd = window.__X3REDEEM; window.__X3REDEEM = null;
      /* only the discount that actually landed on the invoice is paid for in points */
      var usedVal = SM.r2(Math.min(rd.val, +(last.cd || 0)));
      var ptsUsed = usedVal > 0 ? Math.min(rd.pts, Math.round(usedVal / ptValue())) : 0;
      if (ptsUsed > 0) {
        c.points = Math.max(0, (c.points || 0) - ptsUsed);
        c.ledger = c.ledger || []; c.ledger.push({ ts: last.ts, type: 'points', amt: -usedVal, ref: last.no });
        SM.audit('points_redeem', L(c.name) + ' · ' + num(ptsUsed) + ' ' + A('نقطة', 'points') + ' · ' + SM.moneyTxt(usedVal));
        try { x3origSave.call(SM); } catch (e) {}
        toast(A('اتخصمت ' + num(ptsUsed) + ' نقطة', num(ptsUsed) + ' points used'), 'ok');
      }
    }
    if (c) {
      var want = levelFor(c.points || 0);
      if (want && want !== (c.level || '')) {
        c.level = want;
        var lv = levelOf(want);
        SM.audit('level_up', L(c.name) + ' → ' + (lv ? L(lv.name) : want));
        try { x3origSave.call(SM); } catch (e) {}
        toast(A('العميل ' + L(c.name) + ' بقى ' + (lv ? L(lv.name) : ''), L(c.name) + ' is now ' + (lv ? L(lv.name) : '')), 'ok');
      }
    }
  }
  /* --- points + level at the till --- */
  function posCust() { return window.__X3CUST ? SM.find('customers', window.__X3CUST) : null; }
  function refreshPts() {
    var box = document.getElementById('x3pts'); if (!box) return;
    var c = posCust();
    if (!c) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    var lv = c.level ? levelOf(c.level) : null;
    var val = SM.r2((c.points || 0) * ptValue());
    box.innerHTML = '<div class="x3ptsin"><span>' + ic('user') + '<b>' + esc(L(c.name)) + '</b>' +
      (lv ? ' <em class="x3lv">' + esc(L(lv.name)) + ' ' + num(lv.pct) + '%</em>' : '') + '</span>' +
      '<span>' + A('النقاط', 'Points') + ': <b>' + num(c.points || 0) + '</b> = ' + money(val) + '</span>' +
      (val >= 1 ? '<button type="button" class="btn ghost sm" data-x3="ptuse">' + A('استخدم النقاط', 'Use points') + '</button>' : '<span class="sub">' + A('مش كفاية لخصم', 'Not enough for a discount') + '</span>') +
      '</div>';
  }
  function usePoints() {
    var c = posCust();
    if (!c) { toast(A('اختار عميل الأول', 'Pick a customer first'), 'warn'); return; }
    var pts = c.points || 0, val = SM.r2(pts * ptValue());
    if (val < 1) { toast(A('نقاطه مش كفاية', 'Not enough points'), 'warn'); return; }
    var b = document.getElementById('discbtn');
    if (!b) { toast(A('افتح شاشة البيع الأول', 'Open the sales screen first'), 'warn'); return; }
    b.click();
    setTimeout(function () {
      var ty = document.getElementById('d_t'), v = document.getElementById('d_v');
      if (!ty || !v) return;
      ty.value = 'amt'; v.value = String(val);
      var ap = [].slice.call(document.querySelectorAll('.ov .btn')).filter(function (x) { return (x.innerText || '').trim() === t('apply'); })[0];
      if (ap) ap.click();
      window.__X3REDEEM = { cust: c.id, pts: pts, val: val, ts: Date.now() };
      toast(A('الخصم بقى ' + SM.moneyTxt(val) + ' من النقاط', 'Discount set to ' + SM.moneyTxt(val) + ' from points'), 'ok');
    }, 400);
  }
  function applyPct(pct, label) {
    if (!(pct > 0)) return;
    var b = document.getElementById('discbtn'); if (!b) return;
    b.click();
    setTimeout(function () {
      var ty = document.getElementById('d_t'), v = document.getElementById('d_v');
      if (!ty || !v) return;
      ty.value = 'pct'; v.value = String(pct);
      var ap = [].slice.call(document.querySelectorAll('.ov .btn')).filter(function (x) { return (x.innerText || '').trim() === t('apply'); })[0];
      if (ap) ap.click();
      toast(A('اتطبق خصم ' + label + ' ' + num(pct) + '%', label + ' discount ' + num(pct) + '% applied'), 'ok');
    }, 400);
  }
  function applyLevelDiscount() {
    var c = posCust(); if (!c) return;
    var g = c.group ? groupOf(c.group) : null;
    if (g && g.tier) {
      var ts = document.getElementById('tiersel');
      if (ts && ts.value !== g.tier) { ts.value = g.tier; ts.dispatchEvent(new Event('change', { bubbles: true })); }
    }
    if (g && +g.disc > 0) { applyPct(+g.disc, L(g.name)); return; }
    if (c.level) { var lv = levelOf(c.level); if (lv && +lv.pct > 0) applyPct(+lv.pct, L(lv.name)); }
  }
  function syncLevels(silent) {
    var d = DB(), changed = 0;
    (d.customers || []).forEach(function (c) {
      var want = levelFor(c.points || 0);
      if ((c.level || '') !== want) { c.level = want; changed++; }
    });
    if (changed && !silent) { try { x3origSave.call(SM); } catch (e) {} }
    return changed;
  }
  setTimeout(function () { try { syncLevels(false); } catch (e) {} }, 2600);
  var oldPos16 = V.pos.render;
  V.pos.render = function () {
    var h = oldPos16.apply(this, arguments);
    return h.replace('<div class="cartlines" id="cartlines"></div>', '<div id="x3pts" class="x3pts" hidden></div><div class="cartlines" id="cartlines"></div>');
  };
  (function watchCart() {
    var mo = null;
    function attach() {
      var tgt = document.getElementById('ctot');
      if (!tgt) { setTimeout(attach, 700); return; }
      if (mo) mo.disconnect();
      mo = new MutationObserver(function () { refreshPts(); });
      mo.observe(tgt, { childList: true, subtree: true, characterData: true });
      refreshPts();
    }
    setTimeout(attach, 900);
  })();
  var oldCust16 = V.customers.render;
  V.customers.render = function () { return oldCust16.apply(this, arguments) + balancesCard(); };
  var oldSet16 = V.settings.render;
  V.settings.render = function () { return oldSet16.apply(this, arguments) + levelsCard(); };


  /* ================= 61: customer groups (price level + discount) ================= */
  function groups() {
    var st = DB().settings;
    if (!st.custGroups || !st.custGroups.length) st.custGroups = [
      { id: 'g1', name: ['جملة', 'Wholesale'], tier: 'w', disc: 0 },
      { id: 'g2', name: ['توصيل', 'Delivery'], tier: '', disc: 0 },
      { id: 'g3', name: ['جيران', 'Neighbours'], tier: '', disc: 2 }
    ];
    return st.custGroups;
  }
  function groupOf(id) { return groups().filter(function (g) { return g.id === id; })[0] || null; }
  function groupsCard() {
    var gs = groups(), d = DB();
    var counts = {};
    (d.customers || []).forEach(function (c) { if (c.group) counts[c.group] = (counts[c.group] || 0) + 1; });
    return '<div class="card"><div class="cardhead"><h3>' + A('مجموعات العملاء', 'Customer groups') + '</h3>' + badge(num(gs.length) + ' ' + A('مجموعة', 'groups'), 'ok') + '</div>' +
      '<p class="hint">' + A('كل مجموعة ليها سعر (مستوى سعر) أو خصم. لما الكاشير يختار عميل من مجموعة، السعر أو الخصم بيتطبق لوحده على الفاتورة.', 'Each group has its own price level or discount. When the cashier picks a customer from a group, the price level or discount applies to the invoice by itself.') + '</p>' +
      table([{ h: A('المجموعة', 'Group') }, { h: A('مستوى السعر', 'Price level') }, { h: A('خصم %', 'Discount %'), c: 'n' }, { h: A('عملاء', 'Customers'), c: 'n' }],
        gs.map(function (g) {
          return ['<b>' + esc(L(g.name)) + '</b>',
            '<select data-gtier="' + g.id + '"><option value="">' + A('سعر عادي', 'Normal price') + '</option>' +
            SM.tierDefs().map(function (x) { return '<option value="' + x.id + '"' + (g.tier === x.id ? ' selected' : '') + '>' + esc(L(x.name)) + ' ' + num(x.pct) + '%</option>'; }).join('') + '</select>',
            '<input type="number" min="0" max="30" step="0.5" data-gdisc="' + g.id + '" value="' + (+g.disc || 0) + '" style="width:80px">',
            num(counts[g.id] || 0)];
        }), { empty: A('مفيش مجموعات', 'No groups') }) +
      '<div class="inrow"><label class="fld"><span>' + A('مجموعة جديدة (عربي)', 'New group (Arabic)') + '</span><input id="g_n0" maxlength="20"></label>' +
      '<label class="fld"><span>' + A('بالإنجليزي', 'English') + '</span><input id="g_n1" class="ltr" maxlength="20"></label>' +
      '<button class="btn pri" data-x3="gadd">' + A('ضيف', 'Add') + '</button>' +
      '<button class="btn ghost" data-x3="gsave">' + t('save') + '</button></div>' +
      table([{ h: A('العميل', 'Customer') }, { h: A('المجموعة', 'Group') }],
        (d.customers || []).slice(0, 40).map(function (c) {
          return ['<b>' + esc(L(c.name)) + '</b>',
            '<select data-grp="' + c.id + '"><option value="">' + A('بدون مجموعة', 'No group') + '</option>' +
            gs.map(function (g) { return '<option value="' + g.id + '"' + (c.group === g.id ? ' selected' : '') + '>' + esc(L(g.name)) + '</option>'; }).join('') + '</select>'];
        }), { empty: A('مفيش عملاء', 'No customers') }) + '</div>';
  }
  /* ================= 87: import products from a CSV file ================= */
  function importCard() {
    return '<div class="card"><div class="cardhead"><h3>' + A('استيراد أصناف من ملف', 'Import items from a file') + '</h3>' + badge('CSV', '') + '</div>' +
      '<p class="hint">' + A('الأعمدة بالترتيب: الباركود، الاسم عربي، الاسم إنجليزي، القسم، الوحدة، سعر الشراء، سعر البيع، الكمية الافتتاحية. سيب سطر العناوين أو شيله، الاتنين شغالين. الأصناف اللي باركودها موجود بتتخطى.', 'Columns in order: barcode, Arabic name, English name, category, unit, cost, price, opening quantity. Keep or drop the header row, both work. Items whose barcode already exists are skipped.') + '</p>' +
      '<div class="inrow"><label class="fld full"><span>' + A('ملف CSV', 'CSV file') + '</span><input type="file" id="im_file" accept=".csv,.txt" data-imf="1"></label></div>' +
      '<label class="fld full"><span>' + A('أو الصق الأسطر هنا', 'Or paste the rows here') + '</span><textarea id="im_csv" rows="5" class="ltr" placeholder="6221000111111,لبن جهينة ١ لتر,Juhayna milk 1L,dairy,pc,20,25,24"></textarea></label>' +
      '<div class="rowbtns"><button class="btn ghost" data-x3="imtpl">' + ic('download') + A('نزّل نموذج', 'Download template') + '</button>' +
      '<button class="btn pri" data-x3="imdo">' + A('استورد', 'Import') + '</button></div>' +
      '<div class="hint" id="im_res"></div></div>';
  }
  function importRun() {
    var box = document.getElementById('im_csv'), res = document.getElementById('im_res');
    var raw = box ? String(box.value || '') : '';
    if (!raw.trim()) { if (res) res.textContent = A('مفيش أسطر للاستيراد', 'Nothing to import'); return; }
    var lines = raw.split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (!lines.length) return;
    var first = lines[0].toLowerCase();
    if (first.indexOf('code') >= 0 || first.indexOf('باركود') >= 0 || first.indexOf('barcode') >= 0) lines = lines.slice(1);
    var d = DB(), added = 0, skipped = 0, bad = 0;
    var catKeys = SM.CATS.map(function (c) { return c[0]; });
    lines.forEach(function (line) {
      var c = line.split(line.indexOf(';') >= 0 ? ';' : (line.indexOf('\t') >= 0 ? '\t' : ',')).map(function (x) { return x.trim().replace(/^"|"$/g, ''); });
      var code = c[0] || '', n0 = c[1] || '', n1 = c[2] || '', cat = (c[3] || '').toLowerCase(), unit = (c[4] || 'pc').toLowerCase();
      var cost = +c[5] || 0, price = +c[6] || 0, qty = +c[7] || 0;
      if (!code || !(price > 0) || (!n0 && !n1)) { bad++; return; }
      if (SM.byCode(code)) { skipped++; return; }
      if (catKeys.indexOf(cat) < 0) {
        var hit = SM.CATS.filter(function (x) { return x[1] === c[3] || x[2].toLowerCase() === (c[3] || '').toLowerCase(); })[0];
        cat = hit ? hit[0] : 'staples';
      }
      if (unit !== 'kg') unit = 'pc';
      if (!n0) n0 = n1; if (!n1) n1 = n0;
      var p = { id: SM.id('p', 'prod'), code: code, name: [n0, n1], cat: cat, unit: unit, cost: cost, price: price, tax: false, min: d.settings.lowDefault || 10, minF: d.settings.lowDefault || 10, minR: d.settings.lowDefault || 10, sup: (d.suppliers[0] || {}).id || '', active: true, tp: {} };
      d.products.push(p);
      if (qty) SM.move(p.id, 'floor', qty, 'import', 'استيراد');
      added++;
    });
    if (added) { SM.audit('import_products', num(added) + ' ' + A('صنف', 'items') + ' · ' + num(skipped) + ' ' + A('متخطي', 'skipped')); SM.save(); }
    if (res) res.innerHTML = '<b>' + A('اتضاف ' + num(added) + ' صنف', num(added) + ' items added') + '</b> · ' + A('متخطي ' + num(skipped) + ' (باركود موجود)', num(skipped) + ' skipped (barcode exists)') + ' · ' + A('سطور ناقصة ' + num(bad), num(bad) + ' incomplete rows');
    if (added) { toast(A('اتضاف ' + num(added) + ' صنف · متخطي ' + num(skipped) + ' · ناقص ' + num(bad), num(added) + ' added · ' + num(skipped) + ' skipped · ' + num(bad) + ' incomplete'), 'ok'); rerender(); }
  }
  var oldCust17 = V.customers.render;
  V.customers.render = function () { return oldCust17.apply(this, arguments) + groupsCard(); };
  var oldProd17 = V.products.render;
  V.products.render = function () { return oldProd17.apply(this, arguments) + importCard(); };


  /* ================= 117: quick weight buttons on the scale prompt ================= */
  (function quickWeights() {
    var seen = null;
    function inject() {
      var wk = document.getElementById('wk');
      if (!wk || wk === seen) return;
      seen = wk;
      var host = wk.parentNode;
      if (!host || document.getElementById('x3wq')) return;
      var row = document.createElement('div');
      row.id = 'x3wq'; row.className = 'rowbtns'; row.style.marginTop = '6px';
      row.innerHTML = [0.25, 0.5, 1, 2, 5].map(function (w) {
        return '<button type="button" class="btn ghost sm" data-wq="' + w + '">' + num(w) + ' ' + A('كجم', 'kg') + '</button>';
      }).join('');
      row.addEventListener('click', function (e) {
        var b = e.target.closest('[data-wq]'); if (!b) return;
        var el = document.getElementById('wk'); if (!el) return;
        el.value = b.getAttribute('data-wq');
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.focus();
      });
      host.appendChild(row);
    }
    var mo = new MutationObserver(function () { inject(); });
    mo.observe(document.body, { childList: true, subtree: true });
    setTimeout(inject, 1200);
  })();

  /* ================= 160: VAT report ================= */
  function vatCard() {
    var d = DB(), vat = +d.settings.vat || 0, byM = {}, tot = { gross: 0, net: 0, tax: 0, n: 0 };
    d.sales.forEach(function (sl) {
      if (sl.status !== 'done') return;
      var k = new Date(sl.ts).getFullYear() + '-' + String(new Date(sl.ts).getMonth() + 1).padStart(2, '0');
      byM[k] = byM[k] || { gross: 0, tax: 0, n: 0 };
      byM[k].gross = SM.r2(byM[k].gross + sl.total); byM[k].tax = SM.r2(byM[k].tax + (sl.tax || 0)); byM[k].n++;
      tot.gross = SM.r2(tot.gross + sl.total); tot.tax = SM.r2(tot.tax + (sl.tax || 0)); tot.n++;
    });
    tot.net = SM.r2(tot.gross - tot.tax);
    var months = Object.keys(byM).sort().reverse().slice(0, 12);
    return '<div class="card"><div class="cardhead"><h3>' + A('تقرير ضريبة القيمة المضافة', 'VAT report') + '</h3>' + badge(num(vat) + '%', 'ok') + '</div>' +
      '<p class="hint">' + A('الأسعار في السيستم شاملة الضريبة، فده بيطلّع الضريبة اللي جوه المبيعات شهر بشهر عشان تورّيها للمحاسب. مش محسوب ضريبة المشتريات.', 'Prices include VAT, so this pulls the VAT inside sales month by month for the accountant. Purchase VAT is not included.') + '</p>' +
      '<div class="kpis">' + kpi(A('إجمالي المبيعات', 'Sales total'), money(tot.gross), num(tot.n) + ' ' + A('فاتورة', 'invoices')) +
      kpi(A('منها ضريبة', 'VAT inside'), money(tot.tax), num(vat) + '%') + kpi(A('الصافي قبل الضريبة', 'Net before VAT'), money(tot.net)) + '</div>' +
      table([{ h: A('الشهر', 'Month') }, { h: A('فواتير', 'Invoices'), c: 'n' }, { h: A('إجمالي', 'Gross'), c: 'n' }, { h: A('ضريبة', 'VAT'), c: 'n' }, { h: A('صافي', 'Net'), c: 'n' }],
        months.map(function (k) { var m = byM[k]; return [k, num(m.n), money(m.gross), money(m.tax), money(SM.r2(m.gross - m.tax))]; }),
        { empty: A('مفيش مبيعات', 'No sales yet') }) + '</div>';
  }
  /* ================= 152: owner summary on the dashboard ================= */
  function ownerCard() {
    var d = DB(), now = new Date(), s0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var today = { rev: 0, n: 0, cash: 0 }, yest = { rev: 0 };
    var y0 = s0 - 86400e3;
    d.sales.forEach(function (sl) {
      if (sl.status !== 'done') return;
      if (sl.ts >= s0) { today.rev = SM.r2(today.rev + sl.total); today.n++; today.cash = SM.r2(today.cash + (sl.pay && sl.pay.cash || 0)); }
      else if (sl.ts >= y0) { yest.rev = SM.r2(yest.rev + sl.total); }
    });
    var low = d.products.filter(function (p) { return p.active !== false && SM.stock(p.id) <= (p.min || d.settings.lowDefault || 10); }).length;
    var exp = (d.products || []).filter(function (p) { var t = p.exp ? new Date(p.exp + 'T23:59:59').getTime() : 0; return t && t - Date.now() < 14 * 86400e3 && t > Date.now() - 86400e3; }).length;
    var delta = yest.rev > 0 ? Math.round((today.rev - yest.rev) / yest.rev * 100) : 0;
    return '<div class="card"><div class="cardhead"><h3>' + A('ملخص المالك النهاردة', 'Owner summary today') + '</h3>' + badge(SM.dtF(Date.now()).split(' ')[0], '') + '</div>' +
      '<div class="kpis">' + kpi(A('مبيعات النهاردة', 'Sales today'), money(today.rev), num(today.n) + ' ' + A('فاتورة', 'invoices'), 'pos') +
      kpi(A('كاش في الدرج من المبيعات', 'Cash taken today'), money(today.cash)) +
      kpi(A('مقارنة بأمس', 'vs yesterday'), (delta >= 0 ? '+' : '') + num(delta) + '%', money(yest.rev), delta >= 0 ? 'pos' : 'neg') +
      kpi(A('أصناف تحت الحد', 'Items under minimum'), num(low), '', low ? 'warn' : '') +
      kpi(A('قرب انتهاء الصلاحية', 'Expiring in 14 days'), num(exp), '', exp ? 'warn' : '') + '</div></div>';
  }
  var oldDash18 = V.dash.render;
  V.dash.render = function () { return ownerCard() + oldDash18.apply(this, arguments); };
  var oldRep18 = V.reports.render;
  V.reports.render = function () { return oldRep18.apply(this, arguments) + vatCard(); };


  /* ================= 88: a different price for the same item per branch ================= */
  function tillLoc() { var d = DB(); return (d.settings && d.settings.posLoc) || 'floor'; }
  function bPrice(p) { var m = (p && p.bp) || {}, v = m[tillLoc()]; return v > 0 ? v : null; }
  var oldTier39 = SM.tierPrice;
  SM.tierPrice = function (p, tier, d) {
    var bp = bPrice(p);
    if (bp == null) return oldTier39(p, tier, d);
    if (!tier) return bp;
    if (p.tp && p.tp[tier] > 0) return p.tp[tier];
    var defs = SM.tierDefs(d), x = null, i;
    for (i = 0; i < defs.length; i++) { if (defs[i].id === tier) { x = defs[i]; break; } }
    if (!x) return bp;
    return SM.r2(bp * (1 - (x.pct || 0) / 100));
  };
  function branchPriceCard() {
    var B = SM.branches(); if (!B.length) return '';
    var d = DB(), prods = (d.products || []).filter(function (p) { return p.active !== false; });
    var cur = tillLoc();
    var over = prods.filter(function (p) { return p.bp && Object.keys(p.bp).length; });
    var rows = over.map(function (p) {
      var r = ['<b>' + pname(p) + '</b>', money(p.price)];
      B.forEach(function (b) { var v = (p.bp || {})[b.id]; r.push(v > 0 ? '<b>' + money(v) + '</b>' : '<span class="sub">' + A('نفس السعر', 'same') + '</span>'); });
      r.push('<button class="btn ghost sm" data-x3bp="del" data-pid="' + esc(p.id) + '">' + A('مسح', 'clear') + '</button>');
      return r;
    });
    var heads = [{ h: A('الصنف', 'Item') }, { h: A('سعر المحل', 'Shop price'), c: 'n' }];
    B.forEach(function (b) { heads.push({ h: esc(L(b.name)), c: 'n' }); });
    heads.push({ h: '', c: 'act' });
    return '<div class="card"><div class="cardhead"><h3>' + A('سعر مختلف لكل فرع', 'A different price per branch') + '</h3>' + badge(SM.locName(cur), 'ok') + '</div>' +
      '<p class="hint">' + A('لو صنف سعره مختلف في فرع، حدده هنا. الكاشير بيحاسب بسعر الفرع اللي بتبيع منه، والموقع الحالي دلوقتي: ', 'If an item sells at a different price in a branch, set it here. The till charges the price of the branch it sells from, and the current place is: ') + esc(SM.locName(cur)) + '.</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('الصنف', 'Item') + '</span><select id="x3bp_p">' + prods.map(function (p) { return '<option value="' + esc(p.id) + '">' + pname(p) + ' — ' + money(p.price) + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="inrow">' + B.map(function (b, i) {
        return '<label class="fld"><span>' + esc(L(b.name)) + '</span><input type="number" min="0" step="0.25" data-bp-loc="' + esc(b.id) + '" id="x3bp_i' + i + '" placeholder="' + esc(A('نفس سعر المحل', 'same as shop')) + '"></label>';
      }).join('') + '</div>' +
      '<div class="inrow" style="margin-top:8px"><button class="btn pri" data-x3bp="save">' + A('حفظ سعر الفرع', 'Save branch price') + '</button></div>' +
      (rows.length ? table(heads, rows) : '<p class="hint">' + A('مفيش أسعار فروع مختلفة لحد الآن.', 'No branch prices set yet.') + '</p>') + '</div>';
  }
  var oldBranchesTab39 = V.reports.t_branches;
  V.reports.t_branches = function () { return oldBranchesTab39.apply(this, arguments) + branchPriceCard(); };
  /* the cashier grid shows the price of the place it sells from, so a branch override is visible there too */
  function tileFix39() {
    [].forEach.call(document.querySelectorAll('.tile[data-pid]'), function (el) {
      var p = SM.prod(el.getAttribute('data-pid')); if (!p) return;
      var bp = bPrice(p); if (bp == null) return;
      var tp = el.querySelector('.tp'); if (!tp) return;
      tp.innerHTML = '<s class="was">' + money(p.price) + '</s> ' + money(bp) + (p.unit === 'kg' ? '/' + A('كجم', 'kg') : '');
      el.setAttribute('title', A('سعر فرع ', 'branch price ') + SM.locName(tillLoc()));
    });
  }
  var oldPos39 = V.pos.render;
  V.pos.render = function () { var h = oldPos39.apply(this, arguments); setTimeout(tileFix39, 0); return h; };

  /* ================= 146: label designer ================= */
  function lblDesign() {
    var d = DB();
    d.settings.lblDesign = d.settings.lblDesign || { fs: 'm', name: true, price: true, bar: true, code: true };
    return d.settings.lblDesign;
  }
  function lblSizeMM() { var q = String(DB().settings.lblSize || '50x30').split('x'); return [parseFloat(q[0]) || 50, parseFloat(q[1]) || 30]; }
  function myLabel(p, w, h, D) {
    var small = w <= 40, bh = Math.max(5, Math.round(h * (D.qr ? 0.26 : (small ? 0.36 : 0.4))));
    var px = D.fs === 's' ? 10 : (D.fs === 'l' ? 16 : 12);
    return '<div class="lbl' + (small ? ' sm' : '') + (w >= 100 ? ' xl' : '') + '" style="width:' + w + 'mm;height:' + h + 'mm">' +
      (D.name ? '<div class="ln" style="font-size:' + px + 'px">' + pname(p) + '</div>' : '') +
      (D.bar ? SM.bcSVG(p.code, bh) : '') +
      (D.code ? '<div class="lc cd" style="font-size:' + Math.max(7, px - 3) + 'px">' + esc(p.code) + '</div>' : '') +
      (D.price ? '<div class="lp" style="font-size:' + (px + 4) + 'px">' + money(p.price) + (p.unit === 'kg' ? '<small>/' + A('كجم', 'kg') + '</small>' : '') + '</div>' : '') +
      (D.qr ? '<div class="lblqr">' + qrSVG(appUrl('item', p.code), Math.max(30, Math.round(h * 0.9))) + '</div>' : '') +
      '</div>';
  }
  function lblDesignCard() {
    var D = lblDesign(), sz = lblSizeMM(), p0 = (DB().products || [])[0];
    return '<div class="card"><div class="cardhead"><h3>' + A('مصمم الملصق', 'Label designer') + '</h3>' + badge(sz[0] + ' × ' + sz[1] + ' mm', 'ok') + '</div>' +
      '<p class="hint">' + A('اختار الحقول وحجم الخط، شوف المعاينة، وبعدين اطبع المحدد بالتصميم ده.', 'Pick the fields and the font size, check the preview, then print the selected items with this design.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('حجم الخط', 'Font size') + '</span><select id="x3ld_fs">' + X.opts([['s', A('صغير', 'Small')], ['m', A('عادي', 'Normal')], ['l', A('كبير', 'Large')]], D.fs) + '</select></label></div>' +
      '<div class="inrow">' + [['name', A('اسم الصنف', 'Item name')], ['price', A('السعر', 'Price')], ['bar', A('رسم الباركود', 'Barcode bars')], ['code', A('رقم الباركود', 'Barcode number')], ['qr', A('كود QR للصنف', 'QR to the item page')]].map(function (f) {
        return '<label style="display:inline-flex;align-items:center;gap:6px;margin:4px 10px"><input type="checkbox" data-x3ldf="' + f[0] + '"' + (D[f[0]] ? ' checked' : '') + '> ' + f[1] + '</label>';
      }).join('') + '</div>' +
      '<div class="lblprev" id="x3ldprev">' + (p0 ? '<div class="lblframe">' + myLabel(p0, sz[0], sz[1], D) + '</div>' : '') + '</div>' +
      '<button class="btn pri" data-x3ld="print">' + ic('print') + ' ' + A('طباعة المحدد بالتصميم', 'Print selected with this design') + '</button></div>';
  }
  var oldLbl39 = V.labels.render;
  V.labels.render = function () { return oldLbl39.apply(this, arguments) + lblDesignCard(); };

  /* ================= 151: printed customer statement ================= */
  function payAr39(k) {
    var m = { cash: A('كاش', 'Cash'), card: A('بطاقة', 'Card'), wallet: A('محفظة', 'Wallet'), instapay: A('إنستاباي', 'InstaPay'), credit: A('آجل', 'Credit') };
    return m[k] || k;
  }
  function stmtCard() {
    var cs = (DB().customers || []); if (!cs.length) return '';
    return '<div class="card"><div class="cardhead"><h3>' + A('كشف حساب مطبوع للعميل', 'Printed customer statement') + '</h3></div>' +
      '<p class="hint">' + A('كشف فيه كل فواتير العميل ومرتجعاته ومدفوعاته ورصيده، يتطبع ورق أو PDF.', 'A statement with every invoice, return, payment and the balance, printed on paper or as PDF.') + '</p>' +
      '<div class="inrow"><label class="fld"><span>' + A('العميل', 'Customer') + '</span><select id="x3st_c">' + cs.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(L(c.name)) + ' — ' + esc(c.phone) + '</option>'; }).join('') + '</select></label>' +
      '<button class="btn pri" data-x3st="print">' + ic('print') + ' ' + A('طباعة الكشف', 'Print statement') + '</button></div></div>';
  }
  var oldCust39 = V.customers.render;
  V.customers.render = function () { return oldCust39.apply(this, arguments) + stmtCard(); };
  function stmtDoc(c) {
    var d = DB(), shop = d.settings || {};
    var ss = (d.sales || []).filter(function (s) { return s.cust === c.id; }).slice().sort(function (a, b) { return a.ts - b.ts; });
    var rets = (d.returns || []).filter(function (r) { var s = SM.find('sales', r.sale); return s && s.cust === c.id; });
    var tot = 0, paid = 0, ret = 0;
    var rows = ss.map(function (s) {
      tot = SM.r2(tot + s.total);
      var ks = Object.keys(s.pay || {}).filter(function (k) { return s.pay[k]; });
      paid = SM.r2(paid + ks.filter(function (k) { return k !== 'credit'; }).reduce(function (a, k) { return a + s.pay[k]; }, 0));
      return ['<span class="cd">' + esc(s.no) + '</span>', SM.dtF(s.ts), num(s.lines.length), money(s.total), ks.map(function (k) { return payAr39(k); }).join(' + ')];
    });
    rets.forEach(function (r) { ret = SM.r2(ret + (r.refund || 0)); });
    var retRows = rets.map(function (r) { return ['<span class="cd">' + esc((SM.find('sales', r.sale) || {}).no || '-') + '</span>', SM.dtF(r.ts), money(r.refund || 0)]; });
    return '<div class="docstmt">' +
      '<div class="dhead"><div><b style="font-size:18px">' + esc(L(shop.name) || '') + '</b><div class="sub">' + esc(L(shop.addr) || '') + '</div><div class="sub ltr">' + esc(shop.phone || '') + '</div></div>' +
      '<div style="text-align:end"><b>' + A('كشف حساب عميل', 'Customer statement') + '</b><div class="sub">' + SM.dtF(Date.now()) + '</div></div></div>' +
      '<div class="kvs" style="margin:10px 0"><div><span>' + A('العميل', 'Customer') + '</span><b>' + esc(L(c.name)) + '</b></div><div><span>' + A('الموبايل', 'Phone') + '</span><b class="ltr">' + esc(c.phone || '') + '</b></div>' +
      '<div><span>' + A('فواتير', 'Invoices') + '</span><b>' + num(ss.length) + '</b></div><div><span>' + A('إجمالي المشتريات', 'Total purchases') + '</span><b>' + money(tot) + '</b></div>' +
      '<div><span>' + A('مرتجعات', 'Returns') + '</span><b>' + money(ret) + '</b></div><div><span>' + A('مدفوع', 'Paid') + '</span><b>' + money(paid) + '</b></div>' +
      '<div><span>' + A('الرصيد المستحق', 'Balance due') + '</span><b>' + money(c.bal || 0) + '</b></div></div>' +
      (rows.length ? table([{ h: A('فاتورة', 'Invoice') }, { h: A('التاريخ', 'Date') }, { h: A('أصناف', 'Items'), c: 'n' }, { h: A('الإجمالي', 'Total'), c: 'n' }, { h: A('الدفع', 'Payment') }], rows) : '<p>' + A('مفيش فواتير للعميل ده.', 'No invoices for this customer.') + '</p>') +
      (retRows.length ? '<h3 style="margin-top:10px">' + A('المرتجعات', 'Returns') + '</h3>' + table([{ h: A('فاتورة', 'Invoice') }, { h: A('التاريخ', 'Date') }, { h: A('المبلغ', 'Amount'), c: 'n' }], retRows) : '') +
      '<p class="hint" style="margin-top:10px">' + A('الكشف صادر من ', 'Issued from ') + esc(L(shop.name) || '') + ' — ' + SM.dtF(Date.now()) + '</p></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-x3bp],[data-x3ld],[data-x3st]') : null; if (!b) return;
    var d = DB();
    if (b.getAttribute('data-x3bp')) {
      var act = b.getAttribute('data-x3bp');
      if (act === 'save') {
        var pid = (document.getElementById('x3bp_p') || {}).value, p = pid && SM.prod(pid); if (!p) return;
        p.bp = p.bp || {}; var n = 0;
        [].forEach.call(document.querySelectorAll('[data-bp-loc]'), function (el) {
          var loc = el.getAttribute('data-bp-loc'); if (!loc) return;
          var v = SM.r2(parseFloat(el.value) || 0);
          if (v > 0) { p.bp[loc] = v; n++; } else { delete p.bp[loc]; }
        });
        SM.save(); SM.audit('branch_price', L(p.name) + ' · ' + n);
        toast(n ? A('سعر الفرع اتحفظ', 'Branch price saved') : A('سعر الفرع اتمسح', 'Branch price cleared'), 'ok');
        rerender(); return;
      }
      if (act === 'del') {
        var q = SM.prod(b.getAttribute('data-pid')); if (!q) return;
        delete q.bp; SM.save(); toast(A('اتمسح', 'Cleared'), 'ok'); rerender(); return;
      }
    }
    if (b.getAttribute('data-x3ld') === 'print') {
      var D = lblDesign(), sz = lblSizeMM(), items = [];
      [].forEach.call(document.querySelectorAll('[data-pick]'), function (cb) {
        if (!cb.checked) return;
        var id = cb.getAttribute('data-pick'), p = SM.prod(id); if (!p) return;
        var ci = document.querySelector('[data-copies="' + id + '"]');
        var n = Math.max(1, Math.min(500, Math.floor(parseFloat((ci || {}).value) || 1)));
        items.push({ p: p, n: n });
      });
      if (!items.length) { toast(A('اختار أصناف الأول', 'Pick items first'), 'warn'); return; }
      X.pfOpen(A('ملصقات بتصميمك', 'Your label design'), function (f) {
        var all = []; items.forEach(function (it) { for (var i = 0; i < it.n; i++) all.push(it.p); });
        if (f.k === 'roll') return all.map(function (p) { return '<div class="rollpage" style="width:' + sz[0] + 'mm;height:' + sz[1] + 'mm">' + myLabel(p, sz[0], sz[1], D) + '</div>'; }).join('');
        var cols = Math.max(1, Math.floor((210 - 16) / sz[0]));
        return '<div class="lsheet" style="grid-template-columns:repeat(' + cols + ',' + sz[0] + 'mm)">' + all.map(function (p) { return myLabel(p, sz[0], sz[1], D); }).join('') + '</div>';
      }, { noLang: true, kind: 'labels', start: 'sheet', formats: [
        { k: 'sheet', label: A('ورق A4', 'A4 sheet'), w: 210, h: 297, m: 8, t: 'lbl-sheet' },
        { k: 'roll', label: A('رول', 'Roll'), w: sz[0], h: sz[1], m: 0, t: 'lbl-roll' }] });
      return;
    }
    if (b.getAttribute('data-x3st') === 'print') {
      var cid = (document.getElementById('x3st_c') || {}).value, c = cid && SM.find('customers', cid); if (!c) return;
      X.pfOpen(A('كشف حساب', 'Statement'), function () { return stmtDoc(c); }, { noLang: true, kind: 'statement', start: 'a4', formats: [
        { k: 'a4', label: 'A4', w: 210, h: 297, m: 12, t: 'a4' }] });
      return;
    }
  });
  document.addEventListener('change', function (e) {
    var f = e.target.getAttribute && e.target.getAttribute('data-x3ldf');
    var fs = e.target.id === 'x3ld_fs';
    if (!f && !fs) return;
    var D = lblDesign();
    if (f) { D[f] = !!e.target.checked; }
    if (fs) { D.fs = e.target.value; }
    SM.save();
    var sz = lblSizeMM(), p0 = (DB().products || [])[0], box = document.getElementById('x3ldprev');
    if (box && p0) box.innerHTML = '<div class="lblframe">' + myLabel(p0, sz[0], sz[1], D) + '</div>';
  });


  /* ================= 149 + 148: QR codes on the invoice and on the shelf label ================= */

  function qrSVG(text, px) {
    if (!window.QR) return '';
    var r = window.QR.make(text), n = r.size, quiet = 2, dim = n + quiet * 2, d = '', i, j;
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) if (r.m[i][j]) d += 'M' + (j + quiet) + ' ' + (i + quiet) + 'h1v1h-1z';
    return '<svg class="x3qr" viewBox="0 0 ' + dim + ' ' + dim + '" width="' + (px || 96) + '" height="' + (px || 96) + '" shape-rendering="crispEdges" role="img" aria-label="QR"><rect width="' + dim + '" height="' + dim + '" fill="#fff"/><path d="' + d + '" fill="#000"/></svg>';
  }
  function appUrl(param, val) { return location.origin + location.pathname + '?' + param + '=' + encodeURIComponent(val); }
  function qrSet() { var s = DB().settings; s.qr = s.qr || { inv: true }; if (s.qr.inv == null) s.qr.inv = true; return s.qr; }
  function injectInvQR() {
    var doc = document.getElementById('pfDoc'); if (!doc) return;
    if (doc.querySelector('#x3qrbox')) return;
    var el = doc.querySelector('.dno b.ltr'); if (!el) return;
    var no = (el.textContent || '').trim();
    var sale = (DB().sales || []).filter(function (s) { return s.no === no; })[0];
    if (!sale || !qrSet().inv) return;
    var box = document.createElement('div'); box.id = 'x3qrbox'; box.className = 'x3qrbox';
    box.innerHTML = qrSVG(appUrl('inv', no), 84) + '<div class="x3qrcap">' + A('امسح الكود تفتح نسخة رقمية من الفاتورة', 'Scan for the digital copy of this invoice') + '<div class="ltr sub">' + esc(no) + '</div></div>';
    doc.appendChild(box);
  }
  qrStyles();
  var moQr = new MutationObserver(function () { if (document.getElementById('pfDoc')) injectInvQR(); });
  moQr.observe(document.body, { childList: true, subtree: true });
  var oldPf41 = X.pfOpen;
  X.pfOpen = function () { var r = oldPf41.apply(X, arguments); setTimeout(injectInvQR, 40); return r; };
  function qrStyles() {
    var css = '#x3qrbox{display:flex;gap:10px;align-items:center;justify-content:flex-start;margin-top:10px;padding-top:8px;border-top:1px dashed #bbb}'
      + '#x3qrbox .x3qrcap{font-size:11px;line-height:1.5}'
      + '.x3qr{display:block;background:#fff}'
      + '#x3pub{position:fixed;inset:0;background:rgba(10,20,40,.55);display:flex;align-items:center;justify-content:center;z-index:9999;padding:16px}'
      + '#x3pub .x3pubcard{background:#fff;border-radius:14px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:18px;color:#12213a}'
      + '#x3pub .x3pubcard h3{margin:0 0 4px}#x3pub .x3pubcard table{width:100%;border-collapse:collapse;margin:8px 0;font-size:13px}'
      + '#x3pub .x3pubcard th,#x3pub .x3pubcard td{border-bottom:1px solid #e6e9ef;padding:4px 6px;text-align:start}'
      + '#x3pub .x3pubcard .pubtot{display:flex;justify-content:space-between;font-weight:700;margin-top:6px}'
      + '.lblqr{display:flex;justify-content:center;align-items:center;line-height:0;margin-top:2px}'
      + '.lblqr .x3qr{border:1px solid #ddd}';
    var st = document.createElement('style'); st.id = 'x3qrcss'; st.textContent = css;
    if (!document.getElementById('x3qrcss')) document.head.appendChild(st);
  }
  function pubHead(title) {
    var sh = DB().settings || {};
    return '<div style="display:flex;justify-content:space-between;align-items:start;gap:10px;border-bottom:2px solid #12213a;padding-bottom:8px"><div><b style="font-size:17px">' + esc(L(sh.name) || '') + '</b><div class="sub">' + esc(L(sh.addr) || '') + '</div><div class="sub ltr">' + esc(sh.phone || '') + '</div></div><div style="text-align:end"><b>' + title + '</b></div></div>';
  }
  function invPublic(s) {
    var rows = s.lines.map(function (l) { return '<tr><td>' + esc(L(l.name)) + '</td><td>' + qtyS(l.qty) + '</td><td>' + money(l.price) + '</td><td>' + money(l.amt != null ? l.amt : l.net) + '</td></tr>'; }).join('');
    return pubHead(A('فاتورة رقمية', 'Digital invoice')) + '<h3 class="ltr" style="margin:8px 0 2px">' + esc(s.no) + '</h3><div class="sub">' + SM.dtF(s.ts) + '</div>' +
      '<table><thead><tr><th>' + A('الصنف', 'Item') + '</th><th>' + A('كمية', 'Qty') + '</th><th>' + A('سعر', 'Price') + '</th><th>' + A('إجمالي', 'Amount') + '</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="pubtot"><span>' + A('الإجمالي', 'Total') + '</span><span>' + money(s.total) + '</span></div>' +
      '<div class="sub" style="margin-top:8px">' + A('نسخة رقمية من الفاتورة، بتتفتح على أي جهاز عليه بيانات المحل.', 'Digital copy of the invoice, shown on any device that holds the shop data.') + '</div>';
  }
  function itemPublic(p) {
    var st = SM.stock(p.id), sh = DB().settings || {};
    return pubHead(A('صفحة الصنف', 'Item page')) + '<h3 style="margin:8px 0 2px">' + esc(L(p.name)) + '</h3>' +
      '<div class="pubtot"><span>' + A('السعر', 'Price') + '</span><span>' + money(p.price) + (p.unit === 'kg' ? ' / ' + A('كجم', 'kg') : '') + '</span></div>' +
      '<div class="sub" style="margin-top:6px">' + A('الكود', 'Code') + ': <bdi class="ltr">' + esc(p.code) + '</bdi> · ' + A('القسم', 'Category') + ': ' + esc(SM.catName(p.cat)) + '</div>' +
      '<div class="sub">' + A('المتاح', 'In stock') + ': ' + qtyS(st) + ' ' + A('وحدة', 'units') + '</div>' +
      (p.exp ? '<div class="sub">' + A('الصلاحية', 'Expiry') + ': ' + esc(p.exp) + '</div>' : '') +
      '<div class="sub" style="margin-top:8px">' + esc(L(sh.name) || '') + ' · <bdi class="ltr">' + esc(sh.phone || '') + '</bdi></div>';
  }
  function notFound(val) {
    return pubHead(A('مش موجود', 'Not found')) + '<p style="margin-top:10px">' + A('مفيش حاجة بالكود ', 'Nothing matches ') + '<bdi class="ltr">' + esc(val) + '</bdi>. ' + A('لو الجهاز ده مفيهوش بيانات المحل، افتح الكود من جهاز الكاشير.', 'If this device has no shop data, open the code from the till device.') + '</p>';
  }
  function deepLink() {
    var q; try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var mode = q.get('inv') ? 'inv' : (q.get('item') ? 'item' : null); if (!mode) return;
    var val = q.get(mode), html;
    if (mode === 'inv') {
      var s = (DB().sales || []).filter(function (x) { return x.no === val; })[0];
      html = s ? invPublic(s) : notFound(val);
    } else {
      var p = (DB().products || []).filter(function (x) { return x.code === val || x.id === val; })[0];
      html = p ? itemPublic(p) : notFound(val);
    }
    qrStyles();
    var ov = document.createElement('div'); ov.id = 'x3pub';
    ov.innerHTML = '<div class="x3pubcard">' + html + '<div style="margin-top:12px"><button class="btn ghost" id="x3pubx">' + A('قفل', 'Close') + '</button></div></div>';
    document.body.appendChild(ov);
    document.getElementById('x3pubx').addEventListener('click', function () { if (ov.parentNode) ov.parentNode.removeChild(ov); });
  }
  function qrCard() {
    var q = qrSet();
    return '<div class="card"><div class="cardhead"><h3>' + A('كود QR على الفاتورة', 'QR code on the invoice') + '</h3></div>' +
      '<p class="hint">' + A('لما تطبع فاتورة، الكود بيتطبع معاها ويفتح نسخة رقمية من الفاتورة على الموبايل.', 'When an invoice is printed the code goes with it and opens a digital copy of the invoice on a phone.') + '</p>' +
      '<label style="display:inline-flex;align-items:center;gap:8px"><input type="checkbox" data-x3qr="inv"' + (q.inv ? ' checked' : '') + '> ' + A('اطبع الكود على الفاتورة', 'Print the code on the invoice') + '</label>' +
      '<p class="hint sub">' + A('الكود بيفتح الصفحة على أي متصفح فيه بيانات المحل (النسخة دي محلية، مفيش سيرفر).', 'The code opens the page in any browser that holds the shop data (this copy is local, there is no server).') + '</p></div>';
  }
  var oldSet41 = V.settings.render;
  V.settings.render = function () { return oldSet41.apply(this, arguments) + qrCard(); };
  document.addEventListener('change', function (e) {
    var k = e.target.getAttribute && e.target.getAttribute('data-x3qr'); if (!k) return;
    var q = qrSet(); q[k] = !!e.target.checked; SM.save();
    toast(A('اتحفظ', 'Saved'), 'ok');
    if (document.getElementById('pfDoc')) injectInvQR();
  });
  setTimeout(function () { try { qrStyles(); deepLink(); } catch (e) {} }, 700);

  /* app4.js picks these up so the file stays under the editor paste limit */
  window.__SMX3 = { A: A, kpi: kpi, DB: DB, pname: pname, payAr: payAr39, qrSVG: qrSVG, appUrl: appUrl, toast: toast };
  window.__SMX_EXT = { build: '2026-12-11', ver: 45, tabs: TABS.map(function (x) { return x[0]; }) };
  /* the first paint happened before this file loaded, so re-render the current view once */
  try { if (X.view) X.show(X.view); } catch (e) {}
})();
