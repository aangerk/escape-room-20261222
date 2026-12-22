// The Lost Property Office — Last Train at 23:47.
// A complete one-room escape game in a single 1280x480 frame: the whole
// room, all three locks, the clue in plain sight, the dial, the keypad and
// the inventory are visible at once. Canvas 2D + WebAudio, no assets,
// no network. Mouse and keyboard both play it end to end.
//
// The chain (each find earns the next lock):
//   bench cushion -> screwdriver -> vent grille -> fuse -> fuse box ->
//   departure board lights up (LAST TRAIN 23:47) -> keypad safe (2347) ->
//   brass key.  In parallel: three luggage tags in plain sight read 8-2-5
//   -> cage dial -> crank handle -> raise the door shutter -> brass key
//   in the door -> out onto the platform before the last train leaves.

const cv = document.getElementById('room');
const ctx = cv.getContext('2d');
const W = 1280, H = 480;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot'); // room | dial | keypad | escaped (screenshot staging)

const DIAL_CODE = [8, 2, 5];       // the three luggage tags, left to right
const KEYPAD_CODE = '2347';        // LAST TRAIN 23:47 on the lit board
const TIME_LIMIT = 360;            // six minutes to the last train

const ITEMS = {
  screwdriver: { name: 'Screwdriver', icon: '🪛' },
  fuse:        { name: 'Ceramic fuse', icon: '🔌' },
  crank:       { name: 'Crank handle', icon: '⚙️' },
  brassKey:    { name: 'Brass key', icon: '🗝️' },
};

let S;
function freshState() {
  return {
    t: 0, timeLeft: TIME_LIMIT, started: false, paused: false, muted: false,
    inv: [], selected: null, panel: null, // 'dial' | 'keypad' | 'journal'
    dial: [0, 0, 0], dialSel: 0, pad: '', shake: 0, wrong: 0,
    benchSearched: false, ventOpen: false, fuseIn: false, boardLit: false,
    cageOpen: false, safeOpen: false, shutterUp: false, doorOpen: false,
    escaped: false, failed: false, hints: 0, hintTier: {}, clicks: 0,
    msg: 'Locked in the Lost Property Office. The last train leaves at 23:47 — six minutes. Search the room.',
    msgT: 0, focus: -1, hover: -1, journal: [],
  };
}
S = freshState();

function stageShot() {
  if (!SHOT) return;
  S.started = true; S.t = 12.4; S.timeLeft = 360;
  if (SHOT === 'dial') {
    S.inv = ['screwdriver']; S.benchSearched = true;
    S.dial = [8, 2, 0]; S.dialSel = 2; S.panel = 'dial'; S.timeLeft = 304;
    S.msg = 'Three luggage tags hang in plain sight: 8 · 2 · 5. Set the cage dial.';
  } else if (SHOT === 'keypad') {
    S.inv = ['screwdriver', 'crank']; S.benchSearched = true; S.ventOpen = true;
    S.fuseIn = true; S.boardLit = true; S.cageOpen = true; S.dial = [...DIAL_CODE];
    S.panel = 'keypad'; S.pad = '23'; S.timeLeft = 198;
    S.msg = 'The board wakes in amber: LAST TRAIN 23:47 · PLATFORM 3. The safe wants four digits.';
  } else if (SHOT === 'escaped') {
    S.inv = ['screwdriver', 'fuse', 'crank', 'brassKey']; S.benchSearched = true;
    S.ventOpen = true; S.fuseIn = true; S.boardLit = true; S.cageOpen = true;
    S.safeOpen = true; S.shutterUp = true; S.doorOpen = true; S.escaped = true;
    S.dial = [...DIAL_CODE]; S.pad = KEYPAD_CODE; S.timeLeft = 164; S.hints = 1;
    S.msg = 'Out — with the last train still breathing at Platform 3.';
  } else {
    S.msg = 'Locked in the Lost Property Office. The last train leaves at 23:47 — six minutes. Search the room.';
  }
}
stageShot();

// ---------- audio (all synthesised) ----------
let AC = null;
function audio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch { AC = null; } }
  if (AC && AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, d = 0.12, type = 'sine', g = 0.12, when = 0, slide = 0) {
  if (S.muted || SHOT) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + d);
  gn.gain.setValueAtTime(g, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  o.connect(gn).connect(ac.destination); o.start(t0); o.stop(t0 + d + 0.02);
}
const sfx = {
  click: () => tone(660, 0.05, 'triangle', 0.06),
  pick: () => { tone(880, 0.09, 'triangle', 0.1); tone(1318, 0.12, 'triangle', 0.08, 0.07); },
  clunk: () => tone(140, 0.16, 'square', 0.1, 0, -60),
  unlock: () => { tone(523, 0.1, 'triangle', 0.11); tone(784, 0.14, 'triangle', 0.11, 0.09); tone(1046, 0.2, 'triangle', 0.1, 0.18); },
  wrong: () => tone(196, 0.22, 'sawtooth', 0.07, 0, -70),
  beep: () => tone(1174, 0.06, 'square', 0.05),
  power: () => { tone(98, 0.4, 'sawtooth', 0.05, 0, 220); tone(784, 0.3, 'sine', 0.08, 0.25); },
  whistle: () => { tone(659, 0.7, 'sine', 0.1); tone(831, 0.7, 'sine', 0.09); tone(988, 0.9, 'sine', 0.08, 0.05); },
  cat: () => tone(740, 0.18, 'sine', 0.05, 0, 180),
};

function say(m) { S.msg = m; S.msgT = S.t; }
function note(text) { if (!S.journal.includes(text)) S.journal.push(text); }
function give(item, m) {
  if (!S.inv.includes(item)) S.inv.push(item);
  sfx.pick(); say(m);
}
const has = (i) => S.inv.includes(i);
function locksDone() {
  return (S.cageOpen ? 1 : 0) + (S.safeOpen ? 1 : 0) + (S.doorOpen ? 1 : 0);
}
function objective() {
  if (S.escaped) return 'Escaped — mind the gap, and the cat.';
  if (S.failed) return 'The last train has gone. Press R to try the night again.';
  if (!S.benchSearched) return 'Objective: search the room — start where travellers sit and wait.';
  if (!S.ventOpen) return 'Objective: something in this room unscrews. Find what the screwdriver fits.';
  if (!S.fuseIn) return 'Objective: the fuse belongs somewhere with a dead board above it.';
  if (!S.safeOpen && !S.cageOpen) return 'Objective: the lit board and the luggage tags each hide a code.';
  if (!S.safeOpen) return 'Objective: four digits on the safe keypad — the board already told you.';
  if (!S.cageOpen) return 'Objective: the cage dial wants the three numbers hanging in plain sight.';
  if (!S.shutterUp) return 'Objective: crank the door shutter up, then use the brass key.';
  return 'Objective: brass key in the door. Go — Platform 3.';
}

