"use strict";

const duoFighter = {
  name: "Славян + Димас", asset: "duo-retro", role: "Двое на одного", color: "#ffaf59",
  speed: 249, height: 345, hurtWidth: 75,
  moves: [
    { kind: "rider", name: "Лови Димаса!", desc: "Оглушает на 0,5 с и карабкается по врагу 2 с, нанося урон.", icon: "↗", range: 740, damage: 4, push: 0, stun: .5, wait: .24, duration: .56, cd: 6, color: "#ffd295" },
    { kind: "swing", name: "Удар Димасом", desc: "Размах за ногу. Шестое попадание смертельно для Димаса.", icon: "✦", range: 278, damage: 14, push: 390, wait: .29, duration: .64, cd: 1.8, color: "#ff8669" },
    { kind: "snacks", name: "Газява+Хрумки", desc: "Газировка замедляет. Сухарики ранят только при движении.", icon: "◆", range: 490, damage: 5, push: 0, wait: .25, duration: .62, cd: 8, color: "#ffcd50" },
  ],
};

const duoSheet = new Image();
duoSheet.src = "assets/duo.png?v=4";
const duoWalk = new Image();
duoWalk.src = "assets/duo-walk.png?v=4";
const duoAir = new Image();
duoAir.src = "assets/duo-air.png";
const duoWindup = new Image();
duoWindup.src = "assets/duo-windup.png";
const duoHeight = duoFighter.height + 101;
const swingHeight = Math.round(duoFighter.height * .65);
const snackRadius = 250;

function hasRider(actor) {
  return actor.id === 9 && !dimasBusy(actor) && actor.action?.move.kind !== "swing";
}

function dimasBusy(actor) {
  return actor.id === 9 && (actor.dimas != null || actor.dimasHits >= 6);
}

const dimasFightLines = [
  "а я похож на артемия барышников?",
  "вы видели как я его?",
  "го в тв",
  "че делаешь",
  "МАЛЮЮ БРО",
  "МАЛЮ",
  "ПРИКОЛНА",
  "я ебал чели",
  "АхАахАхааха",
  "Бабка с хлебом",
  "Иба чотко",
  "Ибааааа чоткооо",
  "Клянусь",
  "КЛЯНУСЬ",
  "КЛЯНИСЬ",
];
const dimasSnackLines = ["Сыр кочч", "коч коч", "Газява+хрумки"];

function dimasTalk(actor, kind) {
  const lines = kind === "snacks" ? dimasSnackLines : dimasFightLines;
  say(actor, "Димас: " + lines[Math.floor(Math.random() * lines.length)]);
  actor.babbleDelay = rand(7, 13);
  arcadeVocal([642, 410, rand(720, 880), 505], .075);
}

function castDuo(actor, target, { move, face }) {
  if (actor.id !== 9 || !duoFighter.moves.some(skill => skill.kind === move.kind)) return false;
  dimasTalk(actor, move.kind);
  const ahead = (target.x - actor.x) * face;
  if (move.kind === "swing") {
    tone(196, 60, .2, "triangle", .12);
    if (withinReach(actor, target, move, face)) {
      applyHit(actor, target, move, face);
      actor.dimasHits++;
      burst(target.x, ground - actor.y - swingHeight, "#c9192c", 6 + actor.dimasHits * 3, 195);
      if (actor.dimasHits === 6) {
        actor.dimas = { phase: "fallen", x: target.x, face, t: 0, lane: actor.lane };
        say(actor, "Димас?!");
      }
    }
  } else if (move.kind === "rider") {
    actor.dimas = { phase: "fly", x: actor.x, y: actor.y + duoFighter.height + 16, startY: actor.y, lane: actor.lane, face, t: 0 };
    tone(290, 830, .27, "triangle", .1);
  } else {
    const x = clamp(actor.x + face * clamp(ahead, 50, move.range), wall, arenaWidth - wall);
    actor.snacks = { x, from: actor.x + face * 86, height: actor.y + duoFighter.height + 51, lane: actor.lane, t: -.45, positions: {} };
    tone(780, 170, .44, "triangle", .08);
  }
  return true;
}

