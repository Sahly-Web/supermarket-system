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
      foot: [{ label: t('cancel'), cls: 'ghost pri', fn: function () { X.closeModal && X.closeModal(); } },
        { label: A('سجّل المرتجع', 'Record return'), cls: 'danger', fn: function () {
          var r = document.getElementById('br_r'), n = document.getElementById('br_n');
          x.status = 'back'; x.backReason = r ? r.value : ''; x.backNote = n ? n.value : ''; x.backAt = Date.now();
          SM.save(); toast(A('اتسجل المرتجع', 'Return recorded'), 'ok');
          if (X.closeModal) X.closeModal(); else { var cb = document.querySelector('.modal .x'); if (cb) cb.click(); }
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
  V.purchases.render = function () { return oldPur14.apply(this, arguments) + draftCard() + matchCard() + dueCard(); };

  /* wire the new cards into the existing views */
  var oldCust2 = V.customers.render;
  V.customers.render = function () { return oldCust2.apply(this, arguments) + custCard() + creditCard(); };
  var oldSales2 = V.sales.render;
  V.sales.render = function () { return oldSales2.apply(this, arguments) + salesCard(); };
  var oldInv3 = V.inventory.render;
  V.inventory.render = function () { return oldInv3.apply(this, arguments) + subCard(); };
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
    if (act === 'resadd') { resAdd(); e.preventDefault(); return; }
    if (act === 'resdone') { resSet(id, 'sold'); e.preventDefault(); return; }
    if (act === 'rescancel') { resSet(id, 'canceled'); e.preventDefault(); return; }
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

  window.__SMX_EXT = { build: '2026-12-11', ver: 18, tabs: TABS.map(function (x) { return x[0]; }) };
  /* the first paint happened before this file loaded, so re-render the current view once */
  try { if (X.view) X.show(X.view); } catch (e) {}
})();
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
      foot: [{ label: t('cancel'), cls: 'ghost pri', fn: function () { X.closeModal && X.closeModal(); } },
        { label: A('سجّل المرتجع', 'Record return'), cls: 'danger', fn: function () {
          var r = document.getElementById('br_r'), n = document.getElementById('br_n');
          x.status = 'back'; x.backReason = r ? r.value : ''; x.backNote = n ? n.value : ''; x.backAt = Date.now();
          SM.save(); toast(A('اتسجل المرتجع', 'Return recorded'), 'ok');
          if (X.closeModal) X.closeModal(); else { var cb = document.querySelector('.modal .x'); if (cb) cb.click(); }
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
  V.purchases.render = function () { return oldPur14.apply(this, arguments) + draftCard() + matchCard() + dueCard(); };

  /* wire the new cards into the existing views */
  var oldCust2 = V.customers.render;
  V.customers.render = function () { return oldCust2.apply(this, arguments) + custCard() + creditCard(); };
  var oldSales2 = V.sales.render;
  V.sales.render = function () { return oldSales2.apply(this, arguments) + salesCard(); };
  var oldInv3 = V.inventory.render;
  V.inventory.render = function () { return oldInv3.apply(this, arguments) + subCard(); };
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
    if (act === 'resadd') { resAdd(); e.preventDefault(); return; }
    if (act === 'resdone') { resSet(id, 'sold'); e.preventDefault(); return; }
    if (act === 'rescancel') { resSet(id, 'canceled'); e.preventDefault(); return; }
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

  window.__SMX_EXT = { build: '2026-12-11', ver: 18, tabs: TABS.map(function (x) { return x[0]; }) };
  /* the first paint happened before this file loaded, so re-render the current view once */
  try { if (X.view) X.show(X.view); } catch (e) {}
})();
