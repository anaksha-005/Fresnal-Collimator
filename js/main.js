import { audio } from "./audio.js";
import { traceBeam } from "./optics.js";
import { LEVELS, cloneLevel } from "./levels.js";
import { CoastalRenderer } from "./renderer.js";
import { InputController } from "./input.js";
import { GameState, UIController } from "./ui.js";

const STORAGE_KEY = "fresnal_collimator_progress_v1";

const canvas = document.getElementById("gameCanvas");
const renderer = new CoastalRenderer(canvas);

function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveProgress(prog) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prog));
  } catch {
    // Ignore storage quota errors
  }
}

const tutorialBanner = document.getElementById("tutorialBanner");
const tutorialStepEl = document.getElementById("tutorialStep");
const tutorialTextEl = document.getElementById("tutorialText");
const btnSkipTutorial = document.getElementById("btnSkipTutorial");

const TUTORIAL_STEPS = [
  {
    highlight: "lighthouse",
    text: "Step 1: The Lighthouse emits diverging golden rays. Click or drag the Lighthouse to adjust its beam.",
  },
  {
    highlight: "n1",
    text: "Step 2: Click Prism 1 to select it and focus the diverging rays.",
  },
  {
    highlight: "n1",
    text: "Step 3: Drag Prism 1's handle (or press Q / E) to aim its beam into Prism 2.",
  },
  {
    highlight: "n2",
    text: "Step 4: Rotate Prism 2 to guide the parallel beam through the Buoy into the Target Aperture (≥ 85%).",
  },
];

const state = {
  mode: GameState.MENU,
  returnMode: GameState.MENU,
  levelIndex: 0,
  level: cloneLevel(LEVELS[0]),
  beam: { segments: [], hitBuoys: new Set(), targetHit: false },
  prevBuoys: new Set(),
  allBuoysLit: false,
  hoveredId: null,
  selectedId: null,
  draggingId: null,
  dragMoved: false,
  moves: 0,
  elapsed: 0,
  remainingTime: LEVELS[0].timeLimit || 60,
  lockTimer: 0,
  tutorialActive: false,
  tutorialStep: 0,
  tutorialHighlightId: null,
  progress: loadProgress(),
};

const ui = new UIController({
  onPlay: () => {
    audio.unlock();
    audio.playClick();
    loadLevel(0);
  },
  onOpenInstructions: () => {
    audio.unlock();
    audio.playClick();
    state.returnMode = state.mode === GameState.PAUSED ? GameState.PAUSED : GameState.MENU;
    setMode(GameState.INSTRUCTION);
  },
  onBackToMenu: () => {
    audio.playClick();
    if (state.mode === GameState.INSTRUCTION && state.returnMode === GameState.PAUSED) {
      setMode(GameState.PAUSED);
    } else {
      setMode(GameState.MENU);
    }
  },
  onResume: () => {
    audio.playClick();
    setMode(GameState.PLAYING);
  },
  onOpenLevels: () => {
    audio.unlock();
    audio.playClick();
    state.returnMode = state.mode === GameState.PLAYING ? GameState.PLAYING : GameState.MENU;
    ui.renderLevelGrid(LEVELS, state.progress, (idx) => {
      audio.unlock();
      audio.playClick();
      loadLevel(idx);
    });
    setMode(GameState.LEVEL_SELECTION);
  },
  onCloseLevels: () => {
    audio.playClick();
    setMode(state.returnMode);
  },
  onReset: () => {
    audio.playClick();
    loadLevel(state.levelIndex);
  },
  onToggleMute: toggleMute,
  onReplay: () => {
    audio.playClick();
    loadLevel(state.levelIndex);
  },
  onNext: () => {
    audio.playClick();
    if (state.mode === GameState.DEFEAT) {
      state.returnMode = GameState.MENU;
      ui.renderLevelGrid(LEVELS, state.progress, (idx) => {
        audio.unlock();
        audio.playClick();
        loadLevel(idx);
      });
      setMode(GameState.LEVEL_SELECTION);
      return;
    }
    const next = state.levelIndex + 1 < LEVELS.length ? state.levelIndex + 1 : 0;
    loadLevel(next);
  },
});

