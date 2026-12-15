"use strict";

const windSprites = ["charge", "blow"].map((pose) => {
  const image = new Image();
  image.src = "assets/bashik-fatality-" + pose + ".png";
  return image;
});
const gulpSprites = ["goshan-fatality-gulp", "goshan-fatality-balloon"].map((name) => {
  const image = new Image();
  image.src = "assets/" + name + ".png";
  return image;
});
const windFinisher = { charge: .14, blow: .46, morph: .70, assembled: 1.31, launch: 1.87, slam: 2.79, stop: 3.44, end: 5.02 };
const gulpFinisher = { bite: .83, swallow: 1.57, blast: 3.36, spit: 3.49, end: 5.38 };
const mix = (from, to, p) => from + (to - from) * p;
const progress = (t, from, to) => clamp((t - from) / (to - from), 0, 1);
const smooth = (p) => p * p * (3 - 2 * p);
let fatality = null;

function startFatality(winner) {
  const attacker = team[winner];
  const victim = team[1 - winner];
  const hero = attacker.id;
  let face = victim.x >= attacker.x ? 1 : -1;
  const distanceToWall = face > 0 ? arenaWidth - wall - attacker.x : attacker.x - wall;
  if (distanceToWall < (hero === 0 ? 340 : hero === 2 ? 675 : 255)) face *= -1;
  const wallX = face > 0 ? arenaWidth - 68 : 68;
  const readyX = hero === 0
    ? wallX - face * Math.max((wallX - attacker.x) * face, 425)
    : clamp(attacker.x, wall + 113, arenaWidth - wall - 113);
  fatality = {
    winner, hero, loser: victim.id, face, wallX, readyX, t: 0,
    attackerX: attacker.x, attackerY: attacker.y, victimX: victim.x, victimY: victim.y,
    duration: [windFinisher.end, gulpFinisher.end, taxiFinisher.end, bagFinisher.end, burgerFinisher.end, artemFinisher.end, lekhaFinish.end, alexnetFinisher.end, vanekFinisher.end, duoFinish.end][hero],
  };
  if (hero === 6) {
    const space = lekhaFinish.distance + 155;
    fatality.readyX = clamp(attacker.x, face > 0 ? 295 : space, arenaWidth - (face > 0 ? space : 295));
  }
  if (hero === 9) {
    fatality.solo = attacker.dimasHits >= 6;
    if (fatality.solo) fatality.duration = duoFinish.soloEnd;
    fatality.readyX = clamp(attacker.x, wall + (face > 0 ? 110 : 450), arenaWidth - wall - (face > 0 ? 450 : 110));
  }
  if (hero === 2) fatality.taxiCrash = Math.random() < .25;
  state = "fatality";
  effects = [];
  particles = [];
  shake = 0;
  clearKeys();
  ui.overlay.hidden = true;
  ui["fight-call"].textContent = "ФАТАЛИТИ";
  syncControls();
  tone(128, 62, .60, "triangle", .17);
  tone(185, 74, .40, "square", .035, .08);
}

function finishFatality(celebrate = false) {
  if (isOnlineGuest()) {
    sendOnline({ type: "command", command: "skip" });
    return;
  }
  if (state !== "fatality") return;
  fatality.t = fatality.duration;
  shake = 0;
  particles = [];
  ui["fight-call"].textContent = "";
  if (celebrate === true && victoryLengths[fatality.hero]) {
    fatality.victoryTime = 0;
    state = "victory";
    syncControls();
  } else showMatchEnd();
}

function showMatchEnd() {
  state = "matchEnd";
  const winner = fighters[fatality.hero].name.toUpperCase();
  showOverlay("ФАТАЛИТИ", winner + " ПОБЕДИЛ", "Реванш");
  syncControls();
}