// ---------- hotspots ----------
const SPOTS = [
  { id: 'cage', x: 36, y: 104, w: 252, h: 276, label: () => S.cageOpen ? 'Luggage cage (open)' : 'LOCK 1 · Luggage cage — dial padlock' },
  { id: 'window', x: 306, y: 62, w: 150, h: 216, label: () => 'Arched window — Platform 3 beyond' },
  { id: 'board', x: 472, y: 60, w: 372, h: 100, label: () => S.boardLit ? 'Departure board (lit)' : 'Departure board (dark — no power)' },
  { id: 'shelves', x: 472, y: 172, w: 372, h: 196, label: () => 'Shelves of lost luggage — read the tags' },
  { id: 'bench', x: 306, y: 312, w: 224, h: 68, label: () => 'Waiting bench' },
  { id: 'umbrellas', x: 548, y: 296, w: 64, h: 84, label: () => 'Umbrella stand' },
  { id: 'vent', x: 862, y: 78, w: 96, h: 76, label: () => S.ventOpen ? 'Vent (open)' : 'Vent grille — four screws' },
  { id: 'fusebox', x: 862, y: 172, w: 96, h: 104, label: () => S.fuseIn ? 'Fuse box (humming)' : 'Fuse box — one slot empty' },
  { id: 'safe', x: 972, y: 244, w: 118, h: 122, label: () => S.safeOpen ? 'Safe (open)' : 'LOCK 2 · Office safe — keypad' },
  { id: 'clock', x: 972, y: 66, w: 82, h: 82, label: () => 'Station clock' },
  { id: 'door', x: 1104, y: 72, w: 142, h: 308, label: () => S.doorOpen ? 'Door — open!' : 'LOCK 3 · Office door — shutter + brass lock' },
];

function activate(id) {
  if (S.escaped || S.failed || S.panel) return;
  S.started = true; S.clicks++;
  switch (id) {
    case 'bench':
      if (!S.benchSearched) {
        S.benchSearched = true;
        give('screwdriver', 'Under the bench cushion: a screwdriver, left by whoever mended the timetable frame.');
        note('Screwdriver found under the bench cushion.');
      } else { sfx.cat(); say('The office cat opens one eye, judges you, and goes back to sleep on the cushion.'); }
      break;
    case 'umbrellas':
      sfx.click();
      say('Nine umbrellas, none of them yours. One still drips, though it has not rained since Tuesday.');
      break;
    case 'window':
      sfx.click();
      say(S.boardLit
        ? 'Through the arch: Platform 3, lamplight on wet stone, and your train sighing steam. Hurry.'
        : 'Through the arch: Platform 3 in the dark. Somewhere out there, the last train is being readied.');
      break;
    case 'clock':
      sfx.click();
      say(`The station clock says ${clockText()}. The last train leaves at 23:47, with or without you.`);
      break;
    case 'shelves':
      sfx.click();
      note('Three luggage tags in plain sight read 8 · 2 · 5, left to right.');
      say('Hatboxes, a cello case, a pram wheel… and three big luggage tags in plain sight: 8 · 2 · 5, left to right.');
      break;
    case 'board':
      sfx.click();
      if (S.boardLit) {
        note('Lit board: LAST TRAIN 23:47 · PLATFORM 3.');
        say('Amber letters: “23:47 LAST TRAIN · PLATFORM 3” — and below, smaller, “23:52 CANCELLED”. Four digits, perhaps.');
      } else say('The departure board is dark. No power reaches it — check the fuse box on the right wall.');
      break;
    case 'vent':
      if (S.ventOpen) { sfx.click(); say('The vent is empty now, except for dust shaped exactly like a fuse.'); }
      else if (has('screwdriver')) {
        S.ventOpen = true;
        give('fuse', 'Four screws out, grille off — and taped inside the vent, a ceramic fuse. Someone hid it from the night manager.');
        note('Ceramic fuse hidden inside the vent grille.');
      } else { sfx.clunk(); say('The vent grille is screwed shut. You need a tool — search where travellers wait.'); }
      break;
    case 'fusebox':
      if (S.fuseIn) { sfx.click(); say('The fuse box hums a contented B-flat. The board above the shelves is lit.'); }
      else if (has('fuse')) {
        S.fuseIn = true; S.boardLit = true; sfx.power();
        note('Fuse fitted — departure board lit: LAST TRAIN 23:47.');
        say('Fuse in. Somewhere a relay clunks — and the departure board wakes in amber: LAST TRAIN 23:47 · PLATFORM 3.');
      } else { sfx.clunk(); say('One fuse slot is empty and scorched. The board will stay dark until it is filled.'); }
      break;
    case 'cage':
      if (S.cageOpen) { sfx.click(); say('The cage stands open: one crank handle taken, forty umbrellas of evidence remaining.'); }
      else { S.panel = 'dial'; sfx.click(); say('A three-wheel dial padlock. The combination is hanging in plain sight somewhere in this room.'); }
      break;
    case 'safe':
      if (S.safeOpen) { sfx.click(); say('The safe is open: petty cash, a sandwich of unknown vintage, and no more keys.'); }
      else { S.panel = 'keypad'; S.pad = ''; sfx.click(); say('A four-digit keypad safe. The office runs on train times — perhaps the code does too.'); }
      break;
    case 'door':
      if (!S.shutterUp) {
        if (has('crank')) {
          S.shutterUp = true; sfx.clunk();
          say('Crank in the socket, twelve turns of complaint — the shutter rattles up. Now the brass lock beneath it.');
        } else { sfx.clunk(); say('A steel shutter is down over the door, with an empty crank socket beside it. The crank is locked away somewhere.'); }
      } else if (has('brassKey')) {
        S.doorOpen = true; S.escaped = true; sfx.unlock(); sfx.whistle();
        say('The brass key turns like it has been waiting all night. Out — with the last train still breathing at Platform 3.');
      } else { sfx.clunk(); say('Shutter up, but the brass lock holds. Its key is kept somewhere four digits deep.'); }
      break;
  }
}

