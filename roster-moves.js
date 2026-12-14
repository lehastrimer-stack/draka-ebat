"use strict";

const extraPoseNames = ["mipsh-retro-slam-down", "abdullin-retro-pounce-air", "mipsh-retro-call", "mipsh-retro-board", "abdullin-retro-open", "abdullin-retro-close", "igor-retro-eat", "alena-retro-shout"];
const extraPoses = Object.fromEntries(extraPoseNames.map((name) => {
  const image = new Image();
  image.src = "assets/" + name + ".png";
  return [name, image];
}));
const lootItems = [
  { name: "Баскетбольный мяч", shape: "ball", color: "#f88b4d" },
  { name: "Огурцы", shape: "jar", color: "#84c854" },
  { name: "Помидоры", shape: "jar", color: "#ee6f59" },
  { name: "Квас", shape: "bottle", color: "#ae5c34" },
  { name: "Чипсы", shape: "bag", color: "#ecca5e" },
  { name: "Смятая банка", shape: "can", color: "#69c8d7" },
  { name: "Носок", shape: "sock", color: "#c7a6df" },
  { name: "Кочан капусты", shape: "cabbage", color: "#a9de77" },
];
let grapple;
let projectiles;
let floorScuffs;
const projectileGravity = 405;

function resetRosterMoves() {
  grapple = null;
  projectiles = [];
  floorScuffs = [];
}

function castRosterMove(actor, target, action) {
  const { move, face } = action;
  switch (move.kind) {
    case "slam":
    case "throw":
    case "hug":
      startGrapple(actor, target, move, face);
      return true;
    case "pounce":
    case "burger":
      actor.action = null;
      actor.vx = 0;
      actor.vy = 0;
      actor.flight = { t: 0, x: actor.x, y: actor.y, face, move };
      tone(120, 395, .23, "triangle", .09);
      burst(actor.x, ground, "#c2a883", 14, 177);
      return true;
    case "belly":
      startBellySlide(actor, target, move, face);
      return true;
    case "rap":
    case "loot":
    case "cream":
      startVolley(actor, target, move, face);
      return true;
    default:
      return false;
  }
}

function startGrapple(actor, target, move, face) {
  if (!withinReach(actor, target, move, face) || Math.max(actor.y, target.y) > 73) return;
  if (target.guard && target.face === -face) {
    applyHit(actor, target, move, face);
    return;
  }
  grapple = { actor, target, move, face, t: 0, x: target.x, y: target.y, tilt: 0 };
  for (const fighter of [actor, target]) {
    fighter.action = null;
    fighter.flight = null;
    fighter.guard = false;
    fighter.walking = fighter.vx = fighter.vy = 0;
  }
  actor.y = 0;
  tone(207, 87, .20, "triangle", .13);
}

function updateGrapple(dt) {
  const grab = grapple;
  const { actor, target, face, move } = grab;
  grab.t += dt;
  const hug = move.kind === "hug";
  const slam = move.kind === "slam";
  const duration = slam ? .97 : hug ? .62 : .71;
  const p = progress(grab.t, 0, duration);
  const approach = smooth(progress(p, 0, .29));
  const distance = slam ? mix(22, 126, progress(p, .63, 1)) : hug ? 83 : mix(86, -143, smooth(p));
  target.x = clamp(mix(grab.x, actor.x + face * distance, approach), wall, arenaWidth - wall);
  if (slam) {
    const lift = smooth(progress(p, 0, .44)) * (1 - smooth(progress(p, .65, 1)));
    target.y = mix(grab.y, 0, approach) + lift * 266;
    grab.tilt = face * 1.36 * lift;
  } else if (hug) {
    target.y = mix(grab.y, 0, approach);
  } else {
    target.y = mix(grab.y, 0, approach) + Math.sin(p * Math.PI) * 211;
    grab.tilt = face * p * Math.PI * 2;
  }
  if (p < 1) return;
  target.y = 0;
  grapple = null;
  applyHit(actor, target, move, move.kind === "throw" ? -face : face);
  if (!hug) {
    floorScuffs.push({ x: target.x, t: slam ? 1.6 : .88, max: slam ? 1.6 : .88 });
    burst(target.x, ground - 8, "#bc9c78", slam ? 38 : 17, slam ? 470 : 250);
    burst(target.x, ground - 14, "#635747", slam ? 22 : 14, slam ? 290 : 180);
    target.vy = slam ? 120 : 218;
    shake = slam ? 16 : 10;
    tone(94, 29, .29, "triangle", .19);
    actor.recovery = slam ? .21 : 0;
    actor.hurt = slam ? .21 : .12;
  } else {
    say(target, "ФУ ПИДОР!");
    arcadeVocal([490, 357, 270, 192], .072);
    tone(510, 210, .24, "triangle", .10);
    burst(target.x - face * 36, ground - 169, move.color, 22, 230);
  }
}