function finisherLayout() {
  const { t, readyX, wallX, attackerX, attackerY, victimX, victimY, hero, face } = fatality;
  const approach = smooth(progress(t, 0, .66));
  const x = mix(attackerX, readyX, approach);
  const y = ground - attackerY * (1 - approach);
  if (hero === 2 && !fatality.taxiCrash) return taxiDepartureLayout(x, y, victimX, mix(ground - victimY, ground, approach));
  const waitingX = clamp(readyX + face * [245, 230, 465, 325, 280, 365, lekhaFinish.distance, 330, 300, 450][hero], wall, arenaWidth - wall);
  const before = mix(victimX, waitingX, approach);
  const beforeY = ground - victimY * (1 - approach);
  if (hero === 9) return duoFinishLayout(x, y, before, beforeY);
  if (hero === 5) return artemFinisherLayout({ x, y, before, beforeY });
  if (hero === 6 || hero === 7 || hero === 8) return { x, y, targetX: before, targetY: beforeY };
  if (hero >= 2) return rosterFinisherLayout({ x, y, before, beforeY, waitingX, approach });
  if (hero === 0) {
    const fly = progress(t, windFinisher.launch, windFinisher.slam);
    const exitX = wallX - face * 47;
    return {
      x, y, targetX: mix(before, exitX, fly ** 1.62),
      targetY: beforeY - Math.sin(fly * Math.PI * .83) * 102,
      size: t < windFinisher.slam ? 1 : 0,
      tilt: mix(-.30, -.08, approach) + fly * face * .96,
    };
  }
  const gulp = smooth(progress(t, gulpFinisher.bite, gulpFinisher.swallow));
  return {
    x, y, targetX: mix(before, x + face * 55, gulp),
    targetY: mix(beforeY, y - 208, gulp),
    size: 1 - gulp, tilt: mix(-.30, -.09, approach) - gulp * .9,
  };
}

function fatalityFocus() {
  const layout = finisherLayout();
  const { x, y, targetX, targetY } = layout;
  const { face, hero, t, wallX } = fatality;
  if (hero === 2) return taxiFocus(layout);
  if (hero === 6) return [{ x: x - face * 214, y: 0 }, { x: targetX, y: 0 }];
  if (hero === 8) {
    const focus = vanekFatalityFocus(layout);
    if (focus) return focus;
  }
  let focusX = targetX;
  if (hero === 0 && t >= windFinisher.slam) focusX = wallX;
  if (hero === 1 && t >= gulpFinisher.swallow) {
    focusX = x + face * mix(88, 257, progress(t, gulpFinisher.spit, gulpFinisher.spit + .98));
  }
  return [
    { x: clamp(x, wall, arenaWidth - wall), y: hero === 4 ? 0 : ground - y },
    { x: clamp(focusX, wall, arenaWidth - wall), y: hero === 0 ? (ground - targetY) * .43 : 0 },
  ];
}

