"use strict";

// Ванек: молочко из сосков, розовый Nemiroff и умные слова, от которых
// соперник зависает. Фаталити: убегает из кадра и возвращается Скромником.
const vanekShotKinds = new Set(["milk", "nemiroff", "words"]);
const vanekMainWords = ["Канцероген", "Эмульсия"];
const vanekRareWords = [
  "Дезоксирибонуклеиновая", "Трансцендентальность", "Экзистенциализм", "Пропиленгликоль",
  "Гидрогенизированный", "Синхрофазотрон", "Метилпарабен", "Глутамат натрия",
];
const vanekFinisher = { flee: .92, gone: 2.05, enter: 2.9, arrive: 3.75, grab: 4.15, rip: 4.75, end: 7.4 };
const vanekRun = 1450;
const vanekPoses = Object.fromEntries(["defeat", "skromnik-shy", "skromnik-rip"].map((pose) => {
  const image = new Image();
  image.src = "assets/vanek-retro-" + pose + ".png?v=24";
  return [pose, image];
}));

function vanekWord() {
  if (Math.random() < .9) return vanekMainWords[Math.floor(Math.random() * vanekMainWords.length)];
  return vanekRareWords[Math.floor(Math.random() * vanekRareWords.length)];
}

function castVanekMove(actor, target, { move, face }) {
  if (!vanekShotKinds.has(move.kind)) return false;
  const [, , dx, dy] = poseDetails[actor.id][move.kind];
  const x = actor.x + dx * face;
  const y = ground - actor.y - dy;
  const add = (data) => projectiles.push({
    actor, target, move, face, x, y, t: 0, life: move.range / data.speed, delay: 0, radius: 16, vy: 0, ...data,
  });
  if (move.kind === "milk") {
    for (let i = 0; i < 5; i++) {
      const nipple = i % 2;
      add({ x: x - face * nipple * 20, startX: x - face * nipple * 20, speed: 1020, delay: i * .065, radius: 15, vy: (i - 2) * 16 });
    }
    say(actor, "МОЛОЧКО!");
    tone(560, 820, .16, "sine", .08);
    noiseHit(.22, .05, 2400);
    burst(x, y, "#fffdf4", 14, 150);
    return true;
  }
  if (move.kind === "nemiroff") {
    const distance = clamp((target.x - actor.x) * face, 36, move.range);
    const launchOffset = Math.min(42, distance * .35);
    const travel = clamp((distance - launchOffset) / 900, .25, .75);
    const center = ground - target.y - fighters[target.id].height * (target.guard ? .54 : .65);
    const vy = (center - y) / travel - projectileGravity * travel / 2;
    add({ x: actor.x + face * launchOffset, speed: (distance - launchOffset) / travel,
      radius: 24, vy, arc: true, life: travel + .04 });
    say(actor, "ЛОВИ НЕМИРОФФ!");
    tone(300, 120, .22, "triangle", .12);
    return true;
  }
  const word = vanekWord();
  // Выпускаем слово на уровне лица соперника, сохраняя высоту прыжка Ванька.
  const wordHeight = Math.min(dy, fighters[target.id].height * .84);
  add({ y: ground - actor.y - wordHeight, speed: 790, radius: 30, word });
  say(actor, word.toUpperCase() + "!");
  arcadeVocal([330, 494, 392, 587], .07);
  return true;
}

function vanekShotLanded(shot, hit, blocked) {
  const { move, x, y, target, actor } = shot;
  if (move.kind === "milk") {
    burst(x, y, "#fffdf4", hit ? 12 : 5, 150);
    return;
  }
  if (move.kind === "nemiroff") {
    burst(x, Math.min(y, ground - 6), "#ff8cc4", 18, 240);
    burst(x, Math.min(y, ground - 6), "#e9f6ff", 14, 320);
    tone(1900, 1200, .09, "square", .05);
    noiseHit(.16, .09, 3800);
    if (hit && !blocked) say(target, "АЙ, СТЕКЛО!");
    return;
  }
  if (!hit) return;
  burst(x, y, "#ffe27a", 16, 210);
  if (blocked) return;
  say(target, "ЧЕГО?..");
  // Пассивка «Весельчак»: оглушив соперника словом, Ванек ржёт и лечится.
  actor.life = Math.min(100, actor.life + 4);
  tone(660, 990, .12, "square", .04, .1);
}