function duoEnemy(actor, enemy, lane) {
  return enemy !== actor && enemy.life > 0 && (!squad || (actor.side !== enemy.side && Math.abs(enemy.lane - lane) < squadLaneReach));
}

function insideSnacks(owner, actor) {
  const zone = owner.snacks;
  return zone && zone.t >= 0 && !actor.y && Math.abs(actor.x - zone.x) <= snackRadius &&
    duoEnemy(owner, actor, zone.lane);
}

function inSoda(actor) {
  return team.some(owner => insideSnacks(owner, actor));
}

function updateDimas(owner, dt) {
  const d = owner.dimas;
  if (!d) return;
  d.t += dt;
  if (d.phase === "fallen") {
    if (d.t >= 2) owner.dimas = null;
    return;
  }
  if (d.phase === "fly") {
    d.x += d.face * 1110 * dt;
    // Descend quickly off the shoulders so short opponents can be hit at point-blank range.
    d.y = Math.max(100, d.startY + duoFighter.height + 16 - 278 * d.t - 56 * Math.min(1, d.t / .09));
    const target = team.find(enemy => duoEnemy(owner, enemy, d.lane) &&
      Math.abs(enemy.x - d.x) <= fighters[enemy.id].hurtWidth + 34 &&
      d.y > enemy.y && d.y < enemy.y + fighters[enemy.id].height + 40);
    if (target && !applyHit(owner, target, duoFighter.moves[0], d.face)) {
      Object.assign(d, { phase: "cling", target: target.index, t: 0, ticks: 0 });
    } else if (target || d.t * 1110 >= duoFighter.moves[0].range || d.x <= wall || d.x >= arenaWidth - wall) {
      d.phase = "return";
    }
  } else if (d.phase === "cling") {
    const target = team[d.target];
    d.x = target.x + 54 * Math.sin(d.t * 10);
    d.face = d.x < target.x ? 1 : -1;
    d.lane = target.lane;
    d.y = target.y + fighters[target.id].height * (.44 + .25 * Math.sin(d.t * 8));
    if (target.life > 0 && d.t >= (d.ticks + 1) * .4 && d.ticks < 4) {
      d.ticks++;
      damageFighter(target, 3);
      target.flash = .08;
      burst(d.x, ground - d.y, "#ffd295", 8);
      tone(280, 90, .07, "square", .05);
    }
    if (d.t >= 2 || target.life <= 0) d.phase = "return";
  } else {
    if (d.y > 0) {
      d.y = Math.max(0, d.y - 900 * dt);
      return;
    }
    d.face = owner.x > d.x ? 1 : -1;
    if (squad) d.lane += clamp(owner.lane - d.lane, -dt * 4, dt * 4);
    d.x += clamp(owner.x - d.x, -dt * 640, dt * 640);
    if (Math.abs(owner.x - d.x) < 14 && !d.y && (!squad || Math.abs(owner.lane - d.lane) < .1)) owner.dimas = null;
  }
}

function updateCrumbs(owner, zone, dt) {
  for (const actor of team) {
    const previous = zone.positions[actor.index];
    zone.positions[actor.index] = { x: actor.x, lane: actor.lane };
    if (!previous || !insideSnacks(owner, actor)) continue;
    if (actor.x === previous.x && actor.lane === previous.lane) continue;
    damageFighter(actor, duoFighter.moves[2].damage * dt);
    if (Math.floor(clock * 8) !== Math.floor((clock - dt) * 8)) burst(actor.x, ground, "#ffd160", 4, 90);
  }
}