function updateFatality(dt) {
  const previous = fatality.t;
  const t = fatality.t = Math.min(fatality.duration, previous + dt);
  const crossed = (cue) => previous < cue && t >= cue;
  if (crossed(.92)) ui["fight-call"].textContent = "";
  const layout = finisherLayout();
  const { x, y } = layout;
  if (fatality.hero === 9) cueDuoFinish(crossed, layout);
  else if (fatality.hero === 8) cueVanekFatality(crossed, layout);
  else if (fatality.hero === 7) cueAlexnetFatality(crossed, layout);
  else if (fatality.hero === 6) cueLekhaFinish(crossed, layout);
  else if (fatality.hero === 5) cueArtemFatality(crossed, layout);
  else if (fatality.hero >= 2) cueRosterFatality(crossed, layout);
  else if (fatality.hero === 0) {
    if (crossed(windFinisher.morph)) {
      tone(371, 580, .17, "square", .055);
      tone(790, 147, .26, "triangle", .11, .13);
    }
    if (crossed(windFinisher.assembled - .17)) tone(49, 176, 1.13, "sawtooth", .09);
    if (crossed(windFinisher.launch)) {
      tone(235, 39, .87, "sawtooth", .10);
      tone(116, 53, .74, "triangle", .15);
      shake = 7;
    }
    if (crossed(windFinisher.slam)) {
      shake = 17;
      burst(fatality.wallX - fatality.face * 33, ground - 114, "#e74b57", 43, 510);
      burst(fatality.wallX - fatality.face * 40, ground - 106, "#ffadb2", 19, 360);
      tone(82, 32, .36, "triangle", .21);
      tone(430, 67, .30, "square", .048, .035);
    }
    if (crossed(windFinisher.stop)) tone(133, 34, .70, "sawtooth", .07);
  } else {
    if (crossed(gulpFinisher.bite)) tone(425, 126, .47, "triangle", .10);
    if (crossed(gulpFinisher.swallow)) {
      tone(166, 57, .26, "triangle", .17);
      tone(80, 207, .89, "sine", .055, .15);
      shake = 5;
    }
    if (crossed(gulpFinisher.blast)) {
      for (let i = 0; i < 5; i++) tone(70 + 12 * (i % 3), 30 + 7 * i, .26, "sawtooth", .10 - i * .013, i * .084);
      tone(100, 34, .58, "triangle", .18);
      burst(x - fatality.face * 102, y - 85, "#cfcb63", 32, 270);
      shake = 11;
    }
    if (crossed(gulpFinisher.spit + .76)) tone(702, 470, .11, "triangle", .09);
    if (crossed(gulpFinisher.spit + 1.11)) tone(610, 389, .08, "triangle", .05);
  }
  if (t >= fatality.duration) finishFatality(true);
}

function paintFinisherSprite(image, fallback, { x, y, face, height, anchor = .5, stretch = 1, tall = 1, tilt = 0, alpha = 1, pivot = 0 }) {
  const sprite = image?.complete && image.naturalWidth ? image : fallback;
  if (!sprite.complete || !sprite.naturalWidth || height < 1) return;
  const width = height * sprite.naturalWidth / sprite.naturalHeight;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.scale(face, 1);
  if (pivot) ctx.translate(0, -height * pivot);
  ctx.rotate(tilt);
  if (pivot) ctx.translate(0, height * pivot);
  ctx.scale(stretch, tall);
  ctx.drawImage(sprite, -width * anchor, -height, width, height);
  ctx.restore();
}

function finisherShadow(x, radius, alpha = .6) {
  ctx.fillStyle = `rgba(4, 8, 11, ${alpha})`;
  ctx.fillRect(x - radius * .85, ground - 4, radius * 1.7, 19);
  ctx.fillRect(x - radius, ground + 1, radius * 2, 9);
}

function drawWall(x, face) {
  const [shadow, body, rim, seam] = arenas[selectedArena].wall ?? ["#1c2a30", "#34464a", "#69716b", "#59645d"];
  ctx.save();
  ctx.translate(x, ground);
  ctx.scale(face, 1);
  ctx.fillStyle = shadow;
  ctx.fillRect(0, -610, 78, 621);
  ctx.fillStyle = body;
  ctx.fillRect(7, -610, 57, 606);
  ctx.fillStyle = rim;
  ctx.fillRect(0, -610, 7, 611);
  ctx.fillStyle = seam;
  for (let y = -606; y < 0; y += 46) ctx.fillRect(9, y, 55, 5);
  ctx.fillStyle = "#93604c";
  ctx.fillRect(-6, -296, 10, 178);
  ctx.restore();
}