function drawNemiroff(x, y, angle) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1.5, 1.5);
  polygon("#2a1824", [-11, 26, -13, 22, -13, -6, -6, -14, -6, -30, 6, -30, 6, -14, 13, -6, 13, 22, 11, 26]);
  polygon("#ff7ab8", [-9, 22, -9, -4, -3, -11, -3, -26, 3, -26, 3, -11, 9, -4, 9, 22]);
  ctx.fillStyle = "#ffc3e0"; ctx.fillRect(-7, -2, 3, 20);
  ctx.fillStyle = "#f4eee6"; ctx.fillRect(-9, 3, 18, 11);
  ctx.fillStyle = "#c2244f"; ctx.fillRect(-6, 6, 12, 3);
  ctx.fillStyle = "#e6c24e"; ctx.fillRect(-4, -30, 8, 5);
  ctx.restore();
}

function drawVanekShot(shot, t) {
  const { x, y, face, move } = shot;
  if (move.kind === "milk") {
    ctx.fillStyle = "#e4e9f2";
    ctx.fillRect(Math.min(x, x - face * 52), y - 3, 52, 6);
    ctx.fillStyle = "#fffdf6";
    ctx.fillRect(Math.min(x, x - face * 40), y - 2, 40, 4);
    polygon("#fffdf6", [x - face * 8, y - 7, x + face * 9, y - 5, x + face * 13, y, x + face * 9, y + 5, x - face * 8, y + 7]);
    return;
  }
  if (move.kind === "nemiroff") {
    drawNemiroff(x, y, t * 13 * face);
    return;
  }
  ctx.save();
  ctx.font = '22px "Squad Pixel OT", monospace';
  ctx.textAlign = "center";
  const text = shot.word.toUpperCase() + "!";
  const width = ctx.measureText(text).width + 20;
  const wobble = Math.sin(t * 30) * 2;
  ctx.fillStyle = "#291d37";
  ctx.fillRect(x - width / 2 - 3, y - 20 + wobble, width + 6, 38);
  ctx.fillStyle = "#ffe27a";
  ctx.fillRect(x - width / 2, y - 17 + wobble, width, 32);
  ctx.fillStyle = "#291d37";
  ctx.fillText(text, x, y + 7 + wobble);
  ctx.restore();
}

function vanekDefeatPose(t) {
  return { image: vanekPoses.defeat, size: [.37, 199], tilt: t < .25 ? -.2 * (1 - t / .25) : 0 };
}

function vanekFatalityFocus({ x, targetX }) {
  const { t, face } = fatality;
  if (t < vanekFinisher.flee) return null;
  return [{ x: targetX - face * 700, y: 0 }, { x: targetX + face * 280, y: 0 }];
}

function vanekRunnerX(x) {
  const { t, face } = fatality;
  return x - face * vanekRun * progress(t, vanekFinisher.flee, vanekFinisher.gone) ** 1.25;
}

function vanekSkromnikX(x, targetX) {
  const { t, face } = fatality;
  const p = progress(t, vanekFinisher.enter, vanekFinisher.arrive);
  return mix(x - face * vanekRun, targetX - face * 215, 1 - (1 - p) ** 2);
}

function cueVanekFatality(crossed, { x, targetX }) {
  const { flee, gone, enter, arrive, grab, rip } = vanekFinisher;
  const { face } = fatality;
  if (crossed(flee)) {
    tone(420, 880, .22, "square", .05);
    arcadeVocal([523, 659, 784], .06);
  }
  for (let step = flee + .1; step < gone; step += .14) {
    if (crossed(step)) tone(180, 120, .05, "triangle", .06);
  }
  for (let step = enter + .12; step < arrive; step += .22) {
    if (crossed(step)) {
      shake = 5;
      tone(70, 38, .16, "triangle", .16);
      burst(vanekSkromnikX(x, targetX), ground - 6, "#c9bfb3", 7, 140);
    }
  }
  if (crossed(arrive + .05)) arcadeVocal([392, 349, 330], .09);
  if (crossed(grab)) tone(150, 90, .3, "sawtooth", .06);
  if (crossed(rip)) {
    shake = 20;
    const cutY = ground - fighters[fatality.loser].height * .55;
    burst(targetX, cutY, "#d8243c", 46, 520);
    burst(targetX, cutY, "#ff6b7d", 22, 360);
    burst(targetX, cutY - 60, "#8e1022", 18, 300);
    noiseHit(.35, .16, 520);
    tone(95, 30, .5, "sawtooth", .16);
    tone(60, 25, .6, "triangle", .2);
  }
  for (const drip of [5.1, 5.45, 5.85, 6.25]) {
    if (crossed(drip)) burst(targetX + face * Math.sin(drip * 7) * 70, ground - 40, "#c01a33", 9, 160);
  }
  if (crossed(rip + .9)) arcadeVocal([262, 247, 220], .12);
}

