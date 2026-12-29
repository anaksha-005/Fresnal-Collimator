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
    setMode(GameState.INSTRUCTION);
  },
  onBackToMenu: () => {
    audio.playClick();
    setMode(GameState.MENU);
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
  onSelectNode: (id) => { state.selectedId = id; },
  onStartDrag: (id) => {
    state.draggingId = id;
    state.dragMoved = false;
  },
  onDragMove: () => {
    state.dragMoved = true;
    recomputeBeam(true);
  },
  onEndDrag: () => {
    state.draggingId = null;
    state.moves += 1;
    audio.playClick();
    recomputeBeam(true);
  },
  onHoverNode: (id) => { state.hoveredId = id; },
  onAngleStep: () => {
    state.moves += 1;
    audio.playClick();
    recomputeBeam(true);
  },
  onAngleFineTune: () => recomputeBeam(true),
  onToggleMute: toggleMute,
  onResetLevel: () => loadLevel(state.levelIndex),
  onEscape: () => {
    if (state.mode === GameState.PLAYING) {
      setMode(GameState.MENU);
    } else if (state.mode === GameState.INSTRUCTION || state.mode === GameState.LEVEL_SELECTION) {
      setMode(state.returnMode || GameState.MENU);
    }
  },
});

function setMode(mode, details = {}) {
  state.mode = mode;
  ui.showState(mode, details);
}

function syncHud() {
  ui.updateHud({
    levelIndex: state.levelIndex,
    totalLevels: LEVELS.length,
    levelName: state.level.name,
    buoysLit: state.beam.hitBuoys.size,
    totalBuoys: state.level.buoys.length,
    moves: state.moves,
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

function loadLevel(index) {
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

  setMode(GameState.PLAYING);
  recomputeBeam(false);
}

function computeStars() {
  const par = state.level.parMoves;
  if (state.moves <= par) return 3;
  if (state.moves <= par + 4) return 2;
  return 1;
}

function triggerPassedOrVictory() {
  audio.playVictoryChord();
  const stars = computeStars();
  const prev = state.progress[state.level.id] || 0;
  if (stars > prev) {
    state.progress[state.level.id] = stars;
    saveProgress(state.progress);
  }

  const isLast = state.levelIndex >= LEVELS.length - 1;
  setMode(isLast ? GameState.VICTORY : GameState.PASSED, {
    levelName: state.level.name,
    stars,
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
