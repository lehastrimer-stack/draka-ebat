"use strict";

const artemFinisher = { rockets: [.96, 1.33, 1.71], tank: 3.02, bomb: 4.55, end: 5.68 };
const artemLauncher = new Image();
artemLauncher.src = "assets/artem-fatality.png";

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
  ctx.translate(x, y - (1 - descent ** 2) * 485);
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
  for (const launch of [...artemFinisher.rockets, artemFinisher.tank]) {
    if (crossed(launch)) {
      tone(535, 131, .18, "sawtooth", .10);
      burst(x + fatality.face * 94, ground - 184, "#ffee8a", 16, 235);
    }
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

function drawArtemTank(x, face) {
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(face, 1);
  polygon("#272335", [-141, -6, -158, -26, -151, -61, 135, -61, 155, -33, 142, -6]);
  ctx.fillStyle = "#524e61"; ctx.fillRect(-145, -46, 286, 27);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? "#817984" : "#b3a5a8";
    ctx.fillRect(-132 + i * 28, -40, 19, 16);
  }
  polygon("#515b49", [-151, -53, -127, -88, 98, -88, 148, -71, 148, -53]);
  polygon("#858452", [-102, -85, -55, -121, 51, -121, 91, -87]);
  ctx.fillStyle = "#454535"; ctx.fillRect(40, -109, 145, 15);
  ctx.fillStyle = "#a19a66"; ctx.fillRect(55, -109, 128, 5);
  ctx.fillStyle = "#fff09a"; ctx.fillRect(125, -67, 13, 6);
  ctx.restore();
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

function drawArtemFatality({ x, y, targetX }) {
  const { t, face } = fatality;
  const { rockets, tank, bomb } = artemFinisher;
  if (t <= 2.12) {
    const aiming = t >= .62;
    finisherShadow(x, 104);
    paintFinisherSprite(aiming ? artemLauncher : sprites[5], sprites[5], { x, y, face, height: 287, anchor: aiming ? .44 : .50 });
  }
  if (t >= 2.05) {
    const advance = smooth(progress(t, 2.05, tank));
    const withdraw = progress(t, tank + .28, 4.15);
    if (withdraw < 1) drawArtemTank(x - face * (550 * (1 - advance) + withdraw * 590), face);
  }
  for (const launch of [...rockets, tank]) {
    const age = t - launch;
    if (age < 0 || age > .24) continue;
    const px = mix(x + face * 104, targetX, age / .24);
    const py = y - 193 + age * 250;
    polygon("#fff2a1", [px, py, px - face * 28, py - 12, px - face * 83, py + 1, px - face * 27, py + 12]);
  }
  if (t >= 3.42 && t < 5.13) {
    const flight = progress(t, 3.42, 5.13);
    drawArtemPlane(targetX + face * mix(-780, 727, flight), -75 + Math.sin(flight * 3) * 86, face);
  }
  if (t >= 4.06 && t < bomb) {
    const drop = progress(t, 4.06, bomb);
    const bx = targetX - face * (1 - drop) * 195;
    const by = mix(-24, ground - 112, drop ** 1.8);
    ctx.fillStyle = "#3e354e"; ctx.fillRect(bx - 11, by - 23, 22, 38);
    ctx.fillStyle = "#ed8b72"; ctx.fillRect(bx - 11, by + 7, 22, 6);
  }
  artemImpactTimes().forEach((time, index) => {
    const age = t - time;
    if (age < 0 || age > .78) return;
    const p = age / .78;
    for (let j = 0; j < 12; j++) {
      const angle = j * Math.PI / 6;
      const reach = 25 + p * (index === 4 ? 205 : 125);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      glint(targetX + Math.cos(angle) * reach, ground - 112 + Math.sin(angle) * reach * .79,
        Math.max(4, (index === 4 ? 61 : 37) * (1 - p)), ["#fff4bf", "#ffb453", "#ff615c"][j % 3]);
      ctx.restore();
    }
  });
  if (t > bomb) {
    ctx.fillStyle = "#241f31";
    for (let i = 0; i < 9; i++) ctx.fillRect(targetX + (i - 4) * 18, ground + (i * 13) % 17, 22, 5);
  }
}
