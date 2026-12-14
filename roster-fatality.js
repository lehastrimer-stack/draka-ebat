"use strict";

const taxiFinisher = { arrive: 1.65, board: 2.12, hit: 2.79, exit: 4.54, end: 5.28 };
const taxiReactionTime = 3.06;
const bagFinisher = { place: .90, open: 1.39, bones: 3.37, close: 4.16, fall: 6.09, land: 6.66, end: 7.24 };
const burgerFinisher = { launch: .68, rain: 1.15, drop: 2.55, impact: 3.20, end: 5.44 };
const inflatedIgor = new Image();
inflatedIgor.src = "assets/igor-fatality-inflated.png";

function rosterFinisherLayout({ x, y, before, beforeY, waitingX, approach }) {
  const { t, hero, face } = fatality;
  if (hero === 4) {
    const { launch, rain, drop, impact } = burgerFinisher;
    const rise = progress(t, launch, rain + .30);
    const fall = progress(t, drop, impact);
    const crush = smooth(progress(t, impact - .035, impact + .13));
    return {
      x, y, targetX: before, targetY: beforeY, size: 1, tilt: 0,
      targetTall: mix(1, .055, crush), targetStretch: mix(1, 2.12, crush),
      slamX: mix(x, before - face * 72, smooth(rise)),
      slamY: y - 740 * (1 - (1 - rise) ** 2) * (1 - fall ** 1.82),
      fall,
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

function taxiDepartureLayout(x, y, targetX, targetY) {
  const { t, face, readyX } = fatality;
  const { arrive, board, exit } = taxiFinisher;
  const pickup = x - face * 47;
  const entrance = readyX - face * (viewWidth + 270);
  const destination = targetX + face * (viewWidth + 330 + Math.max(0, (readyX - targetX) * face));
  const taxiX = t < arrive ? mix(entrance, pickup, 1 - (1 - progress(t, .47, arrive)) ** 1.48)
    : mix(pickup, destination, progress(t, board, exit) ** 1.44);
  return { x, y, taxiX, targetX, targetY };
}

function taxiFocus({ x, y, taxiX, targetX, targetY, crashX }) {
  const { t, face } = fatality;
  const anchor = (position) => clamp(position, wall, arenaWidth - wall);
  if (!fatality.taxiCrash) {
    const watchOpponent = smooth(progress(t, taxiFinisher.board, taxiReactionTime + .45));
    return [{ x: anchor(mix(x, targetX, watchOpponent)), y: 0 }, { x: targetX, y: ground - targetY }];
  }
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
    if (!fatality.taxiCrash && crossed(taxiReactionTime)) arcadeVocal([436, 559, 298], .10);
    if (fatality.taxiCrash && crossed(taxiFinisher.hit)) {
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
      burst(targetX, ground - 12, "#e5d5ad", 26, 160);
      arcadeVocal([323, 191, 263, 138], .073);
      shake = 4;
    }
  } else {
    if (crossed(burgerFinisher.launch)) tone(55, 620, .50, "triangle", .13);
    if (crossed(burgerFinisher.rain)) {
      for (let i = 0; i < 7; i++) tone(480 - i * 41, 183, .15, "square", .024, i * .15);
    }
    if (crossed(burgerFinisher.drop)) tone(460, 92, .58, "sawtooth", .082);
    if (crossed(burgerFinisher.impact)) {
      burst(targetX, ground - 8, "#a0948c", 47, 510);
      burst(targetX, ground - 12, "#544647", 34, 680);
      burst(targetX, ground - 6, "#e1c19b", 29, 390);
      shake = 26;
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
  ctx.font = '12px "Squad Pixel OT", monospace';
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
  if (t <= open + .07 || t >= close + .76) return;
  const surge = smooth(progress(t, open + .07, open + .93));
  const retreat = smooth(progress(t, close, close + .76));
  const bagScreenX = viewWidth / 2 + (readyX + face * 10 - camera.x) * camera.zoom;
  const x = face > 0 ? bagScreenX : viewWidth - bagScreenX;
  const y = camera.groundY - 99 * camera.zoom;
  const length = Math.max(12, (viewWidth - x + 112) * surge);
  ctx.save();
  if (face < 0) {
    ctx.translate(viewWidth, 0);
    ctx.scale(-1, 1);
  }
  ctx.globalAlpha = 1 - retreat;
  for (let i = 0; i < 315; i++) {
    const drift = (i * .618033988 + t * (.66 + i % 7 * .085)) % 1;
    const cross = (i * .414213562) % 1;
    const distance = length * drift;
    const wave = .85 + Math.sin(drift * 15 - t * 9) * .15 + Math.cos(i * 11.6 + t * 2) * .14;
    const spread = distance * wave * (1 - retreat * .55);
    const px = x + distance + Math.sin(i * 17 + t * 7) * Math.min(20, distance * .25);
    const py = y + spread * (cross * 1.56 - .88) + Math.sin(t * 12 - drift * 13) * Math.min(45, distance * .22);
    const scale = (.16 + drift * 1.07) * (.75 + i % 6 * .16);
    if (px > viewWidth + 36 || py < -36 || py > viewHeight + 36) continue;
    if (i % 7 <= 2 && drift > .20) {
      const size = (21 + i % 6 * 6) * scale;
      polygon(["#594447", "#75604d", "#8b7465"][i % 3],
        [px - size, py, px - size * .6, py - size * .52, px + size * .42, py - size * .57,
          px + size, py - size * .05, px + size * .58, py + size * .44, px - size * .55, py + size * .46]);
    } else if (i % 4) {
      drawLoot(lootItems[(i * 3 + Math.floor(i / 7)) % lootItems.length], px, py, i + t * (i % 2 ? 9 : -10), scale);
    } else {
      ctx.fillStyle = ["#b18463", "#776d64", "#aa9092"][Math.floor(i / 4) % 3];
      ctx.fillRect(px, py, 18 * scale, 7 * scale);
      ctx.fillRect(px + 5 * scale, py - 4 * scale, 6 * scale, 4 * scale);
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
  ctx.scale(height / 260, height / 260);
  ctx.globalAlpha = appearance;
  if (fall > 0) {
    const segments = [
      [-17,-96,-35,-54], [-35,-54,-35,-9], [17,-96,30,-49], [30,-49,46,-7],
      [-31,-181,-53,-145], [-53,-145,-62,-120], [31,-181,50,-144], [50,-144,67,-153],
      [0,-201,0,-103], [-26,-112,28,-108], [-25,-174,25,-169], [-21,-153,23,-147],
    ];
    segments.forEach(([ax, ay, bx, by], i) => {
      const p = progress(fall, i % 4 * .035, .96);
      const boneLength = Math.hypot(bx - ax, by - ay);
      const spread = Math.sin(i * 7.12) * 91;
      const px = mix(ax, spread - boneLength * .37, smooth(p));
      const py = mix(ay, -8 - i % 4 * 7, p ** 1.6) - Math.sin(Math.PI * p) * (i % 3 * 28);
      const angle = mix(Math.atan2(by - ay, bx - ax), Math.sin(i * 2.67) * .26, p);
      skeletonBone(px, py, px + Math.cos(angle) * boneLength, py + Math.sin(angle) * boneLength, i > 7 ? 8 : 10);
    });
    const skullY = mix(-257, -95, fall ** 1.60);
    pixelGlyph(boneGlyph, { o: "#413a3b", a: "#ece2ae", w: "#fff7da", d: "#5b5148" }, -29 + Math.sin(Math.PI * fall) * 27, skullY, 4.5);
    ctx.restore();
    return;
  }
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

function drawBurgerRain(targetX) {
  const { t } = fatality;
  const season = t - burgerFinisher.rain;
  if (season < 0 || season > 2.64) return;
  for (let i = 0; i < 37; i++) {
    const age = season - i * .043;
    const flyTime = .75 + i % 6 * .041;
    if (age < 0 || age > flyTime + .17) continue;
    const lane = (i * .618034) % 1 - .5;
    const x = targetX + lane * 1180 + age * (i % 2 ? 47 : -47);
    const y = mix(-540, ground - 23, Math.min(1, age / flyTime) ** 1.5);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((i % 2 ? 1 : -1) * (i * .87 + age * 4.1));
    ctx.scale(.68 + i % 5 * .14, .68 + i % 5 * .14);
    ctx.globalAlpha = 1 - progress(age, flyTime, flyTime + .17);
    polygon("#382521", [-32, 9, -35, -8, -27, -20, -14, -27, 14, -27, 27, -20, 35, -8, 32, 9, 25, 20, -25, 20]);
    polygon("#df8f38", [-29, -7, -23, -18, -12, -23, 12, -23, 23, -18, 29, -7]);
    polygon("#f3ba5c", [-22, -13, -12, -21, 12, -21, 22, -16, 11, -16, 6, -12, -11, -12]);
    polygon("#90ba58", [-30, -5, 30, -5, 30, 0, 17, 4, 8, 1, -6, 4, -15, 0, -30, 3]);
    ctx.fillStyle = "#973c42"; ctx.fillRect(-28, 4, 56, 6);
    polygon("#ffcc52", [-20, 3, 5, 3, -2, 11]);
    polygon("#df8f38", [-28, 11, 28, 11, 22, 16, -22, 16]);
    ctx.fillStyle = "#ffe4a3";
    for (const [seedX, seedY] of [[-13, -17], [-3, -21], [10, -16], [19, -12]]) ctx.fillRect(seedX, seedY, 4, 2);
    ctx.restore();
  }
}

function drawSlamCracks(x) {
  const { t } = fatality;
  if (t < burgerFinisher.impact) return;
  const spread = .16 + .84 * smooth(progress(t, burgerFinisher.impact, burgerFinisher.impact + .32));
  const reach = 660 * spread;
  ctx.save();
  ctx.translate(x, ground);
  polygon("#33262a", [-92, 0, -45, -12, -12, -5, 43, -14, 86, 2, 64, 18, 12, 27, -39, 20]);
  for (let i = 0; i < 17; i++) {
    const slope = (i * .618034) % 1;
    const dx = (i % 2 ? -1 : 1) * reach * (.32 + slope * .68);
    const dy = (13 + (i * 37) % 114) * spread;
    const k = 1 + i % 6;
    polygon("#302631", [
      0, 4, dx * .22, dy * .41, dx * .40, dy * .33, dx * .64, dy * .72, dx, dy,
      dx * .63, dy * .77 + k, dx * .38, dy * .40 + k, dx * .22, dy * .48 + k,
    ]);
    polygon("#d1a88899", [dx * .23, dy * .48 + k, dx * .37, dy * .40 + k,
      dx * .64, dy * .77 + k, dx * .63, dy * .80 + k, dx * .37, dy * .48 + k]);
    polygon("#47353b", [dx * .60, dy * .70, dx * .71, dy * .42, dx * .81, dy * .32,
      dx * .73, dy * .48, dx * .64, dy * .76]);
  }
  ctx.restore();
}

function drawBurgerSlam({ slamX, slamY, fall, targetX }) {
  const { t, face } = fatality;
  const giant = inflatedIgor.complete && inflatedIgor.naturalWidth ? inflatedIgor : attackSprites[4].burger;
  const body = t < burgerFinisher.rain ? sprites[4] : giant;
  const airborne = Math.max(0, ground - slamY);
  finisherShadow(slamX, mix(95, 155, fall), .55 - Math.min(.38, airborne / 1300));
  const impact = progress(t, burgerFinisher.impact, burgerFinisher.impact + .31);
  const landing = t >= burgerFinisher.impact ? Math.sin(Math.PI * impact) : 0;
  paintFinisherSprite(body, sprites[4], {
    x: slamX, y: slamY - landing * 22, face, height: body === giant ? 344 : fighters[4].height,
    tall: 1 - landing * .17, stretch: 1 + landing * .14,
  });
  if (t >= burgerFinisher.impact && impact < 1) {
    ctx.save();
    ctx.globalAlpha = 1 - impact;
    glint(targetX, ground, 140 * (1 - impact * .28), "#fff0ca");
    ctx.restore();
  }
}

function drawTaxiBoarding({ x, y, taxiX }) {
  const { t, face } = fatality;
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
}

function drawTaxiDeparture(layout) {
  drawTaxiBoarding(layout);
  const { t, face, loser } = fatality;
  const { taxiX, targetX, targetY } = layout;
  const look = Math.sign(taxiX - targetX) || -face;
  const height = fighters[loser].height;
  const reaction = smooth(progress(t, taxiReactionTime - .17, taxiReactionTime + .35));
  finisherShadow(targetX, 89);
  paintFinisherSprite(sprites[loser], sprites[loser], {
    x: targetX, y: targetY, face: look, height, tilt: Math.sin(t * 11) * .028 * reaction,
  });
  if (!reaction) return;
  const float = Math.sin(t * 4) * 5;
  const y = targetY - height - 23 + float;
  ctx.save();
  ctx.globalAlpha = reaction;
  ctx.fillStyle = "#261732";
  ctx.fillRect(targetX - 45, y - 35, 90, 43);
  ctx.fillStyle = "#eeb5fa";
  ctx.fillRect(targetX - 41, y - 32, 82, 36);
  ctx.fillStyle = "#35213e";
  ctx.font = '23px "Squad Pixel OT", monospace';
  ctx.textAlign = "center";
  ctx.fillText("???", targetX, y - 5);
  ctx.restore();
}

function drawRosterFatality(layout) {
  const { x, y, targetX, crashX } = layout;
  const { hero, t, face, loser } = fatality;
  if (hero === 2) {
    drawTaxiBoarding(layout);
    if (t >= taxiFinisher.hit && t < taxiFinisher.hit + .68) {
      const p = progress(t, taxiFinisher.hit, taxiFinisher.hit + .68);
      ctx.save();
      ctx.globalAlpha = 1 - p;
      const impactX = crashX + face * 212;
      glint(impactX - face * 33, ground - 146, 104 * (1 - p), "#ffdc7f");
      ctx.fillStyle = "#ffeda9";
      ctx.font = '27px "Squad Pixel OT", monospace';
      ctx.textAlign = "center";
      ctx.fillText("−30", impactX, ground - 171 - p * 123);
      ctx.restore();
    }
    return;
  }
  if (hero === 4) {
    drawBurgerSlam(layout);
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
