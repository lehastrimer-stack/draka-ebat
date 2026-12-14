"use strict";

const artemFinisher = { rockets: [.96, 1.33, 1.71], tank: 3.02, bomb: 4.55, end: 5.68 };
const artemLauncher = new Image();
artemLauncher.src = "assets/artem-fatality.png";
const artemTank = new Image();
artemTank.src = "assets/artem-tank.png";
const oneCScale = 2.45;

function castArtemMove(actor, target, { move, face }) {
  if (move.kind === "carbonara") {
    const hp = Math.min(20, 100 - actor.life);
    actor.life += hp;
    if (hp > 0) say(actor, "+" + Math.ceil(hp) + " HP");
    for (const color of ["#f3d991", "#fff1bd", "#afc071"]) burst(actor.x + face * 48, ground - actor.y - 197, color, 12, 180);
    arcadeVocal([277, 173, 303, 221], .086);
    return true;
  }
  if (move.kind !== "one-c") return false;
  tone(632, 632, .15, "square", .055);
  tone(796, 526, .22, "square", .04, .13);
  const x = clamp(target.x, actor.x - move.range, actor.x + move.range);
  effects.push({ kind: "one-c-drop", x, y: ground - 153, face: 1, duration: .66, life: .66, actor, target, move, struck: false });
  return true;
}

function updateArtemStrikes(dt) {
  for (const strike of effects) {
    if (strike.kind !== "one-c-drop" || strike.struck || strike.life - dt > .32) continue;
    strike.struck = true;
    const { actor, target, move, x } = strike;
    if (target.life > 0 && Math.abs(target.x - x) <= fighters[target.id].hurtWidth + 65) {
      applyHit(actor, target, move, Math.sign(target.x - actor.x) || actor.face);
    }
    burst(x, strike.y, "#ffe76e", 30, 430);
    burst(x, strike.y, "#f1484c", 14, 271);
    shake = Math.max(shake, 16);
    tone(230, 32, .22, "triangle", .18);
  }
}

function drawOneC(x, y, t) {
  const descent = Math.min(1, t / .52);
  const impact = progress(t, .52, 1);
  ctx.save();
  ctx.translate(x, y - (1 - descent ** 2) * 720);
  ctx.scale(oneCScale, oneCScale);
  ctx.globalAlpha = 1 - impact;
  if (impact) ctx.scale(1 + .21 * impact, 1 - .21 * impact);
  ctx.fillStyle = "#ffda5935";
  ctx.fillRect(-94, -92, 188, 184);
  polygon("#ad6036", [-62, -49, -42, -67, 45, -67, 68, -46, 68, 46, 47, 66, -46, 66, -68, 44]);
  polygon("#ffe65e", [-58, -45, -39, -61, 43, -61, 61, -42, 61, 43, 42, 59, -42, 59, -61, 41]);
  ctx.fillStyle = "#fff4a8";
  ctx.fillRect(-38, -57, 78, 6);
  ctx.fillStyle = "#bd293c";
  ctx.textAlign = "center";
  ctx.font = '44px "Squad Pixel OT", monospace';
  ctx.fillText("1С", 2, 22);
  ctx.restore();
}

function artemFinisherLayout({ x, y, before, beforeY }) {
  const { t, face } = fatality;
  const hit = smooth(progress(t, artemFinisher.rockets[0] + .24, artemFinisher.bomb));
  return {
    x, y, targetX: clamp(before + face * hit * 139, wall, arenaWidth - wall), targetY: beforeY,
    size: t < artemFinisher.bomb ? 1 : 0, targetTall: 1 - .30 * hit, tilt: .32 * hit,
  };
}

function artemImpactTimes() {
  return [...artemFinisher.rockets.map((time) => time + .24), artemFinisher.tank + .17, artemFinisher.bomb];
}

function cueArtemFatality(crossed, { x, targetX }) {
  for (const launch of artemFinisher.rockets) {
    if (crossed(launch)) {
      tone(535, 131, .18, "sawtooth", .10);
      burst(x + fatality.face * 94, ground - 184, "#ffee8a", 16, 235);
    }
  }
  if (crossed(artemFinisher.tank)) {
    shake = Math.max(shake, 20);
    tone(94, 29, .33, "triangle", .22);
    noiseHit(.18, .16, 410);
  }
  if (crossed(3.43)) tone(77, 302, .86, "triangle", .075);
  artemImpactTimes().forEach((time, index) => {
    if (!crossed(time)) return;
    const big = index === 4;
    for (const color of ["#ff8059", "#ffcb5c", "#e7bbab", "#8d7172"]) {
      burst(targetX, ground - 100, color, big ? 27 : 14, big ? 590 : 365);
    }
    shake = big ? 30 : 19;
    tone(123 - index * 10, 28, big ? .40 : .25, "triangle", .24);
    tone(281, 71, .17, "sawtooth", .08);
    noiseHit(.18, .16, 410);
  });
}