function startBellySlide(actor, target, move, face) {
  const y = ground - actor.y - 143;
  burst(actor.x + face * 105, y, move.color, 19, 250);
  tone(155, 48, .29, "triangle", .18);
  if (!withinReach(actor, target, move, face) || applyHit(actor, target, move, face)) return;
  target.hurt = .82;
  target.slide = { t: 0, x: target.x, y: target.y, to: face > 0 ? arenaWidth - wall : wall, face };
}

function updateBellySlide(actor, dt) {
  const slide = actor.slide;
  slide.t += dt;
  const p = progress(slide.t, 0, .74);
  actor.x = mix(slide.x, slide.to, 1 - (1 - p) ** 2);
  actor.y = slide.y * (1 - p) + Math.sin(p * Math.PI) * 112;
  actor.guard = false;
  actor.vx = 0;
  actor.vy = 0;
  actor.walking = 0;
  if (p < 1) return;
  actor.slide = null;
  burst(actor.x, ground - 42, "#e1b992", 29, 330);
  floorScuffs.push({ x: actor.x, t: 1, max: 1 });
  shake = 10;
  tone(104, 35, .29, "triangle", .14);
}

function updatePounce(actor, target, dt) {
  const flight = actor.flight;
  flight.t += dt;
  if (flight.move.kind === "burger") {
    const p = progress(flight.t, 0, .66);
    actor.x = clamp(flight.x + flight.face * flight.move.range * (1 - (1 - p) ** 1.38), wall, arenaWidth - wall);
    actor.y = flight.y * (1 - p) + Math.sin(p * Math.PI) * 153;
    if (p >= 1) {
      actor.flight = null;
      actor.hurt = .24;
      const gap = Math.abs(actor.x - target.x);
      if (gap < 141 + fighters[target.id].hurtWidth && target.y < 85) {
        applyHit(actor, target, flight.move, target.x < actor.x ? -1 : 1);
      }
      floorScuffs.push({ x: actor.x, t: 1.45, max: 1.45 });
      burst(actor.x, ground - 16, "#d3b289", 44, 394);
      shake = 16;
      tone(111, 34, .37, "triangle", .20);
    }
    return;
  }
  const p = progress(flight.t, 0, .41);
  actor.x = clamp(flight.x + flight.face * flight.move.range * p, wall, arenaWidth - wall);
  actor.y = flight.y * (1 - p) + Math.sin(p * Math.PI) * 109;
  actor.guard = false;
  actor.walking = 0;
  const gap = (target.x - actor.x) * flight.face;
  if (p > .13 && gap > -45 && gap < 92 + fighters[target.id].hurtWidth && Math.abs(actor.y - target.y) < 121) {
    actor.flight = null;
    actor.x = clamp(target.x - flight.face * 104, wall, arenaWidth - wall);
    actor.vy = -118;
    actor.hurt = .24;
    applyHit(actor, target, flight.move, flight.face);
    return;
  }
  if (p >= 1) {
    actor.flight = null;
    actor.hurt = .17;
    burst(actor.x, ground - 4, "#ad9175", 12, 151);
  }
}