function updateDuos(dt) {
  for (const owner of team) {
    if (owner.id !== 9) continue;
    updateDimas(owner, dt);
    if (owner.life > 0 && !dimasBusy(owner) && !owner.action && !owner.stun && !owner.hurt) {
      owner.babbleDelay = (owner.babbleDelay ?? rand(4, 9)) - dt;
      if (owner.babbleDelay <= 0 && !owner.lineTime) dimasTalk(owner, "idle");
    }
    const zone = owner.snacks;
    if (!zone) continue;
    zone.t += dt;
    if (zone.t < 0) continue;
    if (zone.t >= 6) {
      owner.snacks = null;
      continue;
    }
    updateCrumbs(owner, zone, dt);
    if (zone.t < dt) {
      burst(zone.x, ground - 5, "#ffb43a", 26, 155);
      noiseHit(.22, .09, 1700);
    }
  }
}

function dimasStage(hits) {
  return hits >= 6 ? 4 : hits === 5 ? 3 : hits >= 3 ? 2 : hits >= 1 ? 1 : 0;
}

// Atlas rectangles. Slavyan frames include the neck anchor, Dimas frames the cheek anchor.
const slavyanFrames = [
  [55,14,191,293,95], [358,12,214,294,104], [673,12,209,294,102], [988,14,208,294,105],
  [24,329,272,294,119], [336,327,270,296,97], [631,332,292,287,125], [949,333,289,289,131],
];
const duoAirFrames = {
  "air-punch": { rect: [12, 61, 400, 338, 215], head: 43 },
  "air-kick": { rect: [463, 27, 416, 385, 103], head: -48 },
};
const dimasFrames = [
  [61,645,190,286,94,77], [319,693,293,145,192,64], [715,638,143,293,59,61], [969,652,235,273,143,72],
  [36,964,232,274,127,73], [331,990,282,241,65,66], [646,964,279,238,184,143], [952,1052,287,130,67,48],
];
const dimasArt = new Map();

// Torso and sleeve anchors rotate independently as Dimas changes pose.
const dimasInjuries = [
  { chest: [92, 130, 0], arm: [36, 143, -.1] },
  { chest: [145, 95, 1.38], arm: [205, 108, -2.45] },
  { chest: [48, 123, .34], arm: [74, 113, -.22] },
  { chest: [114, 132, .32], arm: [58, 139, .53] },
  { chest: [103, 134, .25], arm: [63, 135, .4] },
  { chest: [66, 122, .16], arm: [21, 129, .35] },
  { chest: [140, 153, 1.8], arm: [183, 183, -2.28] },
  { chest: [134, 67, -1.42], arm: [125, 98, -1.7] },
];

const injuryColors = {
  k: "#330f21", d: "#780e26", r: "#c41229", b: "#ff3429", p: "#f45c69",
  h: "#ffa58b", w: "#fff3c8", s: "#d79471", v: "#582342", m: "#984455",
};
const cheekBruise = [
  "..mmvvmm..",
  ".mvvvvvvm.",
  "mvkvvvmrr.",
  ".mmvmm.rbr",
  "....m..dr.",
  ".......dr.",
  "........r.",
];
const bloodStain = [
  "....d..r....",
  "..rdrdd...d.",
  "ddrbrdrddr..",
  ".drrrbrdrdr.",
  "..rdrrddr..d",
  "..d.dr..r...",
  "....db..d...",
  ".....r......",
];
const tornShirt = [
  "...d...k...r..",
  ".rdrkkkdkdd...",
  "..dksswwwwkd..",
  ".dkwwskkkdsdr.",
  ".dkskksswwwwk.",
  "rdkwwwskkkksd.",
  ".rdskkksswwwkd",
  "..dkwwwskkkdr.",
  ".drkkkddkrkd..",
  "drkrrddrrrkkd.",
  ".dkphppkhpprk.",
  "..kprrpkrrhpk.",
  ".rkpkdphppkrk.",
  "..kphkrrrkkpk.",
  "..dkppphppprk.",
  "...rkkrrrkkd..",
  "...d.rkpk..r..",
  ".....dkphprk..",
  "......drrrkd..",
  "......r.k..d..",
];
const brokenSleeve = [
  ".kk..kk.....",
  "kwwkkwwk....",
  "kswwwssk....",
  ".kkwwsk.....",
  "...kwwsk.r..",
  "....kwwsddr.",
  "..drdkwsrddk",
  "...drbrrrkkd",
  "..rkkdrbrdr.",
  "....rdkrd.r.",
  "....d..r....",
];

