// Handcrafted coastal cove levels for Fresnal Collimator (virtual stage: 1280 x 720)

const DEG = Math.PI / 180;

export const LEVELS = [
  {
    id: 1,
    name: "First Bearing",
    parMoves: 4,
    timeLimit: 60,
    lighthouse: { x: 140, y: 380, angle: -18 * DEG },
    target: { x: 1100, y: 400, r: 30 },
    buoys: [
      { id: "b1", x: 860, y: 390, r: 24 },
    ],
    rocks: [
      { x: 640, y: 175, r: 54 },
      { x: 620, y: 565, r: 56 },
    ],
    mists: [],
    nodes: [
      { id: "n1", type: "lens", x: 430, y: 285, angle: 30 * DEG, r: 28, locked: false },
      { id: "n2", type: "lens", x: 640, y: 420, angle: -10 * DEG, r: 28, locked: false },
    ],
  },
  {
    id: 2,
    name: "Sea Stack Strait",
    parMoves: 6,
    timeLimit: 80,
    lighthouse: { x: 140, y: 540, angle: -28 * DEG },
    target: { x: 1105, y: 215, r: 28 },
    buoys: [
      { id: "b1", x: 640, y: 225, r: 24 },
      { id: "b2", x: 930, y: 310, r: 24 },
    ],
    rocks: [
      { x: 620, y: 465, r: 76 },
      { x: 340, y: 205, r: 52 },
      { x: 860, y: 545, r: 58 },
    ],
    mists: [
      { x: 520, y: 295, baseX: 520, baseY: 295, ampX: 0, ampY: 55, speed: 0.75, phase: 0, r: 72 },
      { x: 830, y: 255, baseX: 830, baseY: 255, ampX: 45, ampY: 35, speed: 0.6, phase: 1.6, r: 68 },
    ],
    nodes: [
      { id: "n1", type: "lens", x: 390, y: 420, angle: -50 * DEG, r: 28, locked: false },
      { id: "n2", type: "lens", x: 540, y: 210, angle: 18 * DEG, r: 28, locked: false },
      { id: "n3", type: "mirror", x: 820, y: 335, angle: -22 * DEG, length: 76, locked: false },
    ],
  },
  {
    id: 3,
    name: "Bank of Mist",
    parMoves: 6,
    timeLimit: 75,
    lighthouse: { x: 140, y: 340, angle: 18 * DEG },
    target: { x: 1110, y: 330, r: 30 },
    buoys: [
      { id: "b1", x: 650, y: 450, r: 24 },
      { id: "b2", x: 940, y: 375, r: 24 },
    ],
    rocks: [
      { x: 590, y: 210, r: 58 },
      { x: 840, y: 580, r: 66 },
    ],
    mists: [
      { x: 790, y: 405, r: 78 },
    ],
    nodes: [
      { id: "n1", type: "lens", x: 420, y: 430, angle: -40 * DEG, r: 28, locked: false },
    ],
  },
  {
    id: 4,
    name: "Lantern Switchback",
    parMoves: 8,
    timeLimit: 90,
    lighthouse: { x: 140, y: 230, angle: 10 * DEG },
    target: { x: 1110, y: 240, r: 30 },
    buoys: [
      { id: "b1", x: 580, y: 295, r: 24 },
      { id: "b2", x: 580, y: 515, r: 24 },
      { id: "b3", x: 960, y: 380, r: 24 },
    ],
    rocks: [
      { x: 820, y: 210, r: 54 },
      { x: 320, y: 520, r: 66 },
      { x: 740, y: 585, r: 48 },
    ],
    mists: [
      { x: 860, y: 450, r: 68 },
    ],
    nodes: [
      { id: "n1", type: "mirror", x: 580, y: 300, angle: 0 * DEG, length: 76, locked: false },
      { id: "n2", type: "lens", x: 580, y: 515, angle: 5 * DEG, r: 28, locked: false },
    ],
  },
  {
    id: 5,
    name: "Twin Reef",
    parMoves: 10,
    timeLimit: 100,
    lighthouse: { x: 140, y: 560, angle: -34 * DEG },
    target: { x: 1110, y: 520, r: 30 },
    buoys: [
      { id: "b1", x: 430, y: 365, r: 24 },
      { id: "b2", x: 760, y: 185, r: 24 },
      { id: "b3", x: 1000, y: 350, r: 24 },
    ],
    rocks: [
      { x: 640, y: 410, r: 72 },
      { x: 840, y: 540, r: 56 },
      { x: 320, y: 200, r: 52 },
    ],
    mists: [
      { x: 600, y: 195, r: 64 },
      { x: 960, y: 310, r: 60 },
    ],
    nodes: [
      { id: "n1", type: "lens", x: 430, y: 365, angle: 12 * DEG, r: 28, locked: false },
      { id: "n2", type: "mirror", x: 760, y: 185, angle: 25 * DEG, length: 78, locked: false },
    ],
  },
  {
    id: 6,
    name: "Grand Collimator",
    parMoves: 12,
    timeLimit: 120,
    lighthouse: { x: 135, y: 220, angle: 26 * DEG },
    target: { x: 1125, y: 200, r: 30 },
    buoys: [
      { id: "b1", x: 390, y: 345, r: 23 },
      { id: "b2", x: 640, y: 545, r: 23 },
      { id: "b3", x: 940, y: 360, r: 23 },
    ],
    rocks: [
      { x: 620, y: 245, r: 68 },
      { x: 850, y: 215, r: 50 },
      { x: 280, y: 545, r: 64 },
      { x: 980, y: 560, r: 54 },
    ],
    mists: [
      { x: 520, y: 455, r: 64 },
      { x: 810, y: 440, r: 68 },
    ],
    nodes: [
      { id: "n1", type: "lens", x: 390, y: 345, angle: -18 * DEG, r: 28, locked: false },
      { id: "n2", type: "lens", x: 640, y: 545, angle: 5 * DEG, r: 28, locked: false },
      { id: "n3", type: "mirror", x: 940, y: 360, angle: -30 * DEG, length: 78, locked: false },
    ],
  },
];

export function cloneLevel(level) {
  return {
    ...level,
    lighthouse: { ...level.lighthouse },
    target: { ...level.target },
    buoys: level.buoys.map((b) => ({ ...b })),
    rocks: level.rocks.map((r) => ({ ...r })),
    mists: (level.mists || []).map((m) => ({ ...m })),
    nodes: level.nodes.map((n) => ({ ...n })),
  };
}