function clockText() {
  const total = 23 * 60 + 41 + Math.floor((TIME_LIMIT - S.timeLeft) / 60);
  const hh = String(Math.floor(total / 60) % 24).padStart(2, '0');
  const mm = String(total % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

const HINTS = [
  ['Search the bench. Travellers leave more than umbrellas behind.',
   'The bench cushion hides a screwdriver. Take it.'],
  ['Four screws hold the vent grille. You now own the tool for them.',
   'Use the screwdriver on the vent (top right) — a fuse is taped inside.'],
  ['The departure board is dark for want of one small ceramic thing.',
   'Put the fuse in the fuse box (right wall). The board will light up.'],
  ['Read the lit board like a code: a train time is four digits.',
   'The safe keypad code is 2347 — LAST TRAIN 23:47.'],
  ['Three luggage tags on the shelves are numbered, left to right.',
   'The cage dial is 8-2-5, from the tags. Inside is the crank handle.'],
  ['The door has two defences: a shutter, then a brass lock.',
   'Crank the shutter up with the handle, then unlock with the brass key from the safe.'],
];
function hintStage() {
  if (!S.benchSearched) return 0;
  if (!S.ventOpen) return 1;
  if (!S.fuseIn) return 2;
  if (!S.safeOpen) return 3;
  if (!S.cageOpen) return 4;
  return 5;
}
function useHint() {
  if (S.escaped || S.failed) return;
  const st = hintStage();
  const tier = Math.min(1, S.hintTier[st] || 0);
  S.hintTier[st] = tier + 1; S.hints++;
  sfx.click(); say('Hint: ' + HINTS[st][tier]);
}

// ---------- panel actions ----------
function dialTry() {
  if (S.dial.every((d, i) => d === DIAL_CODE[i])) {
    S.cageOpen = true; S.panel = null; sfx.unlock();
    give('crank', '8-2-5 — the padlock springs open. Inside the cage, on a hook labelled DOOR: a crank handle.');
    note('Cage dial 8-2-5 opened — crank handle taken.');
  } else {
    S.wrong++; S.shake = 0.35; sfx.wrong();
    say('The dial padlock stays shut. Three numbers, hanging in plain sight — check the shelves.');
  }
}
function padTry() {
  if (S.pad === KEYPAD_CODE) {
    S.safeOpen = true; S.panel = null; sfx.unlock();
    give('brassKey', '2347 — the safe sighs open. On top of the petty cash: a heavy brass key, tagged OFFICE DOOR.');
    note('Safe keypad 2347 opened — brass key taken.');
  } else {
    S.wrong++; S.shake = 0.35; S.pad = ''; sfx.wrong();
    say('Wrong code — the keypad blinks red. The board knows the four digits; read the last train’s time.');
  }
}

// ---------- drawing helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function fillRR(x, y, w, h, r, c) { rr(x, y, w, h, r); ctx.fillStyle = c; ctx.fill(); }
function text(str, x, y, size, color, align = 'left', font = 'Georgia,serif', weight = '') {
  ctx.font = `${weight} ${size}px ${font}`.trim();
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function grad(x, y, w, h, stops) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

function drawRoom() {
  const t = S.t;
  // wall + floor
  grad(0, 44, W, 336, [[0, '#4a3a2c'], [0.7, '#5d4832'], [1, '#6b543a']]);
  // brick courses
  ctx.strokeStyle = 'rgba(0,0,0,0.16)'; ctx.lineWidth = 1;
  for (let y = 64; y < 380; y += 22) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (let row = 0; row < 15; row++)
    for (let x = (row % 2) * 34; x < W; x += 68) {
      ctx.beginPath(); ctx.moveTo(x, 44 + row * 22); ctx.lineTo(x, 66 + row * 22); ctx.stroke();
    }
  grad(0, 380, W, 28, [[0, '#3a2a1c'], [1, '#2a1e13']]); // floorboards
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.moveTo(x, 380); ctx.lineTo(x - 26, 408); ctx.stroke(); }
  // rug
  fillRR(400, 384, 480, 20, 8, '#7a2e2e');
  fillRR(412, 388, 456, 12, 6, '#8f3a34');
  text('✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦ ✦', 640, 394, 10, '#d9a05b', 'center');

  drawWindow(t); drawBoard(); drawShelves(); drawCage(); drawBench(t);
  drawUmbrellas(); drawVent(); drawFuseBox(); drawSafe(); drawClock();
  drawDoor(t); drawLamps(t); drawDust(t);
}

function drawWindow(t) {
  const x = 306, y = 62, w = 150, h = 216;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + 60);
  ctx.quadraticCurveTo(x + w / 2, y - 34, x + w, y + 60);
  ctx.lineTo(x + w, y + h); ctx.closePath(); ctx.clip();
  grad(x, y - 20, w, h + 20, [[0, '#101c33'], [0.6, '#1b2c47'], [1, '#2c3d55']]);
  // moon + stars
  ctx.fillStyle = '#f4ead0'; ctx.beginPath(); ctx.arc(x + 108, y + 42, 15, 0, 7); ctx.fill();
  ctx.fillStyle = '#16263f'; ctx.beginPath(); ctx.arc(x + 100, y + 38, 13, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 26; i++) {
    const sx = x + ((i * 53) % w), sy = y + 8 + ((i * 37) % 110);
    ctx.fillRect(sx, sy, 2, 2);
  }
  // platform + passing train silhouette
  ctx.fillStyle = '#0d1522'; ctx.fillRect(x, y + h - 46, w, 46);
  const trainX = x - 190 + ((t * 26) % 560);
  ctx.fillStyle = '#0a101c';
  ctx.fillRect(trainX, y + h - 86, 180, 42);
  ctx.fillRect(trainX + 150, y + h - 104, 30, 20);
  ctx.fillStyle = '#ffd98a';
  for (let i = 0; i < 6; i++) ctx.fillRect(trainX + 10 + i * 27, y + h - 76, 16, 14);
  ctx.fillStyle = 'rgba(230,235,245,0.5)';
  for (let i = 0; i < 4; i++) {
    const px = trainX + 165 - i * 16, py = y + h - 112 - i * 9 - Math.sin(t * 2 + i) * 2;
    ctx.beginPath(); ctx.arc(px, py, 7 + i * 3, 0, 7); ctx.fill();
  }
  // platform lamp
  ctx.strokeStyle = '#0a101c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + 24, y + h); ctx.lineTo(x + 24, y + h - 92); ctx.stroke();
  const lg = ctx.createRadialGradient(x + 24, y + h - 98, 2, x + 24, y + h - 98, 34);
  lg.addColorStop(0, 'rgba(255,214,140,0.95)'); lg.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(x + 24, y + h - 98, 34, 0, 7); ctx.fill();
  ctx.restore();
  // frame + mullions
  ctx.strokeStyle = '#2e2117'; ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, y + h); ctx.lineTo(x, y + 60);
  ctx.quadraticCurveTo(x + w / 2, y - 34, x + w, y + 60);
  ctx.lineTo(x + w, y + h); ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + w / 2, y + 8); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 128); ctx.lineTo(x + w, y + 128); ctx.stroke();
  fillRR(x - 6, y + h, w + 12, 8, 3, '#2e2117');
}

function drawBoard() {
  const x = 472, y = 60, w = 372, h = 100;
  fillRR(x - 5, y - 5, w + 10, h + 10, 8, '#241a10');
  fillRR(x, y, w, h, 6, S.boardLit ? '#191207' : '#17130f');
  text('DEPARTURES', x + 16, y + 16, 13, S.boardLit ? '#c98f3d' : '#5d5142', 'left', 'Georgia,serif', 'bold');
  text('PLATFORM', x + w - 16, y + 16, 13, S.boardLit ? '#c98f3d' : '#5d5142', 'right', 'Georgia,serif', 'bold');
  const rows = S.boardLit
    ? [['23:47', 'LAST TRAIN · NORTHBOUND', '3', '#ffb84d'],
       ['23:52', 'DEPOT SHUNT', '—', '#8a6a35'],
       ['00:05', 'CANCELLED', '—', '#6e5630']]
    : [['--:--', '· · · · · · · · · · · ·', '-', '#4c4234'],
       ['--:--', '· · · · · · · · · · · ·', '-', '#443a2d'],
       ['--:--', '· · · · · · · · · · · ·', '-', '#3d3428']];
  rows.forEach((r, i) => {
    const ry = y + 42 + i * 21;
    if (S.boardLit && i === 0) fillRR(x + 8, ry - 10, w - 16, 20, 4, 'rgba(255,160,50,0.13)');
    text(r[0], x + 16, ry, 17, r[3], 'left', '"Courier New",monospace', 'bold');
    text(r[1], x + 92, ry, 15, r[3], 'left', '"Courier New",monospace', i === 0 ? 'bold' : '');
    text(r[2], x + w - 22, ry, 17, r[3], 'right', '"Courier New",monospace', 'bold');
  });
}

