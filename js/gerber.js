/* Gerber and drill file reader. It finds the board size, layer count, hole sizes,
   smallest track and SMD pad pitch, then checks them against the limits in config.js.
   Runs in the browser and in Node (for tests). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.QP = root.QP || {}; root.QP.gerber = api; }
})(typeof window !== 'undefined' ? window : this, function () {

  /* ---------- number format ---------- */
  function toNumber(str, intD, decD, zeroMode) {
    if (str.indexOf('.') >= 0) return parseFloat(str);
    var neg = str.charAt(0) === '-';
    var digits = str.replace(/^[-+]/, '');
    if (zeroMode === 'T') {
      while (digits.length < intD + decD) digits += '0';
    }
    var v = parseInt(digits, 10) / Math.pow(10, decD);
    return neg ? -v : v;
  }

  function extend(bb, x, y) {
    if (x < bb.minX) bb.minX = x;
    if (x > bb.maxX) bb.maxX = x;
    if (y < bb.minY) bb.minY = y;
    if (y > bb.maxY) bb.maxY = y;
  }

  /* ---------- one Gerber file ---------- */
  function parseGerber(text) {
    var fmt = { xi: 2, xd: 4, yi: 2, yd: 4, zero: 'L' };
    var scale = 1;                                   // to mm
    var aps = {};
    var res = {
      fileFunction: '',
      bbox: { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
      draws: 0, flashes: 0, regions: 0,
      minTrack: null, padMin: null, flashList: []
    };

    var params = [];
    var data = text.replace(/%([^%]*)%/g, function (_, p) { params.push(p); return ''; });

    params.forEach(function (p) {
      p.split('*').forEach(function (raw) {
        var s = raw.replace(/\s+/g, '');
        var m;
        if (!s) return;
        if ((m = /^FS([LT])?[AI]?X(\d)(\d)Y(\d)(\d)/.exec(s))) {
          fmt.zero = m[1] || 'L';
          fmt.xi = +m[2]; fmt.xd = +m[3]; fmt.yi = +m[4]; fmt.yd = +m[5];
        } else if ((m = /^MO(MM|IN)/.exec(s))) {
          scale = m[1] === 'IN' ? 25.4 : 1;
        } else if ((m = /^ADD(\d+)([A-Za-z_][\w.]*)(?:,(.*))?$/.exec(s))) {
          var code = +m[1], kind = m[2], nums = (m[3] || '').split(/X/i).map(parseFloat);
          var ap = { kind: kind, size: null, minDim: null };
          if (kind === 'C' && isFinite(nums[0])) { ap.size = nums[0] * scale; ap.minDim = ap.size; }
          else if ((kind === 'R' || kind === 'O') && isFinite(nums[0])) {
            ap.size = nums[0] * scale;
            ap.minDim = Math.min(nums[0], isFinite(nums[1]) ? nums[1] : nums[0]) * scale;
          } else if (kind === 'P' && isFinite(nums[0])) { ap.size = nums[0] * scale; ap.minDim = ap.size; }
          aps[code] = ap;
        } else if ((m = /^TF\.FileFunction,(.*)$/.exec(s))) {
          res.fileFunction = m[1];
        }
      });
    });

    var cur = { x: 0, y: 0 }, interp = 1, region = false, apCode = null;
    data.split('*').forEach(function (raw) {
      var b = raw.replace(/\s+/g, '');
      if (!b || b.indexOf('G04') === 0 || b === 'M02') return;
      var re = /G(\d+)|X(-?[\d.]+)|Y(-?[\d.]+)|I(-?[\d.]+)|J(-?[\d.]+)|D(\d+)/g, t;
      var nx = cur.x, ny = cur.y, ci = 0, cj = 0, d = null;
      while ((t = re.exec(b)) !== null) {
        if (t[1] !== undefined) {
          var g = +t[1];
          if (g === 1 || g === 2 || g === 3) interp = g;
          else if (g === 36) { region = true; res.regions++; }
          else if (g === 37) region = false;
          else if (g === 70) scale = 25.4;
          else if (g === 71) scale = 1;
        } else if (t[2] !== undefined) nx = toNumber(t[2], fmt.xi, fmt.xd, fmt.zero) * scale;
        else if (t[3] !== undefined) ny = toNumber(t[3], fmt.yi, fmt.yd, fmt.zero) * scale;
        else if (t[4] !== undefined) ci = toNumber(t[4], fmt.xi, fmt.xd, fmt.zero) * scale;
        else if (t[5] !== undefined) cj = toNumber(t[5], fmt.yi, fmt.yd, fmt.zero) * scale;
        else if (t[6] !== undefined) {
          var dc = +t[6];
          if (dc >= 10) apCode = dc; else d = dc;
        }
      }
      if (d === null) return;
      var ap = aps[apCode];

      if (d === 2) {
        extend(res.bbox, nx, ny);
      } else if (d === 1) {
        if (interp === 1) {
          extend(res.bbox, cur.x, cur.y);
          extend(res.bbox, nx, ny);
        } else {
          sampleArc(res.bbox, cur.x, cur.y, nx, ny, cur.x + ci, cur.y + cj, interp === 3);
        }
        if (!region) {
          res.draws++;
          if (ap && ap.kind === 'C' && ap.size > 0) {
            if (res.minTrack === null || ap.size < res.minTrack) res.minTrack = ap.size;
          }
        }
      } else if (d === 3) {
        res.flashes++;
        extend(res.bbox, nx, ny);
        var dim = ap && ap.minDim !== null ? ap.minDim : null;
        if (dim !== null && (res.padMin === null || dim < res.padMin)) res.padMin = dim;
        res.flashList.push({ x: nx, y: ny });
      }
      cur.x = nx; cur.y = ny;
    });

    return res;
  }

  function sampleArc(bb, x0, y0, x1, y1, cx, cy, ccw) {
    var r = Math.sqrt((x0 - cx) * (x0 - cx) + (y0 - cy) * (y0 - cy));
    var a0 = Math.atan2(y0 - cy, x0 - cx), a1 = Math.atan2(y1 - cy, x1 - cx);
    var full = Math.abs(x0 - x1) < 1e-9 && Math.abs(y0 - y1) < 1e-9;
    var sweep;
    if (full) sweep = ccw ? 2 * Math.PI : -2 * Math.PI;
    else if (ccw) { if (a1 <= a0) a1 += 2 * Math.PI; sweep = a1 - a0; }
    else { if (a1 >= a0) a1 -= 2 * Math.PI; sweep = a1 - a0; }
    for (var i = 0; i <= 32; i++) {
      var a = a0 + sweep * i / 32;
      extend(bb, cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
  }

  /* ---------- Excellon drill file ---------- */
  function parseDrill(text) {
    var inch = false, tools = {}, hits = {}, cur = null, header = true;
    text.split(/\r?\n/).forEach(function (raw) {
      var l = raw.trim();
      if (!l || l.charAt(0) === ';') return;
      var m;
      if (/^M48/.test(l)) { header = true; return; }
      if (l === '%' || /^M95/.test(l)) { header = false; return; }
      if (/^(INCH|METRIC)/.test(l)) { inch = /^INCH/.test(l); return; }
      if ((m = /^T(\d+)C([\d.]+)/.exec(l))) { tools[+m[1]] = parseFloat(m[2]) * (inch ? 25.4 : 1); if (!header) cur = +m[1]; return; }
      if ((m = /^T(\d+)\s*$/.exec(l))) { cur = +m[1]; return; }
      if (header) return;
      if (/^[XY]/.test(l) && cur !== null) hits[cur] = (hits[cur] || 0) + 1;
    });
    var holes = [], total = 0;
    Object.keys(hits).forEach(function (k) {
      var d = tools[k];
      if (d) { holes.push({ d: d, count: hits[k] }); total += hits[k]; }
    });
    holes.sort(function (a, b) { return a.d - b.d; });
    return { holes: holes, total: total };
  }

  /* ---------- helpers ---------- */
  function nearest(points) {
    if (points.length < 2) return null;
    var pts = points.length > 4000 ? points.filter(function (_, i) { return i % Math.ceil(points.length / 4000) === 0; }) : points;
    var cell = 2, grid = {}, best = Infinity, i, j, k;
    pts.forEach(function (p, idx) {
      var key = Math.floor(p.x / cell) + ',' + Math.floor(p.y / cell);
      (grid[key] = grid[key] || []).push(idx);
    });
    for (i = 0; i < pts.length; i++) {
      var cx = Math.floor(pts[i].x / cell), cy = Math.floor(pts[i].y / cell);
      for (j = -1; j <= 1; j++) for (k = -1; k <= 1; k++) {
        var list = grid[(cx + j) + ',' + (cy + k)];
        if (!list) continue;
        for (var q = 0; q < list.length; q++) {
          if (list[q] === i) continue;
          var dx = pts[i].x - pts[list[q]].x, dy = pts[i].y - pts[list[q]].y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist > 0.01 && dist < best) best = dist;
        }
      }
    }
    return isFinite(best) ? best : null;
  }

  function classify(name, fn) {
    var f = (fn || '').toLowerCase(), n = (name || '').toLowerCase();
    if (/^copper/.test(f)) {
      if (/bot/.test(f)) return 'copperBottom';
      if (/inr/.test(f)) return 'copperInner';
      return 'copperTop';
    }
    if (/^profile/.test(f)) return 'profile';
    if (/^paste/.test(f)) return 'paste';
    if (f) return 'other';
    if (/edge[_.\-]?cuts|\.gm1$|\.gko$|outline|profile/.test(n)) return 'profile';
    if (/paste|\.gtp$|\.gbp$|\.crc$|\.crs$/.test(n)) return 'paste';
    if (/b[_.]cu|\.gbl$|bottom.*copper|copper.*bottom|\.sol$/.test(n)) return 'copperBottom';
    if (/f[_.]cu|\.gtl$|top.*copper|copper.*top|\.cmp$/.test(n)) return 'copperTop';
    if (/in\d*[_.]cu|\.g[1-9]$|\.gp[1-9]$/.test(n)) return 'copperInner';
    return 'other';
  }

  function round1(x) { return Math.round(x * 10) / 10; }

  /* files: [{ name, text }]. limits: cfg.pcb.limits */
  function analyse(files, limits) {
    var info = {
      fileNames: [], gerberCount: 0, drillCount: 0,
      sizeMm: null, sizeSource: null,
      layers: 1, hasInner: false,
      minTrackMm: null, holes: [], totalHoles: 0, tht: 0, vias: 0, minDrillMm: null, maxDrillMm: null, bigHoles: 0,
      smdPads: 0, minPitchMm: null, minPadMm: null, finePitch: false, smallPads: false,
      hasPaste: false
    };
    var profileBox = null, copperBox = null, pasteFlashes = [];

    files.forEach(function (f) {
      var head = f.text.slice(0, 3000);
      info.fileNames.push(f.name);
      if (/^\s*M48/m.test(head) || /^\s*;.*DRILL/i.test(head) && /^(T\d+C)/m.test(f.text)) {
        var dr = parseDrill(f.text);
        info.drillCount++;
        dr.holes.forEach(function (h) { info.holes.push(h); });
        info.totalHoles += dr.total;
        return;
      }
      if (!/%FS|%MO|G04|D0[123]/.test(head)) return;
      var g = parseGerber(f.text);
      info.gerberCount++;
      var kind = classify(f.name, g.fileFunction);
      var bb = g.bbox, ok = isFinite(bb.minX);
      var used = g.draws + g.flashes + g.regions > 0;

      if (kind === 'profile' && ok && !profileBox) profileBox = bb;
      else if (kind === 'copperTop' || kind === 'copperBottom') {
        if (kind === 'copperBottom' && used) info.layers = 2;
        if (ok && used) {
          if (!copperBox) copperBox = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
          extend(copperBox, bb.minX, bb.minY); extend(copperBox, bb.maxX, bb.maxY);
        }
        if (g.minTrack !== null && (info.minTrackMm === null || g.minTrack < info.minTrackMm)) info.minTrackMm = g.minTrack;
      } else if (kind === 'copperInner' && used) {
        info.hasInner = true;
      } else if (kind === 'paste') {
        info.hasPaste = true;
        info.smdPads += g.flashes;
        pasteFlashes = pasteFlashes.concat(g.flashList);
        if (g.padMin !== null && (info.minPadMm === null || g.padMin < info.minPadMm)) info.minPadMm = g.padMin;
      }
    });

    var box = profileBox || copperBox;
    if (box) {
      info.sizeMm = [round1(box.maxX - box.minX), round1(box.maxY - box.minY)];
      info.sizeSource = profileBox ? 'outline' : 'copper';
    }
    if (info.holes.length) {
      info.minDrillMm = info.holes[0].d;
      info.maxDrillMm = info.holes[info.holes.length - 1].d;
      info.holes.forEach(function (h) {
        if (h.d >= limits.thtMinDrillMm) info.tht += h.count; else info.vias += h.count;
        if (h.d > limits.drillMm + 0.05) info.bigHoles += h.count;
      });
    }
    info.minPitchMm = nearest(pasteFlashes);
    info.finePitch = info.minPitchMm !== null && info.minPitchMm < limits.finePitchMm;
    info.smallPads = info.minPadMm !== null && info.minPadMm < limits.smallPadMm;
    return info;
  }

  /* Turns the analysis into a short list of plain-language checks. level: ok | warn | fail */
  function check(info, limits) {
    var out = [], L = limits;
    function add(level, text) { out.push({ level: level, text: text }); }

    if (info.hasInner) add('fail', 'More than 2 copper layers found. We make single-sided and double-sided boards only.');

    if (!info.sizeMm) {
      add('warn', 'Board size not found in the files. Enter the size by hand.');
    } else {
      var a = info.sizeMm.slice().sort(function (x, y) { return y - x; });
      var m = L.maxBoardMm.slice().sort(function (x, y) { return y - x; });
      var label = info.sizeMm[0] + ' x ' + info.sizeMm[1] + ' mm';
      if (a[0] <= m[0] && a[1] <= m[1]) add('ok', 'Board size ' + label + '. It fits our bench (largest ' + L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm).');
      else add('fail', 'Board size ' + label + ' is larger than our limit of ' + L.maxBoardMm[0] + ' x ' + L.maxBoardMm[1] + ' mm. Message us. We may split it.');
      if (info.sizeSource === 'copper') add('warn', 'No board outline file found. Size comes from the copper area. Add your edge margin.');
    }

    add(info.layers === 2 ? 'warn' : 'ok', info.layers === 2
      ? 'Double-sided board. We make it by hand. Vias are not plated: we fit a wire or rivet in each one. We confirm the final price on WhatsApp.'
      : 'Single-sided board.');

    if (info.minTrackMm !== null) {
      var t = Math.round(info.minTrackMm * 1000) / 1000;
      if (info.minTrackMm >= L.traceOkMm - 1e-6) add('ok', 'Thinnest track ' + t + ' mm. Fine for our process.');
      else if (info.minTrackMm >= L.traceTryMm - 1e-6) add('warn', 'Thinnest track ' + t + ' mm. Tight. We can try, but a few boards may fail.');
      else add('fail', 'Thinnest track ' + t + ' mm is below our limit of ' + L.traceTryMm + ' mm. Widen the track in your design.');
    }

    if (info.minDrillMm !== null) {
      var dm = Math.round(info.minDrillMm * 100) / 100, dx = Math.round(info.maxDrillMm * 100) / 100;
      var padMm = Math.round((L.drillMm + 0.6) * 10) / 10;
      if (info.bigHoles > 0) {
        add('warn', info.bigHoles + ' hole' + (info.bigHoles === 1 ? ' is' : 's are') + ' larger than ' + L.drillMm + ' mm (largest ' + dx + ' mm). We have a ' + L.drillMm + ' mm bit only, so we cannot drill these. Mounting holes can be opened by hand. Tell us in the notes.');
      }
      if (info.minDrillMm < L.drillMm - 0.05) {
        add('warn', 'Smallest hole ' + dm + ' mm. We drill every hole at ' + L.drillMm + ' mm, our only bit. Check that your pads are at least ' + padMm + ' mm wide.');
      } else if (info.bigHoles === 0) {
        add('ok', 'Holes are ' + L.drillMm + ' mm. We drill them with our ' + L.drillMm + ' mm bit.');
      }
    }

    if (info.hasPaste && info.smdPads > 0) {
      if (info.finePitch) add('warn', 'Fine-pitch SMD found (pad spacing ' + Math.round(info.minPitchMm * 100) / 100 + ' mm). We make the board. We do not solder these parts.');
      else if (info.smallPads) add('warn', 'Very small SMD pads found (' + Math.round(info.minPadMm * 100) / 100 + ' mm). We do not solder 0402 or smaller.');
      else add('ok', info.smdPads + ' SMD pads found. We can solder these.');
    }
    return out;
  }

  /* Can we solder the SMD pads of this board? */
  function canSolderSmd(info) { return !(info.finePitch || info.smallPads); }

  return { parseGerber: parseGerber, parseDrill: parseDrill, analyse: analyse, check: check, canSolderSmd: canSolderSmd, classify: classify };
});
