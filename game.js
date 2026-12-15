"use strict";

const byId = (id) => document.getElementById(id);
const canvas = byId("ring");
const ctx = canvas.getContext("2d");
const speechBubbles = [...document.querySelectorAll(".speech")];
const viewWidth = 1200;
const viewHeight = 500;
const baseArenaWidth = 2280;
let arenaWidth = baseArenaWidth;
const wall = 122;
const ground = 404;
const camera = { x: arenaWidth / 2, zoom: 1, groundY: ground };
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const rand = (min, max) => min + Math.random() * (max - min);
const pad = (n) => String(n).padStart(2, "0");
const colors = { cyan: "#66e4d7", orange: "#ffa663", green: "#bafa64", gold: "#ffe169", white: "#fff2cc" };
const fighters = [
  {
    name: "Башик", asset: "bashik-retro", role: "Воздухан", color: colors.cyan, speed: 305, height: 296, hurtWidth: 47,
    moves: [
      { kind: "wind", name: "Воздуханство", desc: "Ложь сдувает соперника", icon: "≋", range: 485, damage: 17, push: 910, wait: .26, duration: .55, cd: 3.1, color: colors.cyan },
      { kind: "chirp", name: "Чирик", desc: "Птичья звуковая волна", icon: "♪", range: 385, damage: 13, push: 260, wait: .15, duration: .38, cd: 2, color: colors.gold },
      { kind: "joke", name: "Несёт хрень", desc: "Оглушает смехом", icon: "?!", range: 350, damage: 6, push: 45, stun: 1.65, wait: .34, duration: .66, cd: 5.2, color: "#e5bdff" },
    ],
  },
  {
    name: "Гошан", asset: "goshan-retro", role: "Пивной тяжеловес", color: colors.orange, speed: 252, height: 286, hurtWidth: 68,
    moves: [
      { kind: "hook", name: "Хук Пуджа", desc: "Цепляет соперника издалека и подтягивает к себе", icon: "↪", range: 760, damage: 15, wait: .34, duration: .65, cd: 3.8, color: "#ffbf8e" },
      { kind: "beer", name: "Пивной баф", desc: "+40% урона на 7 сек.", icon: "▣", wait: .36, duration: .75, cd: 10, color: colors.gold },
      { kind: "burp", name: "Пивная отрыжка", desc: "Отравляет на 4 сек.", icon: "✣", range: 335, damage: 8, push: 190, poison: 4, wait: .26, duration: .60, cd: 4.7, color: colors.green },
    ],
  },
  {
    name: "Мипш", asset: "mipsh-retro", role: "Борец и рэпер", color: "#96ed88", speed: 274, height: 249, hurtWidth: 64,
    moves: [
      { kind: "slam", name: "Впечатывание", desc: "Поднимает и швыряет в пол", icon: "↓", range: 189, damage: 23, push: 310, wait: .23, duration: .58, cd: 5.2, color: "#f6d196" },
      { kind: "rap", name: "Рэп на максимум", desc: "Атакует нотами с дистанции", icon: "♫", range: 595, damage: 5, push: 92, wait: .23, duration: .90, cd: 4.1, color: "#ff81bd" },
      { kind: "throw", name: "Бросок через себя", desc: "Перекидывает за спину", icon: "↶", range: 200, damage: 17, push: 420, wait: .18, duration: .52, cd: 4.5, color: "#a9f18b" },
    ],
  },
  {
    name: "Абдуллин", asset: "abdullin-retro", role: "Бездонный рюкзак", color: "#caabff", speed: 300, height: 335, hurtWidth: 49,
    moves: [
      { kind: "loot", name: "Случайный предмет", desc: "Метает находку из рюкзака", icon: "▣", range: 630, damage: 14, push: 270, wait: .32, duration: .66, cd: 3.0, color: "#faaa76" },
      { kind: "pounce", name: "Прыжок гепарда", desc: "Далеко прыгает и оглушает", icon: "»", range: 620, damage: 17, push: 300, stun: 1.22, wait: .28, duration: .61, cd: 4.9, color: "#ffe07b" },
      { kind: "hug", name: "Обнимашки", desc: "Захватывает и наносит урон", icon: "♥", range: 195, damage: 16, push: 140, wait: .25, duration: .61, cd: 4.4, color: "#ff89bc" },
    ],
  },
  {
    name: "Игоряо", asset: "igor-retro", role: "Тяжёлый аппетит", color: "#f6a4d3", speed: 271, height: 279, hurtWidth: 61,
    moves: [
      { kind: "belly", name: "Удар животом", desc: "Отбрасывает к дальней стене", icon: "»", range: 204, damage: 18, push: 0, wait: .28, duration: .63, cd: 5.2, color: "#ffb382" },
      { kind: "burger", name: "Мегабургер", desc: "Раздувается, прыгает далеко вперёд и падает сверху", icon: "▣", range: 600, damage: 24, push: 445, wait: .48, duration: .78, cd: 6.7, color: "#ffc75d" },
      { kind: "cream", name: "Сметанный сгусток", desc: "Снаряд из складок кальсон", icon: "✣", range: 520, damage: 16, push: 240, wait: .29, duration: .74, cd: 4.1, color: "#fff0d3" },
    ],
  },
  {
    name: "Артём", asset: "artem-retro", role: "Трость и карбонара", color: "#efd38b", speed: 275, height: 287, hurtWidth: 55,
    moves: [
      { kind: "cane", name: "Удар тростью", desc: "Заряженный замах, отбрасывание и оглушение на 0,25 с", icon: "↗", range: 275, damage: 23, push: 505, stun: .25, wait: .58, duration: .89, cd: 4.5, color: "#f5cf7a" },
      { kind: "one-c", name: "Срочная доработка 1С", desc: "Бизнес звонит программисту 1С. Обновление падает сверху и оглушает под замах тростью", icon: "1С", range: 690, damage: 14, push: 88, stun: .68, wait: .28, duration: .52, cd: 5.2, color: "#ff665b" },
      { kind: "carbonara", name: "Карбонара", desc: "Съедает пасту и восстанавливает до 20 HP", icon: "▣", wait: .55, duration: .86, cd: 10, color: "#f1d49a" },
    ],
  },
  {
    name: "Лёха", asset: "lekha-retro", role: "Синтезатор и йогурт", color: "#d3a9ff", speed: 281, height: 292, hurtWidth: 57,
    noFatality: true,
    moves: [
      { kind: "beat-salad", name: "Салат из битов", desc: "Играет на синтезаторе. Каждый удар бита наносит урон и отталкивает, мешая подойти", icon: "♫", range: 423, damage: 2.4, push: 250, wait: .28, duration: 2.46, cd: 7.3, color: "#cf8aff" },
      { kind: "beryl", name: "Взял берил и всех побрил", desc: "Приседает и выпускает очередь из пяти выстрелов через всю арену", icon: "»", damage: 3.2, push: 105, wait: .28, duration: .91, cd: 5.5, color: "#ffc86b" },
      { kind: "bigerek", name: "Бигерек", desc: "Выпивает йогурт и выпускает облако на 10 секунд. Оно замедляет и понемногу отнимает HP", icon: "✣", range: 335, wait: .52, duration: 1.02, cd: 13, color: "#b3ed67" },
    ],
  },
  {
    name: "Алекснет", asset: "alexnet-retro", role: "Таран на колёсах", color: "#95dbff", speed: 281, height: 245, hurtWidth: 68,
    moves: [
      { kind: "chair-ram", name: "Таран", desc: "Разгоняется, сбивает и оглушает соперника, затем едет дальше", icon: "»", range: 760, damage: 19, push: 0, stun: .9, wait: .21, duration: .47, cd: 5.3, color: "#9ee1ff" },
      { kind: "alex-yell", name: "Невнятный крик", desc: "Громкий крик и реплика", icon: "?!", wait: .12, duration: .46, cd: 1.65, color: "#ffd790" },
      { kind: "alex-wheeze", name: "Невнятный тихий хрип", desc: "Тихий хрип и реплика", icon: "…", wait: .16, duration: .48, cd: 1.65, color: "#b3cde1" },
    ],
  },
  {
    name: "Ванек", asset: "vanek-retro", role: "Молочко и Nemiroff", color: "#ffb3d9", speed: 296, height: 318, hurtWidth: 50,
    moves: [
      { kind: "milk", name: "Молочко", desc: "Задирает футболку и жёстко стреляет молоком из сосков", icon: "◉", range: 470, damage: 4, push: 110, wait: .30, duration: .80, cd: 4.2, color: "#fffaf0" },
      { kind: "nemiroff", name: "Розовый Nemiroff", desc: "Швыряет стеклянную бутылку 0,5 по дуге", icon: "♦", range: 640, damage: 17, push: 260, wait: .30, duration: .62, cd: 4.6, color: "#ff7ab8" },
      { kind: "words", name: "Сложное слово", desc: "Выкрикивает умное слово: урон и оглушение. Чаще всего «Канцероген» или «Эмульсия»", icon: "Аа", range: 560, damage: 9, push: 60, stun: 1.25, wait: .24, duration: .58, cd: 5.4, color: "#ffe27a" },
    ],
  },
  duoFighter,
];
const passiveLabels = [
  "На низком здоровье чёрная «Гранта» наносит 24 урона и оглушает на 0,25 с.",
  "На низком здоровье слот либо лечит Гошана, либо отталкивает соперника.",
  "Заряжает ауру блоком и отталкивает соперника, когда отпускает блок.",
  "Периодически в соперника летят малосольные огурцы.",
  "На низком здоровье Алёна прибегает и оглушает соперника криком.",
  "На низком здоровье из карманов вырывается жёлтый пар, который отравляет и отбрасывает соперника.",
  "На бис. При 25 HP или ниже один раз за раунд сразу перезаряжает все три приёма.",
  "Откат. При попадании кресло откатывается назад сильнее обычного.",
  "Весельчак. Оглушив соперника словом, ржёт и восстанавливает 4 HP.",
  "После 1, 3 и 5 попаданий вторым приёмом Димас получает новые травмы. На шестом он погибает до конца раунда.",
];
const punch = { kind: "punch", staminaCost: 12, name: "Удар", range: 164, damage: 7, push: 180, wait: .10, duration: .30, color: colors.white };
const airPunch = { kind: "air-punch", staminaCost: 16, name: "Удар рукой в прыжке", range: 176, damage: 10, push: 250, wait: .11, duration: .36, color: "#ffd6a2" };
const kicks = {
  standing: { kind: "kick", staminaCost: 18, range: 187, damage: 10, push: 268, wait: .18, duration: .43, color: "#ffc271" },
  air: { kind: "air-kick", staminaCost: 20, range: 185, damage: 12, push: 365, wait: .13, duration: .41, color: "#b9e8ff" },
  low: { kind: "low-kick", staminaCost: 16, range: 183, damage: 9, push: 205, wait: .16, duration: .42, color: "#ffae91" },
};
const kickKinds = new Set(Object.values(kicks).map(({ kind }) => kind));
const effectTimes = {
  wind: .63, chirp: .55, joke: .70, hook: .48, beer: .90, burp: .84, punch: .22, hit: .31,
  kick: .25, "air-kick": .28, "low-kick": .31, "air-punch": .26, cane: .48,
};
const keysets = [
  { codes: ["KeyA", "KeyD", "KeyW", "KeyS", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyR", "KeyE"], labels: ["A", "D", "W", "S", "F", "G", "H", "J", "R", "E"] },
  { codes: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyL", "KeyI", "KeyO", "KeyP", "KeyK", "KeyU"], labels: ["←", "→", "↑", "↓", "L", "I", "O", "P", "K", "U"] },
];
const touchLabels = ["←", "→", "Прыжок", "Блок", "Рука", "Приём 1", "Приём 2", "Приём 3", "Нога", "Предмет"];
const input = new Set();
const pressed = new Set();
const movementKeys = new Set(keysets.flatMap(({ codes }) => codes.slice(0, 2)));
const lastDirectionTap = new Map();
const dashRequests = new Set();
const touchPointers = new Map();
function fighterImagePath(asset, pose = "", revision = "") {
  const fighterArtRevision = { "alexnet-retro": "?v=23", "vanek-retro": "?v=24", "duo-retro": "?v=4" }[asset] ?? revision;
  const updatedPose = asset === "vanek-retro" && (pose.startsWith("walk-") || pose === "air-punch");
  return "assets/" + asset + (pose ? "-" + pose : "") + ".png" + (updatedPose ? "?v=25" : fighterArtRevision);
}

const sprites = fighters.map(({ asset }) => {
  const image = new Image();
  image.src = fighterImagePath(asset);
  return image;
});
const attackSprites = fighters.map(({ asset, moves }, id) => Object.fromEntries(
  [punch, { kind: "punch-alt" }, airPunch, ...Object.values(kicks), ...moves,
    ...(id === 5 ? [{ kind: "cane-windup" }] : [])].map(({ kind }) => {
    if (asset === duoFighter.asset) return [kind, duoSheet];
    if (kind === "wind") return [kind, windSprites[1]];
    const image = new Image();
    const revision = { punch: id === 5 ? "?v=7" : "?v=8", "punch-alt": "?v=8", "beat-salad": "?v=13" }[kind] ?? "";
    image.src = fighterImagePath(asset, kind, revision);
    return [kind, image];
  }),
));
const locomotion = fighters.map(({ asset }) => Object.fromEntries(
  ["walk-1", "walk-2", "walk-3", "block"].map((pose) => {
    if (asset === duoFighter.asset) return [pose, duoSheet];
    const image = new Image();
    image.src = fighterImagePath(asset, pose);
    return [pose, image];
  }),
));
const poseDetails = [
  { punch: [.45, 267, 55, 217], "wind-inhale": [.5, 289, 55, 240], wind: [.42, 266, 151, 209], chirp: [.41, 315, 78, 253], joke: [.45, 314, 35, 249],
    kick: [.36, 290, 76, 184], "air-kick": [.35, 260, 74, 43], "low-kick": [.29, 153, 64, 32],
    "walk-1": [.5, 302], "walk-2": [.5, 308], "walk-3": [.5, 302], block: [.5, 263] },
  { punch: [.45, 269, 62, 208], hook: [.45, 269, 116, 182], beer: [.47, 306, 0, 226], burp: [.54, 267, 98, 188],
    kick: [.35, 273, 75, 150], "air-kick": [.34, 252, 61, 40], "low-kick": [.30, 162, 62, 30],
    "walk-1": [.5, 292], "walk-2": [.5, 298], "walk-3": [.5, 292], block: [.5, 248] },
  { punch: [.46, 241, 75, 182], slam: [.5, 276, 19, 255], rap: [.54, 248, 61, 190], throw: [.54, 245, 24, 200],
    kick: [.35, 244, 65, 155], "air-kick": [.39, 224, 60, 48], "low-kick": [.30, 141, 57, 34],
    "walk-1": [.5, 248], "walk-2": [.50, 252], "walk-3": [.5, 248], block: [.5, 242] },
  { punch: [.46, 312, 91, 214], loot: [.49, 317, 76, 195], pounce: [.52, 195, 115, 98], hug: [.47, 307, 90, 207],
    kick: [.29, 307, 76, 196], "air-kick": [.34, 270, 81, 48], "low-kick": [.30, 171, 69, 33],
    "walk-1": [.5, 329], "walk-2": [.5, 335], "walk-3": [.5, 330], block: [.5, 285] },
  { punch: [.43, 268, 68, 183], belly: [.48, 260, 87, 138], burger: [.48, 299, 64, 105], cream: [.48, 258, 47, 82],
    kick: [.32, 268, 70, 154], "air-kick": [.37, 240, 68, 43], "low-kick": [.30, 151, 59, 35],
    "walk-1": [.48, 279], "walk-2": [.48, 284], "walk-3": [.48, 279], block: [.48, 262] },
  { punch: [.40, 274, 131, 190], "punch-alt": [.42, 274, 76, 195], cane: [.47, 285, 96, 188], "cane-windup": [.58, 309], "one-c": [.49, 286, 52, 228], carbonara: [.5, 283, 48, 215],
    kick: [.36, 272, 75, 156], "air-kick": [.37, 253, 67, 45], "low-kick": [.30, 151, 59, 34],
    "walk-1": [.5, 286], "walk-2": [.5, 287], "walk-3": [.5, 286], block: [.5, 266] },
  { punch: [.43, 278, 77, 208], "beat-salad": [.37, 289], beryl: [.36, 178], bigerek: [.50, 292],
    kick: [.38, 269, 76, 176], "air-kick": [.39, 242, 70, 53], "low-kick": [.35, 162, 68, 34],
    "walk-1": [.5, 292], "walk-2": [.5, 293], "walk-3": [.5, 292], block: [.5, 244] },
  { punch: [.43, 241, 68, 173], "chair-ram": [.48, 233], "alex-yell": [.5, 250], "alex-wheeze": [.5, 243],
    kick: [.39, 242, 73, 132], "air-kick": [.39, 223, 73, 64], "low-kick": [.40, 212, 76, 36],
    "walk-1": [.5, 245], "walk-2": [.5, 245], "walk-3": [.5, 245], block: [.5, 236] },
  { punch: [.333, 318, 90, 242], "punch-alt": [.351, 318, 82, 240], milk: [.481, 318, 14, 220], nemiroff: [.394, 318, 66, 283], words: [.371, 318, 30, 275],
    kick: [.394, 318, 90, 189], "air-kick": [.359, 318, 94, 111], "low-kick": [.37, 240, 103, 19],
    "walk-1": [.45, 320], "walk-2": [.55, 324], "walk-3": [.47, 320], block: [.482, 310] },
  { punch: [.4,345,181,244], kick: [.4,345,192,185], "air-kick": [.4,304,139,32], "air-punch": [.4,273,139,77], "low-kick": [.4,245,183,36],
    rider: [.4,345,-98,316], swing: [.4,345,-142,217], snacks: [.4,345,84,371] },
];
poseDetails.forEach((poses) => {
  poses["punch-alt"] ??= poses.punch;
  poses["air-punch"] ??= [.41, poses.punch[1] * .83, 73, 82];
});
poseDetails[8]["air-punch"] = [.36, 265, 81, 95];
// Кадры нарисованы в разном масштабе: без поправки боец заметно растёт или
// сжимается при смене позы. Множитель подгоняет кадр под размер стойки;
// точка вылета удара масштабируется вместе с картинкой.
const poseScaleFixes = [
  { block: .95, chirp: .88, joke: .88, "air-kick": .92, "air-punch": .92 },
  { punch: 1.15, "punch-alt": 1.15, kick: 1.12, beer: .95, block: 1.05 },
  { punch: 1.12, "punch-alt": 1.12, kick: 1.1, slam: .88, rap: .9, throw: .88 },
  { punch: 1.15, "punch-alt": 1.15, kick: 1.12, pounce: 1.08, block: .96 },
  {},
  { block: .8, punch: .9, "air-kick": .8, "air-punch": .9, cane: .85, carbonara: .92, "cane-windup": .87 },
  { block: .88 },
  {},
  {},
  {},
];
poseDetails.forEach((poses, id) => {
  for (const [pose, factor] of Object.entries(poseScaleFixes[id])) {
    const [offset, ...sizes] = poses[pose];
    poses[pose] = [offset, ...sizes.map((value) => value * factor)];
  }
});
const walkCycle = ["walk-1", "walk-2", "walk-3", "walk-2"];
const hud = ["left", "right"].map((side) => ({
  stamina: byId(side + "-stamina"),
  hp: byId(side + "-hp"), role: byId(side + "-role"), wins: byId(side + "-wins"),
  name: byId(side + "-name"), shell: document.querySelector(".fighter-hud." + side),
}));
const ui = Object.fromEntries(
  ["stage", "overlay", "overlay-title", "overlay-kicker", "start", "pause", "pause-exit", "match-choose", "skip-fatality", "timer", "round", "fight-call", "sound", "sound-label", "cards", "touch"]
    .map((id) => [id, byId(id)]),
);
const touchDevice = matchMedia("(any-pointer: coarse)");
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
let touchInput = touchDevice.matches || navigator.maxTouchPoints > 0;
document.documentElement.classList.toggle("touch-input", touchInput);

let mode = "cpu";
let lineup = [0, 1];
let state = "ready";
let round = 1;
let time = 60;
let callTime = 0;
let wins = [0, 0];
let team;
let effects = [];
let particles = [];
let shake = 0;
let enabledSound = true;
let audio;
let audioOutput;
let clock = 0;
let moveCards = [];

function showOverlay(kicker, title, action) {
  ui["overlay-kicker"].textContent = kicker;
  ui["overlay-title"].textContent = title;
  ui.start.firstChild.textContent = action + " ";
  ui.overlay.hidden = false;
}

function makeFighter(index, id = lineup[index]) {
  return {
    ...(id === 9 ? { dimasHits: 0 } : {}),
    index, id, x: arenaWidth / 2 + (index ? 285 : -285), y: 0, vy: 0, vx: 0, face: index ? -1 : 1,
    life: 100, stamina: 100, staminaDelay: 0, staminaWarning: 0, hurt: 0, stun: 0, poison: 0, buff: 0, flash: 0, line: "", lineTime: 0,
    guard: false, blockstun: 0, walking: 0, stride: 0, landing: 0, action: null, flight: null, slide: null, recovery: 0,
    heldProp: null, propThrow: 0, punchHand: 0,
    passive: { used: false, timer: rand(5, 9), charge: 0, held: false }, cooldowns: [0, 0, 0], aiThink: .65, aiBlock: 0,
  };
}

function resetRound(arena = arenas[selectedArena]) {
  arenaWidth = baseArenaWidth * (arena.backdropScale ?? 1);
  resetArenaProps(arena);
  team = squad ? makeSquadTeam() : [makeFighter(0), makeFighter(1)];
  resetRosterMoves();
  resetRoundEffects();
  fatality = null;
  Object.assign(camera, { x: arenaWidth / 2, zoom: 1, groundY: ground });
  time = 60;
  callTime = 0;
  effects = [];
  particles = [];
  shake = 0;
  ui["fight-call"].textContent = "";
  clearKeys();
  resetOnlineInput();
  updateHud();
}

function ready() {
  state = "ready";
  wins = [0, 0];
  round = 1;
  if (squad && onlineSession?.role !== "guest") resetSquadLadder();
  resetRound();
  if (squad) showOverlay(...squadReadyText());
  else showOverlay("РАУНД " + pad(round), "ГОТОВ К БОЮ?", "Начать бой");
  syncControls();
}

function startFight() {
  wakeAudio();
  if (isOnlineGuest()) {
    sendOnline({ type: "command", command: "start" });
    return;
  }
  if (state === "paused") {
    togglePause();
    return;
  }
  if (state === "fight" || state === "fatality" || state === "victory" || state === "slot") return;
  if (squad) advanceSquad();
  else {
    if (state === "roundEnd") round++;
    if (state === "matchEnd") {
      wins = [0, 0];
      round = 1;
    }
  }
  resetRound();
  state = "fight";
  ui.overlay.hidden = true;
  ui.start.blur();
  callTime = .9;
  ui["fight-call"].textContent = "БОЙ!";
  syncControls();
  tone(245, 410, .20, "triangle", .10);
}

function togglePause() {
  if (isOnlineGuest()) {
    sendOnline({ type: "command", command: "pause" });
    return;
  }
  if (state === "fight") {
    state = "paused";
    showOverlay("РАУНД " + pad(round), "ПАУЗА", "Продолжить");
  } else if (state === "paused") {
    state = "fight";
    ui.overlay.hidden = true;
    ui.start.blur();
  }
  clearKeys();
  resetOnlineInput();
  syncControls();
}

function finishRound() {
  // В режимах с глубиной раунд завершает finishSquadRound: один упавший боец ещё не конец.
  if (state === "demo" || squad) return;
  const [a, b] = team;
  const winner = Math.abs(a.life - b.life) < .001 ? -1 : Number(b.life > a.life);
  if (winner >= 0) wins[winner]++;
  const complete = wins.includes(2);
  if (complete && winner >= 0 && team[1 - winner].life <= 0 && !fighters[team[winner].id].noFatality) {
    startFatality(winner);
    return;
  }
  state = complete ? "matchEnd" : "roundEnd";
  const title = winner < 0 ? "НИЧЬЯ" : fighters[team[winner].id].name.toUpperCase() + " ПОБЕДИЛ";
  const kicker = complete ? "МАТЧ ЗАВЕРШЁН" : time <= 0 ? "ВРЕМЯ ВЫШЛО" : "РАУНД " + pad(round) + " · НОКАУТ";
  ui["fight-call"].textContent = "";
  const action = complete ? "Реванш" : "Следующий раунд";
  if (winner < 0) showOverlay(kicker, title, action);
  else startDefeat(team[1 - winner], { kicker, title, action });
  syncControls();
  tone(170, 53, .42, "triangle", .15);
}

function isBot(index) { return squad ? team?.[index]?.control === "bot" : mode === "cpu" && index === 1; }
function bindings(index) { return (squad ? squadKeysets : keysets)[mode === "local" ? index : 0]; }

function renderCards() {
  ui.cards.innerHTML = team.map(({ id }, index) => {
    const fighter = fighters[id];
    const computer = isBot(index);
    const squadKeys = squad && squadLocalKeys(team[index]);
    const remote = squad ? !computer && !squadKeys : mode === "online" && index !== (isOnlineGuest() ? 1 : 0);
    const keys = squad ? (squadKeys || squadKeysets[0]).labels : bindings(index).labels;
    const controls = computer ? "БОТ" : remote ? (squad ? squadTag(team[index]) : "ДРУГ") : squad ? squadControlsText(keys) :
      "<kbd>" + keys[0] + "</kbd> <kbd>" + keys[1] + "</kbd> ходьба · <kbd>" + keys[2] +
      "</kbd> прыжок · <kbd>" + keys[3] + "</kbd> блок · <kbd>" + keys[4] + "</kbd> рука · <kbd>" + keys[8] + "</kbd> нога";
    const moves = fighter.moves.map((move, slot) =>
      '<div class="move" style="--move-color:' + move.color + '"><span class="move-icon" aria-hidden="true">' + move.icon + "</span>" +
      (computer || remote ? "" : '<kbd data-key="' + keys[slot + 5] + '">' + keys[slot + 5] + "</kbd> ") +
      "<strong>" + move.name + "</strong><small>" + move.desc + "</small></div>",
    ).join("");
    return '<article class="card" style="--fighter:' + fighter.color + '"><div class="card-header"><span class="card-name">' + fighter.name.toUpperCase() +
      '</span><span class="card-role">' + fighter.role + '</span><div class="card-keys">' + controls +
      '</div></div><div class="moves">' + moves + '</div><div class="passive-tip"><b>Пассивка</b> ' + passiveLabels[id] + "</div></article>";
  }).join("");
  moveCards = Array.from(ui.cards.querySelectorAll(".moves"), (row) => [...row.children]);
}

function syncControls() {
  const playing = state === "fight" || state === "paused";
  const arenaName = arenas[selectedArena].name;
  byId("arena-name").textContent = arenaName;
  canvas.setAttribute("aria-label", "Арена «" + arenaName + "»");
  ui["pause-exit"].hidden = state !== "paused" && state !== "matchEnd" && state !== "kings";
  ui["match-choose"].hidden = state !== "matchEnd" && state !== "kings";
  ui.stage.classList.toggle("is-paused", state === "paused");
  ui.stage.classList.toggle("fatality", Boolean(fatality));
  ui.pause.hidden = state === "fatality" || state === "victory";
  ui["skip-fatality"].hidden = state !== "fatality";
  ui.pause.disabled = !playing;
  ui.pause.setAttribute("aria-pressed", String(state === "paused"));
  syncTouchControls();
  byId("match-modes").hidden = mode === "online" || Boolean(squad);
  document.querySelector(".guide-head span").textContent = squad?.ladder
    ? "Лестница: каждый этап новый бот, его HP растёт на 25% за этап. Победи всех."
    : squad ? "Командный бой до двух побед. Ходи вглубь арены, чтобы зайти сбоку."
    : "Матч до двух побед. Фаталити после решающего нокаута.";
  byId("choose").hidden = mode === "online";
  for (const button of document.querySelectorAll("[data-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
  }
  if (squad) syncSquadHud();
  else hud.forEach((meter, index) => {
    hud[index].wins.hidden = false;
    const fighter = fighters[team[index].id];
    meter.name.textContent = fighter.name.toUpperCase();
    meter.shell.style.setProperty("--fighter", fighter.color);
    meter.shell.querySelector("img").src = fighterImagePath(fighter.asset, "portrait");
    meter.hp.setAttribute("aria-label", "Здоровье · " + fighter.name);
    meter.role.textContent = isBot(index) ? "БОТ" : index ? "P2" : "P1";
  });
  renderCards();
  updateHud();
}

function updateMoveCard(fighter, index) {
  moveCards[index]?.forEach((card, slot) => {
    const remaining = fighter.cooldowns[slot];
    const unavailable = dimasBusy(fighter);
    const cooldown = Math.ceil(remaining);
    card.classList.toggle("cooling", unavailable || cooldown > 0);
    card.style.setProperty("--charge", (1 - remaining / fighters[fighter.id].moves[slot].cd) * 100 + "%");
    const key = card.querySelector("kbd");
    if (key) key.textContent = unavailable ? (fighter.dimasHits >= 6 ? "×" : "…") : cooldown ? cooldown + " c" : key.dataset.key;
  });
}

function updateStaminaBar(side, fighter, slot = 0, count = 1) {
  const row = hud[side].stamina;
  if (row.children.length !== count) {
    row.replaceChildren();
    for (let i = 0; i < count; i++) {
      const meter = document.createElement("div");
      meter.setAttribute("role", "meter");
      meter.setAttribute("aria-valuemin", "0");
      meter.setAttribute("aria-valuemax", "100");
      meter.append(document.createElement("span"));
      row.append(meter);
    }
  }
  const meter = row.children[slot];
  const remaining = fighter.life > 0 ? fighter.stamina ?? 100 : 0;
  const label = "Стамина · " + fighters[fighter.id].name;
  meter.setAttribute("aria-label", label);
  meter.setAttribute("aria-valuenow", Math.floor(remaining));
  meter.title = label + " · " + Math.floor(remaining) + "/100";
  meter.firstElementChild.style.width = remaining + "%";
  meter.classList.toggle("low", remaining < kicks.air.staminaCost);
  meter.classList.toggle("empty", remaining < punch.staminaCost);
  meter.classList.toggle("denied", fighter.staminaWarning > 0);
}

function updateHud() {
  if (state === "demo") return;
  if (squad) {
    updateSquadHud();
    return;
  }
  ui.timer.textContent = pad(Math.ceil(time));
  ui.timer.classList.toggle("urgent", time <= 10);
  ui.round.textContent = "РАУНД " + pad(round);
  team.forEach((fighter, index) => {
    const { hp, wins: markers } = hud[index];
    updateStaminaBar(index, fighter);
    hp.firstElementChild.style.width = fighter.life + "%";
    hp.setAttribute("aria-valuenow", Math.round(fighter.life));
    hp.classList.toggle("poisoned", fighter.poison > 0);
    hp.classList.toggle("powered", fighter.buff > 0);
    markers.setAttribute("aria-label", "Выиграно раундов: " + wins[index]);
    Array.from(markers.children).forEach((marker, slot) => marker.classList.toggle("won", wins[index] > slot));
    updateMoveCard(fighter, index);
  });
}

function wakeAudio() {
  if (!enabledSound || !window.AudioContext) return;
  if (!audio) {
    audio = new AudioContext();
    audioOutput = audio.createGain();
    audioOutput.connect(audio.destination);
  }
  syncVolume();
  if (audio.state === "suspended") audio.resume().catch(() => {});
}

function tone(from, to, length, type = "sine", volume = .08, delay = 0) {
  if (onlineSession?.role === "host" && onlineSession.active && onlineSession.sounds.length < 24) {
    onlineSession.sounds.push([from, to, length, type, volume, delay]);
  }
  if (screenView === "game") playTone(from, to, length, type, volume, delay);
}

function playTone(from, to, length, type, volume, delay) {
  if (!enabledSound || !audio || audio.state !== "running") return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(.001, start + length);
  osc.connect(gain).connect(audioOutput);
  osc.start(start);
  osc.stop(start + length);
}

function playMove(kind) {
  switch (kind) {
    case "chirp":
      tone(970, 1740, .10, "sine", .12);
      tone(1560, 820, .12, "sine", .12, .09);
      tone(1020, 1960, .11, "triangle", .08, .20);
      break;
    case "burp":
      tone(91, 33, .39, "sawtooth", .13);
      tone(68, 34, .18, "square", .035, .13);
      break;
    case "joke":
      [260, 310, 245, 170].forEach((f, index) => tone(f, f * .72, .12, "triangle", .12, index * .085));
      break;
    case "hook": tone(325, 150, .31, "square", .035); break;
    case "beer":
      [330, 415, 494, 660].forEach((f, index) => tone(f, f * 1.04, .18, "triangle", .07, index * .065));
      break;
    case "wind": tone(190, 43, .30, "triangle", .17); break;
    case "kick": tone(225, 77, .16, "triangle", .13); break;
    case "punch":
    case "air-punch": tone(350, 124, .11, "triangle", .12); noiseHit(.08, .045, 850); break;
    case "cane": tone(475, 123, .24, "sawtooth", .085); noiseHit(.09, .065, 670); break;
    case "air-kick": tone(420, 120, .23, "triangle", .13); break;
    case "low-kick": tone(176, 55, .25, "sawtooth", .05); break;
    default: tone(160, 75, .12, "triangle", .1);
  }
}

function recoverStamina(actor, dt) {
  actor.staminaWarning = Math.max(0, actor.staminaWarning - dt);
  const rest = Math.max(0, dt - actor.staminaDelay);
  actor.staminaDelay = Math.max(0, actor.staminaDelay - dt);
  if (!rest || actor.life <= 0 || actor.stamina >= 100) return;
  // Recovery rises continuously from 6 to 30 points per second.
  const rate = 6 + .24 * actor.stamina;
  actor.stamina = Math.min(100, actor.stamina + rate * rest);
}

function startMove(actor, move, slot = -1) {
  if (slot >= 0 && dimasBusy(actor)) return false;
  if (actor.action || actor.hurt || actor.stun || (actor.guard && move !== kicks.low) || (slot >= 0 && actor.cooldowns[slot])) return false;
  if (move.staminaCost) {
    if (actor.stamina < move.staminaCost) {
      actor.staminaWarning = .22;
      return false;
    }
    actor.stamina -= move.staminaCost;
    actor.staminaDelay = .55;
    actor.staminaWarning = 0;
  }
  if (slot >= 0) actor.cooldowns[slot] = move.cd;
  actor.action = { move, elapsed: 0, fired: false, face: actor.face };
  if (move === punch) {
    actor.action.alt = actor.punchHand === 1;
    actor.punchHand ^= 1;
  }
  if (move.kind === "cane") tone(85, 235, .51, "triangle", .10);
  return true;
}

function say(actor, line) {
  actor.line = line;
  actor.lineTime = 1.6;
}

function burst(x, y, color, count, force = 185) {
  for (let i = 0; i < count; i++) {
    const angle = rand(0, Math.PI * 2);
    const speed = rand(force * .2, force);
    const life = rand(.20, .58);
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, max: life, color, size: rand(1.5, 5) });
  }
}

function cast(actor, target, action) {
  const { move, face } = action;
  if (castDuo(actor, target, action)) return;
  if (castAlexnetMove(actor, action) || castVanekMove(actor, target, action) || castLekhaMove(actor, target, action) || castArtemMove(actor, target, action) || castRosterMove(actor, target, action)) return;
  const dist = Math.abs(target.x - actor.x);
  const [, , emitterX, emitterY] = poseDetails[actor.id][action.alt ? "punch-alt" : move.kind];
  const x = actor.x + face * emitterX;
  const y = ground - actor.y - emitterY;
  const canHit = withinReach(actor, target, move, face);
  playMove(actor.id === 5 && move.kind === "punch" && !action.alt ? "cane" : move.kind);
  if (move.kind === "beer") {
    actor.buff = 7;
    say(actor, "ПИВНОЙ БАФ");
    const duration = effectTimes.beer;
    effects.push({ x, y, face, kind: "beer", reach: 0, color: move.color, duration, life: duration });
    burst(actor.x, y - 25, move.color, 32, 245);
    return;
  }
  if (move.kind === "wind") say(actor, "Да я вообще-то чемпион!");
  if (move.kind === "chirp") say(actor, "ЧИК-ЧИРИК!");
  if (move.kind === "joke") {
    const lines = ["Я опоздал вовремя!", "Я вообще молча орал!", "Ноль промахов. Просто не попал."];
    say(actor, lines[Math.floor(Math.random() * lines.length)]);
  }
  if (move.kind === "burp") say(actor, "ОТРЫЖКА!");
  const isHook = move.kind === "hook";
  const duration = effectTimes[move.kind];
  const blocked = canHit && target.guard && target.face === -face;
  const reach = Math.max(10, (isHook && canHit ? dist : attackRange(move, target)) - emitterX);
  effects.push({ x, y, face, kind: move.kind, reach, color: move.color, duration, life: duration, tether: isHook && canHit && !blocked ? target : null });
  if (!canHit) return;
  const push = isHook ? -Math.max(0, dist - 112) * 5.3 : move.push;
  applyHit(actor, target, move, face, push);
}

function attackRange(move, target) {
  if (move.kind === "beryl") return arenaWidth;
  return move.range + fighters[target.id].hurtWidth * (move.kind === "punch" || move.kind === "air-punch" || kickKinds.has(move.kind) ? 1 : .40);
}

function withinReach(actor, target, move, face) {
  const gap = (target.x - actor.x) * face;
  if (gap < 0 || gap > attackRange(move, target)) return false;
  if (move.kind === "low-kick") return target.y < 48;
  if (move.kind === "air-kick" || move.kind === "air-punch") {
    const foot = actor.y + poseDetails[actor.id][move.kind][3] - target.y;
    return foot > 1 && foot < fighters[target.id].height * .85;
  }
  return Math.abs(actor.y - target.y) < (move.kind === "punch" ? 111 : 125);
}

function damageFighter(target, amount) {
  const damage = amount / (target.toughness ?? 1);
  target.life = clamp(target.life - damage, 0, 100);
  return damage;
}

function applyHit(actor, target, move, face, push = move.push) {
  const blocked = target.guard && target.face === -face;
  const damage = damageFighter(target, move.damage * (actor.buff ? 1.4 : 1) * (blocked ? .20 : 1));
  target.hurt = blocked ? .12 : move.kind === "hook" || move.kind === "low-kick" ? .40 : .23;
  target.blockstun = blocked ? target.hurt : 0;
  target.flash = .16;
  target.vx = face * push * (blocked ? (move.kind === "hook" ? 0 : .25) : 1);
  if (!blocked) {
    if (target.id === 7) target.vx += face * 218;
    target.action = null;
    target.flight = null;
    target.stun = Math.max(target.stun, move.stun ?? 0);
    target.poison = Math.max(target.poison, move.poison ?? 0);
    if (move.kind === "joke") say(target, "АХАХА!");
    if (move.kind === "low-kick") target.vy = 136;
  }
  const hitX = target.x - face * 34;
  const hitY = move.kind === "low-kick" ? ground - target.y - 34
    : move.kind === "air-kick" || move.kind === "air-punch" ? ground - actor.y - poseDetails[actor.id][move.kind][3]
    : ground - target.y - 154;
  const hitColor = blocked ? colors.white : move.color;
  const hitDuration = effectTimes.hit;
  const force = blocked || move.kind === "punch" ? .55 : 1;
  effects.push({ x: hitX, y: hitY, face, kind: "hit", reach: force, color: hitColor, duration: hitDuration, life: hitDuration });
  burst(hitX, hitY, hitColor, blocked ? 10 : 24, 305 * force);
  shake = Math.max(shake, blocked ? 5 : 10 + Math.min(7, damage * .28));
  tone(blocked ? 435 : 130, blocked ? 185 : 43, .16, "triangle", .19);
  tone(blocked ? 785 : 216, blocked ? 303 : 79, .085, "square", blocked ? .052 : .065, .012);
  noiseHit(.11, blocked ? .075 : .11, blocked ? 1400 : 680);
  if (!blocked) burst(hitX, hitY, "#fff0cd", 12, 380 * force);
  return blocked;
}

function humanInput(index, held = input, taps = pressed, dash = dashRequests) {
  const [left, right, jump, block, ...attacks] = bindings(index).codes;
  return {
    walk: Number(held.has(right)) - Number(held.has(left)),
    dash: Number(dash.has(right)) - Number(dash.has(left)),
    jump: taps.has(jump),
    block: held.has(block),
    attack: attacks.slice(0, 4).findIndex((key) => taps.has(key)),
    kick: taps.has(attacks[4]),
    interact: taps.has(attacks[5]),
    depth: Number(held.has(attacks[7])) - Number(held.has(attacks[6])),
  };
}

function botInput(actor, target, dt, allowedMoves) {
  const distance = Math.abs(target.x - actor.x);
  actor.aiThink -= dt;
  actor.aiBlock = Math.max(0, actor.aiBlock - dt);
  let attack = -1;
  let jump = false;
  let kick = false;
  let interact = false;
  if (actor.aiThink <= 0) {
    const options = dimasBusy(actor) ? [] : fighters[actor.id].moves;
    const readyMoves = options.map((move, index) => ({ move, index }))
      .filter(({ move, index }) => (!allowedMoves || allowedMoves.has(move.kind)) && actor.cooldowns[index] <= 0 &&
        (move.kind === "beer" ? !actor.buff && distance > 170 :
          move.kind === "carbonara" ? actor.life <= 80 && distance > 170 : distance < attackRange(move, target) - 12));
    if (target.action && distance < 390 && Math.random() < .28) actor.aiBlock = .38;
    else if (state === "fight" && (actor.heldProp ? distance < 745 : nearbyArenaProp(actor) && Math.random() < .28)) interact = true;
    else if (distance < attackRange(punch, target) - 18 && actor.stamina >= (actor.y ? airPunch : punch).staminaCost && Math.random() < .48) {
      kick = actor.stamina >= (actor.y ? kicks.air : kicks.standing).staminaCost && Math.random() < .57;
      if (!kick) attack = 0;
    }
    else if (readyMoves.length) attack = readyMoves[Math.floor(Math.random() * readyMoves.length)].index + 1;
    else jump = distance > 220 && Math.random() < .15;
    actor.aiThink = rand(.30, .65);
  }
  return { walk: distance > 170 ? (target.x > actor.x ? 1 : -1) : 0, jump, block: actor.aiBlock > 0, attack, kick, interact };
}

function faceOpponent(actor, target) {
  if (!actor.action && !actor.flight && !actor.slide && actor.x !== target.x) {
    actor.face = target.x > actor.x ? 1 : -1;
  }
}

function updateFighter(actor, target, control, dt) {
  actor.landing = Math.max(0, actor.landing - dt);
  recoverStamina(actor, dt);
  for (const key of ["hurt", "stun", "buff", "flash", "lineTime", "blockstun", "recovery", "propThrow"]) actor[key] = Math.max(0, actor[key] - dt);
  if (actor.poison > 0) {
    damageFighter(actor, Math.min(dt, actor.poison) * 3);
    actor.poison = Math.max(0, actor.poison - dt);
  }
  actor.cooldowns = actor.cooldowns.map((value) => Math.max(0, value - dt));
  if (actor.slide) {
    updateBellySlide(actor, dt);
    return;
  }
  if (actor.flight) {
    if (actor.flight.move.kind === "chair-ram") updateAlexnetRam(actor, target, dt);
    else updatePounce(actor, target, dt);
    return;
  }
  faceOpponent(actor, target);
  const free = !actor.action && !actor.hurt && !actor.stun && actor.life > 0;
  actor.guard = !actor.y && ((free && control.block) || actor.blockstun > 0);
  actor.walking = free && !actor.guard ? control.walk : 0;
  const usedProp = control.interact && free && !actor.guard && !actor.y && !actor.vy && useArenaProp(actor, target);
  if (free && !actor.guard && !actor.y && !actor.vy && control.dash) {
    actor.vx = control.dash * 910;
    spawnDashEffect(actor, control.dash);
    tone(214, 87, .13, "triangle", .05);
  }
  if (!usedProp && free && !actor.guard && control.jump && actor.y === 0) {
    actor.vy = 515;
    tone(112, 200, .12, "sine", .055);
  }
  if (!usedProp && free && control.kick) {
    const kick = actor.guard ? kicks.low : actor.y || actor.vy ? kicks.air : kicks.standing;
    if (startMove(actor, kick)) {
      actor.guard = false;
      actor.walking = 0;
      if (kick === kicks.air) actor.vx += actor.face * 290;
    }
  } else if (!usedProp && free && !actor.guard && control.attack >= 0) {
    const move = control.attack === 0 ? (actor.y || actor.vy ? airPunch : punch) : fighters[actor.id].moves[control.attack - 1];
    if (startMove(actor, move, control.attack - 1)) {
      actor.walking = 0;
      if (move === airPunch) actor.vx += actor.face * 175;
    }
  }
  const soda = inSoda(actor);
  const slow = soda ? .45 : insideLekhaCloud(actor) ? .52 : 1;
  const speed = fighters[actor.id].speed * slow;
  actor.x = clamp(actor.x + (actor.walking * speed + actor.vx * slow) * dt, wall, arenaWidth - wall);
  const strideSpeed = actor.walking * speed || (actor.id === 7 ? actor.vx * slow : 0);
  const strideLength = actor.id === 9 ? 288 : 128;
  if (strideSpeed && !actor.y) actor.stride = (actor.stride + 1 + strideSpeed * actor.face * dt / strideLength) % 1;
  actor.vx *= Math.exp(-4.8 * dt);
  if (actor.y > 0 || actor.vy > 0) {
    actor.y = Math.max(0, actor.y + actor.vy * dt);
    actor.vy -= 1470 * dt;
    if (actor.y === 0 && actor.vy < 0) {
      actor.vy = 0;
      actor.landing = landingDuration;
      burst(actor.x, ground, "#af9b80", 6, 65);
    }
  }
}

function updateGame(dt) {
  if (state === "demo") {
    updateMenuDemo(dt);
    return;
  }
  if (squad) {
    updateSquad(dt);
    return;
  }
  if (state !== "fight") return;
  callTime = Math.max(0, callTime - dt);
  if (callTime === 0 && ui["fight-call"].textContent) ui["fight-call"].textContent = "";
  time = Math.max(0, time - dt);
  if (grapple) {
    updateGrapple(dt);
    updateHud();
    if (!grapple && (time <= 0 || team.some((actor) => actor.life <= 0))) finishRound();
    return;
  }
  const [a, b] = team;
  team.forEach((actor, index) => {
    const target = team[1 - index];
    const control = mode === "online" && index === 1
      ? humanInput(index, onlineRemote.held, onlineRemote.pressed, onlineRemote.dash)
      : isBot(index) ? botInput(actor, target, dt) : humanInput(index);
    updateFighter(actor, target, control, dt);
  });
  faceOpponent(a, b);
  faceOpponent(b, a);
  const casts = [];
  team.forEach((actor) => {
    const action = actor.action;
    if (!action) return;
    action.elapsed += dt;
    if (!action.fired && action.elapsed >= action.move.wait) {
      action.fired = true;
      casts.push([actor, team[1 - actor.index], action]);
    }
    if (action.elapsed >= action.move.duration) actor.action = null;
  });
  for (const [actor, target, action] of casts) {
    if (grapple) break;
    cast(actor, target, action);
  }
  if (!grapple) updateProjectiles(dt);
  updateArtemStrikes(dt);
  updateLekhaFields(dt);
  updateDuos(dt);
  updateHud();
  const finishingMotion = team.some((actor) => (actor.life <= 0 && actor.slide) || (actor.life > 0 && actor.flight?.move.kind === "chair-ram"));
  if (!grapple && !finishingMotion && (time <= 0 || a.life <= 0 || b.life <= 0)) finishRound();
  else if (state === "fight" && !grapple && a.life > 0 && b.life > 0) updatePassives(dt);
}

function polygon(color, points) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fill();
}

function glint(x, y, size, color) {
  polygon(color, [x, y - size, x + size * .23, y - size * .23, x + size, y, x + size * .23, y + size * .23,
    x, y + size, x - size * .23, y + size * .23, x - size, y, x - size * .23, y - size * .23]);
}

function pixelGlyph(pattern, palette, x, y, size) {
  pattern.forEach((row, i) => {
    [...row].forEach((value, j) => {
      if (!palette[value]) return;
      ctx.fillStyle = palette[value];
      ctx.fillRect(x + j * size, y + i * size, size, size);
    });
  });
}

const birdGlyph = [
  "..oo..oo...", ".oyyooyyo..", ".oyyyyyeyo.", "ooyyyyyywob", "ooywwyyyob.", ".oywwwyo...", "..ooooo....",
];
const skullGlyph = [
  "..xxxxx..", ".xgggggx.", "xgglggggx", "xgdgddggx", "xgdgddggx", ".xggdggx.", "..xdgdx..", "..xxxxx..",
];

function drawChain(length, rise, color) {
  for (let i = 4; i < length; i += 16) {
    const sag = Math.sin(i / length * Math.PI) * 10 + rise * i / length;
    ctx.fillStyle = "#291811";
    ctx.fillRect(i - 3, sag - 8, 20, 15);
    ctx.fillStyle = i % 32 === 4 ? color : "#97694f";
    ctx.fillRect(i, sag - 5, 15, 9);
    ctx.fillStyle = "#271f21";
    ctx.fillRect(i + 3, sag - 2, 8, 3);
  }
  ctx.save();
  ctx.translate(length, rise);
  const hook = [-11, -7, 15, -7, 25, 2, 25, 14, 17, 24, 2, 24, -4, 17, -4, 7, 8, 15, 16, 11, 16, 5, 7, 1, -11, 1];
  ctx.strokeStyle = "#2c1919";
  ctx.lineWidth = 5;
  polygon(color, hook);
  ctx.stroke();
  ctx.fillStyle = "#fff0ce";
  ctx.fillRect(4, -5, 11, 3);
  ctx.restore();
}

function drawEffect(effect) {
  if (effect.kind === "dash-style") {
    drawDashEffect(effect);
    return;
  }
  if (drawLekhaEffect(effect)) return;
  const { kind, x, y, face, reach, color, duration, life, tether } = effect;
  const t = 1 - life / duration;
  if (kind === "one-c-drop") {
    drawOneC(x, y, t);
    return;
  }
  const fade = Math.min(1, life / .28);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.globalAlpha = fade;
  switch (kind) {
    case "wind": {
      const { wait, duration: end } = fighters[0].moves[0];
      const tail = reach * progress(t * duration, end - wait, duration);
      const head = reach * (.35 + .65 * Math.min(1, t * 3));
      for (let i = -2; i <= 2; i++) {
        const slope = .09 + i * .105 + .025 * Math.sin(24 * t + i);
        const tip = head * (1 - .06 * Math.abs(i));
        if (tail >= tip) continue;
        const y = slope * tip;
        const start = slope * tail;
        const width = 4 + tip * .04;
        polygon(i === 0 ? "#efffff" : i % 2 ? color : "#9afafc",
          [tail, start - 3, tip * .85, y * .85 - width, tip, y, tip * .92, y + width, tip * .78, y * .78, tail, start + 3]);
      }
      for (let i = 0; i < 15; i++) {
        const d = tail + (head - tail) * ((i * .073 + t * 3) % 1);
        ctx.fillStyle = i % 3 ? color : colors.white;
        ctx.fillRect(d, d * (.09 + .3 * Math.sin(i * 8)), 9 + i % 4 * 6, 3);
      }
      break;
    }
    case "chirp":
      for (let i = 0; i < 3; i++) {
        const p = i * .15 + t * .7;
        const center = p * reach;
        const half = 39 + p * 48;
        polygon("#d87927", [center - 10, -half, center + 21, -half * .67, center + 38, -half * .25,
          center + 38, half * .25, center + 21, half * .67, center - 10, half,
          center + 10, half * .50, center + 22, half * .15, center + 22, -half * .15, center + 10, -half * .50]);
        polygon(color, [center, -half + 6, center + 26, -half * .62, center + 39, -half * .22,
          center + 39, half * .20, center + 25, half * .60, center, half - 6, center + 30, half * .17, center + 30, -half * .17]);
      }
      pixelGlyph(birdGlyph, { o: "#6d3834", y: "#ffe169", e: "#262032", w: "#fff7c0", b: "#ff963d" }, 13 + t * reach * .72, -52 + Math.sin(t * 16) * 17, 7);
      break;
    case "joke": {
      const tags = ["?!", "#%!", "ХА"];
      ctx.scale(face, 1);
      ctx.font = '17px "Squad Pixel OT", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      tags.forEach((tag, index) => {
        const bx = face * (48 + reach * (.15 + index * .19 + t * .30));
        const by = (index % 2 ? 32 : -27) - t * 38;
        polygon("#652b82", [bx - 37, by - 23, bx + 34, by - 23, bx + 40, by - 16, bx + 40, by + 17,
          bx + 20, by + 17, bx + 6, by + 30, bx + 6, by + 17, bx - 37, by + 17, bx - 43, by + 8, bx - 43, by - 16]);
        ctx.fillStyle = color;
        ctx.fillRect(bx - 34, by - 18, 68, 30);
        ctx.fillStyle = "#431956";
        ctx.fillText(tag, bx, by - 1);
      });
      break;
    }
    case "hook": {
      const length = tether ? Math.max(19, (tether.x - x) * face - 16) : reach * Math.max(.12, 1 - t);
      const rise = tether ? ground - tether.y - 190 - y : -6 * t;
      drawChain(length, rise, color);
      glint(length + 14, rise - 4, 13 + 19 * (1 - t), colors.white);
      break;
    }
    case "beer":
      for (let i = 0; i < 16; i++) {
        const p = (i * .137 + t) % 1;
        const radius = 72 + 33 * Math.sin(i * 8 + t * 5);
        const sx = Math.cos(i * 2.4) * radius;
        const sy = 205 - p * 297;
        if (i % 3 === 0) glint(sx, sy, 8 + 10 * (1 - p), "#fff5ab");
        else {
          ctx.fillStyle = i % 2 ? "#d48a24" : color;
          ctx.fillRect(sx - 5, sy - 5, 10, 10);
          ctx.fillStyle = "#fff4b8";
          ctx.fillRect(sx - 3, sy - 4, 4, 4);
        }
      }
      polygon("#ffd85a88", [-109, 217, -84, 93, -96, 182, -60, 211, 58, 211, 98, 182, 87, 108, 116, 217]);
      break;
    case "burp": {
      for (let i = 0; i < 15; i++) {
        const p = .12 + i / 19;
        const sx = reach * (p * .76 + t * .27);
        const sy = (i % 5 - 2) * (14 + p * 18) - t * 70;
        const r = 11 + p * 31 + t * 12;
        const path = [sx - r, sy - r * .42, sx - r * .65, sy - r * .78, sx + r * .10, sy - r * .93,
          sx + r * .70, sy - r * .56, sx + r, sy - r * .15, sx + r * .78, sy + r * .67,
          sx + r * .28, sy + r * .91, sx - r * .58, sy + r * .76, sx - r, sy + r * .32];
        polygon(i % 2 ? "#4f8d31b8" : "#75b136c9", path);
        glint(sx + r * .3, sy - r * .58, 4, "#d5fb70");
      }
      pixelGlyph(skullGlyph, { x: "#397037", g: "#adf764", l: "#ecffa2", d: "#39513a" }, reach * (.32 + .43 * t), -61 - 33 * t, 7);
      break;
    }
    case "punch":
    case "air-punch":
      polygon("#e59a50", [3, 22, 38, 8, reach, 4, reach * .83, 24, 39, 31, 8, 29, 48, 23]);
      polygon(colors.white, [9, 21, 47, 10, reach, 4, reach * .76, 17, 46, 22]);
      break;
    case "kick":
    case "air-kick":
    case "low-kick": {
      const fall = kind === "air-kick" ? 36 : 0;
      ctx.translate(t * 36, 0);
      polygon(color, [-17, 15, 23, -17, reach * .70, -13 + fall, reach, 4 + fall, reach * .75, 13 + fall, 22, 7, -4, 25]);
      polygon("#fff5d6", [1, 13, 30, -10, reach * .72, -6 + fall, reach * .93, 4 + fall, reach * .72, 4 + fall, 29, 1]);
      if (kind === "low-kick") {
        ctx.fillStyle = "#cdab86";
        for (let i = 0; i < 7; i++) ctx.fillRect(i * reach / 7, 24 - (i % 3) * 5, 8 + i, 4);
      }
      break;
    }
    case "cane":
      polygon("#9a5d44", [-45, -54, 46, -94, reach, -37, reach + 37, 8, 60, 25, -24, 49, 37, 6, reach - 33, -10, 38, -57]);
      polygon("#fff0b0", [-15, -47, 52, -80, reach - 9, -35, reach + 19, 1, reach - 28, -10, 52, -58]);
      glint(reach * .74, -26, 34, color);
      break;
    case "hit": {
      const size = reach * (36 + 45 * t);
      ctx.rotate(t * .6);
      glint(0, 0, size, color);
      ctx.rotate(Math.PI / 4);
      glint(0, 0, size * .74, color);
      glint(0, 0, size * .4, colors.white);
      break;
    }
  }
  ctx.restore();
}