const CASES = [
  // x-off, y-off, w, h, colour, tag number or null
  [8, 0, 86, 46, '#7a4a2b', '8'], [104, 6, 70, 40, '#4a5d7a', null],
  [184, 0, 92, 46, '#6e3b3b', '2'], [286, 8, 72, 38, '#54683f', null],
  [14, 62, 74, 42, '#5d4a7a', null], [98, 58, 96, 46, '#8a6a35', '5'],
  [204, 64, 66, 40, '#3f6b6b', null], [280, 60, 80, 44, '#7a3b57', null],
  [30, 124, 110, 44, '#6b543a', null], [156, 120, 84, 48, '#4a4a52', null],
  [256, 126, 96, 42, '#71563a', null],
];
function drawShelves() {
  const x = 472, y = 172, w = 372;
  for (const sy of [222, 284, 346]) {
    fillRR(x, sy, w, 9, 3, '#3a2a1a');
    fillRR(x, sy, w, 3, 2, '#54402a');
  }
  for (const [dx, dy, cw, ch, col, tag] of CASES) {
    const cx = x + dx, cy = y + 4 + dy;
    fillRR(cx, cy, cw, ch, 7, col);
    fillRR(cx, cy, cw, 10, 6, 'rgba(255,255,255,0.14)');
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + cw * 0.3, cy); ctx.lineTo(cx + cw * 0.3, cy + ch); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + cw * 0.7, cy); ctx.lineTo(cx + cw * 0.7, cy + ch); ctx.stroke();
    // handle
    ctx.strokeStyle = '#2a1e13'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx + cw / 2, cy - 1, 9, Math.PI, 0); ctx.stroke();
    if (tag) {
      // the clue in plain sight: big numbered luggage tags
      ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + cw / 2, cy + 2); ctx.lineTo(cx + cw / 2 + 4, cy + 14); ctx.stroke();
      fillRR(cx + cw / 2 - 17, cy + 11, 42, 36, 5, '#f8edcd');
      ctx.strokeStyle = '#a33b2e'; ctx.lineWidth = 2.5; rr(cx + cw / 2 - 17, cy + 11, 42, 36, 5); ctx.stroke();
      text(tag, cx + cw / 2 + 4, cy + 30, 30, '#a33b2e', 'center', 'Georgia,serif', 'bold');
    }
  }
  // cello case leaning at the end
  ctx.save(); ctx.translate(x + 352, y + 128); ctx.rotate(0.1);
  fillRR(-17, -58, 34, 116, 16, '#3d2c1e');
  fillRR(-17, -58, 34, 22, 10, 'rgba(255,255,255,0.1)');
  ctx.restore();
  text('Click to search · ←→+Enter · H hint · J clues · P pause', x + w / 2 + 96, y + 196, 12, '#e8d9b0', 'center', 'Georgia,serif', 'bold');
}

function lockBadge(x, y, n, open, label) {
  fillRR(x, y, 170, 22, 11, open ? 'rgba(46,94,52,0.92)' : 'rgba(20,14,8,0.88)');
  ctx.strokeStyle = open ? '#7fc98a' : '#e8b34b'; ctx.lineWidth = 1.5;
  rr(x, y, 170, 22, 11); ctx.stroke();
  text(`${open ? '✓' : '🔒'} LOCK ${n} · ${label}`, x + 85, y + 11.5, 12,
    open ? '#c9f0cf' : '#ffd98a', 'center', 'Georgia,serif', 'bold');
}

function drawCage() {
  const x = 36, y = 104, w = 252, h = 276;
  fillRR(x, y, w, h, 6, '#241a10');
  grad(x + 6, y + 6, w - 12, h - 12, [[0, '#332619'], [1, '#241a10']]);
  // caged luggage silhouettes
  const inside = [[18, 178, 92, 58, '#5d4030'], [122, 186, 84, 50, '#44586e'],
    [40, 112, 76, 52, '#5e4a6e'], [132, 118, 88, 46, '#6e5a35'], [76, 52, 96, 46, '#54683f']];
  for (const [dx, dy, cw, ch, col] of inside) {
    fillRR(x + dx, y + dy, cw, ch, 7, col);
    fillRR(x + dx, y + dy, cw, 9, 6, 'rgba(255,255,255,0.12)');
  }
  if (!S.cageOpen) {
    // crank silhouette behind bars, tagged DOOR
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x + 196, y + 66); ctx.lineTo(x + 196, y + 96);
    ctx.lineTo(x + 220, y + 96); ctx.stroke();
    ctx.fillStyle = '#8a5a2b'; ctx.beginPath(); ctx.arc(x + 224, y + 96, 7, 0, 7); ctx.fill();
  }
  // bars
  ctx.strokeStyle = S.cageOpen ? 'rgba(120,105,85,0.55)' : '#8d7c62';
  ctx.lineWidth = 5;
  const shift = S.cageOpen ? -150 : 0;
  for (let i = 0; i <= 8; i++) {
    const bx = x + 10 + i * 29 + shift;
    if (bx < x + 4) continue;
    ctx.beginPath(); ctx.moveTo(bx, y + 6); ctx.lineTo(bx, y + h - 6); ctx.stroke();
  }
  for (const by of [y + 8, y + h / 2, y + h - 12]) {
    ctx.beginPath(); ctx.moveTo(x + 4, by); ctx.lineTo(x + w - 4, by); ctx.stroke();
  }
  ctx.strokeStyle = '#171008'; ctx.lineWidth = 6; rr(x, y, w, h, 6); ctx.stroke();
  if (!S.cageOpen) {
    // hook tag tied to the bars, in front so it reads at a glance
    fillRR(x + 172, y + 30, 56, 22, 4, '#f2e3bb');
    ctx.strokeStyle = '#a33b2e'; ctx.lineWidth = 1.5; rr(x + 172, y + 30, 56, 22, 4); ctx.stroke();
    text('DOOR', x + 200, y + 41.5, 13, '#a33b2e', 'center', 'Georgia,serif', 'bold');
  }
  // dial padlock
  if (!S.cageOpen) {
    const px = x + w / 2, py = y + 150;
    ctx.strokeStyle = '#c9c9c9'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(px, py - 16, 17, Math.PI, 0); ctx.stroke();
    fillRR(px - 27, py - 16, 54, 48, 8, '#b8862e');
    fillRR(px - 27, py - 16, 54, 14, 7, '#d9a83f');
    S.dial.forEach((d, i) => {
      fillRR(px - 21 + i * 15, py + 4, 13, 20, 3, '#241a10');
      text(String(d), px - 14.5 + i * 15, py + 14.5, 15, '#ffd98a', 'center', '"Courier New",monospace', 'bold');
    });
  }
  lockBadge(x + 41, y + h + 4, 1, S.cageOpen, 'CAGE DIAL');
}

