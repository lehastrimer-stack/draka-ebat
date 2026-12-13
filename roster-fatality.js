"use strict";

const taxiFinisher = { arrive: 1.65, board: 2.12, hit: 2.79, exit: 4.54, end: 5.28 };
const bagFinisher = { place: .90, open: 1.39, bones: 3.37, close: 4.16, fall: 6.09, land: 6.66, end: 7.24 };
const inflationFinisher = { start: .68, switchPose: 1.16, press: 2.86, impact: 3.23, end: 5.01 };
const inflatedIgor = new Image();
inflatedIgor.src = "assets/igor-fatality-inflated.png";

function rosterFinisherLayout({ x, y, before, beforeY, waitingX, approach }) {
  const { t, hero, face, wallX } = fatality;
  if (hero === 4) {
    const growth = smooth(progress(t, inflationFinisher.start, inflationFinisher.impact));
    const crushed = smooth(progress(t, inflationFinisher.press, inflationFinisher.impact + .16));
    const wallLimit = wallX - face * mix(51, 14, crushed);
    const width = mix(172, 1320, growth);
    const front = mix(x + face * 86, wallX - face * 4, growth);
    const targetX = growth > 0 ? face * Math.min(wallLimit * face, Math.max(before * face, front * face + 52)) : before;
    return {
      x, y, targetX, targetY: beforeY, size: 1, tilt: face * .069 * (1 - approach),
      targetTall: mix(1, .81, crushed), targetStretch: mix(1, .095, crushed),
      bodyX: front - face * width / 2, width, growth,
    };
  }
  if (hero === 3) {
    const buried = smooth(progress(t, bagFinisher.bones - .40, bagFinisher.bones));
    return { x, y, targetX: before, targetY: beforeY, size: 1 - buried * .08, targetAlpha: 1 - buried, tilt: -.13 * (1 - approach) };
  }
  const { arrive, board, hit, exit } = taxiFinisher;
  const entrance = face > 0 ? -229 : arenaWidth + 229;
  const destination = face > 0 ? arenaWidth + 230 : -230;
  const pickupX = x - face * 47;
  const crashX = waitingX - face * 212;
  const drive = progress(t, board, hit);
  const departure = progress(t, hit, exit);
  const taxiX = t < arrive ? mix(entrance, pickupX, 1 - (1 - progress(t, .47, arrive)) ** 1.48)
    : mix(pickupX, crashX, drive ** 1.5) + (destination - crashX) * departure;
  const knocked = progress(t, hit, hit + .64);
  return {
    x, y, taxiX, crashX,
    targetX: before + face * (knocked * 1680),
    targetY: beforeY - (1 - (1 - knocked) ** 2) * 164,
    size: knocked < 1 ? 1 : 0, tilt: -.14 * (1 - approach) + face * knocked * Math.PI * 2.3,
  };
}

function inflationFocus({ x, y, targetX, growth }) {
  const center = mix((x + targetX) / 2, fatality.wallX - fatality.face * 517, growth);
  return [{ x: center - 244, y: ground - y }, { x: center + 244, y: 0 }];
}

function taxiFocus({ x, y, taxiX, targetX, targetY, crashX }) {
  const { t, face } = fatality;
  const anchor = (position) => clamp(position, wall, arenaWidth - wall);
  if (t <= taxiFinisher.arrive) return [{ x, y: ground - y }, { x: anchor(taxiX), y: 0 }];
  const impactAnchor = crashX + face * 212;
  const aim = t >= taxiFinisher.hit ? impactAnchor : targetX;
  return [{ x: anchor(t >= taxiFinisher.hit ? crashX - face * 125 : taxiX), y: 0 }, { x: anchor(aim), y: (ground - targetY) * .40 }];
}