function stampInjury(pen, pixels, [x, y, angle], size) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  pen.translate(-pixels[0].length * size / 2, -pixels.length * size / 2);
  for (const [row, line] of pixels.entries()) {
    for (let col = 0; col < line.length; col++) {
      const color = injuryColors[line[col]];
      if (!color) continue;
      pen.fillStyle = color;
      pen.fillRect(col * size, row * size, size, size);
    }
  }
  pen.restore();
}

function drawDimasInjuries(pen, frame, stage, cx, cy) {
  const { chest, arm } = dimasInjuries[frame];
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  pen.translate(cx, cy);
  if (frame === 7) pen.rotate(-.94);
  stampInjury(pen, cheekBruise, [4, 5, 0], 3);
  if (stage >= 2) {
    stampInjury(pen, bloodStain, [10, 23, 0], 3);
    if (frame === 7) pen.translate(4, 6);
    pen.rotate(-.27);
    pen.fillStyle = "#5e232b";
    pen.fillRect(-18, -32, 39, 16);
    pen.fillStyle = "#ffebc5";
    pen.fillRect(-16, -30, 35, 12);
    pen.fillStyle = "#bf1c2a";
    pen.fillRect(-5, -30, 12, 12);
    pen.fillRect(7, -25, 4, 5);
  }
  pen.restore();
  pen.save();
  pen.globalCompositeOperation = "source-atop";
  stampInjury(pen, bloodStain, chest, stage === 1 ? 3 : 5);
  if (stage >= 2) stampInjury(pen, bloodStain, arm, 3);
  pen.restore();
  if (stage >= 3) {
    stampInjury(pen, tornShirt, chest, stage === 4 ? 4.5 : 4);
    stampInjury(pen, brokenSleeve, arm, 4);
  }
}

function dimasFrame(frame, stage) {
  const key = frame * 5 + stage;
  if (dimasArt.has(key)) return dimasArt.get(key);
  const [x,y,w,h,cx,cy] = dimasFrames[frame];
  const art = document.createElement("canvas");
  art.width = w;
  art.height = h;
  const pen = art.getContext("2d");
  pen.drawImage(duoSheet, x,y,w,h, 0,0,w,h);
  if (stage) drawDimasInjuries(pen, frame, stage, cx, cy);
  dimasArt.set(key, art);
  return art;
}

// The near leg hangs over the shoulder. The far leg and lap go behind the curls.
function drawSeatedDimas(stage, throwing, phase, foreground, head, height) {
  const sprite = dimasFrame(throwing ? 5 : 0, stage);
  ctx.save();
  ctx.translate(head, -height);
  if (phase != null && !reduceMotion.matches) {
    ctx.translate(2 * Math.sin(phase), 3 * Math.sin(2 * phase - .75));
    ctx.rotate(.045 * Math.sin(phase - .6));
  }
  ctx.translate(height < 260 ? -68 : -80, -101);
  ctx.scale(.68, .68);
  if (foreground) {
    ctx.beginPath();
    ctx.moveTo(0, 154);
    ctx.lineTo(58, 154);
    ctx.lineTo(66, 185);
    ctx.lineTo(46, 217);
    ctx.lineTo(58, 288);
    ctx.lineTo(0, 288);
    ctx.closePath();
    ctx.clip();
  }
  if (throwing) {
    ctx.drawImage(dimasFrame(0, stage), 0, 161, 190, 125, 0, 155, 190, 125);
    ctx.drawImage(sprite, 0, 0, 282, 159, 9, 0, 282, 159);
  } else ctx.drawImage(sprite, 0, 0);
  ctx.restore();
}

