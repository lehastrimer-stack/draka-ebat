"use strict";

const lekhaFinish = {
  distance: 540, drops: [.73, 1.03], beats: [1.32, 1.72, 2.12, 2.52, 2.82, 3.12, 3.32, 3.52],
  blast: 3.93, end: 5.32,
};

function playLekhaFinish(crossed) {
  for (const drop of lekhaFinish.drops) {
    if (!crossed(drop)) continue;
    noiseHit(.17, .15, 710);
    tone(116, 34, .27, "triangle", .22);
  }
  lekhaFinish.beats.forEach((time, i) => {
    if (!crossed(time)) return;
    const bass = lekhaBass[i];
    tone(148, 42, .16, "sine", .23);
    tone(bass, bass * .98, .21, "triangle", .23);
    tone(bass * (i < 4 ? 4 : 8), bass * 4, .14, "square", .05);
    noiseHit(.065, .065, i % 2 ? 1850 : 680);
  });
  if (crossed(lekhaFinish.blast)) {
    tone(122, 29, .72, "sine", .27);
    tone(196, 38, .48, "triangle", .18);
    noiseHit(.32, .22, 1750);
    noiseHit(.13, .12, 650, .17);
  }
}

// Neck and silhouette in idle sprite coordinates (height 200, origin at top centre).
// Cut around raised fists, the backpack and the collar rather than across the torso.
const bassHeads = [
  [37, [-12,0, 34,0, 34,37, 3,37, -10,30]],
  [56, [-30,0, 44,0, 44,56, 1,56, -4,46, -26,37]],
  [55, [-10,0, 48,0, 48,55, 21,55, 0,38]],
  [39, [14,0, 65,0, 65,39, 27,39, 18,27]],
  [46, [-25,0, 35,0, 35,39, 21,46, -3,41, -21,33]],
  [40, [-7,0, 37,0, 37,40, 11,40, -2,30]],
  [34, [-22,0, 20,0, 20,27, 8,34, -18,33]],
  [55, [-53,0, 6,0, 6,55, -19,55, -44,48]],
  [51, [-31,0, 23,0, 23,51, -4,51, -25,36]],
  [96, [-36,0, 35,0, 35,96, -32,96]],
];

function bassHeadPosition() {
  const { loser, face } = fatality;
  const [neck, outline] = bassHeads[loser];
  const scale = fighters[loser].height / 200;
  return { dx: -face * (outline[0] + outline[2]) * .5 * scale, dy: (neck / 2 - 200) * scale };
}

function cueLekhaFinish(crossed, { x, targetX }) {
  playLekhaFinish(crossed);
  lekhaFinish.drops.forEach((time, i) => {
    if (!crossed(time)) return;
    shake = 13;
    burst(x + fatality.face * (i ? 183 : -183), ground, "#aea4b9", 30, 240);
  });
  if (lekhaFinish.beats.some(crossed)) shake = 6;
  if (crossed(lekhaFinish.blast)) {
    shake = 22;
    const { dx, dy } = bassHeadPosition();
    burst(targetX + dx, ground + dy, "#ff3459", 58, 510);
    burst(targetX + dx, ground + dy, "#900e3e", 46, 395);
    burst(targetX + dx, ground + dy, "#ffd2a9", 16, 320);
  }
}

