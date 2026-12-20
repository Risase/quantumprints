/* ==========================================================================
   QUANTUM PRINTS - CONTENT
   Gallery items, reviews, board photos, Quantabot specs and feature list.

   Items with demo: true are SAMPLES. They show a DEMO tag and disappear when
   showDemoContent is false in config.js.

   TO ADD A REAL PHOTO OR VIDEO:
   1. Copy the file into the /media folder, for example media/enclosure.jpg
   2. Copy one line below, set demo: false, and set src: 'media/enclosure.jpg'
      For a video use type: 'video' and src: 'media/spin.mp4'
   3. Commit on GitHub.
   Tip: keep photos under 400 KB and videos under 8 MB so the page loads fast on mobile data.
   ========================================================================== */

window.QP_CONTENT = {

  gallery: [
    { id: 'g1', type: 'image', src: null, shape: 'box',     colour: '#1B1C1E', title: 'ESP32 enclosure',               material: 'PETG', layer: 0.20, demo: true },
    { id: 'g2', type: 'image', src: null, shape: 'gear',    colour: '#E04F16', title: 'Spur gear set, 20 and 40 teeth', material: 'PLA',  layer: 0.12, demo: true },
    { id: 'g3', type: 'image', src: null, shape: 'bracket', colour: '#8A8D91', title: 'Motor mount for a line follower', material: 'PETG', layer: 0.20, demo: true },
    { id: 'g4', type: 'image', src: null, shape: 'vase',    colour: '#2E7D32', title: 'Spiral desk organiser',          material: 'PLA',  layer: 0.20, demo: true },
    { id: 'g5', type: 'image', src: null, shape: 'box',     colour: '#1F5FA8', title: 'Micromouse chassis',            material: 'PLA',  layer: 0.12, demo: true },
    { id: 'g6', type: 'image', src: null, shape: 'bracket', colour: '#E8B90C', title: 'Sensor bracket, 40 mm tube',     material: 'PETG', layer: 0.28, demo: true },
    { id: 'g7', type: 'image', src: null, shape: 'gear',    colour: '#F2F2EE', title: 'Capstone project knob set',      material: 'PLA',  layer: 0.20, demo: true },
    { id: 'g8', type: 'image', src: null, shape: 'vase',    colour: '#C62828', title: 'Pen holder, hex pattern',        material: 'PLA',  layer: 0.28, demo: true }
  ],

  pcbBoards: [
    { id: 'p1', shape: 'pcb', colour: '#0F766E', title: 'Micromouse controller, bare copper',  note: 'Single-sided, 2.5 x 4 cm', demo: true },
    { id: 'p2', shape: 'pcb', colour: '#0F766E', title: 'Motor driver shield, populated',      note: 'Double-sided, through-hole', demo: true },
    { id: 'p3', shape: 'pcb', colour: '#0F766E', title: 'Sensor breakout board',               note: 'Single-sided, SMD resistors', demo: true },
    { id: 'p4', shape: 'pcb', colour: '#0F766E', title: 'Final-year project, power board',     note: 'Single-sided, tinned', demo: true }
  ],

  reviews: [
    {
      id: 'r1', demo: true, verified: false, stars: 5,
      name: 'Sample reviewer', project: 'Enclosure',
      text: 'This is a sample review. It shows how a real review will look, with stars, a name, the project and a photo.'
    },
    {
      id: 'r2', demo: true, verified: false, stars: 4,
      name: 'Sample reviewer', project: 'Academic prototype',
      text: 'Another sample. Real reviews from your customers replace these when you turn demo content off.'
    },
    {
      id: 'r3', demo: true, verified: false, stars: 5,
      name: 'Sample reviewer', project: 'Replacement part',
      text: 'A third sample. Add real reviews to this file with demo set to false and verified set to true.'
    }
  ],

  reviewProjectTypes: ['Enclosure', 'Replacement part', 'Academic prototype', 'Gift or model', 'Mechanical part', 'PCB', 'Other'],

  // Quantabot hardware. status: 'working' | 'testing' | 'planned'
  botSpecs: [
    { part: 'Brain',    detail: 'ESP32-S3 with 16 MB flash and 8 MB PSRAM', status: 'working' },
    { part: 'Voice in', detail: 'INMP441 digital microphone, wake word, noise filtering', status: 'working' },
    { part: 'Voice out', detail: 'MAX98357A amplifier and 3 W speaker', status: 'working' },
    { part: 'Face',     detail: '1.8 inch colour screen with an animated face and many expressions', status: 'working' },
    { part: 'Neck',     detail: 'Servo-driven head that turns toward you', status: 'testing' },
    { part: 'Eyes',     detail: 'OV3660 camera for seeing your desk and your face', status: 'testing' },
    { part: 'Memory',   detail: 'microSD card for long-term memory of what you tell it', status: 'testing' },
    { part: 'Updates',  detail: 'Over-the-air firmware updates from home', status: 'working' },
    { part: 'Phone link', detail: 'Notifications, dashboard and settings from your phone', status: 'testing' },
    { part: 'Board',    detail: 'Custom PCB made at Quantum Prints, replacing the breadboard', status: 'planned' },
    { part: 'Case',     detail: '3D printed enclosure, printed in Nairobi', status: 'planned' }
  ],

  botAbilities: [
    { title: 'Talks back, out loud', text: 'Say its name, ask a question, hear the answer. It keeps the thread of a conversation for about 5 minutes.' },
    { title: 'Remembers what you tell it', text: 'Names, reminders and plans are saved to its memory card and used the next day.' },
    { title: 'Helps with study and code', text: 'Explains a concept, checks your logic, reads out an error, sets a timer for a study block.' },
    { title: 'Asks before it acts', text: 'It handles messages and reminders, and asks you before it sends or approves anything.' }
  ],

  roadmap: [
    { label: 'Prototype wiring',     state: 'done' },
    { label: 'Enclosure and firmware', state: 'active' },
    { label: 'Early batch testing',  state: 'next' },
    { label: 'Public release',       state: 'later' }
  ],

  useCases: ['Student', 'Developer', 'Maker', 'Desk decor', 'Other'],

  // Features visitors can vote for. baseVotes should be your real count (0 is fine).
  features: [
    { id: 'offline',  title: 'Offline voice mode',         detail: 'Basic commands with no internet.',            baseVotes: 0 },
    { id: 'wake',     title: 'Custom wake word',           detail: 'Pick your own name for it.',                  baseVotes: 0 },
    { id: 'pomodoro', title: 'Pomodoro timer mode',        detail: 'Focus blocks with a face that cheers you on.', baseVotes: 0 },
    { id: 'phone',    title: 'Phone app',                  detail: 'Notifications and settings in one app.',      baseVotes: 0 },
    { id: 'vision',   title: 'Read what is on my desk',    detail: 'Point the camera at a circuit or a page.',    baseVotes: 0 },
    { id: 'mail',     title: 'Email and message triage',   detail: 'Sorts your messages and drafts replies for approval.', baseVotes: 0 },
    { id: 'voices',   title: 'More voices and accents',    detail: 'Choose how it sounds.',                       baseVotes: 0 },
    { id: 'battery',  title: 'Battery base',               detail: 'Move it around without a cable.',             baseVotes: 0 }
  ]
};
