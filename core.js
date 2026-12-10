/* Sahly Super — core: language, formatting, store, barcode, stock, sale maths, seed data */
(function (W) {
  'use strict';
  var SM = W.SM = W.SM || {};
  var LS_DB = 'sahly-super-v1', LS_LANG = 'sahly-super-lang';

  /* ---------- language ---------- */
  var lang = 'ar';
  try { lang = localStorage.getItem(LS_LANG) || 'ar'; } catch (e) {}
  if (lang !== 'ar' && lang !== 'en') lang = 'ar';
  var override = null;
  SM.lang = function () { return override || lang; };
  SM.setLang = function (l) { lang = l; try { localStorage.setItem(LS_LANG, l); } catch (e) {} };
  SM.withLang = function (l, fn) { var o = override; override = l; try { return fn(); } finally { override = o; } };
  SM.isAr = function () { return SM.lang() === 'ar'; };
  SM.t = function (k) {
    var e = SM.D[k], s;
    if (!e) { if (W.console) console.warn('missing i18n key', k); return k; }
    s = e[SM.isAr() ? 0 : 1];
    for (var i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(arguments[i]);
    return s;
  };
  /* pick text from [ar,en] pair or plain string */
  SM.L = function (x) { return Array.isArray(x) ? x[SM.isAr() ? 0 : 1] : (x == null ? '' : x); };

  /* ---------- formatting ---------- */
  var nfCache = {};
  function nf(dec, group) {
    var k = SM.lang() + dec + group;
    if (!nfCache[k]) nfCache[k] = new Intl.NumberFormat(SM.isAr() ? 'ar-EG' : 'en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: group !== false });
    return nfCache[k];
  }
  SM.num = function (n, dec) { n = +n || 0; if (dec == null) dec = (Math.abs(n % 1) < 1e-9) ? 0 : (Math.abs(n * 10 % 1) < 1e-9 ? 1 : (Math.abs(n * 100 % 1) < 1e-9 ? 2 : 3)); return nf(dec).format(n); };
  SM.money = function (n) { n = +n || 0; var s = nf(2).format(Math.abs(n)); s = (n < 0 ? '-' : '') + s; return '<bdi class="mny">' + (SM.isAr() ? s + ' ج.م' : 'EGP ' + s) + '</bdi>'; };
  SM.moneyTxt = function (n) { n = +n || 0; var s = nf(2).format(Math.abs(n)); s = (n < 0 ? '-' : '') + s; return SM.isAr() ? s + ' ج.م' : 'EGP ' + s; };
  SM.moneyTxt = function (n) { n = +n || 0; var s = (n < 0 ? '-' : '') + nf(2).format(Math.abs(n)); return SM.isAr() ? s + ' ج.م' : 'EGP ' + s; };
  SM.pct = function (n) { return nf(0).format(+n || 0) + '%'; };
  function loc() { return SM.isAr() ? 'ar-EG' : 'en-GB'; }
  SM.dateF = function (ts) { return new Date(ts).toLocaleDateString(loc(), { year: 'numeric', month: 'short', day: 'numeric' }); };
  SM.timeF = function (ts) { return new Date(ts).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', hour12: !SM.isAr() ? true : true }); };
  SM.dtF = function (ts) { return SM.dateF(ts) + ' ' + SM.timeF(ts); };
  /* ---------- expiry ---------- */
  SM.expDays = function (p) {
    if (!p || !p.exp) return null;
    var t = new Date(p.exp + 'T23:59:59').getTime();
    if (isNaN(t)) return null;
    return Math.ceil((t - Date.now()) / 86400e3);
  };
  SM.expState = function (p) {
    var d = SM.expDays(p);
    if (d === null) return '';
    if (d < 0) return 'expired';
    if (d <= 7) return 'soon';
    if (d <= 30) return 'near';
    return 'ok';
  };
  SM.seedExp = function (d) {
    var perish = { dairy: 1, meat: 1, produce: 1, bakery: 1, frozen: 1 };
    d.products.forEach(function (p, i) {
      if (p.exp !== undefined) return;
      if (!perish[p.cat]) { p.exp = ''; return; }
      var days = [-3, 2, 5, 9, 14, 21, 30, 45, 60, 90][(i * 7 + 3) % 10];
      p.exp = SM.dayKey(Date.now() + days * 86400e3);
    });
  };

  SM.dayKey = function (ts) { var d = new Date(ts); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); };
  SM.dayLabel = function (key) { var p = key.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(loc(), { month: 'short', day: 'numeric' }); };
  SM.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  SM.r2 = function (n) { return Math.round((+n + Number.EPSILON) * 100) / 100; };
  SM.r3 = function (n) { return Math.round((+n + Number.EPSILON) * 1000) / 1000; };

  /* ---------- Code 128 (set B) ---------- */
  var BCTAB = '11011001100,11001101100,11001100110,10010011000,10010001100,10001001100,10011001000,10011000100,10001100100,11001001000,11001000100,11000100100,10110011100,10011011100,10011001110,10111001100,10011101100,10011100110,11001110010,11001011100,11001001110,11011100100,11001110100,11101101110,11101001100,11100101100,11100100110,11101100100,11100110100,11100110010,11011011000,11011000110,11000110110,10100011000,10001011000,10001000110,10110001000,10001101000,10001100010,11010001000,11000101000,11000100010,10110111000,10110001110,10001101110,10111011000,10111000110,10001110110,11101110110,11010001110,11000101110,11011101000,11011100010,11011101110,11101011000,11101000110,11100010110,11101101000,11101100010,11100011010,11101111010,11001000010,11110001010,10100110000,10100001100,10010110000,10010000110,10000101100,10000100110,10110010000,10110000100,10011010000,10011000010,10000110100,10000110010,11000010010,11001010000,11110111010,11000010100,10001111010,10100111100,10010111100,10010011110,10111100100,10011110100,10011110010,11110100100,11110010100,11110010010,11011011110,11011110110,11110110110,10101111000,10100011110,10001011110,10111101000,10111100010,11110101000,11110100010,10111011110,10111101110,11101011110,11110101110,11010000100,11010010000,11010011100,1100011101011'.split(',');
  SM.bcBits = function (v) {
    v = String(v == null ? '' : v).replace(/[^\x20-\x7E]/g, '');
    if (!v) return '';
    var codes = [104], i, chk;
    for (i = 0; i < v.length; i++) codes.push(v.charCodeAt(i) - 32);
    chk = codes[0];
    for (i = 1; i < codes.length; i++) chk += codes[i] * i;
    codes.push(chk % 103); codes.push(106);
    var bits = '0000000000';
    for (i = 0; i < codes.length; i++) bits += BCTAB[codes[i]];
    return bits + '0000000000';
  };
  SM.bcSVG = function (v, hMm, cls) {
    var bits = SM.bcBits(v);
    if (!bits) return '';
    var n = bits.length, out = [], i, j;
    for (i = 0; i < n; i++) {
      if (bits.charAt(i) === '1') {
        j = i; while (j < n && bits.charAt(j) === '1') j++;
        out.push('<rect x="' + i + '" y="0" width="' + (j - i) + '" height="100"/>'); i = j - 1;
      }
    }
    return '<svg class="bcsvg ' + (cls || '') + '" viewBox="0 0 ' + n + ' 100" preserveAspectRatio="none" role="img" aria-label="Code 128 ' + SM.esc(v) + '" shape-rendering="crispEdges" style="height:' + (hMm || 12) + 'mm">' + out.join('') + '</svg>';
  };
  SM.bcBlock = function (v, hMm) { return v ? '<div class="dbc">' + SM.bcSVG(v, hMm || 12) + '<div class="cd">' + SM.esc(v) + '</div></div>' : ''; };
  SM.ean13 = function (base12) {
    var s = 0, i; for (i = 0; i < 12; i++) s += (+base12.charAt(i)) * (i % 2 ? 3 : 1);
    return base12 + ((10 - s % 10) % 10);
  };

  /* ---------- weighed-item barcode (idea 20): 29 + item(5) + grams(5) + check ---------- */
  SM.wItem = function (p) { var n = parseInt(String(p.id).replace(/\D/g, ''), 10) || 0; return ('00000' + (n % 100000)).slice(-5); };
  SM.wCode = function (p, grams) {
    var g = Math.max(0, Math.min(99999, Math.round(+grams || 0)));
    return SM.ean13('29' + SM.wItem(p) + ('00000' + g).slice(-5));
  };
  SM.wParse = function (code) {
    var s = String(code || '');
    if (s.length !== 13 || s.slice(0, 2) !== '29' || SM.ean13(s.slice(0, 12)) !== s) return null;
    var item = s.slice(2, 7), g = parseInt(s.slice(7, 12), 10), out = null;
    db.products.forEach(function (p) { if (!out && p.unit === 'kg' && SM.wItem(p) === item) out = p; });
    return out ? { p: out, grams: g, kg: SM.r3(g / 1000) } : null;
  };

  /* ---------- seeded data ---------- */
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  var CATS = [
    ['dairy', 'ألبان وأجبان', 'Dairy & eggs', '#3A86FF'], ['bakery', 'مخبوزات', 'Bakery', '#C9822B'],
    ['drinks', 'مشروبات', 'Beverages', '#0FA3B1'], ['snacks', 'سناكس وحلويات', 'Snacks & sweets', '#D6457B'],
    ['staples', 'بقالة وأساسيات', 'Grocery staples', '#7A8B2E'], ['oils', 'زيوت وسمن', 'Oils & ghee', '#D9A400'],
    ['canned', 'معلبات', 'Canned goods', '#B4540E'], ['frozen', 'مجمدات', 'Frozen', '#4C6FD6'],
    ['produce', 'خضار وفاكهة', 'Fruit & vegetables', '#17915A'], ['cleaning', 'منظفات ومنزل', 'Cleaning & home', '#7A4CD6'],
    ['care', 'عناية شخصية', 'Personal care', '#C0392B']
  ];
  SM.CATS = CATS;
  SM.catName = function (id) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === id) return CATS[i][SM.isAr() ? 1 : 2]; return id; };
  SM.catColor = function (id) { for (var i = 0; i < CATS.length; i++) if (CATS[i][0] === id) return CATS[i][3]; return '#6b7a8c'; };

  /* ar, en, cat, unit, cost, price, taxable, floor, room, min */
  var P = [
    ['لبن كامل الدسم 1 لتر', 'Full-cream milk 1 L', 'dairy', 'pc', 38, 44, 0, 24, 120, 20],
    ['لبن خالي الدسم 1 لتر', 'Skimmed milk 1 L', 'dairy', 'pc', 38, 44, 0, 3, 96, 15],
    ['زبادي طبيعي 105 جم', 'Natural yogurt 105 g', 'dairy', 'pc', 6, 8.5, 0, 48, 200, 40],
    ['جبنة بيضاء 500 جم', 'White cheese 500 g', 'dairy', 'pc', 62, 75, 0, 12, 40, 10],
    ['جبنة مثلثات 8 قطع', 'Cheese triangles 8 pcs', 'dairy', 'pc', 22, 27, 1, 30, 90, 20],
    ['زبدة 200 جم', 'Butter 200 g', 'dairy', 'pc', 70, 84, 1, 14, 36, 10],
    ['بيض كرتونة 30', 'Eggs, tray of 30', 'dairy', 'pc', 125, 145, 0, 8, 30, 8],
    ['عيش توست شرائح', 'Sliced toast bread', 'bakery', 'pc', 20, 25, 0, 16, 40, 12],
    ['عيش بلدي 5 أرغفة', 'Baladi bread, 5 loaves', 'bakery', 'pc', 2.5, 3, 0, 60, 200, 40],
    ['كرواسون سادة', 'Plain croissant', 'bakery', 'pc', 5, 8, 1, 20, 50, 12],
    ['كيك شوكولاتة', 'Chocolate cake', 'bakery', 'pc', 9, 14, 1, 18, 40, 10],
    ['مياه معدنية 1.5 لتر', 'Mineral water 1.5 L', 'drinks', 'pc', 5, 7, 0, 60, 300, 48],
    ['مياه معدنية 600 مل', 'Mineral water 600 ml', 'drinks', 'pc', 3, 4, 0, 90, 400, 60],
    ['عصير برتقال 1 لتر', 'Orange juice 1 L', 'drinks', 'pc', 22, 28, 1, 20, 60, 15],
    ['مشروب غازي كولا 1 لتر', 'Cola soft drink 1 L', 'drinks', 'pc', 12, 16, 1, 36, 120, 24],
    ['شاي أسود 100 كيس', 'Black tea, 100 bags', 'drinks', 'pc', 48, 60, 1, 18, 50, 12],
    ['قهوة تركي 200 جم', 'Turkish coffee 200 g', 'drinks', 'pc', 70, 88, 1, 10, 30, 8],
    ['مشروب طاقة 250 مل', 'Energy drink 250 ml', 'drinks', 'pc', 18, 25, 1, 0, 48, 12],
    ['شيبسي ملح 40 جم', 'Salted chips 40 g', 'snacks', 'pc', 6, 8, 1, 70, 240, 40],
    ['بسكويت بالشوكولاتة', 'Chocolate biscuits', 'snacks', 'pc', 4, 6, 1, 50, 200, 40],
    ['شوكولاتة بالحليب 50 جم', 'Milk chocolate 50 g', 'snacks', 'pc', 14, 20, 1, 40, 120, 30],
    ['مكسرات مشكلة 250 جم', 'Mixed nuts 250 g', 'snacks', 'pc', 85, 110, 1, 9, 24, 8],
    ['علكة نعناع', 'Mint chewing gum', 'snacks', 'pc', 3, 5, 1, 80, 300, 50],
    ['أرز مصري 1 كجم', 'Egyptian rice 1 kg', 'staples', 'pc', 28, 34, 0, 40, 220, 30],
    ['سكر 1 كجم', 'Sugar 1 kg', 'staples', 'pc', 24, 28, 0, 36, 180, 30],
    ['مكرونة 400 جم', 'Pasta 400 g', 'staples', 'pc', 11, 14, 0, 55, 200, 40],
    ['دقيق 1 كجم', 'Flour 1 kg', 'staples', 'pc', 17, 21, 0, 26, 100, 20],
    ['عدس أصفر 500 جم', 'Red lentils 500 g', 'staples', 'pc', 20, 26, 0, 22, 80, 15],
    ['فول جاف 500 جم', 'Dried fava beans 500 g', 'staples', 'pc', 18, 23, 0, 4, 70, 15],
    ['ملح طعام 700 جم', 'Table salt 700 g', 'staples', 'pc', 5, 7, 0, 30, 120, 20],
    ['زيت عباد الشمس 1 لتر', 'Sunflower oil 1 L', 'oils', 'pc', 68, 80, 0, 24, 90, 18],
    ['زيت زيتون 500 مل', 'Olive oil 500 ml', 'oils', 'pc', 160, 195, 1, 8, 24, 6],
    ['سمن نباتي 1 كجم', 'Vegetable ghee 1 kg', 'oils', 'pc', 70, 85, 0, 12, 40, 10],
    ['تونة 185 جم', 'Tuna 185 g', 'canned', 'pc', 38, 48, 1, 28, 100, 20],
    ['فول معلب 400 جم', 'Canned fava beans 400 g', 'canned', 'pc', 13, 17, 0, 34, 120, 24],
    ['صلصة طماطم 320 جم', 'Tomato paste 320 g', 'canned', 'pc', 11, 14, 0, 30, 110, 24],
    ['ذرة حلوة معلبة', 'Canned sweet corn', 'canned', 'pc', 18, 23, 1, 20, 60, 12],
    ['مربى فراولة 350 جم', 'Strawberry jam 350 g', 'canned', 'pc', 25, 32, 1, 14, 40, 10],
    ['دجاج مجمد 1 كجم', 'Frozen chicken 1 kg', 'frozen', 'pc', 95, 115, 0, 16, 50, 12],
    ['بطاطس مجمدة 1 كجم', 'Frozen fries 1 kg', 'frozen', 'pc', 48, 60, 1, 14, 36, 10],
    ['خضار مشكل مجمد 400 جم', 'Mixed frozen vegetables 400 g', 'frozen', 'pc', 17, 22, 0, 18, 44, 12],
    ['آيس كريم فانيليا 1 لتر', 'Vanilla ice cream 1 L', 'frozen', 'pc', 55, 70, 1, 10, 24, 6],
    ['طماطم', 'Tomatoes', 'produce', 'kg', 12, 16, 0, 25, 80, 15],
    ['بطاطس', 'Potatoes', 'produce', 'kg', 14, 18, 0, 30, 120, 20],
    ['خيار', 'Cucumbers', 'produce', 'kg', 13, 17, 0, 18, 40, 10],
    ['موز', 'Bananas', 'produce', 'kg', 28, 36, 0, 15, 35, 10],
    ['تفاح', 'Apples', 'produce', 'kg', 42, 55, 0, 12, 30, 8],
    ['برتقال', 'Oranges', 'produce', 'kg', 20, 27, 0, 28, 70, 15],
    ['بصل', 'Onions', 'produce', 'kg', 9, 12, 0, 34, 150, 20],
    ['منظف أطباق 750 مل', 'Dish soap 750 ml', 'cleaning', 'pc', 24, 32, 1, 22, 60, 12],
    ['مسحوق غسيل 1.5 كجم', 'Laundry powder 1.5 kg', 'cleaning', 'pc', 70, 89, 1, 10, 36, 8],
    ['مبيض 1 لتر', 'Bleach 1 L', 'cleaning', 'pc', 18, 24, 1, 16, 48, 10],
    ['مناديل ورقية 6 علب', 'Tissues, 6 boxes', 'cleaning', 'pc', 38, 50, 1, 14, 44, 10],
    ['أكياس قمامة 20 كيس', 'Trash bags, 20 pcs', 'cleaning', 'pc', 20, 27, 1, 20, 60, 12],
    ['شامبو 400 مل', 'Shampoo 400 ml', 'care', 'pc', 62, 80, 1, 12, 40, 8],
    ['معجون أسنان 100 مل', 'Toothpaste 100 ml', 'care', 'pc', 28, 38, 1, 24, 70, 12],
    ['صابون 4 قطع', 'Soap bars, 4 pcs', 'care', 'pc', 30, 40, 1, 2, 48, 10],
    ['مزيل عرق', 'Deodorant', 'care', 'pc', 55, 72, 1, 12, 30, 6],
    ['فرشاة أسنان', 'Toothbrush', 'care', 'pc', 12, 18, 1, 26, 60, 12]
  ];
  var SUP = [
    ['شركة النيل للألبان', 'Nile Dairy Co.', '01012345601', 'dairy'], ['مخبز الأمل', 'Al Amal Bakery', '01012345602', 'bakery'],
    ['الدلتا للتوزيع', 'Delta Distribution', '01012345603', 'drinks'], ['الواحة للمواد الغذائية', 'Oasis Foods', '01012345604', 'staples'],
    ['مزارع الصعيد', 'Upper Egypt Farms', '01012345605', 'produce'], ['النظافة الحديثة', 'Modern Clean Supplies', '01012345606', 'cleaning']
  ];
  var CUST = [
    ['منى عبد الله', 'Mona Abdallah', '01100000001'], ['كريم حسن', 'Karim Hassan', '01100000002'], ['سلمى إبراهيم', 'Salma Ibrahim', '01100000003'],
    ['عمر فتحي', 'Omar Fathy', '01100000004'], ['هدى مصطفى', 'Hoda Mostafa', '01100000005'], ['ياسر محمود', 'Yasser Mahmoud', '01100000006'],
    ['نادية سمير', 'Nadia Samir', '01100000007'], ['طارق رشاد', 'Tarek Rashad', '01100000008']
  ];
  var SUPCAT = { dairy: 0, bakery: 1, drinks: 2, snacks: 2, staples: 3, oils: 3, canned: 3, frozen: 0, produce: 4, cleaning: 5, care: 5 };

  SM.seed = function () {
    var R = rng(20261209), now = Date.now(), i, j;
    var d = { v: 1, seq: { prod: 0, sale: 1000, po: 100, ret: 0, shift: 0, st: 0, tr: 0, cust: 0, sup: 0, mv: 0, cm: 0, cd: 0 }, settings: {}, products: [], stock: {}, moves: [], customers: [], suppliers: [], sales: [], returns: [], pos: [], shifts: [], cashmoves: [], stocktakes: [], parked: [], waste: [], credits: [], expenses: [] };
    d.settings = { name: ['سوبر ماركت سهلي', 'Sahly Supermarket'], addr: ['١٢ شارع التحرير، الجيزة', '12 Tahrir St., Giza'], phone: '0233333333', taxNo: '000-000-000', vat: 14, footer: ['شكراً لزيارتكم — الفاتورة دي تجريبية', 'Thank you for shopping with us — demo receipt'], posLoc: 'floor', sound: true, cashier: ['أحمد حسن', 'Ahmed Hassan'], fmt: 't80', lowDefault: 10, lblSize: '50x30', branches: [] };
    for (i = 0; i < SUP.length; i++) d.suppliers.push({ id: 's' + (++d.seq.sup), name: [SUP[i][0], SUP[i][1]], phone: SUP[i][2], balance: 0, note: '' });
    for (i = 0; i < CUST.length; i++) d.customers.push({ id: 'c' + (++d.seq.cust), name: [CUST[i][0], CUST[i][1]], phone: CUST[i][2], points: 0, spent: 0, orders: 0, bal: 0, ledger: [], note: '' });
    for (i = 0; i < P.length; i++) {
      var p = P[i], id = 'p' + (++d.seq.prod), code = SM.ean13('622' + String(100000000 + (i + 1) * 7351).slice(-9));
      d.products.push({ id: id, code: code, name: [p[0], p[1]], cat: p[2], unit: p[3], cost: p[4], price: p[5], tax: !!p[6], min: p[9], minF: Math.max(2, Math.round(p[9] * 0.5)), minR: Math.max(4, p[9]), sup: 's' + (SUPCAT[p[2]] + 1), active: true });
      d.stock[id] = { floor: p[7], room: p[8] };
    }
    /* history */
    var cashiers = [d.settings.cashier, ['منى سمير', 'Mona Samir']];
    var day, shiftOf = {};
    for (day = 30; day >= 0; day--) {
      var base = new Date(now); base.setHours(0, 0, 0, 0); base.setDate(base.getDate() - day);
      var sh = { id: 'sh' + (++d.seq.shift), no: d.seq.shift, cashier: cashiers[day % 2], openedAt: +base + 9 * 3600e3, opening: 500, closedAt: null, counted: null, expected: null, diff: null, note: '' };
      d.shifts.push(sh); shiftOf[day] = sh;
      var n = day === 0 ? 7 : 12 + Math.floor(R() * 14), s;
      for (s = 0; s < n; s++) {
        var ts = +base + (9 * 3600e3) + Math.floor(R() * 13 * 3600e3);
        if (day === 0 && ts > now - 600e3) ts = now - 600e3 - Math.floor(R() * 3 * 3600e3);
        if (day === 0 && ts < +base + 9 * 3600e3) ts = +base + 9 * 3600e3 + 1800e3 * s;
        var lines = [], k = 1 + Math.floor(R() * 5), used = {};
        for (j = 0; j < k; j++) {
          var pi = Math.floor(Math.pow(R(), 1.3) * d.products.length); if (used[pi]) continue; used[pi] = 1;
          var pr = d.products[pi], q = pr.unit === 'kg' ? SM.r3(0.5 + Math.floor(R() * 5) * 0.5) : 1 + Math.floor(R() * 3);
          lines.push({ pid: pr.id, qty: q, disc: 0 });
        }
        var cu = R() < 0.35 ? d.customers[Math.floor(R() * d.customers.length)] : null;
        var rr = R(), pay = rr < 0.58 ? 'cash' : (rr < 0.88 ? 'card' : 'wallet');
        var sale = SM.buildSale(d, { lines: lines, disc: { type: 'pct', v: 0 } }, {}, true);
        sale.id = 'inv' + (d.seq.sale + 1); sale.no = 'INV-' + (++d.seq.sale); sale.ts = ts; sale.shift = sh.id; sale.cashier = sh.cashier;
        sale.cust = cu ? cu.id : null; sale.pay = {}; sale.pay[pay] = sale.total; sale.paid = sale.total; sale.change = 0; sale.status = 'done';
        sale.pts = cu ? Math.floor(sale.total / 10) : 0;
        if (cu) { cu.points += sale.pts; cu.spent = SM.r2(cu.spent + sale.total); cu.orders++; }
        d.sales.push(sale);
      }
      if (day > 0) {
        var cashIn = 0; d.sales.forEach(function (x) { if (x.shift === sh.id) cashIn += (x.pay.cash || 0); });
        sh.expected = SM.r2(sh.opening + cashIn); sh.diff = [0, 0, -5, 0, 2, 0, -1][day % 7]; sh.counted = SM.r2(sh.expected + sh.diff); sh.closedAt = sh.openedAt + 13.5 * 3600e3;
      }
    }
    d.sales.sort(function (a, b) { return a.ts - b.ts; });
    /* ---------- customer credit (آجل) seeded demo ---------- */
    function seedCredit(cu, amt, daysAgo, ref) { cu.bal = SM.r2((cu.bal || 0) + amt); cu.ledger.push({ ts: now - daysAgo * 86400e3, type: 'sale', amt: amt, ref: ref, shift: null }); }
    seedCredit(d.customers[1], 240, 4, 'INV-' + (d.seq.sale - 40));
    seedCredit(d.customers[3], 75, 2, 'INV-' + (d.seq.sale - 12));
    d.customers[1].ledger.push({ ts: now - 3 * 86400e3, type: 'pay', amt: -60, ref: '', shift: null });
    d.customers[1].bal = SM.r2(d.customers[1].bal - 60);
    d.credits.push({ id: 'cd' + (++d.seq.cd), name: 'عم صابر البواب', phone: '', amt: 60, note: 'خبز ولبن على الحساب', ts: now - 3 * 86400e3, paid: false, paidAt: null });
    d.credits.push({ id: 'cd' + (++d.seq.cd), name: 'أ. هالة — مدرسة النور', phone: '01000000000', amt: 180, note: 'طلب توصيل للمدرسة', ts: now - 86400e3, paid: false, paidAt: null });
    /* ---------- 14 days of stock movement: shelf and store room kept apart ---------- */
    var DAYMS = 86400e3, H0 = now - 14 * DAYMS, ledger = [];
    function addMv(pid, loc, ts, qty, type, ref) { if (!qty) return; ledger.push({ pid: pid, loc: loc, ts: ts, qty: SM.r3(qty), type: type, ref: ref || '', note: '' }); }
    d.sales.forEach(function (s) { if (s.ts < H0) return; s.lines.forEach(function (l) { addMv(l.pid, 'floor', s.ts, -l.qty, 'sale', s.no); }); });
    d.products.forEach(function (pr, ix) {
      var soldF = 0; ledger.forEach(function (m) { if (m.pid === pr.id && m.loc === 'floor') soldF -= m.qty; });
      if (soldF <= 0) return;
      var tf = Math.ceil(SM.thr(pr, 'floor') * 1.5);
      var rq = tf + Math.round(SM.thr(pr, 'room') * 0.5);
      addMv(pr.id, 'room', H0 + (2 + ix % 4) * DAYMS + 11 * 3600e3, rq, 'receive', 'PO-' + (100 + ix % 3));
      var d1 = 4 + ix % 3, d2 = 9 + ix % 3, q1 = Math.max(1, Math.round(tf / 2)), q2 = Math.max(1, tf - q1);
      addMv(pr.id, 'room', H0 + d1 * DAYMS + 9 * 3600e3, -q1, 'transfer', ''); addMv(pr.id, 'floor', H0 + d1 * DAYMS + 9 * 3600e3, q1, 'transfer', '');
      addMv(pr.id, 'room', H0 + d2 * DAYMS + 9 * 3600e3, -q2, 'transfer', ''); addMv(pr.id, 'floor', H0 + d2 * DAYMS + 9 * 3600e3, q2, 'transfer', '');
    });
    ledger.sort(function (a, b) { return a.ts - b.ts; });
    var open = {};
    d.products.forEach(function (pr) {
      ['floor', 'room'].forEach(function (l) {
        var pre = 0, mn = 0;
        ledger.forEach(function (m) { if (m.pid !== pr.id || m.loc !== l) return; pre += m.qty; if (pre < mn) mn = pre; });
        open[pr.id + '|' + l] = SM.r3(Math.ceil(-mn) + Math.ceil(SM.thr(pr, l) * 1.2) + 1);
      });
    });
    /* demo shortages: some items run low on the shelf only, some in the store room only, some in both */
    [[1, 'floor', 4], [6, 'floor', 5], [14, 'floor', 3], [22, 'floor', 6], [31, 'floor', 2], [38, 'floor', 0],
     [3, 'room', 7], [9, 'room', 9], [18, 'room', 5], [27, 'room', 4], [40, 'room', 7],
     [5, 'both', 2], [11, 'both', 0]].forEach(function (e, n) {
      var pr = d.products[e[0]]; if (!pr) return;
      var at = now - (2 + n % 5) * DAYMS + 13 * 3600e3;
      (e[1] === 'both' ? ['floor', 'room'] : [e[1]]).forEach(function (l) {
        var k = pr.id + '|' + l, net = 0, before = open[k], suf = 0, sufMin = 0;
        ledger.forEach(function (m) { if (m.pid !== pr.id || m.loc !== l) return; net += m.qty; if (m.ts > at) { suf += m.qty; if (suf < sufMin) sufMin = suf; } else before += m.qty; });
        var want = SM.r3(e[2] + (l === 'room' && e[1] === 'both' ? 3 : 0));
        want = Math.max(want, Math.ceil(-sufMin) + 1);
        var drop = SM.r3(Math.min(open[k] + net - want, before - want));
        if (drop > 0) addMv(pr.id, l, at, -drop, 'stocktake', '');
      });
    });
    ledger.sort(function (a, b) { return a.ts - b.ts; });
    var run = {};
    d.products.forEach(function (pr) { ['floor', 'room'].forEach(function (l) {
      var k = pr.id + '|' + l; run[k] = open[k];
      d.moves.push({ id: 'm' + (++d.seq.mv), ts: H0, pid: pr.id, loc: l, qty: open[k], type: 'opening', ref: '', note: '', bal: open[k] });
    }); });
    ledger.forEach(function (m) {
      var k = m.pid + '|' + m.loc; run[k] = SM.r3(run[k] + m.qty);
      d.moves.push({ id: 'm' + (++d.seq.mv), ts: m.ts, pid: m.pid, loc: m.loc, qty: m.qty, type: m.type, ref: m.ref, note: m.note, bal: run[k] });
    });
    d.moves.sort(function (a, b) { return a.ts - b.ts; });
    d.products.forEach(function (pr) { ['floor', 'room'].forEach(function (l) { d.stock[pr.id][l] = SM.r3(run[pr.id + '|' + l]); }); });
    /* one received PO (history) and one open PO */
    var po1 = { id: 'po1', no: 'PO-' + (++d.seq.po), ts: now - 5 * 86400e3, sup: 's1', status: 'received', recvAt: now - 4 * 86400e3, loc: 'room', lines: [{ pid: 'p1', qty: 60, cost: 38 }, { pid: 'p3', qty: 120, cost: 6 }, { pid: 'p6', qty: 20, cost: 70 }], paid: 2000, note: '' };
    po1.total = SM.r2(po1.lines.reduce(function (a, l) { return a + l.qty * l.cost; }, 0)); d.pos.push(po1);
    d.suppliers[0].balance = SM.r2(po1.total - po1.paid);
    var po2 = { id: 'po2', no: 'PO-' + (++d.seq.po), ts: now - 86400e3, sup: 's3', status: 'ordered', recvAt: null, loc: 'room', lines: [{ pid: 'p18', qty: 48, cost: 18 }, { pid: 'p12', qty: 120, cost: 5 }, { pid: 'p15', qty: 48, cost: 12 }], paid: 0, note: '' };
    po2.total = SM.r2(po2.lines.reduce(function (a, l) { return a + l.qty * l.cost; }, 0)); d.pos.push(po2);
    [['p3', 'expired', 6, 3], ['p14', 'expired', 2, 1], ['p10', 'damaged', 4, 2], ['p44', 'spoiled', 3.5, 4]].forEach(function (w, i) { var pr = SM.prod(w[0], d); d.waste.push({ id: 'w' + (i + 1), ts: now - w[3] * 86400e3, pid: w[0], qty: w[2], loc: 'floor', reason: w[1], cost: pr.cost, note: '' }); });
    d.seq.po = 102;
    SM.seedExp(d); d.expSeeded = true;
    SM.seedDead(d);
    SM.seedPacks(d);
    d.shortLog = SM.buildShortLog(d, 14);
    return d;
  };

  /* slow movers so the stagnant-stock report has real rows in the demo */
  SM.seedDead = function (d) {
    var extra = [
      ['\u0645\u062e\u0644\u0644 \u062e\u064a\u0627\u0631 \u0666\u0668\u0660 \u062c\u0645', 'Pickled cucumbers 680 g', 'canned', 'pcs', 21, 30, false, 6, 18, 4],
      ['\u0634\u0627\u064a \u0623\u062e\u0636\u0631 \u0661\u0660\u0660 \u0643\u064a\u0633', 'Green tea 100 bags', 'drinks', 'pcs', 54, 75, false, 3, 9, 4],
      ['\u0633\u0645\u0646 \u0628\u0644\u062f\u064a \u0668\u0660\u0660 \u062c\u0645', 'Farm ghee 800 g', 'oils', 'pcs', 165, 215, false, 2, 6, 3],
      ['\u0635\u0644\u0635\u0629 \u062d\u0627\u0631\u0629 \u0663\u0660\u0660 \u0645\u0644', 'Hot sauce 300 ml', 'canned', 'pcs', 12, 19, false, 5, 12, 4]
    ];
    extra.forEach(function (p, i) {
      var dup = false;
      d.products.forEach(function (x) { if (x.name && x.name[0] === p[0]) dup = true; });
      if (dup) return;
      var id = 'p' + (++d.seq.prod);
      d.products.push({ id: id, code: SM.ean13('622' + String(700000000 + i * 9173).slice(-9)), name: [p[0], p[1]], cat: p[2], unit: p[3], cost: p[4], price: p[5], tax: !!p[6], min: p[9], minF: Math.max(2, Math.round(p[9] * 0.5)), minR: Math.max(4, p[9]), sup: 's' + (SUPCAT[p[2]] + 1), active: true });
      d.stock[id] = { floor: p[7], room: p[8] };
    });
    d.deadSeeded = true;
  };

  /* last purchase price seen from each supplier, per product */
  SM.supPrice = function (p, sup) { var x = p && p.supCost && p.supCost[sup]; return x && x.c > 0 ? x.c : null; };
  SM.supCheapest = function (p) {
    var best = null;
    for (var k in (p && p.supCost ? p.supCost : {})) {
      var c = p.supCost[k] && p.supCost[k].c;
      if (c > 0 && (!best || c < best.c)) best = { sup: k, c: c };
    }
    return best;
  };
  SM.rememberSupCost = function (p, sup, cost) {
    if (!p || !sup || !(cost > 0)) return;
    p.supCost = p.supCost || {};
    p.supCost[sup] = { c: SM.r2(cost), ts: Date.now() };
  };

  /* carton sizes: how many single units a carton holds, by category */
  SM.PACKCAT = { dairy: 12, drinks: 12, frozen: 6, canned: 24, snacks: 12, oils: 6, staples: 12, bakery: 1 };
  SM.seedPacks = function (d) {
    d.products.forEach(function (p) {
      if (p.pack) return;
      p.pack = (p.unit === 'kg' ? 1 : (SM.PACKCAT[p.cat] || 1));
    });
    d.packSeeded = true;
  };

  /* ---------- store ---------- */
  var db = null;
  SM.load = function () {
    SM.load.mirrored = false;
    try { var raw = localStorage.getItem(LS_DB); if (raw) { SM.load.mirrored = true; db = JSON.parse(raw); if (!db || db.v !== 1 || !db.products) db = null; else { if (!db.waste) db.waste = [];
          db.products.forEach(function (p) { if (p.minF == null) p.minF = Math.max(1, Math.round((p.min || 0) / 2)); if (p.minR == null) p.minR = (p.min || 0); });
          if (!db.shortLog) db.shortLog = SM.buildShortLog(db, 14);
          if (!db.expSeeded) { SM.seedExp(db); db.expSeeded = true; }
          if (!db.deadSeeded) { SM.seedDead(db); db.deadSeeded = true; }
          if (!db.packSeeded) { SM.seedPacks(db); db.packSeeded = true; }
          if (!db.credits) db.credits = [];
          if (!db.seq.cd) db.seq.cd = 0;
          db.customers.forEach(function (c) { if (c.bal == null) c.bal = 0; if (!c.ledger) c.ledger = []; }); } } } catch (e) { db = null; }
    if (!db) { db = SM.seed(); SM.save(); }
    SM.ensureTiers(db);
    return db;
  };
  SM.save = function (opts) {
    try { SM.markShortages(); } catch (e) {}
    if (W.SS && W.SS.save) { W.SS.save(db, opts); return; }
    try { localStorage.setItem(LS_DB, JSON.stringify(db)); } catch (e) { if (W.SM.onSaveError) W.SM.onSaveError(e); }
  };

  /* ---------- daily shortage log ---------- */
  SM.buildShortLog = function (d, days) {
    var log = {};
    function startOf(k) { var x = new Date(); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - k); return x.getTime(); }
    var cur = {};
    d.products.forEach(function (p) { var st = d.stock[p.id] || {}; cur[p.id] = { floor: SM.r3(st.floor || 0), room: SM.r3(st.room || 0) }; });
    for (var i = days; i >= 1; i--) {
      var end = startOf(i - 1) - 1, key = SM.dayKey(end), after = { floor: {}, room: {} }, rec = { f: [], r: [] };
      d.moves.forEach(function (m) { if (m.ts > end) after[m.loc === 'floor' ? 'floor' : 'room'][m.pid] = (after[m.loc === 'floor' ? 'floor' : 'room'][m.pid] || 0) + m.qty; });
      d.products.forEach(function (p) {
        if (!p.active) return;
        var sf = SM.r3(cur[p.id].floor - (after.floor[p.id] || 0)), sr = SM.r3(cur[p.id].room - (after.room[p.id] || 0));
        if (sf <= SM.thr(p, 'floor')) rec.f.push({ pid: p.id, stock: sf, min: SM.thr(p, 'floor'), at: end });
        if (sr <= SM.thr(p, 'room')) rec.r.push({ pid: p.id, stock: sr, min: SM.thr(p, 'room'), at: end });
      });
      if (rec.f.length || rec.r.length) log[key] = rec;
    }
    return log;
  };
  SM.markShortages = function () {
    if (!db) return;
    db.shortLog = db.shortLog || {};
    var key = SM.dayKey(Date.now()), day = db.shortLog[key] || (db.shortLog[key] = { f: [], r: [] });
    if (!day.f || !day.r) day = db.shortLog[key] = { f: [], r: [] };
    db.products.forEach(function (p) {
      if (!p.active) return;
      SM.allLocs().forEach(function (l) {
        var arr = l === 'floor' ? day.f : day.r, byId = {}, i, st = SM.stock(p.id, l);
        if (st > SM.thr(p, l)) return;
        for (i = 0; i < arr.length; i++) if (arr[i].pid === p.id) { arr[i].stock = Math.min(arr[i].stock, st); arr[i].min = SM.thr(p, l); return; }
        arr.push({ pid: p.id, stock: st, min: SM.thr(p, l), at: Date.now() });
      });
    });
    var keys = Object.keys(db.shortLog).sort();
    while (keys.length > 180) { delete db.shortLog[keys.shift()]; }
  };
  SM.db = function () { return db; };
  SM.reset = function () { db = SM.seed(); SM.save(); SM.ensureTiers(db); SM.save(); return db; };
  /* Replace the store IN PLACE. app.js captures the db object once at boot, so
     swapping the reference (db = d) left the app rendering and writing one graph
     while SM read and saved another: edits looked saved but never showed up. */
  SM.replace = function (d, quiet) {
    if (db && d && typeof d === 'object' && typeof db === 'object') {
      Object.keys(db).forEach(function (k) { if (!(k in d)) delete db[k]; });
      Object.keys(d).forEach(function (k) { db[k] = d[k]; });
    } else { db = d; }
    try { SM.ensureTiers(db); } catch (e) {}
    SM.save({ quiet: !!quiet });
  };
  SM.id = function (pfx, key) { db.seq[key] = (db.seq[key] || 0) + 1; return pfx + db.seq[key]; };
  SM.prod = function (id, d) { var a = (d || db).products; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; };
  SM.byCode = function (code) { code = String(code).trim(); var a = db.products; for (var i = 0; i < a.length; i++) if (a[i].code === code) return a[i]; return null; };
  SM.find = function (coll, id) { var a = db[coll]; for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; };
  SM.settings = function () { return db.settings; };
  SM.LOCS = ['floor', 'room'];
  /* idea 32: branches are extra stock locations stored in settings.branches */
  SM.branches = function () { return (db && db.settings && db.settings.branches) || []; };
  SM.allLocs = function () { return SM.LOCS.concat(SM.branches().map(function (b) { return b.id; })); };
  SM.locName = function (l) {
    if (l === 'floor' || l === 'room') return SM.t(l === 'floor' ? 'loc_floor' : 'loc_room');
    var b = SM.branches().filter(function (x) { return x.id === l; })[0];
    return b ? SM.L(b.name) : String(l);
  };

  /* ---------- stock ---------- */
  SM.stock = function (pid, l) { var s = db.stock[pid]; return s ? (s[l] || 0) : 0; };
  SM.stockTotal = function (pid) { return SM.r3(SM.allLocs().reduce(function (a, l) { return a + SM.stock(pid, l); }, 0)); };
  SM.move = function (pid, l, qty, type, ref, note) {
    if (!db.stock[pid]) db.stock[pid] = { floor: 0, room: 0 };
    db.stock[pid][l] = SM.r3((db.stock[pid][l] || 0) + qty);
    db.moves.push({ id: SM.id('m', 'mv'), ts: Date.now(), pid: pid, loc: l, qty: SM.r3(qty), type: type, ref: ref || '', note: note || '', bal: db.stock[pid][l] });
    if (db.moves.length > 3000) db.moves.splice(0, db.moves.length - 3000);
  };
  SM.codeType = function (code) {
    code = String(code || '').trim(); var dig = /^\d+$/.test(code);
    function ok(c) { return SM.ean13('0' + c.slice(0, -1)).slice(1) === c; }
    if (dig && code.length === 13) return ok13(code) ? 'EAN-13' : 'bad';
    if (dig && code.length === 12) return ok12(code) ? 'UPC-A' : 'bad';
    if (dig && code.length === 8) return ok8(code) ? 'EAN-8' : 'bad';
    return /^[\x20-\x7E]+$/.test(code) ? 'Code 128' : 'bad';
    function chk(s, w) { var sum = 0, i; for (i = 0; i < s.length - 1; i++) sum += (+s.charAt(i)) * w[(s.length - 2 - i) % 2 === 0 ? 0 : 1]; return (10 - sum % 10) % 10 === +s.charAt(s.length - 1); }
    function ok13(c) { return chk(c, [3, 1]); } function ok12(c) { return chk(c, [3, 1]); } function ok8(c) { return chk(c, [3, 1]); }
  };
  /* idea 23: accounting cost = moving average of purchase prices */
  SM.costOf = function (p) { return (p && p.avgCost > 0) ? p.avgCost : ((p && p.cost) || 0); };
  SM.receiveCost = function (p, qtyBefore, qty, cost) {
    if (!p || !(qty > 0) || !(cost > 0)) return SM.costOf(p);
    var have = Math.max(0, qtyBefore || 0), cur = SM.costOf(p);
    p.avgCost = have > 0 ? SM.r3((have * cur + qty * cost) / (have + qty)) : SM.r3(cost);
    return p.avgCost;
  };
  /* idea 21: expenses booked against a period */
  SM.expensesTotal = function (from, to) {
    return SM.r2((db.expenses || []).reduce(function (a, e) { return (e.ts >= from && e.ts <= to) ? a + (e.amt || 0) : a; }, 0));
  };
  SM.thr = function (p, l) { var v = l === 'floor' ? p.minF : p.minR; if (v == null) v = p.min; return SM.r3(v || 0); };
  SM.isLowAt = function (p, l) { return !!p.active && SM.stock(p.id, l) <= SM.thr(p, l); };
  SM.lowLocs = function (p) { return SM.allLocs().filter(function (l) { return SM.isLowAt(p, l); }); };
  SM.isLow = function (p) { return SM.lowLocs(p).length > 0; };

  /* ---------- sale maths ---------- */
  /* cart: {lines:[{pid,qty,disc}], disc:{type,v}}  -> priced sale object (not saved) */
  SM.tierDefs = function (d) { d = d || db; return (d.settings && d.settings.tiers) || []; };
  SM.tierName = function (id, d) { var x = SM.tierDefs(d).filter(function (q) { return q.id === id; })[0]; return x ? SM.L(x.name) : ''; };
  SM.tierPrice = function (p, tier, d) {
    if (!tier) return p.price;
    if (p.tp && p.tp[tier] > 0) return p.tp[tier];
    var x = SM.tierDefs(d).filter(function (q) { return q.id === tier; })[0]; if (!x) return p.price;
    return SM.r2(p.price * (1 - (x.pct || 0) / 100));
  };
  SM.ensureOffers = function (d) {
    if (!d.offers) d.offers = [];
    if (!d.seq.of) d.seq.of = 0;
    if (!d.offersSeeded) {
      d.offersSeeded = true; var base = Date.now(), p1 = d.products[3], p2 = d.products[9];
      var day = function (n) { return SM.todayStr(base + n * 86400000); };
      if (p1) d.offers.push({ id: 'of' + (++d.seq.of), name: ['عرض الأسبوع: ' + p1.name[0] + ' خصم ١٥٪', 'Weekly offer: ' + p1.name[1] + ' 15% off'], scope: 'item', pid: p1.id, type: 'pct', v: 15, from: day(-2), to: day(5), active: true });
      d.offers.push({ id: 'of' + (++d.seq.of), name: ['خصم الفاتورة فوق ٥٠٠ جنيه', 'Invoice over 500 EGP'], scope: 'invoice', min: 500, type: 'pct', v: 5, from: day(-1), to: day(10), active: true });
      if (p2) d.offers.push({ id: 'of' + (++d.seq.of), name: ['عرض العيد (خلص): ' + p2.name[0], 'Holiday offer (ended): ' + p2.name[1]], scope: 'item', pid: p2.id, type: 'amt', v: 3, from: day(-20), to: day(-6), active: true });
      d.offers.push({ id: 'of' + (++d.seq.of), name: ['تخفيضات الشهر الجاي', 'Next month sale'], scope: 'invoice', min: 0, type: 'amt', v: 20, from: day(15), to: day(30), active: true });
    }
  };
  SM.ensureTiers = function (d) {
    SM.ensureOffers(d); if (!d.priceLog) d.priceLog = []; if (!d.seq.pb) d.seq.pb = 0;
    if (!d.settings.tiers) d.settings.tiers = [{ id: 'w', name: ['جملة', 'Wholesale'], pct: 10 }, { id: 'hw', name: ['نص جملة', 'Semi-wholesale'], pct: 5 }];
    if (!d.tierSeeded) { d.tierSeeded = true; if (d.customers[2] && d.customers[2].tier == null) d.customers[2].tier = 'w'; if (d.customers[4] && d.customers[4].tier == null) d.customers[4].tier = 'hw'; }
    d.customers.forEach(function (x) { if (x.tier == null) x.tier = ''; });
    if (!d.staff) d.staff = [
      { id: 'st1', name: ['أحمد حسن', 'Ahmed Hassan'], role: 'owner', pin: '1111', active: true, perm: {} },
      { id: 'st2', name: ['منى سمير', 'Mona Samir'], role: 'cashier', pin: '2222', active: true, perm: {} },
      { id: 'st3', name: ['كريم فؤاد', 'Karim Fouad'], role: 'supervisor', pin: '3333', active: true, perm: {} }
    ];
    if (!d.seq.staff) d.seq.staff = d.staff.length;
    if (d.settings.ownerWa == null) d.settings.ownerWa = '';
    if (d.settings.demoMode == null) d.settings.demoMode = true;
    if (!d.audit) d.audit = [];
    if (!d.supPays) d.supPays = [];
    if (!d.supRet) d.supRet = [];
    if (!d.custOrders) d.custOrders = [];
    if (d.settings.maxDisc == null) d.settings.maxDisc = 0;
    if (d.settings.lockMin == null) d.settings.lockMin = 3;
    if (d.settings.taxNo == null) d.settings.taxNo = '';
    d.staff.forEach(function (s) { if (!s.perm) s.perm = SM.rolePreset(s.role); if (s.active == null) s.active = true; });
    if (!d.settings.staffId || !SM.staffById(d.settings.staffId)) d.settings.staffId = (d.staff[0] || {}).id || '';
  };
  SM.actor = function () { var sh = SM.openShift(); return sh ? SM.L(sh.cashier) : (SM.isAr() ? 'صاحب المحل' : 'Owner'); };

  /* ---------- audit trail (idea 30) ---------- */
  SM.audit = function (act, detail) {
    if (!db.audit) db.audit = [];
    var me = SM.staff();
    db.audit.unshift({ ts: Date.now(), who: SM.actor(), sid: me.id, role: me.role, act: act, detail: detail || '' });
    if (db.audit.length > 3000) db.audit.length = 3000;
  };
  /* staff who may approve a sensitive action (ideas 27, 28) */
  SM.managers = function () {
    return (db.staff || []).filter(function (s) { return s.active !== false && s.pin && (s.role === 'owner' || s.role === 'supervisor'); });
  };
  SM.managerPin = function (pin) {
    var v = String(pin || '').replace(/\D/g, ''), out = null;
    if (!v) return null;
    SM.managers().forEach(function (s) { if (!out && String(s.pin) === v) out = s; });
    return out;
  };

  /* ---------- staff, roles & permissions (idea 15) ---------- */
  var PERM_KEYS = ['seeCost', 'seeProfit', 'canEdit', 'canStock', 'canPurchases', 'canReports', 'canSettings'];
  SM.PERM_KEYS = PERM_KEYS;
  SM.ROLES = {
    owner: { name: ['صاحب المحل', 'Owner'], perm: { seeCost: 1, seeProfit: 1, canEdit: 1, canStock: 1, canPurchases: 1, canReports: 1, canSettings: 1 } },
    supervisor: { name: ['مشرف', 'Supervisor'], perm: { seeCost: 1, seeProfit: 0, canEdit: 0, canStock: 1, canPurchases: 1, canReports: 1, canSettings: 0 } },
    cashier: { name: ['كاشير', 'Cashier'], perm: { seeCost: 0, seeProfit: 0, canEdit: 0, canStock: 0, canPurchases: 0, canReports: 0, canSettings: 0 } }
  };
  SM.roleName = function (r) { return (SM.ROLES[r] || SM.ROLES.cashier).name; };
  SM.rolePreset = function (r) { var p = (SM.ROLES[r] || SM.ROLES.cashier).perm, o = {}; PERM_KEYS.forEach(function (k) { o[k] = !!p[k]; }); return o; };
  SM.staffById = function (id) { var out = null; (db.staff || []).forEach(function (s) { if (s.id === id) out = s; }); return out; };
  SM.staff = function () {
    var list = db.staff || [], me = SM.staffById(db.settings.staffId);
    if (!me) { list.forEach(function (s) { if (!me && s.active !== false) me = s; }); }
    if (!me) me = list[0];
    if (!me) me = { id: 'st0', name: ['صاحب المحل', 'Owner'], role: 'owner', pin: '', active: true, perm: {} };
    return me;
  };
  SM.isOwner = function () { return SM.staff().role === 'owner'; };
  SM.can = function (k) {
    var me = SM.staff();
    if (me.role === 'owner') return true;
    if (me.perm && me.perm[k] != null) return !!me.perm[k];
    return !!SM.rolePreset(me.role)[k];
  };
  SM.logPrice = function (p, oldP, newP, via, batch) { if (!db.priceLog) db.priceLog = []; db.priceLog.unshift({ ts: Date.now(), who: SM.actor(), pid: p.id, name: p.name, old: oldP, nw: newP, via: via, batch: batch || '' }); if (db.priceLog.length > 2000) db.priceLog.length = 2000; };
  SM.bulkPlan = function (cat, dir, pct, step) {
    var f = 1 + (dir === 'down' ? -1 : 1) * pct / 100, out = [];
    db.products.forEach(function (p) { if (!p.active || (cat && p.cat !== cat)) return; var raw = p.price * f, n = step > 0 ? Math.round(raw / step) * step : raw; n = SM.r2(Math.max(0.01, n)); if (Math.abs(n - p.price) > 0.0049) out.push({ p: p, old: p.price, nw: n }); });
    return out;
  };
  SM.bulkApply = function (plan, label) {
    var batch = 'pb' + (++db.seq.pb); plan.forEach(function (x) {
      var ratio = x.nw / x.old; if (x.p.tp) Object.keys(x.p.tp).forEach(function (k) { x.p.tp[k] = SM.r2(x.p.tp[k] * ratio); });
      SM.logPrice(x.p, x.old, x.nw, label || 'bulk', batch); x.p.price = x.nw;
    }); SM.save(); return batch;
  };
  SM.bulkUndo = function (batch) {
    var rows = db.priceLog.filter(function (r) { return r.batch === batch && r.via !== 'undo'; }), nb = 'pb' + (++db.seq.pb), n = 0;
    rows.forEach(function (r) { var p = SM.prod(r.pid); if (!p || p.price !== r.nw) return; var ratio = r.old / p.price; if (p.tp) Object.keys(p.tp).forEach(function (k) { p.tp[k] = SM.r2(p.tp[k] * ratio); }); SM.logPrice(p, p.price, r.old, 'undo', nb); p.price = r.old; n++; });
    SM.save(); return n;
  };
  SM.todayStr = function (ts) { var x = ts ? new Date(ts) : new Date(); return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); };
  SM.offerActive = function (o, day) { day = day || SM.todayStr(); return o.active !== false && (!o.from || o.from <= day) && (!o.to || day <= o.to); };
  SM.offerState = function (o, day) { day = day || SM.todayStr(); if (o.active === false) return 'off'; if (o.from && day < o.from) return 'soon'; if (o.to && day > o.to) return 'ended'; return 'live'; };
  SM.applyOffer = function (o, base) { return o.type === 'amt' ? Math.max(0, SM.r2(base - o.v)) : SM.r2(base * (1 - Math.min(100, o.v) / 100)); };
  SM.itemOffer = function (pid, base, d) {
    var best = null; ((d || db).offers || []).forEach(function (o) { if (o.scope !== 'item' || o.pid !== pid || !SM.offerActive(o)) return; var pr = SM.applyOffer(o, base); if (!best || pr < best.price) best = { price: pr, offer: o }; });
    return best;
  };
  SM.unitPrice = function (p, tier, d) { var tp = SM.tierPrice(p, tier, d), off = SM.itemOffer(p.id, tp, d); return off ? off.price : tp; };
  SM.invoiceOffer = function (sub, d) {
    var best = null; ((d || db).offers || []).forEach(function (o) { if (o.scope !== 'invoice' || !SM.offerActive(o) || sub < (o.min || 0)) return; var disc = o.type === 'amt' ? Math.min(o.v, sub) : SM.r2(sub * Math.min(100, o.v) / 100); if (!best || disc > best.disc) best = { disc: disc, offer: o }; });
    return best;
  };
  SM.buildSale = function (d, cart, opts, noStock) {
    d = d || db; var rate = d.settings.vat || 0, lines = [], sub = 0, i;
    for (i = 0; i < cart.lines.length; i++) {
      var cl = cart.lines[i], p = SM.prod(cl.pid, d); if (!p) continue;
      var tp = SM.tierPrice(p, cart.tier, d), io = SM.itemOffer(p.id, tp, d), listp = tp; if (io) tp = io.price; var gross = tp * cl.qty, net = SM.r2(gross * (1 - (cl.disc || 0) / 100));
      lines.push({ pid: p.id, code: p.code, name: p.name, unit: p.unit, qty: cl.qty, price: tp, list: p.price, offer: io ? io.offer.id : '', offerName: io ? io.offer.name : '', tierPrice: listp, cost: SM.costOf(p), disc: cl.disc || 0, net: net, taxable: p.tax, ack: !!cl.ack });
      sub += net;
    }
    sub = SM.r2(sub);
    var cd = 0, D = cart.disc || { type: 'pct', v: 0 }, invOff = null;
    if (!(D.v > 0)) { var io2 = SM.invoiceOffer(sub, d); if (io2) { invOff = io2.offer; D = { type: io2.offer.type, v: io2.offer.v }; } }
    if (D.v > 0) cd = D.type === 'pct' ? SM.r2(sub * Math.min(D.v, 100) / 100) : Math.min(SM.r2(D.v), sub);
    var total = SM.r2(sub - cd), tax = 0;
    lines.forEach(function (l) {
      var share = sub > 0 ? l.net / sub * cd : 0; l.amt = SM.r2(l.net - share);
      l.tax = l.taxable ? SM.r2(l.amt * rate / (100 + rate)) : 0; tax += l.tax;
    });
    var amtSum = lines.reduce(function (a, l) { return a + l.amt; }, 0), diff = SM.r2(total - amtSum);
    if (lines.length && Math.abs(diff) > 0) lines[lines.length - 1].amt = SM.r2(lines[lines.length - 1].amt + diff);
    return { tier: cart.tier || '', offer: invOff ? invOff.id : '', offerName: invOff ? invOff.name : '', lines: lines, sub: sub, cd: cd, discType: D.type, discV: D.v || 0, tax: SM.r2(tax), total: total };
  };
  SM.saleReturned = function (sale) { var t = 0; db.returns.forEach(function (r) { if (r.sale === sale.id) t += r.refund; }); return SM.r2(t); };

  /* aggregate sales + returns in a time range -> {revenue,orders,profit,tax,lines:{pid:{qty,rev,profit}},days:{key:rev},pay:{},cat:{}} */
  SM.agg = function (from, to) {
    var o = { revenue: 0, orders: 0, profit: 0, tax: 0, cost: 0, items: 0, byProd: {}, byDay: {}, byCat: {}, pay: { cash: 0, card: 0, wallet: 0, instapay: 0 }, refunds: 0, disc: 0, byHour: {}, byDayProfit: {}, byDayCost: {}, waste: 0, wasteQty: 0, gross: 0, byReason: {}, byBranch: {}, byCashier: {} };
    function addLine(l, sign, ts) {
      var rev = (l.amt - l.tax) * sign, cost = l.cost * l.qty * sign, pr = SM.prod(l.pid);
      var b = o.byProd[l.pid] || (o.byProd[l.pid] = { qty: 0, rev: 0, profit: 0, gross: 0 });
      b.qty += l.qty * sign; b.rev += rev; b.profit += rev - cost; b.gross += l.amt * sign; b.waste = b.waste || 0;
      var ck = pr ? pr.cat : 'other', c = o.byCat[ck] || (o.byCat[ck] = { rev: 0, profit: 0, qty: 0 }); c.rev += rev; c.profit += rev - cost; c.qty += l.qty * sign;
      o.profit += rev - cost; o.cost += cost; o.tax += l.tax * sign; o.items += l.qty * sign;
      var dk = SM.dayKey(ts); o.byDayProfit[dk] = (o.byDayProfit[dk] || 0) + rev - cost; o.byDayCost[dk] = (o.byDayCost[dk] || 0) + cost;
    }
    db.sales.forEach(function (s) {
      if (s.ts < from || s.ts > to) return;
      o.orders++; o.revenue += s.total; o.disc += s.cd || 0;
      var bk = s.branch || (db.settings && db.settings.posLoc) || 'floor', ck = s.cashier || '-';
      var bb = o.byBranch[bk] || (o.byBranch[bk] = { rev: 0, orders: 0 }); bb.rev += s.total; bb.orders++;
      var kb = o.byCashier[ck] || (o.byCashier[ck] = { rev: 0, orders: 0 }); kb.rev += s.total; kb.orders++;
      var k = SM.dayKey(s.ts); o.byDay[k] = (o.byDay[k] || 0) + s.total;
      var h = new Date(s.ts).getHours(); o.byHour[h] = (o.byHour[h] || 0) + s.total;
      for (var m in s.pay) o.pay[m] = (o.pay[m] || 0) + (m === 'cash' ? s.pay[m] - (s.change || 0) : s.pay[m]);
      s.lines.forEach(function (l) { addLine(l, 1, s.ts); });
    });
    db.returns.forEach(function (r) {
      if (r.ts < from || r.ts > to) return;
      o.revenue -= r.refund; o.refunds += r.refund; var k = SM.dayKey(r.ts); o.byDay[k] = (o.byDay[k] || 0) - r.refund;
      o.pay[r.method] = (o.pay[r.method] || 0) - r.refund;
      r.lines.forEach(function (l) { addLine(l, -1, r.ts); });
    });
    o.gross = o.profit;
    (db.waste || []).forEach(function (w) {
      if (w.ts < from || w.ts > to) return; var loss = w.cost * w.qty, pr = SM.prod(w.pid), k = SM.dayKey(w.ts);
      o.waste += loss; o.wasteQty += w.qty; o.profit -= loss; o.byDayProfit[k] = (o.byDayProfit[k] || 0) - loss; o.byReason[w.reason] = (o.byReason[w.reason] || 0) + loss;
      var b = o.byProd[w.pid] || (o.byProd[w.pid] = { qty: 0, rev: 0, profit: 0, gross: 0, waste: 0 }); b.profit -= loss; b.waste = (b.waste || 0) + loss;
      var ck = pr ? pr.cat : 'other', cc = o.byCat[ck] || (o.byCat[ck] = { rev: 0, profit: 0, qty: 0 }); cc.profit -= loss;
    });
    o.waste = SM.r2(o.waste); o.gross = SM.r2(o.gross);
    o.revenue = SM.r2(o.revenue); o.profit = SM.r2(o.profit); o.tax = SM.r2(o.tax);
    return o;
  };

  /* shift maths */
  SM.openShift = function () { for (var i = db.shifts.length - 1; i >= 0; i--) if (!db.shifts[i].closedAt) return db.shifts[i]; return null; };
  SM.shiftTotals = function (sh) {
    var t = { walletBy: {}, instapay: 0, cash: 0, card: 0, wallet: 0, credit: 0, sales: 0, orders: 0, refCash: 0, refTotal: 0, cin: 0, cout: 0, disc: 0 };
    db.sales.forEach(function (s) { if (s.shift !== sh.id) return; t.orders++; t.sales += s.total; t.disc += s.cd || 0; t.cash += (s.pay.cash || 0) - (s.change || 0); t.card += s.pay.card || 0; t.wallet += s.pay.wallet || 0; if (s.pay.wallet) { var wk = s.walletTo || '—'; t.walletBy[wk] = SM.r2((t.walletBy[wk] || 0) + s.pay.wallet); } t.instapay += s.pay.instapay || 0; t.credit += s.pay.credit || 0; });
    db.returns.forEach(function (r) { if (r.shift !== sh.id) return; t.refTotal += r.refund; if (r.method === 'cash') t.refCash += r.refund; });
    db.cashmoves.forEach(function (c) { if (c.shift !== sh.id) return; if (c.amount > 0) t.cin += c.amount; else t.cout += -c.amount; });
    t.expected = SM.r2(sh.opening + t.cash - t.refCash + t.cin - t.cout);
    ['cash', 'card', 'wallet', 'instapay', 'credit', 'sales', 'refCash', 'refTotal', 'cin', 'cout', 'disc'].forEach(function (k) { t[k] = SM.r2(t[k]); });
    return t;
  };

  /* CSV */
  SM.csv = function (rows) { return '\ufeff' + rows.map(function (r) { return r.map(function (c) { c = c == null ? '' : String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); };
  SM.download = function (name, text, mime) {
    var b = new Blob([text], { type: mime || 'text/csv;charset=utf-8' }), a = document.createElement('a');
    a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };
})(window);