new InputController(canvas, renderer, {
  isPlaying: () => state.mode === GameState.PLAYING,
  getNodes: () => [
    { id: "lighthouse", type: "lighthouse", x: state.level.lighthouse.x, y: state.level.lighthouse.y, r: 30, get angle() { return state.level.lighthouse.angle; }, set angle(v) { state.level.lighthouse.angle = v; } },
    ...state.level.nodes,
  ],
  getDraggingId: () => state.draggingId,
  getHoveredId: () => state.hoveredId,
  getSelectedId: () => state.selectedId,
  wasDragMoved: () => state.dragMoved,
  onUnlockAudio: () => audio.unlock(),
  onSelectNode: (id) => {
    state.selectedId = id;
    if (state.tutorialActive && state.tutorialStep === 1 && id === "n1") {
      advanceTutorial(2);
    }
  },
  onStartDrag: (id) => {
    state.draggingId = id;
    state.dragMoved = false;
  },
  onDragMove: () => {
    state.dragMoved = true;
    recomputeBeam(true);
    checkTutorialProgress();
  },
  onEndDrag: () => {
    state.draggingId = null;
    state.moves += 1;
    audio.playClick();
    recomputeBeam(true);
    checkTutorialProgress();
  },
  onHoverNode: (id) => { state.hoveredId = id; },
  onAngleStep: () => {
    state.moves += 1;
    audio.playClick();
    recomputeBeam(true);
    checkTutorialProgress();
  },
  onAngleFineTune: () => {
    recomputeBeam(true);
    checkTutorialProgress();
  },
  onToggleMute: toggleMute,
  onResetLevel: () => loadLevel(state.levelIndex),
  onEscape: () => {
    if (state.mode === GameState.PLAYING) {
      setMode(GameState.PAUSED);
    } else if (state.mode === GameState.PAUSED) {
      setMode(GameState.PLAYING);
    } else if (state.mode === GameState.INSTRUCTION || state.mode === GameState.LEVEL_SELECTION) {
      setMode(state.returnMode || GameState.MENU);
    }
  },
});

function updateTutorialUI() {
  if (!state.tutorialActive || state.mode !== GameState.PLAYING) {
    tutorialBanner.classList.add("hidden");
    state.tutorialHighlightId = null;
    return;
  }
  const step = TUTORIAL_STEPS[state.tutorialStep];
  if (!step) {
    state.tutorialActive = false;
    state.tutorialHighlightId = null;
    tutorialBanner.classList.add("hidden");
    return;
  }
  tutorialStepEl.textContent = `STEP ${state.tutorialStep + 1} / ${TUTORIAL_STEPS.length}`;
  tutorialTextEl.textContent = step.text;
  state.tutorialHighlightId = step.highlight;
  tutorialBanner.classList.remove("hidden");
}

function advanceTutorial(nextStep) {
  state.tutorialStep = nextStep;
  updateTutorialUI();
}

function checkTutorialProgress() {
  if (!state.tutorialActive) return;
  if (state.tutorialStep === 0 && state.selectedId === "lighthouse") {
    advanceTutorial(1);
  } else if (state.tutorialStep === 2 && state.selectedId === "n1") {
    advanceTutorial(3);
  }
}

btnSkipTutorial.addEventListener("click", () => {
  audio.playClick();
  state.tutorialActive = false;
  updateTutorialUI();
});

function setMode(mode, details = {}) {
  state.mode = mode;
  ui.showState(mode, details);
  updateTutorialUI();
}

function getTotalScore() {
  return Object.values(state.progress).reduce((sum, entry) => {
    if (typeof entry === "number") return sum + entry * 100;
    return sum + (entry?.bestScore || 0);
  }, 0);
}

function syncHud() {
  ui.updateHud({
    levelIndex: state.levelIndex,
    totalLevels: LEVELS.length,
    levelName: state.level.name,
    buoysLit: state.beam.hitBuoys.size,
    totalBuoys: state.level.buoys.length,
    alignment: state.beam.targetHit ? state.beam.targetAccuracy : 0,
    score: getTotalScore(),
    remainingTime: state.remainingTime,
  });
}

function recomputeBeam(playChimes = false) {
  const beam = traceBeam(state.level);
  if (playChimes) {
    let idx = 0;
    for (const id of beam.hitBuoys) {
      if (!state.prevBuoys.has(id)) {
        audio.playBuoyChime(idx);
      }
      idx++;
    }
  }
  state.prevBuoys = new Set(beam.hitBuoys);
  state.beam = beam;
  state.allBuoysLit = beam.hitBuoys.size === state.level.buoys.length;
  syncHud();
}

