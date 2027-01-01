// PROTOTYPE - NOT FOR PRODUCTION
// Question: Is "shoot it now, or let it climb and net it with others?" still a real choice after ten minutes?
// Date: 2027-01-01
// Every tuning value lives here, from design/numbers.md (section in brackets). CONFIG holds single
// values with value, min, max and step, read live through tune.<name>. TABLES holds the lists:
// tube shapes, enemy kinds, levels. Depth d: 0 at the rim, 1 at the far end. d/s: depth a second.
window.CONFIG = {
  seed: { value: 0, min: 0, max: 999999, step: 1 }, // 0: from the clock; ?seed=N in the address wins
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 }, // master
  voices: { value: 12, min: 4, max: 32, step: 1 }, // sounds at once, the oldest stops first

  // Tube (2)
  unit: { value: 0.385, min: 0.25, max: 0.5, step: 0.005 }, // U, part of the smaller window side
  centreY: { value: 0.54, min: 0.3, max: 0.7, step: 0.01 },
  centreYTall: { value: 0.44, min: 0.3, max: 0.7, step: 0.01 }, // when W < H
  perspective: { value: 4, min: 1, max: 8, step: 0.1 }, // s(d) = 1 / (1 + this * d)
  bodyOfLane: { value: 0.8, min: 0.4, max: 1, step: 0.05 },
  bodyMaxU: { value: 0.30, min: 0.1, max: 0.5, step: 0.01 },
  bodyMinPx: { value: 14, min: 8, max: 30, step: 1 },
  bodyMinTouch: { value: 19, min: 8, max: 30, step: 1 }, // the same in the touch layout
  // Touch layout (3): the tube fills what these leave free
  touchRim: { value: 0.17, min: 0.1, max: 0.3, step: 0.01 }, // U round the rim, for the craft
  touchHud: { value: 8, min: 4, max: 14, step: 0.5 }, // text sizes kept on top in portrait: HUD and prompt
  touchThumb: { value: 0.22, min: 0, max: 0.4, step: 0.01 }, // of H kept at the bottom in portrait
  touchSide: { value: 0.15, min: 0, max: 0.3, step: 0.01 }, // of W kept on each side in landscape

  // Craft and input (3); steps are 1/60 s
  pointerSteps: { value: 2, min: 1, max: 10, step: 1 }, // mouse and touch: steps a lane
  keyFirstSteps: { value: 7, min: 1, max: 20, step: 1 },
  keyNextSteps: { value: 4, min: 1, max: 20, step: 1 },
  pointerNearer: { value: 0.10, min: 0, max: 0.5, step: 0.01 }, // another lane must be this much nearer
  pointerDeadU: { value: 0.5, min: 0, max: 1, step: 0.05 }, // inside a closed rim, farther than this: no change
  pointerWakePx: { value: 8, min: 0, max: 40, step: 1 }, // movement that takes steering back from the keys
  keyDot: { value: 0.25, min: 0, max: 0.9, step: 0.05 },
  keyMemory: { value: 0.35, min: 0, max: 1, step: 0.05 }, // s a released key keeps its way round
  touchLane: { value: 0.055, min: 0.02, max: 0.15, step: 0.005 }, // part of min(W, H) a lane
  touchLaneMin: { value: 16, min: 10, max: 30, step: 1 }, // px: always more than a tap may move
  touchLaneMax: { value: 26, min: 20, max: 60, step: 1 }, // px: a thumb does not grow with a tablet
  touchKeep: { value: 4, min: 1, max: 12, step: 1 }, // lanes a thumb can be ahead
  tapTime: { value: 0.2, min: 0.05, max: 0.5, step: 0.01 },
  tapMove: { value: 12, min: 4, max: 40, step: 1 }, // px

  // Gun (4)
  shotEvery: { value: 0.10, min: 0.03, max: 0.5, step: 0.01 },
  shotsMax: { value: 4, min: 1, max: 12, step: 1 },
  shotSpeed: { value: 1.67, min: 0.5, max: 4, step: 0.01 }, // d/s
  shotReach: { value: 0.02, min: 0, max: 0.1, step: 0.005 },

  // Net (5)
  spoolMax: { value: 8, min: 4, max: 11, step: 1 },
  spoolStart: { value: 4, min: 0, max: 8, step: 1 }, // also the least at each level and after a lost life
  spoolPerKill: { value: 1, min: 0, max: 4, step: 1 },
  netMin: { value: 2, min: 1, max: 4, step: 1 }, // lanes for letting go to drop it
  netMultMax: { value: 8, min: 1, max: 12, step: 1 },
  netFall: { value: 0.35, min: 0.1, max: 1, step: 0.05 }, // s from the rim to the far end

  // Enemies, shared (6)
  spitSpeed: { value: 0.45, min: 0.1, max: 1, step: 0.01 }, // d/s, times (1 + f) / 2
  noRoomAt: { value: 0.25, min: 0, max: 0.5, step: 0.01 },
  noRoomStep: { value: 0.25, min: 0.05, max: 1, step: 0.01 }, // s a lane

  // Lives, rim, score (7)
  lives: { value: 3, min: 1, max: 6, step: 1 },
  livesMax: { value: 6, min: 1, max: 9, step: 1 },
  extraFirst: { value: 20000, min: 1000, max: 100000, step: 1000 },
  extraEvery: { value: 50000, min: 5000, max: 200000, step: 1000 },
  collapsePart: { value: 0.5, min: 0.2, max: 1, step: 0.05 }, // of the lanes, rounded up
  deathTime: { value: 0.9, min: 0.3, max: 2, step: 0.1 },
  safeTime: { value: 2.0, min: 0, max: 5, step: 0.1 },
  wholeBase: { value: 500, min: 0, max: 5000, step: 50 },
  wholePerLevel: { value: 100, min: 0, max: 1000, step: 10 },

  // Levels (8)
  memberEvery: { value: 0.2, min: 0.05, max: 1, step: 0.05 },
  groupApart: { value: 3, min: 0, max: 6, step: 1 },
  firstGroupAt: { value: 1.0, min: 0, max: 5, step: 0.1 },
  emptyWait: { value: 0.5, min: 0, max: 3, step: 0.1 },
  crowd: { value: 16, min: 4, max: 40, step: 1 }, // alive or arriving: the next group waits
  lateSpeedMax: { value: 2.6, min: 1.75, max: 4, step: 0.05 },
  lateSpeedStep: { value: 0.06, min: 0, max: 0.3, step: 0.01 },
  lateGapMin: { value: 0.8, min: 0.3, max: 1.4, step: 0.05 },
  lateGapStep: { value: 0.05, min: 0, max: 0.2, step: 0.01 },
  lateSpitsMax: { value: 8, min: 1, max: 16, step: 1 },
  lateSpitsEvery: { value: 4, min: 1, max: 10, step: 1 }, // levels for one spit more
  lateGroupsMax: { value: 10, min: 0, max: 30, step: 1 },

  // Screens (9)
  changeHold: { value: 0.4, min: 0, max: 2, step: 0.1 },
  changeTime: { value: 2.0, min: 0.5, max: 5, step: 0.1 },
  wipeTime: { value: 0.95, min: 0.3, max: 1.6, step: 0.05 }, // s the cloth takes to cross
  resumeTime: { value: 0.5, min: 0, max: 2, step: 0.1 },
  overLock: { value: 0.6, min: 0, max: 2, step: 0.1 },
  textPart: { value: 0.026, min: 0.02, max: 0.05, step: 0.001 }, // of min(W, H)
  textMinPx: { value: 14, min: 12, max: 24, step: 1 },
  promptMoves: { value: 3, min: 1, max: 10, step: 1 },
  promptThread: { value: 3, min: 1, max: 8, step: 1 },

  // Look and effects (10)
  catchUp: { value: 0.05, min: 0.01, max: 0.2, step: 0.01 }, // s the craft's picture trails its lane
  scraps: { value: 10, min: 0, max: 40, step: 1 },
  scrapTime: { value: 0.4, min: 0.1, max: 2, step: 0.05 },
  popTime: { value: 0.7, min: 0.2, max: 2, step: 0.05 },
  bigCatch: { value: 3, min: 2, max: 8, step: 1 },
  freeze: { value: 0.05, min: 0, max: 0.3, step: 0.01 },
  shakePx: { value: 6, min: 0, max: 30, step: 1 },
  shakeTime: { value: 0.15, min: 0, max: 1, step: 0.05 },
  chevronAt: { value: 0.2, min: 0, max: 0.5, step: 0.05 },
  rimWarn: { value: 2, min: 0, max: 6, step: 1 }, // holes left before the collapse
  litSize: { value: 1.3, min: 1, max: 1.8, step: 0.05 }, // a lacewing lighting up, times its size
  holeLong: { value: 0.4, min: 0.2, max: 1, step: 0.05 }, // a hole's tears where V is far off the cloth (River)
  spitMinPx: { value: 12, min: 6, max: 30, step: 1 },
};