function drawCharge(actor) {
  const action = actor.action;
  if (!action || action.fired || action.move.kind === "punch" || action.move.kind === "air-punch" || kickKinds.has(action.move.kind)) return;
  const { move, face } = action;
  const progress = action.elapsed / move.wait;
  const [, , emitterX, emitterY] = poseDetails[actor.id][move.kind === "wind" ? "wind-inhale" : move.kind];
  const x = actor.x + face * emitterX;
  const y = ground - actor.y - emitterY;
  ctx.save();
  ctx.globalAlpha = .38 + progress * .60;
  if (move.kind === "wind") {
    ctx.translate(x, y);
    ctx.scale(face, 1);
    for (let i = -2; i <= 2; i++) {
      const d = 35 + (1 - progress) * (76 + i * i * 7);
      polygon(move.color, [d, i * d * .19, d + 29, i * (d + 29) * .19 - 2, d + 29, i * (d + 29) * .19 + 2]);
    }
  } else if (move.kind === "hook") {
    ctx.translate(x, y);
    ctx.scale(face, 1);
    drawChain((move.range - emitterX) * progress ** 2, 0, move.color);
  } else {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + progress * 2;
      const radius = 82 * (1 - progress) + 10;
      glint(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, 6 + progress * 7, move.color);
    }
    glint(x, y, 17 * progress, colors.white);
  }
  ctx.restore();
}