function cueRosterFatality(crossed, { x, targetX }) {
  if (fatality.hero === 2) {
    if (crossed(.53)) {
      tone(532, 524, .19, "square", .052);
      tone(587, 580, .21, "square", .049, .20);
    }
    if (crossed(.63)) tone(68, 139, .83, "sawtooth", .084);
    if (crossed(taxiFinisher.arrive)) tone(506, 69, .29, "triangle", .12);
    if (crossed(taxiFinisher.board)) tone(51, 184, 1.38, "sawtooth", .10);
    if (crossed(taxiFinisher.hit)) {
      shake = 18;
      burst(targetX, ground - 100, "#ffe88f", 42, 525);
      burst(targetX, ground - 20, "#bfa584", 25, 318);
      tone(82, 27, .32, "triangle", .23);
      tone(270, 69, .45, "square", .055);
    }
  } else if (fatality.hero === 3) {
    if (crossed(bagFinisher.place)) tone(129, 42, .20, "triangle", .13);
    if (crossed(bagFinisher.open)) {
      tone(127, 357, .99, "sawtooth", .060);
      tone(261, 783, .59, "triangle", .08, .10);
    }
    if (crossed(bagFinisher.open + .53)) {
      tone(220, 49, 1.16, "sawtooth", .082);
      tone(93, 34, 1.32, "triangle", .13);
      shake = 10;
    }
    if (crossed(bagFinisher.bones)) {
      burst(targetX, ground - 158, "#ede2af", 30, 294);
      shake = 9;
      tone(306, 73, .37, "triangle", .16);
    }
    if (crossed(bagFinisher.close)) {
      burst(x + fatality.face * 63, ground - 70, "#d08b9e", 13, 146);
      tone(232, 61, .21, "square", .052);
    }
    if (crossed(bagFinisher.land)) {
      burst(clamp(targetX + fatality.face * 216, 50, arenaWidth - 50), ground - 12, "#d5c69d", 18, 123);
      arcadeVocal([323, 191, 263, 138], .073);
      shake = 4;
    }
  } else {
    if (crossed(inflationFinisher.start)) tone(57, 178, 1.09, "triangle", .17);
    if (crossed(inflationFinisher.switchPose)) tone(88, 55, 1.29, "sawtooth", .087);
    if (crossed(inflationFinisher.press)) tone(220, 92, .37, "square", .047);
    if (crossed(inflationFinisher.impact)) {
      burst(fatality.wallX - fatality.face * 27, ground - 169, "#ede5db", 53, 407);
      shake = 19;
      tone(121, 31, .40, "triangle", .24);
      tone(296, 71, .31, "square", .063, .05);
    }
  }
}

