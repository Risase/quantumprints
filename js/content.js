/* ==========================================================================
   QUANTUM PRINTS - CONTENT
   Quantabot features, roadmap, wish-list votes, and verified customer reviews.

   GALLERY PHOTOS AND VIDEOS are NOT in this file. They live in media/gallery.json.
   Add them with the "Upload media" button: open the site, press "Admin" in the
   footer, then "+ Upload media". See README.md for the one-time GitHub token setup.

   REVIEWS: customer reviews typed on the site stay on that customer's device only.
   To show a real review to everyone, copy it here with verified: true.
   ========================================================================== */

window.QP_CONTENT = {

  // Real reviews to show to every visitor. Example:
  // { id: 'r1', verified: true, stars: 5, name: 'Wanjiru K.', project: 'Enclosure', text: 'Fast and clean work.' }
  reviews: [],

  reviewProjectTypes: ['Enclosure', 'Replacement part', 'Academic prototype', 'Gift or model', 'Mechanical part', 'PCB', 'Other'],

  // What Quantabot can do in the latest version.
  // status: 'working' | 'testing' | 'planned'. Change the status as each feature is finished.
  // Keep part names and technical details out of this list on purpose.
  botFeatures: [
    { group: 'Talking and hearing', items: [
      { name: 'Wake word',            text: 'Say its name and it wakes up and listens.', status: 'working' },
      { name: 'Real conversation',    text: 'Keeps the thread of a chat, so you can follow up without repeating yourself.', status: 'working' },
      { name: 'Knows when you mean it', text: 'Joins in when you are clearly talking to it. Asks "are you speaking to me?" when it is not sure.', status: 'testing' },
      { name: 'Noise filtering',      text: 'Built to hear you in a noisy room and focus on the person talking to it.', status: 'testing' },
      { name: 'Spoken answers',       text: 'Answers out loud, with short replies.', status: 'working' }
    ] },
    { group: 'Memory and personality', items: [
      { name: 'Long-term memory',     text: 'Remembers names, plans and reminders that you tell it, and uses them days later.', status: 'testing' },
      { name: 'Quiet memory review',  text: 'Sorts what it learned while the room is quiet. It never speaks first.', status: 'testing' },
      { name: 'Personality',          text: 'Gets more personal the more you use it.', status: 'testing' },
      { name: 'Honest about itself',  text: 'Ask "can you do this?" and it tells you the truth, and what it would need to do it.', status: 'working' }
    ] },
    { group: 'Face and sound', items: [
      { name: 'Animated face',        text: 'A wide set of expressions. Calm by default, with an optional lively mode.', status: 'working' },
      { name: 'Turns its head',       text: 'Looks toward you, with a calibration tool to set its front.', status: 'testing' },
      { name: 'Sound effects',        text: 'A start-up sound, a "huh?" when you call it, and a chime when it has saved something.', status: 'working' },
      { name: 'Start-up check',       text: 'Checks itself at power-on and tells you in plain words what to fix.', status: 'working' }
    ] },
    { group: 'Your phone and dashboard', items: [
      { name: 'Scan to connect',      text: 'Ask for the QR code on its screen. Scan it with your phone to connect.', status: 'testing' },
      { name: 'Address and PIN on screen', text: 'Shows what you need to log in, so there is nothing to look up.', status: 'testing' },
      { name: 'Phone alerts',         text: 'Notifications on your phone, even when you are away from home.', status: 'testing' },
      { name: 'Quantabot phone app',  text: 'Alerts, dashboard, settings and a live monitor in one app.', status: 'planned' },
      { name: 'Web dashboard',        text: 'See what it is doing and what it has saved. Upload pictures and files. See what it sees.', status: 'working' },
      { name: 'Settings from anywhere', text: 'Change how it behaves from your phone or computer.', status: 'working' }
    ] },
    { group: 'Eyes', items: [
      { name: 'Camera',               text: 'Sees your desk and the person talking to it.', status: 'testing' }
    ] },
    { group: 'Helpers and safety', items: [
      { name: 'Ask before it acts',   text: 'It reads your messages and emails. It asks your permission before it sends or approves anything.', status: 'testing' },
      { name: 'Connects to your AI helpers', text: 'Links to an AI helper on your computer, so it can run tasks for you.', status: 'testing' },
      { name: 'Power-cut mode',       text: 'Keeps working with no internet by switching to a helper on your laptop.', status: 'planned' }
    ] },
    { group: 'Updates and setup', items: [
      { name: 'Wireless updates',     text: 'New features arrive over the air, from home. No cables and no tools.', status: 'working' },
      { name: 'Guided set-up',        text: 'First power-up, Wi-Fi and phone link in a few clear steps, with a QR code.', status: 'planned' }
    ] }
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
