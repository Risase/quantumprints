/* Quantum Prints site logic. No build step. Plain JavaScript. */
(function () {
  'use strict';

  var CFG = window.QP_CONFIG, CONTENT = window.QP_CONTENT, QP = window.QP, P = QP.pricing;

  /* ======================================================================
     Helpers
     ====================================================================== */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

  function h(tag, props, kids) {
    var e = document.createElement(tag);
    Object.keys(props || {}).forEach(function (k) {
      var v = props[k];
      if (v === false || v === null || v === undefined) return;
      if (k === 'text') e.textContent = v;
      else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
      else if (v === true) e.setAttribute(k, '');
      else e.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) {
      if (c === null || c === undefined) return;
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); return node; }

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem('qp.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem('qp.' + k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };

  function waLink(text) { return 'https://wa.me/' + CFG.business.whatsapp + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function mailLink(subject, body) { return 'mailto:' + CFG.business.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body); }
  function kes(n) { return P.kes(n); }
  function mm(n) { return (Math.round(n * 10) / 10).toString(); }

  function merge(t, s) {
    Object.keys(s).forEach(function (k) {
      if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k]) && t[k] && typeof t[k] === 'object') merge(t[k], s[k]);
      else t[k] = s[k];
    });
  }

  /* Optional automatic email delivery through web3forms.com */
  function deliver(subject, message) {
    if (!CFG.web3formsKey) return Promise.resolve(false);
    return fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ access_key: CFG.web3formsKey, subject: subject, from_name: 'Quantum Prints website', message: message })
    }).then(function (r) { return r.ok; }).catch(function () { return false; });
  }

  function copyText(text, btn) {
    function done() { if (btn) { var o = btn.getAttribute('data-label') || btn.textContent; btn.setAttribute('data-label', o); btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = o; }, 1600); } }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
    else fallback();
    function fallback() {
      var t = h('textarea', { style: 'position:fixed;opacity:0' }); t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ } document.body.removeChild(t);
    }
  }

  function showError(node, msg) { if (!node) return; node.textContent = msg || ''; node.hidden = !msg; }
  function fmtHours(x) { return x < 1 ? Math.max(1, Math.round(x * 60)) + ' min' : (Math.round(x * 10) / 10) + ' h'; }
  function hash(str) { var x = 0; for (var i = 0; i < str.length; i++) x = (x * 31 + str.charCodeAt(i)) >>> 0; return x; }

  function factsInto(dl, rows) {
    clear(dl);
    rows.forEach(function (r) { dl.appendChild(h('div', null, [h('dt', { text: r[0] }), h('dd', { text: r[1] })])); });
  }
  function linesInto(table, lines, total) {
    clear(table);
    var open = false;
    lines.forEach(function (l) {
      if (l.amount === null) open = true;
      table.appendChild(h('tr', null, [h('td', { text: l.label }), h('td', { text: l.amount === null ? 'We quote it' : (l.amount < 0 ? '-' : '') + kes(Math.abs(l.amount)) })]));
    });
    table.appendChild(h('tr', { class: 'total' }, [h('td', { text: open ? 'Total so far' : 'Total' }), h('td', { text: total === null ? 'To be quoted' : kes(total) })]));
  }
  function pendingText(list) {
    if (!list || !list.length) return '';
    return list.length === 1 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
  }

  function loadImageDownscaled(file, maxW, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var k = Math.min(1, maxW / img.width), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('image')); };
      img.src = url;
    });
  }

  function readBuffer(file) {
    if (file.arrayBuffer) return file.arrayBuffer();
    return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = rej; r.readAsArrayBuffer(file); });
  }

  /* ======================================================================
     Steps (wizard)
     ====================================================================== */
  function Steps(form, stepper, names, validate) {
    var self = this;
    this.form = form; this.names = names; this.validate = validate; this.cur = 1; this.max = 1;
    this.sets = $$('fieldset.step', form);
    names.forEach(function (nm, i) {
      stepper.appendChild(h('li', null, [h('button', { type: 'button', 'data-jump': String(i + 1) }, [h('span', { class: 'dot', text: String(i + 1) }), h('span', { class: 'lbl', text: nm })])]));
    });
    this.buttons = $$('button', stepper);
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-next],[data-prev],[data-jump]');
      if (!b || !form.contains(b) || b.disabled) return;
      if (b.hasAttribute('data-next')) self.go(self.cur + 1);
      else if (b.hasAttribute('data-prev')) self.go(self.cur - 1);
      else self.go(parseInt(b.getAttribute('data-jump'), 10));
    });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    this.render();
  }
  Steps.prototype.go = function (n) {
    n = Math.max(1, Math.min(this.names.length, n));
    $$('.step-error', this.form).forEach(function (x) { x.hidden = true; });
    if (n > this.cur) {
      for (var i = this.cur; i < n; i++) {
        var msg = this.validate(i);
        if (msg) { this.cur = i; this.render(); showError($('.step-error', this.sets[i - 1]), msg); return; }
      }
    }
    this.cur = n; this.max = Math.max(this.max, n);
    this.render();
    if (this.onenter) this.onenter(n);
    this.form.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  Steps.prototype.render = function () {
    var self = this;
    this.sets.forEach(function (s, i) { s.hidden = (i + 1) !== self.cur; });
    this.buttons.forEach(function (b, i) {
      var n = i + 1;
      b.parentNode.className = n < self.cur ? 'done' : '';
      b.disabled = n > self.max;
      if (n === self.cur) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
  };

  /* ======================================================================
     3D viewer (small software renderer, no library)
     ====================================================================== */
  function Viewer(canvas) {
    var self = this;
    this.c = canvas; this.ctx = canvas.getContext('2d'); this.tris = null;
    this.rx = 1.0; this.rz = -0.7; this.pending = false;
    var down = false, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', function (e) { down = true; lx = e.clientX; ly = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (x) { /* ignore */ } });
    canvas.addEventListener('pointermove', function (e) {
      if (!down) return;
      self.rz += (e.clientX - lx) * 0.012; self.rx = Math.max(0.05, Math.min(1.6, self.rx + (e.clientY - ly) * 0.01));
      lx = e.clientX; ly = e.clientY; self.queue();
    });
    function up() { down = false; }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }
  Viewer.prototype.set = function (tris) {
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity], i, k;
    for (i = 0; i < tris.length; i += 3) for (k = 0; k < 3; k++) { var v = tris[i + k]; if (v < min[k]) min[k] = v; if (v > max[k]) max[k] = v; }
    this.tris = tris;
    this.mid = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2];
    this.diag = Math.sqrt(Math.pow(max[0] - min[0], 2) + Math.pow(max[1] - min[1], 2) + Math.pow(max[2] - min[2], 2)) || 1;
    this.render();
  };
  Viewer.prototype.queue = function () {
    var self = this; if (this.pending) return; this.pending = true;
    requestAnimationFrame(function () { self.pending = false; self.render(); });
  };
  Viewer.prototype.render = function () {
    var c = this.c, ctx = this.ctx, dpr = window.devicePixelRatio || 1;
    var W = c.clientWidth || 480, H = c.clientHeight || 360;
    if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (!this.tris) return;
    var t = this.tris, n = t.length / 9, i, j;
    var cz = Math.cos(this.rz), sz = Math.sin(this.rz), cx = Math.cos(this.rx), sx = Math.sin(this.rx);
    var s = Math.min(W, H) * 0.9 / this.diag, m = this.mid;
    var px = new Float32Array(n * 6), depth = new Float32Array(n), shade = new Float32Array(n), idx = new Array(n);
    var p = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (i = 0; i < n; i++) {
      for (j = 0; j < 3; j++) {
        var b = i * 9 + j * 3;
        var x = t[b] - m[0], y = t[b + 1] - m[1], z = t[b + 2] - m[2];
        var x1 = x * cz - y * sz, y1 = x * sz + y * cz;
        var y2 = y1 * cx - z * sx, z2 = y1 * sx + z * cx;
        p[j * 3] = x1; p[j * 3 + 1] = y2; p[j * 3 + 2] = z2;
        px[i * 6 + j * 2] = W / 2 + x1 * s; px[i * 6 + j * 2 + 1] = H / 2 - y2 * s;
      }
      var ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], wx = p[6] - p[0], wy = p[7] - p[1], wz = p[8] - p[2];
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      shade[i] = Math.abs((nx * -0.35 + ny * 0.45 + nz * 0.82) / len);
      depth[i] = (p[2] + p[5] + p[8]) / 3; idx[i] = i;
    }
    idx.sort(function (a, b) { return depth[a] - depth[b]; });
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    var base = dark ? [206, 209, 214] : [58, 63, 72];
    for (i = 0; i < n; i++) {
      var q = idx[i], f = 0.3 + 0.7 * shade[q];
      var col = 'rgb(' + Math.round(base[0] * f + (dark ? 0 : 30)) + ',' + Math.round(base[1] * f + (dark ? 0 : 30)) + ',' + Math.round(base[2] * f + (dark ? 0 : 30)) + ')';
      ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 0.6;
      ctx.beginPath(); ctx.moveTo(px[q * 6], px[q * 6 + 1]); ctx.lineTo(px[q * 6 + 2], px[q * 6 + 3]); ctx.lineTo(px[q * 6 + 4], px[q * 6 + 5]); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }
  };
  var viewer = null;

  /* ======================================================================
     Shell: tabs, theme, admin, contact links
     ====================================================================== */
  var TABS = ['3d', 'pcb', 'bot'];
  var TAB_MSG = {
    '3d': 'Hello Quantum Prints, I have a question about 3D printing.',
    'pcb': 'Hello Quantum Prints, I have a question about PCB fabrication.',
    'bot': 'Hello Quantum Prints, I have a question about Quantabot.'
  };
  var TAB_TITLE = { '3d': '3D printing', 'pcb': 'PCB fabrication', 'bot': 'Quantabot' };

  function currentTab() { return document.body.getAttribute('data-tab') || '3d'; }

  function updateContactLinks() {
    var link = waLink(TAB_MSG[currentTab()]);
    ['bar-wa', 'wa-float'].forEach(function (id) { $('#' + id).href = link; });
  }

  function showTab(name, opts) {
    opts = opts || {};
    if (TABS.indexOf(name) < 0) name = '3d';
    TABS.forEach(function (t) {
      var on = t === name;
      $('#tab-' + t).hidden = !on;
      var b = $('#t-' + t); b.setAttribute('aria-selected', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
    });
    document.body.setAttribute('data-tab', name);
    document.title = 'Quantum Prints | ' + TAB_TITLE[name] + ' in Nairobi';
    if (!opts.noHash) { try { history.replaceState(null, '', '#' + name); } catch (e) { /* ignore */ } }
    if (!opts.noScroll) window.scrollTo(0, 0);
    updateContactLinks();
    if (name === '3d' && viewer) viewer.render();
  }

  function goTo(id) {
    var el = document.getElementById(id); if (!el) return;
    var tab = el.closest('.tab');
    if (tab) showTab(tab.id.replace('tab-', ''), { noScroll: true });
    setTimeout(function () { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); }, 30);
  }

  function setupShell() {
    $$('.tab-btn').forEach(function (b) {
      b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
      b.addEventListener('keydown', function (e) {
        var i = TABS.indexOf(b.getAttribute('data-tab')), n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % 3; else if (e.key === 'ArrowLeft') n = (i + 2) % 3;
        if (n !== null) { e.preventDefault(); showTab(TABS[n], { noScroll: true }); $('#t-' + TABS[n]).focus(); }
      });
    });
    $$('[data-tab-link]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); showTab(a.getAttribute('data-tab-link')); }); });
    document.addEventListener('click', function (e) {
      var g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); goTo(g.getAttribute('data-go')); }
    });

    // theme
    var saved = store.get('theme', 'dark');
    document.documentElement.setAttribute('data-theme', saved === 'light' ? 'light' : 'dark');
    $('#theme-btn').addEventListener('click', function () {
      var d = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', d); store.set('theme', d);
      if (viewer) viewer.render();
    });

    // admin mode (upload tools). Stays on for this device until you press it again.
    function setAdmin(on) {
      store.set('admin', on ? 1 : 0);
      document.body.classList.toggle('admin', !!on);
      $('#admin-toggle').textContent = on ? 'Admin: on' : 'Admin';
      renderGallery(); renderBoards();
    }
    var isAdmin = !!store.get('admin', 0);
    if (/admin/.test(location.hash + location.search)) isAdmin = true;
    document.body.classList.toggle('admin', isAdmin);
    $('#admin-toggle').textContent = isAdmin ? 'Admin: on' : 'Admin';
    $('#admin-toggle').addEventListener('click', function () { setAdmin(!document.body.classList.contains('admin')); });

    // footer + links
    var B = CFG.business;
    $('#foot-city').textContent = B.city;
    $('#foot-hours').textContent = B.hours;
    var wa = $('#foot-wa'); wa.href = waLink(''); wa.textContent = 'WhatsApp +' + B.whatsapp;
    var em = $('#foot-mail'); em.href = 'mailto:' + B.email; em.textContent = B.email;

    window.addEventListener('hashchange', function () {
      var t = location.hash.replace('#', '').replace(/admin/, '').replace(/[?&=]/g, '');
      if (TABS.indexOf(t) >= 0 && t !== currentTab()) showTab(t, { noHash: true });
    });
    var start = location.hash.replace('#', '');
    showTab(TABS.indexOf(start) >= 0 ? start : '3d', { noScroll: true, noHash: TABS.indexOf(start) < 0 });
  }

  /* ======================================================================
     Shared: contact memory, delivery fields, drop zones
     ====================================================================== */
  function rememberContact(nameEl, phoneEl) {
    var c = store.get('contact', {});
    if (c.name && !nameEl.value) nameEl.value = c.name;
    if (c.phone && !phoneEl.value) phoneEl.value = c.phone;
    function save() { store.set('contact', { name: nameEl.value, phone: phoneEl.value }); }
    nameEl.addEventListener('change', save); phoneEl.addEventListener('change', save);
  }

  function setupDrop(zone, input, onFiles) {
    function pick() { input.click(); }
    zone.addEventListener('click', function (e) { if (e.target !== input) { e.preventDefault(); pick(); } });
    zone.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    ['dragenter', 'dragover'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (ev) { zone.addEventListener(ev, function (e) { e.preventDefault(); zone.classList.remove('over'); }); });
    zone.addEventListener('drop', function (e) { if (e.dataTransfer && e.dataTransfer.files.length) onFiles(Array.prototype.slice.call(e.dataTransfer.files)); });
    input.addEventListener('change', function () { if (input.files.length) onFiles(Array.prototype.slice.call(input.files)); input.value = ''; });
  }

  // Drop zone shows a clear "loaded" state: tick, file name, and a button to change it.
  function markLoaded(zone, title, btnText) {
    zone.classList.add('loaded');
    $('.drop-title', zone).textContent = title;
    $('.drop-btn', zone).textContent = btnText;
  }

  // A button shows a short busy state while it works, then goes back.
  function busy(btn, text, ms) {
    var old = btn.textContent;
    btn.classList.add('busy'); btn.textContent = text;
    setTimeout(function () { btn.classList.remove('busy'); btn.textContent = old; }, ms || 1600);
  }

  function setupQty(root, input, onChange) {
    $$('[data-q]', root).forEach(function (b) {
      b.addEventListener('click', function () { input.value = Math.max(1, Math.min(500, (parseInt(input.value, 10) || 1) + parseInt(b.getAttribute('data-q'), 10))); onChange(); });
    });
    input.addEventListener('input', onChange);
    input.addEventListener('change', function () { input.value = Math.max(1, Math.min(500, parseInt(input.value, 10) || 1)); onChange(); });
  }

  function nextTierText(tiers, qty) {
    var best = null, cur = 0;
    tiers.forEach(function (t) { if (qty >= t.min) cur = t.pct; });
    tiers.forEach(function (t) { if (qty < t.min && !best) best = t; });
    if (cur && best) return 'You save ' + cur + '%. Order ' + best.min + ' or more to save ' + best.pct + '%.';
    if (cur) return 'You save ' + cur + '% on this quantity.';
    if (best) return 'Order ' + best.min + ' or more and save ' + best.pct + '%.';
    return '';
  }

  /* ======================================================================
     3D PRINTING quote tool
     ====================================================================== */
  function init3d() {
    var C = CFG.print3d;
    var form = $('#form3d');
    var mats = Object.keys(C.materials).filter(function (k) { return C.materials[k].enabled; });
    var firstColour = C.colours.filter(function (c) { return c.inStock; })[0];
    var S = {
      mode: 'file', raw: null, analysis: null, tris: null, scale: 1, fileName: '', fit: null,
      material: mats[0], colour: firstColour ? firstColour.name : null,
      quality: C.defaultQuality, strength: C.defaultStrength, pattern: C.defaultPattern, qty: 1, rush: false, est: null
    };

    // spec block
    var q = C.quality.map(function (x) { return x.layer; });
    var inStock = C.colours.filter(function (c) { return c.inStock; }).length;
    var specRows = [
      ['Largest part', C.buildVolumeMm.join(' x ') + ' mm'],
      ['Materials', mats.join(', ')],
      ['Colours', inStock + ' in stock'],
      ['Layer height', Math.min.apply(null, q).toFixed(2) + ' to ' + Math.max.apply(null, q).toFixed(2) + ' mm'],
      ['Minimum order', kes(C.minOrder)],
      ['Delivery', 'Nairobi, or collect']
    ];
    var spec = $('#spec3d');
    specRows.forEach(function (r) { spec.appendChild(h('div', null, [h('dt', { text: r[0] }), h('dd', { text: r[1] })])); });

    // materials
    var matBox = $('#materials3d');
    mats.forEach(function (k) {
      var m = C.materials[k];
      matBox.appendChild(h('label', null, [
        h('input', { type: 'radio', name: 'mat3d', value: k, checked: k === S.material }),
        h('span', { class: 'card' }, [h('strong', { text: m.label }), h('span', { text: m.blurb }), m.confirmed ? null : h('em', { text: 'Price to be confirmed' })])
      ]));
    });
    matBox.addEventListener('change', function (e) { if (e.target.name === 'mat3d') { S.material = e.target.value; recalc(); } });

    // colours
    var colBox = $('#colours3d');
    C.colours.forEach(function (c) {
      colBox.appendChild(h('label', { title: c.name + (c.inStock ? '' : ' (out of stock)') }, [
        h('input', { type: 'radio', name: 'col3d', value: c.name, checked: c.name === S.colour, disabled: !c.inStock, 'aria-label': c.name + (c.inStock ? '' : ', out of stock') }),
        h('span', { class: 'sw', style: 'background:' + c.hex })
      ]));
    });
    function colourLabel() { $('#colour-name').textContent = S.colour || 'none'; }
    colBox.addEventListener('change', function (e) { if (e.target.name === 'col3d') { S.colour = e.target.value; colourLabel(); recalc(); } });
    colourLabel();

    // quality and strength
    function segment(box, name, list, current, onPick, labelFn) {
      list.forEach(function (it) {
        box.appendChild(h('label', null, [h('input', { type: 'radio', name: name, value: it.id, checked: it.id === current }), h('span', { text: labelFn(it) })]));
      });
      box.addEventListener('change', function (e) { if (e.target.name === name) onPick(e.target.value); });
    }
    function notes() {
      var qq = C.quality.filter(function (x) { return x.id === S.quality; })[0], ss = C.strength.filter(function (x) { return x.id === S.strength; })[0];
      var pp = C.patterns.filter(function (x) { return x.id === S.pattern; })[0];
      $('#quality-note').textContent = qq ? qq.note : '';
      $('#strength-note').textContent = ss ? ss.note : '';
      $('#pattern-note').textContent = pp ? pp.note : '';
    }
    segment($('#quality3d'), 'q3d', C.quality, S.quality, function (v) { S.quality = v; notes(); recalc(); }, function (x) { return x.label + ' ' + x.layer.toFixed(2) + ' mm'; });
    segment($('#strength3d'), 's3d', C.strength, S.strength, function (v) { S.strength = v; notes(); recalc(); }, function (x) { return x.label + ' (' + x.infill + '% infill)'; });
    segment($('#pattern3d'), 'p3d', C.patterns, S.pattern, function (v) { S.pattern = v; notes(); recalc(); }, function (x) { return x.label; });
    notes();

    // quantity + rush
    var qtyEl = $('#qty3d');
    setupQty(form, qtyEl, function () { S.qty = Math.max(1, parseInt(qtyEl.value, 10) || 1); $('#qty-note').textContent = nextTierText(C.qtyDiscounts, S.qty); recalc(); });
    $('#qty-note').textContent = nextTierText(C.qtyDiscounts, 1);
    $('#rush3d').addEventListener('change', function () { S.rush = this.checked; recalc(); });
    $('#rush-note').textContent = '(+' + C.rushSurchargePct + '%, for jobs under ' + C.rushMaxHours + ' print hours)';

    // delivery + contact
    var dl = $('#areas3d'); C.deliveryAreas.forEach(function (a) { dl.appendChild(h('option', { value: a })); });
    function syncDelivery(name, wrapId) {
      var v = $('input[name="' + name + '"]:checked').value;
      $('#' + wrapId).hidden = v !== 'deliver';
    }
    $('#deliv3d').addEventListener('change', function () { syncDelivery('deliv3d', 'area-wrap3d'); updateReport(); });
    ['name3d', 'phone3d', 'notes3d', 'area3d', 'brief3d'].forEach(function (id) { $('#' + id).addEventListener('input', updateReport); });
    rememberContact($('#name3d'), $('#phone3d'));

    // mode
    function setMode(m) {
      S.mode = m;
      $('#mode-file').hidden = m !== 'file'; $('#mode-brief').hidden = m !== 'brief';
      $('#attach-hint3d').textContent = m === 'file' ? 'In WhatsApp, attach your STL file in the same chat. The browser cannot attach it for you.' : 'In WhatsApp, add photos or sketches of your idea if you have them.';
      recalc();
    }
    $('#mode3d').addEventListener('change', function (e) { if (e.target.name === 'mode3d') setMode(e.target.value); });
    $('#no-file-btn').addEventListener('click', function () {
      var r = $('input[name="mode3d"][value="brief"]'); r.checked = true; setMode('brief'); steps.go(1); goTo('quote3d');
    });

    // file
    viewer = new Viewer($('#viewer3d'));
    setupDrop($('#drop3d'), $('#file3d'), function (files) { onFile(files[0]); });
    $('#units3d').addEventListener('change', function () { S.scale = parseFloat(this.value); applyScale(); recalc(); });

    function fileError(msg) { showError($('#file-error'), msg); $('#file-error').className = 'note bad'; }
    function onFile(file) {
      showError($('#file-error'), '');
      if (!file) return;
      if (!/\.stl$/i.test(file.name)) { fileError('This is not an STL file. Export your model as .stl and try again.'); return; }
      if (file.size > 150 * 1024 * 1024) { fileError('This file is larger than 150 MB. Message us and we will take it on WhatsApp.'); return; }
      readBuffer(file).then(function (buf) {
        var tris = QP.stl.parse(buf), a = QP.stl.analyse(tris);
        if (!a) { fileError('We found no shapes in this file. Export it again as a binary or ASCII STL.'); return; }
        S.fileName = file.name; S.raw = a; S.tris = QP.stl.sample(tris, 14000);
        $('#file-result').hidden = false;
        $('#file-name').textContent = file.name + '  (' + (file.size < 1048576 ? Math.max(1, Math.round(file.size / 1024)) + ' KB' : (file.size / 1048576).toFixed(1) + ' MB') + ')';
        markLoaded($('#drop3d'), 'Loaded: ' + file.name, 'Change file');
        viewer.set(S.tris);
        applyScale(); recalc();
      }).catch(function () { fileError('We could not read this file. Export it again as an STL and try again.'); });
    }
    function applyScale() {
      if (!S.raw) return;
      S.analysis = QP.stl.scale(S.raw, S.scale);
      var a = S.analysis;
      S.fit = QP.stl.fits(a.size, C.buildVolumeMm);
      factsInto($('#file-facts'), [
        ['Size', mm(a.size[0]) + ' x ' + mm(a.size[1]) + ' x ' + mm(a.size[2]) + ' mm'],
        ['Volume', (a.volumeMm3 / 1000).toFixed(1) + ' cm3'],
        ['Fits our printer', S.fit.ok ? 'Yes' : 'No']
      ]);
      var note = $('#file-note'); note.className = 'note';
      var big = Math.max.apply(null, a.size);
      if (!S.fit.ok) { note.className = 'note bad'; note.textContent = 'This part is larger than our printer (' + C.buildVolumeMm.join(' x ') + ' mm). If the size looks wrong, change the units. If it is right, message us. We can split it into pieces.'; }
      else if (big < 3 || big > 1000) { note.className = 'note bad'; note.textContent = 'The size looks odd (' + mm(big) + ' mm on the longest side). Check the model units.'; }
      else if (!S.fit.asIs) note.textContent = 'We will turn the part on the bed so it fits.';
      else if (a.suspect) note.textContent = 'This model may have gaps, so the weight may be off. We check every file by hand before printing.';
      else note.textContent = 'Drag the picture to turn the part.';
    }

    // price
    function recalc() {
      var ro = $('#readout3d'), price = $('#ro-price3d'), sub = $('#ro-sub3d'), state = $('#ro-state3d');
      var facts = $('#ro-facts3d'), lines = $('#ro-lines3d');
      ro.classList.remove('bad'); S.est = null; clear(facts); clear(lines);
      var rush = $('#rush3d');
      if (S.mode === 'brief') {
        state.textContent = 'QUOTE ON REVIEW'; price.textContent = 'KES --';
        sub.textContent = 'We read your idea, then send a price on WhatsApp.';
      } else if (!S.analysis) {
        state.textContent = 'NO FILE YET'; price.textContent = 'KES --'; sub.textContent = 'Add your file to see a price.';
      } else if (!S.fit.ok) {
        ro.classList.add('bad'); state.textContent = 'TOO LARGE'; price.textContent = 'Too large';
        sub.textContent = 'This part does not fit our ' + C.buildVolumeMm.join(' x ') + ' mm bed. Check the units or message us.';
      } else {
        var e = P.estimate3d(CFG, S.analysis, { material: S.material, quality: S.quality, strength: S.strength, pattern: S.pattern, qty: S.qty, rush: S.rush });
        S.est = e;
        state.textContent = 'ESTIMATE'; price.textContent = kes(e.total);
        sub.textContent = e.qty + ' x ' + S.material + (S.colour ? ', ' + S.colour : '') + '. Ready in about ' + e.daysText + '.';
        factsInto(facts, [
          ['Weight', Math.round(e.grams) + ' g' + (e.qty > 1 ? ' (' + Math.round(e.gramsEach) + ' g each)' : '')],
          ['Detail', e.quality.label + ', ' + e.quality.layer.toFixed(2) + ' mm'],
          ['Infill', e.strength.label + ' ' + e.strength.infill + '%, ' + e.pattern.label]
        ]);
        linesInto(lines, e.lines, e.total);
        rush.disabled = !e.rushAllowed;
        if (!e.rushAllowed && S.rush) { S.rush = false; rush.checked = false; recalc(); return; }
      }
      if (!S.est) rush.disabled = false;
      updateReport();
    }

    function reportText() {
      var e = S.est, deliver = $('input[name="deliv3d"]:checked').value === 'deliver';
      var L = ['QUANTUM PRINTS - 3D PRINT REQUEST'];
      if (S.mode === 'file') {
        L.push('File: ' + (S.fileName || 'none yet') + (S.fileName ? ' (I will attach it in this chat)' : ''));
        if (S.analysis) L.push('Size: ' + mm(S.analysis.size[0]) + ' x ' + mm(S.analysis.size[1]) + ' x ' + mm(S.analysis.size[2]) + ' mm');
      } else {
        L.push('File: none. I have an idea.');
        L.push('My idea: ' + ($('#brief3d').value.trim() || '(not written yet)'));
      }
      L.push('Material: ' + S.material + (S.colour ? ', ' + S.colour : ''));
      var qq = C.quality.filter(function (x) { return x.id === S.quality; })[0], ss = C.strength.filter(function (x) { return x.id === S.strength; })[0];
      L.push('Detail: ' + qq.label + ' (' + qq.layer.toFixed(2) + ' mm)');
      var pp2 = C.patterns.filter(function (x) { return x.id === S.pattern; })[0];
      L.push('Strength: ' + ss.label + ' (' + ss.infill + '% infill)');
      L.push('Infill pattern: ' + (pp2 ? pp2.label : S.pattern));
      L.push('Copies: ' + S.qty);
      L.push('Speed: ' + (e && e.rushApplied ? 'Rush' : 'Standard') + (e ? ' (about ' + e.daysText + ')' : ''));
      L.push('Estimated price: ' + (e ? kes(e.total) + ' (about ' + Math.round(e.grams) + ' g, ' + fmtHours(e.hours) + ' print time)' : 'to be quoted'));
      L.push('Get it: ' + (deliver ? 'Delivery in Nairobi - ' + ($('#area3d').value.trim() || '(area not given)') + ' (fee to be quoted)' : 'I will collect it'));
      L.push('Name: ' + ($('#name3d').value.trim() || '(not given)'));
      L.push('Phone: ' + ($('#phone3d').value.trim() || '(not given)'));
      var n = $('#notes3d').value.trim(); if (n) L.push('Notes: ' + n);
      return L.join('\n');
    }
    function updateReport() { $('#report3d').textContent = reportText(); }

    function contactError() {
      if ($('#name3d').value.trim().length < 2) return 'Enter your name.';
      if ($('#phone3d').value.replace(/\D/g, '').length < 9) return 'Enter a phone number we can reach on WhatsApp.';
      if ($('input[name="deliv3d"]:checked').value === 'deliver' && $('#area3d').value.trim().length < 2) return 'Enter your delivery area in Nairobi.';
      return '';
    }
    function send(kind) {
      var err = contactError(), errEl = $('.step-error', form.querySelector('[data-step="4"]'));
      showError(errEl, err); if (err) return;
      var text = reportText(), subject = 'Quantum Prints 3D request from ' + $('#name3d').value.trim();
      deliver(subject, text);
      if (kind === 'wa') { busy($('#send-wa3d'), 'Opening WhatsApp...'); window.open(waLink(text), '_blank', 'noopener'); }
      else if (kind === 'mail') window.location.href = mailLink(subject, text);
    }
    $('#send-wa3d').addEventListener('click', function () { send('wa'); });
    $('#send-mail3d').addEventListener('click', function () { send('mail'); });
    $('#copy3d').addEventListener('click', function () { copyText(reportText(), this); });

    // wizard
    var steps = new Steps(form, $('#stepper3d'), ['File', 'Material', 'Options', 'Send'], function (i) {
      if (i === 1) {
        if (S.mode === 'file') {
          if (!S.analysis) return 'Add your STL file first. If you have no file, choose "I have an idea only".';
          if (!S.fit.ok) return 'This part is too large for our printer. Change the units, or message us to split it.';
        } else if ($('#brief3d').value.trim().length < 10) return 'Describe your part in a few words so we can price it.';
      }
      if (i === 2 && (!S.material || !S.colour)) return 'Choose a material and a colour.';
      return '';
    });
    steps.onenter = function (n) { if (n === 4) updateReport(); };

    $('#ro-more3d').open = window.matchMedia('(min-width: 961px)').matches;
    setMode('file');
  }

  /* ======================================================================
     PCB quote tool
     ====================================================================== */
  function initPcb() {
    var C = CFG.pcb, L = C.limits, D = C.design;
    var form = $('#formpcb');
    var S = { mode: 'files', info: null, checks: [], fileLabel: '', rush: false, student: false, tier: D.tiers[0].id };

    // spec block
    var tr = P.dayRange(C.standardDays[0], C.standardDays[1]);
    var rows = [
      ['Layers', 'Single-sided. Double-sided by hand.'],
      ['Largest board', L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm'],
      ['Thinnest track', L.traceOkMm.toFixed(2) + ' mm (' + L.traceTryMm.toFixed(2) + ' mm we try)'],
      ['Drill size', L.drillMm.toFixed(1) + ' mm, every hole'],
      ['Solder mask', 'Green'],
      ['Services', 'Board only, parts, soldering, PCB design'],
      ['We solder', 'Through-hole and standard SMD. Not fine-pitch.'],
      ['Turnaround', tr + ', rush ' + P.dayRange(C.rushDays[0], C.rushDays[1])],
      ['Files', 'Gerber + drill zip, KiCad exports'],
      ['Students', C.studentDiscountPct ? C.studentDiscountPct + '% off with student ID' : 'Final-year projects welcome']
    ];
    var spec = $('#spec-pcb'); rows.forEach(function (r) { spec.appendChild(h('div', null, [h('dt', { text: r[0] }), h('dd', { text: r[1] })])); });

    // elements
    var W = $('#w-pcb'), Hh = $('#h-pcb'), LY = $('#layers-pcb'), QTY = $('#qty-pcb'), THT = $('#tht-pcb'), SMD = $('#smd-pcb');
    var PL = $('#parts-list'), PB = $('#parts-budget'), BR = $('#design-brief');
    $('#rush-note-pcb').textContent = '(+' + C.rushSurchargePct + '%, for small boards only)';
    $('#student-note-pcb').textContent = C.studentDiscountPct ? '(' + C.studentDiscountPct + '% off the board. Show your student ID when you collect.)' : '';
    if (!C.studentDiscountPct) $('#student-pcb').closest('label').hidden = true;
    $('#qty-note-pcb').textContent = nextTierText(C.qtyDiscounts, 1);

    function val(name) { return $('input[name="' + name + '"]:checked').value; }
    function service() { return val('service-pcb'); }
    function wantsSolder() { var v = service(); return v === 'solder' || v === 'partsSolder'; }
    function wantsParts() { var v = service(); return v === 'parts' || v === 'partsSolder'; }
    function designOnly() { return S.mode === 'design' && val('design-scope') === 'files'; }
    function tierObj() { return D.tiers.filter(function (t) { return t.id === S.tier; })[0] || D.tiers[0]; }

    // design tiers
    var tierBox = $('#design-tiers');
    D.tiers.forEach(function (t) {
      tierBox.appendChild(h('label', null, [
        h('input', { type: 'radio', name: 'tier-pcb', value: t.id, checked: t.id === S.tier }),
        h('span', { class: 'card' }, [h('strong', { text: t.label + (t.fee === null || t.fee === undefined ? '  Price on request' : '  ' + kes(t.fee)) }), h('span', { text: t.detail })])
      ]));
    });
    tierBox.addEventListener('change', function (e) { if (e.target.name === 'tier-pcb') { S.tier = e.target.value; recalc(); } });

    function scopeNote() {
      $('#design-scope-note').textContent = designOnly()
        ? 'You get the Gerber and drill files. You can make the board anywhere. ' + D.revisionsNote
        : 'We design the board, then make it. Design takes about ' + P.dayRange(D.days[0], D.days[1]) + ' before we start making it. ' + D.revisionsNote;
    }
    function updateServiceUI() {
      var sol = wantsSolder(), par = wantsParts(), files = S.mode === 'files';
      $('#solder-counts').hidden = !(sol && files);
      $('#parts-opts').hidden = !(par && files);
      var note = '';
      if (!files && (sol || par)) note = 'We price soldering and parts after the design is final. The estimate covers the design and the board only.';
      else if (files && sol && S.info && S.info.hasPaste && !QP.gerber.canSolderSmd(S.info)) note = 'Your board has fine-pitch parts. We solder the other parts. We do not solder the fine-pitch ones.';
      $('#solder-note-pcb').textContent = note;
    }
    function updateModeUI() {
      var files = S.mode === 'files';
      $('#pcb-mode-files').hidden = !files; $('#pcb-mode-design').hidden = files;
      $('#pcb-size-hint').textContent = files ? 'Filled in from your files. Change them if needed.'
        : 'Optional. If you leave it empty we choose a size. The estimate assumes ' + D.defaultBoardMm.join(' x ') + ' mm.';
      $('#size-note-pcb').hidden = !files;
      $('#design-only-note').hidden = !designOnly();
      $('#board-opts').hidden = designOnly();
      scopeNote(); updateServiceUI();
    }
    function setMode(m) { S.mode = m; updateModeUI(); recalc(); }
    $('#mode-pcb').addEventListener('change', function (e) { if (e.target.name === 'mode-pcb') setMode(e.target.value); });
    $('#design-scope').addEventListener('change', function () { updateModeUI(); recalc(); });
    $('#design-cta').addEventListener('click', function () {
      $('input[name="mode-pcb"][value="design"]').checked = true; setMode('design'); steps.go(1); goTo('quotepcb');
    });

    // files
    setupDrop($('#droppcb'), $('#filepcb'), onFiles);
    function pcbError(msg) { var n = $('#pcb-error'); showError(n, msg); n.className = 'note bad'; }
    function onFiles(files) {
      pcbError('');
      Promise.all(files.map(function (f) { return readBuffer(f).then(function (b) { return { name: f.name, buf: b }; }); }))
        .then(function (list) { S.fileLabel = files.map(function (f) { return f.name; }).join(', '); return QP.zip.expand(list); })
        .then(function (texts) {
          var info = QP.gerber.analyse(texts, L);
          if (!info.gerberCount && !info.drillCount) { pcbError('We could not find Gerber or drill files in this upload. Send a zip of your Gerber and drill files. In KiCad: File, Plot, then Generate Drill Files. Or choose "Design it for me".'); return; }
          S.info = info; S.checks = QP.gerber.check(info, L);
          if (info.sizeMm) { W.value = info.sizeMm[0]; Hh.value = info.sizeMm[1]; }
          LY.value = info.layers === 2 ? '2' : '1';
          THT.value = info.tht || 0;
          SMD.value = QP.gerber.canSolderSmd(info) ? info.smdPads : 0;
          showChecks(); updateServiceUI(); recalc();
        })
        .catch(function (e) {
          var m = String(e && e.message);
          if (m === 'no-decompression') pcbError('This browser cannot open zip files. Upload the loose .gbr and .drl files instead, or use a newer browser.');
          else if (m === 'not-a-zip') pcbError('This zip file could not be read. Export it again, or upload the loose Gerber files.');
          else pcbError('We could not read these files. Enter the size by hand and send the files in WhatsApp.');
        });
    }
    function showChecks() {
      var i = S.info, list = clear($('#pcb-check-list'));
      $('#pcb-checks').hidden = false;
      markLoaded($('#droppcb'), 'Loaded: ' + (i.gerberCount + i.drillCount) + ' file' + (i.gerberCount + i.drillCount === 1 ? '' : 's'), 'Change files');
      $('#pcb-found').textContent = i.gerberCount + ' Gerber, ' + i.drillCount + ' drill file' + (i.drillCount === 1 ? '' : 's') + (i.totalHoles ? ', ' + i.totalHoles + ' holes' : '');
      S.checks.forEach(function (c) { list.appendChild(h('li', { class: c.level }, [h('span', { class: 'lv', text: c.level === 'ok' ? 'OK' : c.level === 'warn' ? 'NOTE' : 'NO' }), h('span', { text: c.text })])); });
    }

    // inputs
    [W, Hh, LY, THT, SMD, PB].forEach(function (el) { el.addEventListener('input', recalc); el.addEventListener('change', recalc); });
    [PL, BR].forEach(function (el) { el.addEventListener('input', updateReport); });
    setupQty(form, QTY, function () { $('#qty-note-pcb').textContent = nextTierText(C.qtyDiscounts, Math.max(1, parseInt(QTY.value, 10) || 1)); recalc(); });
    $('#finish-pcb').addEventListener('change', recalc);
    $('#mask-pcb').addEventListener('change', recalc);
    $('#service-pcb').addEventListener('change', function () { updateServiceUI(); recalc(); });
    $('#rush-pcb').addEventListener('change', function () { S.rush = this.checked; recalc(); });
    $('#student-pcb').addEventListener('change', function () { S.student = this.checked; recalc(); });
    $('#deliv-pcb').addEventListener('change', function () { $('#area-wrap-pcb').hidden = val('deliv-pcb') !== 'deliver'; updateReport(); });
    ['name-pcb', 'org-pcb', 'phone-pcb', 'notes-pcb', 'area-pcb'].forEach(function (id) { $('#' + id).addEventListener('input', updateReport); });
    rememberContact($('#name-pcb'), $('#phone-pcb'));

    function inputs() {
      var w = parseFloat(W.value), hh = parseFloat(Hh.value), assumed = false, files = S.mode === 'files', info = S.info;
      if (!files && !(w > 0 && hh > 0)) { w = D.defaultBoardMm[0]; hh = D.defaultBoardMm[1]; assumed = true; }
      return {
        wMm: w, hMm: hh, assumed: assumed, layers: parseInt(LY.value, 10), qty: Math.max(1, parseInt(QTY.value, 10) || 1),
        finish: val('finish-pcb'), mask: val('mask-pcb') === 'green',
        solder: wantsSolder() && files, parts: wantsParts() && files, partsBudget: files ? (parseFloat(PB.value) || 0) : 0,
        holes: files && info && info.drillCount ? info.totalHoles : undefined,
        vias: files && info ? info.vias : 0,
        thtJoints: parseInt(THT.value, 10) || 0, smdPads: parseInt(SMD.value, 10) || 0,
        rush: S.rush, student: S.student,
        design: !files, designFee: files ? null : tierObj().fee, designOnly: designOnly()
      };
    }
    function sizeProblem(o) {
      if (!(o.wMm > 0 && o.hMm > 0)) return 'none';
      var a = [o.wMm, o.hMm].sort(function (x, y) { return y - x; }), m = L.maxBoardMm.slice().sort(function (x, y) { return y - x; });
      if (a[0] > m[0] || a[1] > m[1]) return 'big';
      return '';
    }

    var est = null;
    function recalc() {
      var o = inputs(), ro = $('#readout-pcb'), price = $('#ro-price-pcb'), sub = $('#ro-sub-pcb'), state = $('#ro-state-pcb');
      var facts = $('#ro-facts-pcb'), lines = $('#ro-lines-pcb');
      ro.classList.remove('bad'); price.classList.remove('small'); est = null; clear(facts); clear(lines);
      var problem = o.designOnly ? '' : sizeProblem(o), inner = S.mode === 'files' && S.info && S.info.hasInner;
      if (problem === 'none') { state.textContent = 'NO SIZE YET'; price.textContent = 'KES --'; sub.textContent = 'Add your files or enter the size to see a price.'; }
      else if (problem === 'big' || inner) {
        ro.classList.add('bad'); state.textContent = 'CANNOT MAKE'; price.textContent = 'Not possible';
        sub.textContent = inner ? 'We make single and double-sided boards only.' : 'This board is larger than ' + L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm. Message us. We may split it.';
      } else {
        est = P.estimatePcb(CFG, o);
        state.textContent = est.total === null ? 'QUOTE ON WHATSAPP' : 'ESTIMATE';
        price.textContent = est.total === null ? 'To be quoted' : kes(est.total) + (est.pending.length ? ' +' : '');
        if (est.total === null) price.classList.add('small'); else price.classList.remove('small');
        if (o.designOnly) {
          sub.textContent = 'PCB design, ' + tierObj().label.toLowerCase() + '. Files ready in about ' + est.daysText + '.';
          factsInto(facts, [['Service', 'Design files only'], ['Complexity', tierObj().label], ['Ready in', est.daysText]]);
        } else {
          var sz = mm(o.wMm) + ' x ' + mm(o.hMm) + ' mm' + (o.assumed ? ' (assumed)' : '');
          sub.textContent = est.qty + ' x ' + sz + ', ' + (o.layers === 2 ? 'double' : 'single') + '-sided. Ready in about ' + est.daysText + '.';
          factsInto(facts, [['Board area', est.area.toFixed(1) + ' cm2 each'], ['Holes', est.holes + (est.holesKnown ? '' : ' (estimate)')], ['Ready in', est.daysText]]);
          if (o.parts && !est.partsPriced) sub.textContent += ' Parts are priced from your list on WhatsApp.';
        }
        if (est.pending.length) sub.textContent += ' Not included yet: ' + pendingText(est.pending) + '. We price ' + (est.pending.length > 1 ? 'these' : 'this') + ' on WhatsApp.';
        linesInto(lines, est.lines, est.total);
        $('#rush-pcb').disabled = !est.rushAllowed;
        if (!est.rushAllowed && S.rush && !o.designOnly) { S.rush = false; $('#rush-pcb').checked = false; recalc(); return; }
      }
      updateReport();
    }

    var SERVICE_LABEL = {
      board: 'Board only',
      solder: 'Board and soldering (I bring the parts)',
      parts: 'Board and parts (you buy the parts, not soldered)',
      partsSolder: 'Board, parts and soldering (you buy and solder the parts)'
    };
    function reportText() {
      var o = inputs(), deliver = val('deliv-pcb') === 'deliver', Ls = ['QUANTUM PRINTS - PCB REQUEST'];
      if (S.mode === 'design') {
        var t = tierObj();
        Ls.push('Design service: ' + (o.designOnly ? 'design files only' : 'design and make the board'));
        Ls.push('Complexity: ' + t.label + (t.fee === null || t.fee === undefined ? ' (price on request)' : ' (' + kes(t.fee) + ')'));
        Ls.push('What the board should do: ' + (BR.value.trim() || '(not written yet)'));
        Ls.push('Board size: ' + (o.assumed ? 'not decided (the estimate assumes ' + mm(o.wMm) + ' x ' + mm(o.hMm) + ' mm)' : mm(o.wMm) + ' x ' + mm(o.hMm) + ' mm') + ', ' + (o.layers === 2 ? 'double' : 'single') + '-sided');
      } else {
        Ls.push('Files: ' + (S.fileLabel ? S.fileLabel + ' (I will attach them in this chat)' : 'none yet'));
        Ls.push('Board: ' + (o.wMm > 0 ? mm(o.wMm) + ' x ' + mm(o.hMm) + ' mm' : '(size not given)') + ', ' + (o.layers === 2 ? 'double' : 'single') + '-sided');
      }
      if (!o.designOnly) {
        Ls.push('Quantity: ' + o.qty);
        Ls.push('Service: ' + SERVICE_LABEL[service()]);
        if (o.solder) Ls.push('Soldering: ' + o.thtJoints + ' through-hole joints, ' + o.smdPads + ' SMD pads');
        if (o.parts) {
          var list = PL.value.trim().split('\n').map(function (x) { return '  ' + x.trim(); }).filter(function (x) { return x.length > 2; });
          Ls.push('Parts list:' + (list.length ? '\n' + list.join('\n') : ' (not written yet)'));
          Ls.push('Parts cost for one board: ' + (o.partsBudget ? kes(o.partsBudget) : 'not known, please price from my list'));
        }
        Ls.push('Copper finish: ' + (o.finish === 'tinned' ? 'Tin coated' : 'Bare copper'));
        Ls.push('Solder mask: ' + (o.mask ? 'Green' : 'None'));
        if (S.mode === 'files' && S.checks.length) {
          Ls.push('File check:');
          S.checks.forEach(function (c) { Ls.push('  [' + (c.level === 'ok' ? 'OK' : c.level === 'warn' ? 'NOTE' : 'NO') + '] ' + c.text); });
        }
        Ls.push('Speed: ' + (est && est.rushApplied ? 'Rush' : 'Standard') + (est ? ' (about ' + est.daysText + ')' : ''));
        if (S.student) Ls.push('Student: yes (ID shown on collection)');
      } else if (est) Ls.push('Ready in: about ' + est.daysText);
      var priceText = !est || est.total === null ? 'to be quoted' : kes(est.total) + (est.pending.length ? ' so far' : '');
      if (est && est.pending.length) priceText += ' (not included yet, please quote: ' + pendingText(est.pending) + ')';
      Ls.push('Estimated price: ' + priceText + (S.mode === 'design' && !o.designOnly && est && est.total !== null ? ' (design and board only)' : ''));
      if (!o.designOnly) Ls.push('Get it: ' + (deliver ? 'Delivery in Nairobi - ' + ($('#area-pcb').value.trim() || '(area not given)') + ' (fee to be quoted)' : 'I will collect it'));
      Ls.push('Name: ' + ($('#name-pcb').value.trim() || '(not given)'));
      var org = $('#org-pcb').value.trim(); if (org) Ls.push('School or organisation: ' + org);
      Ls.push('Phone: ' + ($('#phone-pcb').value.trim() || '(not given)'));
      var n = $('#notes-pcb').value.trim(); if (n) Ls.push('Notes: ' + n);
      return Ls.join('\n');
    }
    function updateReport() { $('#report-pcb').textContent = reportText(); }

    function contactError() {
      if ($('#name-pcb').value.trim().length < 2) return 'Enter your name.';
      if ($('#phone-pcb').value.replace(/\D/g, '').length < 9) return 'Enter a phone number we can reach on WhatsApp.';
      if (!designOnly() && val('deliv-pcb') === 'deliver' && $('#area-pcb').value.trim().length < 2) return 'Enter your delivery area in Nairobi.';
      return '';
    }
    function send(kind) {
      var err = contactError(), errEl = $('.step-error', form.querySelector('[data-step="3"]'));
      showError(errEl, err); if (err) return;
      var text = reportText(), subject = 'Quantum Prints PCB request from ' + $('#name-pcb').value.trim();
      deliver(subject, text);
      if (kind === 'wa') { busy($('#send-wa-pcb'), 'Opening WhatsApp...'); window.open(waLink(text), '_blank', 'noopener'); }
      else if (kind === 'mail') window.location.href = mailLink(subject, text);
    }
    $('#send-wa-pcb').addEventListener('click', function () { send('wa'); });
    $('#send-mail-pcb').addEventListener('click', function () { send('mail'); });
    $('#copy-pcb').addEventListener('click', function () { copyText(reportText(), this); });

    var steps = new Steps(form, $('#stepperpcb'), ['Design', 'Options', 'Send'], function (i) {
      var o = inputs();
      if (i === 1) {
        if (S.mode === 'design') {
          if (BR.value.trim().length < 15) return 'Describe what the board should do, in a few words.';
          if (!o.designOnly && sizeProblem(o) === 'big') return 'This board is larger than ' + L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm. Make it smaller, or message us.';
        } else {
          var p = sizeProblem(o);
          if (p === 'none') return 'Add your Gerber files, or enter the board width and height. No files? Choose "Design it for me".';
          if (p === 'big') return 'This board is larger than ' + L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm. Message us and we may split it.';
          if (S.info && S.info.hasInner) return 'We make single-sided and double-sided boards only.';
        }
      }
      if (i === 2 && !o.designOnly && o.parts && PL.value.trim().length < 4) return 'List the parts you want us to buy.';
      return '';
    });
    steps.onenter = function (n) { if (n === 3) updateReport(); };
    $('#ro-more-pcb').open = window.matchMedia('(min-width: 961px)').matches;
    updateModeUI();
    recalc();
  }

  /* ======================================================================
     Gallery. Shared with every visitor through media/gallery.json.
     The admin "Upload media" button saves the file and the list into the
     GitHub repository, so every device sees it after the site rebuilds.
     ====================================================================== */
  var GH_VERSION = '2022-11-28';
  var MAX_VIDEO_BYTES = 25 * 1024 * 1024;
  var gallery = { items: [], filter: 'All' };

  function ghRepo() { var g = CFG.github || {}; return g.owner + '/' + g.repo; }
  function ghBranch() { return (CFG.github && CFG.github.branch) || 'main'; }
  function ghToken() { return store.get('gh', ''); }
  function rawUrl(path) { return 'https://raw.githubusercontent.com/' + ghRepo() + '/' + ghBranch() + '/' + path; }
  function b64FromText(t) { return btoa(unescape(encodeURIComponent(t))); }
  function textFromB64(b) { return decodeURIComponent(escape(atob(String(b).replace(/\s/g, '')))); }
  function slug(t) { return String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30) || 'media'; }

  function ghFetch(method, path, body, token) {
    return fetch('https://api.github.com/repos/' + ghRepo() + path, {
      method: method,
      headers: {
        'Authorization': 'Bearer ' + (token || ghToken()),
        'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': GH_VERSION,
        'Content-Type': 'application/json'
      },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var data = null; try { data = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
        return { ok: r.ok, status: r.status, data: data };
      });
    });
  }
  function ghError(r) {
    var e = new Error(
      r.status === 401 ? 'GitHub refused the token. It may have expired. Press Disconnect GitHub and connect again.' :
      r.status === 403 ? 'The token is not allowed to change this repository. It needs "Contents: Read and write" for ' + ghRepo() + '.' :
      r.status === 404 ? 'GitHub cannot find ' + ghRepo() + ' with this token. Check that the token covers this repository.' :
      'GitHub returned an error (' + r.status + ')' + (r.data && r.data.message ? ': ' + r.data.message : '') + '.'
    );
    e.status = r.status; e.fromGitHub = true;
    return e;
  }
  function friendly(e) {
    if (e && e.fromGitHub) return e.message;
    if (e && e.message && !/Failed to fetch|NetworkError|Load failed/i.test(e.message)) return e.message;
    return 'Cannot reach GitHub. Check your internet connection and try again.';
  }

  function ghReadList() {
    return ghFetch('GET', '/contents/media/gallery.json?ref=' + encodeURIComponent(ghBranch())).then(function (r) {
      if (r.status === 404) return { sha: null, items: [] };
      if (!r.ok) throw ghError(r);
      var items;
      try { items = JSON.parse(textFromB64(r.data.content)); } catch (e) { items = null; }
      if (!Array.isArray(items)) throw new Error('The gallery list file (media/gallery.json) is damaged. Fix it on GitHub first. Nothing was changed.');
      return { sha: r.data.sha, items: items };
    });
  }
  function ghUpdateList(mutate, message) {
    var tries = 0;
    function attempt() {
      return ghReadList().then(function (cur) {
        var next = mutate(cur.items.slice());
        var body = { message: message, content: b64FromText(JSON.stringify(next, null, 2) + '\n'), branch: ghBranch() };
        if (cur.sha) body.sha = cur.sha;
        return ghFetch('PUT', '/contents/media/gallery.json', body).then(function (r) {
          if (r.ok) return next;
          if ((r.status === 409 || r.status === 422) && ++tries < 3) return attempt();   // the list changed while we worked: read it again
          throw ghError(r);
        });
      });
    }
    return attempt();
  }
  function ghPutFile(path, b64, message) {
    return ghFetch('PUT', '/contents/' + path, { message: message, content: b64, branch: ghBranch() }).then(function (r) {
      if (!r.ok) throw ghError(r);
      return r;
    });
  }
  function ghDeleteFile(path, message) {
    return ghFetch('GET', '/contents/' + path + '?ref=' + encodeURIComponent(ghBranch())).then(function (r) {
      if (r.status === 404) return true;
      if (!r.ok) throw ghError(r);
      return ghFetch('DELETE', '/contents/' + path, { message: message, sha: r.data.sha, branch: ghBranch() }).then(function (d) {
        if (!d.ok) throw ghError(d);
        return true;
      });
    });
  }

  function adminStatus(msg, bad) {
    $$('.admin-status').forEach(function (n) { n.textContent = msg || ''; n.className = 'note admin-status admin-only' + (bad ? ' bad' : ''); });
  }

  function loadGallery() {
    function parse(r) { if (!r.ok) throw new Error('not ok'); return r.json(); }
    var t = '?t=' + Date.now();
    return fetch('media/gallery.json' + t, { cache: 'no-store' }).then(parse)
      .catch(function () { return fetch(rawUrl('media/gallery.json') + t, { cache: 'no-store' }).then(parse); })
      .then(function (list) { gallery.items = Array.isArray(list) ? list : []; })
      .catch(function () { gallery.items = []; })
      .then(function () { renderGallery(); renderBoards(); });
  }

  function makeMedia(g, controls) {
    var src = g.blobUrl || g.path, el;
    if (g.type === 'video') {
      el = h('video', { src: src, muted: true, loop: true, playsinline: true, preload: 'metadata', 'aria-label': g.title });
      if (controls) { el.controls = true; }
      el.muted = !controls;
      el.autoplay = true;
      var pr = el.play && el.play(); if (pr && pr.catch) pr.catch(function () { /* autoplay blocked */ });
    } else el = h('img', { src: src, alt: g.title, loading: 'lazy' });
    var tried = false;
    el.addEventListener('error', function () { if (tried || g.blobUrl) return; tried = true; el.src = rawUrl(g.path); });   // site not rebuilt yet: use GitHub directly
    return el;
  }

  function tile(g, admin) {
    var meta = g.kind === 'board' ? (g.note || '') : (g.material + ' / ' + Number(g.layer || 0.2).toFixed(2) + ' mm');
    var thumb = h('button', { type: 'button', class: 'thumb', 'aria-label': 'Open ' + g.title, onclick: function () { openMedia(g); } }, [makeMedia(g, false)]);
    var fig = h('figure', { class: 'tile' }, [
      g.blobUrl ? h('span', { class: 'tag pending', text: 'PUBLISHING' }) : null,
      g.type === 'video' ? h('span', { class: 'play', text: 'VIDEO' }) : null,
      thumb,
      h('figcaption', null, [h('strong', { text: g.title }), h('span', { class: 'meta', text: meta })])
    ]);
    if (admin && !g.blobUrl) {
      fig.appendChild(h('div', { class: 'tile-actions' }, [h('button', { type: 'button', class: 'btn btn-sm ghost', text: 'Delete', onclick: function () { removeItem(g, this); } })]));
    }
    return fig;
  }

  function renderGallery() {
    var admin = document.body.classList.contains('admin');
    var all = gallery.items.filter(function (g) { return g.kind !== 'board'; });
    var f = gallery.filter, mats = [];
    all.forEach(function (g) { if (g.material && mats.indexOf(g.material) < 0) mats.push(g.material); });
    var filters = all.length ? ['All'].concat(mats) : [];
    if (all.some(function (g) { return g.type === 'video'; })) filters.push('Videos');
    if (filters.indexOf(f) < 0) f = gallery.filter = 'All';
    var bar = clear($('#gal-filters'));
    if (filters.length > 2) filters.forEach(function (x) { bar.appendChild(h('button', { type: 'button', class: 'chip', 'aria-pressed': x === f ? 'true' : 'false', text: x, onclick: function () { gallery.filter = x; renderGallery(); } })); });
    var grid = clear($('#gallery-grid'));
    var shown = all.filter(function (g) { return f === 'All' || (f === 'Videos' ? g.type === 'video' : g.material === f); });
    if (!shown.length) { grid.appendChild(h('div', { class: 'empty', text: 'Photos and videos of finished prints are coming soon. Send us your file and we will make one of the first.' })); return; }
    shown.forEach(function (g) { grid.appendChild(tile(g, admin)); });
  }

  function renderBoards() {
    var admin = document.body.classList.contains('admin');
    var boards = gallery.items.filter(function (g) { return g.kind === 'board'; });
    var grid = clear($('#pcb-gallery'));
    if (!boards.length) { grid.appendChild(h('div', { class: 'empty', text: 'Photos of finished boards are coming soon. Send us your design and we will make one of the first.' })); return; }
    boards.forEach(function (g) { grid.appendChild(tile(g, admin)); });
  }

  function removeItem(g, btn) {
    if (!window.confirm('Delete "' + g.title + '" from the gallery for everyone?')) return;
    if (!ghToken()) { openConnect(function () { removeItem(g, btn); }); return; }
    btn.disabled = true; adminStatus('Deleting...');
    ghUpdateList(function (items) { return items.filter(function (x) { return x.id !== g.id; }); }, 'Gallery: remove ' + g.title)
      .then(function () { return ghDeleteFile(g.path, 'Remove media: ' + g.title); })
      .then(function () {
        gallery.items = gallery.items.filter(function (x) { return x.id !== g.id; });
        renderGallery(); renderBoards(); adminStatus('Deleted. Other devices stop showing it in about 1 minute.');
      })
      .catch(function (e) { btn.disabled = false; adminStatus(friendly(e), true); });
  }

  /* ---- modal ---- */
  var lastFocus = null;
  function openModal(node) {
    lastFocus = document.activeElement;
    clear($('#modal-body')).appendChild(node);
    $('#modal').hidden = false; $('#modal-close').focus();
  }
  function closeModal() {
    $('#modal').hidden = true;
    var v = $('#modal-body video'); if (v) v.pause();
    clear($('#modal-body'));
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function openMedia(g) {
    var meta = g.kind === 'board' ? (g.note || '') : g.material + ' / ' + Number(g.layer || 0.2).toFixed(2) + ' mm';
    openModal(h('div', null, [makeMedia(g, true), h('p', { id: 'modal-title', class: 'mono', style: 'margin:12px 0 0', text: g.title + (meta ? '  |  ' + meta : '') })]));
  }

  function readAsBase64(file) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1]); };
      r.onerror = function () { rej(new Error('This file could not be read.')); };
      r.readAsDataURL(file);
    });
  }

  /* One-time token set-up. The token stays in this browser only. */
  function openConnect(done) {
    var tokenIn = h('input', { id: 'gh-token', type: 'password', autocomplete: 'off', spellcheck: 'false', placeholder: 'github_pat_...' });
    var err = h('p', { class: 'step-error', role: 'alert', hidden: true });
    var btn = h('button', { class: 'btn', type: 'submit', text: 'Connect' });
    var form = h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      var t = tokenIn.value.trim();
      if (t.length < 20) { showError(err, 'Paste the whole token.'); return; }
      showError(err, ''); btn.disabled = true; btn.textContent = 'Checking...';
      ghFetch('GET', '', null, t).then(function (r) {
        if (!r.ok) throw ghError(r);
        if (r.data && r.data.permissions && r.data.permissions.push === false) throw new Error('This token can read the repository but cannot change it. Give it "Contents: Read and write".');
        store.set('gh', t); closeModal(); if (done) done();
      }).catch(function (x) { btn.disabled = false; btn.textContent = 'Connect'; showError(err, friendly(x)); });
    } }, [
      h('h3', { id: 'modal-title', text: 'Connect GitHub (one time on this device)' }),
      h('p', { class: 'hint', text: 'The gallery is stored in your GitHub repository. To upload from this site, GitHub needs to know it is you. Make a token that works for this one repository only.' }),
      h('ol', { class: 'steps-list' }, [
        h('li', null, ['Open ', h('a', { href: 'https://github.com/settings/personal-access-tokens/new', target: '_blank', rel: 'noopener', text: 'github.com/settings/personal-access-tokens/new' }), '.']),
        h('li', { text: 'Token name: Quantum Prints site. Expiration: choose 1 year.' }),
        h('li', { text: 'Repository access: choose "Only select repositories", then pick ' + ghRepo() + '.' }),
        h('li', { text: 'Under Repository permissions, set "Contents" to "Read and write".' }),
        h('li', { text: 'Press "Generate token". Copy it and paste it below.' })
      ]),
      h('div', { class: 'field' }, [h('label', { for: 'gh-token', text: 'Token' }), tokenIn]),
      err, btn
    ]);
    openModal(form);
  }

  function openUpload(kind) {
    if (!ghToken()) { openConnect(function () { openUpload(kind); }); return; }
    var kindSel = h('select', { id: 'up-kind' }, [h('option', { value: 'print', text: '3D print' }), h('option', { value: 'board', text: 'PCB board' })]);
    kindSel.value = kind === 'board' ? 'board' : 'print';
    var fileIn = h('input', { type: 'file', id: 'up-file', accept: 'image/*,video/*' });
    var title = h('input', { id: 'up-title', placeholder: 'ESP32 enclosure' });
    var mat = h('select', { id: 'up-mat' }, ['PLA', 'PETG'].map(function (m) { return h('option', { value: m, text: m }); }));
    var layer = h('input', { id: 'up-layer', type: 'number', step: '0.04', min: '0.04', max: '0.6', value: '0.20' });
    var note = h('input', { id: 'up-note', placeholder: 'Single-sided, 2.5 x 4 cm' });
    var printRow = h('div', { class: 'field two', id: 'up-print' }, [h('div', null, [h('label', { for: 'up-mat', text: 'Material' }), mat]), h('div', null, [h('label', { for: 'up-layer', text: 'Layer height (mm)' }), layer])]);
    var boardRow = h('div', { class: 'field', id: 'up-board', hidden: true }, [h('label', { for: 'up-note', text: 'Short note' }), note]);
    kindSel.addEventListener('change', function () { printRow.hidden = kindSel.value !== 'print'; boardRow.hidden = kindSel.value !== 'board'; });
    printRow.hidden = kindSel.value !== 'print'; boardRow.hidden = kindSel.value !== 'board';
    var err = h('p', { class: 'step-error', role: 'alert', hidden: true });
    var statusEl = h('p', { class: 'note', role: 'status', 'aria-live': 'polite' });
    var submit = h('button', { class: 'btn', type: 'submit', text: 'Upload' });
    var job = { path: null, uploaded: false };

    var form = h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      var f = fileIn.files[0], name = title.value.trim(), k = kindSel.value;
      if (!f) { showError(err, 'Choose a photo or a video.'); return; }
      if (name.length < 2) { showError(err, 'Add a title.'); return; }
      var isVideo = /^video\//.test(f.type) || /\.(mp4|mov|webm|m4v)$/i.test(f.name);
      if (isVideo && f.size > MAX_VIDEO_BYTES) { showError(err, 'This video is larger than 25 MB. Trim it or lower the quality, then try again.'); return; }
      showError(err, ''); submit.disabled = true; statusEl.textContent = 'Preparing the file...';
      var ext = isVideo ? (f.name.split('.').pop().toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4') : 'jpg';
      if (!job.path) job.path = 'media/' + Date.now().toString(36) + '-' + slug(name) + '.' + ext;
      var item = { id: 'm' + Date.now().toString(36), kind: k, type: isVideo ? 'video' : 'image', path: job.path, title: name, created: new Date().toISOString() };
      if (k === 'print') { item.material = mat.value; item.layer = parseFloat(layer.value) || 0.2; } else item.note = note.value.trim();

      var prep = job.uploaded ? Promise.resolve(null)
        : isVideo ? readAsBase64(f)
        : loadImageDownscaled(f, 1600, 0.82).then(function (d) { return d.split(',')[1]; }, function () { throw new Error('This picture format is not supported. Use a JPG or PNG file.'); });
      prep.then(function (b64) {
        if (job.uploaded) return null;
        statusEl.textContent = 'Uploading the file to GitHub...';
        return ghPutFile(job.path, b64, 'Add media: ' + name).then(function () { job.uploaded = true; });
      }).then(function () {
        statusEl.textContent = 'Updating the gallery list...';
        return ghUpdateList(function (items) { items.unshift(item); return items; }, 'Gallery: add ' + name);
      }).then(function () {
        var local = {}; Object.keys(item).forEach(function (x) { local[x] = item[x]; }); local.blobUrl = URL.createObjectURL(f);
        gallery.items.unshift(local); renderGallery(); renderBoards();
        closeModal(); adminStatus('Saved to GitHub. Other devices see it in about 1 minute.');
      }).catch(function (x) {
        submit.disabled = false; statusEl.textContent = '';
        showError(err, friendly(x) + (job.uploaded ? ' The file is already uploaded. Press Upload again to finish.' : ''));
      });
    } }, [
      h('h3', { id: 'modal-title', text: 'Upload media' }),
      h('p', { class: 'hint', text: 'Saved to your GitHub repository. Every visitor sees it after the site rebuilds, in about 1 minute. Photos are made smaller automatically. Videos must be under 25 MB.' }),
      h('div', { class: 'field' }, [h('label', { for: 'up-kind', text: 'Where should it show?' }), kindSel]),
      h('div', { class: 'field' }, [h('label', { for: 'up-file', text: 'Photo or video' }), fileIn]),
      h('div', { class: 'field' }, [h('label', { for: 'up-title', text: 'Title' }), title]),
      printRow, boardRow, err, statusEl, submit
    ]);
    openModal(form);
  }

  function initGallery() {
    $('#upload-btn').addEventListener('click', function () { openUpload('print'); });
    $('#upload-btn-pcb').addEventListener('click', function () { openUpload('board'); });
    $('#modal-close').addEventListener('click', closeModal);
    $('#modal').addEventListener('click', function (e) { if (e.target === $('#modal')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });
    $$('.gh-disconnect').forEach(function (b) {
      b.addEventListener('click', function () {
        try { localStorage.removeItem('qp.gh'); } catch (e) { /* ignore */ }
        adminStatus('GitHub disconnected on this device.');
      });
    });
    $('#reset-local').addEventListener('click', function () {
      if (!window.confirm('Clear the reviews, votes and signups saved in this browser?')) return;
      try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf('qp.') === 0 && k !== 'qp.theme' && k !== 'qp.gh' && k !== 'qp.admin') localStorage.removeItem(k); }); } catch (e) { /* ignore */ }
      location.reload();
    });
    renderGallery(); renderBoards();
    loadGallery();
  }

  /* ======================================================================
     Reviews
     ====================================================================== */
  function stars(n) { return new Array(n + 1).join('\u2605') + new Array(6 - n).join('\u2606'); }

  function renderReviews() {
    var real = CONTENT.reviews || [];
    var local = store.get('reviews', []);
    var list = clear($('#reviews-list'));
    var all = local.map(function (r) { r.pending = true; return r; }).concat(real);
    if (!all.length) list.appendChild(h('div', { class: 'empty', text: 'No reviews yet. Be the first to leave one.' }));
    all.forEach(function (r) {
      var tag = r.pending ? h('span', { class: 'tag pending', text: 'YOUR REVIEW, AWAITING APPROVAL' }) : r.verified ? h('span', { class: 'tag', text: 'VERIFIED' }) : null;
      list.appendChild(h('article', { class: 'review' }, [
        tag,
        h('div', { class: 'stars', role: 'img', 'aria-label': r.stars + ' out of 5', text: stars(r.stars) }),
        h('p', { text: r.text }),
        r.photo ? h('img', { src: r.photo, alt: 'Photo from ' + r.name }) : null,
        h('div', { class: 'who', text: r.name + ' / ' + r.project })
      ]));
    });
    var sum = $('#rev-summary');
    if (real.length) {
      var avg = real.reduce(function (t, r) { return t + r.stars; }, 0) / real.length;
      sum.textContent = (Math.round(avg * 10) / 10) + ' / 5 from ' + real.length + ' review' + (real.length === 1 ? '' : 's');
    } else sum.textContent = '';
  }

  function initReviews() {
    var sel = $('#rv-project'); CONTENT.reviewProjectTypes.forEach(function (t) { sel.appendChild(h('option', { value: t, text: t })); });
    var box = $('#stars-input'), picked = 0;
    for (var i = 1; i <= 5; i++) {
      box.appendChild(h('label', { title: i + ' star' + (i > 1 ? 's' : '') }, [
        h('input', { type: 'radio', name: 'stars', value: String(i), 'aria-label': i + ' out of 5' }), h('span', { text: '\u2605' })
      ]));
    }
    box.addEventListener('change', function (e) {
      picked = parseInt(e.target.value, 10);
      $$('span', box).forEach(function (s, k) { s.classList.toggle('on', k < picked); });
    });
    rememberReviewer();
    function rememberReviewer() { var c = store.get('contact', {}); if (c.name) $('#rv-name').value = c.name; }

    $('#review-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#rv-error'), name = $('#rv-name').value.trim(), text = $('#rv-text').value.trim(), file = $('#rv-photo').files[0];
      if (!picked) return showError(err, 'Choose a star rating.');
      if (name.length < 2) return showError(err, 'Enter your name.');
      if (text.length < 10) return showError(err, 'Write a few words about your experience.');
      showError(err, '');
      var finish = function (photo) {
        var review = { id: 'R' + Date.now(), stars: picked, name: name, project: $('#rv-project').value, text: text, photo: photo || null, date: new Date().toISOString() };
        var list = store.get('reviews', []); list.unshift(review);
        if (!store.set('reviews', list)) { list[0].photo = null; store.set('reviews', list); }
        renderReviews();
        var msg = 'QUANTUM PRINTS - NEW REVIEW\nRating: ' + picked + '/5\nName: ' + name + '\nProject: ' + review.project + '\nFeedback: ' + text + (photo ? '\nPhoto: yes (I will attach it in this chat)' : '');
        deliver('Quantum Prints review from ' + name, msg);
        $('#rv-wa').href = waLink(msg); $('#rv-mail').href = mailLink('Quantum Prints review from ' + name, msg);
        $('#rv-sent').hidden = false;
        $('#rv-text').value = ''; $('#rv-photo').value = '';
      };
      if (file) loadImageDownscaled(file, 900, 0.78).then(finish, function () { finish(null); }); else finish(null);
    });
    renderReviews();
  }

  /* ======================================================================
     Quantabot: specs, roadmap, waitlist, votes, feedback
     ====================================================================== */
  function initBot() {
    var body = $('#bot-spec-table tbody'), label = { working: 'WORKING', testing: 'IN TESTING', planned: 'PLANNED' };
    CONTENT.botFeatures.forEach(function (g) {
      body.appendChild(h('tr', { class: 'grp' }, [h('th', { colspan: '3', scope: 'colgroup', text: g.group })]));
      g.items.forEach(function (f) {
        body.appendChild(h('tr', null, [h('td', { text: f.name }), h('td', { text: f.text }), h('td', null, [h('span', { class: 'st st-' + f.status, text: label[f.status] })])]));
      });
    });

    var stateText = { done: 'Done', active: 'In progress', next: 'Next', later: 'After that' };
    var road = $('#roadmap');
    CONTENT.roadmap.forEach(function (r) { road.appendChild(h('li', { 'data-state': r.state }, [h('strong', { text: r.label }), h('span', { class: 'mono', text: stateText[r.state] })])); });

    // eyes follow the pointer
    var eyes = $('#bot-eyes'), svg = $('#bot-svg');
    if (eyes && svg && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.addEventListener('pointermove', function (e) {
        if (currentTab() !== 'bot') return;
        var r = svg.getBoundingClientRect(), dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth, dy = (e.clientY - (r.top + r.height / 2)) / window.innerHeight;
        eyes.setAttribute('transform', 'translate(' + (dx * 16).toFixed(1) + ' ' + (dy * 10).toFixed(1) + ')');
      });
    }

    // counter
    if (CFG.waitlist.publicCount > 0) $('#wl-count').textContent = CFG.waitlist.publicCount + ' people on the list';

    // waitlist
    var use = $('#wl-use'); CONTENT.useCases.forEach(function (u) { use.appendChild(h('option', { value: u, text: u })); });
    var c = store.get('contact', {}); if (c.name) $('#wl-name').value = c.name;
    $('#wl-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#wl-name').value.trim(), contact = $('#wl-contact').value.trim(), err = $('#wl-error');
      if (name.length < 2) return showError(err, 'Enter your name.');
      var isMail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact), isPhone = contact.replace(/\D/g, '').length >= 9 && !/[a-z]/i.test(contact);
      if (!isMail && !isPhone) return showError(err, 'Enter a valid email address or WhatsApp number.');
      showError(err, '');
      busy($('button[type="submit"]', $('#wl-form')), 'Sending...', 1200);
      var entry = { name: name, contact: contact, use: use.value, notify: $('#wl-notify').checked, date: new Date().toISOString() };
      var list = store.get('waitlist', []); list.push(entry); store.set('waitlist', list);
      var msg = 'QUANTABOT WAITLIST\nName: ' + name + '\nContact: ' + contact + '\nUse: ' + entry.use + '\nTell me about the first batch: ' + (entry.notify ? 'yes' : 'no');
      deliver('Quantabot waitlist: ' + name, msg).then(function (ok) {
        $('#wl-done-note').textContent = ok ? 'We received your details and will message you.' : 'Press a button below so your details reach us. Until you do, they are saved on this device only.';
        $('.send', $('#wl-done')).hidden = !!ok;
      });
      $('#wl-wa').href = waLink(msg); $('#wl-mail').href = mailLink('Quantabot waitlist: ' + name, msg);
      $('#wl-done').hidden = false;
      $('#wl-done-note').textContent = CFG.web3formsKey ? 'Sending...' : 'Press a button below so your details reach us. Until you do, they are saved on this device only.';
    });

    // votes
    var votes = store.get('votes', {}), vl = $('#votes-list');
    function renderVotes() {
      clear(vl);
      CONTENT.features.forEach(function (f) {
        var mine = !!votes[f.id], n = f.baseVotes + (mine ? 1 : 0);
        vl.appendChild(h('li', null, [
          h('div', null, [h('strong', { text: f.title }), h('span', { class: 'd', text: f.detail })]),
          h('button', { type: 'button', class: 'vote-btn', 'aria-pressed': mine ? 'true' : 'false', 'aria-label': (mine ? 'Remove your vote for ' : 'Vote for ') + f.title, text: (mine ? 'Voted ' : 'Vote ') + n,
            onclick: function () {
              if (mine) delete votes[f.id]; else { votes[f.id] = 1; deliver('Quantabot feature vote', 'Vote for: ' + f.title); }
              store.set('votes', votes); renderVotes();
            } })
        ]));
      });
    }
    renderVotes();

    // feedback
    $('#fb-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = $('#fb-text').value.trim(), err = $('#fb-error');
      if (t.length < 5) return showError(err, 'Write your idea in a few words.');
      showError(err, '');
      var list = store.get('feedback', []); list.push({ text: t, date: new Date().toISOString() }); store.set('feedback', list);
      var msg = 'QUANTABOT FEATURE IDEA\n' + t;
      deliver('Quantabot feature idea', msg);
      $('#fb-wa').href = waLink(msg); $('#fb-done').hidden = false; $('#fb-text').value = '';
    });
  }

  /* ======================================================================
     Start
     ====================================================================== */
  function boot() {
    setupShell();
    init3d();
    initPcb();
    initGallery();
    initReviews();
    initBot();
    updateContactLinks();
  }

  function start() {
    if (!CFG.remoteConfigUrl) { boot(); return; }
    var done = false;
    function go() { if (done) return; done = true; boot(); }
    setTimeout(go, 2500);
    fetch(CFG.remoteConfigUrl, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { if (!done) merge(CFG, j); }).catch(function () { /* use local settings */ }).then(go);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