function startVolley(actor, target, move, face) {
  const [, , dx, dy] = poseDetails[actor.id][move.kind];
  const x = actor.x + dx * face;
  const y = ground - actor.y - dy;
  const add = (data) => projectiles.push({
    actor, target, move, face, x, y, t: 0, life: move.range / data.speed, ...data,
  });
  if (move.kind === "rap") {
    [246, 349, 440].forEach((_, index) => {
      add({ speed: 1010, delay: index * .13, variant: index, radius: 25, vy: (index - 1) * 45 });
    });
    say(actor, "Йо, бит из подвала — держи удар!");
    rapBeat();
    return;
  }
  if (move.kind === "cream") {
    add({ speed: 896, delay: 0, variant: 0, radius: 36, vy: -24 });
    tone(382, 89, .22, "triangle", .12);
    burst(x, y, "#f7e9d8", 17, 127);
    return;
  }
  const choices = lootItems.filter((item) => item !== actor.lastLoot);
  const item = choices[Math.floor(Math.random() * choices.length)];
  actor.lastLoot = item;
  add({ speed: item.shape === "ball" ? 1140 : 940, delay: 0, variant: 0, radius: 27, vy: -118, item });
  say(actor, item.name + "!");
  tone(255, 108, .22, "triangle", .12);
}

function updateProjectiles(dt) {
  for (const shot of projectiles) {
    const previous = shot.t;
    shot.t += dt;
    const travel = Math.max(0, shot.t - shot.delay);
    if (!travel || shot.expired) continue;
    const delta = Math.min(dt, travel);
    const oldX = previous <= shot.delay ? shot.startX ?? shot.x : shot.x;
    shot.x += shot.face * shot.speed * delta;
    shot.y += shot.vy * delta;
    if (shot.item || shot.arc) shot.vy += projectileGravity * delta;
    const { target } = shot;
    const def = fighters[target.id];
    const feet = ground - target.y;
    const touchesX = Math.min(oldX, shot.x) - shot.radius <= target.x + def.hurtWidth &&
      Math.max(oldX, shot.x) + shot.radius >= target.x - def.hurtWidth;
    const top = feet - def.height * (target.guard ? .80 : .97);
    if (touchesX && shot.y + shot.radius >= top && shot.y - shot.radius <= feet - 25 && target.life > 0) {
      const blocked = applyHit(shot.actor, target, shot.move, shot.face);
      if (shot.move.kind === "rap" && !blocked) {
        burst(target.x, feet - def.height * .83, "#cc435c", 8, 224);
        burst(target.x + shot.face * 22, feet - def.height * .84, "#f56b83", 5, 147);
      }
      if (shot.move.kind === "cream") burst(shot.x, shot.y, "#fff0d3", 15, 135);
      if (shot.move.kind === "beryl") burst(shot.x, shot.y, "#ffd477", 7, 174);
      if (shot.item) burst(shot.x, shot.y, shot.item.color, 14, 194);
      if (vanekShotKinds.has(shot.move.kind)) vanekShotLanded(shot, true, blocked);
      shot.expired = true;
    } else if (travel >= shot.life || shot.x < 0 || shot.x > arenaWidth || shot.y > ground) {
      if (shot.item && previous > shot.delay) burst(shot.x, Math.min(shot.y, ground), shot.item.color, 8, 137);
      if (vanekShotKinds.has(shot.move.kind)) vanekShotLanded(shot, false, false);
      shot.expired = true;
    }
  }
  projectiles = projectiles.filter((shot) => !shot.expired);
  floorScuffs.forEach((dust) => { dust.t -= dt; });
  floorScuffs = floorScuffs.filter((dust) => dust.t > 0);
}

