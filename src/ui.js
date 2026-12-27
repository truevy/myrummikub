// Rendering, drag and drop, and the turn loop.
(function () {
  const { Game, COLS, MAX_COLS, RACK_COLS, FIRST_MELD_POINTS } = RK;
  const $ = (s) => document.querySelector(s);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const AI_NAMES = [
    'Nina', 'Sara', 'Jackie', 'Christina', 'Alex', 'Enis', 'Mark', 'Layla',
    'Zac', 'Hannah', 'Bilbo', 'Emily', 'Kookie', 'Abigail', 'Adrian', 'Aiden',
    'Alba', 'Albert', 'Alma', 'Amara', 'Amelia', 'Andre', 'Angus', 'Anika',
    'Anton', 'Archie', 'Aria', 'Arlo', 'Astrid', 'Atlas', 'Aubrey', 'Ava',
    'Barnaby', 'Beatrice', 'Beck', 'Benji', 'Bernie', 'Bianca', 'Birdie', 'Blair',
    'Bram', 'Brielle', 'Bruno', 'Callum', 'Camila', 'Caspar', 'Cecil', 'Cedric',
    'Celia', 'Chandra', 'Chester', 'Chloe', 'Clara', 'Clementine', 'Cleo', 'Colm',
    'Cora', 'Cosmo', 'Dahlia', 'Dante', 'Darcy', 'Delphine', 'Dexter', 'Diego',
    'Dina', 'Dmitri', 'Dora', 'Dougal', 'Dylan', 'Edie', 'Eden', 'Edison',
    'Eleanor', 'Elias', 'Elio', 'Eliza', 'Ella', 'Elmer', 'Eloise', 'Elsa',
    'Emeric', 'Enzo', 'Esme', 'Ethan', 'Eugene', 'Eva', 'Evander', 'Fable',
    'Felix', 'Fern', 'Finn', 'Fiona', 'Flora', 'Florian', 'Frances', 'Francis',
    'Freya', 'Fritz', 'Gabriel', 'Gemma', 'Genevieve', 'George', 'Gia', 'Gideon',
    'Gilda', 'Gina', 'Gus', 'Gwen', 'Hallie', 'Hamish', 'Harper', 'Hazel',
    'Heidi', 'Henri', 'Hettie', 'Hugo', 'Ida', 'Igor', 'Imogen', 'Ines',
    'Iris', 'Isaac', 'Isla', 'Ivan', 'Ivy', 'Jada', 'Jasper', 'Javier',
    'Jenna', 'Jesse', 'Joaquin', 'Jonas', 'Josie', 'Juniper', 'Kai', 'Kara',
    'Kasper', 'Keiko', 'Kelvin', 'Kira', 'Kit', 'Lars', 'Lena', 'Leo',
    'Leona', 'Lila', 'Linus', 'Lola', 'Lucas', 'Luna', 'Mabel', 'Magnus',
    'Maeve', 'Malia', 'Marcel', 'Margot', 'Marlow', 'Mateo', 'Maya', 'Mei',
    'Miles', 'Milo', 'Mina', 'Mira', 'Moss', 'Murphy', 'Nadia', 'Nell',
    'Niko', 'Nora', 'Oakley', 'Olive', 'Oona', 'Orla', 'Oscar', 'Otis',
    'Paloma', 'Pascal', 'Penny', 'Petra', 'Phoebe', 'Pippa', 'Quinn', 'Rafa',
    'Rhys', 'Rosa', 'Rowan', 'Ruby', 'Rufus', 'Sabine', 'Salem', 'Sasha',
    'Silas', 'Soren', 'Stella', 'Tabitha', 'Talia', 'Tariq', 'Tess', 'Theo',
    'Thea', 'Tilda', 'Tobias', 'Uma', 'Ulysses', 'Vera', 'Viggo', 'Vivian',
    'Wilder', 'Willa', 'Winnie', 'Xavier', 'Yara', 'Yusuf', 'Zelda', 'Zora',
  ];
  const AI_FACES = ['🤖', '👾', '🦊', '🐙'];
  const HUMAN_FACES = ['😀', '😎', '🤠', '🧐'];
  const FACE_CHOICES = ['😀', '😎', '🤠', '🧐', '🥸', '🤓', '😺', '🦄', '🐻', '🐸', '🦁', '🐼', '🐨', '🦉', '🌞', '🌈', '🍀', '🎩', '👑', '🚀'];
  const PLAYER_COLORS = ['#ffd166', '#4cc9f0', '#ff8fa3', '#95d5b2'];
  // How often a player has made the first meld by turn 1, 2 and 3 (per cent),
  // from 40,000 simulated hands: scripts/meld-odds.js
  const FIRST_MELD_ODDS = [50, 57, 64];
  const RACK_PAD_X = 10;
  const RACK_PAD_Y = 8;
  const RACK_LIFT = 82; // extra room under the rack (see #bottom in the stylesheet)
  // A finger hides what it touches and has no hover; a phone held sideways is
  // also very short. Both change the layout.
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const isCompact = () => window.innerHeight < 560;
  // a tablet held upright, or a narrow window: wide enough for the table, but
  // not for the buttons beside the rack or the panels beside the table
  const isNarrow = () => !isCompact() && window.innerWidth < 1000;
  // A tablet on its side, or a middling window: when the top bar cannot hold
  // every player beside the tools, the tools go into the menu and the panels
  // become drawers. Once that has been found to be needed it stays, until
  // the window or the players change: measuring it means laying the page out
  // without the drawers, and doing that on every redraw made the move log
  // slide into view for a moment (most of all while dragging).
  let squeezed = false;
  const applyFormFactor = (remeasure) => {
    const body = document.body.classList;
    body.toggle('compact', isCompact());
    body.toggle('narrow', isNarrow());
    body.toggle('touch', isTouch);
    const small = isCompact() || isNarrow();
    if (small) squeezed = false;
    if (remeasure === true) squeezed = false;
    if (small || squeezed) return body.add('drawers');
    // measured with the panels beside the table, and without animating them
    body.add('measuring');
    body.remove('drawers');
    squeezed = [...document.querySelectorAll('#players .player')].some((p) => p.scrollWidth > p.clientWidth + 1);
    body.toggle('drawers', squeezed);
    void document.body.offsetWidth;
    body.remove('measuring');
  };
  applyFormFactor(true);
  window.addEventListener('resize', () => applyFormFactor(true));
  // A phone reports its size in steps while it turns, and after the keyboard
  // goes away; the layout is done once more when things have settled.
  const settleLayout = () => {
    for (const ms of [120, 450]) {
      setTimeout(() => {
        applyFormFactor(true);
        if (game) renderInstant();
      }, ms);
    }
  };
  window.addEventListener('orientationchange', settleLayout);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', settleLayout);
  window.addEventListener('pageshow', settleLayout);

  const layer = $('#tiles');
  const overlay = $('#overlay');
  const boardEl = $('#board');
  const rackEl = $('#rack');

  let game = null;
  let config = null;
  let view = null; // index of the player whose rack is shown
  let busy = true; // true while the human may not act
  let paused = false;
  let thinking = -1;
  let statusOverride = null;
  let turnToken = 0; // bumped on every new game to stop stale async loops
  let drag = null;
  // The table's zoom: many small steps from "every row in view" up to three
  // times the width. The chosen tile size is remembered on this device, so
  // the table does not shrink as rows are added.
  let zoomSizes = [50];
  let activeTile = null; // a tapped tile: its group shows the handle to move it by
  const lastSort = new Map(); // `${game id}/${seat}` → the sort button last tapped once
  let cw = 50; // a cell of the rack
  let ch = 66;
  let bw = 50; // a cell of the table, which can be zoomed on its own
  let bh = 66;
  let rects = {};
  const tileEls = new Map();
  const tileById = new Map();
  let dropmark = null;
  let hintIds = new Set();
  let scene = null; // a replayed board shown instead of the live one
  let replayToken = 0;
  let pausedBeforeReplay = false;

  // ---- settings ------------------------------------------------------------

  const P = RK.profiles;
  const C = RK.cloud;
  const L = RK.lobby;
  const SY = RK.sync;
  const LEGACY_SETTINGS_KEY = 'lyndas-rummikub-settings';
  const TURN_SOUNDS = {
    chime: 'Soft chime',
    wood: 'Wood knock',
    marimba: 'Marimba',
    zing: 'Low zing',
  };
  const ASSIST = {
    off: 'Off — no help until I click Hint',
    any: 'Tell me whether I have a move',
    count: 'Tell me how many tiles I could play',
    out: 'Tell me whether I can go out this turn',
    hint: 'Show me the full hint every turn',
  };
  // how long the computer players take over a move, against the normal pace
  const AI_SPEEDS = [
    [1.7, 'Slow'],
    [1, 'Normal'],
    [0.35, 'Fast'],
  ];
  const AUTO_SORT_KEEP = 30; // games whose auto-sort choice is remembered
  const DEFAULT_CHEER = 'Rummi Time!';
  const OLD_DEFAULT_CHEER = 'Scrabalicious!'; // what earlier versions saved when nothing was typed
  const settings = {
    sound: 'chime',
    volume: 0.7,
    mute: false,
    assist: 'off',
    celebrateTiles: 8,
    celebrateText: DEFAULT_CHEER,
    currentGame: null, // the online game this computer is part of, for rejoining after a restart
    hostedGames: [], // online games started here, so they can be tidied away later
    registerSkipped: false, // asked to register once and chose to wait
    hintsUsed: {}, // gid → { seat: hints used }, so that reloading a game does not give hints back
    autoSort: {}, // gid → { seat: 'runs' | 'groups' }: racks kept sorted in that game, also after switching away and back
    parked: null, // a local game set aside while an online game is played
    logOpen: false, // the move log beside the table: folded away unless opened
    endAtFirstOut: false, // new games end when the first player has used all their tiles
    boardTile: 0, // the table's tile width chosen with the zoom buttons; 0: the default for this screen
    allowSleep: false, // iPhone and iPad: the screen may lock by itself while the game is open
    appleNever: false, // the offer at the start to tie an Apple ID to the account was turned down for good
    reviewAskedAt: 0, // when Apple's rating prompt was last asked for
    aiSpeed: 1, // how long the computer players take over a move: 1.7 slow, 1 normal, 0.35 fast
  };

  // In the app, settings and profiles are JSON files in the app's data folder.
  // In a plain browser they fall back to local storage.
  const store = {
    async read(name) {
      try {
        if (window.rkStore) return await window.rkStore.read(name);
        return JSON.parse(localStorage.getItem('lyndas-rummikub-' + name));
      } catch (err) {
        return null;
      }
    },
    async write(name, data) {
      try {
        if (window.rkStore) await window.rkStore.write(name, data);
        else localStorage.setItem('lyndas-rummikub-' + name, JSON.stringify(data));
      } catch (err) {
        toast('Could not save ' + name + ': ' + err.message);
      }
    },
  };

  function applySettings(saved) {
    if (!saved || typeof saved !== 'object') return;
    if (TURN_SOUNDS[saved.sound]) settings.sound = saved.sound;
    if (typeof saved.volume === 'number' && saved.volume >= 0 && saved.volume <= 1) settings.volume = saved.volume;
    if (typeof saved.mute === 'boolean') settings.mute = saved.mute;
    if (ASSIST[saved.assist]) settings.assist = saved.assist;
    if (Number.isInteger(saved.celebrateTiles) && saved.celebrateTiles >= 2 && saved.celebrateTiles <= 30) settings.celebrateTiles = saved.celebrateTiles;
    // a saved old default is not a choice: it becomes the new default
    if (typeof saved.celebrateText === 'string' && saved.celebrateText.trim() && saved.celebrateText.trim() !== OLD_DEFAULT_CHEER) settings.celebrateText = saved.celebrateText.trim().slice(0, 30);
    if (RK.lobby.isId(saved.currentGame)) settings.currentGame = saved.currentGame;
    if (Array.isArray(saved.hostedGames)) settings.hostedGames = saved.hostedGames.filter(RK.lobby.isId).slice(-20);
    if (saved.hintsUsed && typeof saved.hintsUsed === 'object') {
      for (const gid of Object.keys(saved.hintsUsed).filter(RK.lobby.isId).slice(-20)) {
        const seats = saved.hintsUsed[gid];
        if (seats && typeof seats === 'object') settings.hintsUsed[gid] = Object.fromEntries(Object.entries(seats).filter(([k, v]) => /^[0-3]$/.test(k) && Number.isInteger(v) && v >= 0 && v <= 999));
      }
    }
    if (saved.autoSort && typeof saved.autoSort === 'object') {
      for (const gid of Object.keys(saved.autoSort).filter(RK.lobby.isId).slice(-AUTO_SORT_KEEP)) {
        const seats = saved.autoSort[gid];
        if (!seats || typeof seats !== 'object') continue;
        const ok = Object.fromEntries(Object.entries(seats).filter(([k, v]) => /^[0-3]$/.test(k) && (v === 'runs' || v === 'groups')));
        if (Object.keys(ok).length) settings.autoSort[gid] = ok;
      }
    }
    if (saved.parked && typeof saved.parked.json === 'string' && Array.isArray(saved.parked.players)) settings.parked = saved.parked;
    settings.registerSkipped = saved.registerSkipped === true;
    settings.logOpen = saved.logOpen === true;
    settings.endAtFirstOut = saved.endAtFirstOut === true;
    settings.allowSleep = saved.allowSleep === true;
    settings.appleNever = saved.appleNever === true;
    settings.reviewAskedAt = Number(saved.reviewAskedAt) || 0;
    if (AI_SPEEDS.some(([v]) => v === saved.aiSpeed)) settings.aiSpeed = saved.aiSpeed;
    settings.boardTile = Number.isInteger(saved.boardTile) && saved.boardTile >= 16 && saved.boardTile <= 150 ? saved.boardTile : 0;
  }
  const saveSettings = () => store.write('settings', settings);

  // Auto-sort belongs to one game: each game remembers its own choice per
  // seat, so switching between games puts every rack back the way it was kept.
  const autoSortOf = (seat) => (game && seat !== null && seat >= 0 && (settings.autoSort[game.id] || {})[seat]) || null;
  function setAutoSort(seat, mode) {
    const seats = { ...(settings.autoSort[game.id] || {}) };
    if (mode) seats[seat] = mode;
    else delete seats[seat];
    delete settings.autoSort[game.id]; // re-added last, so the most recently used games are kept
    if (Object.keys(seats).length) settings.autoSort[game.id] = seats;
    for (const gid of Object.keys(settings.autoSort).slice(0, -AUTO_SORT_KEEP)) delete settings.autoSort[gid];
    saveSettings();
  }
  // Sorts again every rack on this computer that is kept sorted in this game.
  function applyAutoSort() {
    if (!game || game.over) return;
    game.players.forEach((p, i) => {
      const mode = autoSortOf(i);
      if (mode && !p.isAI && !(config && config.players[i] && config.players[i].remote)) game.sortRack(p, mode);
    });
  }

  // On an iPhone or iPad the screen stays on while the game is open, unless the
  // player allows it to sleep. Asked again on coming back, as iOS can forget.
  const applyAwake = () => {
    if (window.rkAwake) window.rkAwake.set(!settings.allowSleep).catch(() => {});
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyAwake();
  });

  let db = P.emptyDb(); // registered players and the ledger of finished games
  // 3.0 keeps its players in a store of its own: nobody from an earlier version carries over
  const PROFILES_STORE = 'profiles3';
  const saveDb = () => store.write(PROFILES_STORE, db);

  // ---- sound ---------------------------------------------------------------

  let audio = null;
  window.addEventListener('pointerdown', () => audio && audio.state === 'suspended' && audio.resume(), true);
  let master = null;
  function out() {
    audio = audio || new AudioContext();
    if (!master) {
      master = audio.createGain();
      master.connect(audio.destination);
    }
    master.gain.value = settings.mute ? 0 : settings.volume * settings.volume;
    return master;
  }
  const soundOn = () => !settings.mute && settings.volume > 0;

  function tone(from, to, dur, vol, delay = 0, type = 'triangle') {
    if (!soundOn()) return;
    try {
      const dest = out();
      const t = audio.currentTime + delay;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = type;
      o.frequency.setValueAtTime(from, t);
      o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (err) {
      /* audio is optional */
    }
  }
  // a sustained note with a soft attack, for chords
  function pad(freq, dur, vol, delay = 0, type = 'sine') {
    if (!soundOn()) return;
    try {
      const dest = out();
      const t = audio.currentTime + delay;
      const g = audio.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.12);
      g.gain.setValueAtTime(vol, t + dur * 0.6);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      g.connect(dest);
      for (const detune of [-4, 4]) {
        const o = audio.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        o.detune.value = detune;
        o.connect(g);
        o.start(t);
        o.stop(t + dur + 0.05);
      }
    } catch (err) {
      /* audio is optional */
    }
  }

  const clack = (n = 1) => {
    for (let i = 0; i < Math.min(n, 6); i++) tone(950, 200, 0.07, 0.16, i * 0.07);
  };

  // The four end-of-turn sounds, all pitched around the middle of the keyboard.
  const turnSounds = {
    chime: () => {
      tone(523, 523, 0.35, 0.16, 0, 'sine');
      tone(659, 659, 0.55, 0.14, 0.16, 'sine');
      tone(1046, 1046, 0.4, 0.04, 0.16, 'sine');
    },
    wood: () => {
      for (const d of [0, 0.19]) {
        tone(190, 60, 0.14, 0.7, d, 'sine');
        tone(700, 250, 0.03, 0.1, d, 'square');
      }
    },
    marimba: () => {
      [392, 330, 262].forEach((f, i) => {
        tone(f, f * 0.995, 0.28, 0.2, i * 0.11, 'triangle');
        tone(f * 4, f * 4, 0.05, 0.05, i * 0.11, 'sine');
      });
    },
    zing: () => {
      tone(220, 880, 0.18, 0.18, 0, 'sine');
      [659, 830, 988].forEach((f, i) => tone(f, f * 1.005, 0.45 - i * 0.05, 0.1, 0.15 + i * 0.03, 'sine'));
    },
  };
  const turnSound = () => (turnSounds[settings.sound] || turnSounds.chime)();

  // a small two-syllable cheer: a sung "wa" sliding up into a long "hoo"
  function wahoo(delay = 0) {
    if (!soundOn()) return;
    try {
      const dest = out();
      const t = audio.currentTime + delay;
      const o = audio.createOscillator();
      const vib = audio.createOscillator();
      const vibGain = audio.createGain();
      const f = audio.createBiquadFilter();
      const g = audio.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(300, t);
      o.frequency.exponentialRampToValueAtTime(460, t + 0.16);
      o.frequency.setValueAtTime(560, t + 0.24);
      o.frequency.exponentialRampToValueAtTime(880, t + 0.42);
      o.frequency.exponentialRampToValueAtTime(760, t + 0.85);
      vib.frequency.value = 7;
      vibGain.gain.setValueAtTime(0, t);
      vibGain.gain.setValueAtTime(14, t + 0.45);
      vib.connect(vibGain).connect(o.frequency);
      f.type = 'bandpass';
      f.Q.value = 3;
      f.frequency.setValueAtTime(600, t);
      f.frequency.exponentialRampToValueAtTime(1300, t + 0.16);
      f.frequency.setValueAtTime(900, t + 0.24);
      f.frequency.exponentialRampToValueAtTime(420, t + 0.5);
      g.gain.setValueAtTime(0.001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.08, t + 0.21);
      g.gain.exponentialRampToValueAtTime(0.6, t + 0.3);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(f).connect(g).connect(dest);
      o.start(t);
      vib.start(t);
      o.stop(t + 0.95);
      vib.stop(t + 0.95);
    } catch (err) {
      /* audio is optional */
    }
  }

  // a quick glittering run for a big turn
  const celebration = () => {
    [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, f * 1.01, 0.35, 0.12, i * 0.07, 'triangle'));
    [1046, 1318, 1568].forEach((f, i) => pad(f, 1.1, 0.06, 0.45 + i * 0.05));
  };

  // a stately, unhurried cadence for the winner: four slow chords that
  // settle on a warm final major chord
  const victory = () => {
    const chords = [
      [262, 330, 392, 523],
      [349, 440, 523, 698],
      [392, 494, 587, 784],
      [262, 330, 392, 523, 659],
    ];
    chords.forEach((chord, i) => {
      const last = i === chords.length - 1;
      chord.forEach((f, k) => pad(f, last ? 2.6 : 0.85, last ? 0.1 : 0.08, i * 0.75 + k * 0.01, k === 0 ? 'triangle' : 'sine'));
    });
  };

  // ---- helpers -------------------------------------------------------------

  const humans = () => config.players.filter((p) => !p.isAI && !p.remote).length; // people at this computer
  // "You" reads right only when exactly one person plays from this computer
  const isMe = (i) => humans() === 1 && !config.players[i].isAI && !config.players[i].remote;
  const current = () => game.players[game.current];
  const humanTurn = () => game && !game.over && !busy && !scene && view === game.current && !current().isAI;
  const boardNow = () => (scene ? scene.board : game.board);
  const rowsNow = () => (scene ? scene.rows : game.rows);
  const LEVEL_DOTS = (lvl) => '●'.repeat(lvl) + '○'.repeat(5 - lvl);
  const levelName = (lvl) => (RK.LEVELS[lvl] ? RK.LEVELS[lvl].name : '');
  // a player's picture: their photo if they have one, otherwise their emoji
  const avatarHtml = (p) => (p.photo && P.isPhoto(p.photo) ? `<img class="photo" src="${p.photo}" alt="">` : p.face);
  const face = (i) => avatarHtml(config.players[i]);
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  // Games against the computer or on one device, and games played online,
  // are counted apart.
  function statsLine(profileId) {
    const part = (label, st) => (st.games ? `${label}: ${plural(st.games, 'game')} · ${plural(st.wins, 'win')} · best move ${plural(st.bestMove, 'tile')}` : `${label}: no finished games yet`);
    const kinds = [['Single player', 'single'], ['Same computer', 'local'], ['Multiplayer', 'multi']];
    const stats = kinds.map(([label, mode]) => [label, P.statsFor(db, profileId, mode)]);
    if (stats.every(([, st]) => !st.games)) return 'No finished games yet';
    return stats.map(([label, st]) => part(label, st)).join('  |  ');
  }
  const statsHtml = (profileId) => statsLine(profileId).split('  |  ').map(esc).join('<br>');
  const key0 = (key) => key[0];
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  async function wait(ms) {
    const end = Date.now() + ms * (isOnline() ? 1 : settings.aiSpeed); // an online game runs at one pace for everyone
    while (Date.now() < end || paused) await sleep(40);
  }

  let toastTimer = 0;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  // Every tile is a picture in src/tiles: green-07.png, joker.png and so on. A
  // joker that stands for a tile has the picture without the word JOKER, which
  // leaves room for the number (see docs/tiles.md).
  const tileArt = (t, stands) =>
    `src/tiles/${t.joker ? (stands ? 'joker-on-table' : 'joker') : `${RK.COLOR_NAMES[t.color]}-${String(t.value).padStart(2, '0')}`}.png`;

  // Loaded once at the start, so that no tile appears without its picture.
  const tilePictures = [];
  function loadTilePictures() {
    const all = [{ joker: true }];
    for (let color = 0; color < 4; color++) for (let value = 1; value <= 13; value++) all.push({ color, value });
    for (const src of [...all.map((t) => tileArt(t)), tileArt({ joker: true }, true)]) {
      const img = new Image();
      img.src = src;
      tilePictures.push(img);
    }
  }

  function miniTile(t, small, extra = '') {
    const cls = t.joker ? 'joker' : 'c' + t.color;
    const stands = t.joker && t.rep ? `<i class="jv ${t.rep.colors.length === 1 ? 'c' + t.rep.colors[0] : 'multi'}">${t.rep.value}</i>` : '';
    return `<span class="mini ${cls}${small ? ' small' : ''} ${extra}" style="background-image:url(${tileArt(t, stands)})"><span class="n">${t.joker ? '😛' : t.value}</span>${stands}</span>`;
  }

  const clock = (ms) => (ms ? new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '');
  const ordinal = (n) => ['', '1st', '2nd', '3rd', '4th'][n];
  const medal = (n) => ['', '🥇', '🥈', '🥉', '🎗️'][n];

  function clearHint() {
    hintIds = new Set();
    $('#hintbox').classList.remove('show');
  }

  function showHint() {
    const hint = game.hint();
    const box = $('#hintbox');
    if (hint.type === 'draw') {
      hintIds = new Set();
      const what = game.pool.length ? 'draw a tile' : 'pass';
      const why = game.turn.startMelded ? 'None of your tiles fit on the table' : `You cannot reach ${FIRST_MELD_POINTS} points yet`;
      box.innerHTML = `<div class="title">💡 ${why} — ${what}.</div>`;
    } else {
      hintIds = new Set(hint.played.map((t) => t.id));
      const n = hint.played.length;
      const sets = hint.sets
        .map((tiles) => `<div class="hint-set">${tiles.map((t) => miniTile(t, false, hintIds.has(t.id) ? 'mine' : '')).join('')}</div>`)
        .join('');
      const note = game.placedTiles().length
        ? '<div class="note">Counted from the start of your turn — solving takes back the tiles you have placed.</div>'
        : '';
      box.innerHTML = `<div class="title">💡 You can play ${n} tile${n === 1 ? '' : 's'}. Build ${hint.sets.length === 1 ? 'this set' : 'these sets'}:</div>
        <div class="hint-sets">${sets}</div>${note}
        <div class="hint-actions">
          <button class="btn solve" id="hint-solve">Play tiles</button>
          <button class="btn primary" id="hint-finish">Play tiles and end turn</button>
          <button class="btn ghost" id="hint-close">Close</button>
        </div>`;
    }
    if (!$('#hint-close')) {
      box.innerHTML += '<div class="hint-actions"><button class="btn ghost" id="hint-close">Close</button></div>';
    }
    $('#hint-close').onclick = () => box.classList.remove('show');
    if ($('#hint-solve')) {
      const play = (finish) => () => {
        if (!humanTurn()) return;
        const res = game.applyHint();
        clearHint();
        if (res.ok) clack(res.count);
        if (res.ok && finish && game.endTurn().ok) return afterHumanAction();
        if (res.ok) toast(`${res.count} tile${res.count === 1 ? '' : 's'} played for you — end your turn when you are ready.`);
        render({ stagger: true });
      };
      $('#hint-solve').onclick = play(false);
      $('#hint-finish').onclick = play(true);
    }
    box.classList.add('show');
    render();
  }

  // ---- layout and rendering ------------------------------------------------

  // On a Mac the rack always shows every row it has (two at least). On a
  // phone or tablet it shows only the rows that hold tiles, so a single row
  // of tiles leaves the table more room; it grows and shrinks as they do.
  function viewRackRows() {
    if (view === null) return isTouch ? 1 : 2;
    const rack = game.players[view].rack;
    if (!isTouch) return rack.length / RACK_COLS;
    let last = -1;
    for (let i = rack.length - 1; i >= 0 && last < 0; i--) if (rack[i]) last = i;
    return Math.max(1, Math.floor(last / RACK_COLS) + 1);
  }

  // How many cells wide to make a new table, so that tiles stay a comfortable
  // size (about 23px on a phone, 34px on a big screen) while the whole table
  // fits the width. Never narrower than the classic 22.
  function chooseCols() {
    // a tablet is held close and touched with fingers: bigger tiles, so fewer columns
    const target = isCompact() ? 23 : isTouch ? (isNarrow() ? 36 : 42) : isNarrow() ? 30 : 34;
    // a phone keeps the table clear of the camera island (the table's own margins)
    const wrap = getComputedStyle($('#table-wrap'));
    const margins = isCompact() ? (parseFloat(wrap.paddingLeft) || 0) + (parseFloat(wrap.paddingRight) || 0) : 40;
    const usable = window.innerWidth - margins;
    return Math.max(COLS, Math.min(MAX_COLS, Math.round(usable / target)));
  }

  function layout() {
    applyFormFactor();
    const stage = $('#stage').getBoundingClientRect();
    const W = stage.width;
    const H = window.innerHeight;
    const rackRows = viewRackRows();
    const compact = isCompact();
    const narrow = isNarrow();
    // room taken by everything that is not tiles: the bars, the margins, and
    // the space under the rack (an inch on a desktop, the safe area on a phone)
    const under = parseFloat(getComputedStyle($('#bottom')).paddingBottom) || 0;
    const chrome = (compact ? 96 : 190 + RACK_LIFT - 96) + under + (narrow ? 52 : 0); // narrow: the buttons sit under the rack
    const side = compact ? 101 : narrow ? 0 : 166;
    // on a phone the rack and the table have their own side margins (see the stylesheet)
    const padX = (el) => {
      const cs = getComputedStyle(el);
      return (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    };
    const byHeight = ((H - chrome) / (rowsNow() + rackRows)) * 0.76;
    const byBoard = (W - (compact ? padX($('#table-wrap')) : 40)) / game.cols;
    const byRack = (W - 2 * side - (compact ? padX($('#bottom')) + 12 : 52)) / RACK_COLS;
    const size = (v) => Math.max(16, Math.min(64, Math.floor(v)));
    // The rack and the table have their own tile sizes. On a phone the rack is
    // as large as the width allows (within a third of the height) and the
    // table fills the width and scrolls; elsewhere everything fits at once.
    let whole; // the table size at which every row is in view
    if (compact) {
      cw = size(Math.min(byRack, ((H * 0.34) / rackRows) * 0.76));
      const room = H - $('#topbar').offsetHeight - 22 - (Math.round(cw / 0.76) * rackRows + 10) - under - 34; // 34: the table's own padding too
      whole = size(Math.min(byBoard, (room / rowsNow()) * 0.76));
    } else {
      whole = cw = size(Math.min(byHeight, byBoard, byRack));
    }
    ch = Math.round(cw / 0.76);
    // zoom sizes: from the whole table in view, in small steps, up to three
    // times the width; the full width is always one of them
    const wide = size(byBoard);
    const top = Math.min(150, wide * 3);
    zoomSizes = [whole];
    for (let v = whole; v < top && zoomSizes.length < 16; ) {
      v = Math.max(v + 2, Math.round(v * 1.14));
      if (v > wide && zoomSizes[zoomSizes.length - 1] < wide) zoomSizes.push(wide);
      zoomSizes.push(Math.min(v, top));
    }
    zoomSizes = [...new Set(zoomSizes)].sort((a, b) => a - b);
    // the size chosen on this device, else the full width on a phone and the whole table elsewhere
    const want = settings.boardTile || (compact ? wide : whole);
    let step = 0;
    zoomSizes.forEach((v, i) => Math.abs(v - want) < Math.abs(zoomSizes[step] - want) && (step = i));
    bw = zoomSizes[step];
    bh = Math.round(bw / 0.76);
    const root = document.documentElement.style;
    root.setProperty('--cw', cw + 'px');
    root.setProperty('--ch', ch + 'px');
    root.setProperty('--bw', bw + 'px');
    root.setProperty('--bh', bh + 'px');
    root.setProperty('--cols', game.cols);
    root.setProperty('--rows', rowsNow());
    root.setProperty('--rack-rows', rackRows);
    const wrap = $('#table-wrap').getBoundingClientRect();
    $('#zoom-out').disabled = step === 0;
    $('#zoom-in').disabled = step === zoomSizes.length - 1;
    $('#zoom')._step = step;
    rects = {
      wrap,
      board: boardEl.getBoundingClientRect(),
      rack: rackEl.getBoundingClientRect(),
      pool: $('#pool .pool-stack').getBoundingClientRect(),
      panels: game.players.map((_, i) => $('#panel-' + i).getBoundingClientRect()),
    };
    // the zoom buttons sit in the lower right corner of the table
    $('#zoom').style.left = Math.min(rects.board.right, wrap.right) - stage.left - 84 + 'px';
    $('#zoom').style.top = Math.min(rects.board.bottom, wrap.bottom) - stage.top - 42 + 'px';
  }

  function buildPlayers() {
    squeezed = false; // other players, other widths: measured afresh on the next layout
    $('#players').innerHTML = game.players
      .map(
        (p, i) => `
        <div class="player" id="panel-${i}" style="--pc:${PLAYER_COLORS[i]}">
          <div class="avatar-col"><div class="avatar">${face(i)}</div>${p.isAI ? `<span class="lvl" title="${levelName(p.level)}">${LEVEL_DOTS(p.level)}</span>` : ''}</div>
          <div>
            <div class="name-row"><span class="name">${esc(p.name)}</span><span class="trophy" title="Played every tile">🏆</span></div>
            <div class="meta"><span class="count"></span><span class="badge"></span></div>
          </div>
          <div class="thinking"><i></i><i></i><i></i></div>
        </div>`
      )
      .join('');
  }

  // tileById points at the tiles of the current game object
  function indexTiles() {
    tileById.clear();
    const all = game.pool.concat(game.board.filter(Boolean));
    game.players.forEach((p) => all.push(...game.rackTiles(p)));
    all.forEach((t) => tileById.set(t.id, t));
  }

  function buildTiles() {
    layer.innerHTML = '<div id="dropmark"></div>';
    dropmark = $('#dropmark');
    tileEls.clear();
    tileById.clear();
    const all = game.pool.concat(game.board.filter(Boolean));
    game.players.forEach((p) => all.push(...game.rackTiles(p)));
    for (const t of all) {
      const el = document.createElement('div');
      el.className = 'tile hidden ' + (t.joker ? 'joker' : 'c' + t.color);
      el.dataset.id = t.id;
      el.innerHTML = t.joker
        ? '<span class="num">😛</span><span class="ring">JOKER</span>'
        : `<span class="num">${t.value}</span><span class="ring"></span>`;
      el.style.backgroundImage = `url(${tileArt(t)})`;
      layer.appendChild(el);
      tileEls.set(t.id, el);
      tileById.set(t.id, t);
    }
  }

  function renderPlayers() {
    game.players.forEach((p, i) => {
      const el = $('#panel-' + i);
      el.classList.toggle('active', !game.over && game.turn !== null && i === game.current);
      el.classList.toggle('thinking', i === thinking);
      el.classList.toggle('out', p.place > 0 || p.dropped);
      el.querySelector('.count').textContent = game.rackTiles(p).length;
      const badge = el.querySelector('.badge');
      badge.textContent = p.dropped ? 'DROPPED OUT' : p.place ? `${medal(p.place)} ${ordinal(p.place).toUpperCase()}` : p.melded ? 'ON THE BOARD' : ''; // nothing until the first meld is down
      badge.className = 'badge ' + (p.melded ? 'yes' : 'no');
    });
    $('#pool-count').textContent = game.pool.length;
  }

  function renderSets() {
    boardEl.querySelectorAll('.set-outline').forEach((el) => el.remove());
    layer.querySelectorAll('.set-handle, .set-pts').forEach((el) => el.remove());
    const mine = humanTurn();
    if (!mine) activeTile = null;
    boardEl.classList.toggle('my-turn', mine);
    const changed = scene ? scene.changed : liveChangedSets();
    for (const s of game.findSets(boardNow(), rowsNow())) {
      const el = document.createElement('div');
      let state = s.valid || scene ? 'valid' : s.tiles.length < 3 ? 'pending' : 'invalid';
      if ((s.valid || scene) && changed.has(s.idx)) state = 'changed';
      el.className = 'set-outline ' + state;
      el.style.left = s.col * bw + 'px';
      el.style.top = s.row * bh + 'px';
      el.style.width = s.tiles.length * bw + 'px';
      el.style.height = bh + 'px';
      const isNew = game.turn && s.tiles.every((t) => !game.isLocked(t));
      boardEl.appendChild(el);
      const top = rects.board.top + s.row * bh;
      const mid = rects.board.left + (s.col + s.tiles.length / 2) * bw;
      if (offTable(mid - bw / 2, top)) continue;
      // what a new set is worth towards the first meld, above the tiles where
      // nothing hides it
      if (mine && s.valid && isNew && !game.turn.startMelded) {
        const pts = document.createElement('div');
        pts.className = 'set-pts';
        pts.textContent = s.points + ' pts';
        pts.style.left = Math.min(rects.wrap.right - 4, rects.board.left + (s.col + s.tiles.length) * bw - 2) + 'px';
        pts.style.top = top + 'px';
        layer.appendChild(pts);
      }

      // the handle appears on the group that was tapped, not on every group
      if (mine && !scene && !drag && s.tiles.some((t) => t.id === activeTile) && game.canMoveSet(s.idx)) {
        const h = document.createElement('div');
        h.className = 'set-handle';
        h.dataset.idx = s.idx;
        h.title = 'Drag to move the whole group';
        // under the group, where a thumb reaches it without covering the numbers
        h.style.left = mid + 'px';
        h.style.top = top + bh - 1 + 'px';
        layer.appendChild(h);
      }
    }
  }

  function renderControls() {
    reflectSwitch();
    const mine = humanTurn();
    const status = mine ? game.turnStatus() : null;
    const viewedHuman = view !== null && !game.players[view].isAI && !game.over;
    $('#btn-sort-runs').disabled = !viewedHuman;
    $('#btn-sort-groups').disabled = !viewedHuman;
    $('#btn-sort-runs').classList.toggle('auto', autoSortOf(view) === 'runs');
    $('#btn-sort-groups').classList.toggle('auto', autoSortOf(view) === 'groups');
    // an online game has hints only if its host allowed them, a few for each player
    const hintsHere = !isOnline() || hintMax() > 0;
    $('#btn-hint').hidden = !hintsHere;
    $('#btn-hint').disabled = !mine || (isOnline() && hintsLeft(mySeat()) <= 0 && hintCharged !== hintKey());
    $('#btn-hint').textContent = isOnline() ? `💡 Hint (${hintsLeft(mySeat())})` : '💡 Hint';
    $('#btn-help').hidden = !(isOnline() && config.options && config.options.help && !game.over);
    $('#btn-help').textContent = help.requests[mySeat()] ? '🙋 Stop asking' : '🙋 I need help';
    $('#btn-reset').disabled = !mine || status.placed === 0;
    $('#btn-undo').disabled = !mine || status.placed === 0;
    $('#btn-draw').disabled = !mine;
    $('#btn-end').disabled = !mine || !status.canEnd;
    $('#btn-draw').textContent = !game.pool.length ? 'Pass' : status && status.placed ? 'Take back & draw' : 'Draw tile';
    $('#btn-save').disabled = game.over || isOnline();
    const tools = RK.menu.visibleTools({ online: isOnline(), hasComputer: game.players.some((p) => p.isAI), over: game.over });
    $('#btn-pause').hidden = !tools.pause;
    $('#btn-save').hidden = !tools.save;
    $('#btn-quit').hidden = !tools.quit;
    $('#btn-abandon').hidden = !tools.abandon;
    document.body.classList.toggle('online-game', isOnline());
    document.body.classList.toggle('no-chat', isOnline() && config.options && config.options.chat === false);
    document.querySelectorAll('.side').forEach((el) => (el.style.visibility = humans() ? 'visible' : 'hidden'));

    let text = '';
    if (statusOverride !== null) text = statusOverride;
    else if (mine) text = (humans() === 1 ? 'Your turn. ' : `${current().name}'s turn. `) + status.msg;
    $('#status-text').textContent = text;
    if (!mine) $('#assist').classList.remove('show');

    const meter = $('#meld-meter');
    const showMeter = mine && statusOverride === null && !game.turn.startMelded && status.placed > 0;
    meter.classList.toggle('show', !!showMeter);
    if (showMeter) {
      meter.innerHTML = `<i style="width:${Math.min(100, (status.points / FIRST_MELD_POINTS) * 100)}%"></i>`;
    }

    let label = '';
    if (view === null) label = humans() > 1 ? 'Rack hidden' : '';
    else if (game.players[view].isAI) label = '';
    $('#rack-label').textContent = label;
  }

  // a cell of the table that is scrolled out of sight
  const offTable = (x, y) =>
    y < rects.wrap.top - bh / 4 || y + bh > rects.wrap.bottom + bh / 4 || x < rects.wrap.left - bw / 4 || x + bw > rects.wrap.right + bw / 4;

  function positionTiles(opts) {
    const target = new Map();
    const tuck = (rect, key) => ({
      x: rect.left + rect.width / 2 - cw / 2,
      y: rect.top + rect.height / 2 - ch / 2,
      hidden: true,
      key,
    });
    game.pool.forEach((t) => target.set(t.id, tuck(rects.pool, 'pool')));
    if (dealing) {
      game.board.forEach((t) => t && target.set(t.id, tuck(rects.pool, 'pool')));
      game.players.forEach((p) => game.rackTiles(p).forEach((t) => target.set(t.id, tuck(rects.pool, 'pool'))));
    } else if (scene) {
      // tiles that are not part of the replayed board wait at the pool, the
      // ones about to be played wait with their player
      game.board.forEach((t) => t && target.set(t.id, tuck(rects.pool, 'pool')));
      scene.mark.forEach((id) => target.set(id, tuck(rects.panels[scene.player], 'h' + scene.player)));
    }
    game.players.forEach((p, pi) => {
      p.rack.forEach((t, i) => {
        if (!t) return;
        if (pi !== view) return target.set(t.id, tuck(rects.panels[pi], 'h' + pi));
        target.set(t.id, {
          x: rects.rack.left + RACK_PAD_X + (i % RACK_COLS) * cw + 2,
          y: rects.rack.top + RACK_PAD_Y + Math.floor(i / RACK_COLS) * ch + 2,
          key: 'r' + pi + ':' + i,
          movable: !p.isAI && !game.over,
        });
      });
    });
    const mine = humanTurn();
    const humanNow = game.turn && !current().isAI;
    const badIds = new Set();
    if (!scene) for (const s of game.findSets()) if (!s.valid) s.tiles.forEach((t) => badIds.add(t.id));
    boardNow().forEach((t, i) => {
      if (!t) return;
      const locked = game.turn ? game.isLocked(t) : true;
      target.set(t.id, {
        x: rects.board.left + (i % game.cols) * bw + 2,
        y: rects.board.top + Math.floor(i / game.cols) * bh + 2,
        key: 'b' + i,
        out: offTable(rects.board.left + (i % game.cols) * bw, rects.board.top + Math.floor(i / game.cols) * bh),
        movable: mine && !scene && (!locked || game.turn.startMelded),
        fresh: !scene && humanNow && !locked,
        last: scene ? scene.mark.has(t.id) : game.lastPlayed.has(t.id),
        bad: badIds.has(t.id),
      });
    });

    let n = 0;
    for (const [id, el] of tileEls) {
      const tg = target.get(id);
      if (!tg) continue;
      if (el.classList.contains('dragging')) continue; // it follows the finger, not the grid
      const moved = el._key !== tg.key;
      el.style.transitionDelay = opts.stagger && moved ? Math.min(n++ * 40, 1000) + 'ms' : '0ms';
      el.style.transform = `translate(${tg.x}px, ${tg.y}px)` + (tg.hidden ? ' scale(.35)' : '');
      el.style.zIndex = moved ? 10 : 2;
      el.classList.toggle('hidden', !!tg.hidden);
      el.classList.toggle('out', !!tg.out);
      el.classList.toggle('onboard', key0(tg.key) === 'b'); // table tiles take the table's size
      el.classList.toggle('fixed', !tg.movable);
      el.classList.toggle('fresh', !!tg.fresh && !tg.bad);
      el.classList.toggle('bad', !!tg.bad);
      el.classList.toggle('last', !!tg.last && !tg.fresh);
      el.classList.toggle('hint', hintIds.has(id) && key0(tg.key) === 'r');
      el._key = tg.key;
      el._x = tg.x;
      el._y = tg.y;
    }
    paintJokers();
  }

  // The lower half of a joker shows the tile it stands for. A joker that has
  // just been freed shows nothing and gets a moving border until it is used.
  function paintJokers() {
    const view = scene ? new Map() : game.jokerView();
    for (const t of game.jokers) {
      const el = tileEls.get(t.id);
      if (!el) continue;
      const onTable = boardNow().includes(t);
      const info = scene ? (onTable && t.rep ? { value: t.rep.value, colors: t.rep.colors, pending: false } : null) : view.get(t.id);
      let html = 'JOKER';
      if (info && info.value) {
        const one = info.colors.length === 1;
        html = `<b class="jv ${one ? 'c' + info.colors[0] : 'multi'}">${info.value}</b>`;
        if (!one) html += `<span class="jdots">${info.colors.map((c) => `<i class="c${c}"></i>`).join('')}</span>`;
      }
      if (el._joker !== html) {
        el.querySelector('.ring').innerHTML = html;
        el.style.backgroundImage = `url(${tileArt(t, !!(info && info.value))})`;
        el._joker = html;
      }
      el.classList.toggle('stands', !!(info && info.value));
      el.classList.toggle('joker-pending', !!(info && info.pending));
      el.title = info && info.value ? `This joker stands for ${info.value}${info.colors.length === 1 ? ' ' + RK.COLOR_NAMES[info.colors[0]] : ''} until the real tile replaces it` : info && info.pending ? 'Freed — use this joker in a set this turn' : '';
    }
  }

  function render(opts = {}) {
    if (!game) return;
    layout();
    renderPlayers();
    renderSets();
    renderControls();
    positionTiles(opts);
    renderLog();
  }

  // ---- move detail, log and replay -------------------------------------------

  // Sets on the "after" board that did not exist as such on the "before" board.
  function changedSets(before, after) {
    const seen = new Set(game.findSets(before.board.map((id) => (id === null ? null : tileById.get(id))), before.rows).map((s) => s.tiles.map((t) => t.id).join(',')));
    const sets = game.findSets(after.board.map((id) => (id === null ? null : tileById.get(id))), after.rows);
    const changed = new Set();
    sets.forEach((s) => !seen.has(s.tiles.map((t) => t.id).join(',')) && changed.add(s.idx));
    return { sets, changed };
  }

  // The previous move stays outlined in blue until someone touches the table.
  function liveChangedSets() {
    const last = game.history[game.history.length - 1];
    if (!last || last.type !== 'play') return new Set();
    const now = game.board.map((t) => (t ? t.id : null));
    if (now.length !== last.after.board.length || now.some((id, i) => id !== last.after.board[i])) return new Set();
    return changedSets(last.before, last.after).changed;
  }

  function showMoveBox(entry, replay) {
    const box = $('#movebox');
    const p = game.players[entry.player];
    const who = isMe(p.id) ? 'You' : p.name;
    const { sets, changed } = changedSets(entry.before, entry.after);
    const mark = new Set(entry.played);
    const shown = sets.filter((s) => changed.has(s.idx));
    const html = shown
      .map((s) => `<div class="move-set">${s.tiles.map((t) => miniTile(t, true, mark.has(t.id) ? 'mine' : '')).join('')}</div>`)
      .join('');
    const rearranged = shown.reduce((n, s) => n + s.tiles.filter((t) => !mark.has(t.id)).length, 0);
    let title;
    if (entry.type === 'play') title = `${who} played ${entry.count} tile${entry.count === 1 ? '' : 's'}${entry.place ? ` and went out ${ordinal(entry.place)} 🏆` : ''}`;
    else if (entry.type === 'draw') title = `${who} drew a tile`;
    else if (entry.type === 'forfeit') title = `${who} dropped out`;
    else title = `${who} passed`;
    const sub = replay ? `Replay of move ${entry.n}` : 'Blue = the tiles this move put down';
    const note = rearranged ? `<div class="note">${rearranged} tile${rearranged === 1 ? '' : 's'} already on the table ${rearranged === 1 ? 'was' : 'were'} rearranged to make room.</div>` : '';
    box.innerHTML = `<button class="close" title="Close">✕</button><div class="title">${esc(title)}<small>${sub} · ${entry.left} tile${entry.left === 1 ? '' : 's'} left</small></div>
      ${html ? `<div class="move-sets">${html}</div>` : ''}${note}`;
    box.querySelector('.close').onclick = hideMoveBox;
    box.classList.add('show');
    // During play the card only stays a few seconds, so it never sits over
    // the table while the next player thinks. A replay keeps it until closed.
    clearTimeout(moveBoxTimer);
    if (!replay) moveBoxTimer = setTimeout(hideMoveBox, MOVE_BOX_MS);
  }

  const MOVE_BOX_MS = 4000;
  let moveBoxTimer = 0;
  function hideMoveBox() {
    clearTimeout(moveBoxTimer);
    $('#movebox').classList.remove('show');
  }
  // reading it keeps it open; moving away lets it go shortly after
  $('#movebox').addEventListener('mouseenter', () => clearTimeout(moveBoxTimer));
  $('#movebox').addEventListener('mouseleave', () => {
    clearTimeout(moveBoxTimer);
    if (!scene) moveBoxTimer = setTimeout(hideMoveBox, 1500);
  });

  function renderLog() {
    const list = $('#log-list');
    const entries = game.history;
    if (!entries.length) {
      list.innerHTML = '<div class="empty">Moves will appear here as the game goes on. Click one to replay it.</div>';
      return;
    }
    const activeN = scene ? scene.entry.n : -1;
    if (list._count !== entries.length || list._active !== activeN) {
      list.innerHTML = entries
        .map((h) => {
          const p = game.players[h.player];
          const what =
            h.type === 'play'
              ? `played ${h.count} tile${h.count === 1 ? '' : 's'}${h.place ? ` · out ${ordinal(h.place)} 🏆` : ''}`
              : h.type === 'draw'
                ? 'drew a tile'
                : h.type === 'forfeit'
                  ? 'dropped out'
                  : 'passed';
          return `<div class="log-item ${h.n === activeN ? 'active' : ''}" data-n="${h.n}" style="--pc:${PLAYER_COLORS[h.player]}">
            <span class="n">${h.n}</span><span class="avatar">${face(h.player)}</span>
            <span class="what"><b>${esc(p.name)}</b>${what} <small>· ${h.left} left</small><small class="time">${clock(h.at)}</small></span></div>`;
        })
        .join('');
      if (list._count !== entries.length) list.scrollTop = list.scrollHeight;
      list._count = entries.length;
      list._active = activeN;
    }
    $('#log').classList.toggle('replaying', !!scene);
  }

  $('#log-list').addEventListener('click', (e) => {
    const item = e.target.closest('.log-item');
    if (!item || !game) return;
    const entry = game.history[+item.dataset.n - 1];
    if (entry) replay(entry);
  });

  // The move log starts folded away on every device; opening it is remembered.
  function reflectLog() {
    $('#log').classList.toggle('closed', !settings.logOpen);
    $('#log-toggle').textContent = settings.logOpen ? '‹' : '›';
  }
  $('#log-toggle').addEventListener('click', () => {
    settings.logOpen = !settings.logOpen;
    saveSettings();
    reflectLog();
    setTimeout(renderInstant, 260);
    renderInstant();
  });

  $('#log-live').addEventListener('click', endReplay);

  $('#chat-toggle').addEventListener('click', () => {
    const closed = $('#chat').classList.toggle('closed');
    $('#chat-toggle').textContent = closed ? '‹' : '›';
    if (!closed) {
      $('#chat-unread').textContent = '';
      $('#chat-list').scrollTop = $('#chat-list').scrollHeight;
    }
    renderInstant();
  });

  // ---- zooming the table -----------------------------------------------------

  // Zooming is this screen's own business: nobody else's table changes.
  const zoomBy = (d) => () => {
    const step = Math.max(0, Math.min(zoomSizes.length - 1, $('#zoom')._step + d));
    settings.boardTile = zoomSizes[step];
    saveSettings();
    renderInstant();
    requestAnimationFrame(renderInstant); // once more, with the scrolled table measured
  };
  $('#zoom-in').addEventListener('click', zoomBy(1));
  $('#zoom-out').addEventListener('click', zoomBy(-1));
  {
    const wrap = $('#table-wrap');
    // the tiles sit in a layer above the table, so they follow its scrolling here
    let queued = false;
    wrap.addEventListener('scroll', () => {
      if (queued || drag) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        renderInstant();
      });
    });
    // that layer also swallows the wheel, and a finger on a tile that cannot
    // be moved: both scroll the table
    layer.addEventListener(
      'wheel',
      (e) => {
        wrap.scrollTop += e.deltaY;
        wrap.scrollLeft += e.deltaX;
      },
      { passive: true }
    );
    let pan = null;
    layer.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.tile.fixed');
      const scrolls = wrap.scrollHeight > wrap.clientHeight + 1 || wrap.scrollWidth > wrap.clientWidth + 1;
      if (scrolls && el && String(el._key)[0] === 'b') pan = { x: e.clientX, y: e.clientY, top: wrap.scrollTop, left: wrap.scrollLeft, id: e.pointerId };
    });
    window.addEventListener('pointermove', (e) => {
      if (!pan || e.pointerId !== pan.id) return;
      wrap.scrollTop = pan.top - (e.clientY - pan.y);
      wrap.scrollLeft = pan.left - (e.clientX - pan.x);
    });
    const endPan = (e) => pan && e.pointerId === pan.id && (pan = null);
    window.addEventListener('pointerup', endPan);
    window.addEventListener('pointercancel', endPan);
  }

  // Shows the table as it was before the move, then animates the move onto it.
  async function replay(entry) {
    const token = ++replayToken;
    if (drag) return;
    if (!scene) {
      pausedBeforeReplay = paused;
      paused = true;
      $('#btn-pause').textContent = '▶';
      $('#btn-pause').classList.add('on');
    }
    clearHint();
    const frame = (b) => ({ board: b.board.map((id) => (id === null ? null : tileById.get(id))), rows: b.rows });
    scene = { ...frame(entry.before), mark: new Set(entry.played), changed: new Set(), player: entry.player, entry };
    render();
    showMoveBox(entry, true);
    await sleep(1000);
    if (token !== replayToken || !scene) return;
    scene = { ...frame(entry.after), mark: new Set(entry.played), changed: changedSets(entry.before, entry.after).changed, player: entry.player, entry };
    render({ stagger: true });
    if (entry.type === 'play') clack(entry.count);
  }

  function endReplay() {
    if (!scene) return;
    replayToken++;
    scene = null;
    paused = pausedBeforeReplay;
    $('#btn-pause').textContent = paused ? '▶' : '⏸';
    $('#btn-pause').classList.toggle('on', paused);
    hideMoveBox();
    render({ stagger: true });
  }

  function renderInstant() {
    layer.classList.add('no-anim');
    render();
    void layer.offsetWidth;
    layer.classList.remove('no-anim');
  }

  // ---- drag and drop -------------------------------------------------------

  function locate(id) {
    const b = game.board.findIndex((t) => t && t.id === id);
    if (b >= 0) return { area: 'board', idx: b };
    if (view === null) return null;
    const r = game.players[view].rack.findIndex((t) => t && t.id === id);
    return r >= 0 ? { area: 'rack', idx: r } : null;
  }

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth;
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 400);
  }

  function startSetDrag(setIdx, e) {
    const set = game.setAt(setIdx);
    const items = set.tiles.map((t, i) => ({ el: tileEls.get(t.id), dx: i * bw }));
    const first = items[0].el;
    drag = { kind: 'set', fromIdx: set.idx, len: set.len, items, w: bw, h: bh, last: e, offX: e.clientX - first._x, offY: e.clientY - first._y + fingerLift(e) };
    beginDrag(e);
  }

  function beginDrag(e) {
    $('#hintbox').classList.remove('show');
    hideMoveBox();
    drag.items.forEach((it) => it.el.classList.add('dragging'));
    // One finger drives a drag from start to finish: its events keep coming
    // here wherever it goes, and another finger or a resting palm is ignored.
    drag.pointerId = e.pointerId;
    try {
      layer.setPointerCapture(e.pointerId);
    } catch (err) {
      // a pointer that is already gone: the drag ends with the next event
    }
    // under a finger the tile rises above the touch point; a short glide
    // makes that a lift rather than a jump
    if (e.pointerType === 'touch') {
      const els = drag.items.map((it) => it.el);
      els.forEach((el) => el.classList.add('lifting'));
      setTimeout(() => els.forEach((el) => el.classList.remove('lifting')), 110);
    }
    layer.querySelectorAll('.set-handle, .set-pts').forEach((el) => el.remove());
    // a drag passing over the chat must not select its text
    document.body.classList.add('dragging-tiles');
    const sel = window.getSelection && window.getSelection();
    if (sel && sel.rangeCount) sel.removeAllRanges();
    moveDrag(e);
  }

  function onDown(e) {
    if (e.button !== 0 || drag || !game || game.over) return;
    if (e.target.closest('.tile, .set-handle')) e.preventDefault(); // no text selection starts from a tile
    const handle = e.target.closest('.set-handle');
    if (handle) {
      if (humanTurn()) startSetDrag(+handle.dataset.idx, e);
      return;
    }
    const el = e.target.closest('.tile');
    if (!el) return;
    const loc = locate(+el.dataset.id);
    if (!loc) return;
    if (loc.area === 'rack' && game.players[view].isAI) return;
    if (loc.area === 'board') {
      if (!humanTurn()) return;
      const tile = game.board[loc.idx];
      if (game.isLocked(tile) && !game.turn.startMelded) {
        shake(el);
        toast(`Make your first ${FIRST_MELD_POINTS}-point meld before rearranging the table.`);
        return;
      }
      const grabSet = (ev) => {
        const set = game.setAt(loc.idx);
        startSetDrag(set.idx, ev);
        drag.offX += (loc.idx - set.idx) * bw;
        moveDrag(ev);
      };
      if (e.shiftKey && game.canMoveSet(loc.idx)) return grabSet(e);
      // holding a tile still for a moment picks up its whole group
      const set = game.setAt(loc.idx);
      if (set && set.len > 1 && game.canMoveSet(loc.idx)) {
        clearTimeout(holdTimer);
        holdTimer = setTimeout(() => {
          if (!drag || drag.kind !== 'tile' || drag.items[0].el !== el || drag.moved) return;
          const at = drag.last;
          cancelAnimationFrame(drag.raf);
          el.classList.remove('dragging');
          drag = null;
          grabSet(at);
          tone(520, 780, 0.12, 0.1, 0.04, 'sine');
        }, 450);
      }
    }
    drag = { kind: 'tile', from: loc, items: [{ el, dx: 0 }], offX: e.clientX - el._x, offY: e.clientY - el._y + fingerLift(e), downX: e.clientX, downY: e.clientY, last: e, w: loc.area === 'board' ? bw : cw, h: loc.area === 'board' ? bh : ch };
    beginDrag(e);
  }
  let holdTimer = 0;

  // under a finger the dragged tile rides a little above the touch point, so
  // it and the cell it will land in stay visible
  const fingerLift = (e) => (e.pointerType === 'touch' ? Math.round(Math.max(ch, bh) * 0.9) : 0);

  function dropTarget(e) {
    const x = e.clientX - drag.offX + (drag.w - 4) / 2;
    const y = e.clientY - drag.offY + (drag.h - 4) / 2;
    const b = rects.board;
    const wr = rects.wrap;
    if (x >= Math.max(b.left, wr.left) && x < Math.min(b.right, wr.right) && y >= Math.max(b.top, wr.top) && y < Math.min(b.bottom, wr.bottom)) {
      if (!humanTurn()) return null;
      let col = Math.floor((x - b.left) / bw);
      const row = Math.floor((y - b.top) / bh);
      if (drag.kind === 'set') col = Math.min(col, game.cols - drag.len);
      const idx = row * game.cols + col;
      const len = drag.kind === 'set' ? drag.len : 1;
      const bad = drag.kind === 'set' && !game.setFits(drag.fromIdx, idx);
      return { area: 'board', idx, bad, x: b.left + col * bw, y: b.top + row * bh, w: len * bw, h: bh };
    }
    if (drag.kind !== 'tile') return null;
    const r = rects.rack;
    const rx = x - r.left - RACK_PAD_X;
    const ry = y - r.top - RACK_PAD_Y;
    const shown = viewRackRows();
    // a tile held just under the last row that shows starts a new row there
    const rows = Math.min(shown + 1, view === null ? shown : game.players[view].rack.length / RACK_COLS);
    if (rx >= -cw / 2 && rx < RACK_COLS * cw + cw / 2 && ry >= -ch / 2 && ry < shown * ch + ch / 2) {
      const col = Math.max(0, Math.min(RACK_COLS - 1, Math.floor(rx / cw)));
      const row = Math.max(0, Math.min(rows - 1, Math.floor(ry / ch)));
      const bad = drag.from.area === 'board' && game.isLocked(game.board[drag.from.idx]);
      return {
        area: 'rack',
        idx: row * RACK_COLS + col,
        bad,
        x: r.left + RACK_PAD_X + col * cw,
        y: r.top + RACK_PAD_Y + row * ch,
        w: cw,
        h: ch,
      };
    }
    return null;
  }

  function moveDrag(e) {
    for (const it of drag.items) {
      const x = e.clientX - drag.offX + it.dx;
      const y = e.clientY - drag.offY;
      it.el.style.transitionDelay = '0ms';
      it.el.style.transform = `translate(${x}px, ${y}px) rotate(${drag.kind === 'set' ? 0 : 3}deg) scale(1.08)`;
    }
    const tg = dropTarget(e);
    if (!tg) {
      dropmark.style.display = 'none';
      return;
    }
    dropmark.style.display = 'block';
    dropmark.classList.toggle('bad', !!tg.bad);
    dropmark.style.transform = `translate(${tg.x}px, ${tg.y}px)`;
    dropmark.style.width = tg.w + 'px';
    dropmark.style.height = tg.h + 'px';
  }

  // While a dragged tile is held at an edge of a table that scrolls, the
  // table moves under it, so every row can be reached without letting go.
  // Returns true while it is scrolling.
  function edgeScroll(e) {
    const wrapEl = $('#table-wrap');
    const r = rects.wrap;
    const x = e.clientX - drag.offX + drag.w / 2;
    const y = e.clientY - drag.offY + drag.h / 2;
    const zone = Math.max(30, bh * 0.6);
    let dx = 0;
    let dy = 0;
    if (x > r.left - 10 && x < r.right + 10 && y > r.top - bh && y < r.bottom) {
      if (y < r.top + zone && wrapEl.scrollTop > 0) dy = -1;
      else if (y > r.bottom - zone && wrapEl.scrollTop < wrapEl.scrollHeight - wrapEl.clientHeight - 1) dy = 1;
      if (x < r.left + zone && wrapEl.scrollLeft > 0) dx = -1;
      else if (x > r.right - zone && wrapEl.scrollLeft < wrapEl.scrollWidth - wrapEl.clientWidth - 1) dx = 1;
    }
    if (!dx && !dy) {
      drag.edgeSince = 0;
      return false;
    }
    // a tile only passing through the edge on its way does not scroll anything
    if (!drag.edgeSince) drag.edgeSince = performance.now();
    if (performance.now() - drag.edgeSince < 280) return true;
    const step = Math.max(6, Math.round(bh * 0.14));
    wrapEl.scrollTop += dy * step;
    wrapEl.scrollLeft += dx * step;
    renderInstant(); // the other tiles follow the table; the dragged one is left alone
    return true;
  }

  // The drag is drawn once per frame, however often the finger reports in.
  function dragFrame() {
    if (!drag) return;
    drag.raf = 0;
    moveDrag(drag.last);
    if (edgeScroll(drag.last)) drag.raf = requestAnimationFrame(dragFrame);
  }

  function onMove(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.last = e;
    if (drag.downX !== undefined && Math.hypot(e.clientX - drag.downX, e.clientY - drag.downY) > 8) drag.moved = true;
    if (!drag.raf) drag.raf = requestAnimationFrame(dragFrame);
  }

  function onUp(e) {
    if (drag && e.pointerId !== drag.pointerId) return; // some other finger
    clearTimeout(holdTimer);
    document.body.classList.remove('dragging-tiles');
    if (!drag) return;
    cancelAnimationFrame(drag.raf);
    // the system took the touch away (a gesture, a call): nothing is dropped
    if (e.type === 'pointercancel') {
      drag.items.forEach((it) => it.el.classList.remove('dragging', 'lifting'));
      dropmark.style.display = 'none';
      drag = null;
      return render();
    }
    // released tiles settle into place quickly instead of gliding there
    const dropped = drag.items.map((it) => it.el);
    dropped.forEach((el) => el.classList.add('settle'));
    setTimeout(() => dropped.forEach((el) => el.classList.remove('settle')), 220);
    const tap = drag.kind === 'tile' && !drag.moved;
    const tg = tap ? null : dropTarget(e);
    drag.items.forEach((it) => it.el.classList.remove('dragging'));
    dropmark.style.display = 'none';
    // a tap moves nothing: on the table it picks the group to show a handle for
    if (tap) activeTile = drag.from.area === 'board' ? +drag.items[0].el.dataset.id : null;
    if (tg) {
      const freedBefore = game.turn ? game.releasedJokers().size : 0;
      const res =
        drag.kind === 'tile'
          ? game.moveTile(view, drag.from, { area: tg.area, idx: tg.idx })
          : game.moveSet(view, drag.fromIdx, tg.idx);
      if (res.ok) clack(drag.items.length);
      else if (res.reason) toast(res.reason);
      if (res.ok && game.turn && game.releasedJokers().size > freedBefore) {
        toast('Joker freed — use it in a set before you end your turn.');
        tone(660, 990, 0.2, 0.14, 0.05, 'sine');
      }
    }
    drag = null;
    render();
  }

  layer.addEventListener('pointerdown', onDown);
  layer.addEventListener('contextmenu', (e) => e.preventDefault()); // no menu from a long press on a tile
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  window.addEventListener('resize', renderInstant);

  // ---- turn loop -----------------------------------------------------------

  // Draws the eye to what a player still holds once their turn is over.
  function emphasize(playerIdx) {
    const p = game.players[playerIdx];
    const panel = $('#panel-' + playerIdx);
    const count = panel.querySelector('.count');
    count.classList.remove('pop');
    void count.offsetWidth;
    count.classList.add('pop');
    panel.classList.add('emph');
    setTimeout(() => panel.classList.remove('emph'), 2200);
    if (playerIdx !== view) return;
    for (const t of game.rackTiles(p)) {
      const el = tileEls.get(t.id);
      el.classList.remove('remain');
      void el.offsetWidth;
      el.classList.add('remain');
      setTimeout(() => el.classList.remove('remain'), 2300);
    }
  }

  function turnDone(action) {
    saveLocalGame();
    turnSound();
    if (action.place) wahoo(0.45);
    if (action.type === 'play' && action.count >= settings.celebrateTiles) scrabalicious(action);
    emphasize(action.player);
  }

  function confetti(into, count = 90) {
    const colors = ['#ffd166', '#ef476f', '#06d6a0', '#4cc9f0', '#f08a00', '#fff'];
    for (let i = 0; i < count; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', (Math.random() * 300 - 150).toFixed(0) + 'px');
      c.style.setProperty('--rot', (Math.random() * 1400 - 700).toFixed(0) + 'deg');
      c.style.animationDuration = (2.5 + Math.random() * 3).toFixed(2) + 's';
      c.style.animationDelay = (Math.random() * 1.5).toFixed(2) + 's';
      into.appendChild(c);
    }
  }

  // The first player to play every tile has won: the whole screen says so.
  // The game then carries on for the other places. Resolves when the screen
  // is tapped away, or by itself after a few seconds.
  function showWinner(playerIdx, decide = false) {
    return new Promise((resolve) => {
      const p = game.players[playerIdx];
      const others = game.players.length - 1;
      const el = document.createElement('div');
      el.id = 'winner';
      el.innerHTML = `<div class="winner-card">
          <div class="trophy">🏆</div>
          <div class="who"><span class="avatar">${face(playerIdx)}</span></div>
          <h1>${isMe(playerIdx) ? 'You win!' : esc(p.name) + ' wins!'}</h1>
          <p>First to play every tile.</p>
          ${
            decide
              ? `<p class="next">End the game now, or keep playing until ${others === 1 ? 'the other player has' : 'everyone has'} played all their tiles?</p>
                 <div class="winner-actions"><button class="btn big" id="winner-end">End game</button><button class="btn primary big" id="winner-go">Keep playing</button></div>`
              : `<p class="next">The game goes on: ${others === 1 ? 'the other player plays' : 'the others play'} out their tiles.</p>
                 <button class="btn primary big" id="winner-go">Keep playing</button>`
          }
        </div>`;
      document.body.appendChild(el);
      confetti(el);
      victory();
      let done = false;
      const close = (choice = 'continue') => {
        if (done) return;
        done = true;
        el.classList.add('gone');
        setTimeout(() => el.remove(), 500);
        resolve(choice);
      };
      el.querySelector('#winner-go').onclick = () => close('continue');
      if (decide) {
        // the winner chooses: nothing closes this by itself
        el.querySelector('#winner-end').onclick = () => close('end');
      } else {
        el.addEventListener('pointerdown', (e) => e.target === el && close());
        setTimeout(close, 9000);
      }
    });
  }

  // Who may end the game after the first player is out: the winner, if they play from this
  // computer; in a game against the computer (or when the computer won), the person playing.
  // Not when the game was set to end by itself, nor when only computers play.
  function canEndGame(winnerIdx) {
    if (!game || game.over || game.endAtFirstOut || game.players.length < 2) return false;
    if (isOnline()) return !config.players[winnerIdx].isAI && !config.players[winnerIdx].remote;
    return humans() > 0;
  }

  // The first one out has won: say so, and let them end the game or play on.
  async function winnerScreen(playerIdx) {
    const choice = await showWinner(playerIdx, canEndGame(playerIdx));
    if (choice === 'end') game.endEarly();
  }

  // A turn that put down more than seven tiles deserves a fuss.
  function scrabalicious(action) {
    const p = game.players[action.player];
    cheer(settings.celebrateText, `${p.name} played ${action.count} tiles in one turn`);
  }

  function cheer(word, sub) {
    celebration();
    const el = $('#bigtext');
    el.innerHTML = `<div class="word">${esc(word)}</div><div class="sub">${esc(sub)}</div>`;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('show'), 3600);
  }

  // The move-assist setting: a nudge at the start of a human turn.
  function showAssist() {
    const el = $('#assist');
    el.textContent = '';
    el.classList.remove('show');
    if (!humanTurn() || settings.assist === 'off' || isOnline()) return;
    if (settings.assist === 'hint') return showHint();
    const hint = game.hint();
    const rackCount = game.rackTiles(current()).length;
    let text = '';
    if (settings.assist === 'any') text = hint.type === 'play' ? '✅ You have a move' : '🚫 No move — draw';
    else if (settings.assist === 'count') {
      const n = hint.type === 'play' ? hint.played.length : 0;
      text = n ? `✅ You can play ${n} tile${n === 1 ? '' : 's'}` : '🚫 No move — draw';
    } else if (settings.assist === 'out') {
      text = hint.type === 'play' && hint.played.length === rackCount ? '🏆 You can go out this turn!' : '🎲 Not out this turn';
    }
    el.textContent = text;
    el.classList.add('show');
  }

  function leftText(p) {
    const n = game.rackTiles(p).length;
    return n ? ` ${n} tile${n === 1 ? '' : 's'} left.` : '';
  }

  function describe(action) {
    const p = game.players[action.player];
    const who = isMe(p.id) ? 'You' : p.name;
    if (action.type === 'play') {
      const out = action.place ? ` — and went out in ${ordinal(action.place)} place! 🏆` : '.' + leftText(p);
      return `${who} played ${action.count} tile${action.count === 1 ? '' : 's'}${out}`;
    }
    if (action.type === 'draw') return `${who} drew a tile.` + leftText(p);
    if (action.type === 'forfeit') return `${who} dropped out: their turn ran out of time. Their tiles went back to the pool.`;
    return `${who} passed.` + leftText(p);
  }

  let turnNotified = ''; // the turn of the game on screen that was already announced

  async function runTurn() {
    const token = turnToken;
    if (game.over) return showGameOver();
    const p = current();

    if (isOnline() && config.players[game.current].remote) {
      busy = true;
      thinking = game.current;
      if (humans() > 1) view = null; // several people here: nobody's rack shows while others play
      statusOverride = `Waiting for ${p.name} to play…`;
      render({ stagger: true });
      waitTick();
      return; // the next state from the database moves things on
    }
    stopWaiting();

    if (p.isAI) {
      hideMoveBox();
      busy = true;
      if (humans() === 0) view = game.current;
      thinking = game.current;
      statusOverride = `${p.name} is thinking…`;
      render({ stagger: true });
      await wait(1000);
      if (token !== turnToken) return;
      const action = game.playAI();
      thinking = -1;
      statusOverride = describe(action);
      render({ stagger: true });
      turnDone(action);
      if (action.type === 'play') showMoveBox(game.history[game.history.length - 1], false);
      if (action.place === 1 && !game.over) await winnerScreen(action.player);
      else await wait(action.place ? 3200 : action.type === 'play' ? 2600 : 800);
      if (token !== turnToken) return;
      if (!game.over) game.nextTurn();
      // at an online table this computer plays the computer players, and tells the others
      if (isOnline()) await publishTurn();
      if (token !== turnToken) return;
      return runTurn();
    }

    if (humans() > 1) {
      view = null;
      busy = true;
      statusOverride = '';
      render();
      await showCurtain(p);
      if (token !== turnToken) return;
    }
    statusOverride = null;
    view = game.current;
    busy = false;
    render({ stagger: humans() > 1 });
    showAssist();
    // an online game whose window is not in front (a Mac or Windows app that is hidden or behind others)
    if (isOnline()) {
      const key = `${game.id}:${game.history.length}`;
      if (turnNotified !== key) {
        turnNotified = key;
        notify(`Your turn in “${config.name || 'your game'}”`, () => {});
      }
    }
  }

  async function afterHumanAction() {
    const token = turnToken;
    busy = true;
    clearHint();
    hideMoveBox();
    statusOverride = describe(game.lastAction);
    render();
    turnDone(game.lastAction);
    if (game.lastAction.place === 1 && !game.over) await winnerScreen(game.lastAction.player);
    // several people sharing this device: the tile just drawn stays in view a
    // second longer before the rack is hidden for the next player
    else await sleep(game.lastAction.place ? 2200 : game.lastAction.type === 'draw' ? 1100 + (humans() > 1 ? 1000 : 0) : 700);
    if (token !== turnToken) return;
    if (!game.over) game.nextTurn();
    if (isOnline()) await publishTurn();
    if (token !== turnToken) return;
    runTurn();
  }

  $('#btn-end').addEventListener('click', () => {
    if (!humanTurn()) return;
    const res = game.endTurn();
    if (!res.ok) return toast(res.reason);
    afterHumanAction();
  });

  $('#btn-draw').addEventListener('click', () => {
    if (!humanTurn()) return;
    const who = game.current;
    game.drawAndPass();
    if (autoSortOf(who)) game.sortRack(game.players[who], autoSortOf(who));
    afterHumanAction();
  });

  $('#btn-undo').addEventListener('click', () => {
    if (!humanTurn()) return;
    if (game.undoLast().ok) clack();
    clearHint();
    render({ stagger: true });
  });

  $('#btn-reset').addEventListener('click', () => {
    if (!humanTurn()) return;
    game.resetTurn();
    clearHint();
    render({ stagger: true });
  });

  // ---- limited hints and "I need help" in online games -----------------------------

  const mySeat = () => (config && config.online ? config.players.findIndex((p) => !p.remote && !p.isAI) : -1);
  const hintMax = () => (isOnline() ? (config.options && config.options.hints) || 0 : Infinity);
  // the larger of what the game says and what this device remembers, so reloading does not give hints back
  const hintsUsedBy = (seat) => Math.max(game.hintsUsed[seat] || 0, (settings.hintsUsed[game.id] || {})[seat] || 0);
  const hintsLeft = (seat) => (seat < 0 ? 0 : Math.max(0, hintMax() - hintsUsedBy(seat)));
  const hintKey = () => game.id + ':' + game.history.length; // a hint is worked out from the start of the turn: the same one all turn
  let hintCharged = '';
  function spendHint(seat) {
    const used = hintsUsedBy(seat) + 1;
    game.hintsUsed[seat] = used;
    settings.hintsUsed[game.id] = { ...(settings.hintsUsed[game.id] || {}), [seat]: used };
    for (const gid of Object.keys(settings.hintsUsed).slice(0, -20)) delete settings.hintsUsed[gid];
    saveSettings();
  }

  $('#btn-hint').addEventListener('click', () => {
    if (!humanTurn()) return;
    if (isOnline() && hintCharged !== hintKey()) {
      if (hintsLeft(mySeat()) <= 0) return toast('You have used all your hints in this game.');
      spendHint(mySeat());
      hintCharged = hintKey();
      toast(`${plural(hintsLeft(mySeat()), 'hint')} left in this game.`);
    }
    showHint();
    renderControls();
  });

  // A player who started the game with help allowed can ask another player to
  // look at their tiles. Racks travel in the game's state, so the helper sees
  // the tiles the asker held at the start of their turn.
  const help = { requests: {}, stop: null, viewing: null };

  function startHelpWatch(gid) {
    stopHelpWatch();
    help.requests = {};
    if (!(config.options && config.options.help)) return;
    help.stop = C.watchHelp(gid, (requests) => {
      help.requests = requests;
      renderHelp();
    });
  }
  function stopHelpWatch() {
    if (help.stop) help.stop();
    help.stop = null;
    help.requests = {};
    $('#help-alert').hidden = true;
  }

  function renderHelp() {
    if (!game || !isOnline()) return;
    renderControls();
    const me = mySeat();
    const asking = Object.keys(help.requests).filter((seat) => help.requests[seat].to === me);
    if (!asking.length) {
      $('#help-alert').hidden = true;
      if (help.viewing !== null && overlay.querySelector('.help-view')) hideOverlay(); // they stopped asking
      help.viewing = null;
      return;
    }
    const names = asking.map((s) => game.players[s].name).join(' and ');
    $('#help-alert-text').textContent = `${names} ${asking.length > 1 ? 'need' : 'needs'} your help`;
    $('#help-alert').dataset.seat = asking[0];
    $('#help-alert').hidden = false;
    if (help.viewing !== null && overlay.querySelector('.help-view')) showHelpView(help.viewing); // keep the view fresh
  }

  function showHelpView(seat) {
    help.viewing = seat;
    const p = game.players[seat];
    const tiles = game.rackTiles(p);
    const wasPaused = paused;
    showCard(
      `<div class="help-view"><h2>🙋 ${esc(p.name)} needs help</h2>
       <p class="hint">These are ${esc(p.name)}'s tiles at the start of their turn. Look at the table and tell them what you would play, in your own words.</p>
       <div class="help-rack">${tiles.map((t) => miniTile(t, false)).join('') || '<span class="hint">No tiles.</span>'}</div>
       <div class="actions"><button class="btn big primary" id="help-close">Done</button></div></div>`,
      true
    );
    $('#help-close').onclick = () => {
      help.viewing = null;
      closeCard(wasPaused);
    };
  }
  $('#help-alert-open').addEventListener('click', () => {
    const seat = +$('#help-alert').dataset.seat;
    if (Number.isInteger(seat) && game && game.players[seat]) showHelpView(seat);
  });

  $('#btn-help').addEventListener('click', () => {
    const seat = mySeat();
    if (seat < 0) return;
    if (help.requests[seat]) return C.clearHelp(game.id, seat).then(() => toast('You stopped asking for help.')).catch((err) => toast(err.message));
    const others = config.players.map((p, i) => ({ p, i })).filter(({ p, i }) => p.remote && !p.absent && !p.isAI && i !== seat);
    if (!others.length) return toast('There is nobody else at the table to ask.');
    const wasPaused = paused;
    showCard(
      `<div class="help-view"><h2>🙋 Who can look at your tiles?</h2>
       <p class="hint">They will see the tiles you hold and can help you find a move. You can stop at any time.</p>
       <div class="join-choices">${others.map(({ p, i }) => `<button class="btn big" data-help="${i}">${avatarHtml(p)} ${esc(p.name)}</button>`).join('')}</div>
       <div class="actions"><button class="btn big" id="help-cancel">Cancel</button></div></div>`,
      true
    );
    $('#help-cancel').onclick = () => closeCard(wasPaused);
    overlay.querySelectorAll('[data-help]').forEach((b) => {
      b.onclick = () => {
        C.requestHelp(game.id, seat, +b.dataset.help)
          .then(() => toast(`${game.players[+b.dataset.help].name} can now see your tiles.`))
          .catch((err) => toast('Could not ask: ' + err.message));
        closeCard(wasPaused);
      };
    });
  });

  // Tapping a sort button sorts the rack once. Tapping the same one again
  // keeps the rack sorted that way after every tile drawn; a third tap, or
  // the other button, ends that.
  for (const [id, mode] of [['#btn-sort-runs', 'runs'], ['#btn-sort-groups', 'groups']]) {
    $(id).addEventListener('click', () => {
      if (view === null || game.players[view].isAI || game.over) return;
      const key = `${game.id}/${view}`;
      if (autoSortOf(view) === mode) {
        setAutoSort(view, null);
        lastSort.delete(key);
        toast('Auto-sort is off.');
      } else if (lastSort.get(key) === mode) {
        setAutoSort(view, mode);
        toast('Auto-sort is on for this game: your rack is sorted again after every tile you draw.');
      } else {
        if (autoSortOf(view)) setAutoSort(view, null);
        lastSort.set(key, mode);
      }
      game.sortRack(game.players[view], mode);
      render();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      return saveGame();
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
      e.preventDefault();
      return loadGame();
    }
    if (e.key === 'Enter' && humanTurn() && game.turnStatus().canEnd) $('#btn-end').click();
  });

  // ---- saving and loading ---------------------------------------------------

  const SAVE_EXT = '.rummitime';

  // In the app these go through native dialogs, in a plain browser through
  // a download and a file picker.
  async function writeFile(name, text) {
    if (window.rkFiles) return window.rkFiles.save(name, text);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return name;
  }

  function readFile() {
    if (window.rkFiles) return window.rkFiles.load();
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = SAVE_EXT + ',.rummikub,application/json';
      input.onchange = async () => {
        const file = input.files[0];
        resolve(file ? { name: file.name, text: await file.text() } : null);
      };
      input.oncancel = () => resolve(null);
      input.click();
    });
  }

  async function saveGame() {
    if (!game || !game.turn || game.over || drag) return toast('There is no game in progress to save.');
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '.');
    const text = JSON.stringify(
      {
        app: 'rummi-tummi',
        savedAt: new Date().toISOString(),
        faces: config.players.map((p) => p.face),
        photos: config.players.map((p) => p.photo || null),
        game,
      },
      null,
      1
    );
    try {
      const name = await writeFile(`Rummi Time ${stamp}${SAVE_EXT}`, text);
      if (name) toast(`Game saved to “${name}”.`);
    } catch (err) {
      toast('Could not save the game: ' + err.message);
    }
  }

  async function loadGame() {
    if (drag) return;
    let file;
    try {
      file = await readFile();
    } catch (err) {
      return toast('Could not open the file: ' + err.message);
    }
    if (!file) return;
    let loaded;
    let faces;
    try {
      let data;
      try {
        data = JSON.parse(file.text);
      } catch (err) {
        throw new Error('This file is not a valid saved game (unreadable).');
      }
      if (!data || !['rummi-tummi', 'rummi-tumi', 'lyndas-rummikub', 'tinas-rummikub'].includes(data.app)) throw new Error('This file is not a saved Rummi Time game.');
      loaded = Game.fromJSON(data.game);
      faces = Array.isArray(data.faces) ? data.faces : [];
      faces.photos = Array.isArray(data.photos) ? data.photos : [];
    } catch (err) {
      return toast(err.message);
    }
    resumeGame(loaded, faces, file.name);
  }

  function resumeGame(loaded, faces, name) {
    multiFrom = null;
    turnToken++;
    replayToken++;
    scene = null;
    clearHint();
    hideMoveBox();
    hideOverlay();
    paused = false;
    $('#btn-pause').textContent = '⏸';
    $('#btn-pause').classList.remove('on');
    game = loaded;
    let h = 0;
    let a = 0;
    config = {
      players: game.players.map((p, i) => ({
        name: p.name,
        isAI: p.isAI,
        level: p.level,
        face: typeof faces[i] === 'string' && faces[i].length <= 8 ? faces[i] : p.isAI ? AI_FACES[a++] : HUMAN_FACES[h++],
        // a registered player shows their current picture, otherwise the one saved with the game
        photo: (P.findById(db, p.profileId) || {}).photo || (P.isPhoto((faces.photos || [])[i]) ? faces.photos[i] : null),
        profileId: p.profileId,
      })),
    };
    view = null;
    if (humans() === 0) view = game.current;
    else if (humans() === 1) view = game.players.findIndex((p) => !p.isAI);
    busy = true;
    thinking = -1;
    statusOverride = '';
    buildPlayers();
    buildTiles();
    applyAutoSort();
    renderInstant();
    toast(`Loaded “${name}”.`);
    // a move that was already made only needs the turn to be passed on
    if (!game.over && game.acted) game.nextTurn();
    runTurn();
  }

  $('#btn-save').addEventListener('click', saveGame);
  $('#btn-load').addEventListener('click', loadGame);

  // ---- online ---------------------------------------------------------------

  let online = { ready: false, error: null, connected: false, friends: [], recent: [], queue: null, stopQueue: null, stopRecent: null, stopFriends: null, stopConn: null, clashes: new Set(), rankings: null };

  C.onError((err) => {
    online.error = err.message;
    toast('Online: ' + (err.code === 'PERMISSION_DENIED' ? 'the database refused that change.' : err.message));
  });

  // Signs in, publishes this computer's online players and starts watching
  // their friends. Safe to call again whenever the players change.
  async function goOnline() {
    const mine = P.cloudProfiles(db);
    if (!C.configured() || !mine.length) return;
    try {
      await C.init();
      online.ready = true;
      online.error = null;
      for (const p of mine) {
        await C.publishPlayer(p);
        // a name belongs to whoever registered it first
        if ((await C.claimName(p.name, p.id)) === false && !online.clashes.has(p.id)) {
          online.clashes.add(p.id);
          toast(`Another online player is already called “${p.name}”. Give ${p.name} a different name under Players and statistics.`);
        }
      }
      await C.setPresence(mine.map((p) => p.id), game && config && config.online ? game.id : null);
      watchMyGames();
      enablePush();
      // a Mac or Windows app that is online stays running after its window is closed, to tell its player when it is their turn
      if (window.rkCloud && window.rkCloud.keepRunning) window.rkCloud.keepRunning(true);
      if (online.stopQueue) online.stopQueue();
      online.stopQueue = C.watchQueue((entry) => {
        const had = !!online.queue;
        online.queue = entry;
        if (had && !entry) searchEnded();
        else if (overlay.querySelector('.searching, .multi')) showMultiplayerOrSearch();
      });
      if (online.stopRecent) online.stopRecent();
      online.stopRecent = C.watchRecent(
        mine.map((p) => p.id),
        (list) => {
          online.recent = list;
          if (lobby && lobby.host && overlay.querySelector('.lobby')) refreshLobby();
        }
      );
      if (online.stopFriends) online.stopFriends();
      online.stopFriends = C.watchFriends(
        mine.map((p) => p.id),
        (friends) => {
          online.friends = friends;
          reflectOnline();
        }
      );
      watchInvitations();
      if (!online.stopConn) {
        online.stopConn = C.watchConnection((up) => {
          online.connected = up;
          reflectOnline();
        });
      }
    } catch (err) {
      online.error = err.message;
    }
    reflectOnline();
  }

  function reflectOnline() {
    const summary = L.friendsSummary(online.friends);
    showMultiplayerCount();
    $('#btn-online').classList.toggle('on', online.ready && online.connected);
    $('#btn-online').title = online.ready
      ? L.summaryText(summary) + (online.connected ? '' : ' — reconnecting…')
      : 'Friends online and invitations';
    if (overlay.querySelector('.online-home')) showOnlineHome();
    const line = $('#start-friends');
    if (line) line.textContent = online.ready ? L.summaryText(summary) : 'Random players or friends, on their own devices';
  }

  // The global table (online games only), with this computer's players
  // picked out, and listed underneath when they are not among the top ten.
  function rankingsHtml() {
    if (!online.rankings) return `<p class="hint">${online.rankError ? 'The rankings could not be loaded.' : 'Loading the rankings…'}</p>`;
    if (!online.rankings.length) return '<p class="hint">Nobody has finished an online game yet. The first winner tops the table.</p>';
    const mine = new Set(P.cloudProfiles(db).map((p) => p.id));
    const row = (r) => `<div class="rank-row${mine.has(r.pid) ? ' me' : ''}"><b class="pos">${r.rank}</b><span class="avatar">${esc(r.face)}</span>
        <span class="name">${esc(r.name)}${mine.has(r.pid) ? ' <small>you</small>' : ''}</span>
        <span class="wins">${r.wins} win${r.wins === 1 ? '' : 's'}</span><span class="played">${r.games} game${r.games === 1 ? '' : 's'} · ${Math.round((100 * r.wins) / r.games)}%</span></div>`;
    const top = online.rankings.slice(0, 10);
    const rest = online.rankings.filter((r) => mine.has(r.pid) && !top.includes(r));
    const unranked = P.cloudProfiles(db).filter((p) => !online.rankings.some((r) => r.pid === p.id));
    return `<div class="rank-list">${top.map(row).join('')}${rest.length ? '<div class="rank-gap">⋯</div>' + rest.map(row).join('') : ''}</div>
      ${unranked.length ? `<p class="hint">${esc(unranked.map((p) => p.name).join(', '))}: not ranked yet — finish an online game to join the table.</p>` : ''}`;
  }

  // Fetched when the Online window opens, and again after a finished game.
  async function loadRankings() {
    if (!online.ready || online.rankLoading || (online.rankings && Date.now() - online.rankAt < 60000)) return;
    online.rankLoading = true;
    try {
      online.rankings = await C.readRankings();
      online.rankError = false;
      online.rankAt = Date.now();
    } catch (err) {
      online.rankError = true;
    }
    online.rankLoading = false;
    if ($('#rank-box')) $('#rank-box').innerHTML = rankingsHtml();
  }

  // The Online button.
  // ---- multiplayer: a random game or a private one ------------------------------

  // Multiplayer needs someone registered with a handle. Others arrive here
  // with the registration screen first.
  // Where the Multiplayer screen was opened from, when it was opened from a game: a game on this
  // computer is saved and steps aside (Back resumes it); an online game stays open behind it.
  let multiFrom = null;

  async function openMultiplayer() {
    if (!C.configured()) return toast('Online play is not set up on this computer yet.');
    multiFrom = null;
    if (game && !game.over) {
      if (isOnline()) multiFrom = { kind: 'online', wasPaused: paused };
      else {
        parkLocalGame();
        multiFrom = { kind: 'local' };
      }
    }
    if (!P.me(db)) return showRegister((saved) => (saved ? openMultiplayer() : leaveMultiplayer()));
    if (await ensureOnlinePlayer()) showMultiplayer();
    else if (multiFrom) leaveMultiplayer();
  }

  // Back from the Multiplayer screen: to the game it was opened from, or to the start screen.
  function leaveMultiplayer() {
    const from = multiFrom;
    multiFrom = null;
    if (from && from.kind === 'online' && game && isOnline()) {
      paused = from.wasPaused;
      hideOverlay();
      return render();
    }
    if (from && from.kind === 'local' && settings.parked) return resumeParked();
    showHome();
  }

  // How many players have registered: read from the server now and then, shown
  // wherever a .user-count element is on screen, and nothing if it is unknown.
  let userCount = { n: null, at: 0 };
  async function showUserCount() {
    if (!C.configured()) return;
    // a count that could not be read is tried again next time, one that was read is kept for a minute
    if (userCount.n === null || Date.now() - userCount.at > 60000) userCount = { n: await C.readUserCount(), at: Date.now() };
    const text = L.userCountText(userCount.n);
    overlay.querySelectorAll('.user-count').forEach((el) => (el.textContent = text));
  }

  function showMultiplayer() {
    const me = P.me(db);
    showCard(
      `<div class="multi"><h2>Multiplayer</h2>
       <p class="hint">You are <b>@${esc(me.handle)}</b> · ${me.visibility === 'private' ? 'Private: only people who type your handle can invite you' : 'Public: other players can be matched with you'}</p>
       <div class="modes">
         <button class="mode" id="mp-random" ${online.ready ? '' : 'disabled'}><span class="icon">🎲</span><b>Random game</b><small>Players from the pool · up to a day per turn</small></button>
         <button class="mode" id="mp-private" ${online.ready ? '' : 'disabled'}><span class="icon">🔒</span><b>Private game</b><small>Invite people by their handle</small></button>
         <button class="mode" id="mp-players" ${online.ready ? '' : 'disabled'}><span class="icon">👥</span><b>All players</b><small>See everyone who has registered and challenge them</small></button>
       </div>
       <p class="user-count" title="Players who have registered a handle"></p>
       <div id="start-games">${gamesListHtml(true)}</div>
       <div class="start-links">
         <button class="link" id="mp-profile">👤 My handle and picture…</button>
         <button class="link" id="mp-home">🌐 Friends, invitations and rankings…</button>
         <button class="link" id="mp-blocked">🚫 Blocked players…</button>
       </div>
       <div class="actions"><button class="btn big" id="mp-back">Back</button></div></div>`,
      false,
      'wide'
    );
    bindGamesList(overlay);
    showUserCount();
    $('#mp-back').onclick = leaveMultiplayer;
    if (multiFrom) $('#mp-back').textContent = '← Back to your game';
    $('#mp-home').onclick = showOnlineHome;
    $('#mp-blocked').onclick = showBlockedPlayers;
    $('#mp-profile').onclick = () => showProfile({ ...me }, () => showMultiplayer());
    $('#mp-private').onclick = () => anotherGameOk() && showGameOptions('private', (options) => hostLobby(null, { options }));
    $('#mp-random').onclick = () => anotherGameOk() && showRandomGame();
    $('#mp-players').onclick = () => showPlayers();
    if (online.queue) {
      $('#mp-back').insertAdjacentHTML('beforebegin', `<button class="btn big" id="mp-searching">⏳ Looking for ${online.queue.size} players…</button>`);
      $('#mp-searching').onclick = showSearching;
    }
  }

  // ---- everyone who has registered, to challenge ---------------------------------------

  const directory = { limit: L.DIRECTORY_PAGE, query: '', entries: [], more: false, loading: false, error: '', token: 0 };

  // The list of public players, newest around first, with a search box (a handle or the start
  // of one, or a name) and a Challenge button on each. Private players are not listed: they are
  // only reached by typing their exact handle in a private game.
  function showPlayers({ keepQuery = false } = {}) {
    if (!keepQuery) Object.assign(directory, { limit: L.DIRECTORY_PAGE, query: '', entries: [], more: false, error: '' });
    showCard(
      `<div class="multi players"><h2>👥 All players</h2>
       <p class="hint user-count" title="Players who have registered a handle"></p>
       <input type="text" id="pl-search" class="pl-search" placeholder="Search by handle or name" maxlength="20" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" value="${esc(directory.query)}">
       <div id="pl-list" class="online-list"></div>
       <div class="actions"><button class="btn big" id="pl-back">Back</button></div></div>`,
      false,
      'wide'
    );
    showUserCount();
    $('#pl-back').onclick = showMultiplayer;
    let timer = 0;
    $('#pl-search').addEventListener('input', () => {
      directory.query = $('#pl-search').value;
      clearTimeout(timer);
      timer = setTimeout(() => loadPlayers(true), 350);
    });
    drawPlayers();
    loadPlayers(true);
  }

  async function loadPlayers(reset) {
    if (reset) directory.limit = L.DIRECTORY_PAGE;
    const mine = ++directory.token;
    directory.loading = true;
    directory.error = '';
    drawPlayers();
    try {
      // the start of a handle is looked up on the server; a name is matched in what is loaded
      const typed = directory.query.trim().replace(/^@/, '').toLowerCase();
      const result = await C.listDirectory({ limit: directory.limit, prefix: /^[a-z0-9_]{1,16}$/.test(typed) ? typed : '' });
      if (mine !== directory.token) return;
      directory.entries = result.entries;
      directory.more = result.more;
    } catch (err) {
      if (mine !== directory.token) return;
      directory.error = L.explainCloudError(err);
    }
    directory.loading = false;
    drawPlayers();
  }

  function drawPlayers() {
    const box = overlay.querySelector('#pl-list');
    if (!box) return;
    const mine = P.cloudProfiles(db).map((p) => p.id);
    const list = L.directoryList(directory.entries, { exclude: mine.concat(Object.keys(blocked)), query: directory.query });
    const now = C.serverNow();
    let html = list
      .map(
        (e) => `<div class="online-row"><div class="avatar">${esc(e.face)}</div>
          <div class="name">${esc(e.name)}<small>@${esc(e.handle)}${e.at ? ' · ' + esc(L.lastActiveText(e.at, now)) : ''}</small></div>
          <button class="btn" data-challenge="${esc(e.pid)}">⚔️ Challenge</button>${safetyButton(e.pid)}</div>`
      )
      .join('');
    if (directory.loading && !list.length) html = '<p class="hint">Loading…</p>';
    else if (directory.error) html = `<p class="hint bad">${esc(directory.error)}</p>`;
    else if (!list.length) html = `<p class="hint">${directory.query.trim() ? 'Nobody public matches that. A private player is only found by typing their exact handle in a private game.' : 'No other public players yet.'}</p>`;
    if (directory.more && !directory.loading) html += '<button class="btn" id="pl-more">Show more</button>';
    box.innerHTML = html;
    box.querySelectorAll('[data-challenge]').forEach((b) => (b.onclick = () => challenge(list.find((e) => e.pid === b.dataset.challenge))));
    box.querySelectorAll('[data-safety]').forEach((b) => (b.onclick = () => showPlayerSafety(list.find((e) => e.pid === b.dataset.safety), () => showPlayers({ keepQuery: true }))));
    const more = box.querySelector('#pl-more');
    if (more)
      more.onclick = () => {
        directory.limit = Math.min(directory.limit + L.DIRECTORY_PAGE, L.DIRECTORY_MAX);
        loadPlayers(false);
      };
  }

  // ---- reporting and blocking -------------------------------------------------------

  let blocked = {}; // { pid: name } of the players this account has blocked
  let stopBlocks = null;
  function watchBlocked() {
    if (stopBlocks) stopBlocks();
    stopBlocks = C.watchBlocks((list) => {
      blocked = list;
      if (overlay.querySelector('#pl-list')) drawPlayers();
    });
  }

  const safetyButton = (pid) => `<button class="tool" data-safety="${esc(pid)}" title="Report or block" aria-label="Report or block this player">⋯</button>`;

  // person: { pid, name, handle? }. back: what to show afterwards.
  function showPlayerSafety(person, back) {
    const isBlocked = !!blocked[person.pid];
    const reasons = Object.entries(L.REPORT_REASONS)
      .map(([key, text]) => `<button class="btn" data-report="${key}">${esc(text)}</button>`)
      .join(' ');
    showCard(
      `<div class="multi"><h2>${esc(person.name)}${person.handle ? ` <small>@${esc(person.handle)}</small>` : ''}</h2>
       <div class="label">🚩 Report this player</div>
       <p class="hint">Tell us what is wrong. We look at every report within 24 hours and remove anything that breaks the community rules.</p>
       <div class="actions">${reasons}</div>
       <div class="label">🚫 ${isBlocked ? 'You have blocked this player' : 'Block this player'}</div>
       <p class="hint">A blocked player is hidden from your lists, their invitations are not shown to you, and random games do not put you together.</p>
       <p class="hint bad" id="safety-error"></p>
       <div class="actions">
         <button class="btn big ${isBlocked ? '' : 'danger'}" id="safety-block">${isBlocked ? 'Unblock' : 'Block'}</button>
         <button class="btn big" id="safety-back">Back</button>
       </div></div>`,
      false,
      'wide'
    );
    const failed = (err) => {
      if ($('#safety-error')) $('#safety-error').textContent = L.explainCloudError(err);
    };
    $('#safety-back').onclick = back;
    $('#safety-block').onclick = async () => {
      try {
        if (isBlocked) await C.unblockPlayer(person.pid);
        else await C.blockPlayer(person.pid, person.name);
        blocked = { ...blocked };
        if (isBlocked) delete blocked[person.pid];
        else blocked[person.pid] = person.name;
        toast(isBlocked ? `${person.name} is unblocked.` : `${person.name} is blocked.`);
        back();
      } catch (err) {
        failed(err);
      }
    };
    overlay.querySelectorAll('[data-report]').forEach((b) => {
      b.onclick = async () => {
        try {
          await C.reportPlayer(person.pid, b.dataset.report);
          toast('Thank you. We will look at this within 24 hours.');
          back();
        } catch (err) {
          failed(err);
        }
      };
    });
  }

  function showBlockedPlayers() {
    const rows = Object.entries(blocked)
      .map(([pid, name]) => `<div class="online-row"><div class="avatar">🚫</div><div class="name">${esc(name)}</div><button class="btn" data-unblock="${esc(pid)}">Unblock</button></div>`)
      .join('');
    showCard(
      `<div class="multi"><h2>🚫 Blocked players</h2>
       <div class="online-list">${rows || '<p class="hint">You have not blocked anyone.</p>'}</div>
       <div class="actions"><button class="btn big" id="bl-back">Back</button></div></div>`,
      false,
      'wide'
    );
    $('#bl-back').onclick = showMultiplayer;
    overlay.querySelectorAll('[data-unblock]').forEach((b) => {
      b.onclick = async () => {
        await C.unblockPlayer(b.dataset.unblock).catch(() => {});
        blocked = { ...blocked };
        delete blocked[b.dataset.unblock];
        showBlockedPlayers();
      };
    });
  }

  // A private game for the two of you: pick the options, and the invitation goes out at once.
  function challenge(entry) {
    if (!entry || !anotherGameOk()) return;
    showGameOptions(
      'private',
      async (options) => {
        await hostLobby(null, { options });
        if (!lobby || !lobby.host) return;
        const result = await invitePlayer({ pid: entry.pid, name: entry.name, face: entry.face, photo: null });
        sayInviteResult(result.ok ? `Challenged @${entry.handle} (${entry.name}). The game starts when they accept.` : result.message, result.ok ? 'ok' : 'bad');
      },
      `<p class="hint">Challenge <b>${esc(entry.name)}</b> (@${esc(entry.handle)}). They get an invitation to a private game.</p>`
    );
    $('#go-back').onclick = () => showPlayers({ keepQuery: true });
    $('#go-next').textContent = 'Send challenge';
  }

  const showMultiplayerOrSearch = () => (overlay.querySelector('.searching') ? showSearching() : showMultiplayer());

  // Someone who plays one game at a time finishes it before starting another.
  function anotherGameOk() {
    const me = P.me(db);
    if (me && !me.multi && myGames.size > 0) {
      toast('You play one game at a time. Finish your game, or change this under “My handle and picture”.');
      return false;
    }
    return true;
  }

  // ---- random games -----------------------------------------------------------

  function showRandomGame() {
    const me = P.me(db);
    if (online.queue) return showSearching();
    if (me.visibility === 'private') {
      return toast('Random games are for public players. Change this under “My handle and picture”.');
    }
    showGameOptions(
      'random',
      startRandomSearch,
      `<p class="label">How many players?</p>
       <div class="seg" id="go-size">${[2, 3, 4].map((n) => `<label class="opt"><input type="radio" name="go-size" value="${n}" ${n === 2 ? 'checked' : ''}> ${n}</label>`).join('')}</div>
       <p class="warn">⏳ <b>This can take a long time.</b> Each player has up to a day for every turn, and anyone who does not play in time drops out of the game. Chat is off in random games.</p>`,
      () => ({ size: +overlay.querySelector('input[name=go-size]:checked').value })
    );
  }

  let searchFrom = new Set(); // the games this device was in when it started looking
  async function startRandomSearch(options) {
    const me = P.me(db);
    searchFrom = new Set(myGames.keys());
    try {
      await C.joinQueue({ pid: me.id, size: options.size, hints: options.hints > 0, help: options.help, cols: chooseCols() });
      online.queue = { pid: me.id, size: options.size, hints: options.hints > 0, help: options.help, at: Date.now() };
    } catch (err) {
      return toast('Could not start looking for players: ' + err.message);
    }
    showSearching();
  }

  function showSearching() {
    const q = online.queue;
    if (!q) return showMultiplayer();
    showCard(
      `<div class="searching"><h2>⏳ Looking for players…</h2>
       <p>You asked for a game of <b>${q.size}</b>${q.hints ? ' with hints' : ''}${q.help ? ' and “I need help”' : ''}. Your game starts as soon as enough players are waiting. You can close the app: you will get a notification.</p>
       <p class="warn">Each player has up to a day for every turn, so a random game can take a long time. There is no chat.</p>
       <div class="actions"><button class="btn big" id="sr-stop">Stop looking</button><button class="btn big primary" id="sr-ok">Play something else meanwhile</button></div></div>`,
      false
    );
    $('#sr-stop').onclick = async () => {
      await C.leaveQueue().catch((err) => toast(err.message));
      online.queue = null;
      showMultiplayer();
    };
    $('#sr-ok').onclick = leaveMultiplayer;
  }

  // The request is gone: either a game was made for it, or it was withdrawn.
  function searchEnded() {
    setTimeout(() => {
      const gid = [...myGames.keys()].find((g) => !searchFrom.has(g));
      if (!gid) return overlay.querySelector('.searching') ? showMultiplayer() : undefined;
      toast('Your random game is ready.');
      searchFrom.add(gid);
      if (overlay.querySelector('.searching') && !game) openGame(gid);
      else if (overlay.querySelector('.searching')) showMultiplayer();
    }, 1500);
  }

  // The choices made when a multiplayer game is set up. onDone gets the
  // options as the game record keeps them.
  function showGameOptions(kind, onDone, extraHtml = '', extra = () => ({})) {
    showCard(
      `<div class="multi"><h2>${kind === 'random' ? 'Random game' : 'Private game'}</h2>
       ${extraHtml}
       <label class="opt cloud-opt"><input type="checkbox" id="go-hints"> Allow hints
         <small>Each player can use up to ${L.HINTS_MAX} hints in this game.</small></label>
       <label class="opt cloud-opt"><input type="checkbox" id="go-help"> Allow “I need help”
         <small>A player can ask someone else at the table to look at their tiles and help.</small></label>
       <div class="actions"><button class="btn big" id="go-back">Back</button><button class="btn big primary" id="go-next">${kind === 'random' ? 'Find players' : 'Choose players'}</button></div></div>`,
      false
    );
    $('#go-back').onclick = showMultiplayer;
    $('#go-next').onclick = () => onDone({ ...L.optionsFor(kind, { hints: $('#go-hints').checked, help: $('#go-help').checked }), ...extra() });
  }

  async function openOnline() {
    if (!C.configured()) return toast('Online play is not set up on this computer yet.');
    if (game) return showOnlineHome(); // during a game: no new players are set up
    if (await ensureOnlinePlayer()) showOnlineHome();
  }

  function showOnlineHome() {
    const mine = P.cloudProfiles(db);
    const summary = L.friendsSummary(online.friends);
    const pill = (state) => `<span class="pill ${state}">${state === 'playing' ? 'Playing now' : state === 'online' ? 'Online' : 'Offline'}</span>`;
    let body;
    if (!C.configured()) {
      body = `<p class="hint">Online play is not set up yet. Follow <b>docs/online.md</b> once, then paste the connection details into <b>src/config.js</b>.</p>`;
    } else if (!mine.length) {
      body = `<p class="hint">Nobody on this computer plays online yet. Register a player and tick <b>Plays online from this device</b>.</p>`;
    } else {
      const you = mine
        .map((p) => `<div class="online-row"><div class="avatar">${avatarHtml(p)}</div><div class="name">${esc(p.name)}</div>
            <span class="pill ${online.ready && online.connected ? 'online' : 'offline'}">${online.ready ? (online.connected ? 'Online' : 'Reconnecting…') : online.error ? 'Not connected' : 'Connecting…'}</span></div>`)
        .join('');
      const friends = summary.list
        .filter((f) => !blocked[f.pid])
        .map((f) => `<div class="online-row"><div class="avatar">${avatarHtml(f)}</div><div class="name">${esc(f.name)}<small>${esc(L.lastAvailableText(f.presence, C.serverNow()))}</small></div>${pill(f.state)}
            ${f.state === 'online' ? `<button class="tool" data-invite-friend="${f.pid}">Invite to join my game</button>` : ''}${safetyButton(f.pid)}</div>`)
        .join('');
      body = `<div class="online-status">${esc(L.summaryText(summary))}</div>
        <div class="actions online-actions">
          <button class="btn big primary" id="online-host" ${online.ready ? '' : 'disabled'}>🎲 Start an online game</button>
          <div class="menu-wrap">
            <button class="btn big" id="online-invite" ${online.ready ? '' : 'disabled'}>✉️ Invite a friend ▾</button>
            <div class="menu" id="invite-menu" hidden>
              ${onMac ? '<button data-invite-by="sms">💬 Send by iMessage</button>' : ''}
              <button data-invite-by="mail">✉️ Send by email</button>
              <button data-invite-by="copy">📋 Copy an invitation link</button>
            </div>
          </div>
          <button class="btn big" id="online-join">🔗 Join with a link</button>
        </div>
        <h3>You</h3><div class="online-list">${you}</div>
        <div class="invite-bar devices-bar"><button class="tool" id="link-make">📱 Play on another device too…</button><button class="tool" id="link-use">I already play on another device…</button><button class="tool" id="log-out-online">🔓 Log out…</button></div>
        ${appleRowHtml()}
        ${myGames.size || settings.parked ? `<h3>Your games</h3><div class="games-box">${gamesListHtml(false)}</div>` : ''}
        <h3>Rankings</h3><div id="rank-box">${rankingsHtml()}</div>
        <h3>Recent players</h3><div class="online-list">${friends || '<p class="hint">People appear here after you have played a game online together.</p>'}</div>
        ${online.error ? `<p class="hint">${esc(online.error)}</p>` : ''}`;
    }
    const wasPaused = paused;
    if (game && !game.over) paused = true;
    showCard(
      `<div class="online-home"><h2>🌐 Online</h2>${body}
       <div class="actions"><button class="btn big primary" id="online-close">Close</button></div></div>`,
      true
    );
    $('#online-close').onclick = () => closeCard(wasPaused);
    if ($('#online-invite')) {
      $('#online-invite').onclick = () => ($('#invite-menu').hidden = !$('#invite-menu').hidden);
      overlay.querySelectorAll('[data-invite-by]').forEach((b) => (b.onclick = () => quickInvite(b.dataset.inviteBy, '')));
    }
    if ($('#online-join')) $('#online-join').onclick = () => showPasteLink(openOnline);
    if ($('#link-make')) $('#link-make').onclick = showLinkCode;
    if ($('#link-use')) $('#link-use').onclick = () => showUseCode(() => showOnlineHome());
    loadAppleRow();
    if ($('#log-out-online')) $('#log-out-online').onclick = () => confirmLogOut(showOnlineHome);
    bindGamesList(overlay);
    loadRankings();
    if ($('#online-host')) $('#online-host').onclick = () => hostLobby();
    overlay.querySelectorAll('[data-invite-friend]').forEach((b) => (b.onclick = () => hostLobby(b.dataset.inviteFriend)));
    overlay.querySelectorAll('[data-safety]').forEach((b) => (b.onclick = () => showPlayerSafety(summary.list.find((f) => f.pid === b.dataset.safety), showOnlineHome)));
  }

  // ---- push notifications (iPhone, iPad and Android; the Mac and Windows apps use the system's own) -------------------------------------
  //
  // "Your turn" and invitations reach a closed app through Apple's push
  // service (iPhone, iPad) or Firebase Cloud Messaging (Android): the device's
  // token is kept with the account, and a small function at Firebase sends the
  // notifications (functions/index.js). A Mac or Windows app has no token; it
  // keeps running in the background and shows the system's own notification.

  let pushAsked = false;
  // Asks iOS for permission (once; after that it only refreshes the token) and
  // keeps the device's token with the account. true once the token is saved.
  async function enablePush() {
    if (!window.rkPush || pushAsked) return false;
    pushAsked = true;
    try {
      const reg = await window.rkPush.register();
      if (reg && reg.token) {
        await C.savePushToken(reg.token, reg.env === 'sandbox' ? 'sandbox' : reg.env === 'fcm' ? 'fcm' : 'production');
        return true;
      }
    } catch (err) {
      // no push on this device: the banner inside the game still works
    }
    return false;
  }

  // The Notifications row in Settings: what iOS says, and the one thing to do about it.
  async function bindNotifications(row) {
    const text = row.querySelector('.notif-text');
    const button = row.querySelector('.notif-btn');
    const show = (state) => {
      const info = RK.menu.notificationRow(state, window.rkPush.kind === 'desktop' ? 'desktop' : true);
      text.textContent = info.text;
      button.hidden = !info.action;
      button.textContent = info.action === 'settings' ? 'Open Settings' : 'Turn on notifications';
      button.onclick = async () => {
        if (info.action === 'settings') return window.rkPush.openSettings().catch(() => {});
        pushAsked = false; // ask again, now
        await enablePush();
        refresh();
      };
    };
    // a test from the server, to see whether notifications reach this account's devices and, if not, why
    const test = row.querySelector('.notif-test');
    const result = row.querySelector('.notif-result');
    if (window.rkPush.kind !== 'desktop') {
      test.hidden = !online.ready;
      test.onclick = async () => {
        test.disabled = true;
        result.textContent = 'Sending…';
        const r = await C.testPush();
        test.disabled = false;
        if (!row.isConnected) return;
        if (!r) result.textContent = 'No answer from the server. The notification functions are probably not deployed yet (firebase deploy --only functions), or the project is not on the Blaze plan.';
        else if (!r.devices) result.textContent = 'No phone or tablet is registered for notifications yet. Open the game online once and allow notifications, then try again.';
        else if (r.sent === r.devices) result.textContent = `Sent to ${r.devices} device${r.devices === 1 ? '' : 's'}: it should arrive in a moment.`;
        else result.textContent = `Not delivered: ${(r.failed.map(L.explainPushFailure).join(' ') || 'unknown reason')} (${r.sent} of ${r.devices} devices reached.)`;
      };
    }
    const refresh = async () => {
      let state = null;
      try {
        state = await window.rkPush.status();
      } catch (err) {
        state = null;
      }
      if (!row.isConnected) return;
      show(state);
      // already allowed: make sure this device's token is with the account
      if (state === 'granted' && online.ready) {
        pushAsked = false;
        enablePush();
      }
    };
    refresh();
  }

  // the online game on screen, for the iPhone and iPad app: a notification about it is not shown
  // on top of the game's own banner ("" when there is none)
  window.__rkShowingGame = () => (game && isOnline() && !game.over && !document.hidden ? String(settings.currentGame || '') : '');

  // a notification was tapped: open that game
  window.__rkOpenGame = (gid) => {
    if (!L.isId(gid)) return;
    const go = () => (online.ready ? openGame(gid) : setTimeout(go, 500));
    go();
  };

  // ---- the same players on several devices ---------------------------------------

  // On the device that already plays: a code for the other device.
  async function showLinkCode() {
    showCard(`<h2>📱 Play on another device</h2><p class="hint">Preparing a code…</p>`, true);
    let link;
    try {
      link = await C.makeLinkCode();
    } catch (err) {
      showCard(`<h2>📱 Play on another device</h2><p class="hint">${esc(err.message)}</p><div class="actions"><button class="btn big primary" id="link-back">Back</button></div>`, true);
      $('#link-back').onclick = showOnlineHome;
      return;
    }
    const pretty = link.code.slice(0, 4) + '-' + link.code.slice(4);
    showCard(
      `<h2>📱 Play on another device</h2>
       <p>On the other iPhone, iPad, Mac or PC, open the game, choose <b>Online</b>, then <b>I already play on another device</b>, and enter this code:</p>
       <div class="link-code">${pretty}</div>
       <p class="hint">Good for <span id="link-left">10:00</span>. Your players, games and rankings will be on both devices; you can move in a game from either one.</p>
       <div class="actions"><button class="btn big" id="link-copy">📋 Copy code</button><button class="btn big primary" id="link-back">Done</button></div>`,
      true
    );
    const tick = setInterval(() => {
      const el = $('#link-left');
      if (!el) return clearInterval(tick);
      el.textContent = L.fmtElapsed(link.until - C.serverNow());
      if (C.serverNow() > link.until) {
        clearInterval(tick);
        showOnlineHome();
      }
    }, 1000);
    $('#link-copy').onclick = () => navigator.clipboard.writeText(pretty).then(() => toast('Code copied.'), () => toast(pretty));
    $('#link-back').onclick = () => (clearInterval(tick), showOnlineHome());
  }

  // On the new device: enter the code, and this device plays as the same
  // players. done(true) when it worked.
  function showUseCode(done) {
    const own = P.cloudProfiles(db);
    showCard(
      `<h2>📱 I already play on another device</h2>
       <p>On that device, open <b>Online</b> and choose <b>Play on another device too</b>. Enter the code it shows:</p>
       <div class="link-entry"><input id="link-input" maxlength="9" placeholder="ABCD-EFGH" autocapitalize="characters" autocomplete="off" spellcheck="false"></div>
       ${own.length ? `<p class="hint">${esc(own.map((p) => p.name).join(', '))} will stop being ${own.length === 1 ? 'an online player' : 'online players'} on this device: it will play as the players from the other device instead.</p>` : ''}
       <p class="hint" id="link-error"></p>
       <div class="actions"><button class="btn big" id="link-cancel">Cancel</button><button class="btn big primary" id="link-go">Use this code</button></div>`,
      false,
      'pf'
    );
    $('#link-cancel').onclick = () => done(false);
    $('#link-go').onclick = async () => {
      $('#link-go').disabled = true;
      $('#link-error').textContent = '';
      try {
        if (!C.configured()) throw new Error('Online play is not set up on this device.');
        const players = await C.useLinkCode($('#link-input').value);
        if (!players.length) throw new Error('That account has no online players yet.');
        await adoptAccount(players);
        toast(`This device now plays as ${players.map((p) => p.name).join(', ')}.`);
        done(true);
      } catch (err) {
        $('#link-go').disabled = false;
        $('#link-error').textContent = err.message;
      }
    };
  }

  // This device now plays as another account (a code, or an Apple ID that account carries): its
  // own online players belonged to its old identity, and the account's players come in.
  // Everything of the old account goes, as on logging out: its watchers, games, lobby and
  // invitations, and its players leave this device (they stay with that account online). The
  // account's players come in, and one of them is the one this device plays as.
  async function adoptAccount(players) {
    const theirs = new Set(players.map((p) => p.id));
    stopAccount();
    forgetPlayers(P.cloudProfiles(db).filter((p) => !theirs.has(p.id)));
    players.forEach((p) => P.adoptProfile(db, p));
    for (const p of db.profiles) if (theirs.has(p.id)) p.cloud = true;
    if (!theirs.has(db.me)) db.me = players.length ? players[0].id : null;
    await saveDb();
    pushAsked = false; // notifications now belong to the other device's account
    await goOnline();
    reflectOnline();
  }

  // ---- Sign in with Apple: an Apple ID as the key to the account -----------------
  //
  // Optional. An Apple ID tied to the account lets any device signed in with it
  // play as the same players, in the same games, without a code. On an iPhone,
  // iPad or the Mac App Store app it is Apple's own sheet; the desktop and
  // Android apps do the sign-in in the browser, which comes back to the app with
  // a rummi-tummi://auth link.

  const SIGNIN_URL = 'https://lyndas-rummikub.web.app/signin.html';
  // a plain browser has no app for the link back to open
  const appleHere = () => !!(window.rkApple || window.rkCloud);
  const appleMark = /Mac|iPhone|iPad/.test(navigator.platform) ? '\uF8FF ' : ''; // Apple's logo exists only in Apple's own fonts

  // A sign-in started here sends a one-time value through the browser, and the
  // link that comes back must carry it. Any other sign-in link was not asked
  // for by this app (someone may be trying to tie their own Apple ID to this
  // account, or switch it to theirs) and is ignored.
  const AUTH_STATE_KEY = 'rk-auth-state';
  const AUTH_STATE_TTL_MS = 15 * 60 * 1000;
  let authStateHere = null; // { state, at }, when the browser's storage is unavailable
  let appleDone = null; // where a sign-in in the browser carries on when it comes back
  function newAuthState() {
    const pending = { state: RK.newId(), at: Date.now() };
    authStateHere = pending;
    try {
      localStorage.setItem(AUTH_STATE_KEY, JSON.stringify(pending));
    } catch (err) {
      // kept in memory only
    }
    return pending.state;
  }
  // true once for the value of the sign-in started here; it cannot be used again
  function takeAuthState(state) {
    let pending = authStateHere;
    try {
      pending = JSON.parse(localStorage.getItem(AUTH_STATE_KEY)) || pending;
    } catch (err) {
      // the in-memory value decides
    }
    if (!state || !pending || pending.state !== state || !(Date.now() - pending.at < AUTH_STATE_TTL_MS)) return false;
    authStateHere = null;
    try {
      localStorage.removeItem(AUTH_STATE_KEY);
    } catch (err) {
      // nothing stored
    }
    return true;
  }

  // done(outcome) once it is over: 'linked' (this account now carries the Apple ID), 'switched'
  // (this device now plays as the Apple ID's account) or false.
  async function signInWithAppleId(done) {
    if (!C.configured()) return toast('Online play is not set up on this device.'), done(false);
    if (window.rkApple) {
      let apple;
      try {
        apple = await window.rkApple.signIn();
        if (!apple || !apple.idToken) throw new Error('Apple did not return a sign-in.');
      } catch (err) {
        return showSignInProblem(err, done);
      }
      return finishAppleSignIn(() => C.signInWithApple(apple), done, () => window.rkApple.signIn());
    }
    appleDone = done;
    await openExternal(`${SIGNIN_URL}?provider=apple&state=${newAuthState()}`);
    toast('Finish signing in with Apple in your browser — the game carries on here when it is done.');
  }

  // the link the browser comes back with
  function handleAuthUrl(url) {
    const auth = L.parseAuthUrl(url, RK.CLOUD.scheme);
    if (!takeAuthState(auth.state)) return toast('That sign-in link was not started here, so it was ignored.');
    const done = appleDone || (() => showOnlineHome());
    appleDone = null;
    if (auth.error) return showSignInProblem(auth.error, done);
    finishAppleSignIn(() => C.signInWithCredentialJson(auth.credential, 'Apple'), done);
  }

  // Asks before this device's players give way to the ones the Apple ID carries.
  function confirmAppleSwitch(own) {
    return new Promise((resolve) => {
      const names = esc(own.map((p) => p.name).join(', '));
      const ways = C.signedInWith();
      // with no Apple ID and no code tied to it, nothing brings this device's account back
      const lost = !ways.includes('apple.com') && !ways.includes('password');
      const chips = own.map((p) => `<span class="as-chip"><span class="as-face">${avatarHtml(p)}</span>${esc(p.name)}</span>`).join('');
      showCard(
        `<div class="as-badge" aria-hidden="true">${appleMark.trim() || '🔑'}</div>
         <h2>Welcome back</h2>
         <p>This Apple ID already has players on another device. Switch to them to pick up their games, friends and rankings here.</p>
         <div class="as-leaving"><small>Leaving this device</small><div class="as-chips">${chips}</div></div>
         <p class="as-note${lost ? ' warn' : ''}">${
           lost
             ? `${names} ${own.length === 1 ? 'is' : 'are'} not tied to an Apple ID or another device, so ${own.length === 1 ? 'it' : 'they'} cannot be brought back after the switch.`
             : `${names} ${own.length === 1 ? 'stays' : 'stay'} with ${own.length === 1 ? 'its' : 'their'} own account, for when you log back in.`
         }</p>
         <div class="as-actions">
           <button class="apple-btn big" id="as-yes">${appleMark}Continue with this Apple ID</button>
           <button class="link" id="as-no">Keep ${names} instead</button>
         </div>`,
        false,
        'apple-card'
      );
      $('#as-no').onclick = () => resolve(false);
      $('#as-yes').onclick = () => resolve(true);
    });
  }

  // again: a fresh sign-in from Apple's sheet, for when the first one is used up before the switch
  async function finishAppleSignIn(signIn, done, again) {
    try {
      await C.init();
      const result = await signIn();
      if (result.linked) {
        online.apple = undefined;
        const mine = P.cloudProfiles(db);
        toast(mine.length ? `Signed in with Apple. ${mine.map((p) => p.name).join(', ')} now ${mine.length === 1 ? 'follows' : 'follow'} your Apple ID to every device you sign in on.` : 'Signed in with Apple. The player you make next follows your Apple ID to your other devices.');
        return done('linked');
      }
      const own = P.cloudProfiles(db);
      if (own.length && game && isOnline() && !game.over) return toast('Finish or leave your online game first, then sign in with Apple again.'), done(false);
      if (own.length && !(await confirmAppleSwitch(own))) return done(false);
      const { players } = await result.switchTo(again);
      await adoptAccount(players);
      toast(players.length ? `Signed in with Apple: this device now plays as ${players.map((p) => p.name).join(', ')}.` : 'Signed in with Apple. That Apple ID has no players yet: make one, and it follows the Apple ID.');
      done('switched');
    } catch (err) {
      // a switch that fell through may have taken this phone's notifications off the account
      pushAsked = false;
      if (online.ready) enablePush();
      showSignInProblem(err, done);
    }
  }

  // A sign-in that went wrong stays on screen until it has been read (a toast went by too fast to
  // read), in plain words. Cancelling Apple's sheet says nothing.
  function showSignInProblem(err, done) {
    const text = L.explainSignInError(err);
    if (!text) return done(false);
    showCard(
      `<h2>${appleMark}Sign in with Apple did not work</h2>
       <p>${esc(text)}</p>
       ${err && err.code ? `<p class="hint">${esc(String(err.code).slice(0, 60))}</p>` : ''}
       <div class="actions"><button class="btn big primary" id="sp-ok">OK</button></div>`,
      false
    );
    $('#sp-ok').onclick = () => done(false);
  }

  // The Apple ID row in the Online window: tied to the account, or a button to tie one.
  function appleRowHtml() {
    if (!appleHere() || !online.ready) return '';
    const apple = online.apple;
    if (apple === undefined) return '<div class="account-row" id="apple-row"><small>Checking the Apple ID…</small></div>';
    const mine = P.cloudProfiles(db);
    if (apple) {
      const names = mine.map((p) => p.name).join(', ');
      return `<div class="account-row" id="apple-row"><span class="pill online">${appleMark}Signed in with Apple${apple.email ? ` as ${esc(apple.email)}` : ''}</span>
        <small>${names ? `${esc(names)} ${mine.length === 1 ? 'follows' : 'follow'} this Apple ID` : 'Your players follow this Apple ID'}: sign in with it on another iPhone, iPad, Mac or PC to play the same games there.</small></div>`;
    }
    return `<div class="account-row" id="apple-row"><button class="apple-btn" id="apple-signin">${appleMark}Sign in with Apple</button>
      <small>Optional — ties your players to your Apple ID, so you can play the same games on all your devices by signing in with it there.</small></div>`;
  }

  // "My handle and picture": which Apple ID the account is signed in with (its email), and the
  // button to sign in with Apple or to log out. back: this screen again; gone: when the player is no
  // longer on this device (logged out).
  async function fillProfileApple(row, back, gone) {
    try {
      await C.init();
      online.apple = await C.appleAccount();
    } catch (err) {
      online.apple = null;
    }
    if (!row.isConnected) return;
    const apple = online.apple;
    row.innerHTML = apple
      ? `<span class="pill online">${appleMark}Signed in with Apple</span>
         <span class="apple-email">${apple.email ? esc(apple.email) : 'Apple did not share an email address'}</span>
         <button type="button" class="btn ghost" id="pf-logout">🔓 Log out…</button>
         ${/@privaterelay\.appleid\.com$/i.test(apple.email) ? '<small>This is the private address Apple made for the game (Hide My Email); mail to it reaches your Apple ID’s inbox.</small>' : ''}
         ${apple.email ? '' : '<small>To show it here, remove the game under Settings › Apple Account › Sign in with Apple on an iPhone or iPad, then sign in with Apple again.</small>'}`
      : `<button type="button" class="apple-btn" id="pf-apple-in">${appleMark}Sign in with Apple</button>
         <small>Not signed in. Sign in to keep your players with your Apple ID and log in with it on your other devices.</small>`;
    if ($('#pf-logout')) $('#pf-logout').onclick = () => confirmLogOut(back, gone);
    if ($('#pf-apple-in')) {
      $('#pf-apple-in').onclick = () => {
        $('#pf-apple-in').disabled = true;
        signInWithAppleId(() => back());
      };
    }
  }

  // reads whether the account carries an Apple ID, then redraws the row
  async function loadAppleRow() {
    if (!appleHere() || !online.ready || online.apple !== undefined) return bindAppleRow();
    online.apple = await C.appleAccount().catch(() => null);
    const row = $('#apple-row');
    if (row) row.outerHTML = appleRowHtml();
    bindAppleRow();
  }

  function bindAppleRow() {
    const b = $('#apple-signin');
    if (!b) return;
    b.onclick = () => {
      b.disabled = true;
      signInWithAppleId(() => showOnlineHome());
    };
  }

  // Ratings decide much of where the App Store lists the game in a search. Apple's own prompt is
  // asked for at a happy moment: right after a win, once someone has finished a few games, and
  // not more than every four months from here (Apple itself shows it at most three times a year).
  const REVIEW_GAP_MS = 120 * 24 * 60 * 60 * 1000;
  function askForRating() {
    if (!window.rkReview || db.games.length < 3 || Date.now() - settings.reviewAskedAt < REVIEW_GAP_MS) return;
    settings.reviewAskedAt = Date.now();
    saveSettings();
    setTimeout(() => window.rkReview.ask().catch(() => {}), 2500); // once the result is on screen
  }

  // ---- logging in and out --------------------------------------------------------
  //
  // Logging out: this device stops playing as the account's players and forgets them here. Their
  // games, rankings and friends stay with the account online, and Sign in with Apple (or a code
  // from a device that still plays as them) brings them back. An account with no way back in is
  // only logged out after a warning, with the offer to tie an Apple ID first.

  function confirmLogOut(back, afterLogOut) {
    if (game && isOnline() && !game.over) return toast('Finish or leave your online game first.');
    if (lobby) return toast('Leave the lobby first.');
    const mine = P.cloudProfiles(db);
    if (!mine.length) return showLogIn(back);
    const names = esc(mine.map((p) => p.name).join(', '));
    const ways = C.signedInWith();
    const viaApple = ways.includes('apple.com');
    const viaCode = ways.includes('password');
    const way = viaApple
      ? 'To log back in, choose <b>Log in</b> and <b>Sign in with Apple</b> with the same Apple ID.'
      : viaCode
        ? `To log back in, you need a code from another device that still plays as ${names} (<b>Play on another device too</b> there).`
        : `<b>Nothing can bring ${names} back to this device</b>: no Apple ID is tied to the account, and no other device plays as them.${appleHere() ? ' Sign in with Apple first, so you can log back in with it.' : ''}`;
    const risky = !viaApple && !viaCode;
    showCard(
      `<h2>🔓 Log out on this device?</h2>
       <p>This device stops playing as <b>${names}</b>. Their games, rankings and friends stay with the account, for when you log back in.</p>
       <p class="hint">${way}</p>
       <p class="hint" id="lo-status"></p>
       <div class="actions"><button class="btn big" id="lo-no">Cancel</button>
         ${risky && appleHere() ? `<button class="apple-btn big" id="lo-apple">${appleMark}Sign in with Apple first</button>` : ''}
         <button class="btn big ${risky ? 'danger' : 'primary'}" id="lo-yes">Log out</button></div>`,
      true
    );
    $('#lo-no').onclick = () => (back ? back() : showStart());
    if ($('#lo-apple')) $('#lo-apple').onclick = () => signInWithAppleId(() => confirmLogOut(back));
    $('#lo-yes').onclick = async () => {
      if (risky && $('#lo-yes').dataset.sure !== 'yes') {
        $('#lo-yes').dataset.sure = 'yes';
        $('#lo-yes').textContent = `Log out and lose ${mine.length === 1 ? 'this player' : 'these players'}`;
        return;
      }
      $('#lo-yes').disabled = $('#lo-no').disabled = true;
      $('#lo-status').textContent = 'Logging out…';
      await logOut();
      toast('Logged out. Choose Log in (☰ on the start screen) to play as them again.');
      if (afterLogOut) afterLogOut();
      showStart();
    };
  }

  // Stops everything this device watches for the account it is signed in as.
  function stopAccount() {
    stopLobby();
    for (const k of ['stopQueue', 'stopRecent', 'stopFriends', 'stopConn', 'stopInbox']) {
      if (online[k]) online[k]();
      online[k] = null;
    }
    if (stopMyGames) stopMyGames();
    stopMyGames = null;
    myGames.forEach((entry) => entry.stop && entry.stop());
    myGames.clear();
    inbox = [];
    shownInvite = null;
    online.queue = null;
    online.friends = [];
    online.recent = [];
    online.ready = false;
    online.rankings = null;
    online.apple = undefined;
    online.clashes.clear();
  }

  // The account's players leave this device. They come back, with their statistics here, when
  // the account signs in again.
  function forgetPlayers(gone) {
    if (!gone.length) return;
    const ids = new Set(gone.map((p) => p.id));
    for (const p of gone) P.removeProfile(db, p.id);
    settings.currentGame = null;
    settings.hostedGames = [];
    if (settings.parked && settings.parked.players.some((p) => ids.has(p.profileId))) settings.parked = null;
    saveSettings();
  }

  async function logOut() {
    const mine = P.cloudProfiles(db);
    stopAccount();
    // this phone stops getting the account's notifications
    await C.clearPushToken().catch(() => {});
    pushAsked = false;
    await C.signOut().catch(() => {});
    forgetPlayers(mine);
    await saveDb();
    if (window.rkCloud && window.rkCloud.keepRunning) window.rkCloud.keepRunning(false);
    reflectOnline();
  }

  // Logging in: play as players the account already has, through the Apple ID tied to it or a
  // code from a device that plays as them.
  function showLogIn(back) {
    if (!C.configured()) return toast('Online play is not set up on this device.');
    showCard(
      `<h2>🔑 Log in</h2>
       <p>Play here as the players you already have on another device.</p>
       <div class="join-choices">
         ${appleHere() ? `<button class="apple-btn big" id="li-apple">${appleMark}Sign in with Apple</button>` : ''}
         <button class="btn big" id="li-code">📱 Enter a code from another device…</button></div>
       ${appleHere() ? '<p class="hint">Sign in with the Apple ID you tied to your players. A new Apple ID is tied to the player you make next.</p>' : ''}
       <button class="link" id="li-cancel">Cancel</button>`,
      false
    );
    const after = (outcome) => {
      if (!outcome) return showLogIn(back);
      if (P.cloudProfiles(db).length) return showStart();
      openOnline(); // an account without players yet: make one
    };
    if ($('#li-apple')) {
      $('#li-apple').onclick = () => {
        $('#li-apple').disabled = true;
        signInWithAppleId(after);
      };
    }
    $('#li-code').onclick = () => showUseCode((ok) => after(ok && 'switched'));
    $('#li-cancel').onclick = () => (back ? back() : showStart());
  }

  // At the start: someone who plays online without an Apple ID is offered to tie one, as the way
  // to log back in and to play as the same players on other devices. Resolves to true when the
  // offer was shown.
  function maybeOfferApple() {
    if (!appleHere() || !online.ready || settings.appleNever || game || !P.cloudProfiles(db).length) return false;
    if (C.signedInWith().includes('apple.com')) return false;
    if (!overlay.querySelector('#app-version')) return false; // only over the first screen
    const names = esc(P.cloudProfiles(db).map((p) => p.name).join(', '));
    const done = () => (showStart(), scheduleActiveGames()); // then the games under way, as on any start
    showCard(
      `<h2>${appleMark}Keep ${names} safe with your Apple ID?</h2>
       <p>Tie ${names} to your Apple ID. Then you can log back in if you log out or get a new device, and play the same games on your iPhone, iPad, Mac or PC by signing in with it there.</p>
       <p class="hint">The game asks Apple for no name and no email address.</p>
       <div class="actions"><button class="btn big" id="ao-never">Don't ask again</button><button class="btn big" id="ao-later">Not now</button>
         <button class="apple-btn big" id="ao-yes">${appleMark}Sign in with Apple</button></div>`,
      false
    );
    $('#ao-yes').onclick = () => {
      $('#ao-yes').disabled = true;
      signInWithAppleId(done);
    };
    $('#ao-later').onclick = done;
    $('#ao-never').onclick = () => {
      settings.appleNever = true;
      saveSettings();
      done();
    };
    return true;
  }

  // ---- online play: invitations, lobby and game start ------------------------------

  const isOnline = () => !!(config && config.online);
  const myPerson = (profile) => ({ pid: profile.id, device: C.deviceId(), name: profile.name, face: profile.face });
  let lobby = null; // the lobby this computer is in, as host or guest
  let inbox = [];
  let shownInvite = null; // token of the invitation popup on screen
  let dealing = false; // tiles wait at the pool until the opening draw is over

  function stopLobby() {
    if (!lobby) return;
    clearInterval(lobby.tick);
    for (const off of lobby.stops) off();
    lobby.invites.forEach((inv) => inv.stop && inv.stop());
    lobby = null;
  }

  // ---- host side ----

  // Opens a lobby with this computer's online players seated; invitePid, if
  // given, is a friend to invite straight away.
  async function hostLobby(invitePid, { show = true, options = null } = {}) {
    const mine = P.cloudProfiles(db);
    if (!online.ready || !mine.length) return toast('Go online first — register a player who plays online from this device.');
    if (lobby && lobby.host) {
      if (invitePid) inviteFriend(invitePid);
      return show ? showLobby() : undefined;
    }
    stopLobby();
    try {
      const name = L.defaultGameName(mine[0].name, myGames.size + 1);
      const gid = await C.createGame(myPerson(mine[0]), name, options);
      lobby = { gid, name, host: true, options: L.cleanOptions(options), hostPerson: myPerson(mine[0]), seats: {}, invites: new Map(), meta: null, createdAt: C.serverNow(), stops: [], tick: 0 };
      for (let i = 0; i < Math.min(mine.length, 3); i++) {
        const seat = { ...myPerson(mine[i]), token: null, status: 'ready', at: 0 };
        await C.setSeat(gid, i, seat);
        lobby.seats[String(i)] = seat; // known before the database echoes it back
      }
      lobby.stops.push(C.watchSeats(gid, (seats) => lobby && lobby.gid === gid && ((lobby.seats = seats), refreshLobby())));
      lobby.stops.push(C.watchMeta(gid, (meta) => lobby && lobby.gid === gid && ((lobby.meta = meta), refreshLobby())));
      lobby.tick = setInterval(tickLobby, 1000);
      if (invitePid) await inviteFriend(invitePid);
      if (show) showLobby();
    } catch (err) {
      toast('Could not open a lobby: ' + err.message);
    }
  }

  async function inviteFriend(pid) {
    const f = online.friends.find((x) => x.pid === pid) || online.recent.find((x) => x.pid === pid);
    return invitePlayer(f);
  }

  // A computer player at the table: played by this computer (the host's), so the table needs
  // this computer to have the game open when it is the computer's turn.
  async function addComputer() {
    if (!lobby || !lobby.host) return;
    const pending = [...lobby.invites.values()].map((e) => e.invite);
    const seat = L.freeSeat(lobby.seats, pending);
    if (seat === null) return toast(`The table is full: ${L.MAX_PLAYERS} players at most.`);
    if (L.computersIn(lobby.seats) >= L.MAX_COMPUTERS) return toast(`At most ${L.MAX_COMPUTERS} computer players.`);
    const taken = new Set([...Object.values(lobby.seats).filter(Boolean).map((x) => x.name), ...[...lobby.invites.values()].map((e) => e.name)].map((n) => String(n).toLowerCase()));
    const name = RK.shuffle(AI_NAMES.filter((n) => !taken.has(n.toLowerCase())))[0] || 'Computer';
    const record = { ...L.computerPerson({ pid: RK.newId(), device: C.deviceId(), name, level: 3 }), token: null, status: 'ready', at: 0 };
    lobby.seats[seat] = record; // known before the database echoes it back
    refreshLobby();
    try {
      await C.setSeat(lobby.gid, seat, record);
    } catch (err) {
      delete lobby.seats[seat];
      refreshLobby();
      toast('Could not add a computer player: ' + L.explainCloudError(err));
    }
  }

  async function setComputerLevel(seat, level) {
    const record = lobby && lobby.seats[seat];
    if (!record || !record.ai) return;
    record.level = level;
    try {
      await C.setSeat(lobby.gid, seat, record);
    } catch (err) {
      toast('Could not change the level: ' + L.explainCloudError(err));
    }
  }

  // Invites one person, a friend or someone found by handle: { pid, name, face, photo }
  async function invitePlayer(f) {
    const pid = f && f.pid;
    const refuse = (msg) => (toast(msg), { ok: false, message: msg });
    if (!lobby || !lobby.host || !f) return { ok: false, message: 'There is no game to invite them to.' };
    if (P.cloudProfiles(db).some((p) => p.id === pid)) return refuse('That is you: you are already at the table.');
    if (Object.values(lobby.seats).some((x) => x && x.pid === pid) || [...lobby.invites.values()].some((e) => e.toPid === pid)) return refuse(`${f.name} is already at the table or invited.`);
    const seat = L.freeSeat(lobby.seats, [...lobby.invites.values()].map((i) => i.invite));
    if (!seat) return refuse('The table is full: four players at most.');
    try {
      const token = await C.createInvite({ gid: lobby.gid, seat, from: lobby.hostPerson, toPid: pid });
      trackInvite(token, { toPid: pid, name: f.name, face: f.face, photo: f.photo, seat });
      return { ok: true, message: '' };
    } catch (err) {
      return refuse('Could not send the invitation. ' + L.explainCloudError(err));
    }
  }

  // The line under the handle box says what happened to the last try, and stays
  // until the next one (a lobby redraw does not clear it).
  function sayInviteResult(text, kind = '') {
    if (lobby) lobby.inviteResult = text ? { text, kind } : null;
    const el = overlay.querySelector('#inv-result');
    if (el) {
      el.textContent = text;
      el.className = 'invite-result ' + kind;
    }
  }

  // Someone typed a handle: find the person, private or not, and invite them.
  async function inviteByHandle(typed) {
    const handle = P.cleanUserHandle(typed);
    if (!handle) return sayInviteResult('A handle is 3 to 16 letters, digits or underscores. Type it with or without the @.', 'bad');
    sayInviteResult(`Looking up @${handle}…`);
    let found;
    try {
      found = await C.lookupHandle(handle);
    } catch (err) {
      return sayInviteResult(`Could not look up @${handle}. ${L.explainCloudError(err)}`, 'bad');
    }
    if (!found) return sayInviteResult(`Nobody has the handle @${handle}. Check the spelling.`, 'bad');
    const result = await invitePlayer({ pid: found.pid, name: found.name, face: found.face, photo: found.photo });
    sayInviteResult(result.ok ? `Invited @${handle} (${found.name}).` : result.message, result.ok ? 'ok' : 'bad');
  }

  function trackInvite(token, info) {
    const entry = { token, ...info, invite: null, stop: null };
    entry.stop = C.watchInvite(token, (inv) => {
      entry.invite = inv;
      refreshLobby();
    });
    lobby.invites.set(token, entry);
    refreshLobby();
  }

  const TERMS_URL = 'https://lyndas-rummi-time.web.app/terms.html';
  const openExternal = (url) => (window.rkCloud ? window.rkCloud.openExternal(url) : Promise.resolve(window.open(url))).catch((err) => toast(err.message));
  const onMac = /Mac|iPhone|iPad/.test(navigator.platform); // anything with Messages

  // One link for someone who is not (yet) a friend. Resolves to the link and
  // the message that carries it, or null if no seat is free.
  async function createMessageInvite() {
    if (!lobby || !lobby.host) return null;
    const seat = L.freeSeat(lobby.seats, [...lobby.invites.values()].map((i) => i.invite));
    if (!seat) {
      toast('The table is full — four players at most.');
      return null;
    }
    let token;
    try {
      token = await C.createInvite({ gid: lobby.gid, seat, from: lobby.hostPerson, toPid: null });
    } catch (err) {
      toast('Could not create the invitation: ' + err.message);
      return null;
    }
    trackInvite(token, { toPid: null, name: 'Invited by message', face: '✉️', photo: null, seat });
    const link = L.buildJoinLink(RK.CLOUD.scheme, token);
    return { token, link, text: L.inviteMessage({ hostName: lobby.hostPerson.name, link, releasesUrl: RK.CLOUD.releasesUrl, gameName: lobby.name }) };
  }

  const MAIL_SUBJECT = "Join my game of Lynda's Rummi Time";
  function sendInvite(kind, handle, inv) {
    if (kind === 'sms') return openExternal(L.smsUrl(handle, inv.text));
    if (kind === 'mail') return openExternal(L.mailtoUrl(handle, inv.text, MAIL_SUBJECT));
    return navigator.clipboard
      .writeText(inv.link)
      .then(() => toast('Invitation link copied.'))
      .catch(() => toast('Could not copy: ' + inv.link));
  }

  // The invitation dialog inside the lobby.
  async function inviteByMessage() {
    const inv = await createMessageInvite();
    if (!inv) return;
    showCard(
      `<h2>Invite a player</h2>
       <p>The invitation is written for you — choose who gets it in Messages or Mail, and press send.</p>
       <div class="actions">
         ${onMac ? '<button class="btn big primary" id="inv-sms">💬 iMessage</button>' : ''}
         <button class="btn big" id="inv-mail">✉️ Email</button>
         <button class="btn big" id="inv-copy">📋 Copy link</button>
       </div>
       <button class="link" id="inv-back">Back to the lobby</button>`,
      false
    );
    const sent = (kind) => async () => {
      await sendInvite(kind, '', inv);
      showLobby();
    };
    if ($('#inv-sms')) $('#inv-sms').onclick = sent('sms');
    $('#inv-mail').onclick = sent('mail');
    $('#inv-copy').onclick = sent('copy');
    $('#inv-back').onclick = showLobby;
  }

  // Straight from the start screen: open a lobby, make an invitation and hand
  // it to Messages or Mail, then show the lobby so its progress can be watched.
  async function quickInvite(kind, typed) {
    const handle = P.cleanHandle(typed);
    if (handle === null) return toast('That does not look like a phone number or an email address.');
    if (!(await ensureOnlinePlayer())) return;
    await hostLobby(null, { show: false });
    if (!lobby || !lobby.host) return;
    const inv = await createMessageInvite();
    if (inv) await sendInvite(kind, handle, inv);
    showLobby();
  }

  // Online play needs someone on this computer who plays online. Resolves to
  // true once there is one and the connection is up.
  async function ensureOnlinePlayer() {
    if (!C.configured()) {
      toast('Online play is not set up on this computer yet.');
      return false;
    }
    if (!P.cloudProfiles(db).length) {
      const chosen = await new Promise((resolve) => {
        const quick = () => showProfile({ name: '', face: FACE_CHOICES[db.profiles.length % FACE_CHOICES.length], cloud: true, quick: true }, (saved) => resolve(!!(saved && saved.cloud)));
        const rows = db.profiles.map((p) => `<button class="btn big" data-who="${p.id}">${avatarHtml(p)} ${esc(p.name)}</button>`).join('');
        showCard(
          `<h2>Who is playing online?</h2>
           <p>Friends will see this player when they are online, and can invite them.</p>
           <div class="join-choices">${rows}<button class="btn big primary" id="who-new">✨ New player…</button>
             <button class="btn big" id="who-linked">📱 I already play on another device…</button>
             ${appleHere() ? `<button class="apple-btn big" id="who-apple">${appleMark}Sign in with Apple</button>` : ''}</div>
           ${appleHere() ? '<p class="hint">Signed in with Apple on another device? Sign in with the same Apple ID to play as the same players here.</p>' : ''}
           <button class="link" id="who-link">🔗 I was sent an invitation link…</button>
           <button class="link" id="who-cancel">Not now</button>`,
          false
        );
        $('#who-link').onclick = () => resolve('link');
        $('#who-linked').onclick = () => showUseCode((ok) => resolve(ok));
        if ($('#who-apple')) {
          $('#who-apple').onclick = () => {
            $('#who-apple').disabled = true;
            // a known Apple ID brings its players; a new one is tied to the player made next
            signInWithAppleId((outcome) => (outcome && P.cloudProfiles(db).length ? resolve(true) : outcome ? quick() : resolve(false)));
          };
        }
        overlay.querySelectorAll('[data-who]').forEach((b) => {
          b.onclick = () => {
            const p = P.findById(db, b.dataset.who);
            p.cloud = true;
            saveDb();
            resolve(true);
          };
        });
        $('#who-new').onclick = quick;
        $('#who-cancel').onclick = () => resolve(false);
      });
      if (chosen === 'link') {
        showPasteLink(showStart);
        return false;
      }
      if (!chosen) {
        showStart();
        return false;
      }
    }
    await goOnline();
    if (!online.ready) {
      toast('Could not connect: ' + (online.error || 'no connection'));
      showStart();
    }
    return online.ready;
  }

  async function removeInvite(token) {
    const entry = lobby && lobby.invites.get(token);
    if (!entry) return;
    entry.stop && entry.stop();
    lobby.invites.delete(token);
    await C.revokeInvite(token, entry.toPid).catch(() => {});
    const seat = lobby.seats[entry.seat];
    if (seat && seat.token === token) await C.removeSeat(lobby.gid, entry.seat).catch(() => {});
    refreshLobby();
  }

  async function cancelLobby() {
    if (!lobby) return;
    const l = lobby;
    stopLobby();
    if (l.host) {
      for (const [token, entry] of l.invites) await C.revokeInvite(token, entry.toPid).catch(() => {});
      await C.deleteGame(l.gid);
    } else if (l.seat !== undefined) {
      await C.removeSeat(l.gid, l.seat).catch(() => {});
    }
    showStart();
  }

  // Redraws the lobby when something about it changed.
  const refreshLobby = () => {
    if (overlay.querySelector('.lobby')) showLobby();
  };

  // Once a second only the clocks are touched, never the whole card, so the
  // screen stays still and a button being pressed is not pulled away.
  function tickLobby() {
    if (!overlay.querySelector('.lobby')) return;
    const now = C.serverNow();
    overlay.querySelectorAll('.lobby [data-since]').forEach((el) => (el.textContent = L.fmtElapsed(now - +el.dataset.since)));
    overlay.querySelectorAll('.lobby [data-until]').forEach((el) => (el.textContent = L.fmtElapsed(+el.dataset.until - now)));
  }

  function showLobby() {
    if (!lobby) return showStart();
    const now = C.serverNow();
    const ttl = RK.CLOUD.inviteTtlMs;
    const uid = C.deviceId();
    const seats = lobby.seats;
    const seatRows = Object.keys(seats)
      .sort()
      .filter((n) => seats[n])
      .map((n) => {
        const s = seats[n];
        const local = s.device === uid;
        const inv = s.token && lobby.invites.get(s.token);
        const levels = s.ai
          ? `<select class="ai-level" data-ai-seat="${n}" title="How well the computer plays" ${lobby.host ? '' : 'disabled'}>${[1, 2, 3, 4, 5].map((l) => `<option value="${l}" ${l === s.level ? 'selected' : ''}>${levelName(l)}</option>`).join('')}</select>`
          : '';
        return `<div class="online-row"><div class="avatar">${avatarHtml(inv && inv.photo ? { photo: inv.photo, face: s.face } : local && !s.ai ? P.findById(db, s.pid) || s : s)}</div>
          <div class="name">${esc(s.name)}${s.ai ? ' <small>(computer)</small>' : local ? ' <small>(this computer)</small>' : ''}</div>
          ${levels}
          <span class="pill ${s.status === 'ready' ? 'online' : 'playing'}">${s.status === 'ready' ? 'Ready' : 'Joining game'}</span>
          ${lobby.host && !(local && n === '0') ? `<button class="tool" data-unseat="${n}" title="Remove from the table">✕</button>` : ''}</div>`;
      })
      .join('');
    const inviteRows = [...lobby.invites.values()]
      .filter((e) => !(lobby.seats[e.seat] && lobby.seats[e.seat].token === e.token && lobby.seats[e.seat].status === 'ready'))
      .map((e) => {
        // until the database echoes the invitation back it is simply "sent"
        const status = e.invite ? L.inviteStatus(e.invite, lobby.seats[e.seat] && lobby.seats[e.seat].token === e.token ? lobby.seats[e.seat] : null, now, ttl) : 'sent';
        const since = e.invite ? e.invite.createdAt : now;
        let extra = '';
        if (status === 'later') extra = `<small>ready in <span data-until="${L.laterUntil(e.invite)}"></span> — start without them, or wait</small>`;
        const cls = { ready: 'online', declined: 'offline', expired: 'offline', removed: 'offline' }[status] || 'playing';
        return `<div class="online-row"><div class="avatar">${avatarHtml({ photo: e.photo, face: e.face })}</div>
          <div class="name">${esc(e.name)}${extra}</div>
          <span class="pill ${cls}">${L.statusText(status)}</span><span class="wait" data-since="${since}"></span>
          <button class="tool" data-uninvite="${e.token}" title="Withdraw the invitation">✕</button></div>`;
      })
      .join('');
    const friends = lobby.host
      ? L.friendsSummary(online.friends)
          .list.filter((f) => f.state === 'online' && ![...lobby.invites.values()].some((e) => e.toPid === f.pid) && !Object.values(seats).some((s) => s && s.pid === f.pid))
          .map((f) => `<button class="tool" data-invite="${f.pid}">${esc(f.name)}</button>`)
          .join(' ')
      : '';
    // people played with lately, most recent first: one tap to invite them again
    const taken = (pid) => [...lobby.invites.values()].some((e) => e.toPid === pid) || Object.values(seats).some((x) => x && x.pid === pid);
    const recents = lobby.host
      ? online.recent
          .filter((r) => !taken(r.pid))
          .slice(0, 8)
          .map((r) => `<button class="tool" data-invite="${r.pid}">${esc(r.name)}${r.handle ? ` <small>@${esc(r.handle)}</small>` : ''}</button>`)
          .join(' ')
      : '';
    // recent players who cannot be invited right now, and when they last could
    const away = lobby.host
      ? L.friendsSummary(online.friends)
          .list.filter((f) => f.state !== 'online')
          .slice(0, 6)
          .map((f) => `<div class="online-row"><div class="avatar">${avatarHtml(f)}</div><div class="name">${esc(f.name)}</div><small>${esc(L.lastAvailableText(f.presence, now))}</small></div>`)
          .join('')
      : '';
    // invitations still open keep their seats: the game can start without
    // those players once the invitations are a couple of minutes old
    const pending = pendingInvites();
    const invites = pending.map((e) => e.invite || { createdAt: now });
    const ready = L.canStart(seats, invites, now);
    const since = lobby.meta && lobby.meta.createdAt ? lobby.meta.createdAt : lobby.createdAt;
    const title = lobby.host ? '' : (lobby.meta && lobby.meta.name) || `${lobby.hostName || 'The host'}'s game`;
    const html = `<div class="lobby"><h2>🎲 ${lobby.host ? 'Your private game' : esc(title)}</h2>
       ${lobby.host && lobby.options ? `<p class="hint">${lobby.options.hints ? `Hints: up to ${lobby.options.hints} each` : 'No hints'} · ${lobby.options.help ? '“I need help” on' : '“I need help” off'}</p>` : ''}
       ${lobby.host ? `<div class="game-name"><label>Name of this game <input id="lobby-name" maxlength="30" value="${esc(lobby.name)}"></label></div>` : ''}
       <div class="online-status">Waiting <span data-since="${since}"></span></div>
       ${pending.length && lobby.host ? `<p class="hint">You can start now: those still to join keep their seats and can come in later; the game waits for them at their turn.</p>` : ''}
       <h3>At the table</h3><div class="online-list">${seatRows || '<p class="hint">Nobody yet</p>'}</div>
       ${inviteRows ? `<h3>Invited</h3><div class="online-list">${inviteRows}</div>` : ''}
       ${
         lobby.host
           ? `<h3>Invite</h3>
              <div class="invite-bar handle-bar"><input id="inv-handle" maxlength="17" placeholder="handle (no @ needed)" autocapitalize="none" autocorrect="off" spellcheck="false"><button class="tool" id="inv-find">Invite by handle</button></div>
              <p class="invite-result ${lobby.inviteResult ? lobby.inviteResult.kind : ''}" id="inv-result" aria-live="polite">${lobby.inviteResult ? esc(lobby.inviteResult.text) : ''}</p>
              <div class="invite-bar">${friends ? `<span>Friends online:</span> ${friends}` : '<span class="hint">No friends online to invite right now.</span>'}
              <button class="tool" id="inv-msg">✉️ Invite by iMessage or email…</button></div>
              <div class="invite-bar"><button class="tool" id="add-computer" ${L.canAddComputer(seats, [...lobby.invites.values()].map((i) => i.invite)) ? '' : 'disabled'} title="A computer player, played by this computer: up to ${L.MAX_COMPUTERS}">🤖 Add a computer player</button><span class="hint">Up to ${L.MAX_PLAYERS} players, ${L.MAX_COMPUTERS} of them computers${L.computersIn(seats) ? ` (${L.computersIn(seats)} added)` : ''}.</span></div>
              ${recents ? `<h3>Recently played with</h3><div class="invite-bar">${recents}</div>` : ''}
              ${away ? `<h3>Recent players</h3><div class="online-list recent">${away}</div>` : ''}`
           : '<p class="hint">The game starts when the host is ready.</p>'
       }
       ${lobby.host ? endFirstHtml() : ''}
       <div class="actions">
         <button class="btn big" id="lobby-cancel">${lobby.host ? 'Cancel game' : 'Leave'}</button>
         ${lobby.host ? `<button class="btn big primary" id="lobby-start" ${ready ? '' : 'disabled'}>${pending.length ? 'Start now' : 'Start game'}</button>` : ''}
       </div></div>`;
    // an open lobby is updated in place; only opening it animates
    const open = overlay.querySelector('.lobby');
    // what is being typed (the handle to invite, the game's name) survives a redraw: its text, focus and cursor
    const typing = {};
    if (open) {
      for (const id of ['inv-handle', 'lobby-name']) {
        const el = open.querySelector('#' + id);
        if (el) typing[id] = { value: el.value, focused: document.activeElement === el, start: el.selectionStart, end: el.selectionEnd };
      }
      open.parentElement.innerHTML = html;
    } else showCard(html, false);
    for (const [id, t] of Object.entries(typing)) {
      const el = overlay.querySelector('#' + id);
      if (!el) continue;
      el.value = t.value;
      if (t.focused) {
        el.focus();
        try {
          el.setSelectionRange(t.start, t.end);
        } catch (err) {
          // a field without a cursor: nothing to put back
        }
      }
    }
    tickLobby();
    $('#lobby-cancel').onclick = cancelLobby;
    if ($('#lobby-name')) {
      $('#lobby-name').onchange = () => {
        lobby.name = L.cleanGameName($('#lobby-name').value) || lobby.name;
        $('#lobby-name').value = lobby.name;
        C.nameGame(lobby.gid, lobby.name).catch(() => {});
      };
    }
    if ($('#lobby-start')) $('#lobby-start').onclick = startOnlineGame;
    bindEndFirst();

    if ($('#inv-find')) {
      const go = () => {
        const typed = $('#inv-handle').value;
        $('#inv-handle').value = '';
        inviteByHandle(typed);
      };
      $('#inv-find').onclick = go;
      // not `return e.key === 'Enter' && go()`: a handler that returns false cancels the key, and nothing could be typed
      $('#inv-handle').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') go();
      });
    }
    if ($('#inv-msg')) $('#inv-msg').onclick = inviteByMessage;
    overlay.querySelectorAll('[data-invite]').forEach((b) => (b.onclick = () => inviteFriend(b.dataset.invite)));
    overlay.querySelectorAll('[data-uninvite]').forEach((b) => (b.onclick = () => removeInvite(b.dataset.uninvite)));
    if ($('#add-computer')) $('#add-computer').onclick = addComputer;
    overlay.querySelectorAll('[data-ai-seat]').forEach((sel) => (sel.onchange = () => setComputerLevel(sel.dataset.aiSeat, +sel.value)));
    overlay.querySelectorAll('[data-unseat]').forEach((b) => (b.onclick = () => C.removeSeat(lobby.gid, b.dataset.unseat).catch((err) => toast(err.message))));
  }

  // invitations that are still open: not answered, not seated yet
  function pendingInvites() {
    if (!lobby) return [];
    const now = C.serverNow();
    return [...lobby.invites.values()].filter((e) => {
      if (!e.invite) return true; // just sent, not echoed back yet
      const seat = lobby.seats[e.seat] && lobby.seats[e.seat].token === e.token ? lobby.seats[e.seat] : null;
      return ['sent', 'received', 'registering', 'joining', 'later'].includes(L.inviteStatus(e.invite, seat, now, RK.CLOUD.inviteTtlMs)) && !(seat && seat.status === 'ready');
    });
  }

  // The host deals and tells everyone; every computer then plays the opening.
  // Seats of people still to join are dealt too and wait for them.
  async function startOnlineGame() {
    const pending = pendingInvites();
    if (!lobby || !lobby.host || !L.canStart(lobby.seats, pending.map((e) => e.invite || { createdAt: C.serverNow() }), C.serverNow())) return;
    const bySeat = {};
    Object.keys(lobby.seats).forEach((n) => lobby.seats[n] && (bySeat[n] = lobby.seats[n]));
    for (const e of pending) {
      const friend = e.toPid ? online.friends.find((f) => f.pid === e.toPid) || { pid: e.toPid, name: e.name, face: e.face } : null;
      bySeat[e.seat] = { ...L.absentPerson({ token: e.token, game: lobby.gid }, e.seat, friend), token: e.token, status: 'absent', at: 0 };
    }
    const seats = Object.keys(bySeat)
      .sort()
      .map((n) => bySeat[n]);
    const gid = lobby.gid;
    const g = new Game({ id: gid, players: seats.map((s) => (s.ai ? { name: s.name, isAI: true, level: s.level } : { name: s.name, isAI: false, profileId: s.pid })), endAtFirstOut: settings.endAtFirstOut, cols: chooseCols() });
    const draws = g.pickFirstPlayer();
    g.deal();
    g.beginTurn();
    try {
      await C.startGame(gid, {
        players: seats,
        devices: [...new Set(seats.map((s) => s.device))],
        start: { draws: draws.map((t) => t.id), current: g.current },
        stateJson: JSON.stringify(g),
        current: g.current,
        name: lobby.name,
      });
    } catch (err) {
      return toast('Could not start the game: ' + err.message);
    }
    const meta = { host: lobby.hostPerson.pid, hostDevice: C.deviceId(), name: lobby.name, startedAt: C.serverNow(), phase: 'playing', players: seats, start: { draws: draws.map((t) => t.id), current: g.current } };
    // invitations of those who joined have done their job; the others stay open so that their players can still come in
    const keep = new Set(pending.map((e) => e.token));
    for (const token of lobby.invites.keys()) if (!keep.has(token)) C.deleteInvite(token);
    C.addMyGame(gid, { name: lobby.name, host: true });
    stopLobby();
    beginOnlineGame(meta, g);
  }

  // ---- guest side ----

  async function guestLobby(gid, seat, hostName) {
    stopLobby();
    lobby = { gid, host: false, seat, hostName, seats: {}, invites: new Map(), meta: null, createdAt: C.serverNow(), stops: [], tick: 0 };
    lobby.stops.push(C.watchSeats(gid, (seats) => lobby && lobby.gid === gid && ((lobby.seats = seats), refreshLobby())));
    lobby.stops.push(
      C.watchMeta(gid, (meta) => {
        if (!lobby || lobby.gid !== gid) return;
        lobby.meta = meta;
        if (meta && meta.phase === 'playing' && meta.start) {
          if (lobby.joining) return;
          lobby.joining = true;
          C.addMyGame(gid, { name: meta.name, host: false });
          joinStartedGame(gid, meta);
        }
        else if (!meta) {
          stopLobby();
          toast('The host cancelled the game.');
          showStart();
        } else refreshLobby();
      })
    );
    lobby.tick = setInterval(tickLobby, 1000);
    showLobby();
  }

  function joinStartedGame(gid, meta) {
    const off = C.watchState(gid, (state) => {
      if (!state) return;
      off();
      stopLobby();
      let g;
      try {
        g = Game.fromJSON(JSON.parse(state.json));
      } catch (err) {
        return toast('The game could not be loaded: ' + err.message);
      }
      beginOnlineGame(meta, g);
    });
  }

  // Puts this computer into an online game: who is local, who is remote, the
  // tiles, presence and the watchers. Returns the turn token it set.
  function enterOnlineGame(meta, g, appliedRev) {
    multiFrom = null;
    // a game on this computer, or another online game, steps aside for this one
    if (game && !game.over && !isOnline()) parkLocalGame();
    else if (game && isOnline() && game.id !== g.id) stopOnlineGame(false);
    paused = false;
    $('#btn-pause').textContent = '⏸';
    $('#btn-pause').classList.remove('on');
    const token = ++turnToken;
    replayToken++;
    scene = null;
    clearHint();
    hideMoveBox();
    $('#log-list')._count = -1;
    const uid = C.deviceId();
    config = {
      online: true,
      gid: g.id,
      hostPid: meta.host,
      name: meta.name || '',
      options: meta.options || L.cleanOptions(),
      players: meta.players.map((s) => {
        const local = s.device === uid;
        const prof = local ? P.findById(db, s.pid) : null;
        return { name: s.name, isAI: !!s.ai, level: s.level, face: s.face, photo: prof ? prof.photo : null, profileId: s.pid, device: s.device, remote: !local, absent: L.isAbsent(s) };
      }),
    };
    game = g;
    applyMetaNames();
    view = null;
    busy = true;
    thinking = -1;
    statusOverride = '';
    buildPlayers();
    buildTiles();
    applyAutoSort();
    // Everyone at the table goes into the recently-played list, to be invited
    // again by handle. After a private game they become friends too; the
    // strangers of a random game do not.
    const kind = (meta.options || {}).kind;
    const mine = config.players.filter((p) => !p.remote);
    for (const me of mine) {
      for (const other of config.players) {
        if (!other.remote || other.absent || other.isAI) continue; // a computer player is not somebody to play with again
        if (kind !== 'random') C.addFriend(me.profileId, other.profileId, { name: other.name, face: other.face }).catch(() => {});
        C.readPlayer(other.profileId)
          .then((rec) => C.addRecent(me.profileId, { pid: other.profileId, name: other.name, face: other.face, handle: rec && rec.handle }, kind))
          .catch(() => {});
      }
    }
    C.setPresence(P.cloudProfiles(db).map((p) => p.id), g.id).catch(() => {});
    settings.currentGame = g.id;
    if (meta.hostDevice === uid && !settings.hostedGames.includes(g.id)) settings.hostedGames = settings.hostedGames.concat(g.id).slice(-20);
    saveSettings();
    $('#status-game').textContent = [config.name, roundLabel(g)].filter(Boolean).join(' · ');
    watchOnlineGame(g.id, appliedRev);
    if (config.options.chat === false) stopChat();
    else startChat(g.id);
    startHelpWatch(g.id);
    for (const p of config.players) {
      if (!p.remote) continue;
      C.readPlayer(p.profileId).then((rec) => {
        if (rec && rec.photo && token === turnToken) {
          p.photo = rec.photo;
          buildPlayers();
          render();
        }
      });
    }
    return token;
  }

  // Both sides: the game as dealt by the host, the opening draw, then play.
  async function beginOnlineGame(meta, g) {
    const token = enterOnlineGame(meta, g, 0);
    dealing = true;
    renderInstant();
    dealing = false;
    const draws = meta.start.draws.map((id) => tileById.get(id)).filter(Boolean);
    if (draws.length === game.players.length) await showFirstPick(draws, token);
    if (token !== turnToken) return;
    hideOverlay();
    if (humans() === 1) view = config.players.findIndex((p) => !p.remote && !p.isAI);
    statusOverride = 'Dealing 14 tiles to every player…';
    clack(6);
    render({ stagger: true });
    await sleep(1500);
    if (token !== turnToken) return;
    runTurn();
  }

  // ---- playing across computers ----

  const sync = { rev: 0, stopState: null, stopPresence: null, presence: new Map(), tick: 0, waitingSince: 0 };

  // The game's players as the database knows them now: someone who joined
  // after the start takes over the seat's name and picture everywhere.
  function applyMetaNames() {
    if (!game || !config || !config.online) return;
    config.players.forEach((cp, i) => {
      if (game.players[i]) {
        game.players[i].name = cp.name;
        game.players[i].profileId = cp.isAI ? null : cp.profileId;
      }
    });
  }

  function takeMeta(meta) {
    if (!meta || !isOnline() || !game || meta.players.length !== config.players.length) return;
    const uid = C.deviceId();
    let changed = false;
    meta.players.forEach((s, i) => {
      const cp = config.players[i];
      if (cp.device === s.device && cp.name === s.name && cp.profileId === s.pid) return;
      const local = s.device === uid;
      const prof = local ? P.findById(db, s.pid) : null;
      Object.assign(cp, { name: s.name, face: s.face, photo: prof ? prof.photo : cp.photo, profileId: s.pid, device: s.device, remote: !local, absent: L.isAbsent(s) });
      changed = true;
      if (!local && !cp.absent) C.readPlayer(s.pid).then((rec) => rec && rec.photo && ((cp.photo = rec.photo), buildPlayers(), render()));
    });
    if (!changed) return;
    applyMetaNames();
    buildPlayers();
    render();
    watchPresenceOfTable();
    if (config.players[game.current].remote) waitTick();
  }

  function watchPresenceOfTable() {
    if (sync.stopPresence) sync.stopPresence();
    const remote = config.players.filter((p) => p.remote && !p.absent).map((p) => p.profileId);
    sync.stopPresence = C.watchPresenceOf(remote, (map) => {
      sync.presence = map;
      if (game && !game.over && config.players[game.current].remote) waitTick();
    });
  }

  function watchOnlineGame(gid, appliedRev = 0) {
    stopOnlineGame(false);
    sync.rev = appliedRev;
    sync.stopMeta = C.watchMeta(gid, (meta) => {
      if (!game || game.id !== gid || !isOnline()) return;
      if (!meta) {
        stopOnlineGame(true);
        toast('The host ended this game.');
        return showStart();
      }
      takeMeta(meta);
    });
    sync.stopState = C.watchState(gid, (state) => {
      if (!state || !isOnline() || !game || game.id !== gid) return;
      if (!SY.acceptRev(sync.rev, state.rev)) return;
      sync.rev = state.rev;
      if (state.sid === C.sessionId()) return; // our own publish coming back
      applyRemote(state);
    });
    watchPresenceOfTable();
  }

  // leaving = true when this computer is done with the game for good
  function stopOnlineGame(leaving = true) {
    stopWaiting();
    if (sync.stopState) sync.stopState();
    if (sync.stopPresence) sync.stopPresence();
    if (sync.stopMeta) sync.stopMeta();
    sync.stopState = sync.stopPresence = sync.stopMeta = null;
    if (!leaving) return;
    stopChat();
    stopHelpWatch();
    C.setPresence(P.cloudProfiles(db).map((p) => p.id), null).catch(() => {});
    if (settings.currentGame) {
      settings.currentGame = null;
      saveSettings();
    }
  }

  // After a turn finished on this computer: send the game to everyone else.
  async function publishTurn(extra = {}) {
    const rev = sync.rev + 1;
    try {
      await C.publishState(game.id, SY.packState(game, rev, extra));
      sync.rev = rev;
    } catch (err) {
      // most likely the table moved on without us (we were skipped): take the
      // latest game instead of insisting on ours
      toast('Your move could not be sent — catching up with the table.');
      const latest = await C.readState(game.id).catch(() => null);
      if (latest && SY.acceptRev(sync.rev, latest.rev)) {
        sync.rev = latest.rev;
        applyRemote(latest);
      }
    }
  }

  // A turn made elsewhere: swap in the new game, keep our own rack layouts,
  // animate the difference, then carry on.
  async function applyRemote(state) {
    let next;
    try {
      next = SY.unpackState(state);
    } catch (err) {
      return toast('A move from another computer could not be read: ' + err.message);
    }
    const token = ++turnToken;
    for (let i = 0; i < next.players.length; i++) {
      if (!config.players[i].remote) next.players[i].rack = SY.mergeRack(game.players[i].rack, next.players[i].rack);
    }
    game = next;
    applyAutoSort(); // a tile drawn for a skipped turn lands in its place
    applyMetaNames();
    indexTiles();
    clearHint();
    stopWaiting();
    const action = SY.lastActionOf(game);
    thinking = -1;
    busy = true;
    if (action) {
      statusOverride = state.skipped ? `${game.players[action.player].name}'s turn was skipped — a tile was drawn for them.` : describe(action);
    }
    render({ stagger: true });
    if (action) {
      turnDone(action);
      if (action.type === 'play') showMoveBox(game.history[game.history.length - 1], false);
    }
    if (action && action.place === 1 && !game.over) await winnerScreen(action.player);
    else await sleep(action && action.place ? 3200 : action && action.type === 'play' ? 2400 : 900);
    if (token !== turnToken) return;
    runTurn();
  }

  // While a remote player is up: show how long they have been away and, once
  // they have been offline long enough, let the right computer skip them.
  function waitTick() {
    if (!isOnline() || !game || game.over || !config.players[game.current].remote) return stopWaiting();
    const p = config.players[game.current];
    if (p.absent) {
      // invited, not here yet: the game waits for them, however long it takes
      const until = L.expiresAt(metaOf(game.id));
      statusOverride = `Waiting for ${p.name} to join${until ? ` — the game ends in ${L.fmtAgo(until - C.serverNow()).replace(' ago', '')} if they do not` : ''}`;
      $('#status-text').textContent = statusOverride;
      $('#btn-skip').hidden = true;
      if (!sync.tick) sync.tick = setInterval(waitTick, 15000);
      return;
    }
    const presence = sync.presence.get(p.isAI ? config.hostPid : p.profileId); // a computer player is played by its host's computer
    const offline = presence && !presence.online;
    if (!offline) sync.waitingSince = 0;
    else if (!sync.waitingSince) sync.waitingSince = Math.max(presence.at, C.serverNow() - 1000);
    const away = offline ? C.serverNow() - sync.waitingSince : 0;
    statusOverride = offline ? `Waiting for ${p.name}${p.isAI ? ' (its host)' : ''} — offline ${L.fmtElapsed(away)}` : `Waiting for ${p.name} to play…`;
    $('#status-text').textContent = statusOverride;
    // the host skips; if the host is away too, the first online seat does
    const online = (q) => !q.remote || (sync.presence.get(q.profileId) || {}).online === true;
    const host = config.players.find((q) => q.profileId === config.hostPid);
    const chosen = host && host !== p && online(host) ? host : config.players.find((q) => q !== p && online(q));
    const mayShow = offline && away >= RK.CLOUD.skipAfterMs && chosen && !chosen.remote;
    $('#btn-skip').hidden = !mayShow;
    if (mayShow) $('#btn-skip').textContent = `⏭ Skip ${p.name}'s turn`;
    if (!sync.tick) sync.tick = setInterval(waitTick, 1000);
  }

  function stopWaiting() {
    clearInterval(sync.tick);
    sync.tick = 0;
    sync.waitingSince = 0;
    $('#btn-skip').hidden = true;
  }

  async function skipTurn() {
    if (!isOnline() || !game || game.over || !config.players[game.current].remote) return;
    const absent = game.players[game.current];
    game.drawAndPass(); // on their behalf: their pending placements are undone, one tile drawn
    game.nextTurn();
    stopWaiting();
    statusOverride = `${absent.name}'s turn was skipped — a tile was drawn for them.`;
    render({ stagger: true });
    await publishTurn({ skipped: true });
    runTurn();
  }
  $('#btn-skip').addEventListener('click', skipTurn);

  // ---- several games at once ----
  //
  // Every online game this device has a seat in is watched all the time, so
  // that a turn coming up in another game can be announced, and so the list
  // of games is always current. A local game is parked while an online one is
  // open and can be picked up again from the same list.

  const myGames = new Map(); // gid → { meta, state, stop, alerted }
  let stopMyGames = null;
  const metaOf = (gid) => (myGames.get(gid) || {}).meta || null;

  function watchMyGames() {
    if (stopMyGames) stopMyGames();
    stopMyGames = C.watchMyGames((gids) => {
      for (const [gid, entry] of myGames) {
        if (gids.includes(gid)) continue;
        entry.stop();
        myGames.delete(gid);
      }
      for (const gid of gids) {
        if (myGames.has(gid)) continue;
        const entry = { meta: null, state: null, stop: null, alerted: 0, seen: false };
        const offMeta = C.watchMeta(gid, (meta) => ((entry.meta = meta), (entry.seen = true), gameListChanged(gid)));
        const offState = C.watchState(gid, (state) => ((entry.state = state), gameListChanged(gid)));
        entry.stop = () => (offMeta(), offState());
        myGames.set(gid, entry);
      }
      gameListChanged();
    });
  }

  // A game's turn, from its published record, without unpacking the whole game.
  function briefOf(gid) {
    const e = myGames.get(gid);
    if (!e || !e.meta) return null;
    const uid = C.deviceId();
    let current = e.state ? e.state.current : e.meta.start ? e.meta.start.current : 0;
    let over = e.meta.phase === 'over';
    let turns = 0;
    let lastAt = e.state ? e.state.at : e.meta.startedAt;
    if (e.state) {
      try {
        const raw = JSON.parse(e.state.json);
        over = over || raw.over === true;
        turns = Array.isArray(raw.history) ? raw.history.length : 0;
        current = Number.isInteger(raw.current) ? raw.current : current;
      } catch (err) {
        // a record this version cannot read: shown without detail
      }
    }
    const expires = L.expiresAt(e.meta);
    const expired = !!expires && C.serverNow() > expires;
    const mover = e.meta.players[current] || null;
    return {
      gid,
      name: e.meta.name || `${(e.meta.players[0] || {}).name || 'A'}'s game`,
      meta: e.meta,
      players: e.meta.players,
      current,
      mover,
      mine: !!mover && mover.device === uid,
      host: e.meta.hostDevice === uid,
      over: over || expired,
      expired,
      expires,
      turns,
      lastAt,
      rev: e.state ? e.state.rev : 0,
    };
  }

  // how many multiplayer games are going on, on the Multiplayer button and the start screen
  function showMultiplayerCount() {
    const n = activeGames().multi.length;
    $('#online-count').textContent = n || '';
    $('#online-count').title = n ? `${n} multiplayer game${n === 1 ? '' : 's'} going on` : '';
    const tile = $('#start-multi-count');
    if (tile) tile.textContent = n ? `${n} game${n === 1 ? '' : 's'}` : '';
  }

  // how many games are going on, beside "Your games" in the start screen's menu
  function showMenuGamesCount() {
    const el = $('#menu-games-count');
    if (!el) return;
    const g = activeGames();
    const n = g.multi.length + (g.device ? 1 : 0) + (g.single ? 1 : 0);
    el.textContent = n ? ` (${n})` : '';
  }

  function gameListChanged(gid) {
    if (gid) announceTurn(gid);
    const open = game && isOnline() ? game.id : null;
    const due = [...myGames.keys()].map(briefOf).filter((b) => b && b.mine && !b.over && b.gid !== open).length;
    $('#games-count').textContent = due || '';
    $('#btn-games').hidden = !myGames.size && !settings.parked;
    reflectSwitch();
    if (overlay.querySelector('.games-list')) renderGamesList();
    showMenuGamesCount();
    showMultiplayerCount();
    if (overlay.querySelector('#active-list')) {
      overlay.querySelector('#active-list').innerHTML = activeGamesHtml();
      bindActiveGames();
    }
    maybeShowActiveGames();
    tidyMyGames();
  }

  // Your turn in a game that is not on screen: a banner and a sound, once per turn.
  function announceTurn(gid) {
    const b = briefOf(gid);
    if (!b || !b.mine || b.over || (game && isOnline() && game.id === gid)) return;
    const e = myGames.get(gid);
    if (e.alerted === b.rev) return;
    e.alerted = b.rev;
    $('#turn-alert-text').textContent = `Your turn in “${b.name}”`;
    $('#turn-alert').hidden = false;
    $('#turn-alert').dataset.gid = gid;
    chatDing(false);
    notify(`Your turn in “${b.name}”`, () => openGame(gid));
  }
  $('#turn-alert-open').addEventListener('click', () => {
    const gid = $('#turn-alert').dataset.gid;
    $('#turn-alert').hidden = true;
    if (gid) openGame(gid);
  });
  $('#turn-alert-close').addEventListener('click', () => ($('#turn-alert').hidden = true));

  // A notification from the system, for when the game is not the window in
  // front. Where the system has none to offer (or was not allowed), the
  // banner inside the game is all there is.
  function notify(text, onClick) {
    try {
      if (!window.Notification || Notification.permission !== 'granted' || (!document.hidden && document.hasFocus())) return;
      const n = new Notification("Lynda's Rummi Time", { body: text, silent: true });
      n.onclick = () => {
        if (window.rkCloud && window.rkCloud.showWindow) window.rkCloud.showWindow();
        window.focus();
        onClick();
      };
    } catch (err) {
      // no notifications here
    }
  }

  // One tap between the two kinds of game: in a game against the computer
  // the button leads to the online game (the one waiting for you first), and
  // in an online game it leads back to the single-player game.
  function reflectSwitch() {
    const btn = $('#btn-switch');
    const inGame = game && !game.over;
    const open = inGame && isOnline() ? game.id : null;
    const others = [...myGames.keys()].map(briefOf).filter((b) => b && !b.over && b.gid !== open);
    let label = '';
    let go = null;
    if (inGame && !isOnline() && others.length) {
      const due = others.filter((b) => b.mine);
      const pick = due[0] || others.sort((a, b) => b.lastAt - a.lastAt)[0];
      label = others.length > 1 && due.length !== 1 ? `🌐 Online games${due.length ? ' · ' + due.length + ' waiting' : ''}` : `🌐 ${pick.name}${pick.mine ? ' · your turn' : ''}`;
      go = others.length > 1 && due.length !== 1 ? showGames : () => openGame(pick.gid);
      btn.classList.toggle('due', due.length > 0);
    } else if (inGame && isOnline()) {
      label = settings.parked ? '🧑‍💻 Back to single player' : '🧑‍💻 Single player';
      go = settings.parked
        ? resumeParked
        : () => {
            setup.mode = 'single';
            showSetup();
          };
      btn.classList.remove('due');
    }
    btn.hidden = !go;
    btn.textContent = label;
    btn.onclick = go;
  }

  function gamesListHtml(short) {
    const uid = C.deviceId();
    const open = game && isOnline() ? game.id : null;
    const briefs = [...myGames.keys()]
      .map(briefOf)
      .filter(Boolean)
      .sort((a, b) => b.mine - a.mine || a.over - b.over || b.lastAt - a.lastAt);
    const rows = briefs.map((b) => {
      const faces = b.players.map((p) => `<span class="avatar" title="${esc(p.name)}">${esc(p.face)}</span>`).join('');
      let status;
      if (b.expired) status = '<span class="pill offline">Ended — someone never joined</span>';
      else if (b.over) status = '<span class="pill offline">Over</span>';
      else if (b.gid === open) status = '<span class="pill online">Open now</span>';
      else if (b.mine) status = '<span class="pill playing">Your turn</span>';
      else if (b.mover && L.isAbsent(b.mover)) status = `<span class="pill offline">Waiting for ${esc(b.mover.name)} to join</span>`;
      else status = `<span class="pill offline">${esc(b.mover ? b.mover.name : '?')}'s turn</span>`;
      const who = b.players.map((p) => (p.device === uid ? 'you' : p.name)).join(', ');
      return `<div class="online-row game-row${b.mine && !b.over ? ' due' : ''}">
        <div class="faces">${faces}</div>
        <div class="name">${esc(b.name)}<small>${esc(who)} · ${b.turns} turn${b.turns === 1 ? '' : 's'} · ${L.fmtAgo(C.serverNow() - b.lastAt)}</small></div>
        ${status}
        ${b.gid !== open && !b.over ? `<button class="btn ${b.mine ? 'primary' : ''}" data-open-game="${b.gid}">Open</button>` : ''}
        ${!b.over && b.meta.phase === 'playing' ? `<button class="tool" data-abandon-game="${b.gid}" title="Abandon this game: the others play on">🏳️</button>` : ''}
        ${b.host ? `<button class="tool" data-end-game="${b.gid}" title="${b.over ? 'Remove' : 'End this game for everyone'}">✕</button>` : b.over ? `<button class="tool" data-leave-game="${b.gid}" title="Remove">✕</button>` : ''}
      </div>`;
    });
    if (settings.parked) {
      const pk = settings.parked;
      rows.unshift(`<div class="online-row game-row"><div class="faces">${pk.players.map((p) => `<span class="avatar">${esc(p.face || '🤖')}</span>`).join('')}</div>
        <div class="name">${localKind(pk) === 'single' ? 'Single player game' : 'Same computer game'}<small>${esc(pk.players.map((p) => p.name).join(', '))} · saved ${L.fmtAgo(Date.now() - pk.savedAt)}</small></div>
        <span class="pill playing">Saved</span><button class="btn" id="resume-parked">Resume</button><button class="tool" id="drop-parked" title="Abandon">✕</button></div>`);
    }
    if (!rows.length) return short ? '' : '<p class="hint">No games going on. Start one, or wait for an invitation.</p>';
    return `<div class="online-list games-list">${rows.join('')}</div>`;
  }

  function bindGamesList(root) {
    root.querySelectorAll('[data-open-game]').forEach((b) => (b.onclick = () => openGame(b.dataset.openGame)));
    root.querySelectorAll('[data-end-game]').forEach((b) => (b.onclick = () => endGameForAll(b.dataset.endGame, b)));
    root.querySelectorAll('[data-abandon-game]').forEach((b) => (b.onclick = () => abandonGame(b.dataset.abandonGame, () => (overlay.querySelector('.active-games') ? showActiveGames() : showHome()))));
    root.querySelectorAll('[data-leave-game]').forEach((b) => (b.onclick = () => C.removeMyGame(b.dataset.leaveGame)));
    if (root.querySelector('#resume-parked')) root.querySelector('#resume-parked').onclick = resumeParked;
    if (root.querySelector('#drop-parked')) root.querySelector('#drop-parked').onclick = () => ((settings.parked = null), saveSettings(), gameListChanged());
  }

  function renderGamesList() {
    const box = overlay.querySelector('.games-box');
    if (!box) return;
    box.innerHTML = gamesListHtml(false);
    bindGamesList(box);
  }

  function showGames() {
    const wasPaused = paused;
    if (game && !game.over) paused = true;
    showCard(`<div class="online-home"><h2>🎲 Your games</h2><div class="games-box">${gamesListHtml(false)}</div>
      <div class="actions"><button class="btn big primary" id="games-close">Close</button></div></div>`, true);
    $('#games-close').onclick = () => closeCard(wasPaused);
    bindGamesList(overlay);
  }
  $('#btn-games').addEventListener('click', showGames);

  async function endGameForAll(gid, btn) {
    const b = briefOf(gid);
    // ending a game that is still going takes a second press
    if (b && !b.over && btn && btn.dataset.sure !== 'yes') {
      btn.dataset.sure = 'yes';
      btn.textContent = 'End for everyone?';
      setTimeout(() => btn.isConnected && ((btn.dataset.sure = ''), (btn.textContent = '✕')), 4000);
      return;
    }
    await C.deleteGame(gid);
    await C.removeMyGame(gid);
    if (game && isOnline() && game.id === gid) {
      stopOnlineGame(true);
      showStart();
    }
  }

  // Dropping out of an online game that is being played. The player's tiles go back into the pool
  // and the others play on; the last one left wins. It counts as a loss. `back` puts the screen
  // that asked back in place when the player thinks better of it.
  function abandonGame(gid, back) {
    const b = briefOf(gid);
    const open = game && isOnline() && game.id === gid;
    if (!b && !open) return toast('That game is no longer there.');
    const name = (b && b.name) || config.name || 'this game';
    const last = (b ? b.players.length : game.players.length) === 2;
    showCard(
      `<h2>Abandon “${esc(name)}”?</h2>
       <p>You drop out and your tiles go back to the pool. ${last ? 'The other player wins.' : 'The others play on and the last one left wins.'} It counts as a loss for you.</p>
       <div class="actions"><button class="btn big" id="abandon-no">Keep playing</button><button class="btn big primary" id="abandon-yes">Abandon game</button></div>`,
      true
    );
    $('#abandon-no').onclick = () => (back ? back() : hideOverlay());
    $('#abandon-yes').onclick = () => doAbandon(gid);
  }

  async function doAbandon(gid) {
    const uid = C.deviceId();
    const open = game && isOnline() && game.id === gid;
    const meta = open ? null : metaOf(gid) || (await C.readMeta(gid).catch(() => null));
    const people = open ? config.players : meta ? meta.players : [];
    const seats = people.map((p, i) => (p.device === uid && (open ? !p.remote : true) ? i : -1)).filter((i) => i >= 0);
    if (!seats.length) return toast('You are not in that game.');
    let rest = seats;
    // when it is my turn in the game on screen I can drop out right here, without the server
    if (open && !game.over && seats.includes(game.current)) {
      const seat = game.current;
      turnToken++;
      game.forfeitPlayer(seat);
      rest = seats.filter((i) => i !== seat);
      await publishTurn({ forfeit: true });
    }
    try {
      await C.leaveGame(gid, rest);
    } catch (err) {
      return toast('Could not leave the game: ' + L.explainCloudError(err));
    }
    // a loss in the rankings of the players who left
    for (const i of seats) {
      const pid = open ? config.players[i].profileId : people[i].pid;
      const prof = P.findById(db, pid);
      if (prof && prof.cloud) C.addResult(prof, false, gid).catch(() => {});
    }
    if (open) {
      stopOnlineGame(true);
      showStart();
    } else {
      gameListChanged();
      if (overlay.querySelector('.card')) showHome();
    }
    toast('You abandoned the game.');
  }

  // A local game steps aside for an online one and waits in the games list.
  function parkLocalGame() {
    if (!game || game.over || isOnline()) return;
    turnToken++;
    settings.parked = localSnapshot();
    saveSettings();
  }

  const localSnapshot = () => ({ json: JSON.stringify(game), players: config.players.map((p) => ({ name: p.name, face: p.face, isAI: p.isAI, level: p.level, profileId: p.profileId })), savedAt: Date.now() });
  // A game against the computer is "single player"; people taking turns on one computer is "single device"
  const localKind = (pk) => (pk.players.some((p) => p.isAI) ? 'single' : 'device');

  // The game on this computer is kept after every turn, so that it is still there (and shows
  // in the list of games) when the app is opened again.
  function saveLocalGame() {
    if (!game || game.over || isOnline() || scene || humans() === 0) return;
    settings.parked = localSnapshot();
    saveSettings();
  }

  // The game on this computer has ended or was quit: nothing is kept.
  function forgetLocalGame() {
    if (!settings.parked) return;
    settings.parked = null;
    saveSettings();
    gameListChanged();
  }

  function resumeParked() {
    const pk = settings.parked;
    if (!pk) return;
    let loaded;
    try {
      loaded = Game.fromJSON(JSON.parse(pk.json));
    } catch (err) {
      settings.parked = null;
      saveSettings();
      return toast('The paused game could not be read.');
    }
    if (isOnline()) {
      stopOnlineGame(false);
      stopChat();
    }
    settings.parked = null;
    saveSettings();
    $('#status-game').textContent = '';
    resumeGame(loaded, pk.players.map((p) => p.face), 'your single player game');
    gameListChanged();
  }

  // Switch to one of the online games: the table as it is now, with a word
  // about who is in it and what happened last.
  async function openGame(gid) {
    if (!online.ready) return toast('Not connected.');
    if (game && isOnline() && game.id === gid) return hideOverlay();
    const meta = await C.readMeta(gid);
    const state = meta ? await C.readState(gid).catch(() => null) : null;
    if (!meta || !state) return toast('That game is no longer there.');
    let g;
    try {
      g = SY.unpackState(state);
    } catch (err) {
      return toast('The game could not be read: ' + err.message);
    }
    if (game && !game.over && !isOnline()) parkLocalGame();
    if (isOnline()) stopOnlineGame(false);
    hideOverlay();
    enterOnlineGame(meta, g, state.rev);
    if (humans() === 1) view = config.players.findIndex((p) => !p.remote && !p.isAI);
    renderInstant();
    $('#turn-alert').hidden = true;
    gameListChanged();
    showGameSummary(() => runTurn());
  }

  function showGameSummary(done) {
    const b = briefOf(game.id) || { name: config.name };
    const uid = C.deviceId();
    const rows = config.players
      .map((p, i) => `<div class="online-row"><div class="avatar">${avatarHtml(p)}</div><div class="name">${esc(p.name)}${p.device === uid ? ' <small>you</small>' : ''}</div>
          <span class="pill ${i === game.current ? 'playing' : 'offline'}">${i === game.current ? 'To play' : game.rackTiles(game.players[i]).length + ' tiles'}</span>${p.pid && !p.ai && p.device !== uid ? safetyButton(p.pid) : ''}</div>`)
      .join('');
    const recent = game.history
      .slice(-4)
      .reverse()
      .map((h) => `<li>${esc(describe({ player: h.player, type: h.type, count: h.count, place: h.place }))}</li>`)
      .join('');
    showCard(
      `<h2>🎲 ${esc(b.name || 'Online game')}</h2>
       <div class="online-list summary-players">${rows}</div>
       ${recent ? `<h3>Recent moves</h3><ul class="recent-moves moves-frame">${recent}</ul>` : '<p class="hint">Nobody has moved yet.</p>'}
       <div class="actions"><button class="btn big" id="summary-abandon">🏳️ Abandon</button><button class="btn big primary" id="summary-go">${config.players[game.current].device === uid ? 'Play your turn' : 'Watch'}</button></div>`,
      true,
      'summary'
    );
    const here = game.id;
    overlay.querySelectorAll('[data-safety]').forEach((b) => (b.onclick = () => showPlayerSafety(config.players.find((p) => p.pid === b.dataset.safety), () => showGameSummary(done))));
    $('#summary-abandon').onclick = () => abandonGame(here, () => showGameSummary(done));
    $('#summary-go').onclick = () => {
      hideOverlay();
      done();
    };
  }

  // A finished online game goes into this device's statistics and into the
  // rankings of its own players. Safe to call again for the same game.
  function recordOnlineResult(g, persons) {
    if (!g.over || !g.result || db.games.some((x) => x.id === g.id)) return;
    const uid = C.deviceId();
    persons.forEach((s, i) => {
      const prof = s.device === uid && s.pid ? P.findById(db, s.pid) : null;
      if (prof && prof.cloud) C.addResult(prof, g.result.winner === i, g.id);
    });
    online.rankings = null;
    if (P.recordGame(db, g, Date.now(), true)) saveDb();
  }

  const KEEP_FINISHED_MS = 7 * 24 * 60 * 60 * 1000;

  // Games that are over or past their time are dropped from the list; the
  // host removes them from the database.
  let tidying = false;
  async function tidyMyGames() {
    if (tidying || !online.ready) return;
    tidying = true;
    try {
      for (const gid of [...myGames.keys()]) {
        const e = myGames.get(gid);
        if (e && e.seen && !e.meta) {
          await C.removeMyGame(gid); // the host removed it
          continue;
        }
        const b = briefOf(gid);
        if (!b) continue;
        const stale = b.over || (b.meta.phase === 'lobby' && C.serverNow() - b.meta.createdAt > RK.CLOUD.inviteTtlMs);
        if (!stale || (game && isOnline() && game.id === gid && !game.over)) continue;
        // a game that ended while nobody here was looking still counts
        if (b.over && !b.expired && e.state) {
          try {
            recordOnlineResult(SY.unpackState(e.state), b.players);
          } catch (err) {
            // a record this version cannot read is left uncounted
          }
        }
        // the host keeps a finished game for a week so the others can see how it ended
        if (b.host && b.over && !b.expired && C.serverNow() - b.lastAt < KEEP_FINISHED_MS) continue;
        if (b.host) await C.deleteGame(gid);
        await C.removeMyGame(gid);
      }
    } finally {
      tidying = false;
    }
  }

  // ---- the games going on, when the app opens ----------------------------------------
  //
  // Opening the game shows every game still being played: multiplayer games first (the ones
  // waiting for you at the top), then the game on this computer with several people taking
  // turns (single device), then the single player game.

  let activeGamesPending = false;

  function activeGames() {
    const multi = [...myGames.keys()]
      .map(briefOf)
      .filter((b) => b && !b.over)
      .sort((a, b) => b.mine - a.mine || b.lastAt - a.lastAt);
    const pk = settings.parked;
    return { multi, device: pk && localKind(pk) === 'device' ? pk : null, single: pk && localKind(pk) === 'single' ? pk : null };
  }

  function activeGamesHtml() {
    const { multi, device, single } = activeGames();
    const faces = (players) => players.map((p) => `<span class="avatar" title="${esc(p.name)}">${esc(p.face || '🤖')}</span>`).join('');
    const uid = C.deviceId();
    const onlineRow = (b) => {
      const who = b.players.map((p) => (p.device === uid ? 'you' : p.name)).join(', ');
      const status = b.mine ? '<span class="pill playing">Your turn</span>' : `<span class="pill offline">${esc(b.mover ? b.mover.name : '?')}'s turn</span>`;
      return `<div class="online-row game-row${b.mine ? ' due' : ''}"><div class="faces">${faces(b.players)}</div>
        <div class="name">${esc(b.name)}<small>${esc(who)} · ${b.turns} turn${b.turns === 1 ? '' : 's'} · ${L.fmtAgo(C.serverNow() - b.lastAt)}</small></div>
        ${status}<button class="btn ${b.mine ? 'primary' : ''}" data-open-game="${b.gid}">▶ Play</button>${b.meta.phase === 'playing' ? `<button class="tool" data-abandon-game="${b.gid}" title="Abandon this game: the others play on">🏳️</button>` : ''}</div>`;
    };
    const localRow = (pk, label) => `<div class="online-row game-row"><div class="faces">${faces(pk.players)}</div>
        <div class="name">${label}<small>${esc(pk.players.map((p) => p.name).join(', '))} · saved ${L.fmtAgo(Date.now() - pk.savedAt)}</small></div>
        <button class="btn primary" id="resume-parked">▶ Play</button><button class="tool" id="drop-parked" title="Abandon this game">✕</button></div>`;
    const section = (title, rows, empty) => `<h3>${title}</h3>${rows.length ? `<div class="online-list games-list">${rows.join('')}</div>` : `<p class="hint none">${empty}</p>`}`;
    return (
      section('🌐 Multiplayer', multi.map(onlineRow), 'No multiplayer games going on.') +
      section('👥 Single device', device ? [localRow(device, 'Same computer game')] : [], 'No game with several people on this computer.') +
      section('🧑‍💻 Single player', single ? [localRow(single, 'Single player game')] : [], 'No game against the computer.')
    );
  }

  function showActiveGames() {
    activeGamesPending = false;
    showCard(
      `<div class="active-games"><h2>Your games</h2><div id="active-list">${activeGamesHtml()}</div>
       <div class="actions"><button class="btn big primary" id="active-new">🏠 Home</button></div></div>`,
      false,
      'wide'
    );
    bindActiveGames();
    $('#active-new').onclick = showStart;
  }

  function bindActiveGames() {
    const root = overlay.querySelector('#active-list');
    if (!root) return;
    root.querySelectorAll('[data-open-game]').forEach((b) => (b.onclick = () => openGame(b.dataset.openGame)));
    root.querySelectorAll('[data-abandon-game]').forEach((b) => (b.onclick = () => abandonGame(b.dataset.abandonGame, showActiveGames)));
    if (root.querySelector('#resume-parked')) root.querySelector('#resume-parked').onclick = resumeParked;
    if (root.querySelector('#drop-parked')) {
      root.querySelector('#drop-parked').onclick = () => {
        settings.parked = null;
        saveSettings();
        gameListChanged();
      };
    }
  }

  // Called while the app starts: the online games arrive a moment after it opens, so the list
  // is shown as soon as there is something in it (and keeps itself up to date while it is open).
  function scheduleActiveGames() {
    activeGamesPending = true;
    setTimeout(() => (activeGamesPending = false), 8000);
    setTimeout(maybeShowActiveGames, 600);
  }

  function maybeShowActiveGames() {
    if (!activeGamesPending || game) return;
    // only over the first screen: never over a registration, a dialog or an invitation being answered
    if (!overlay.querySelector('#app-version') || overlay.querySelector('.active-games')) return;
    const g = activeGames();
    if (g.multi.length || g.device || g.single) showActiveGames();
  }

  // Games this computer hosted are removed from the database once they are
  // over, or when they have been left lying around for a day.
  async function tidyHostedGames() {
    if (!online.ready) return;
    const keep = [];
    for (const gid of settings.hostedGames) {
      if (gid === settings.currentGame) {
        keep.push(gid);
        continue;
      }
      const meta = await C.readMeta(gid);
      const expires = L.expiresAt(meta);
      if (meta && (meta.phase === 'over' || myGames.has(gid))) continue; // tidyMyGames looks after these
      if (meta && meta.phase === 'playing' && !(expires && C.serverNow() > expires)) keep.push(gid);
      else if (meta) await C.deleteGame(gid);
    }
    if (keep.length !== settings.hostedGames.length) {
      settings.hostedGames = keep;
      saveSettings();
    }
  }

  // ---- chat during an online game ----

  const chat = { stop: null, seen: new Set(), opened: 0 };

  function startChat(gid) {
    stopChat();
    $('#chat').hidden = false;
    $('#chat-list').innerHTML = '<div class="empty">Say hello — everyone at the table sees it.</div>';
    chat.opened = Date.now();
    chat.stop = C.watchChat(gid, (msg) => {
      if (chat.seen.has(msg.id)) return;
      chat.seen.add(msg.id);
      const list = $('#chat-list');
      const empty = list.querySelector('.empty');
      if (empty) empty.remove();
      const mine = msg.device === C.deviceId();
      const who = config.players.find((p) => p.profileId === msg.pid);
      const row = document.createElement('div');
      row.className = 'chat-msg' + (mine ? ' mine' : '');
      row.innerHTML = `<span class="avatar">${who ? avatarHtml(who) : '🙂'}</span><div><b>${esc(msg.name)}</b><small>${clock(msg.at)}</small><p>${esc(msg.text)}</p></div>`;
      list.appendChild(row);
      list.scrollTop = list.scrollHeight;
      // a softer ding for messages from others; none for the backlog on (re)joining
      if (!mine && Date.now() - chat.opened > 1500) {
        chatDing(false);
        notify(`${msg.name}: ${msg.text}`, () => {}); // when the window is not the one in front
        // a closed chat counts what has not been read
        if ($('#chat').classList.contains('closed') && !document.body.classList.contains('drawers')) $('#chat-unread').textContent = (+$('#chat-unread').textContent || 0) + 1;
      }
    });
    renderInstant();
  }

  function stopChat() {
    if (chat.stop) chat.stop();
    chat.stop = null;
    chat.seen = new Set();
    $('#chat').hidden = true;
  }

  // sending rings brightly, receiving a little lower and softer
  function chatDing(sent) {
    if (sent) {
      tone(1320, 1320, 0.12, 0.13, 0, 'sine');
      tone(1760, 1760, 0.22, 0.11, 0.09, 'sine');
    } else {
      tone(880, 880, 0.14, 0.1, 0, 'sine');
      tone(1175, 1175, 0.22, 0.08, 0.1, 'sine');
    }
  }

  $('#chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = $('#chat-input');
    const text = input.value.trim();
    if (!text || !isOnline() || !game) return;
    // on a shared computer the message comes from whoever's rack is showing
    const seat = view !== null && !config.players[view].remote ? view : config.players.findIndex((p) => !p.remote && !p.isAI);
    const me = config.players[seat];
    input.value = '';
    try {
      await C.sendChat(game.id, { pid: me.profileId, name: me.name, text });
      chatDing(true);
    } catch (err) {
      input.value = text;
    }
  });

  // ---- invitations arriving here ----

  function watchInvitations() {
    const mine = P.cloudProfiles(db).map((p) => p.id);
    if (online.stopInbox) online.stopInbox();
    watchBlocked();
    online.stopInbox = C.watchInbox(mine, (all) => {
      // an invitation from a blocked player goes unseen
      for (const i of all) if (blocked[i.from.pid]) C.removeInbox(i.pid, i.token);
      const items = all.filter((i) => !blocked[i.from.pid]);
      inbox = items;
      if (shownInvite && !items.some((i) => i.token === shownInvite)) {
        // withdrawn by the host while the popup was up
        shownInvite = null;
        if (overlay.querySelector('.invite-popup')) {
          toast('That invitation was withdrawn.');
          closeCard(false);
        }
      }
      if (!shownInvite && items.length && !overlay.querySelector('.invite-popup') && !(lobby && !lobby.host)) showInvitePopup(items[0]);
    });
  }

  function showInvitePopup(item) {
    shownInvite = item.token;
    const me = P.findById(db, item.pid);
    const wasPaused = paused;
    if (game && !game.over) paused = true;
    const later = L.LATER_MINUTES.map((m) => `<button class="tool" data-later="${m}">${m} min</button>`).join('');
    showCard(
      `<div class="invite-popup"><div class="logo"><span class="mini c1" style="font-size:30px">${avatarHtml(item.from)}</span></div>
       <h2>${esc(item.from.name)} invites ${esc(me ? me.name : 'you')} to a game</h2>
       <p>Lynda's Rummi Time, online, right now.</p>
       <div class="actions">
         <button class="btn big" id="inv-decline">Decline</button>
         <button class="btn big primary" id="inv-accept">Accept</button>
       </div>
       <p class="later-line">Ready in a bit — start without me: ${later}</p>
       <button class="link" id="inv-safety">🚩 Report or block ${esc(item.from.name)}</button></div>`,
      true
    );
    const done = () => {
      shownInvite = null;
      C.removeInbox(item.pid, item.token);
    };
    $('#inv-accept').onclick = async () => {
      done();
      await acceptInvite(item.token, item.pid);
    };
    $('#inv-safety').onclick = () =>
      showPlayerSafety(item.from, () => {
        if (!blocked[item.from.pid]) return showInvitePopup(item);
        done();
        C.answerInvite(item.token, { kind: 'decline' }).catch(() => {});
        closeCard(wasPaused);
      });
    $('#inv-decline').onclick = async () => {
      done();
      await C.answerInvite(item.token, { kind: 'decline' }).catch(() => {});
      closeCard(wasPaused);
    };
    overlay.querySelectorAll('[data-later]').forEach((b) => {
      b.onclick = async () => {
        done();
        await C.answerInvite(item.token, { kind: 'later', minutes: +b.dataset.later }).catch(() => {});
        toast(`Told ${item.from.name} you will be ready in ${b.dataset.later} minutes.`);
        closeCard(wasPaused);
      };
    });
  }

  // Takes the seat an invitation holds, as the given local player.
  async function acceptInvite(token, pid) {
    const me = P.findById(db, pid);
    if (!me) return toast('That player is no longer registered here.');
    if (me.id === db.me && !me.multi && myGames.size > 0) return toast('You play one game at a time. Finish your game, or change this under “My handle and picture”.');
    let inv;
    try {
      await goOnline();
      inv = await C.readInvite(token);
      if (!inv || inv.revoked) throw new Error('This invitation is no longer valid.');
      if (C.serverNow() - inv.createdAt > RK.CLOUD.inviteTtlMs) throw new Error('This invitation has expired.');
      await C.claimInvite(token, { pid, status: 'joining' });
      await C.setSeat(inv.game, inv.seat, { ...myPerson(me), token, status: 'ready' });
      C.addFriend(pid, inv.from.pid, { name: inv.from.name, face: inv.from.face }).catch(() => {});
    } catch (err) {
      return toast(err.message);
    }
    const meta = await C.readMeta(inv.game);
    if (meta && meta.phase === 'playing') return joinLate(inv, meta, me);
    if (game && !game.over && !isOnline()) parkLocalGame();
    guestLobby(inv.game, inv.seat, inv.from.name);
  }

  // The game started without this player: take the seat that was kept.
  async function joinLate(inv, meta, me) {
    try {
      await C.admitSelf(inv.game, inv.seat, myPerson(me));
      await C.addMyGame(inv.game, { name: meta.name, host: false });
    } catch (err) {
      return toast('Could not join the game: ' + err.message);
    }
    toast(`You are in “${meta.name || inv.from.name + "'s game"}”.`);
    openGame(inv.game);
  }

  // For a link that did not open the game by itself: paste it here.
  function showPasteLink(back) {
    showCard(
      `<h2>🔗 Join with an invitation link</h2>
       <p>Tapping the link in Messages or Mail normally opens the game by itself. If it did not, copy the link and paste it here.</p>
       <div class="paste-link"><input id="paste-link" placeholder="rummi-tummi://join?t=…" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
       <div class="actions"><button class="btn big" id="paste-back">Back</button><button class="btn big primary" id="paste-join">Join</button></div>`,
      false,
      'pf'
    );
    const go = () => handleUrl($('#paste-link').value);
    $('#paste-join').onclick = go;
    $('#paste-link').addEventListener('keydown', (e) => e.key === 'Enter' && go());
    $('#paste-back').onclick = back;
  }

  // An invitation link: opened from Messages or Mail, or pasted in.
  async function handleUrl(url) {
    if (L.parseAuthUrl(url, RK.CLOUD.scheme)) return handleAuthUrl(url);
    const token = L.parseJoinUrl(url, RK.CLOUD.scheme);
    if (!token) return toast('That is not an invitation link.');
    if (!C.configured()) return toast('Online play is not set up on this computer yet.');
    let inv;
    try {
      await C.init();
      inv = await C.readInvite(token);
    } catch (err) {
      return toast('Could not read the invitation: ' + err.message);
    }
    if (!inv || inv.revoked) return toast('This invitation is no longer valid.');
    if (C.serverNow() - inv.createdAt > RK.CLOUD.inviteTtlMs) return toast('This invitation has expired.');
    if (inv.claimed && inv.claimed.device !== C.deviceId()) return toast('This invitation was already used on another computer.');
    await C.claimInvite(token, { status: 'received' }).catch(() => {});
    showJoinFlow(inv, token);
  }

  function showJoinFlow(inv, token) {
    const mine = P.cloudProfiles(db);
    const rows = mine.map((p) => `<button class="btn big" data-join="${p.id}">${avatarHtml(p)} Join as ${esc(p.name)}</button>`).join('');
    showCard(
      `<div class="logo"><span class="mini c1" style="font-size:30px">${avatarHtml(inv.from)}</span></div>
       <h2>${esc(inv.from.name)} invites you to a game</h2>
       <p>Who is joining from this computer?</p>
       <div class="join-choices">${rows}<button class="btn big primary" id="join-new">✨ New player…</button></div>
       <button class="link" id="join-cancel">Not now</button>`,
      false
    );
    overlay.querySelectorAll('[data-join]').forEach((b) => (b.onclick = () => acceptInvite(token, b.dataset.join)));
    $('#join-new').onclick = async () => {
      await C.claimInvite(token, { status: 'registering' }).catch(() => {});
      showProfile({ name: '', face: FACE_CHOICES[mine.length % FACE_CHOICES.length], cloud: true }, async (saved) => {
        if (!saved) return showJoinFlow(inv, token);
        await goOnline();
        acceptInvite(token, saved.id);
      });
    };
    $('#join-cancel').onclick = () => (game ? closeCard(false) : showHome());
  }


  $('#btn-online').addEventListener('click', openMultiplayer);

  // ---- compact layout: the menu and the drawers ----------------------------

  $('#btn-more').addEventListener('click', (e) => {
    e.stopPropagation();
    $('#tools').classList.toggle('open');
  });
  // choosing something from the menu, or tapping elsewhere, closes it
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#btn-more')) $('#tools').classList.remove('open');
  });
  const drawer = (id, other) => () => {
    $(other).classList.remove('drawer-open');
    $(id).classList.toggle('drawer-open');
  };
  $('#btn-log').addEventListener('click', drawer('#log', '#chat'));
  $('#btn-chat').addEventListener('click', drawer('#chat', '#log'));
  // a tap on the table puts the drawers away
  $('#stage').addEventListener('pointerdown', () => {
    $('#log').classList.remove('drawer-open');
    $('#chat').classList.remove('drawer-open');
    if (activeTile !== null) {
      activeTile = null;
      if (game) renderInstant();
    }
  });

  // ---- tools ---------------------------------------------------------------

  $('#btn-pause').addEventListener('click', () => {
    paused = !paused;
    $('#btn-pause').textContent = paused ? '▶' : '⏸';
    $('#btn-pause').classList.toggle('on', paused);
  });

  function reflectSound() {
    $('#btn-sound').textContent = settings.mute ? '🔇' : '🔊';
    if (master) master.gain.value = settings.mute ? 0 : settings.volume * settings.volume;
  }
  $('#btn-sound').addEventListener('click', () => {
    settings.mute = !settings.mute;
    saveSettings();
    reflectSound();
  });
  reflectSound();

  // The settings controls, used both in the settings window and on the
  // new-game screen.
  function settingsFormHtml() {
    const sounds = Object.entries(TURN_SOUNDS)
      .map(
        ([k, label]) => `<label class="opt"><input type="radio" name="turn-sound" value="${k}" ${settings.sound === k ? 'checked' : ''}> ${label}
          <button class="tool play" data-play="${k}" title="Play it">▶</button></label>`
      )
      .join('');
    const assist = Object.entries(ASSIST)
      .map(([k, label]) => `<option value="${k}" ${settings.assist === k ? 'selected' : ''}>${label}</option>`)
      .join('');
    return `<div class="settings">
         <div class="setting"><div class="label">End-of-turn sound</div><div class="opts">${sounds}</div></div>
         <div class="setting"><div class="label">Volume</div>
           <div class="volume"><span>🔈</span><input type="range" class="set-volume" min="0" max="100" value="${Math.round(settings.volume * 100)}"><span>🔊</span>
           <label class="opt"><input type="checkbox" class="set-mute" ${settings.mute ? 'checked' : ''}> Mute</label></div></div>
         <div class="setting"><div class="label">Computer players' speed${isOnline() ? ' (an online game runs at one pace for everyone)' : ''}</div>
           <div class="speed set-speed">${AI_SPEEDS.map(([v, label]) => `<button type="button" class="tool${settings.aiSpeed === v ? ' on' : ''}" data-speed="${v}">${label}</button>`).join('')}</div></div>
         <div class="setting"><div class="label">Move assist — what to tell me at the start of my turn${isOnline() ? ' (not available in an online game)' : ''}</div>
           <select class="set-assist" ${isOnline() ? 'disabled' : ''}>${assist}</select></div>
         ${
           window.rkPush && window.rkPush.status
             ? `<div class="setting notif"><div class="label">Notifications</div>
           <div class="notif-text">Checking…</div><button class="btn notif-btn" hidden></button>
           <button class="btn notif-test" hidden>🔔 Send me a test notification</button><div class="notif-result hint"></div></div>`
             : ''
         }
         ${
           window.rkAwake
             ? `<div class="setting"><div class="label">Screen</div>
           <label class="opt"><input type="checkbox" class="set-allow-sleep" ${settings.allowSleep ? 'checked' : ''}> Allow sleep during gameplay</label>
           <div class="hint">When this is off, the screen stays on while the game is open.</div></div>`
             : ''
         }
         <div class="setting"><div class="label">Big-move celebration</div>
           <div class="cheer">When someone plays at least
             <input type="number" class="set-cheer-tiles" min="2" max="30" value="${settings.celebrateTiles}"> tiles in one turn, shout
             <input type="text" class="set-cheer-text" maxlength="30" value="${esc(settings.celebrateText)}" placeholder="${DEFAULT_CHEER}">
             <button class="tool play set-cheer-try" title="Try it">▶</button></div></div>
       </div>`;
  }

  function bindSettingsForm(rootEl) {
    const q = (sel) => rootEl.querySelector(sel);
    rootEl.querySelectorAll('.set-speed [data-speed]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.preventDefault();
        settings.aiSpeed = +b.dataset.speed;
        rootEl.querySelectorAll('.set-speed [data-speed]').forEach((x) => x.classList.toggle('on', x === b));
        saveSettings();
      })
    );
    rootEl.querySelectorAll('input[name="turn-sound"]').forEach((r) =>
      r.addEventListener('change', () => {
        settings.sound = r.value;
        saveSettings();
        turnSound();
      })
    );
    rootEl.querySelectorAll('[data-play]').forEach((b) =>
      b.addEventListener('click', (e) => {
        e.preventDefault();
        turnSounds[b.dataset.play]();
      })
    );
    q('.set-volume').addEventListener('input', (e) => {
      settings.volume = +e.target.value / 100;
      reflectSound();
    });
    q('.set-volume').addEventListener('change', () => {
      saveSettings();
      clack(2);
    });
    q('.set-mute').addEventListener('change', (e) => {
      settings.mute = e.target.checked;
      saveSettings();
      reflectSound();
    });
    const allowSleep = q('.set-allow-sleep');
    if (allowSleep) {
      allowSleep.addEventListener('change', () => {
        settings.allowSleep = allowSleep.checked;
        saveSettings();
        applyAwake();
      });
    }
    q('.set-assist').addEventListener('change', (e) => {
      settings.assist = e.target.value;
      saveSettings();
      if (humanTurn()) showAssist();
    });
    q('.set-cheer-tiles').addEventListener('change', (e) => {
      const n = Math.round(+e.target.value);
      settings.celebrateTiles = Number.isFinite(n) ? Math.min(30, Math.max(2, n)) : 8;
      e.target.value = settings.celebrateTiles;
      saveSettings();
    });
    q('.set-cheer-text').addEventListener('change', (e) => {
      settings.celebrateText = e.target.value.trim().slice(0, 30) || DEFAULT_CHEER;
      e.target.value = settings.celebrateText;
      saveSettings();
    });
    if (q('.notif')) bindNotifications(q('.notif'));
    q('.set-cheer-try').addEventListener('click', (e) => {
      e.preventDefault();
      q('.set-cheer-text').dispatchEvent(new Event('change'));
      cheer(settings.celebrateText, `Shown when someone plays ${settings.celebrateTiles} or more tiles`);
    });
  }

  function showSettings() {
    const wasPaused = paused;
    if (game && !game.over) paused = true;
    showCard(
      `<h2>Settings</h2>${settingsFormHtml()}
       <div class="actions"><button class="btn big primary" id="set-close">Done</button></div>`,
      true
    );
    bindSettingsForm(overlay);
    $('#set-close').onclick = () => closeCard(wasPaused);
  }
  $('#btn-settings').addEventListener('click', showSettings);

  $('#btn-menu').addEventListener('click', () => {
    if (scene) endReplay();
    if (!game || game.over) return showStart();
    const wasPaused = paused;
    paused = true;
    showCard(
      `<h2>Leave this game?</h2><p>The current game will be lost.</p>
       <div class="actions">
         <button class="btn big" id="stay">Keep playing</button>
         <button class="btn big primary" id="leave">New game</button>
       </div>`,
      true
    );
    $('#stay').onclick = () => {
      paused = wasPaused;
      hideOverlay();
    };
    $('#leave').onclick = () => {
      if (isOnline()) stopOnlineGame();
      paused = false;
      $('#btn-pause').textContent = '⏸';
      $('#btn-pause').classList.remove('on');
      showStart();
    };
  });

  $('#btn-abandon').addEventListener('click', () => {
    if (game && isOnline() && !game.over) abandonGame(game.id);
  });

  // Stops the game on this computer for good and goes back to the start screen.
  $('#btn-quit').addEventListener('click', () => {
    if (!game || game.over || isOnline()) return;
    const wasPaused = paused;
    paused = true;
    showCard(
      `<h2>Quit this game?</h2><p>The game stops here and is not saved. It counts for nobody.</p>
       <div class="actions">
         <button class="btn big" id="stay">Keep playing</button>
         <button class="btn big primary" id="quit-yes">Quit game</button>
       </div>`,
      true
    );
    $('#stay').onclick = () => {
      paused = wasPaused;
      hideOverlay();
    };
    $('#quit-yes').onclick = () => {
      forgetLocalGame();
      paused = false;
      $('#btn-pause').textContent = '⏸';
      $('#btn-pause').classList.remove('on');
      showStart(); // which also stops whoever was about to move
    };
  });

  // ---- overlays ------------------------------------------------------------

  function showCard(html, glass, size = '') {
    stopCamera();
    overlay.className = 'show' + (glass ? ' glass' : '');
    overlay.innerHTML = `<div class="card ${size}">${html}</div>`;
  }

  // Closes a window opened over the game, or over the new-game screen.
  function closeCard(wasPaused) {
    if (!game) return showHome();
    paused = wasPaused;
    hideOverlay();
    render();
  }

  function hideOverlay() {
    stopCamera();
    overlay.className = '';
    overlay.innerHTML = '';
  }

  const DEFAULT_NAMES = ['You', 'Player 1', 'Player 2', 'Player 3', 'Player 4'];
  const setup = {
    humans: 1,
    ais: 2,
    mode: 'single', // single | local | watch
    names: ['You', 'Player 2', 'Player 3', 'Player 4'],
    typed: [false, false, false, false], // seats where a name is being typed rather than picked
    faces: HUMAN_FACES.slice(),
    levels: [3, 3, 3, 3],
  };

  // Both opening screens mean "no game on the table".
  function resetToHome() {
    multiFrom = null;
    turnToken++;
    replayToken++;
    scene = null;
    clearHint();
    hideMoveBox();
    if (isOnline()) stopOnlineGame();
    game = null;
    $('#btn-save').disabled = true;
    layer.innerHTML = '';
  }

  const logoHtml = () =>
    `<div class="owner">Lynda's</div><div class="logo">${'RUMMI TIME'
      .split('')
      .map((c, i) => (c === ' ' ? '<span class="logo-gap"></span>' : `<span class="mini c${i % 4}" style="animation-delay:${i * 60}ms">${c}</span>`))
      .join('')}</div>`;

  // The opening curtain: the name and a promise, for a moment or until tapped.
  function showSplash() {
    const el = document.createElement('div');
    el.id = 'splash';
    el.innerHTML = `<div>${logoHtml()}<p class="promise">Ad free forever</p></div>`;
    document.body.appendChild(el);
    const close = () => {
      el.classList.add('gone');
      setTimeout(() => el.remove(), 600);
    };
    el.addEventListener('pointerdown', close);
    setTimeout(close, 2600);
  }

  let home = 'start'; // which opening screen a closed dialog returns to
  const showHome = () => (home === 'setup' ? showSetup() : showStart());

  // The first screen: what kind of game, or an invitation straight away.
  function showStart() {
    resetToHome();
    home = 'start';
    showCard(
      `
      <button class="start-more" id="start-more" title="More" aria-haspopup="true" aria-expanded="false">☰</button>
      <div class="start-menu" id="start-menu" hidden>
        <button id="menu-games">🎲 Your games<b id="menu-games-count"></b></button>
        <button id="load-saved">📂 Load a saved game…</button>
        <button id="open-roster">👥 Players and statistics…</button>
        <button id="open-settings">⚙ Settings…</button>
        <button id="watch">🤖 Watch the computer play…</button>
        ${P.cloudProfiles(db).length ? '<button id="log-out">🔓 Log out…</button>' : C.configured() ? '<button id="log-in">🔑 Log in…</button>' : ''}
        ${P.cloudProfiles(db).length ? '<button id="delete-account" class="danger-item">🗑 Delete my account…</button>' : ''}
        <div class="version" id="app-version"></div>
        <div class="user-count" title="Players who have registered a handle"></div>
      </div>
      ${logoHtml()}
      <div class="modes">
        <button class="mode" data-mode="single"><span class="icon">🧑‍💻</span><b>Single player</b><small>You against the computer</small></button>
        <button class="mode" data-mode="local"><span class="icon">👥</span><b>Same computer</b><small>2 to 4 people take turns here</small></button>
        <button class="mode" data-mode="online"><span class="icon">🌐</span><b>Multiplayer</b><small id="start-friends"></small><i class="multi-count" id="start-multi-count"></i></button>
      </div>
    `,
      false,
      'wide start'
    );
    if (window.rkCloud && window.rkCloud.version) {
      window.rkCloud.version().then((v) => {
        if ($('#app-version')) $('#app-version').textContent = 'Version ' + v;
      });
    }
    // the ☰ holds everything that is not a kind of game: the same on every screen size
    const menu = $('#start-menu');
    const toggleMenu = (open = menu.hidden) => {
      menu.hidden = !open;
      $('#start-more').setAttribute('aria-expanded', String(open));
    };
    $('#start-more').onclick = (e) => {
      e.stopPropagation();
      toggleMenu();
    };
    overlay.querySelector('.card').addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== $('#start-more')) toggleMenu(false);
    });
    $('#menu-games').onclick = () => showActiveGames();
    if ($('#delete-account')) $('#delete-account').onclick = () => confirmDeleteAccount(showStart);
    if ($('#log-out')) $('#log-out').onclick = () => confirmLogOut(showStart);
    if ($('#log-in')) $('#log-in').onclick = () => showLogIn(showStart);
    showMenuGamesCount();
    showMultiplayerCount();
    overlay.querySelectorAll('.mode').forEach((b) => {
      b.onclick = async () => {
        if (b.dataset.mode === 'online') return openMultiplayer();
        setup.mode = b.dataset.mode;
        showSetup();
      };
    });
    $('#watch').onclick = () => {
      setup.mode = 'watch';
      showSetup();
    };
    showUserCount();
    $('#load-saved').addEventListener('click', loadGame);
    $('#open-roster').addEventListener('click', showRoster);
    $('#open-settings').addEventListener('click', showSettings);
    reflectOnline();
  }

  // Who may sit at the table in each kind of local game: [fewest, most].
  const MODES = {
    single: { title: 'Single player', humans: [1, 1], ais: [1, 3] },
    local: { title: 'Same computer', humans: [2, 4], ais: [0, 2] },
    watch: { title: 'Watch the computer play', humans: [0, 0], ais: [2, 4] },
  };

  function showSetup() {
    resetToHome();
    home = 'setup';
    const mode = MODES[setup.mode] || MODES.single;
    const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));
    setup.humans = clamp(setup.humans, mode.humans);
    setup.ais = clamp(setup.ais, [mode.ais[0], Math.min(mode.ais[1], 4 - setup.humans)]);
    if (setup.humans + setup.ais < 2) setup.ais = 2 - setup.humans;
    showCard(
      `
      <button class="start-more" id="setup-more" title="Options" aria-haspopup="true" aria-expanded="false">☰</button>
      <div class="start-menu setup-menu" id="setup-menu" hidden>
        <h3>Settings</h3>
        ${settingsFormHtml()}
        ${endFirstHtml()}
        <button class="link" id="open-roster">👥 Registered players and statistics…</button>
        <p class="odds">Chance of making your first ${FIRST_MELD_POINTS}-point meld: <b>${FIRST_MELD_ODDS[0]}%</b> on your first turn, <b>${FIRST_MELD_ODDS[1]}%</b> by your second, <b>${FIRST_MELD_ODDS[2]}%</b> by your third.</p>
      </div>
      ${logoHtml()}
      <div class="setup-main">
        <h3>${mode.title}</h3>
        <div class="steppers">
          <div class="stepper" ${mode.humans[0] === mode.humans[1] ? 'hidden' : ''}>
            <div class="icon">🧑</div><div class="label">Human players</div>
            <div class="row"><button class="round" data-k="humans" data-d="-1">−</button><div class="val" id="v-humans"></div><button class="round" data-k="humans" data-d="1">+</button></div>
          </div>
          <div class="stepper">
            <div class="icon">🤖</div><div class="label">Computer players</div>
            <div class="row"><button class="round" data-k="ais" data-d="-1">−</button><div class="val" id="v-ais"></div><button class="round" data-k="ais" data-d="1">+</button></div>
          </div>
        </div>
        <div class="names" id="names"></div>
        <datalist id="known-names">${db.profiles.map((p) => `<option value="${esc(p.name)}">`).join('')}</datalist>
        <div class="ai-levels" id="ai-levels"></div>
      </div>
      <p class="hint" id="hint"></p>
      <div class="actions">
        <button class="btn big" id="setup-back">← Back</button>
        <button class="btn primary big" id="start">Start game</button>
      </div>
    `,
      false,
      'wide start'
    );
    // the ☰ holds the options; the screen itself is only who plays, and how well
    const menu = $('#setup-menu');
    const toggleMenu = (open = menu.hidden) => {
      menu.hidden = !open;
      $('#setup-more').setAttribute('aria-expanded', String(open));
    };
    $('#setup-more').onclick = (e) => {
      e.stopPropagation();
      toggleMenu();
    };
    overlay.querySelector('.card').addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !menu.contains(e.target) && e.target !== $('#setup-more')) toggleMenu(false);
    });
    $('#setup-back').onclick = showStart;
    bindSettingsForm(overlay);
    $('#open-roster').addEventListener('click', showRoster);

    // the picture and statistics beside a name follow whatever is typed
    const paintSlot = (i) => {
      const row = overlay.querySelector(`.name-pick[data-slot="${i}"]`);
      if (!row) return;
      const prof = P.findByName(db, setup.names[i]);
      row.querySelector('.face-btn').innerHTML = avatarHtml(prof || { face: setup.faces[i] });
      row.querySelector('.who-stats').textContent = prof
        ? statsLine(prof.id)
        : DEFAULT_NAMES.includes(setup.names[i].trim())
          ? 'Not registered — click the picture to register'
          : 'New name — registered when the game starts';
      row.classList.toggle('known', !!prof);
    };

    const refresh = () => {
      const total = setup.humans + setup.ais;
      $('#v-humans').textContent = setup.humans;
      $('#v-ais').textContent = setup.ais;
      overlay.querySelectorAll('.round').forEach((b) => {
        const d = +b.dataset.d;
        const v = setup[b.dataset.k] + d;
        const [lo, hi] = mode[b.dataset.k];
        b.disabled = v < lo || v > hi || total + d > 4 || total + d < 2;
      });
      if (setup.humans === 1 && setup.names[0] === 'Player 1') setup.names[0] = 'You';
      if (setup.humans > 1 && setup.names[0] === 'You') setup.names[0] = 'Player 1';
      // a seat with a placeholder name takes the next registered player on
      // this computer, unless a name is being typed for it
      const inUse = () => new Set(setup.names.slice(0, setup.humans).map((n) => n.trim().toLowerCase()));
      for (let i = 0; i < setup.humans; i++) {
        if (setup.typed[i] || !DEFAULT_NAMES.includes(setup.names[i].trim())) continue;
        const free = db.profiles.find((p) => !inUse().has(p.name.toLowerCase()));
        if (free) setup.names[i] = free.name;
      }
      $('#names').innerHTML = setup.names
        .slice(0, setup.humans)
        .map((n, i) => {
          const used = new Set(setup.names.slice(0, setup.humans).map((x, k) => (k === i ? '' : x.trim().toLowerCase())));
          const mine = P.findByName(db, n);
          const options = db.profiles
            .filter((p) => p === mine || !used.has(p.name.toLowerCase()))
            .map((p) => `<option value="p:${p.id}" ${p === mine ? 'selected' : ''}>${esc(p.name)}</option>`)
            .join('');
          const typing = !mine;
          return `<div class="name-pick" data-slot="${i}">
            <button class="face-btn" data-face="${i}" title="Register or edit this player"></button>
            <div class="who">
              <div class="who-row">
                ${db.profiles.length ? `<select class="who-pick" data-i="${i}">${options}<option value="new" ${typing ? 'selected' : ''}>Type a name…</option></select>` : ''}
                <input maxlength="12" data-i="${i}" value="${esc(n)}" placeholder="Player ${i + 1}" ${typing ? '' : 'hidden'}>
              </div>
              <small class="who-stats"></small></div></div>`;
        })
        .join('');
      for (let i = 0; i < setup.humans; i++) paintSlot(i);
      $('#ai-levels').innerHTML = Array.from({ length: setup.ais }, (_, i) => {
        const buttons = [1, 2, 3, 4, 5]
          .map((l) => `<button data-ai="${i}" data-level="${l}" class="${setup.levels[i] === l ? 'on' : ''}" title="${levelName(l)}">${levelName(l)}</button>`)
          .join('');
        return `<div class="ai-row"><span class="who">🤖 <span class="who-word">Computer </span>${i + 1}</span><div class="levels">${buttons}</div></div>`;
      }).join('');
      $('#hint').textContent =
        setup.humans === 0
          ? 'Spectator mode — sit back and watch the computer players battle it out.'
          : setup.humans === 1
            ? '' // the steppers already say it
            : 'Hot-seat mode — racks are hidden while you pass the device.';
    };
    overlay.querySelectorAll('.round').forEach((b) =>
      b.addEventListener('click', () => {
        setup[b.dataset.k] += +b.dataset.d;
        refresh();
      })
    );
    $('#names').addEventListener('input', (e) => {
      if (e.target.dataset.i === undefined || e.target.tagName !== 'INPUT') return;
      setup.names[+e.target.dataset.i] = e.target.value;
      setup.typed[+e.target.dataset.i] = true;
      paintSlot(+e.target.dataset.i);
    });
    $('#names').addEventListener('change', (e) => {
      const sel = e.target.closest('select.who-pick');
      if (!sel) return;
      const i = +sel.dataset.i;
      if (sel.value === 'new') {
        setup.typed[i] = true;
        setup.names[i] = i === 0 && setup.humans === 1 ? 'You' : `Player ${i + 1}`;
        refresh();
        const input = overlay.querySelector(`.name-pick[data-slot="${i}"] input`);
        if (input) {
          input.focus();
          input.select();
        }
        return;
      }
      const prof = P.findById(db, sel.value.slice(2));
      if (!prof) return;
      setup.typed[i] = false;
      setup.names[i] = prof.name;
      setup.faces[i] = prof.face;
      refresh();
    });
    $('#names').addEventListener('click', (e) => {
      const btn = e.target.closest('.face-btn');
      if (!btn) return;
      const i = +btn.dataset.face;
      const prof = P.findByName(db, setup.names[i]);
      const typed = DEFAULT_NAMES.includes(setup.names[i].trim()) ? '' : setup.names[i];
      showProfile(prof || { name: typed, face: setup.faces[i] }, (saved) => {
        if (saved) {
          setup.names[i] = saved.name;
          setup.faces[i] = saved.face;
        }
        showSetup();
      });
    });
    $('#ai-levels').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-level]');
      if (!b) return;
      setup.levels[+b.dataset.ai] = +b.dataset.level;
      refresh();
    });
    $('#start').addEventListener('click', () => {
      const players = [];
      const used = new Set();
      for (let i = 0; i < setup.humans; i++) {
        const name = setup.names[i].replace(/\s+/g, ' ').trim().slice(0, 12) || `Player ${i + 1}`;
        if (used.has(name.toLowerCase())) return toast(`Two players are both called “${name}” — please change one.`);
        used.add(name.toLowerCase());
        // statistics are kept by name: a new name is registered on the spot,
        // the placeholder names are not
        let prof = P.findByName(db, name);
        if (!prof && !DEFAULT_NAMES.includes(name)) prof = P.saveProfile(db, { name, face: setup.faces[i] });
        players.push({
          name: prof ? prof.name : name,
          isAI: false,
          face: prof ? prof.face : setup.faces[i],
          photo: prof ? prof.photo : null,
          profileId: prof ? prof.id : null,
        });
      }
      db.lastPlayers = players.map((p) => p.name);
      saveDb();
      // each game draws different computer players, never one that shares a human's name
      const names = RK.shuffle(AI_NAMES.filter((n) => !used.has(n.toLowerCase())));
      for (let i = 0; i < setup.ais; i++) players.push({ name: names[i], isAI: true, face: AI_FACES[i], level: setup.levels[i] });
      startGame({ players, endAtFirstOut: settings.endAtFirstOut });
    });
    bindEndFirst();
    refresh();
  }

  // ---- registered players ------------------------------------------------------

  let camStream = null;
  function stopCamera() {
    if (camStream) camStream.getTracks().forEach((t) => t.stop());
    camStream = null;
  }

  // The list of everyone registered on this computer, with their statistics.
  function showRoster() {
    const rows = db.profiles
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(
        (p) => `<div class="score-row" style="--pc:${PLAYER_COLORS[0]}">
          <div class="avatar">${avatarHtml(p)}</div>
          <div class="name">${esc(p.name)}</div>
          <div class="left">${statsHtml(p.id)}${p.handle ? `<small class="handle">@${esc(p.handle)}${p.id === db.me ? ' (you)' : ''}</small>` : ''}${p.imHandle ? `<small class="handle">📨 ${esc(p.imHandle)}</small>` : ''}</div>
          <button class="tool" data-edit="${p.id}">Edit</button>
        </div>`
      )
      .join('');
    showCard(
      `<h2>Registered players</h2>
       <p>Statistics are kept for everyone registered here, from the games finished on this device. Offline games (against the computer, or several people on one device) and online games are counted apart.</p>
       <div class="scores roster">${rows || '<p class="hint">Nobody is registered yet.</p>'}</div>
       <div class="actions">
         <button class="btn big" id="roster-back">Back</button>
         <button class="btn big primary" id="roster-new">Register a new player</button>
       </div>`,
      false
    );
    $('#roster-back').onclick = showHome;
    $('#roster-new').onclick = () => showProfile({ name: '', face: FACE_CHOICES[db.profiles.length % FACE_CHOICES.length] }, showRoster);
    overlay.querySelectorAll('[data-edit]').forEach((b) => (b.onclick = () => showProfile(P.findById(db, b.dataset.edit), showRoster)));
  }

  // Register or edit one player. done(profile) is called with the saved
  // profile, or with null if nothing was saved.
  function showProfile(start, done) {
    const draft = {
      id: start.id || null,
      name: start.name || '',
      face: start.face || '😀',
      photo: start.photo || null,
      imHandle: start.imHandle || '',
      handle: start.handle || '', // the unique handle other players find this person by
      visibility: start.visibility === 'private' ? 'private' : 'public',
      multi: start.multi === true,
      gc: start.gc || null,
      cloud: start.cloud === true,
      quick: start.quick === true, // the first online player: a name and a picture, nothing else
      register: start.register === true, // the owner of this device signing up: handle, listing, Game Center
    };
    const existing = !!draft.id;
    const reg = draft.register || (existing && draft.id === db.me);
    const gcHere = !!window.rkGameCenter; // only inside the iPhone and iPad app
    showCard(
      `<h2>${draft.register ? 'Welcome to Rummi Time' : existing ? 'Edit player' : draft.quick ? 'Create your player' : 'Register a player'}</h2>
       ${draft.register ? '<p>Choose a handle, so friends and other players can find you, and a picture or a photo.</p>' : ''}
       ${draft.quick ? '<p>Pick a name nobody else is using, and a picture — or take a photo.</p>' : ''}
       <div class="profile-edit">
         <div class="pic">
           <div class="avatar huge" id="pf-avatar"></div>
           <video id="pf-video" autoplay playsinline muted></video>
           <div class="pic-actions">
             <button class="btn ghost" id="pf-cam">📷 Use the camera</button>
             <button class="btn primary" id="pf-snap">Take photo</button>
             <button class="btn ghost" id="pf-nophoto">Remove photo</button>
           </div>
         </div>
         <div class="fields">
           ${
             reg
               ? `<label>Handle <small>how other players find you: 3 to 16 letters, digits or _</small>
             <input id="pf-uh" maxlength="16" value="${esc(draft.handle)}" placeholder="your_handle" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
           <p class="hint" id="pf-uh-status"></p>`
               : ''
           }
           <label>${reg ? 'Name at the table <small>optional — your handle is used if you leave it empty</small>' : 'Name'}<input id="pf-name" maxlength="12" value="${esc(draft.name)}" placeholder="${reg ? 'Same as your handle' : 'Your name'}"></label>
           ${
             reg
               ? `<div class="label">Who can invite you?</div>
           <label class="opt cloud-opt"><input type="radio" name="pf-vis" value="public" ${draft.visibility === 'public' ? 'checked' : ''}> Public
             <small>You join the pool of available players and can be matched to random games.</small></label>
           <label class="opt cloud-opt"><input type="radio" name="pf-vis" value="private" ${draft.visibility === 'private' ? 'checked' : ''}> Private
             <small>Only people who type your exact handle can invite you.</small></label>
           <label class="opt cloud-opt"><input type="checkbox" id="pf-multi" ${draft.multi ? 'checked' : ''}> I am happy to play more than one game at a time</label>
           ${existing ? '' : `<label class="opt cloud-opt"><input type="checkbox" id="pf-terms"> I agree to the community rules
             <small>No objectionable names or pictures and no abuse of other players. There is no tolerance for either: reported players can be removed.</small></label>
           <button type="button" class="link" id="pf-terms-link">Read the community rules</button>`}
           ${existing && draft.cloud && appleHere() && C.configured() ? '<div class="label">Apple ID</div><div class="account-row pf-apple" id="pf-apple"><small>Checking the Apple ID…</small></div>' : ''}
           ${gcHere ? `<button type="button" class="btn ghost" id="pf-gc">🎮 ${draft.gc ? 'Game Center: ' + esc(draft.gc.alias || 'linked') : 'Link Game Center (optional)'}</button>` : ''}`
               : draft.quick
                 ? ''
                 : `<label>iMessage phone or email <small>optional — so this player can be invited to games in a later version</small>
             <input id="pf-im" maxlength="100" value="${esc(draft.imHandle)}" placeholder="+1 555 010 2030 or name@example.com"></label>
           <label class="opt cloud-opt"><input type="checkbox" id="pf-cloud" ${draft.cloud ? 'checked' : ''}> Plays online from this device
             <small>${C.configured() ? 'Friends will see when this player is online and can invite them' : 'Online play is not set up yet — see docs/online.md'}</small></label>`
           }
           <div class="label">Picture to use when there is no photo</div>
           <div class="face-grid">${FACE_CHOICES.map((f) => `<button type="button" data-f="${f}">${f}</button>`).join('')}</div>
           ${existing ? `<div class="pf-stats">${statsHtml(draft.id)}</div>` : ''}
         </div>
       </div>
       <p class="hint" id="pf-error"></p>
       <div class="actions">
         ${existing && !reg ? '<button class="btn big danger" id="pf-delete">Delete</button>' : ''}
         ${existing && reg && draft.cloud ? '<button class="btn big danger" id="pf-delete-account">Delete my account</button>' : ''}
         <button class="btn big" id="pf-cancel">${draft.register ? 'Skip for now' : 'Cancel'}</button>
         <button class="btn big primary" id="pf-save">${existing ? 'Save' : draft.register ? 'Register' : draft.quick ? "Let's play" : 'Register'}</button>
       </div>`,
      false,
      'pf'
    );
    const video = $('#pf-video');
    const paint = (live) => {
      $('#pf-avatar').innerHTML = avatarHtml(draft);
      $('#pf-avatar').style.display = live ? 'none' : '';
      video.style.display = live ? 'block' : 'none';
      $('#pf-cam').style.display = live ? 'none' : '';
      $('#pf-cam').textContent = draft.photo ? '📷 Retake photo' : '📷 Use the camera';
      $('#pf-snap').style.display = live ? '' : 'none';
      $('#pf-nophoto').style.display = !live && draft.photo ? '' : 'none';
      overlay.querySelectorAll('.face-grid button').forEach((b) => b.classList.toggle('on', b.dataset.f === draft.face));
    };
    const leave = (saved) => {
      stopCamera();
      done(saved);
    };
    paint(false);

    $('#pf-cam').onclick = async () => {
      $('#pf-error').textContent = '';
      try {
        if (window.rkStore && !(await window.rkStore.askCamera())) {
          throw new Error('camera access was not granted — allow it in System Settings › Privacy & Security › Camera');
        }
        camStream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
        if (!video.isConnected) return stopCamera(); // the dialog was closed while the camera was starting
        video.srcObject = camStream;
        paint(true);
      } catch (err) {
        stopCamera();
        $('#pf-error').textContent = 'Could not use the camera: ' + err.message;
      }
    };
    $('#pf-snap').onclick = () => {
      // crop the middle square and mirror it, the way the preview shows it
      const size = Math.min(video.videoWidth, video.videoHeight);
      if (!size) return;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 192;
      const ctx = canvas.getContext('2d');
      ctx.translate(192, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(video, (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size, 0, 0, 192, 192);
      draft.photo = canvas.toDataURL('image/jpeg', 0.85);
      stopCamera();
      paint(false);
    };
    $('#pf-nophoto').onclick = () => {
      draft.photo = null;
      paint(false);
    };
    overlay.querySelector('.face-grid').onclick = (e) => {
      const b = e.target.closest('button[data-f]');
      if (!b) return;
      draft.face = b.dataset.f;
      paint(!!camStream);
    };
    if (reg) {
      const status = $('#pf-uh-status');
      let checking = 0;
      $('#pf-uh').oninput = () => {
        const typed = $('#pf-uh').value;
        const mine = P.cleanUserHandle(typed);
        clearTimeout(checking);
        status.textContent = typed && !mine ? 'A handle is 3 to 16 letters, digits or underscores.' : '';
        if (!mine || !C.configured()) return;
        checking = setTimeout(async () => {
          let owner = null;
          let problem = '';
          try {
            owner = await C.handleOwner(mine);
          } catch (err) {
            problem = L.explainCloudError(err);
          }
          if ($('#pf-uh') && $('#pf-uh').value && P.cleanUserHandle($('#pf-uh').value) === mine) {
            status.textContent = problem ? `Could not check “${mine}”. ${problem}` : owner && owner !== draft.id ? `“${mine}” is already taken.` : `✓ “${mine}” is available.`;
          }
        }, 400);
      };
      if (gcHere) {
        $('#pf-gc').onclick = async () => {
          $('#pf-error').textContent = '';
          try {
            const info = await window.rkGameCenter.signIn();
            if (!info || !info.id) throw new Error('Game Center did not answer.');
            draft.gc = { id: info.id, alias: info.alias || info.name || '' };
            $('#pf-gc').textContent = '🎮 Game Center: ' + (draft.gc.alias || 'linked');
          } catch (err) {
            $('#pf-error').textContent = 'Could not link Game Center: ' + (err && err.message ? err.message : err);
          }
        };
      }
    }
    $('#pf-cancel').onclick = () => leave(null);
    if ($('#pf-terms-link')) $('#pf-terms-link').onclick = () => openExternal(TERMS_URL);
    $('#pf-save').onclick = async () => {
      try {
        const before = draft.id ? P.findById(db, draft.id) : null;
        const wasCloud = before ? before.cloud : false;
        const oldName = before ? before.name : '';
        const typedHandle = reg ? P.cleanUserHandle($('#pf-uh').value) : '';
        if (reg && !typedHandle) throw new Error('A handle is 3 to 16 letters, digits or underscores.');
        if (reg && $('#pf-terms') && !$('#pf-terms').checked) throw new Error('Please agree to the community rules to play online.');
        const name = reg ? $('#pf-name').value.trim() || typedHandle.slice(0, 12) : $('#pf-name').value;
        const cloud = draft.quick || reg ? true : $('#pf-cloud').checked;
        if (P.isOffensive(name)) throw new Error('Please choose a friendlier name.');
        // online, a name can belong to one player only
        if (cloud && C.configured() && name.trim()) {
          $('#pf-save').disabled = true;
          const owner = await C.nameOwner(name).catch(() => null);
          $('#pf-save').disabled = false;
          if (owner && owner !== draft.id) throw new Error(`“${name.trim()}” is already taken by another online player. Try another name.`);
        }
        const snapshot = JSON.stringify(db);
        const oldHandle = before ? before.handle : '';
        const saved = P.saveProfile(db, {
          ...draft,
          name,
          imHandle: draft.quick || reg ? draft.imHandle : $('#pf-im').value,
          handle: reg ? typedHandle : undefined,
          visibility: reg ? overlay.querySelector('input[name=pf-vis]:checked').value : undefined,
          multi: reg ? $('#pf-multi').checked : undefined,
          gc: reg ? draft.gc : undefined,
          cloud,
        });
        if (reg) {
          // the handle belongs to one player only, online: the claim decides
          $('#pf-save').disabled = true;
          try {
            if (!C.configured()) throw new Error('Online play is not set up on this computer yet.');
            await C.init();
            await C.publishPlayer(saved); // the claim is checked against this record
            const got = typedHandle === oldHandle ? true : await C.claimHandle(typedHandle, saved.id);
            if (got !== true) throw new Error(`“${typedHandle}” is already taken. Try another handle.`);
            if (oldHandle && oldHandle !== typedHandle) C.releaseHandle(oldHandle, saved.id).catch(() => {});
          } catch (err) {
            db = P.cleanDb(JSON.parse(snapshot)); // nothing was registered
            throw new Error(L.explainCloudError(err));
          } finally {
            if ($('#pf-save')) $('#pf-save').disabled = false;
          }
          db.me = saved.id;
        }
        saveDb();
        online.clashes.delete(saved.id);
        if (wasCloud && (!saved.cloud || L.nameKey(oldName) !== L.nameKey(saved.name))) await C.releaseName(oldName, saved.id).catch(() => {});
        if (saved.cloud) goOnline(); // publishes the new or changed record
        else if (wasCloud) C.removePlayer(saved.id).catch(() => {});
        leave(saved);
      } catch (err) {
        $('#pf-error').textContent = err.message;
      }
    };
    if ($('#pf-delete-account')) $('#pf-delete-account').onclick = () => confirmDeleteAccount(() => showProfile(start, done));
    if ($('#pf-apple')) fillProfileApple($('#pf-apple'), () => showProfile(start, done), stopCamera);
    if (existing && $('#pf-delete')) {
      $('#pf-delete').onclick = () => {
        if ($('#pf-delete').dataset.sure !== 'yes') {
          $('#pf-delete').dataset.sure = 'yes';
          $('#pf-delete').textContent = 'Really delete?';
          return;
        }
        if (draft.cloud) C.releaseName(draft.name, draft.id).catch(() => {}).then(() => C.removePlayer(draft.id).catch(() => {}));
        P.removeProfile(db, draft.id);
        saveDb();
        leave(null);
      };
    }
  }

  // Deleting the account (App Store guideline 5.1.1(v)): everything the account has online is removed,
  // and the players on this device that play online. Statistics of those players go with them.
  function confirmDeleteAccount(back) {
    showCard(
      `<h2>Delete your account?</h2>
       <p>This permanently deletes your account: your handle, name and picture, your place in the list of players, your rankings, friends and recent players, invitations, notification settings and your online games (games being played: you drop out). It cannot be undone.</p>
       <p class="hint">Players and games that are only on this device (against the computer, or with others on this computer) are not affected, except the statistics of your online player.</p>
       <p class="hint" id="del-status"></p>
       <div class="actions">
         <button class="btn big" id="del-no">Keep my account</button>
         <button class="btn big danger" id="del-yes">Delete my account</button>
       </div>`,
      true
    );
    $('#del-no').onclick = () => (back ? back() : showHome());
    $('#del-yes').onclick = async () => {
      if ($('#del-yes').dataset.sure !== 'yes') {
        $('#del-yes').dataset.sure = 'yes';
        $('#del-yes').textContent = 'Really delete everything?';
        return;
      }
      $('#del-yes').disabled = $('#del-no').disabled = true;
      $('#del-status').textContent = 'Deleting your account…';
      const mine = P.cloudProfiles(db);
      try {
        stopLobby();
        if (isOnline()) stopOnlineGame(true);
        // nothing is watched any more: the records are about to go
        for (const k of ['stopQueue', 'stopRecent', 'stopFriends', 'stopConn', 'stopInbox']) if (online[k]) online[k]();
        if (stopMyGames) stopMyGames();
        // an account tied to an Apple ID asks Apple once more, so Apple can forget it too
        if (window.rkApple && C.signedInWith().includes('apple.com')) {
          $('#del-status').textContent = 'Confirm with Apple, so Apple forgets this app too…';
          const apple = await window.rkApple.signIn().catch((err) => {
            throw new Error('Deleting an account tied to an Apple ID needs one last Sign in with Apple (' + (err && err.message ? err.message : err) + ').');
          });
          await C.revokeApple(apple);
          $('#del-status').textContent = 'Deleting your account…';
        }
        await C.deleteAccount(mine);
      } catch (err) {
        $('#del-status').textContent = 'Could not delete the account: ' + L.explainCloudError(err) + ' Nothing more was changed; try again.';
        $('#del-yes').disabled = $('#del-no').disabled = false;
        $('#del-yes').dataset.sure = '';
        $('#del-yes').textContent = 'Delete my account';
        return;
      }
      for (const p of mine) P.removeProfile(db, p.id);
      db.me = null;
      settings.currentGame = null;
      settings.hostedGames = [];
      settings.parked = settings.parked && settings.parked.players.some((p) => p.profileId && mine.some((m) => m.id === p.profileId)) ? null : settings.parked;
      saveSettings();
      await saveDb();
      $('#del-status').textContent = 'Your account was deleted.';
      setTimeout(() => location.reload(), 800); // a clean start: nobody is signed in
    };
  }

  // The first thing a new player sees: pick a handle and a picture, say whether
  // other players may find them, and whether they will play several online games
  // at once. Someone who already plays online from this device keeps that player.
  function showRegister(after) {
    const known = P.cloudProfiles(db)[0];
    const start = known
      ? { ...known, register: true }
      : { name: '', face: FACE_CHOICES[db.profiles.length % FACE_CHOICES.length], cloud: true, register: true };
    showProfile(start, (saved) => {
      if (!saved && !settings.registerSkipped) {
        settings.registerSkipped = true; // asked once; Multiplayer asks again when it is needed
        saveSettings();
      }
      return after ? after(saved) : showHome();
    });
  }

  // match: the points so far when this is the next round of a match
  async function startGame(cfg, match = null) {
    const token = ++turnToken;
    replayToken++;
    scene = null;
    clearHint();
    hideMoveBox();
    $('#log-list')._count = -1;
    lastSort.clear();
    activeTile = null;
    if (isOnline()) {
      stopOnlineGame(false);
      stopChat();
    }
    config = cfg;
    game = new Game({ players: cfg.players, match, endAtFirstOut: cfg.endAtFirstOut === true, cols: chooseCols() });
    $('#status-game').textContent = roundLabel(game);
    view = null;
    busy = true;
    thinking = -1;
    statusOverride = '';
    buildPlayers();
    buildTiles();
    const draws = game.pickFirstPlayer();
    renderInstant();
    await showFirstPick(draws, token);
    if (token !== turnToken) return;
    hideOverlay();
    game.deal();
    game.beginTurn();
    if (humans() === 0) view = game.current;
    else if (humans() === 1) view = game.players.findIndex((p) => !p.isAI);
    statusOverride = 'Dealing 14 tiles to every player…';
    clack(6);
    render({ stagger: true });
    await sleep(1500);
    if (token !== turnToken) return;
    runTurn();
  }

  async function showFirstPick(draws, token) {
    showCard(`
      <h2 id="pick-title">Who goes first?</h2>
      <p id="pick-sub">Everyone draws a tile — the highest number starts.</p>
      <div class="draws">
        ${draws
          .map(
            (t, i) => `
          <div class="draw" id="draw-${i}" style="--pc:${PLAYER_COLORS[i]}">
            <div class="crown">👑</div>
            <div class="flip"><div class="inner">
              <div class="face back"></div>
              <div class="face front mini c${t.color}" style="width:100%;height:100%;background-image:url(${tileArt(t)})"><span class="n">${t.value}</span></div>
            </div></div>
            <div class="avatar">${face(i)}</div>
            <div class="who">${esc(game.players[i].name)}</div>
          </div>`
          )
          .join('')}
      </div>
    `);
    for (let i = 0; i < draws.length; i++) {
      await sleep(700);
      if (token !== turnToken) return;
      $(`#draw-${i} .flip`).classList.add('open');
      clack();
    }
    await sleep(900);
    if (token !== turnToken) return;
    draws.forEach((_, i) => $('#draw-' + i).classList.add(i === game.current ? 'won' : 'lost'));
    const p = current();
    $('#pick-title').textContent = isMe(p.id) ? 'You go first!' : `${p.name} goes first!`;
    $('#pick-sub').textContent = `Highest tile: ${draws[game.current].value}`;
    tone(660, 990, 0.25, 0.15);
    await sleep(2000);
  }

  function showCurtain(p) {
    return new Promise((resolve) => {
      showCard(
        `<div class="logo"><span class="mini c1" style="font-size:30px">${face(p.id)}</span></div>
         <h2>${esc(p.name)}, it's your turn</h2>
         <p>Pass the device — the rack stays hidden until you are ready.</p>
         <button class="btn primary big" id="ready">Show my tiles</button>`,
        true
      );
      $('#ready').onclick = () => {
        hideOverlay();
        resolve();
      };
    });
  }

  function showGameOver() {
    if (!isOnline()) forgetLocalGame();
    busy = true;
    thinking = -1;
    statusOverride = '';
    render();
    if (isOnline()) {
      const gid = game.id;
      recordOnlineResult(game, config.players.map((cp) => ({ pid: cp.profileId, device: cp.device })));
      stopOnlineGame(true);
      C.endGame(gid); // only the host's computer is allowed to; others are refused quietly
      // the finished game stays in the database for a week, so that every
      // player's device gets to see the result; tidyMyGames removes it then
    }
    const { winner, reason, ranking, scores } = game.result;
    if (P.recordGame(db, game)) saveDb(); // statistics for the registered players
    const w = game.players[winner];
    const youWon = isMe(w.id);
    if (youWon) askForRating();
    const title = youWon ? 'You win!' : `${esc(w.name)} wins!`;
    const round = game.match.round;
    const match = game.matchTotals();
    const sub =
      (round > 1 ? `Round ${round}. ` : '') +
      (reason === 'forfeit' ? 'Everyone else dropped out.' : reason !== 'out' ? 'The pool ran dry and nobody could move.' : game.endAtFirstOut && game.players.length > 1 && game.finishOrder.length < game.players.length ? `${esc(w.name)} used all their tiles first, which ends the game.` : 'Everyone played all of their tiles.') +
      ' <small>Rummikub points: the first one out gains what everyone else still held when they went out (a joker is 30).</small>';
    const onlineGame = isOnline();
    const hosting = onlineGame && settings.hostedGames.includes(game.id);
    const canDeal = hosting && !config.players.some((p) => p.absent) && !(config.options && config.options.kind === 'random'); // random games are one round
    const hostName = onlineGame ? (config.players.find((p) => p.profileId === config.hostPid) || {}).name || 'The host' : '';
    const oneRound = onlineGame && config.options && config.options.kind === 'random';
    if (onlineGame && !hosting && !oneRound) followNextRound(game.id);
    showCard(
      `<div class="logo"><span class="mini c3" style="font-size:32px">🏆</span></div>
       <h1>${title}</h1><p>${sub}</p>
       <div class="scores">
        ${ranking
          .map((i, rank) => {
            const p = game.players[i];
            const left = game.rackTiles(p);
            const pts = scores[i];
            const score = `<div class="score ${pts > 0 ? 'plus' : pts < 0 ? 'minus' : ''}">${signed(pts)}${round > 1 ? `<small>total ${signed(match[i])}</small>` : ''}</div>`;
            return `<div class="score-row ${i === winner ? 'winner' : ''}" style="--pc:${PLAYER_COLORS[i]}">
              <div class="place">${medal(rank + 1)}</div>
              <div class="avatar">${face(i)}</div>
              <div class="name">${esc(p.name)}</div>
              <div class="left">${p.dropped ? 'Dropped out' : left.length ? left.map((t) => miniTile(t, true)).join('') : `Went out ${ordinal(p.place)}`}${p.profileId && P.findById(db, p.profileId) ? `<small class="handle">📊 ${statsHtml(p.profileId)}</small>` : ''}</div>
              ${score}
            </div>`;
          })
          .join('')}
       </div>
       ${onlineGame && !hosting && !oneRound ? `<p class="hint">When ${esc(hostName)} deals round ${round + 1}, you join it from here.</p>` : ''}
       <div class="actions">
         ${!onlineGame || canDeal ? `<button class="btn big" id="again">Next round</button>` : ''}
         <button class="btn big" id="home-btn">🏠 Home</button>
         <button class="btn big primary" id="fresh">New game</button>
       </div>`,
      true
    );
    confetti(overlay);
    victory();
    const finished = game;
    if ($('#again')) $('#again').onclick = () => (onlineGame ? startNextOnlineRound(finished) : startGame(config, finished.nextMatch()));
    $('#home-btn').onclick = () => {
      stopFollowing();
      showStart();
    };
    // a new game of the same kind: the set-up screen (or Multiplayer, for an online game)
    $('#fresh').onclick = () => {
      stopFollowing();
      if (onlineGame) {
        resetToHome();
        return openMultiplayer();
      }
      const ais = config.players.filter((p) => p.isAI).length;
      setup.mode = ais === config.players.length ? 'watch' : ais ? 'single' : 'local';
      showSetup();
    };
  }

  // The choice, when a game is set up, to end it once the first player is out.
  const endFirstHtml = () =>
    `<label class="opt end-first"><input type="checkbox" id="end-first" ${settings.endAtFirstOut ? 'checked' : ''}> End the game by itself when the first player has used all their tiles <small>(otherwise the winner chooses: end it, or play on)</small></label>`;
  function bindEndFirst() {
    const box = $('#end-first');
    if (!box) return;
    box.onchange = () => {
      settings.endAtFirstOut = box.checked;
      saveSettings();
    };
  }

  const signed = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');
  const roundLabel = (g) => (g && g.match && g.match.round > 1 ? `Round ${g.match.round}` : '');

  // The host deals the next round of an online match: a new game at the same
  // table, with the same seats, which everyone's computer follows into.
  async function startNextOnlineRound(prev) {
    const uid = C.deviceId();
    const seats = config.players.map((p) => (p.isAI ? { pid: p.profileId, device: p.device, name: p.name, face: p.face, ai: true, level: p.level } : { pid: p.profileId, device: p.device, name: p.name, face: p.face }));
    const me = seats.find((s) => s.pid === config.hostPid && s.device === uid);
    if (!me || seats.some(L.isAbsent)) return toast('Only the host can deal the next round, once everyone has joined.');
    const name = config.name;
    const nextMatch = prev.nextMatch();
    let gid, g, draws;
    try {
      gid = await C.createGame(me, name);
      for (let i = 0; i < seats.length; i++) await C.setSeat(gid, i, { ...seats[i], token: null, status: 'ready' });
      g = new Game({ id: gid, players: seats.map((s) => (s.ai ? { name: s.name, isAI: true, level: s.level } : { name: s.name, isAI: false, profileId: s.pid })), match: nextMatch, endAtFirstOut: prev.endAtFirstOut, cols: prev.cols });
      draws = g.pickFirstPlayer();
      g.deal();
      g.beginTurn();
      await C.startGame(gid, {
        players: seats,
        devices: [...new Set(seats.map((s) => s.device))],
        start: { draws: draws.map((t) => t.id), current: g.current },
        stateJson: JSON.stringify(g),
        current: g.current,
        name,
        round: nextMatch.round,
      });
      await C.setNextRound(prev.id, gid);
    } catch (err) {
      return toast('Could not deal the next round: ' + err.message);
    }
    C.addMyGame(gid, { name, host: true });
    const meta = { host: config.hostPid, hostDevice: uid, name, startedAt: C.serverNow(), phase: 'playing', players: seats, start: { draws: draws.map((t) => t.id), current: g.current }, round: nextMatch.round, next: null };
    hideOverlay();
    beginOnlineGame(meta, g);
  }

  // At the end of an online round, the others wait for the host's next deal.
  // Whoever is still looking at the result joins it straight away; anyone
  // who moved on finds it among their games.
  let followOff = null;
  function stopFollowing() {
    if (followOff) followOff();
    followOff = null;
  }
  function followNextRound(gid) {
    stopFollowing();
    let done = false;
    const stop = C.watchMeta(gid, async (meta) => {
      if (done || !meta || !meta.next) return;
      done = true;
      setTimeout(() => {
        stop();
        if (followOff === stop) followOff = null;
      });
      const next = await C.readMeta(meta.next).catch(() => null);
      if (!next || !next.devices.includes(C.deviceId())) return;
      await C.addMyGame(meta.next, { name: next.name, host: false });
      if (game && game.over && game.id === gid) {
        hideOverlay();
        joinStartedGame(meta.next, next);
      } else toast(`Round ${next.round} of “${next.name || 'your online game'}” has started — open it from 🎲 Games.`);
    });
    followOff = stop;
  }

  window.__rk = {
    get game() {
      return game;
    },
    render,
    settings,
    get db() {
      return db;
    },
    showSettings,
    showStart,
    showSetup,
    online,
    cloud: C,
    goOnline,
    handleUrl,
    hostLobby,
    createMessageInvite,
    openGame,
    showGames,
    get lobby() {
      return lobby;
    },
    celebrate: () => scrabalicious({ player: 0, count: 8 }),
    showWinner,
    showPlayerSafety,
  };

  // On a phone the keyboard pushes the page up; put it back once typing ends.
  document.addEventListener('focusout', () =>
    setTimeout(() => {
      if (document.activeElement.matches('input, textarea, select')) return;
      window.scrollTo(0, 0);
      settleLayout();
    }, 60)
  );

  // Settings and profiles are read from their files before anything is shown.
  async function init() {
    let saved = await store.read('settings');
    if (!saved) {
      try {
        saved = JSON.parse(localStorage.getItem(LEGACY_SETTINGS_KEY)); // from before the config file
      } catch (err) {
        saved = null;
      }
    }
    applySettings(saved);
    applyAwake();
    db = P.cleanDb(await store.read(PROFILES_STORE));
    db.lastPlayers.forEach((name, i) => {
      if (P.findByName(db, name)) setup.names[i] = name;
    });
    reflectSound();
    reflectLog();
    showStart();
    showSplash();
    if (!P.me(db) && C.configured() && !settings.registerSkipped) showRegister();
    if (P.cloudProfiles(db).length) await goOnline();
    let url = null;
    if (window.rkCloud) {
      window.rkCloud.onUrl(handleUrl);
      url = await window.rkCloud.pendingUrl();
    }
    tidyHostedGames();
    if (window.rkPush) {
      window.rkPush.clearBadge().catch(() => {});
      const gid = await window.rkPush.pendingGame().catch(() => null);
      if (L.isId(gid)) return window.__rkOpenGame(gid);
    }
    if (url) handleUrl(url);
    else if (!maybeOfferApple()) scheduleActiveGames();
  }
  loadTilePictures();
  init();
})();