// A 45° turn projects both the front and side by cos(45°).
const cabinetProjection = Math.SQRT1_2;
const cabinetDepth = 96;
function drawBassCabinet(x, age, power, accent) {
  if (age < -.49) return;
  const fall = progress(age, -.49, 0);
  const bounce = Math.sin(progress(age, 0, .16) * Math.PI) * 13;
  finisherShadow(x, 87, .48 * fall);
  ctx.save();
  ctx.translate(x, ground - 570 * (1 - fall * fall) - bounce);
  const rect = (color, x, y, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  ctx.scale(fatality.face, 1);
  ctx.translate(cabinetDepth * cabinetProjection / 2, 0);
  const front = 84 * cabinetProjection;
  const depth = cabinetDepth * cabinetProjection;
  polygon("#393450", [-front,-349, front,-363, front-depth,-372, -front-depth,-358]);
  ctx.save();
  ctx.translate(-front, 7);
  ctx.transform(cabinetProjection, .09, 0, 1, 0, 0);
  rect("#090917", -cabinetDepth,-356,cabinetDepth,356);
  rect("#28253f", -91,-351,87,344);
  rect("#15132b", -85,-345,78,331);
  for (const top of [-356,-30]) {
    rect("#665e81", -96,top,96,7);
    rect("#514968", -96,top,10,19);
    rect("#514968", -12,top,12,19);
  }
  for (const top of [-314,-94]) {
    for (let j = 0; j < 5; j++) rect("#07081a", -74,top+j*9,54,5);
  }
  rect("#37334f", -76,-212,58,66);
  rect("#090917", -70,-206,46,54);
  rect("#716887", -70,-181,46,8);
  rect(accent, -70,-181,46,2);
  ctx.restore();
  ctx.transform(cabinetProjection, -7/84, 0, 1, 0, 0);
  rect("#090917", -84,-356,168,356);
  rect("#544e76", -79,-352,158,343);
  rect("#24213c", -75,-346,150,334);
  rect("#100e21", -69,-341,138,322);
  for (const side of [-1, 1]) {
    for (const top of [-356,-30]) {
      rect("#a79cb9", side * 72 - 10,top,20,7);
      rect("#746988", side * 78 - 4,top,8,19);
    }
    rect(accent, side * 76 - 2,-320,4,270);
  }
  for (const y of [-264,-98]) {
    ctx.save();
    ctx.translate(0, y);
    ctx.scale(1 + .075 * power, 1 + .075 * power);
    for (const [r, color] of [[66,"#504969"],[62,"#090918"],[56,accent],[52,"#201936"],
      [46,"#403255"],[39,"#33244a"],[33,"#231b38"],[25,"#100e23"],[19,accent],[15,"#191732"]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    rect("#fcdbff", -10,-10,11,4);
    ctx.globalAlpha = power * .38;
    rect(accent, -11,-11,22,22);
    ctx.restore();
  }
  for (let i = 0; i < 13; i++) {
    const lit = Math.abs(i - 6) < 1 + 6 * power;
    rect(lit ? accent : "#393353", -57 + i * 9,-187,6,11);
  }
  ctx.restore();
}

function drawBassVictim(x, y, hits, power) {
  const { t, loser, face } = fatality;
  const image = sprites[loser];
  if (!image.naturalWidth) return;
  const h = fighters[loser].height;
  const w = h * image.naturalWidth / image.naturalHeight;
  const [, outline] = bassHeads[loser];
  const { dx, dy } = bassHeadPosition();
  const headX = -face * dx;
  const mask = new Path2D();
  mask.moveTo(outline[0] * h / 200, -h);
  for (let i = 2; i < outline.length; i += 2) {
    mask.lineTo(outline[i] * h / 200, outline[i+1] * h / 200 - h);
  }
  mask.closePath();
  const age = t - lekhaFinish.blast;
  const fall = progress(age, .12, .77);
  finisherShadow(x, 88);
  ctx.save();
  ctx.translate(x + face * 9 * power, y - fall * fall * w * .38);
  ctx.scale(-face, 1);
  ctx.rotate(fall ** 2 * Math.PI / 2);
  ctx.save();
  const body = new Path2D(mask);
  body.rect(-w/2, -h, w, h);
  ctx.clip(body, "evenodd");
  ctx.drawImage(image, -w/2,-h,w,h);
  ctx.restore();
  if (age < 0) {
    const pressure = hits / lekhaFinish.beats.length;
    const neckY = (bassHeads[loser][0] - 200) * h / 200;
    ctx.translate(headX, neckY);
    ctx.scale(1 - .76 * pressure - .1 * power, 1 + .12 * pressure + .04 * power);
    ctx.translate(-headX, -neckY);
    ctx.clip(mask);
    ctx.drawImage(image, -w/2,-h,w,h);
  } else if (age < .48) {
    const p = age / .48;
    ctx.translate(headX, dy);
    for (let i = 0; i < 64; i++) {
      const angle = i * 2.4;
      const d = (46 + i % 9 * 17) * Math.sqrt(p);
      const s = 6 * Math.ceil((1 - p) * (3 + i % 5));
      ctx.fillStyle = ["#730e39","#e31e52","#ff4a59","#ffbac4"][i % 4];
      ctx.fillRect(Math.round(Math.cos(angle)*d/6)*6-s/2, Math.round((Math.sin(angle)*d + 96*p*p)/6)*6-s/2, s, s);
    }
  }
  ctx.restore();
}

function drawLekhaFinish({ x, y, targetX, targetY }) {
  const { face, t } = fatality;
  const { beats, drops, blast } = lekhaFinish;
  const hits = beats.filter(time => t >= time).length;
  const last = t >= blast ? blast : beats[hits - 1];
  const power = last ? 1 - progress(t - last, 0, .22) : 0;
  const speaker = x + face * 183;
  drawBassCabinet(x - face * 183, t - drops[0], power, "#ff60b9");
  drawBassCabinet(speaker, t - drops[1], power, "#54efff");
  drawBassVictim(targetX, targetY, hits, power);
  finisherShadow(x, 84);
  const playing = t >= drops[1];
  paintFinisherSprite(playing ? attackSprites[6]["beat-salad"] : sprites[6], sprites[6], {
    x, y, face, height: 292, anchor: playing ? .37 : .5, tall: 1 - .035 * power, tilt: .04 * power,
  });
  if (!last || t - last > .34) return;
  const p = (t - last) / .34;
  ctx.save();
  ctx.translate(speaker + face * cabinetDepth * cabinetProjection / 2, ground - 238);
  ctx.scale(face, 1);
  ctx.globalAlpha = 1 - p;
  for (let i = 0; i < 3; i++) {
    const r = 65 + p * 275 + i * 31;
    ctx.strokeStyle = ["#63efff","#fff7ff","#da85ff"][i];
    ctx.lineWidth = t >= blast ? 15 : 7;
    ctx.beginPath();
    ctx.arc(0, 0, r, -.48, .48);
    ctx.stroke();
  }
  ctx.restore();
}