function drawTaxi(x, face, moving) {
  const y = ground - 28;
  const tire = (cx) => {
    for (const [radius, color] of [[35, "#171b22"], [22, "#555d63"], [14, "#a9aeab"], [6, "#252932"]]) {
      ctx.beginPath();
      ctx.arc(cx, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
  };
  finisherShadow(x, 191);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.scale(1.34, 1.27);
  if (moving) {
    polygon("#ffee9a27", [161, -44, 356, -91, 356, 5, 159, -24]);
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i % 2 ? "#d095548c" : "#f2cb7870";
      ctx.fillRect(-240 - i * 19 + (fatality.t * 245 + i * 13) % 46, -3 - i * 9, 25 + i * 6, 4);
    }
  }
  polygon("#392f34", [-188, -16, -192, -49, -166, -72, -110, -79, -57, -124, 54, -124, 116, -80,
    167, -74, 190, -49, 194, -2, 166, 9, -165, 9]);
  polygon("#f1ae36", [-183, -29, -179, -50, -158, -65, -105, -70, -53, -116, 51, -116, 111, -71,
    163, -64, 183, -47, 183, -19, 170, -7, -170, -7]);
  polygon("#ffdd6d", [-169, -55, -103, -65, -58, -111, 53, -111, 119, -65, 165, -59, 173, -48,
    103, -53, -133, -46]);
  polygon("#23323d", [-89, -66, -47, -104, -2, -104, -2, -67]);
  polygon("#344958", [8, -104, 49, -104, 98, -68, 8, -68]);
  polygon("#6a8191", [-56, -74, -39, -97, -25, -97, -55, -74]);
  polygon("#7e989d", [12, -95, 29, -96, 58, -72, 39, -72]);
  ctx.fillStyle = "#a76b29"; ctx.fillRect(-157, -28, 328, 10); ctx.fillRect(-3, -64, 4, 38);
  ctx.fillStyle = "#302e33"; ctx.fillRect(22, -58, 18, 5); ctx.fillRect(-61, -58, 17, 5);
  for (let i = 0; i < 15; i++) {
    ctx.fillRect(-106 + i * 14, -43 + (i % 2) * 7, 14, 7);
  }
  ctx.fillStyle = "#fff2af"; ctx.fillRect(165, -51, 20, 13);
  ctx.fillStyle = "#fb6572"; ctx.fillRect(-184, -46, 13, 12);
  ctx.fillStyle = "#2c2d35"; ctx.fillRect(-43, -143, 88, 23);
  ctx.fillStyle = "#f4d45d"; ctx.fillRect(-39, -140, 80, 17);
  ctx.save();
  ctx.scale(face, 1);
  ctx.fillStyle = "#28232b";
  ctx.font = '12px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  ctx.fillText("ТАКСИ", face, -126);
  ctx.restore();
  tire(-110);
  tire(114);
  ctx.restore();
}

function drawTrashStream(bagX, t, face) {
  const phase = t - bagFinisher.open;
  if (phase < 0 || phase > bagFinisher.close - bagFinisher.open + .82) return;
  const launchLimit = bagFinisher.close - bagFinisher.open;
  const newest = Math.floor(Math.min(phase, launchLimit) / .025);
  const oldest = Math.max(0, Math.ceil((phase - .86) / .025));
  for (let i = oldest; i <= newest; i++) {
    const age = phase - i * .025;
    const noise = Math.sin(i * 83.3);
    const px = bagX + face * (26 + age * (382 + 177 * noise));
    const py = ground - 99 - age * (440 + 143 * Math.cos(i * 39)) + age ** 2 * 432;
    ctx.globalAlpha = 1 - progress(age, .62, .86);
    if (i % 3 !== 2) drawLoot(lootItems[(i * 3 + Math.floor(i / 10)) % lootItems.length], px, py, age * 10 + i, .57 + (i % 5) * .094);
    else {
      ctx.fillStyle = i % 2 ? "#f5c295" : "#bca4d4";
      ctx.fillRect(px, py, 11 + i % 7, 6);
      ctx.fillRect(px + 11, py - 4, 6, 7);
    }
  }
  ctx.globalAlpha = 1;
}

function drawTrashWave() {
  if (fatality?.hero !== 3) return;
  const { t, face, readyX } = fatality;
  const { open, close } = bagFinisher;
  if (t <= open + .11 || t >= close + .93) return;
  const surge = smooth(progress(t, open + .11, open + 1.06));
  const retreat = smooth(progress(t, close, close + .93));
  const projected = viewWidth / 2 + (readyX + face * 10 - camera.x) * camera.zoom;
  const origin = face > 0 ? projected : viewWidth - projected;
  const originY = camera.groundY - 99 * camera.zoom;
  const left = mix(origin - 24, -285, surge) + (viewWidth + 465) * retreat;
  const right = mix(origin + 38, viewWidth + 345, surge) + retreat * 240;
  const top = mix(originY - 39, -viewHeight * .74, surge) + retreat * viewHeight * .89;
  const bottom = mix(originY + 42, viewHeight + 124, surge) + retreat * 90;
  const width = Math.max(12, right - left);
  const height = bottom - top;
  ctx.save();
  if (face < 0) {
    ctx.translate(viewWidth, 0);
    ctx.scale(-1, 1);
  }
  const roll = Math.sin(t * 11) * 24 * surge;
  polygon("#392f31", [
    left, top + height * .21, left + width * .13, top + height * .13,
    left + width * .25, top + height * .18, left + width * .40, top + height * .06,
    left + width * .54, top + height * .11, left + width * .67, top + roll,
    left + width * .82, top + height * .08, right - width * .05, top + height * .23,
    right, top + height * .39, right - width * .015, top + height * .69, right - width * .07, bottom,
    left + width * .17, bottom + 21 * surge, left, bottom - 7,
  ]);
  ctx.clip();
  for (let i = 0; i < 9; i++) {
    const level = top + height * (i / 9);
    const crest = height * (.08 + i % 4 * .025);
    polygon(["#58443b", "#674e3d", "#463640", "#53423e"][i % 4], [
      left, level + crest, left + width * .21, level + crest * 1.24, left + width * .48, level - crest * .51,
      left + width * .76, level - crest, right, level + crest * .62,
      right, level + crest * 1.78, left + width * .78, level + crest * .05,
      left + width * .52, level + crest * .61, left + width * .30, level + crest * 1.69, left, level + crest * 1.38,
    ]);
  }
  for (let i = 0; i < 96; i++) {
    const seed = i * .743;
    const x = left + width * ((seed + t * 1.22) % 1);
    const y = top + height * ((i * .414213562) % 1) + Math.cos(i * 5 + t * 8) * 26;
    ctx.fillStyle = ["#9b795a", "#7d6757", "#564443", "#af9277"][i % 4];
    ctx.fillRect(x, y, (9 + i % 7 * 4) * surge, 2 + i % 3);
    if (i % 3 === 0) ctx.fillRect(x + 24 * surge, y + 6, 6 * surge, 4);
  }
  for (let i = 0; i < 234; i++) {
    const layer = (i % 9) / 8;
    const seed = i * .618033988;
    const drift = (seed + t * (.63 + layer * .37)) % 1;
    const x = left + width * drift;
    const y = top + height * ((i * .414213562) % 1) + Math.sin(i * 8.3 + t * 9) * (12 + layer * 24);
    const size = (.23 + .60 * surge) * (.77 + layer * 1.15);
    const extent = 40 * size;
    if (x + extent < 0 || x - extent > viewWidth || y + extent < 0 || y - extent > viewHeight) continue;
    if (i % 5 >= 2) {
      const item = lootItems[(i * 3 + Math.floor(i / 7)) % lootItems.length];
      drawLoot(item, x, y, i * .94 + t * (i % 2 ? 10 : -11), size);
    } else {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + t * .9);
      ctx.scale(size, size);
      polygon(i % 2 ? "#b18463" : "#776d64", [-23, 8, -20, -14, -4, -11, 11, -23, 28, -10, 23, 7, 9, 20, -9, 17]);
      polygon(i % 2 ? "#d1a37a" : "#aaa092", [-18, 3, -15, -9, -4, -6, 11, -18, 22, -9, 10, -5, -2, 8]);
      ctx.restore();
    }
  }
  ctx.restore();
}

