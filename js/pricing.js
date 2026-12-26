/* Price formulas for 3D printing and PCBs. Pure functions: no page code here. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else { root.QP = root.QP || {}; root.QP.pricing = api; }
})(typeof window !== 'undefined' ? window : this, function () {

  function roundTo(x, step) { step = step || 1; return Math.round(x / step) * step; }

  function kes(n) {
    return 'KES ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function pickDiscount(tiers, qty) {
    var pct = 0;
    (tiers || []).forEach(function (t) { if (qty >= t.min && t.pct > pct) pct = t.pct; });
    return pct;
  }

  function byId(list, id, fallbackId) {
    var f = null, d = null;
    list.forEach(function (x) { if (x.id === id) f = x; if (x.id === fallbackId) d = x; });
    return f || d || list[0];
  }

  function dayRange(a, b) { return a === b ? a + (a === 1 ? ' day' : ' days') : a + ' to ' + b + ' days'; }

  /* ---------------------------------------------------------------- 3D */
  /* a: scaled STL analysis. o: { material, quality, strength, qty, rush } */
  function estimate3d(cfg, a, o) {
    var c = cfg.print3d;
    var mat = c.materials[o.material];
    var q = byId(c.quality, o.quality, c.defaultQuality);
    var s = byId(c.strength, o.strength, c.defaultStrength);
    var pat = byId(c.patterns || [{ id: 'grid', label: 'Grid', timeFactor: 1 }], o.pattern, c.defaultPattern);
    var qty = Math.max(1, Math.floor(o.qty || 1));

    var shellVol = Math.min(a.volumeMm3, a.areaMm2 * c.shellMm);
    var inner = a.volumeMm3 - shellVol;
    var infillVol = inner * (s.infill / 100);
    var deposited = shellVol + infillVol;                                // mm3 of plastic laid down
    var gramsEach = deposited / 1000 * mat.density;

    var materialCost = gramsEach * c.wasteFactor * mat.costPerKg / 1000;
    var materialPrice = materialCost * c.materialMarkup;

    var flow = c.lineWidthMm * q.layer * mat.speedMmPerSec;              // mm3 per second
    var layers = Math.max(1, a.size[2] / q.layer);
    var seconds = ((shellVol + infillVol * pat.timeFactor) / flow + layers * c.secondsPerLayer) * c.timeSafety;
    var hoursEach = seconds / 3600;
    var machinePrice = hoursEach * c.machineRatePerHour;

    var discPct = pickDiscount(c.qtyDiscounts, qty);
    var filament = qty * materialPrice;
    var time = qty * machinePrice;
    var discount = -(filament + time) * discPct / 100;
    var subtotal = c.setupFee + filament + time + discount;

    var totalHours = hoursEach * qty;
    var rushAllowed = totalHours <= c.rushMaxHours;
    var rush = (o.rush && rushAllowed) ? subtotal * c.rushSurchargePct / 100 : 0;

    var raw = subtotal + rush;
    var minApplied = raw < c.minOrder;
    var total = roundTo(Math.max(c.minOrder, raw), c.roundTo);

    var lines = [
      { label: 'Filament', amount: filament },
      { label: 'Print time', amount: time },
      { label: 'Setup', amount: c.setupFee }
    ];
    if (discPct) lines.push({ label: 'Quantity discount ' + discPct + '%', amount: discount });
    if (rush) lines.push({ label: 'Rush ' + c.rushSurchargePct + '%', amount: rush });
    var sum = lines.reduce(function (t, l) { return t + l.amount; }, 0);
    var adj = total - sum;
    if (minApplied) lines.push({ label: 'Minimum order', amount: adj });
    else lines[1].amount += adj;                                         // fold rounding into print time
    lines.forEach(function (l) { l.amount = Math.round(l.amount); });

    var printDays = Math.max(1, Math.ceil(totalHours / c.printHoursPerDay));
    var d1, d2;
    if (o.rush && rushAllowed) { d1 = printDays + c.finishingDays; d2 = d1; }
    else { d1 = c.queueDays + printDays + c.finishingDays; d2 = d1 + 1; }

    return {
      total: total,
      lines: lines,
      gramsEach: gramsEach,
      grams: gramsEach * qty,
      hoursEach: hoursEach,
      hours: totalHours,
      discPct: discPct,
      rushAllowed: rushAllowed,
      rushApplied: rush > 0,
      minApplied: minApplied,
      days: [d1, d2],
      daysText: dayRange(d1, d2),
      quality: q,
      strength: s,
      pattern: pat,
      qty: qty
    };
  }

  /* ---------------------------------------------------------------- PCB */
  /* o: { wMm, hMm, layers (1|2), qty, finish ('bare'|'tinned'), mask (bool),
          solder (we solder), parts (we buy the parts), partsBudget (KES for ONE board, optional),
          holes, vias, thtJoints, smdPads, rush, student,
          design (bool: we design the board), designFee (KES, or null = owner has not set it yet),
          designOnly (design files only).
     Prices the owner has not set (null) are left out of the total and listed in "pending". */
  function estimatePcb(cfg, o) {
    var c = cfg.pcb;
    var qty = Math.max(1, Math.floor(o.qty || 1));
    var wantsDesign = !!o.design || o.designOnly;
    var feeSet = typeof o.designFee === 'number' && o.designFee >= 0;
    var designFee = wantsDesign && feeSet ? o.designFee : 0;
    var pending = [];
    if (wantsDesign && !feeSet) pending.push('PCB design');

    if (o.designOnly) {
      var dd = c.design.days;
      return {
        total: feeSet ? roundTo(designFee, c.roundTo) : null,
        lines: [{ label: 'PCB design, Gerber files sent to you', amount: feeSet ? Math.round(designFee) : null }],
        pending: pending, quoteOnly: !feeSet,
        area: 0, holes: 0, holesKnown: false, discPct: 0, rushAllowed: false, rushApplied: false, minApplied: false,
        days: dd.slice(), daysText: dayRange(dd[0], dd[1]), qty: 1, designOnly: true
      };
    }

    var area = (o.wMm * o.hMm) / 100;                                    // cm2 per board
    var tier = o.layers === 2 ? c.double : c.single;

    var holesKnown = typeof o.holes === 'number' && o.holes >= 0;
    var holes = holesKnown ? o.holes : Math.round(area * c.estimateHolesPerCm2);
    var vias = o.layers === 2 ? Math.max(0, o.vias || 0) : 0;
    var tht = Math.max(0, o.thtJoints || 0);
    var smd = Math.max(0, o.smdPads || 0);

    var copper = area * tier.perCm2;
    var drill = holes * c.drillFeePerHole;
    var viaCost = vias * c.viaFee;
    var maskSet = typeof c.maskPerCm2 === 'number', tinSet = typeof c.tinningPerCm2 === 'number';
    var mask = o.mask && maskSet ? area * c.maskPerCm2 : 0;
    var tin = o.finish === 'tinned' && tinSet ? area * c.tinningPerCm2 : 0;
    if (o.mask && !maskSet) pending.push('green solder mask');
    if (o.finish === 'tinned' && !tinSet) pending.push('tin coating');
    var solder = o.solder ? tht * c.solderPerThtJoint + smd * c.solderPerSmdPad : 0;
    var eachBoard = copper + drill + viaCost + mask + tin + solder;

    var discPct = pickDiscount(c.qtyDiscounts, qty);
    var boards = qty * eachBoard;
    var qtyDisc = -boards * discPct / 100;
    var afterQty = tier.baseFee + boards + qtyDisc;
    var studentDisc = o.student && c.studentDiscountPct ? -afterQty * c.studentDiscountPct / 100 : 0;
    var boardWork = afterQty + studentDisc;

    var totalArea = area * qty;
    var rushAllowed = totalArea <= c.rushMaxCm2;
    var rush = (o.rush && rushAllowed) ? boardWork * c.rushSurchargePct / 100 : 0;

    var partsFee = o.parts ? c.partsHandlingFee : 0;
    var budget = o.parts ? Math.max(0, o.partsBudget || 0) : 0;
    var partsCost = budget * qty * (1 + c.partsMarkupPct / 100);

    var raw = boardWork + rush + partsFee + partsCost + designFee;
    var minApplied = raw < c.minOrder;
    var total = roundTo(Math.max(c.minOrder, raw), c.roundTo);

    var lines = [
      { label: 'Setup', amount: tier.baseFee },
      { label: 'Copper board, ' + area.toFixed(1) + ' cm2 x ' + qty, amount: qty * copper },
      { label: 'Drilling, ' + holes + ' holes' + (holesKnown ? '' : ' (estimate)'), amount: qty * drill }
    ];
    if (vias) lines.push({ label: 'Vias, ' + vias, amount: qty * viaCost });
    if (mask) lines.push({ label: 'Green solder mask', amount: qty * mask });
    if (o.mask && !maskSet) lines.push({ label: 'Green solder mask', amount: null });
    if (tin) lines.push({ label: 'Tin coating', amount: qty * tin });
    if (o.finish === 'tinned' && !tinSet) lines.push({ label: 'Tin coating', amount: null });
    if (solder) lines.push({ label: 'Soldering', amount: qty * solder });
    if (discPct) lines.push({ label: 'Quantity discount ' + discPct + '%', amount: qtyDisc });
    if (studentDisc) lines.push({ label: 'Student discount ' + c.studentDiscountPct + '%', amount: studentDisc });
    if (rush) lines.push({ label: 'Rush ' + c.rushSurchargePct + '%', amount: rush });
    if (partsFee) lines.push({ label: 'Parts sourcing', amount: partsFee });
    if (partsCost) lines.push({ label: 'Parts (your estimate +' + c.partsMarkupPct + '%)', amount: partsCost });
    if (wantsDesign) lines.push({ label: 'PCB design', amount: feeSet ? designFee : null });
    var sum = lines.reduce(function (t, l) { return t + (l.amount || 0); }, 0);
    var adj = total - sum;
    if (minApplied) lines.push({ label: 'Minimum order', amount: adj });
    else lines[1].amount += adj;
    lines.forEach(function (l) { if (l.amount !== null) l.amount = Math.round(l.amount); });

    var base = (o.rush && rushAllowed) ? c.rushDays : c.standardDays;
    var extra = (o.solder ? c.solderingExtraDays : 0) + (o.mask ? c.maskExtraDays : 0);
    var dz = wantsDesign ? c.design.days : [0, 0];
    var d1 = base[0] + extra + dz[0], d2 = base[1] + extra + dz[1];

    return {
      total: total,
      lines: lines,
      area: area,
      holes: holes,
      holesKnown: holesKnown,
      discPct: discPct,
      rushAllowed: rushAllowed,
      rushApplied: rush > 0,
      minApplied: minApplied,
      partsPriced: budget > 0,
      pending: pending,
      days: [d1, d2],
      daysText: dayRange(d1, d2),
      qty: qty
    };
  }

  return { roundTo: roundTo, kes: kes, estimate3d: estimate3d, estimatePcb: estimatePcb, pickDiscount: pickDiscount, dayRange: dayRange };
});
