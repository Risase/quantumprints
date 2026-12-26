/* ==========================================================================
   QUANTUM PRINTS - SETTINGS
   Edit this file to change prices, colours, limits and contact details.
   Every number the price calculators use is in this file.
   After you edit: commit the file on GitHub. The site updates in about 1 minute.

   Units: money is KES. Sizes are mm. Weights are grams.
   ========================================================================== */

window.QP_CONFIG = {

  /* ---------- Business details ---------- */
  business: {
    name: 'Quantum Prints',
    city: 'Nairobi, Kenya',
    whatsapp: '254797160016',               // digits only, with country code, no +
    email: 'okemwaquantumprints@gmail.com',
    hours: 'Mon to Sat, 08:00 to 18:00'     // shown in the footer and on the contact bar
  },

  /* ---------- Optional switches ---------- */

  // Where the gallery photos and videos are stored. The "Upload media" button
  // (turn on Admin in the footer) saves each file into this repository, so every
  // visitor on every device sees it. Needs a GitHub token. See README.md.
  github: { owner: 'Risase', repo: 'quantumprints', branch: 'main' },

  // Optional. A free key from web3forms.com. When set, every quote request,
  // review, waitlist signup and feedback note is also emailed to you
  // automatically, even if the customer never presses Send in WhatsApp.
  web3formsKey: '',

  // Optional. A link to a JSON file (for example a GitHub Gist "raw" link).
  // Any value you put in that file replaces the value in this file.
  // This lets you change prices WITHOUT a GitHub commit. See README.md.
  remoteConfigUrl: '',

  /* ---------- 3D printing ---------- */
  print3d: {
    minOrder: 200,                 // lowest price we charge for any order
    roundTo: 10,                   // prices round to the nearest 10 KES
    setupFee: 80,                  // once per order (file check, bed prep, packing)
    machineRatePerHour: 120,       // what one hour of print time costs the customer
    materialMarkup: 1.5,           // filament cost x this number = filament price
    wasteFactor: 1.10,             // allowance for purge, skirts, failed layers, supports
    buildVolumeMm: [350, 350, 350],// X, Y, Z of your printer

    // How the calculator guesses the weight and print time from the STL.
    shellMm: 1.2,                  // average wall + top + bottom thickness
    lineWidthMm: 0.45,             // nozzle line width
    secondsPerLayer: 4,            // travel, retraction and layer change
    timeSafety: 1.10,              // +10 % on the time estimate (acceleration, warm-up)

    // Rush jobs
    rushSurchargePct: 40,          // added on top of the order price
    rushMaxHours: 16,              // no rush offer if total print time is longer

    // Lead time
    printHoursPerDay: 14,          // how many hours your printer runs in a day
    queueDays: 1,                  // days of waiting jobs in front of a new order
    finishingDays: 0,              // extra day for cleaning and packing if you need it

    // Discount for more copies (setup fee is not discounted)
    qtyDiscounts: [
      { min: 5,  pct: 5  },
      { min: 10, pct: 10 },
      { min: 25, pct: 15 }
    ],

    // Filament. Set enabled to false to hide a filament.
    // speedMmPerSec is the average speed. Slower filament means more time.
    materials: {
      PLA: {
        label: 'PLA',
        enabled: true,
        costPerKg: 2600,           // what you paid for 1 kg
        density: 1.24,             // g per cm3
        speedMmPerSec: 50,
        confirmed: true,
        blurb: 'Good for prototypes, display parts and indoor use. Prints sharp and clean.'
      },
      PETG: {
        label: 'PETG',
        enabled: true,
        costPerKg: 3000,           // PLACEHOLDER. Change to your real price when you confirm it.
        density: 1.27,
        speedMmPerSec: 40,
        confirmed: false,          // set to true once costPerKg is real
        blurb: 'Tougher than PLA. Handles heat and water better. Good for enclosures and working parts.'
      }
    },

    // Colours. Set inStock to false to grey a colour out.
    // To add a colour, copy one line and change the name and hex.
    colours: [
      { name: 'Black',       hex: '#1B1C1E', inStock: true },
      { name: 'White',       hex: '#F2F2EE', inStock: true },
      { name: 'Grey',        hex: '#8A8D91', inStock: true },
      { name: 'Red',         hex: '#C62828', inStock: true },
      { name: 'Orange',      hex: '#E04F16', inStock: true },
      { name: 'Yellow',      hex: '#E8B90C', inStock: true },
      { name: 'Green',       hex: '#2E7D32', inStock: true },
      { name: 'Blue',        hex: '#1F5FA8', inStock: true },
      { name: 'Natural',     hex: '#D9D2C0', inStock: true },
      { name: 'Transparent', hex: '#CFE3E8', inStock: false }
    ],

    // Detail = layer height. Strength = how much filament goes inside the part.
    quality: [
      { id: 'draft',    label: 'Draft',    layer: 0.28, note: 'Fastest. Layer lines show.' },
      { id: 'standard', label: 'Standard', layer: 0.20, note: 'Good for most parts.' },
      { id: 'fine',     label: 'Fine',     layer: 0.12, note: 'Smooth surface. Takes longer.' }
    ],
    defaultQuality: 'standard',

    strength: [
      { id: 'light',    label: 'Light',    infill: 15, note: 'Display parts and models.' },
      { id: 'standard', label: 'Standard', infill: 25, note: 'Most parts.' },
      { id: 'strong',   label: 'Strong',   infill: 50, note: 'Parts that carry load.' }
    ],
    defaultStrength: 'standard',

    // Infill pattern. timeFactor changes the print time of the inside of the part only.
    patterns: [
      { id: 'grid',      label: 'Grid',      timeFactor: 1.00, note: 'Balanced. Good for most parts.' },
      { id: 'lines',     label: 'Lines',     timeFactor: 0.90, note: 'Fastest. Strongest in one direction.' },
      { id: 'triangles', label: 'Triangles', timeFactor: 1.05, note: 'Stiff when the part is pushed from the side.' },
      { id: 'honeycomb', label: 'Honeycomb', timeFactor: 1.15, note: 'Strong for its weight. Takes longer.' },
      { id: 'gyroid',    label: 'Gyroid',    timeFactor: 1.10, note: 'Even strength in every direction.' }
    ],
    defaultPattern: 'grid',

    // Delivery. Nairobi only. The fee depends on distance, so the site does NOT guess it.
    // You ask a rider, then reply to the customer on WhatsApp.
    deliveryAreas: [
      'CBD', 'Westlands', 'Parklands', 'Kilimani', 'Lavington', 'Kileleshwa', 'Karen',
      'Langata', 'South B', 'South C', 'Embakasi', 'Donholm', 'Buruburu', 'Kasarani',
      'Roysambu', 'Ruaka', 'Kahawa', 'Ngong Road', 'Thika Road', 'Rongai', 'Kitengela'
    ],
    pickupNote: 'Pickup address is given on WhatsApp.'
  },

  /* ---------- PCB fabrication ---------- */
  pcb: {
    minOrder: 300,
    roundTo: 10,

    // Price = base fee + area x rate + holes x drillFee (+ extras), then discounts.
    single: { baseFee: 250, perCm2: 10 },
    double: { baseFee: 400, perCm2: 18 },
    drillFeePerHole: 1.5,
    viaFee: 10,                    // double-sided: cost of each via (fitted by hand, not plated)
    // YOU SET THESE. Leave null until you decide. While a price is null the site
    // leaves it out of the total and tells the customer you price it on WhatsApp.
    tinningPerCm2: null,           // tin coating, KES per cm2 of board. Example: 4
    maskPerCm2: null,              // green solder mask, KES per cm2 of board. Example: 5
    maskExtraDays: 1,              // extra day for mask curing
    solderPerThtJoint: 6,          // through-hole joint
    solderPerSmdPad: 10,           // SMD pad
    estimateHolesPerCm2: 0.8,      // used when no drill file is uploaded

    // When you buy the parts for the customer
    partsHandlingFee: 150,         // once per order: ordering, checking, packing the parts
    partsMarkupPct: 15,            // added on the parts cost the customer enters

    // PCB design service (you draw the board for the customer)
    // YOU SET THE FEES. Replace each null with your price in KES, for example fee: 2500.
    // Until you do, the site says "price on request" and you quote it on WhatsApp.
    design: {
      tiers: [
        { id: 'simple',   label: 'Simple',   detail: 'Up to 15 parts. One sensor, one driver, or a small power board.', fee: null },
        { id: 'standard', label: 'Standard', detail: '15 to 40 parts. Single or double-sided. Most student projects.',  fee: null },
        { id: 'complex',  label: 'Complex',  detail: 'More than 40 parts, or a microcontroller board with many parts.', fee: null }
      ],
      days: [3, 5],                // design time, added before fabrication
      defaultBoardMm: [60, 40],    // board size used for the estimate when the customer gives none
      revisionsNote: 'One round of changes is included.'
    },

    rushSurchargePct: 50,
    rushMaxCm2: 150,               // no rush offer for boards larger than this
    standardDays: [2, 3],          // normal turnaround, shown as "2 to 3 days"
    rushDays: [1, 1],
    solderingExtraDays: 1,

    studentDiscountPct: 10,        // set to 0 to turn the student discount off
    qtyDiscounts: [
      { min: 5,  pct: 5  },
      { min: 10, pct: 10 },
      { min: 25, pct: 15 }
    ],

    /* What your hands and your bench can do.
       The file checker uses these to say "yes", "we can try" or "no". */
    limits: {
      maxBoardMm: [160, 100],      // largest board (long side, short side)
      traceOkMm: 0.30,             // at or above this: fine
      traceTryMm: 0.20,            // between this and traceOkMm: we can try
      drillMm: 1.0,                // the only drill bit you have: every hole is drilled at this size
      thtMinDrillMm: 0.80,         // holes under this are treated as vias, not component holes
      finePitchMm: 0.80,           // SMD pads closer than this (centre to centre) = fine pitch (TSSOP, QFP)
      smallPadMm: 0.55             // pads narrower than this = 0402 or smaller
    }
  },

  /* ---------- Quantabot page ---------- */
  waitlist: {
    // Shown only when above 0. Update it by hand with your real count.
    publicCount: 0
  }
};
