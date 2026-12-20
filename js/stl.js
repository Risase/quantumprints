/* STL reader: volume, surface area and bounding box. Runs in the browser and in Node (for tests). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.QP = root.QP || {}; root.QP.stl = api; }
})(typeof window !== 'undefined' ? window : this, function () {

  function isBinary(buf) {
    if (buf.byteLength < 84) return false;
    var n = new DataView(buf).getUint32(80, true);
    return 84 + n * 50 === buf.byteLength;
  }

  /* Returns a Float32Array with 9 numbers per triangle. */
  function parse(buf) {
    var tris, i, k;
    if (isBinary(buf)) {
      var dv = new DataView(buf);
      var n = dv.getUint32(80, true);
      tris = new Float32Array(n * 9);
      for (i = 0; i < n; i++) {
        var off = 84 + i * 50 + 12;
        for (k = 0; k < 9; k++) tris[i * 9 + k] = dv.getFloat32(off + k * 4, true);
      }
      return tris;
    }
    var text = new TextDecoder().decode(buf);
    var re = /vertex\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)\s+([-+0-9.eE]+)/g;
    var arr = [], m;
    while ((m = re.exec(text)) !== null) arr.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
    arr.length -= arr.length % 9;
    return Float32Array.from(arr);
  }

  /* Measures the mesh. All values are in the units of the file (mm if the file is in mm). */
  function analyse(tris) {
    var n = tris.length / 9;
    if (n < 1) return null;
    var min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    var i, k, v;
    for (i = 0; i < tris.length; i += 3) {
      for (k = 0; k < 3; k++) {
        v = tris[i + k];
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }
    var ox = min[0], oy = min[1], oz = min[2];
    var vol = 0, area = 0;
    for (i = 0; i < n; i++) {
      var b = i * 9;
      var ax = tris[b] - ox, ay = tris[b + 1] - oy, az = tris[b + 2] - oz;
      var bx = tris[b + 3] - ox, by = tris[b + 4] - oy, bz = tris[b + 5] - oz;
      var cx = tris[b + 6] - ox, cy = tris[b + 7] - oy, cz = tris[b + 8] - oz;
      vol += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
      var ux = bx - ax, uy = by - ay, uz = bz - az;
      var wx = cx - ax, wy = cy - ay, wz = cz - az;
      var nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      area += 0.5 * Math.sqrt(nx * nx + ny * ny + nz * nz);
    }
    var size = [max[0] - min[0], max[1] - min[1], max[2] - min[2]];
    var boxVol = size[0] * size[1] * size[2];
    var absVol = Math.abs(vol);
    return {
      triangles: n,
      volumeMm3: absVol,
      areaMm2: area,
      size: size,
      min: min,
      max: max,
      // The volume looks wrong when the mesh has holes, or when it is flat.
      suspect: !(absVol > 0) || (boxVol > 0 && (absVol / boxVol < 0.0005 || absVol > boxVol * 1.01))
    };
  }

  /* Scales an analysis result (units: 1 = mm, 25.4 = inch, 10 = cm, 1000 = m). */
  function scale(a, f) {
    if (!a || f === 1) return a;
    return {
      triangles: a.triangles,
      volumeMm3: a.volumeMm3 * f * f * f,
      areaMm2: a.areaMm2 * f * f,
      size: a.size.map(function (s) { return s * f; }),
      min: a.min.map(function (s) { return s * f; }),
      max: a.max.map(function (s) { return s * f; }),
      suspect: a.suspect
    };
  }

  /* Picks at most "max" triangles, evenly spaced, for the preview. */
  function sample(tris, max) {
    var n = tris.length / 9;
    if (n <= max) return tris;
    var step = n / max, out = new Float32Array(max * 9), j = 0, i, k;
    for (i = 0; i < max; i++) {
      var src = Math.floor(i * step) * 9;
      for (k = 0; k < 9; k++) out[j++] = tris[src + k];
    }
    return out;
  }

  /* Checks if the part fits. Parts may be turned, so the sorted sizes are compared. */
  function fits(size, build) {
    var a = size.slice().sort(function (x, y) { return y - x; });
    var b = build.slice().sort(function (x, y) { return y - x; });
    var ok = a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2];
    var asIs = size[0] <= build[0] && size[1] <= build[1] && size[2] <= build[2];
    return { ok: ok, asIs: asIs };
  }

  return { parse: parse, analyse: analyse, scale: scale, sample: sample, fits: fits, isBinary: isBinary };
});