function drawTornHalf(image, { x, y, face, height, side, tilt }) {
  if (!image?.complete || !image.naturalWidth) return;
  const width = height * image.naturalWidth / image.naturalHeight;
  const sourceHalf = image.naturalWidth / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.translate(0, -height * .5);
  ctx.rotate(tilt);
  ctx.translate(0, height * .5);
  const left = side < 0;
  ctx.drawImage(image, left ? 0 : sourceHalf, 0, sourceHalf, image.naturalHeight,
    left ? -width / 2 : 0, -height, width / 2, height);
  ctx.fillStyle = "#b5122c";
  for (let i = 0; i < 9; i++) {
    const h = height * .1;
    ctx.fillRect(left ? -6 + (i % 2) * 3 : (i % 2) * 3, -height + i * h * 1.05 + 4, 7, h * .8);
  }
  ctx.restore();
}

function drawVanekFatality(layout) {
  const { x, y, targetX, targetY } = layout;
  const { t, face, loser } = fatality;
  const { flee, gone, enter, arrive, grab, rip } = vanekFinisher;
  const loserHeight = fighters[loser].height;
  const loserImage = sprites[loser];
  if (t < gone) {
    const running = t >= flee;
    const runX = running ? vanekRunnerX(x) : x;
    const frame = running ? locomotion[8][walkCycle[Math.floor(t * 12) % walkCycle.length]] : sprites[8];
    finisherShadow(runX, 70);
    paintFinisherSprite(frame, sprites[8], {
      x: runX, y, face: running ? -face : face, height: fighters[8].height,
      anchor: running ? poseDetails[8]["walk-1"][0] : .5, tilt: running ? .08 : 0,
    });
  }
  if (t >= enter) {
    const sx = vanekSkromnikX(x, targetX);
    const stomp = t < arrive ? Math.abs(Math.sin((t - enter) * 14)) * 9 : 0;
    const ripping = t >= grab;
    finisherShadow(sx, 120);
    paintFinisherSprite(ripping ? vanekPoses["skromnik-rip"] : vanekPoses["skromnik-shy"], sprites[8], {
      x: sx, y: ground - stomp, face, height: 345, stretch: 1.2, tall: ripping && t < rip ? 1 + Math.sin(t * 40) * .01 : 1,
    });
    if (t >= arrive && t < grab) drawAlexnetBubble("Привет… я Скромник", sx - face * 230, ground - 250, "#ffc9d6");
    if (t >= rip + .6) drawAlexnetBubble("ЭМУЛЬСИЯ.", sx - face * 190, ground - 250, "#ffe27a");
  }
  if (t < rip) {
    const shiver = t >= grab ? Math.sin(t * 60) * 3 : 0;
    const lift = t >= grab ? smooth(progress(t, grab, rip)) * 40 : 0;
    finisherShadow(targetX, 80);
    paintFinisherSprite(loserImage, loserImage, {
      x: targetX + shiver, y: targetY - lift, face: -face, height: loserHeight, tilt: lift * .002,
    });
    if (t >= gone - .3 && t < enter + .4) drawAlexnetBubble("Э, куда он?", targetX, targetY - loserHeight - 33, "#ffdbab");
    if (t >= grab) drawAlexnetBubble("ОЙ-ОЙ-ОЙ", targetX, targetY - loserHeight - 33, "#ffdbab");
    return;
  }
  const fly = t - rip;
  const fall = Math.min(fly, .9);
  const landed = fly > .9;
  for (const side of [-1, 1]) {
    const spread = side * face * -1;
    const dx = spread * (landed ? 190 : 210 * fall);
    const lift = landed ? 0 : 40 + 260 * fall - 330 * fall * fall;
    drawTornHalf(loserImage, {
      x: targetX + dx, y: ground - Math.max(0, lift), face: -face, height: loserHeight,
      side, tilt: side * (landed ? 1.45 : fall * 1.6),
    });
  }
  ctx.fillStyle = "#9b1026";
  const pool = Math.min(1, fly / 1.4);
  ctx.fillRect(targetX - 230 * pool, ground - 2, 460 * pool, 9);
  ctx.fillStyle = "#d8243c";
  ctx.fillRect(targetX - 170 * pool, ground, 340 * pool, 4);
}