function drawBench(t) {
  const x = 306, y = 312, w = 224;
  fillRR(x, y + 26, w, 16, 6, '#5d4030');            // seat
  fillRR(x + 6, y + 14, w - 12, 16, 8, '#7a2e2e');   // cushion
  fillRR(x + 6, y + 14, w - 12, 6, 4, '#8f3a34');
  for (const lx of [x + 14, x + w - 26]) fillRR(lx, y + 42, 12, 26, 3, '#33241a');
  fillRR(x, y - 16, w, 12, 5, '#5d4030');            // backrest
  for (let i = 0; i < 6; i++) fillRR(x + 16 + i * 38, y - 4, 8, 20, 3, '#4a3222');
  if (!S.benchSearched) {
    // screwdriver handle peeking from under the cushion
    ctx.save(); ctx.translate(x + 168, y + 26); ctx.rotate(0.5);
    fillRR(-4, -16, 9, 18, 4, '#c0392b'); fillRR(-2, 2, 5, 14, 2, '#c9c9c9');
    ctx.restore();
    const pulse = 0.55 + 0.45 * Math.sin(t * 3);
    ctx.strokeStyle = `rgba(255,217,138,${pulse})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x + 170, y + 24, 15, 0, 7); ctx.stroke();
  }
  // the office cat, asleep on the left cushion
  const cx = x + 52, cy = y + 12, breathe = Math.sin(t * 1.6) * 1.2;
  ctx.fillStyle = '#2e2a33';
  ctx.beginPath(); ctx.ellipse(cx, cy, 34, 13 + breathe * 0.4, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 30, cy - 4, 11, 0, 7); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 22, cy - 12); ctx.lineTo(cx + 25, cy - 21); ctx.lineTo(cx + 30, cy - 13);
  ctx.moveTo(cx + 33, cy - 13); ctx.lineTo(cx + 38, cy - 21); ctx.lineTo(cx + 40, cy - 11);
  ctx.fill();
  ctx.strokeStyle = '#2e2a33'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 32, cy + 4);
  ctx.quadraticCurveTo(cx - 46, cy + 8 + Math.sin(t * 0.9) * 3, cx - 40, cy - 6); ctx.stroke();
  text('z', cx + 46, cy - 20 - (t * 6 % 12), 12, 'rgba(220,225,240,0.75)', 'center', 'Georgia,serif', 'bold');
}

function drawUmbrellas() {
  const x = 548, y = 296;
  const cols = ['#7a2e2e', '#2e4a7a', '#3f6b4f', '#6e5a35', '#4a3a5e'];
  cols.forEach((c, i) => {
    const ux = x + 10 + i * 12;
    ctx.strokeStyle = c; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ux, y + 52); ctx.lineTo(ux + (i - 2) * 4, y + 4); ctx.stroke();
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ux + (i - 2) * 4 + 5, y + 2, 5, Math.PI, 0); ctx.stroke();
  });
  fillRR(x, y + 48, 64, 36, 5, '#33241a');
  fillRR(x, y + 48, 64, 8, 4, '#4a3222');
}

function drawVent() {
  const x = 862, y = 78, w = 96, h = 76;
  fillRR(x, y, w, h, 5, '#1d150d');
  if (S.ventOpen) {
    fillRR(x + 6, y + 6, w - 12, h - 12, 4, '#0d0a06');
    text('(empty)', x + w / 2, y + h / 2, 12, '#6e5f4a', 'center');
    // grille leaning below
    ctx.save(); ctx.translate(x + 8, y + h + 14); ctx.rotate(-0.16);
    fillRR(0, 0, w - 16, 26, 4, '#5a4c38');
    ctx.strokeStyle = '#33291c'; ctx.lineWidth = 3;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(4, i * 5); ctx.lineTo(w - 20, i * 5); ctx.stroke(); }
    ctx.restore();
  } else {
    fillRR(x + 5, y + 5, w - 10, h - 10, 4, '#6e5f4a');
    ctx.strokeStyle = '#40342a'; ctx.lineWidth = 4;
    for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 10, y + i * 11); ctx.lineTo(x + w - 10, y + i * 11); ctx.stroke(); }
    ctx.fillStyle = '#c9c9c9';
    for (const [sx, sy] of [[12, 12], [w - 12, 12], [12, h - 12], [w - 12, h - 12]]) {
      ctx.beginPath(); ctx.arc(x + sx, y + sy, 4, 0, 7); ctx.fill();
    }
    // fuse silhouette glinting through the slats
    fillRR(x + 38, y + 30, 20, 12, 5, 'rgba(255,217,138,0.85)');
  }
  text('VENT', x + w / 2, y - 9, 11, '#cbb489', 'center', 'Georgia,serif', 'bold');
}

function drawFuseBox() {
  const x = 862, y = 172, w = 96, h = 104;
  fillRR(x, y, w, h, 6, '#3d3428');
  fillRR(x + 6, y + 6, w - 12, h - 12, 5, '#2c251b');
  text('⚡ FUSES', x + w / 2, y + 20, 13, '#e8d9b0', 'center', 'Georgia,serif', 'bold');
  for (let i = 0; i < 4; i++) {
    const fx = x + 16 + i * 18, fy = y + 38;
    const filled = i !== 2 || S.fuseIn;
    fillRR(fx, fy, 12, 34, 6, filled ? '#e8e0cc' : '#171208');
    if (filled) { fillRR(fx, fy, 12, 7, 3, '#b8a888'); fillRR(fx, fy + 27, 12, 7, 3, '#b8a888'); }
    else { ctx.strokeStyle = '#a33b2e'; ctx.lineWidth = 1.5; rr(fx, fy, 12, 34, 6); ctx.stroke(); }
  }
  text(S.fuseIn ? 'BOARD: LIVE' : 'BOARD: DARK', x + w / 2, y + 88, 12,
    S.fuseIn ? '#7fc98a' : '#e08a7a', 'center', '"Courier New",monospace', 'bold');
}

function drawSafe() {
  const x = 972, y = 244, w = 118, h = 122;
  fillRR(x - 8, y + h, w + 16, 10, 3, '#33241a'); // plinth
  grad(x, y, w, h, [[0, '#4c5560'], [1, '#333a42']]);
  ctx.strokeStyle = '#1d2228'; ctx.lineWidth = 4; rr(x, y, w, h, 8); ctx.stroke();
  if (S.safeOpen) {
    fillRR(x + 10, y + 10, w - 20, h - 20, 6, '#14181d');
    fillRR(x + 22, y + 66, 44, 30, 3, '#5d7a4a'); // cash bundle
    text('£', x + 44, y + 82, 18, '#dce8cc', 'center', 'Georgia,serif', 'bold');
    fillRR(x + 72, y + 72, 30, 22, 4, '#c9b489'); // the sandwich
    text('🥪', x + 87, y + 84, 16, '#fff', 'center');
    // door swung open
    ctx.save(); ctx.translate(x + w, y); ctx.transform(0.32, 0, 0, 1, 0, 0);
    grad(0, 0, w, h, [[0, '#454f59'], [1, '#2c333b']]);
    ctx.strokeStyle = '#1d2228'; ctx.lineWidth = 4; rr(0, 0, w, h, 8); ctx.stroke();
    ctx.restore();
  } else {
    // keypad
    fillRR(x + 16, y + 14, 52, 76, 6, '#1d2228');
    fillRR(x + 21, y + 19, 42, 16, 3, '#0f2a1a');
    text(S.panel === 'keypad' ? (S.pad.padEnd(4, '·')) : '····', x + 42, y + 27.5, 14,
      '#7fe8a8', 'center', '"Courier New",monospace', 'bold');
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      fillRR(x + 22 + c * 15, y + 40 + r * 13, 12, 10, 2, '#39424c');
      text('123456789*0#'[r * 3 + c], x + 28 + c * 15, y + 45.5 + r * 13, 8, '#dfe6ee', 'center', '"Courier New",monospace', 'bold');
    }
    // handle wheel
    ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(x + 90, y + 52, 17, 0, 7); ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3 + 0.5;
      ctx.beginPath(); ctx.moveTo(x + 90, y + 52);
      ctx.lineTo(x + 90 + Math.cos(a) * 17, y + 52 + Math.sin(a) * 17); ctx.stroke();
    }
    text('OFFICE SAFE', x + w / 2, y + 106, 12, '#c9d4de', 'center', 'Georgia,serif', 'bold');
  }
  lockBadge(x - 85, y + h + 14, 2, S.safeOpen, 'SAFE KEYPAD');
}

function drawClock() {
  const x = 972, y = 66, r = 41, cx = x + r, cy = y + r;
  ctx.fillStyle = '#241a10'; ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, 7); ctx.fill();
  ctx.fillStyle = '#f2e9d4'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    ctx.strokeStyle = '#33291c'; ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(a) * (r - 8), cy - Math.cos(a) * (r - 8));
    ctx.lineTo(cx + Math.sin(a) * (r - 3), cy - Math.cos(a) * (r - 3));
    ctx.stroke();
  }
  const mins = 23 * 60 + 41 + (TIME_LIMIT - S.timeLeft) / 60;
  const ha = ((mins / 60) % 12) * Math.PI / 6, ma = (mins % 60) * Math.PI / 30;
  ctx.strokeStyle = '#241a10'; ctx.lineCap = 'round';
  ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(ha) * 20, cy - Math.cos(ha) * 20); ctx.stroke();
  ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(ma) * 30, cy - Math.cos(ma) * 30); ctx.stroke();
  // red arc to 23:47
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r - 5, -Math.PI / 2 + (41 * Math.PI / 30), -Math.PI / 2 + (47 * Math.PI / 30)); ctx.stroke();
  const na = 47 * Math.PI / 30;
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.sin(na) * (r - 6), cy - Math.cos(na) * (r - 6)); ctx.stroke();
  text('23:47', cx, cy + 24, 12, '#c0392b', 'center', 'Georgia,serif', 'bold');
}

function drawDoor(t) {
  const x = 1104, y = 72, w = 142, h = 308;
  fillRR(x - 7, y - 7, w + 14, h + 7, 6, '#241a10');
  if (S.doorOpen) {
    grad(x, y, w, h, [[0, '#1b2c47'], [0.75, '#3d4a63'], [1, '#57493a']]);
    // platform, lamp, train waiting
    ctx.fillStyle = '#0a101c'; ctx.fillRect(x, y + h - 92, w, 62);
    ctx.fillStyle = '#ffd98a';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + 10 + i * 33, y + h - 78, 22, 18);
    ctx.fillStyle = '#f4ead0'; ctx.beginPath(); ctx.arc(x + 112, y + 40, 13, 0, 7); ctx.fill();
    text('PLATFORM 3', x + w / 2, y + 78, 15, '#ffd98a', 'center', 'Georgia,serif', 'bold');
    text('→ LAST TRAIN', x + w / 2, y + 100, 13, '#f2e9d4', 'center', 'Georgia,serif', 'bold');
    // door swung inward
    ctx.save(); ctx.translate(x, y); ctx.transform(0.3, 0, 0, 1, 0, 0);
    grad(0, 0, w, h, [[0, '#5d4030'], [1, '#46301f']]);
    ctx.restore();
  } else {
    grad(x, y, w, h, [[0, '#63462e'], [1, '#4a3220']]);
    for (let i = 1; i < 4; i++) {
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x + i * w / 4, y); ctx.lineTo(x + i * w / 4, y + h); ctx.stroke();
    }
    fillRR(x + 18, y + 26, w - 36, 64, 5, 'rgba(0,0,0,0.18)');
    text('OFFICE', x + w / 2, y + 48, 17, '#e8d9b0', 'center', 'Georgia,serif', 'bold');
    text('STAFF ONLY', x + w / 2, y + 70, 12, '#cbb489', 'center', 'Georgia,serif', 'bold');
    // brass lock plate
    fillRR(x + w - 44, y + 168, 30, 52, 6, '#b8862e');
    ctx.fillStyle = '#241a10'; ctx.beginPath(); ctx.arc(x + w - 29, y + 188, 6, 0, 7); ctx.fill();
    ctx.fillRect(x + w - 32, y + 188, 6, 14);
    if (!S.shutterUp) {
      // steel shutter over the lower two-thirds
      const sy = y + 104;
      grad(x, sy, w, h - 104, [[0, '#5a6068'], [1, '#3d4249']]);
      ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 2;
      for (let yy = sy + 12; yy < y + h; yy += 13) {
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + w, yy); ctx.stroke();
      }
      text('SHUTTER DOWN', x + w / 2, sy + 34, 14, '#dfe6ee', 'center', 'Georgia,serif', 'bold');
      text('turn crank here', x + w / 2, sy + 54, 12, '#ffd98a', 'center', 'Georgia,serif', 'bold');
      ctx.fillStyle = '#b8862e'; ctx.beginPath(); ctx.arc(x + w / 2, sy + 92, 24, 0, 7); ctx.fill();
      ctx.fillStyle = '#241a10'; ctx.fillRect(x + w / 2 - 9, sy + 83, 18, 18);
      if (has('crank')) {
        ctx.strokeStyle = '#e8c96a'; ctx.lineWidth = 7; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x + w / 2, sy + 92); ctx.lineTo(x + w / 2, sy + 124);
        ctx.lineTo(x + w / 2 + 24, sy + 124); ctx.stroke();
      }
    } else {
      text('SHUTTER UP ✓', x + w / 2, y + 122, 13, '#7fc98a', 'center', 'Georgia,serif', 'bold');
    }
  }
  lockBadge(x - 16, y + h + 4, 3, S.doorOpen, 'DOOR');
}

function drawLamps(t) {
  for (const lx of [162, 658, 910]) {
    ctx.strokeStyle = '#1d150d'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(lx, 44); ctx.lineTo(lx, 54); ctx.stroke();
    ctx.fillStyle = '#2e5e4e';
    ctx.beginPath(); ctx.moveTo(lx - 22, 70); ctx.lineTo(lx + 22, 70); ctx.lineTo(lx + 9, 52); ctx.lineTo(lx - 9, 52); ctx.closePath(); ctx.fill();
    const flick = 0.92 + 0.08 * Math.sin(t * 7 + lx);
    const g = ctx.createRadialGradient(lx, 92, 4, lx, 92, 150);
    g.addColorStop(0, `rgba(255,205,120,${0.34 * flick})`);
    g.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, 92, 150, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe2a8'; ctx.beginPath(); ctx.arc(lx, 72, 5, 0, 7); ctx.fill();
  }
}
function drawDust(t) {
  ctx.fillStyle = 'rgba(255,230,180,0.35)';
  for (let i = 0; i < 34; i++) {
    const dx = (i * 173 + t * (4 + i % 5)) % W;
    const dy = 70 + ((i * 97 + Math.sin(t * 0.6 + i) * 14) % 300);
    ctx.fillRect(dx, dy, 2, 2);
  }
}

// ---------- chrome: top bar, message, inventory ----------
function drawChrome() {
  grad(0, 0, W, 44, [[0, '#241a10'], [1, '#1a120a']]);
  text('🧳 THE LOST PROPERTY OFFICE', 16, 22, 19, '#f2e3bb', 'left', 'Georgia,serif', 'bold');
  const obj = objective();
  fillRR(356, 7, 566, 30, 15, 'rgba(255,217,138,0.1)');
  text(obj, 639, 22.5, obj.length > 72 ? 12.5 : 14, '#ffd98a', 'center');
  // locks pips
  for (let i = 0; i < 3; i++) {
    const open = [S.cageOpen, S.safeOpen, S.doorOpen][i];
    fillRR(938 + i * 62, 8, 54, 28, 8, open ? '#2e5e34' : '#3a2c1c');
    text(`${open ? '✓' : '🔒'} ${i + 1}`, 965 + i * 62, 22.5, 15, open ? '#c9f0cf' : '#e8d9b0', 'center', 'Georgia,serif', 'bold');
  }
  // timer
  const left = Math.max(0, Math.ceil(S.timeLeft));
  const mm = String(Math.floor(left / 60)), ss = String(left % 60).padStart(2, '0');
  const urgent = left <= 60 && !S.escaped;
  fillRR(1132, 6, 132, 32, 8, urgent ? '#6e2118' : '#3a2c1c');
  text(`🚂 ${mm}:${ss}`, 1198, 22.5, 20, urgent ? '#ffb3a3' : '#ffd98a', 'center', '"Courier New",monospace', 'bold');

  // message strip
  grad(0, 408, W, 30, [[0, '#2c2013'], [1, '#241a10']]);
  text('💬 ' + S.msg, 16, 423, S.msg.length > 118 ? 13 : 14.5, '#f2e9d4', 'left');
  // inventory bar
  grad(0, 438, W, 42, [[0, '#1d150d'], [1, '#140e07']]);
  text('INVENTORY', 16, 459, 13, '#cbb489', 'left', 'Georgia,serif', 'bold');
  const slots = ['screwdriver', 'fuse', 'crank', 'brassKey'];
  slots.forEach((id, i) => {
    const x = 118 + i * 196, owned = has(id);
    const used = (id === 'fuse' && S.fuseIn);
    fillRR(x, 444, 186, 30, 8, owned ? '#3d2f1c' : 'rgba(255,255,255,0.04)');
    ctx.strokeStyle = S.selected === id ? '#ffd98a' : owned ? '#8a6a35' : 'rgba(255,255,255,0.12)';
    ctx.lineWidth = S.selected === id ? 2.5 : 1.5; rr(x, 444, 186, 30, 8); ctx.stroke();
    text(owned ? `${ITEMS[id].icon} ${ITEMS[id].name}${used ? ' (fitted)' : ''}` : '· empty ·',
      x + 93, 459.5, 14.5, owned ? '#f2e3bb' : 'rgba(255,255,255,0.28)', 'center',
      'Georgia,serif', owned ? 'bold' : '');
  });
  // buttons
  const btns = [['💡 Hint (H)', 918], ['📓 Clues (J)', 1030], [S.muted ? '🔇 (M)' : '🔊 (M)', 1142]];
  for (const [label, x] of btns) {
    fillRR(x, 444, 104, 30, 8, '#33241a');
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 1.5; rr(x, 444, 104, 30, 8); ctx.stroke();
    text(label, x + 52, 459.5, 14, '#f2e3bb', 'center', 'Georgia,serif', 'bold');
  }
}

// ---------- panels ----------
function panelBox(w, h, cx = W / 2) {
  ctx.fillStyle = 'rgba(10,7,4,0.45)'; ctx.fillRect(0, 44, W, 364);
  const sh = S.shake > 0 ? Math.sin(S.t * 60) * 6 * S.shake : 0;
  const x = cx - w / 2 + sh, y = 44 + (364 - h) / 2;
  fillRR(x, y, w, h, 14, '#2c2013');
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 2.5; rr(x, y, w, h, 14); ctx.stroke();
  return [x, y];
}
function drawDialPanel() {
  const [x, y] = panelBox(430, 300, 1015);
  text('🔒 LOCK 1 · CAGE DIAL', x + 215, y + 32, 21, '#ffd98a', 'center', 'Georgia,serif', 'bold');
  text('Three wheels. The combination hangs in plain sight.', x + 215, y + 58, 14, '#e8d9b0', 'center');
  S.dial.forEach((d, i) => {
    const wx = x + 92 + i * 96;
    fillRR(wx, y + 84, 72, 104, 12, i === S.dialSel ? '#4a3820' : '#241a10');
    ctx.strokeStyle = i === S.dialSel ? '#ffd98a' : '#8a6a35'; ctx.lineWidth = 2.5;
    rr(wx, y + 84, 72, 104, 12); ctx.stroke();
    text('▲', wx + 36, y + 102, 17, '#ffd98a', 'center');
    text(String(d), wx + 36, y + 138, 52, '#f2e3bb', 'center', '"Courier New",monospace', 'bold');
    text('▼', wx + 36, y + 172, 17, '#ffd98a', 'center');
  });
  fillRR(x + 115, y + 212, 200, 46, 10, '#7a5a1e');
  text('TRY THE LOCK', x + 215, y + 235.5, 18, '#fff3d6', 'center', 'Georgia,serif', 'bold');
  text('click ▲▼ or type digits · Esc to step back', x + 215, y + 278, 13, '#cbb489', 'center');
}
function drawKeypadPanel() {
  const [x, y] = panelBox(400, 330, 262);
  text('🔒 LOCK 2 · SAFE KEYPAD', x + 200, y + 30, 21, '#ffd98a', 'center', 'Georgia,serif', 'bold');
  text(S.boardLit ? 'The board reads: LAST TRAIN 23:47 · PLATFORM 3' : 'Four digits. The office runs on train times…',
    x + 200, y + 56, 14, '#e8d9b0', 'center');
  fillRR(x + 110, y + 72, 180, 44, 8, '#0f2a1a');
  text(S.pad.padEnd(4, '_').split('').join(' '), x + 200, y + 95, 30, '#7fe8a8', 'center', '"Courier New",monospace', 'bold');
  const keys = '123456789C0⏎';
  for (let i = 0; i < 12; i++) {
    const kx = x + 92 + (i % 3) * 76, ky = y + 128 + Math.floor(i / 3) * 44;
    const isGo = keys[i] === '⏎';
    fillRR(kx, ky, 64, 38, 8, isGo ? '#2e5e34' : '#3d2f1c');
    ctx.strokeStyle = isGo ? '#7fc98a' : '#8a6a35'; ctx.lineWidth = 1.5; rr(kx, ky, 64, 38, 8); ctx.stroke();
    text(keys[i] === 'C' ? 'CLR' : keys[i], kx + 32, ky + 19.5, isGo ? 18 : 17,
      isGo ? '#c9f0cf' : '#f2e3bb', 'center', '"Courier New",monospace', 'bold');
  }
  text('type digits · Enter to try · Esc to step back', x + 200, y + 314, 13, '#cbb489', 'center');
}
function drawJournal() {
  const [x, y] = panelBox(560, 320);
  text('📓 CLUE JOURNAL', x + 280, y + 34, 21, '#ffd98a', 'center', 'Georgia,serif', 'bold');
  const lines = S.journal.length ? S.journal : ['Nothing noted yet. Click the shelves, the board, the bench…'];
  lines.slice(-8).forEach((l, i) => text('• ' + l, x + 36, y + 76 + i * 27, 15, '#f2e9d4', 'left'));
  text('J or Esc to close', x + 280, y + 296, 13, '#cbb489', 'center');
}
function drawEnd() {
  if (S.escaped) {
    const [x, y] = panelBox(560, 268);
    text('🚂 YOU MADE THE LAST TRAIN', x + 280, y + 42, 27, '#ffd98a', 'center', 'Georgia,serif', 'bold');
    const left = Math.max(0, Math.ceil(S.timeLeft));
    const grade = left >= 180 ? 'S — platform sprint, hat still on' :
      left >= 110 ? 'A — composed, ticket ready' :
      left >= 45 ? 'B — breathless but aboard' : 'C — caught the guard’s van door';
    text(`Escaped with ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} to spare · ` +
      `${S.hints} hint${S.hints === 1 ? '' : 's'} · ${S.wrong} wrong code${S.wrong === 1 ? '' : 's'}`,
      x + 280, y + 84, 16, '#f2e9d4', 'center');
    text('Grade ' + grade, x + 280, y + 116, 19, '#7fc98a', 'center', 'Georgia,serif', 'bold');
    text('Three locks: cage dial 8-2-5 · safe keypad 2347 · shutter + brass key.', x + 280, y + 150, 14, '#e8d9b0', 'center');
    text('The cat, unimpressed, keeps the cushion. The umbrellas keep their secrets.', x + 280, y + 176, 14, '#cbb489', 'center');
    fillRR(x + 160, y + 198, 240, 44, 10, '#7a5a1e');
    text('↻  PLAY AGAIN (R)', x + 280, y + 220.5, 17, '#fff3d6', 'center', 'Georgia,serif', 'bold');
  } else if (S.failed) {
    const [x, y] = panelBox(560, 240);
    text('🌙 THE LAST TRAIN HAS GONE', x + 280, y + 44, 26, '#ffb3a3', 'center', 'Georgia,serif', 'bold');
    text(`You opened ${locksDone()} of 3 locks. The office cat offers you the bench until dawn.`,
      x + 280, y + 88, 15.5, '#f2e9d4', 'center');
    text('Bench → screwdriver → vent → fuse → board → safe. Tags 8·2·5 → cage → crank.',
      x + 280, y + 120, 14, '#e8d9b0', 'center');
    fillRR(x + 160, y + 148, 240, 44, 10, '#7a5a1e');
    text('↻  TRY THE NIGHT AGAIN (R)', x + 280, y + 170.5, 16, '#fff3d6', 'center', 'Georgia,serif', 'bold');
  }
}

function drawHover() {
  const i = S.hover >= 0 ? S.hover : S.focus;
  if (i < 0 || S.panel || S.escaped || S.failed) return;
  const s = SPOTS[i];
  ctx.strokeStyle = 'rgba(255,217,138,0.9)'; ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]); rr(s.x, s.y, s.w, s.h, 8); ctx.stroke(); ctx.setLineDash([]);
  const label = s.label();
  ctx.font = 'bold 14px Georgia,serif';
  const tw = ctx.measureText(label).width + 24;
  const lx = Math.max(6, Math.min(W - tw - 6, s.x + s.w / 2 - tw / 2));
  const ly = s.y > 120 ? s.y - 34 : s.y + s.h + 8;
  fillRR(lx, ly, tw, 26, 13, 'rgba(20,14,8,0.92)');
  ctx.strokeStyle = '#c9a24d'; ctx.lineWidth = 1.5; rr(lx, ly, tw, 26, 13); ctx.stroke();
  text(label, lx + tw / 2, ly + 13.5, 14, '#ffd98a', 'center', 'Georgia,serif', 'bold');
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawRoom();
  drawHover();
  drawChrome();
  if (S.panel === 'dial') drawDialPanel();
  else if (S.panel === 'keypad') drawKeypadPanel();
  else if (S.panel === 'journal') drawJournal();
  drawEnd();
  if (S.paused && !S.escaped && !S.failed) {
    ctx.fillStyle = 'rgba(10,7,4,0.55)'; ctx.fillRect(0, 44, W, 364);
    text('⏸ PAUSED — press P to resume', W / 2, 226, 26, '#ffd98a', 'center', 'Georgia,serif', 'bold');
  }
}

// ---------- input ----------
function pos(e) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
}
const inRect = (px, py, x, y, w, h) => px >= x && px <= x + w && py >= y && py <= y + h;

cv.addEventListener('mousemove', (e) => {
  const [px, py] = pos(e);
  S.hover = SPOTS.findIndex((s) => inRect(px, py, s.x, s.y, s.w, s.h));
});
cv.addEventListener('click', (e) => {
  cv.focus();
  const [px, py] = pos(e);
  if (S.escaped || S.failed) {
    if (inRect(px, py, 520, S.escaped ? 290 : 254, 240, 44)) restart();
    return;
  }
  // inventory + buttons
  const slots = ['screwdriver', 'fuse', 'crank', 'brassKey'];
  for (let i = 0; i < 4; i++) {
    if (inRect(px, py, 118 + i * 196, 444, 186, 30) && has(slots[i])) {
      S.selected = S.selected === slots[i] ? null : slots[i]; sfx.click();
      if (S.selected) say(`${ITEMS[slots[i]].icon} ${ITEMS[slots[i]].name} in hand. Now click where it belongs.`);
      return;
    }
  }
  if (inRect(px, py, 918, 444, 104, 30)) { useHint(); return; }
  if (inRect(px, py, 1030, 444, 104, 30)) { S.panel = S.panel === 'journal' ? null : 'journal'; sfx.click(); return; }
  if (inRect(px, py, 1142, 444, 104, 30)) { S.muted = !S.muted; say(S.muted ? 'Sound off.' : 'Sound on.'); return; }

  if (S.panel === 'dial') {
    const x = 1015 - 215, y = 44 + (364 - 300) / 2;
    S.dial.forEach((d, i) => {
      const wx = x + 92 + i * 96;
      if (inRect(px, py, wx, y + 84, 72, 44)) { S.dial[i] = (d + 1) % 10; S.dialSel = i; sfx.beep(); }
      else if (inRect(px, py, wx, y + 144, 72, 44)) { S.dial[i] = (d + 9) % 10; S.dialSel = i; sfx.beep(); }
    });
    if (inRect(px, py, x + 115, y + 212, 200, 46)) dialTry();
    return;
  }
  if (S.panel === 'keypad') {
    const x = 262 - 200, y = 44 + (364 - 330) / 2;
    const keys = '123456789C0⏎';
    for (let i = 0; i < 12; i++) {
      const kx = x + 92 + (i % 3) * 76, ky = y + 128 + Math.floor(i / 3) * 44;
      if (inRect(px, py, kx, ky, 64, 38)) padKey(keys[i]);
    }
    return;
  }
  if (S.panel) { S.panel = null; return; }
  const spot = SPOTS.find((s) => inRect(px, py, s.x, s.y, s.w, s.h));
  if (spot) activate(spot.id);
});
function padKey(k) {
  if (k === 'C') { S.pad = ''; sfx.click(); }
  else if (k === '⏎') { if (S.pad.length === 4) padTry(); else { sfx.wrong(); say('Four digits first — the display is waiting.'); } }
  else if (S.pad.length < 4) { S.pad += k; sfx.beep(); if (S.pad.length === 4) padTry(); }
}
function restart() {
  const muted = S.muted;
  S = freshState(); S.muted = muted; S.started = true;
  say('Locked in again. Bench, vent, board, tags — you know the room now. Six minutes.');
}

window.addEventListener('keydown', (e) => {
  const k = e.key;
  if (k === 'r' || k === 'R') { restart(); return; }
  if (k === 'm' || k === 'M') { S.muted = !S.muted; return; }
  if (S.escaped || S.failed) return;
  if (k === 'p' || k === 'P') { S.paused = !S.paused; return; }
  if (k === 'h' || k === 'H') { useHint(); return; }
  if (k === 'j' || k === 'J') { S.panel = S.panel === 'journal' ? null : 'journal'; return; }
  if (k === 'Escape') { S.panel = null; return; }
  if (S.panel === 'keypad') {
    if (/^[0-9]$/.test(k)) padKey(k);
    else if (k === 'Backspace') S.pad = S.pad.slice(0, -1);
    else if (k === 'Enter') padKey('⏎');
    return;
  }
  if (S.panel === 'dial') {
    if (/^[0-9]$/.test(k)) { S.dial[S.dialSel] = Number(k); S.dialSel = Math.min(2, S.dialSel + 1); sfx.beep(); }
    else if (k === 'ArrowLeft') S.dialSel = Math.max(0, S.dialSel - 1);
    else if (k === 'ArrowRight') S.dialSel = Math.min(2, S.dialSel + 1);
    else if (k === 'ArrowUp') { S.dial[S.dialSel] = (S.dial[S.dialSel] + 1) % 10; sfx.beep(); }
    else if (k === 'ArrowDown') { S.dial[S.dialSel] = (S.dial[S.dialSel] + 9) % 10; sfx.beep(); }
    else if (k === 'Enter') dialTry();
    e.preventDefault(); return;
  }
  if (S.panel) return;
  if (k === 'Tab' || k.startsWith('Arrow')) {
    e.preventDefault();
    const dir = (k === 'ArrowLeft' || k === 'ArrowUp' || (k === 'Tab' && e.shiftKey)) ? -1 : 1;
    S.focus = (S.focus + dir + SPOTS.length) % SPOTS.length;
    S.hover = -1;
  } else if (k === 'Enter' || k === ' ') {
    e.preventDefault();
    if (S.focus >= 0) activate(SPOTS[S.focus].id);
  }
});

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) {
    S.t += dt;
    if (S.shake > 0) S.shake -= dt;
    if (S.started && !S.paused && !S.escaped && !S.failed) {
      S.timeLeft -= dt;
      if (S.timeLeft <= 0) {
        S.timeLeft = 0; S.failed = true; S.panel = null; sfx.wrong();
        say('23:47. A whistle, a sigh of steam — and the last train leaves without you.');
      }
    }
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
cv.focus();