function drawFloorFan(x, y, face, t, reveal) {
  const { morph, launch, stop } = windFinisher;
  const ramp = clamp(t - morph, 0, launch - morph);
  const running = Math.max(0, Math.min(t, stop) - launch);
  const coast = Math.max(0, t - stop);
  const angle = 26 * (ramp ** 2 / (2 * (launch - morph)) + running + .48 * (1 - Math.exp(-coast / .48)));
  const speed = ramp / (launch - morph) * Math.exp(-coast / .48);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.beginPath();
  ctx.rect(-95, -328 * reveal, 190, 328 * reveal + 21);
  ctx.clip();

  // The head and stem share a pedestal. Only the rotor turns inside the fixed grille.
  polygon("#23383d", [-69, 0, -68, -13, -54, -22, -32, -27, 38, -27, 62, -18, 70, -9, 69, 3,
    51, 13, 30, 17, -33, 17, -57, 11]);
  polygon("#829a99", [-63, -8, -49, -19, -22, -24, 35, -24, 57, -16, 65, -7, 62, 3, 42, 12, -32, 13, -55, 6]);
  polygon("#eef5e5", [-61, -9, -48, -18, -20, -23, 32, -23, 54, -15, 62, -8, 52, 0, 29, 6, -30, 6, -51, 0]);
  polygon("#b7cdca", [-42, -13, -19, -20, 32, -20, 47, -12, 31, -8, -23, -8]);
  ctx.fillStyle = "#23363e";
  ctx.fillRect(-18, -239, 29, 228);
  ctx.fillStyle = "#a9bfba";
  ctx.fillRect(-15, -233, 22, 219);
  ctx.fillStyle = "#ebf1df";
  ctx.fillRect(-12, -232, 10, 218);
  ctx.fillStyle = "#f8fff0";
  ctx.fillRect(-11, -157, 3, 143);
  ctx.fillStyle = "#272f33";
  ctx.fillRect(-11, -148, 14, 43);
  ctx.fillStyle = speed > .65 ? "#64fff5" : "#809290";
  ctx.fillRect(-8, -141, 8, 6);
  ctx.fillStyle = "#c9dcd4";
  ctx.fillRect(-8, -129, 8, 3);
  ctx.fillRect(-8, -121, 8, 3);
  ctx.fillRect(-8, -113, 8, 3);

  polygon("#4f696e", [-37, -274, -24, -285, 6, -286, 21, -277, 27, -229, 19, -211,
    -15, -206, -34, -215, -44, -228, -44, -259]);
  polygon("#b6c8bc", [-41, -272, -20, -281, 7, -281, 4, -265, -23, -263, -37, -251]);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#374e53";
    ctx.fillRect(-39 + i * 5, -253, 3, 13);
  }
  ctx.translate(22, -243);
  ctx.scale(.77, 1);
  ctx.beginPath();
  ctx.arc(0, 0, 78, 0, Math.PI * 2);
  ctx.fillStyle = "#26383d";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 69, 0, Math.PI * 2);
  ctx.fillStyle = "#48656a";
  ctx.fill();
  if (speed > .50) {
    ctx.globalAlpha = speed * .30;
    ctx.beginPath();
    ctx.arc(0, 0, 63, 0, Math.PI * 2);
    ctx.fillStyle = "#d5eee0";
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.rotate(angle);
  for (let i = 0; i < 3; i++) {
    ctx.rotate(Math.PI * 2 / 3);
    polygon("#91aba7", [-7, -8, 11, -21, 12, -39, 3, -56, -16, -64, -34, -60, -39, -49, -24, -32, -16, -11]);
    polygon("#daece1", [-10, -12, 6, -27, 6, -40, -2, -54, -16, -59, -33, -56, -28, -50, -13, -47, -3, -31]);
  }
  ctx.restore();
  ctx.strokeStyle = "#c4dfd582";
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const ray = i * Math.PI / 12;
    ctx.moveTo(Math.cos(ray) * 17, Math.sin(ray) * 17);
    ctx.lineTo(Math.cos(ray) * 69, Math.sin(ray) * 69);
  }
  ctx.stroke();
  for (const radius of [34, 51, 63]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 73, 0, Math.PI * 2);
  ctx.lineWidth = 8;
  ctx.strokeStyle = "#e0ead9";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 72, -2.95, -.45);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#ffffed";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = "#d6e5d6";
  ctx.fill();
  ctx.fillStyle = "#3b5358";
  ctx.fillRect(-9, -9, 18, 18);
  ctx.fillStyle = speed > .65 ? "#97fff3" : "#9ab5ad";
  ctx.fillRect(-4, -4, 8, 8);
  ctx.restore();
}