function drawDuoWindup(action, stage) {
  const throwing = action.move.kind === "rider";
  const progress = clamp(action.elapsed / action.move.wait, 0, 1);
  const pull = reduceMotion.matches ? 0 : Math.sin(progress * Math.PI / 2);
  ctx.save();
  ctx.scale(.86, .86);
  if (throwing) {
    // Let the palm overlap the shirt while the forearm stays behind Dimas.
    ctx.translate(-210, -421);
    ctx.drawImage(duoWindup, 46, 31, 354, 390, 46, 31, 354, 390);
    ctx.save();
    ctx.translate(96, 54);
    ctx.rotate(-.08 - .14 * pull);
    ctx.drawImage(dimasFrame(1, stage), -96, -81, 200, 99);
    ctx.restore();
    ctx.drawImage(duoWindup, 71, 33, 56, 42, 71, 33, 56, 42);
  } else {
    // Pivot the hanging rider around the ankle inside the rear fist.
    ctx.translate(-652, -421);
    ctx.save();
    ctx.translate(487, 169);
    ctx.rotate(.55 * pull);
    ctx.scale(-1, 1);
    ctx.drawImage(dimasFrame(6, stage), -56, -28, 198, 169);
    ctx.restore();
    ctx.drawImage(duoWindup, 464, 51, 406, 370, 464, 51, 406, 370);
  }
  ctx.restore();
}

function drawDuoBody(actor, pose) {
  const attack = actor.action;
  if (attack && !attack.fired && (attack.move.kind === "rider" || attack.move.kind === "swing") &&
      duoWindup.naturalWidth && !dimasBusy(actor)) {
    drawDuoWindup(attack, dimasStage(actor.dimasHits));
    return;
  }
  const swing = pose === "swing";
  const air = duoAir.naturalWidth && (actor.y > 0 || !attack?.fired) ? duoAirFrames[pose] : null;
  const frame = ({ "walk-1":1, "walk-3":2, block:3, punch:4, "punch-alt":7,
    kick:5, "low-kick":5, rider:6, swing:7 })[pose] ?? 0;
  const walking = actor.walking && !actor.y && pose?.startsWith("walk-") && duoWalk.naturalWidth;
  const phase = walking ? actor.stride * Math.PI * 2 : null;
  const step = Math.floor(actor.stride * 8);
  const [x,y,w,h,neck] = walking
    ? [step % 4 * 288, Math.floor(step / 4) * 304 + 7, 288, 290, 144]
    : air?.rect ?? slavyanFrames[frame];
  const drop = walking && !reduceMotion.matches ? 3 * (1 + Math.sin(2 * phase)) : 0;
  const height = air ? poseDetails[actor.id][pose][1] : pose === "low-kick" ? 245 : duoFighter.height - drop;
  const scale = height / h;
  const head = air?.head ?? (frame >= 6 ? 26 : 0);
  const left = head - neck * scale;
  const stage = dimasStage(actor.dimasHits);
  const throwing = pose === "snacks" && !attack.fired;
  const seated = !swing && !dimasBusy(actor);
  if (seated) drawSeatedDimas(stage, throwing, phase, false, head, height);
  const sheet = walking ? duoWalk : air ? duoAir : duoSheet;
  ctx.drawImage(sheet, x,y,w,h, left,-height,w*scale,height);
  if (dimasBusy(actor)) return;
  if (swing) {
    ctx.save();
    ctx.translate(left + (w - 17) * scale, -swingHeight);
    ctx.rotate(-.8);
    ctx.drawImage(dimasFrame(6, stage), -48,-30,171,146);
    ctx.restore();
    ctx.drawImage(duoSheet, x+w-59,y+66,59,57, left+(w-59)*scale,(-h+66)*scale,59*scale,57*scale);
    return;
  }
  drawSeatedDimas(stage, throwing, phase, true, head, height);
}