function drawPuffedCheeks(image, action, left, height) {
  const { wait, duration } = action.move;
  const air = action.fired ? 1 - progress(action.elapsed, wait, duration) : progress(action.elapsed, 0, wait);
  ctx.save();
  ctx.translate(left, -height);
  ctx.scale(height / image.naturalHeight, height / image.naturalHeight);
  function cheek(x, y, rx, ry, dx, dy) {
    const scale = 1 + .56 * air;
    ctx.save();
    ctx.translate(x + dx * air, y + dy * air);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, 2 * Math.PI);
    ctx.clip();
    ctx.drawImage(image, -x, -y);
    ctx.restore();
  }
  if (action.fired) cheek(250, 65, 27, 24, -14, 11);
  else {
    cheek(146, 57, 14, 16, 5, 6);
    cheek(112, 56, 20, 18, -6, 8);
  }
  ctx.restore();
}

function drawFighter(actor) {
  const definition = fighters[actor.id];
  const action = actor.action;
  const lossPose = defeatPose(actor);
  const down = actor.life <= 0 && !lossPose;
  let poseName;
  let frame;
  const forced = lossPose || rosterPose(actor);
  if (forced) {
    ({ name: poseName, image: frame } = forced);
  } else if (!down) {
    if (action?.move.kind === "wind" && !action.fired) {
      poseName = "wind-inhale";
      frame = windSprites[0];
    } else if (action?.move.kind === "cane" && !action.fired) {
      poseName = "cane-windup";
      frame = attackSprites[actor.id][poseName];
    } else if (action && action.elapsed >= action.move.wait * .30) {
      poseName = action.alt ? "punch-alt" : action.move.kind;
      frame = attackSprites[actor.id][poseName];
    } else if (actor.guard || (action && !action.fired && actor.id < 2)) {
      poseName = "block";
      frame = locomotion[actor.id].block;
    } else if (actor.propThrow > 0) {
      poseName = "punch";
      frame = attackSprites[actor.id].punch;
    } else if (!actor.y && !actor.landing && (actor.walking || (actor.id === 7 && Math.abs(actor.vx) > 65))) {
      poseName = walkCycle[Math.floor(actor.stride * walkCycle.length)];
      frame = locomotion[actor.id][poseName];
    }
  }
  const customPose = frame?.complete && frame.naturalWidth;
  const image = customPose ? frame : sprites[actor.id];
  const pose = action ? Math.sin(Math.PI * action.elapsed / action.move.duration) : 0;
  const jumping = !down && !forced && !frame && !actor.hurt && !actor.stun &&
    !actor.slide && grapple?.target !== actor && (actor.y > 0 || actor.landing > 0);
  const idle = jumping ? 0 : Math.sin(clock * 5 + actor.index * 1.7);
  const bob = reduceMotion.matches || customPose ? 0 : idle * 2;
  ctx.save();
  ctx.fillStyle = "#0306099c";
  ctx.beginPath();
  ctx.ellipse(actor.x, ground + 4, Math.max(12, 47 + definition.hurtWidth - actor.y * .21), 13, 0, 0, Math.PI * 2);
  ctx.fill();
  if (actor.buff) {
    ctx.strokeStyle = "#ffe169b0";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(actor.x, ground + 3, 104 + Math.sin(clock * 10) * 4, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const poseX = down ? clamp(actor.x, wall + 133, arenaWidth - wall - 133) : actor.x;
  const lean = poseName === "wind" ? 1 : pose;
  ctx.translate(poseX + actor.face * 7 * lean, ground - actor.y - bob);
  ctx.scale(actor.face, 1);
  if (down) {
    ctx.translate(0, -12);
    ctx.rotate(-Math.PI * .47);
  } else {
    ctx.rotate(lossPose ? lossPose.tilt : grapple?.target === actor ? grapple.tilt : actor.hurt && !actor.guard ? -.10 : 0);
    if (!customPose) ctx.scale(1, actor.guard ? .87 : 1 + .012 * idle);
  }
  if (jumping && !reduceMotion.matches) animateJump(actor);
  if (actor.id === 9 && duoSheet.naturalWidth) {
    if (actor.flash) ctx.filter = "brightness(1.6)";
    if (!jumping || !drawJumpPose(actor)) drawDuoBody(actor, poseName);
  } else if (image.complete && image.naturalWidth) {
    const [offset, height] = customPose ? forced?.size ?? poseDetails[actor.id][poseName] : [.5, definition.height];
    const width = height * image.naturalWidth / image.naturalHeight;
    if (actor.flash) ctx.filter = "brightness(1.6)";
    else if (actor.poison) ctx.filter = "sepia(.44) hue-rotate(34deg)";
    else if (actor.buff) ctx.filter = "brightness(1.11) saturate(1.22)";
    if (!jumping || !drawJumpPose(actor)) ctx.drawImage(image, -width * offset, -height, width, height);
    if (customPose && (poseName === "wind" || poseName === "wind-inhale")) {
      drawPuffedCheeks(image, action, -width * offset, height);
    }
    ctx.filter = "none";
  }
  if (actor.guard && actor.id === 2) drawPhoneLight();
  ctx.restore();
  if (down) return;
  if (actor.stun) {
    for (let i = 0; i < 3; i++) {
      const angle = clock * 6 + i * Math.PI * 2 / 3;
      glint(actor.x + Math.cos(angle) * 45, ground - actor.y - (hasRider(actor) ? duoHeight : definition.height) + Math.sin(angle) * 12 - 9, 12, colors.gold);
    }
  }
  if (actor.poison) {
    ctx.fillStyle = colors.green;
    const drift = (clock * 2.4) % 1;
    for (let i = 0; i < 6; i++) {
      ctx.globalAlpha = (1 - drift) * .65;
      const size = 7 + i % 3 * 3;
      ctx.fillRect(actor.x + (i - 2.5) * 24, ground - actor.y - 35 - i * 19 - drift * 88, size, size);
    }
    ctx.globalAlpha = 1;
  }
}

function updateSpeech() {
  if (state === "demo") return;
  const active = state === "fight" || Boolean(defeat);
  speechBubbles.forEach((bubble, index) => { if (index >= team.length) bubble.hidden = true; });
  team.forEach((actor, index) => {
    const bubble = speechBubbles[index];
    if (!bubble) return;
    const rider = actor.dimas && actor.line.startsWith("Димас:") ? actor.dimas : null;
    const lane = rider?.lane ?? actor.lane;
    const scale = squad ? squadLaneScale(lane) : 1;
    const lift = squad ? squadLaneY(lane) - ground : 0;
    bubble.hidden = !active || !actor.lineTime || (actor.life <= 0 && defeat?.loser !== actor);
    if (bubble.hidden) return;
    if (bubble.textContent !== actor.line) bubble.textContent = actor.line;
    const x = 50 + ((rider?.x ?? actor.x) + actor.face * 34 * scale - camera.x) * camera.zoom / viewWidth * 100;
    const height = hasRider(actor) ? duoHeight : defeatPose(actor)?.size[1] ?? fighters[actor.id].height;
    const speakerY = rider ? rider.y + (rider.phase === "return" ? 148 : 75) : actor.y + height;
    const headY = camera.groundY + (lift - speakerY * scale) * camera.zoom;
    const y = defeat?.loser === actor && actor.id === 3 ? Math.max(53, headY - 29) :
      headY < 106 ? Math.max(headY + 46, 96) : headY - 19;
    const margin = (bubble.offsetWidth / 2 + 7) / canvas.clientWidth * 100;
    bubble.style.left = clamp(x, margin, 100 - margin) + "%";
    bubble.style.top = y / viewHeight * 100 + "%";
    bubble.style.opacity = Math.min(1, actor.lineTime * 4);
  });
}

function animateEffects(dt) {
  if (state === "paused" || state === "slot") return;
  shake = Math.max(0, shake - 35 * dt);
  effects.forEach((effect) => { effect.life -= dt; });
  effects = effects.filter((effect) => effect.life > 0);
  particles.forEach((particle) => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 330 * dt;
  });
  particles = particles.filter((particle) => particle.life > 0);
}

function updateCamera(dt) {
  if (state === "paused" || state === "slot") return;
  if (state === "demo") {
    updateMenuCamera(dt);
    return;
  }
  const focus = fatality ? fatalityFocus() : squad ? squadCameraFocus() : team;
  const left = Math.min(...focus.map(({ x }) => x));
  const right = Math.max(...focus.map(({ x }) => x));
  const span = right - left;
  const minZoom = viewWidth / arenaWidth;
  const fit = clamp(viewWidth / (span + 224), minZoom, 1);
  const maxZoom = fatality?.taxiCrash ? 1 - .18 * Math.sin(progress(fatality.t, taxiFinisher.hit - .13, taxiFinisher.hit + .68) * Math.PI) : 1;
  const riderVisible = fatality ? fatality.hero === 9 && !fatality.solo :
    focus.some(actor => actor.id === 9 && actor.dimasHits < 6);
  const desiredZoom = clamp(viewWidth / (span + 520), minZoom, riderVisible ? .79 : maxZoom);
  const zoomSpeed = desiredZoom < camera.zoom ? 9 : 3.8;
  camera.zoom = Math.min(fit, camera.zoom + (desiredZoom - camera.zoom) * (1 - Math.exp(-zoomSpeed * dt)));
  const half = viewWidth / (2 * camera.zoom);
  const edgePad = 106;
  const minX = Math.max(half, right + edgePad - half);
  const maxX = Math.min(arenaWidth - half, left - edgePad + half);
  const desiredX = (left + right) / 2;
  camera.x = clamp(camera.x + (desiredX - camera.x) * (1 - Math.exp(-8 * dt)), minX, Math.max(minX, maxX));
  const jump = Math.max(...focus.map(({ y }) => y));
  const headroom = riderVisible ? 40 : 0;
  const desiredGround = ground + headroom - (1 - camera.zoom) * 37 + jump * camera.zoom * .31;
  camera.groundY += (desiredGround - camera.groundY) * (1 - Math.exp(-6 * dt));
}

function drawScene() {
  const arenaIndex = state === "demo" ? menuArenaOrder[menuArenaSlot] : selectedArena;
  const resolution = arenas[arenaIndex].fullResolution ? 1 : .4;
  if (canvas.width !== viewWidth * resolution) {
    canvas.width = viewWidth * resolution;
    canvas.height = viewHeight * resolution;
  }
  ctx.setTransform(canvas.width / viewWidth, 0, 0, canvas.height / viewHeight, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = "#111e25";
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.save();
  const shakeX = shake && !reduceMotion.matches ? rand(-shake, shake) : 0;
  const shakeY = shake && !reduceMotion.matches ? rand(-shake * .5, shake * .5) : 0;
  ctx.translate(viewWidth / 2, camera.groundY);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -ground);
  drawArena(arenaIndex);
  ctx.translate(shakeX, shakeY);
  if (arenaPropsEnabled && state !== "demo") drawArenaProps();
  if (!fatality) drawDuoLayer(false);
  if (state === "demo") drawMenuBattle();
  else if (fatality) drawFatality();
  else if (squad) drawSquadBattle();
  else {
    team.forEach(drawFighter);
    if (arenaPropsEnabled) team.forEach(drawHeldArenaProp);
    team.forEach(drawCharge);
    effects.forEach(drawEffect);
    drawRosterCombat();
    drawRoundEffects();
  }
  if (!fatality) drawDuoLayer(true);
  if (state !== "demo" && !squad) particles.forEach((p) => {
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size * 1.7, p.size);
  });
  ctx.restore();
  drawTrashWave();
  if (state === "demo") {
    const fade = menuArenaTime <= 30
      ? progress(menuArenaTime, 29.35, 30) : 1 - progress(menuArenaTime, 30, 30.65);
    if (fade > 0) {
      ctx.fillStyle = `rgb(9 5 17 / ${smooth(fade)})`;
      ctx.fillRect(0, 0, viewWidth, viewHeight);
    }
  }
  drawSlotMachine();
  updateSpeech();
}