function drawFanTransformation({ x, y }) {
  const { t, face } = fatality;
  const { charge, blow, morph, assembled } = windFinisher;
  const change = smooth(progress(t, morph, assembled));
  finisherShadow(x, mix(90, 72, change));
  if (change < 1) {
    const pose = t >= blow ? windSprites[1] : t >= charge ? windSprites[0] : sprites[0];
    paintFinisherSprite(pose, sprites[0], {
      x, y, face, height: 296, alpha: 1 - change,
      anchor: t >= blow ? .58 : .5,
      stretch: mix(1, .14, change), tall: 1 + .07 * change, tilt: -.04 * change,
    });
  }
  if (change > 0) drawFloorFan(x, y, face, t, change);
  if (change > 0 && change < 1) {
    ctx.save();
    ctx.globalAlpha = Math.sin(Math.PI * change);
    const scanY = y - change * 317;
    ctx.fillStyle = "#9effec";
    ctx.fillRect(x - 49, scanY - 5, 98, 7);
    ctx.fillStyle = "#f2fff4";
    ctx.fillRect(x - 37, scanY - 3, 74, 3);
    for (let i = 0; i < 15; i++) {
      const offset = (i / 15 + change * .42) % 1;
      const direction = i % 2 ? 1 : -1;
      const particleX = x + direction * (18 + offset * 66);
      const particleY = scanY + Math.sin(i * 3) * (21 + offset * 66);
      ctx.fillStyle = i % 3 ? "#78d8cd" : "#ffffed";
      ctx.fillRect(particleX, particleY, 5 + i % 4 * 3, 4);
    }
    glint(x, scanY, 33, "#effff2");
    ctx.restore();
  }
}

function drawWindFinish({ x, y }) {
  const { t, face, wallX } = fatality;
  const { assembled, launch, slam, stop } = windFinisher;
  const grilleX = x + face * 76;
  const grilleY = y - 243;
  ctx.save();
  ctx.translate(grilleX, grilleY);
  ctx.scale(face, 1);
  if (t > assembled && t < launch) {
    const charge = progress(t, assembled, launch);
    for (let i = 0; i < 10; i++) {
      const step = (charge * 2.9 + i * .17) % 1;
      const distance = 152 - step * 131;
      const gy = Math.sin(i * 3 + charge) * distance * .66;
      ctx.globalAlpha = step * .90;
      glint(distance, gy, 6 + step * 7, i % 2 ? "#c7ffff" : colors.cyan);
    }
  }
  if (t >= launch && t < stop + .48) {
    const rush = progress(t, launch, slam);
    const fade = 1 - progress(t, stop - .14, stop + .48);
    const reach = 168 + ((wallX - grilleX) * face - 168) * rush ** 1.25;
    for (let i = 0; i < 7; i++) {
      const band = i - 3;
      const wave = Math.sin(t * 19 + i * 1.7) * 17;
      const span = (110 + rush * 70) * Math.abs(band / 3);
      const tip = reach - i % 3 * 20;
      ctx.globalAlpha = fade * .88;
      polygon(i % 2 ? "#269f9f" : "#286372", [0, band * 5, tip * .27, span * band * .15 + wave,
        tip * .79, span * band * .30 + wave, tip, band * 16 + wave * 2,
        tip - 21, band * 16 + 23 + wave * 2, tip * .68, span * band * .31 + wave + 29, tip * .28, band * 11 + 16]);
      polygon(i % 2 ? "#ecffff" : "#75fff1", [10, band * 7, tip * .33, span * band * .20 + wave,
        tip * .77, span * band * .31 + wave - 5, tip, band * 16 + wave * 2,
        tip * .79, span * band * .31 + wave + 8, tip * .35, band * 10 + 3]);
    }
    for (let i = 0; i < 21; i++) {
      const offset = (i / 21 + t * 1.88) % 1;
      ctx.fillStyle = i % 2 ? "#bdfff7" : "#66e4d7";
      ctx.fillRect(reach * offset, Math.sin(i * 4) * (18 + offset * 122), 14 + (i % 4) * 12, 4);
    }
  }
  ctx.restore();
  if (t >= slam) drawSlime(wallX, face, t - slam);
}