function skeletonBone(x1, y1, x2, y2, width) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(Math.atan2(y2 - y1, x2 - x1));
  polygon("#514245", [-5, -width * .71, 8, -width * .83, 16, -width * .47,
    length - 13, -width * .50, length - 4, -width * .84, length + 7, -width * .52,
    length + 7, width * .59, length - 5, width * .80, length - 14, width * .44,
    14, width * .42, 4, width * .74, -5, width * .52]);
  polygon("#d9c99e", [-2, -width * .42, 6, -width * .57, 14, -width * .24,
    length - 12, -width * .26, length - 4, -width * .53, length + 4, -width * .32,
    length + 4, width * .36, length - 4, width * .53, length - 13, width * .21,
    12, width * .25, 4, width * .47, -2, width * .30]);
  ctx.fillStyle = "#f8e7b5";
  ctx.fillRect(6, -width * .39, Math.max(8, length - 14), width * .28);
  ctx.restore();
}

function drawSkeleton(x, height, appearance, fall) {
  finisherShadow(x, 60, .40 * appearance);
  ctx.save();
  ctx.translate(x, ground);
  const fallDirection = x > arenaWidth - 340 ? -1 : x < 340 ? 1 : fatality.face;
  ctx.translate(0, -(fall ** 2) * 17);
  ctx.rotate(fallDirection * fall ** 1.68 * Math.PI * .49);
  ctx.scale(height / 260, height / 260);
  ctx.globalAlpha = appearance;
  skeletonBone(-16, -96, -34, -56, 10);
  skeletonBone(-34, -55, -32, -8, 8);
  skeletonBone(-25, -56, -23, -10, 5);
  skeletonBone(-33, -7, -52, -1, 8);
  skeletonBone(16, -96, 27, -53, 10);
  skeletonBone(27, -53, 43, -9, 8);
  skeletonBone(19, -51, 35, -7, 5);
  skeletonBone(43, -7, 62, -3, 8);
  skeletonBone(-31, -181, -51, -147, 9);
  skeletonBone(-51, -147, -64, -121, 7);
  skeletonBone(-45, -145, -59, -117, 5);
  skeletonBone(31, -181, 47, -143, 9);
  skeletonBone(47, -143, 64, -155, 7);
  skeletonBone(48, -136, 69, -152, 5);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "#cbb990" : "#f2dfb0";
    ctx.fillRect(-70 + i * 4, -118 + i * 2, 3, 11 - i);
    ctx.fillRect(63 + i * 4, -164 + i * 2, 3, 10 - i);
  }
  skeletonBone(0, -205, 0, -103, 8);
  polygon("#bfb08c", [-28, -185, -11, -192, 3, -185, 15, -190, 33, -186, 30, -178, 15, -179, 2, -174, -14, -181, -29, -177]);
  for (let i = 0; i < 4; i++) {
    const y = -177 + i * 12;
    const r = 29 - i * 4;
    polygon("#f3ddb0", [-r, y - 5, -r + 7, y + 3, -9, y + 7, 9, y + 7, r - 7, y + 3, r, y - 4,
      r, y + 6, r - 9, y + 11, 4, y + 13, -5, y + 13, -r + 7, y + 10, -r, y + 5]);
  }
  polygon("#d9c89d", [-26, -115, -11, -112, -5, -105, 6, -105, 12, -111, 26, -113, 24, -98,
    16, -91, 6, -93, 0, -87, -7, -94, -18, -92, -25, -101]);
  ctx.fillStyle = "#79685a";
  ctx.fillRect(-17, -105, 9, 5);
  ctx.fillRect(8, -105, 9, 5);
  pixelGlyph(boneGlyph, { o: "#413a3b", a: "#ece2ae", w: "#fff7da", d: "#5b5148" }, -29, -257, 4.5);
  ctx.restore();
}