function clearKeys() {
  input.clear();
  pressed.clear();
  lastDirectionTap.clear();
  dashRequests.clear();
  touchPointers.clear();
  ui.touch.querySelectorAll(".is-held").forEach((button) => button.classList.remove("is-held"));
  if (isOnlineGuest()) sendOnline({ type: "keys-reset" });
}

function press(code) {
  if (input.has(code)) return;
  pressed.add(code);
  input.add(code);
  let dashed = false;
  if (movementKeys.has(code)) {
    const now = performance.now();
    if (now - (lastDirectionTap.get(code) ?? -Infinity) <= 265) {
      dashRequests.add(code);
      dashed = true;
      lastDirectionTap.delete(code);
    } else lastDirectionTap.set(code, now);
  }
  onlineInputChange(code, true, dashed);
}

function release(code) {
  if (input.delete(code)) onlineInputChange(code, false);
}

const gameKeys = new Set(keysets.flatMap(({ codes }) => codes));
window.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (screenView === "menu" || selection.open) return;
  if (state === "fatality" && event.code === "Escape") {
    event.preventDefault();
    if (!event.repeat) finishFatality();
    return;
  }
  if (event.code === "Enter" && !ui.overlay.hidden && document.activeElement?.tagName !== "BUTTON") {
    event.preventDefault();
    if (!event.repeat) startFight();
  }
  if (event.code === "Escape" && (state === "fight" || state === "paused")) {
    event.preventDefault();
    if (!event.repeat) togglePause();
  }
  if (state === "fight" && (squad ? squadGameKeys : gameKeys).has(event.code)) {
    event.preventDefault();
    if (!event.repeat) press(event.code);
  }
});
window.addEventListener("keyup", (event) => release(event.code));
window.addEventListener("blur", () => {
  if (!touchInput) clearKeys();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) return;
  clearKeys();
  if (!isOnlineGuest() && state === "fight") {
    togglePause();
    if (mode === "online") sendOnlineSnapshot(performance.now(), true);
  }
});