function drawSlime(wallX, face, t) {
  ctx.save();
  ctx.translate(wallX, ground);
  ctx.scale(face, 1);
  const spread = smooth(progress(t, 0, 1.25));
  ctx.scale(.60 + .55 * spread, 1);
  polygon("#592936", [-205, 10, -190, -4, -152, -7, -142, -19, -94, -15, -73, -31, -40, -30, -10, -18, 1, 0,
    -6, 14, -67, 25, -159, 22, -178, 15]);
  polygon("#b6314b", [-185, 6, -150, 2, -142, -10, -91, -6, -72, -22, -36, -22, -9, -9, -16, 5, -63, 18, -153, 17]);
  polygon("#ff8891", [-160, 6, -125, 3, -114, -6, -90, -3, -72, -11, -56, -7, -63, 1, -104, 7, -142, 11]);
  const drip = spread * 56;
  polygon("#862940", [-20, -188, -9, -207, 0, -188, 0, -59 + drip, -9, -47 + drip / 2, -13, -91,
    -30, -78 + drip * .51, -38, -111, -54, -102, -60, -125, -49, -140, -35, -143]);
  polygon("#f16c73", [-27, -177, -18, -168, -13, -137, -20, -123 + drip * .42, -25, -147, -44, -136, -39, -150]);
  for (let i = 0; i < 11; i++) {
    const flight = progress(t, 0, .43 + i * .03);
    const px = -i * (5 + flight * 7) - 13;
    const py = Math.min(-4 - i % 3 * 3, -142 - (i % 4) * 25 * flight + flight ** 2 * (120 + i % 4 * 18));
    ctx.fillStyle = i % 2 ? "#e84b5f" : "#a52e46";
    ctx.fillRect(px, py, 7 + i % 3 * 4, 5 + i % 4 * 2);
  }
  if (t < .27) {
    ctx.globalAlpha = 1 - t / .27;
    glint(-27, -114, 110 + t * 112, "#ffa3a7");
    glint(-27, -114, 53 + t * 86, "#ffd2c9");
  }
  ctx.restore();
}

const boneGlyph = [
  "....ooooo....", "..ooaaaaaoo..", ".oaaawwaaaao.", "oaaawwaaaaaao", "oaadadaaaddao",
  "oaaaddaaaddao", "oaaaaaddaaaao", ".oaaadadaao.", "..oaaaaaao..", "...odadado...",
  "...oaaaaao...", "....ooooo....",
];

function drawGasAndSkull({ x, y }) {
  const { t, face } = fatality;
  const sinceBlast = t - gulpFinisher.blast;
  const elapsed = t - gulpFinisher.spit;
  if (sinceBlast >= 0 && sinceBlast < 1.46) {
    ctx.save();
    ctx.translate(x - face * 99, y - 84);
    ctx.scale(-face, 1);
    for (let i = 0; i < 14; i++) {
      const drift = sinceBlast + i * .029;
      const px = i * 10 + drift * (110 + (i % 4) * 30);
      const py = Math.sin(i * 3.7) * (13 + drift * 35) - drift * 32;
      const r = 17 + (i % 5) * 5 + drift * 30;
      ctx.globalAlpha = .79 * (1 - progress(sinceBlast, .24, 1.46));
      polygon(i % 2 ? "#9a9544" : "#687237", [px - r, py - r * .16, px - r * .65, py - r * .64,
        px, py - r, px + r * .68, py - r * .65, px + r, py, px + r * .66, py + r * .72,
        px, py + r, px - r * .72, py + r * .56]);
      ctx.fillStyle = i % 2 ? "#d9c35a" : "#adb349";
      ctx.fillRect(px - r * .47, py - r * .62, r, r * .29);
      ctx.fillRect(px + r * .40, py - r * .43, r * .20, r * .22);
    }
    ctx.restore();
  }
  if (elapsed < 0) return;
  const flight = progress(elapsed, 0, .76);
  const bounce = progress(elapsed, .76, 1.11);
  const skullX = clamp(x + face * (88 + 125 * flight + 44 * bounce), 62, arenaWidth - 62);
  const skullY = elapsed <= .76
    ? mix(y - 191, ground - 28, flight ** 1.65) - Math.sin(Math.PI * flight) * 21
    : ground - 28 - Math.sin(Math.PI * bounce) * 59;
  finisherShadow(skullX, 15 + flight * 8, .25 + flight * .20);
  ctx.save();
  ctx.translate(skullX, skullY);
  ctx.rotate(face * (flight * Math.PI * 2 + bounce * Math.PI * 2.13));
  pixelGlyph(boneGlyph, { o: "#37302c", a: "#ece2ae", w: "#fff7da", d: "#5b5148" }, -30, -28, 4.8);
  ctx.restore();
}