function drawInflatedIgor({ bodyX, y, width, growth }) {
  const { t, face } = fatality;
  const { start, switchPose } = inflationFinisher;
  const change = smooth(progress(t, start + .07, switchPose));
  const height = mix(fighters[4].height, 414, growth);
  const floor = y + growth * 30;
  finisherShadow(bodyX, width * .39);
  const giant = inflatedIgor.complete && inflatedIgor.naturalWidth ? inflatedIgor : attackSprites[4].burger;
  const draw = (image, alpha) => {
    if (!image.complete || !image.naturalWidth || alpha <= 0) return;
    const stretch = width * image.naturalHeight / (height * image.naturalWidth);
    paintFinisherSprite(image, image, { x: bodyX, y: floor, face, height, stretch, alpha });
  };
  draw(sprites[4], 1 - change);
  draw(giant, change);
}

function drawRosterFatality({ x, y, targetX, taxiX }) {
  const { hero, t, face, loser } = fatality;
  if (hero === 2) {
    const boarding = progress(t, taxiFinisher.arrive - .06, taxiFinisher.board);
    if (boarding < 1) {
      finisherShadow(x, 100, .54 * (1 - boarding));
      const pose = boarding ? "mipsh-retro-board" : "mipsh-retro-call";
      paintFinisherSprite(t < .43 ? sprites[2] : extraPoses[pose], sprites[2], {
        x: mix(x, taxiX + face * 9, boarding), y: y - 53 * boarding, face, height: boarding ? 199 : 250, alpha: 1 - boarding,
      });
    }
    if (t > .47 && t < taxiFinisher.exit) {
      drawTaxi(taxiX, face, t < taxiFinisher.arrive - .08 || t > taxiFinisher.board);
    }
    if (t >= taxiFinisher.hit && t < taxiFinisher.hit + .68) {
      const p = progress(t, taxiFinisher.hit, taxiFinisher.hit + .68);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      const impactX = finisherLayout().crashX + face * 212;
      glint(impactX - face * 33, ground - 146, 104 * (1 - p), "#ffdc7f");
      ctx.fillStyle = "#ffeda9";
      ctx.font = '27px "Press Start 2P", monospace';
      ctx.textAlign = "center";
      ctx.fillText("−30", impactX, ground - 171 - p * 123);
      ctx.restore();
    }
    return;
  }
  if (hero === 4) {
    const flash = progress(t, inflationFinisher.impact, inflationFinisher.impact + .27);
    if (t >= inflationFinisher.impact && flash < 1) {
      ctx.save();
      ctx.globalAlpha = 1 - flash;
      glint(fatality.wallX - face * 30, ground - 167, 107 * (1 - flash * .28), "#fff0ca");
      ctx.restore();
    }
    return;
  }
  const dropped = t >= bagFinisher.place;
  const closed = t >= bagFinisher.close;
  const pose = closed ? "abdullin-retro-close" : "abdullin-retro-open";
  finisherShadow(x, 95);
  paintFinisherSprite(dropped ? extraPoses[pose] : sprites[3], sprites[3], { x, y, face, height: dropped ? 261 : 335 });
  const bones = smooth(progress(t, bagFinisher.bones - .24, bagFinisher.bones + .34));
  if (bones) drawSkeleton(targetX, fighters[loser].height * .89, bones, progress(t, bagFinisher.fall, bagFinisher.land));
  drawTrashStream(x + face * 10, t, face);
}