for (const button of document.querySelectorAll("[data-mode]")) {
  button.addEventListener("click", () => {
    if (mode === button.dataset.mode && !squad) return;
    mode = button.dataset.mode;
    squad = null;
    ready();
  });
}
ui.start.addEventListener("click", startFight);
ui["skip-fatality"].addEventListener("click", finishFatality);
ui["match-choose"].addEventListener("click", () => {
  if (mode === "online") {
    if (squad) squadBackToLobby();
    else requestOnlineRedraft();
  } else byId("choose").click();
});
ui.pause.addEventListener("click", () => {
  togglePause();
  ui.pause.blur();
});
keysets.forEach((_, side) => {
  const pad = document.createElement("div");
  pad.className = "touch-pad";
  pad.setAttribute("role", "group");
  pad.dataset.player = "Игрок " + (side + 1);
  pad.setAttribute("aria-label", pad.dataset.player);
  const movement = document.createElement("div");
  const attacks = document.createElement("div");
  movement.className = "touch-movement";
  attacks.className = "touch-attacks";
  [...touchLabels, "Вглубь", "Ближе"].forEach((label, index) => {
    if (!arenaPropsEnabled && index === 9) return;
    const button = document.createElement("button");
    const code = () => (squad ? squadKeysets : keysets)[side].codes[index];
    button.type = "button";
    button.textContent = label;
    if (index >= 10) button.className = "touch-depth";
    if (index < 2) button.setAttribute("aria-label", index === 0 ? "Влево" : "Вправо");
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (state !== "fight" || event.button !== 0 || (index >= 10 && !squad)) return;
      button.setPointerCapture(event.pointerId);
      touchPointers.set(event.pointerId, code());
      button.classList.add("is-held");
      press(code());
    });
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(event, ({ pointerId }) => {
        const held = touchPointers.get(pointerId);
        if (!touchPointers.delete(pointerId) || [...touchPointers.values()].includes(held)) return;
        release(held);
        button.classList.remove("is-held");
      });
    }
    (index < 4 || index >= 10 ? movement : attacks).append(button);
  });
  pad.append(movement, attacks);
  ui.touch.append(pad);
});
function syncTouchControls() {
  ui.touch.hidden = !touchInput || (state !== "fight" && state !== "paused");
  ui.touch.classList.toggle("squad-touch", Boolean(squad));
  ui.touch.lastElementChild.hidden = mode !== "local";
  const firstPad = ui.touch.firstElementChild;
  firstPad.dataset.player = isOnlineGuest() ? "Игрок 2" : "Игрок 1";
  firstPad.setAttribute("aria-label", firstPad.dataset.player);
}