function drawFatality() {
  const { t, face, hero, loser, wallX } = fatality;
  const layout = finisherLayout();
  if (hero === 9) return drawDuoFatality(layout);
  if (hero === 6) return drawLekhaFinish(layout);
  if (hero === 7) {
    drawAlexnetFatality(layout);
    return;
  }
  if (hero === 8) {
    drawVanekFatality(layout);
    return;
  }
  if (hero === 2 && !fatality.taxiCrash) {
    drawTaxiDeparture(layout);
    return;
  }
  const { x, y, targetX, targetY, size, tilt, targetAlpha, targetTall, targetStretch } = layout;
  if (hero === 0) drawWall(wallX, face);
  if (hero === 4) {
    drawBurgerRain(targetX);
    drawSlamCracks(targetX);
  }
  if (size > 0) {
    finisherShadow(targetX, 89 * size, .53 * size);
    paintFinisherSprite(sprites[loser], sprites[loser], {
      x: targetX, y: targetY, face: -face, height: fighters[loser].height * size, tilt: tilt * -face, alpha: targetAlpha,
      tall: targetTall, stretch: targetStretch,
    });
    if (t < [windFinisher.launch, gulpFinisher.bite, 1.15, 1.28, 1.28, 1.20][hero]) {
      for (let i = 0; i < 3; i++) {
        const angle = t * 8 + i * Math.PI * 2 / 3;
        glint(targetX + Math.cos(angle) * 46, targetY - fighters[loser].height - 13 + Math.sin(angle) * 13, 9, "#ffe48a");
      }
    }
  }
  if (fatality.victoryTime != null) {
    drawVictory(layout);
    return;
  }
  if (hero === 5) {
    drawArtemFatality(layout);
    return;
  }
  if (hero >= 2) {
    drawRosterFatality(layout);
    return;
  }
  if (hero === 0) {
    drawFanTransformation(layout);
    drawWindFinish(layout);
    return;
  }
  const inflation = smooth(progress(t, gulpFinisher.swallow, gulpFinisher.blast - .17));
  const recoil = 1 - smooth(progress(t, gulpFinisher.blast, gulpFinisher.blast + .38));
  const eating = t >= .54 && t < gulpFinisher.swallow;
  const spitting = t >= gulpFinisher.spit && t < gulpFinisher.spit + .29;
  const swelling = !spitting && t >= gulpFinisher.swallow && t < gulpFinisher.blast + .38;
  const swaying = swelling ? inflation * recoil : 0;
  const swing = swaying * Math.sin(t * 11);
  finisherShadow(x, 98 + 40 * swaying);
  const image = eating ? gulpSprites[0] : swelling ? gulpSprites[1] : spitting ? attackSprites[1].burp : sprites[1];
  paintFinisherSprite(image, sprites[1], {
    x: x + face * swing * 11, y: y - 8 * Math.abs(swing), face, height: spitting ? 267 : 286, anchor: spitting ? .54 : eating ? .46 : .5,
    stretch: 1 + .28 * swaying, tall: 1 + .13 * swaying, tilt: .13 * swing,
  });
  drawGasAndSkull(layout);
}