function drawArtemTank(t, face, targetX) {
  if (!artemTank.complete || !artemTank.naturalWidth) return;
  const fire = artemFinisher.tank;
  const height = 275;
  const width = height * artemTank.naturalWidth / artemTank.naturalHeight;
  const edge = camera.x - face * viewWidth / (2 * camera.zoom);
  const advance = smooth(progress(t, 2.06, fire - .10));
  const withdraw = smooth(progress(t, fire + .32, 4.12));
  const recoil = Math.max(0, 1 - (t - fire) / .16) * (t >= fire ? 25 : 0);
  const x = edge - face * (width * .71 * (1 - advance + withdraw) + recoil);
  paintFinisherSprite(artemTank, artemTank, { x, y: ground + 5, face, height, anchor: .36 });
  const age = t - fire;
  if (age < 0 || age > .17) return;
  const muzzleX = x + face * width * .635;
  const muzzleY = ground + 5 - height * .625;
  const flash = 1 - age / .17;
  glint(muzzleX, muzzleY, 102 * flash, "#ffb04e");
  glint(muzzleX, muzzleY, 62 * flash, "#fff4bc");
  const shotX = mix(muzzleX, targetX, age / .17);
  const shotY = mix(muzzleY, ground - 100, age / .17);
  polygon("#fff1a7", [shotX, shotY, shotX - face * 42, shotY - 7, shotX - face * 73, shotY, shotX - face * 42, shotY + 7]);
}

function drawArtemPlane(x, y, face) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  polygon("#322439", [-113, 2, -140, -37, -105, -37, -69, -11, 42, -15, 105, -7, 126, 4, 101, 19, -79, 19]);
  polygon("#9a9bb5", [-111, 3, -126, -29, -106, -29, -70, -5, 65, -12, 109, 1, 119, 8, 94, 13, -74, 13]);
  polygon("#697996", [-16, 4, 43, 4, 17, 40, -37, 40]);
  ctx.fillStyle = "#a4e2eb"; ctx.fillRect(58, -5, 28, 8);
  ctx.restore();
}

function drawArtemBlast(x, y, height, age, bomb) {
  const fade = progress(age, bomb ? .43 : .27, bomb ? .86 : .60);
  const grow = smooth(progress(age, 0, .20));
  const cell = bomb ? 22 : 15;
  const columns = bomb ? 12 : 11;
  const rows = Math.ceil((height * .59 + 34) / cell);
  const centerY = y - height * .48;
  const fire = ["#442331", "#812e3b", "#d64835", "#f57c36", "#ffb74b", "#ffe37d", "#fff1c8"];
  const smoke = ["#382032", "#49283a", "#673545", "#884351", "#a55a55", "#bb6d56", "#d28058"];
  ctx.save();
  ctx.translate(Math.round(x / cell) * cell, Math.round(centerY / cell) * cell);
  ctx.scale(1 + .25 * grow, 1 + .16 * grow);
  ctx.globalAlpha = 1 - fade;
  for (let row = -rows; row <= rows; row++) {
    for (let col = -columns; col <= columns; col++) {
      const noise = ((col + 17) * 47 + (row + 17) * 71 + col * row * 13 + 1907) % 17 / 17;
      const edge = Math.hypot(col / (columns - 1), row / rows);
      if (edge > 1 + .20 * noise) continue;
      const heat = clamp(Math.floor((1.12 - edge) * 6 + noise * 2 - grow), 0, fire.length - 1);
      ctx.fillStyle = age > .22 + noise * .20 ? smoke[heat] : fire[heat];
      ctx.fillRect(col * cell, row * cell, cell, cell);
    }
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const distance = 1 / Math.hypot(dx / columns, dy / rows) + grow * (2 + i % 4);
    const px = Math.round(dx * distance) * cell;
    const py = Math.round(dy * distance) * cell;
    ctx.fillStyle = (age < .31 ? fire : smoke)[2 + i % 4];
    ctx.fillRect(px, py, cell * (1 + i % 2), cell);
  }
  ctx.restore();
}

function drawArtemFatality({ x, y, targetX }) {
  const { t, face } = fatality;
  const { rockets, bomb } = artemFinisher;
  if (t >= 2.06 && t < 4.12) drawArtemTank(t, face, targetX);
  if (t >= 3.42 && t < 5.13) {
    const flight = progress(t, 3.42, 5.13);
    drawArtemPlane(targetX + face * mix(-780, 727, flight), -75 + Math.sin(flight * 3) * 86, face);
  }
  if (fatality.victoryTime == null) {
    const aiming = t >= .62 && t <= 2.12;
    finisherShadow(x, 104);
    paintFinisherSprite(aiming ? artemLauncher : sprites[5], sprites[5], {
      x, y, face, height: fighters[5].height, anchor: aiming ? .44 : .50,
    });
  }
  for (const launch of rockets) {
    const age = t - launch;
    if (age < 0 || age > .24) continue;
    const px = mix(x + face * 104, targetX, age / .24);
    const py = y - 193 + age * 250;
    polygon("#fff2a1", [px, py, px - face * 28, py - 12, px - face * 83, py + 1, px - face * 27, py + 12]);
  }
  if (t >= 4.06 && t < bomb) {
    const drop = progress(t, 4.06, bomb);
    const bx = targetX - face * (1 - drop) * 195;
    const by = mix(-24, ground - 112, drop ** 1.8);
    ctx.fillStyle = "#3e354e"; ctx.fillRect(bx - 11, by - 23, 22, 38);
    ctx.fillStyle = "#ed8b72"; ctx.fillRect(bx - 11, by + 7, 22, 6);
  }
  if (t > bomb) {
    ctx.fillStyle = "#241f31";
    for (let i = 0; i < 9; i++) ctx.fillRect(targetX + (i - 4) * 18, ground + (i * 13) % 17, 22, 5);
  }
  artemImpactTimes().forEach((time, index) => {
    const age = t - time;
    if (age < 0 || age >= (index === 4 ? .86 : .60)) return;
    drawArtemBlast(targetX, ground, fighters[fatality.loser].height, age, index === 4);
  });
}