function enableTouchControls() {
  if (touchInput) return;
  touchInput = true;
  document.documentElement.classList.add("touch-input");
  syncTouchControls();
}

touchDevice.addEventListener("change", ({ matches }) => { if (matches) enableTouchControls(); });
document.addEventListener("pointerdown", (event) => { if (event.pointerType === "touch") enableTouchControls(); });

ready();
initSelection();
initOnline();
initSquadOnline();
initMenu();
let previousTime = performance.now();
function frame(timestamp) {
  const dt = clamp((timestamp - previousTime) / 1000, 0, .04);
  previousTime = timestamp;
  if (!isOnlineGuest()) {
    if (state !== "paused" && state !== "slot") clock += dt;
    updateGame(dt);
    if (state === "roundEnd" || state === "matchEnd" || state === "kings") {
      for (const actor of team) if (actor.dimas?.phase === "fallen") updateDimas(actor, dt);
    }
    if (state === "fatality" && !document.hidden && !selection.open) updateFatality(dt);
    if (!document.hidden && !selection.open) {
      if (state === "slot") updateSlot(dt);
      if (defeat) updateDefeat(dt);
      if (state === "victory") updateVictory(dt);
    }
    onlineRemote.pressed.clear();
    onlineRemote.dash.clear();
    clearSquadRemoteTaps();
    animateEffects(dt);
    sendOnlineSnapshot(timestamp);
  }
  updateCamera(dt);
  pressed.clear();
  dashRequests.clear();
  drawScene();
  updateArenaPropHint();
  animateMenuTitle(timestamp);
  updateGameMusic();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