window.TABLES = {
  // Tube shapes (2): the list is the shape. v: the vanishing point. start: the craft's first lane.
  tubes: [
    { name: 'Hive', closed: true, v: [0, -0.05], start: 2, pts: '1,0 0.75,0.43 0.5,0.87 0,0.87 -0.5,0.87 -0.75,0.43 -1,0 -0.75,-0.43 -0.5,-0.87 0,-0.87 0.5,-0.87 0.75,-0.43' },
    { name: 'Drop', closed: true, v: [0, 0.2], start: 0, pts: '0,1 -0.34,0.9 -0.57,0.63 -0.62,0.28 -0.54,-0.07 -0.39,-0.4 -0.2,-0.7 0,-1 0.2,-0.7 0.39,-0.4 0.54,-0.07 0.62,0.28 0.57,0.63 0.34,0.9' },
    { name: 'River', closed: false, v: [0, -1], start: 2, pts: '1.15,0.45 0.97,0.55 0.78,0.62 0.58,0.65 0.37,0.62 0.18,0.55 0,0.45 -0.18,0.35 -0.37,0.28 -0.57,0.25 -0.76,0.22 -0.95,0.17 -1.13,0.10' },
    { name: 'Almond', closed: true, v: [0, 0], start: 3, pts: '1.12,0 0.89,0.26 0.64,0.49 0.34,0.66 0,0.72 -0.34,0.66 -0.64,0.49 -0.89,0.26 -1.12,0 -0.89,-0.26 -0.64,-0.49 -0.34,-0.66 0,-0.72 0.34,-0.66 0.64,-0.49 0.89,-0.26' },
    { name: 'Bean', closed: true, v: [0, 0.12], start: 4, pts: '1.02,0.1 0.97,0.44 0.76,0.7 0.44,0.84 0.1,0.88 -0.24,0.87 -0.58,0.8 -0.86,0.61 -1.02,0.3 -0.98,-0.03 -0.77,-0.3 -0.44,-0.41 -0.1,-0.37 0.24,-0.4 0.58,-0.38 0.87,-0.21' },
    { name: 'Sickle', closed: false, v: [0, 0], start: 5, pts: '0.99,-0.12 0.97,0.2 0.84,0.49 0.62,0.73 0.35,0.89 0.03,0.95 -0.28,0.91 -0.56,0.76 -0.77,0.51 -0.88,0.21 -0.89,-0.1 -0.8,-0.41 -0.62,-0.67 -0.36,-0.86 -0.05,-0.95' },
    { name: 'Shield', closed: true, v: [0, -0.1], start: 0, pts: '0,1 -0.31,0.79 -0.57,0.53 -0.76,0.2 -0.84,-0.16 -0.88,-0.53 -0.74,-0.78 -0.37,-0.84 0,-0.9 0.37,-0.84 0.74,-0.78 0.88,-0.53 0.84,-0.16 0.76,0.2 0.57,0.53 0.31,0.79' },
    { name: 'Bell', closed: true, v: [0, 0.25], start: 0, pts: '0,0.8 -0.34,0.8 -0.69,0.8 -0.98,0.78 -0.79,0.5 -0.67,0.18 -0.6,-0.16 -0.48,-0.48 -0.29,-0.74 0,-0.92 0.29,-0.74 0.48,-0.48 0.6,-0.16 0.67,0.18 0.79,0.5 0.98,0.78 0.69,0.8 0.34,0.8' },
    { name: 'Hook', closed: false, v: [0.05, -0.1], start: 5, pts: '0.95,-0.05 0.91,0.24 0.84,0.51 0.64,0.72 0.38,0.84 0.1,0.9 -0.19,0.89 -0.46,0.81 -0.71,0.67 -0.88,0.44 -0.89,0.15 -0.87,-0.14 -0.84,-0.42 -0.82,-0.71 -0.8,-1' },
    { name: 'Ammonite', closed: true, v: [0, 0], start: 16, pts: '0,0.62 -0.29,0.59 -0.54,0.43 -0.7,0.18 -0.75,-0.11 -0.67,-0.4 -0.5,-0.64 -0.26,-0.8 0.03,-0.87 0.33,-0.83 0.59,-0.7 0.8,-0.49 0.94,-0.23 0.99,0.06 0.95,0.35 0.83,0.62 0.56,0.74 0.27,0.74' },
  ],
  // Enemy kinds (6): climb d/s (times f), gnaw s (over f), note: the pluck of its kill.
  // brain: the routine in rules.js; the rest of a line is that routine's own numbers.
  kinds: {
    M: { name: 'Miller', brain: 'climb', climb: 0.15, hits: 1, gnaw: 2.5, points: 50, color: '#B79CFF', note: 'A4' },
    L: { name: 'Lacewing', brain: 'hover', climb: 0.20, hits: 1, gnaw: 2.5, points: 100, color: '#8FE36B', note: 'C5',
      hoverAt: 0.5, rounds: 3, light: 0.6, sidestep: 0.3, rest: 1.0 }, // light and rest over f
    S: { name: 'Silverfish', brain: 'dodge', climb: 0.19, hits: 1, gnaw: 1.5, points: 150, color: '#A9D4FF', note: 'E5',
      sees: 0.18, sidestep: 0.18, ready: 0.8 },
    W: { name: 'Weevil', brain: 'climb', climb: 0.10, hits: 8, gnaw: 3.5, points: 200, color: '#FF9A3D', note: 'A3',
      push: 0.04, pushMax: 0.95 },
  },
  // Levels (8). place: groups (from 0) with a fixed first lane, counted from the craft's lane at that moment.
  levels: [
    { f: 1.00, gap: 2.3, spits: 0, groups: 'M M MMM M MM M MMM MM M MMM', place: { 0: 2, 2: 0 } },
    { f: 1.10, gap: 2.2, spits: 2, groups: 'M MM L MMM M L MM MMM L MM M MMM LM MM' },
    { f: 1.20, gap: 2.1, spits: 2, groups: 'MM S MM L S MMM LM S MM L MMM SM MM LM S MMM' },
    { f: 1.30, gap: 2.0, spits: 3, groups: 'MM W MMM S L MM WM MMM S LM MM W MMM L SS MM MMM' },
    { f: 1.40, gap: 1.9, spits: 3, groups: 'MMM SS ML W MMM LL MSM MM W MMMM S LM MM WM MMM L SMS MMM' },
    { f: 1.47, gap: 1.8, spits: 4, groups: 'MMM LM SS MWM MMM L SMS MM WL MMM SS MLM MMMM W LM SMS MMM LL MMM' },
    { f: 1.54, gap: 1.7, spits: 4, groups: 'SMS MMM WL MM LML SS MMMM W MSM LL MMM WM SS MMM LML W MMMM S MLM MMM SS' },
    { f: 1.61, gap: 1.6, spits: 5, groups: 'MMMM WW SMS LL MMM MSM WLW MMM SS MMMM LML MM WS MMM LL SMS WM MMMM SS MLM MMM WL' },
    { f: 1.68, gap: 1.5, spits: 5, groups: 'MLM SSS MMM WM MMMM LL SMS WW MMM MLM SS MMMM WLM MMM SMS LL MMMM WSW MMM LML SS MMMM WM MLM' },
    { f: 1.75, gap: 1.4, spits: 6, groups: 'MMMM LWL SSS MMM WMW MLM MMMM SS LL WW MMMM SMS MLM MMM WSW MMMM LML SSS MMMM WLW MSM LL MMMM WW SMS MMMM' },
  ],
  lateFrom: 6, // level L > 10 takes the groups of level lateFrom + ((k - 1) mod lateCycle)
  lateCycle: 5,
  lateGroups: 'MMM SMS WL MLM SWS',
};