function rosterPose(actor) {
  if (actor.action?.move.kind === "burger" && !actor.action.fired) {
    return { image: extraPoses["igor-retro-eat"], size: [.5, 283] };
  }
  const flightKind = actor.flight?.move.kind;
  if (flightKind === "burger" || flightKind === "chair-ram") return { name: flightKind, image: attackSprites[actor.id][flightKind] };
  if (actor.flight) return { image: extraPoses["abdullin-retro-pounce-air"], size: [.5, 214] };
  if (grapple?.actor === actor) {
    const { kind } = grapple.move;
    if (kind === "slam" && grapple.t > .66) return { image: extraPoses["mipsh-retro-slam-down"], size: [.52, 200] };
    return { name: kind, image: attackSprites[actor.id][kind] };
  }
  if (actor.id === 2 && actor.hurt > 0 && actor.recovery > 0) {
    return { image: extraPoses["mipsh-retro-slam-down"], size: [.52, 200] };
  }
  return null;
}

function drawPhoneLight() {
  ctx.save();
  ctx.globalAlpha = .12 + (1 + Math.sin(clock * 10)) * .037;
  polygon("#8cfffc", [47, -156, 16, -220, -6, -195, 25, -149]);
  ctx.restore();
}

function drawPixelHeart(x, y, color) {
  polygon(color, [x, y + 15, x - 18, y - 3, x - 18, y - 10, x - 12, y - 15, x - 5, y - 15,
    x, y - 9, x + 5, y - 15, x + 12, y - 15, x + 18, y - 10, x + 18, y - 3]);
  ctx.fillStyle = "#ffdae7";
  ctx.fillRect(x - 12, y - 10, 4, 5);
}

function drawLoot(item, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  const { shape, color } = item;
  if (shape === "ball" || shape === "cabbage") {
    polygon("#23202d", [-26, -10, -13, -25, 13, -25, 26, -10, 26, 10, 13, 25, -13, 25, -26, 10]);
    polygon(color, [-22, -9, -10, -21, 10, -21, 22, -9, 22, 9, 10, 21, -10, 21, -22, 9]);
    ctx.strokeStyle = shape === "ball" ? "#673c34" : "#547743";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-20, -8); ctx.lineTo(19, 9);
    ctx.moveTo(6, -21); ctx.quadraticCurveTo(-13, 0, 3, 21);
    ctx.moveTo(-13, -15); ctx.quadraticCurveTo(13, -9, 16, 15);
    ctx.stroke();
  } else if (shape === "bottle") {
    polygon("#281f24", [-15, 24, -18, 18, -18, -8, -8, -17, -8, -29, 8, -29, 8, -17, 18, -8, 18, 18, 15, 24]);
    polygon(color, [-13, 20, -14, -5, -4, -15, -4, -25, 4, -25, 4, -15, 14, -5, 14, 20]);
    ctx.fillStyle = "#ecd79a"; ctx.fillRect(-14, -3, 28, 12);
    ctx.fillStyle = "#ed8e44"; ctx.fillRect(-7, -27, 14, 5);
  } else if (shape === "bag") {
    polygon("#3d2c33", [-20, -24, 21, -24, 17, -17, 22, 22, -21, 22, -16, 16, -17, -17]);
    polygon(color, [-15, -18, 15, -18, 17, 17, -16, 17]);
    ctx.fillStyle = "#a74b43"; ctx.fillRect(-14, -10, 28, 10);
    ctx.fillStyle = "#ffedac"; ctx.fillRect(-8, 3, 15, 8);
  } else if (shape === "sock") {
    polygon("#35303f", [-14, -26, 5, -26, 4, 0, 22, 6, 25, 17, 18, 24, -13, 18, -18, 11]);
    polygon(color, [-10, -22, 1, -22, -1, 3, 18, 9, 20, 16, 15, 19, -10, 14, -13, 10]);
    ctx.fillStyle = "#e7cee7"; ctx.fillRect(-11, -16, 11, 5);
  } else {
    polygon("#233039", [-20, -21, 20, -21, 20, 16, 14, 23, -15, 23, -20, 16]);
    ctx.fillStyle = color; ctx.fillRect(-16, -12, 32, 30);
    ctx.fillStyle = shape === "jar" ? "#ede0a4" : "#b9e8e3"; ctx.fillRect(-17, -19, 34, 7);
    ctx.fillStyle = "#eef0cd"; ctx.fillRect(-12, -9, 4, 20);
    ctx.fillStyle = "#59483f"; ctx.fillRect(2, 1, 10, 8);
  }
  ctx.restore();
}

