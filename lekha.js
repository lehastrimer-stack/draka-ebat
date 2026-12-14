"use strict";

const lekhaBeatStep = .265;
const lekhaBeatLength = lekhaBeatStep * 8;
const lekhaCloudLength = 10;
const lekhaCloudRadius = 160;
const lekhaBass = [65.4, 65.4, 77.8, 58.3, 65.4, 87.3, 77.8, 58.3];

function castLekhaMove(actor, target, { move, face }) {
  if (move.kind === "beat-salad") {
    actor.y = actor.vy = actor.vx = 0;
    effects.push({ kind: move.kind, x: actor.x, y: ground - 143, face, actor, target, move,
      duration: lekhaBeatLength, life: lekhaBeatLength, pulse: 0, distance: (target.x - actor.x) * face });
    return true;
  }
  if (move.kind === "beryl") {
    const x = actor.x + face * 132;
    const y = ground - actor.y - 138;
    const speed = 1640;
    for (let shot = 0; shot < 5; shot++) {
      const delay = shot * .098;
      projectiles.push({ actor, target, move, face, x, y, startX: actor.x, delay, t: 0, life: arenaWidth / speed,
        radius: 11, speed, vy: 0 });
      effects.push({ kind: "lekha-flash", x, y, face, delay, duration: delay + .09, life: delay + .09 });
      tone(159, 47, .091, "triangle", .13, delay);
      noiseHit(.073, .085, 850, delay);
    }
    return true;
  }
  if (move.kind !== "bigerek") return false;
  const x = clamp(actor.x + face * 180, wall, arenaWidth - wall);
  effects.push({ kind: "bigerek", actor, target, x, y: ground - 84, face, duration: lekhaCloudLength, life: lekhaCloudLength });
  tone(284, 140, .15, "triangle", .09);
  tone(82, 31, .46, "sawtooth", .15, .12);
  burst(x, ground - 88, "#c2e971", 24, 176);
  return true;
}

function insideLekhaCloud(actor) {
  return actor.y < 115 && effects.some((field) => field.kind === "bigerek" && field.target === actor &&
    Math.abs(actor.x - field.x) <= lekhaCloudRadius && field.life > 0);
}

function updateLekhaFields(dt) {
  for (const actor of team) {
    if (actor.life > 0 && insideLekhaCloud(actor)) actor.life = Math.max(0, actor.life - 1.65 * dt);
  }
  for (const field of effects) {
    if (field.kind !== "beat-salad") continue;
    const { actor, target, face, move } = field;
    if (actor.action?.move.kind !== move.kind || actor.life <= 0) {
      field.life = 0;
      continue;
    }
    const distance = (target.x - field.x) * face;
    const boundary = Math.min(field.distance, move.range);
    if (boundary >= 0 && distance < boundary) {
      target.x = clamp(field.x + face * boundary, wall, arenaWidth - wall);
      if (target.vx * face < 0) target.vx = 0;
    }
    field.distance = (target.x - field.x) * face;
    const age = field.duration - field.life;
    if (field.pulse >= lekhaBass.length || age + .001 < field.pulse * lekhaBeatStep) continue;
    const step = field.pulse++;
    const pitch = lekhaBass[step];
    tone(pitch * .5, pitch * .49, .25, "sine", .17);
    tone(pitch, pitch * .96, .24, "triangle", .23);
    tone(pitch * 4, pitch * 3.99, .14, "square", .045);
    if (step % 2 === 0) tone(104, 35, .22, "sine", .22);
    else noiseHit(.10, .12, 1180);
    if (target.life > 0 && field.distance >= 0 && field.distance <= move.range + fighters[target.id].hurtWidth) {
      applyHit(actor, target, move, face);
    }
  }
}

function updateLekhaPassive(actor) {
  if (actor.passive.used || actor.life > 25) return;
  actor.passive.used = true;
  actor.cooldowns.fill(0);
  say(actor, "НА БИС!");
  arcadeVocal([392, 523, 784], .086);
  burst(actor.x, ground - 170, "#dfacff", 26, 192);
}

function drawLekhaEffect({ kind, x, y, face, duration, life, move, delay }) {
  const age = duration - life;
  if (kind === "lekha-flash") {
    if (age >= delay) glint(x, y, 34 * life / .09, "#fff0a1");
    return true;
  }
  if (kind === "beat-salad") {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(face, 1);
    const beat = (age / lekhaBeatStep) % 1;
    for (let i = 0; i < 4; i++) {
      const phase = (beat + i * .25) % 1;
      const u = 115 + phase * (move.range - 115);
      ctx.globalAlpha = (1 - phase) * .78;
      polygon(i % 2 ? "#f6c0ff" : "#af62f3", [u - 20, -86, u + 2, -78, u + 17, -45, u + 21, 29,
        u + 8, 65, u - 18, 83, u - 7, 45, u - 5, -42]);
      ctx.fillStyle = "#ffe2ff";
      ctx.font = '22px "Squad Pixel OT", monospace';
      ctx.fillText(i % 2 ? "♫" : "♪", u - 23, -94 - i % 2 * 22);
    }
    ctx.restore();
    return true;
  }
  if (kind !== "bigerek") return false;
  ctx.save();
  ctx.globalAlpha = .67 * Math.min(1, life / .9);
  const swell = .69 + .31 * progress(age, 0, .35);
  ctx.translate(x, y);
  ctx.scale(swell, swell);
  for (let i = 0; i < 14; i++) {
    const px = (i - 6.5) * 21;
    const py = 30 - 60 * Math.sin(i / 13 * Math.PI) + Math.sin(age * 3 + i) * 11;
    const r = 28 + i % 4 * 5;
    const ink = ["#486b38", "#6e9950", "#89b657", "#a4c65f"][i % 4];
    polygon(ink, [px - r, py + 41, px - r, py, px - r * .60, py, px - r * .60, py - 21,
      px + r * .52, py - 21, px + r * .52, py - 7, px + r, py - 7, px + r, py + 41]);
    ctx.fillStyle = "#c3e683";
    ctx.fillRect(px, py - 31 + Math.sin(age * 6 + i) * 9, 6, 6);
  }
  ctx.restore();
  return true;
}