function isLevelUnlocked(index) {
  if (index <= 0) return true;
  const prevLvl = LEVELS[index - 1];
  const prevEntry = prevLvl ? state.progress[prevLvl.id] : null;
  const prevStars = typeof prevEntry === "number" ? prevEntry : (prevEntry?.stars || 0);
  return prevStars > 0;
}

function loadLevel(index) {
  if (!isLevelUnlocked(index)) return;
  state.levelIndex = index;
  state.level = cloneLevel(LEVELS[index]);
  state.hoveredId = null;
  state.selectedId = state.level.nodes[0] ? state.level.nodes[0].id : null;
  state.draggingId = null;
  state.moves = 0;
  state.elapsed = 0;
  state.remainingTime = state.level.timeLimit || 75;
  state.lockTimer = 0;
  state.prevBuoys = new Set();
  state.tutorialActive = index === 0;
  state.tutorialStep = 0;

  setMode(GameState.PLAYING);
  recomputeBeam(false);
}

function computeStars() {
  const par = state.level.parMoves;
  if (state.moves <= par) return 3;
  if (state.moves <= par + 4) return 2;
  return 1;
}

function computeLevelScore() {
  const accuracyPts = (state.beam.targetAccuracy || 0) * 5;
  const timePts = Math.round(state.remainingTime * 4);
  const objectivePts = state.beam.hitBuoys.size * 100;
  return accuracyPts + timePts + objectivePts;
}

function triggerPassedOrVictory() {
  audio.playVictoryChord();
  const stars = computeStars();
  const levelScore = computeLevelScore();

  const prevEntry = state.progress[state.level.id];
  const prevStars = typeof prevEntry === "number" ? prevEntry : (prevEntry?.stars || 0);
  const prevBest = typeof prevEntry === "number" ? prevEntry * 100 : (prevEntry?.bestScore || 0);

  // Prevent duplicate completion rewards: only save higher stars/bestScore
  if (stars > prevStars || levelScore > prevBest) {
    state.progress[state.level.id] = {
      stars: Math.max(stars, prevStars),
      bestScore: Math.max(levelScore, prevBest),
    };
    saveProgress(state.progress);
  }
  syncHud();

  const isLast = state.levelIndex >= LEVELS.length - 1;
  setMode(isLast ? GameState.VICTORY : GameState.PASSED, {
    levelName: state.level.name,
    stars,
    score: levelScore,
    moves: state.moves,
    elapsed: state.elapsed,
  });
}

function triggerDefeat() {
  setMode(GameState.DEFEAT, {
    levelName: state.level.name,
    moves: state.moves,
    elapsed: state.elapsed,
  });
}

function toggleMute() {
  audio.unlock();
  audio.setMuted(!audio.muted);
  ui.setMutedLabel(audio.muted);
}

// Responsive resize & ResizeObserver
window.addEventListener("resize", () => renderer.resize());
if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => renderer.resize());
  ro.observe(document.getElementById("app"));
}
renderer.resize();
ui.setMutedLabel(audio.muted);
recomputeBeam(false);

// Smooth delta-time requestAnimationFrame loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const timeSec = now * 0.001;

  if (state.mode === GameState.PLAYING) {
    state.elapsed += dt;
    state.remainingTime = Math.max(0, state.remainingTime - dt);
    syncHud();

    // Time-based animated sea-fog movement (independent of frame rate)
    if (state.level.mists && state.level.mists.length > 0) {
      let moved = false;
      for (const m of state.level.mists) {
        if (m.baseX !== undefined) {
          const s = m.speed || 0.7;
          const p = m.phase || 0;
          m.x = m.baseX + Math.sin(timeSec * s + p) * (m.ampX || 0);
          m.y = m.baseY + Math.cos(timeSec * s + p) * (m.ampY || 0);
          moved = true;
        }
      }
      if (moved) {
        recomputeBeam(false);
      }
    }

    if (state.beam.targetHit && state.beam.targetAccuracy >= 85 && state.allBuoysLit) {
      state.lockTimer += dt;
      if (state.lockTimer >= 0.45) {
        triggerPassedOrVictory();
      }
    } else {
      state.lockTimer = 0;
      if (state.remainingTime <= 0) {
        triggerDefeat();
      }
    }
  }

  renderer.render(state, timeSec);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
