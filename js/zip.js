/* Minimal ZIP reader. Needs no library. Uses the browser's built-in DecompressionStream.
   Input: [{ name, buf }] where buf is an ArrayBuffer. Output: [{ name, text }] for CAD files only. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.QP = root.QP || {}; root.QP.zip = api; }
})(typeof window !== 'undefined' ? window : this, function () {

  var MAX_ENTRY = 30 * 1024 * 1024;

  function looksLikeCad(text) {
    return /%FS|%MO|G04|M48/.test(text.slice(0, 3000));
  }

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('no-decompression');
    var stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(stream).arrayBuffer();
  }

  async function readZip(buf) {
    var dv = new DataView(buf), out = [], i;
    var eocd = -1;
    for (i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 22 - 65535); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('not-a-zip');
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var dec = new TextDecoder();

    for (i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var compSize = dv.getUint32(p + 20, true);
      var uncompSize = dv.getUint32(p + 24, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var commentLen = dv.getUint16(p + 32, true);
      var localOff = dv.getUint32(p + 42, true);
      var name = dec.decode(new Uint8Array(buf, p + 46, nameLen));
      p += 46 + nameLen + extraLen + commentLen;

      if (/\/$/.test(name) || /^__MACOSX/.test(name) || uncompSize > MAX_ENTRY) continue;

      var lNameLen = dv.getUint16(localOff + 26, true);
      var lExtraLen = dv.getUint16(localOff + 28, true);
      var start = localOff + 30 + lNameLen + lExtraLen;
      var comp = new Uint8Array(buf, start, compSize);
      var raw;
      if (method === 0) raw = comp;
      else if (method === 8) raw = new Uint8Array(await inflateRaw(comp));
      else continue;
      out.push({ name: name.split('/').pop(), raw: raw });
    }
    return out;
  }

  /* files: [{ name, buf }] -> [{ name, text }] */
  async function expand(files) {
    var texts = [], dec = new TextDecoder();
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (/\.zip$/i.test(f.name)) {
        var entries = await readZip(f.buf);
        entries.forEach(function (e) {
          var t = dec.decode(e.raw);
          if (looksLikeCad(t)) texts.push({ name: e.name, text: t });
        });
      } else {
        var txt = dec.decode(new Uint8Array(f.buf));
        if (looksLikeCad(txt)) texts.push({ name: f.name, text: txt });
      }
    }
    return texts;
  }

  return { readZip: readZip, expand: expand };
});