function drawDimas(owner) {
  const d = owner.dimas;
  if (!d || !duoSheet.naturalWidth) return;
  ctx.save();
  ctx.translate(d.x, ground - (d.y || 0));
  ctx.scale(d.face, 1);
  const stage = dimasStage(owner.dimasHits);
  if (d.phase === "fallen") {
    ctx.globalAlpha = clamp((2 - d.t) * 2, 0, 1);
    if (d.t >= .4) {
      const spread = Math.min(1, (d.t - .4) * 3);
      ctx.save();
      ctx.scale(spread, 1);
      ctx.fillStyle = "#690e26";
      ctx.fillRect(-82, -6, 142, 8);
      ctx.fillRect(-61, -9, 97, 15);
      ctx.fillRect(65, -5, 9, 4);
      ctx.fillRect(-90, 1, 5, 3);
      ctx.fillStyle = "#b5192a";
      ctx.fillRect(-65, -5, 111, 6);
      ctx.fillRect(-45, 0, 62, 4);
      ctx.fillRect(49, -3, 6, 3);
      ctx.restore();
    }
    ctx.translate(0, -swingHeight * Math.max(0, 1 - (d.t / .4) ** 2));
    ctx.drawImage(dimasFrame(7, stage), -83,-75,166,75);
  } else if (d.phase === "fly") {
    ctx.drawImage(dimasFrame(1, stage), -86,-42,172,84);
  } else if (d.phase === "cling" || d.y > 0) {
    ctx.rotate(Math.sin(d.t * 16) * .32);
    ctx.drawImage(dimasFrame(2, stage), -39,-78,78,156);
  } else {
    ctx.drawImage(dimasFrame(3 + Math.floor(d.t * 10) % 2, stage), -64,-148,128,148);
  }
  ctx.restore();
}

function drawSnacks(zone) {
  ctx.save();
  if (zone.t < 0) {
    const p = 1 + zone.t / .45;
    ctx.translate(zone.from + (zone.x - zone.from) * p, ground - zone.height * (1-p) - 78 * Math.sin(Math.PI*p));
    ctx.rotate(p * 7);
    ctx.fillStyle = "#773b24";
    ctx.fillRect(-27,-15,17,34);
    ctx.fillRect(-23,-24,9,10);
    ctx.fillStyle = "#fb4331";
    ctx.fillRect(-27,-6,17,12);
    ctx.fillRect(4,-17,27,36);
    ctx.fillStyle = "#ffce56";
    ctx.fillRect(8,-7,19,15);
  } else {
    ctx.translate(zone.x, ground);
    ctx.globalAlpha = Math.min(1, 6 - zone.t);
    ctx.fillStyle = "#552819";
    ctx.fillRect(-snackRadius,-7,2 * snackRadius,15);
    ctx.fillRect(-snackRadius + 24,-12,2 * snackRadius - 48,25);
    ctx.fillStyle = "#b65520";
    ctx.fillRect(-snackRadius + 9,-5,2 * snackRadius - 18,10);
    for (let i = 0; i < snackRadius / 5; i++) {
      const x = (i * 73 % (2 * snackRadius - 12)) - snackRadius + 2;
      const y = Math.round(Math.sin(i * 5)*7);
      ctx.fillStyle = "#7b3413";
      ctx.fillRect(x,y,10,7);
      ctx.fillStyle = "#ffd160";
      ctx.fillRect(x,y-2,8,5);
      ctx.fillStyle = "#ffe9ac";
      ctx.fillRect(x,y-2,4,2);
      ctx.fillRect(x, -10 - (clock * 22 + i * 5) % 23, 3,3);
    }
  }
  ctx.restore();
}

function drawDuoLayer(front) {
  for (const actor of team) {
    const item = front ? actor.dimas : actor.snacks;
    if (!item) continue;
    const draw = () => front ? drawDimas(actor) : drawSnacks(item);
    if (squad) onSquadLane(item.x, item.lane, draw);
    else draw();
  }
}