function drawRosterCombat() {
  for (const scuff of floorScuffs) {
    ctx.save();
    ctx.translate(scuff.x, ground);
    ctx.globalAlpha = Math.min(1, scuff.t / .32);
    polygon("#282426", [-117, 12, -55, 1, -77, -13, -30, -5, -14, -12, 12, -7, 42, -17,
      24, 1, 103, 1, 46, 11, 72, 22, 14, 13, -1, 31, -14, 14, -55, 26, -39, 12]);
    polygon("#e4c089", [-96, 7, -45, 0, -30, 2, -15, -4, 10, 0, 37, -12, 26, 3, 74, 3, 24, 9, 1, 20, -17, 7, -58, 15]);
    ctx.restore();
  }
  for (const shot of projectiles) {
    if (shot.t <= shot.delay) continue;
    const t = shot.t - shot.delay;
    if (shot.item?.arenaKind) {
      drawArenaProp(shot.item.arenaKind, shot.x, shot.y, t * 9 * shot.face);
    } else if (shot.item) {
      drawLoot(shot.item, shot.x, shot.y, t * 10 * shot.face);
    } else if (vanekShotKinds.has(shot.move.kind)) {
      drawVanekShot(shot, t);
    } else if (shot.move.kind === "beryl") {
      ctx.fillStyle = "#ee9958";
      ctx.fillRect(Math.min(shot.x, shot.x - shot.face * 36), shot.y - 2, 36, 4);
      ctx.fillStyle = "#fff3b1";
      ctx.fillRect(shot.x - 6, shot.y - 3, 12, 6);
    } else if (shot.move.kind === "cream") {
      const { x, y, face, radius } = shot;
      polygon("#c4d2e0", [x - face * radius * 2.2, y + 9, x, y - radius * .85,
        x + face * radius, y - 10, x + face * radius, y + 9, x + face * 8, y + radius * .61]);
      polygon("#fff5db", [x - face * radius * 1.5, y + 3, x + face * 4, y - radius * .62,
        x + face * radius, y - 6, x + face * 10, y + 6]);
    } else {
      ctx.save();
      ctx.font = '48px "Squad Pixel OT", "Segoe UI Symbol", sans-serif';
      ctx.textAlign = "center";
      ctx.strokeStyle = "#601c5e";
      ctx.lineWidth = 7;
      ctx.fillStyle = ["#ff88c8", "#ffe4a0", "#bcb5ff"][shot.variant];
      const note = ["♫", "♪", "♬"][shot.variant];
      ctx.strokeText(note, shot.x, shot.y + 16);
      ctx.fillText(note, shot.x, shot.y + 16);
      ctx.fillRect(shot.x - shot.face * 46, shot.y + 9, 23, 4);
      ctx.restore();
    }
  }
  if (grapple?.move.kind === "hug") {
    const { actor, target, t } = grapple;
    const center = (actor.x + target.x) / 2;
    for (let i = 0; i < 7; i++) {
      const drift = (t / .46 + i * .21) % 1;
      drawPixelHeart(center + Math.sin(i * 2.4) * (18 + drift * 78), ground - 152 - drift * 155, i % 2 ? "#f577af" : "#e04d92");
    }
  }
}
