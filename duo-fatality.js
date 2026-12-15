"use strict";

const duoFinishArt = new Image();
duoFinishArt.src = "assets/duo-finish.png";
const duoFinishFrames = {
  crunch: [111, 7, 296, 494, 145],
  drink: [571, 7, 326, 494, 156],
  sad: [1083, 15, 308, 486, 124],
  miniCrunch: [150, 515, 226, 497, 109],
  miniDrink: [602, 522, 259, 490, 114],
  slap: [989, 529, 477, 481, 191],
};
const duoFinish = { throw: .86, bite: 1.35, clean: 3.47, run: 3.82, land: 4.43, end: 4.65, slap: 3.12, soloEnd: 4.45 };

function duoFinishLayout(x, y, targetX, targetY) {
  if (fatality.solo) {
    const approach = smooth(progress(fatality.t, .66, duoFinish.slap - .3));
    x = mix(x, targetX - fatality.face * 169, approach);
  }
  return { x, y, targetX, targetY };
}

function cueDuoFinish(crossed, { targetX }) {
  const height = fighters[fatality.loser].height;
  if (fatality.solo) {
    if ([.94, 1.34, 1.74, 2.14, 2.54].some(crossed)) tone(85, 40, .15, "triangle", .14);
    if (crossed(duoFinish.slap)) {
      shake = 22;
      noiseHit(.23, .23, 1400);
      tone(184, 34, .27, "triangle", .25);
      burst(targetX, ground - height * .86, "#f42139", 55, 520);
      burst(targetX, ground - height * .86, "#690e26", 35, 430);
    }
    return;
  }
  if (crossed(duoFinish.land)) {
    noiseHit(.12, .10, 1850);
    tone(235, 88, .09, "triangle", .08);
  }
  if (crossed(duoFinish.throw)) arcadeVocal([456, 712, 1040, 866], .075);
  for (let i = 0; i < 12; i++) {
    if (!crossed(duoFinish.bite + i * .18)) continue;
    const y = ground - height * (1 - i / 12);
    shake = 5;
    burst(targetX, y, "#db2738", 14, 202);
    burst(targetX, y, "#ffe4bb", 5, 135);
    noiseHit(.085, .12, 1180);
    tone(214 + i % 3 * 63, 74, .09, "square", .05);
  }
}

function paintDuoFinishFrame(name, x, y, face, height, tilt = 0) {
  if (!duoFinishArt.naturalWidth) return;
  const [sx, sy, width, h, anchor] = duoFinishFrames[name];
  const scale = height / h;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.rotate(tilt);
  ctx.drawImage(duoFinishArt, sx, sy, width, h, -anchor * scale, -height, width * scale, height);
  ctx.restore();
}

function drawDuoVictim({ targetX, targetY }) {
  const { loser, t, face, solo } = fatality;
  const height = fighters[loser].height;
  const hit = solo && t >= duoFinish.slap;
  const eaten = solo ? 0 : progress(t, duoFinish.bite, duoFinish.clean);
  const fall = smooth(progress(t, duoFinish.slap + .15, duoFinish.slap + .84));
  const top = targetY - height;
  const neck = loser === 9 ? .48 : loser === 7 ? .34 : .29;
  const cut = hit ? top + height * neck : top + height * eaten;
  if (eaten === 1) {
    drawSkeleton(targetX, height, 1, progress(t, duoFinish.run, duoFinish.land));
    return;
  }
  if (eaten > 0) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(targetX - 160, top, 320, height * eaten);
    ctx.clip();
    drawSkeleton(targetX, height, 1, 0);
    ctx.restore();
  }
  finisherShadow(targetX, 83);
  ctx.save();
  ctx.translate(targetX, targetY);
  if (hit) ctx.rotate(face * fall * Math.PI / 2);
  ctx.beginPath();
  for (let col = -15; col < 15; col++) {
    const offset = hit || eaten ? Math.sin(col * 14) * 7 : 0;
    ctx.rect(col * 12, cut - targetY + offset, 12, height + 12);
  }
  ctx.clip();
  paintFinisherSprite(sprites[loser], sprites[loser], { x: 0, y: 0, face: -face, height });
  ctx.restore();
  if (hit) {
    const age = t - duoFinish.slap;
    for (let i = 0; i < 22; i++) {
      const px = targetX + face * age * (125 + 290 * Math.cos(i * 3.8));
      const py = Math.min(ground - 4, top + 36 - age * (90 + Math.sin(i * 2.4) * 240) + 580 * age * age);
      ctx.fillStyle = i % 3 ? "#ad1231" : "#521027";
      ctx.fillRect(px, py, 12 + i % 5 * 2, 10);
      ctx.fillStyle = "#ff4851";
      ctx.fillRect(px + 2, py, 8, 5);
    }
  }
}

function drawDuoFatality(layout) {
  const { t, solo, face, winner, loser, victoryTime } = fatality;
  const { x, y, targetX, targetY } = layout;
  drawDuoVictim(layout);
  finisherShadow(x, 96);
  if (victoryTime != null) {
    drawDuoCelebration(x, face, victoryTime, solo);
    return;
  }
  if (solo && t >= duoFinish.slap && t < duoFinish.slap + .56) {
    const height = fighters[loser].height;
    const angle = clamp((308 - height) / 450, -.08, .14);
    const reach = 14 * Math.sin(Math.PI * progress(t, duoFinish.slap, duoFinish.slap + .56));
    paintDuoFinishFrame("slap", x + face * (reach - 225 * angle), y - 110 * Math.abs(angle), face, 331, angle);
    return;
  }
  const winding = !solo && t >= .46 && t < duoFinish.throw;
  const walking = solo && t > .66 && t < duoFinish.slap - .3;
  const actor = team[winner];
  const stage = dimasStage(actor.dimasHits);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  if (solo && t >= duoFinish.slap - .3 && t < duoFinish.slap) {
    ctx.drawImage(duoWindup, 464, 51, 406, 370, -164, -324, 356, 324);
  } else if (winding) {
    drawDuoWindup({ move: duoFighter.moves[0], elapsed: t - .46 }, stage);
  } else {
    const released = t >= duoFinish.throw;
    const pose = walking ? "walk-1" : !solo && released && t < 1.25 ? "rider" : null;
    drawDuoBody({ id: 9, dimasHits: actor.dimasHits, dimas: released, walking, stride: ((t - .66) * 1.2) % 1, y: 0 }, pose);
  }
  ctx.restore();
  if (solo || t < duoFinish.throw) return;
  const height = fighters[loser].height;
  const fly = progress(t, duoFinish.throw, duoFinish.bite);
  const bite = progress(t, duoFinish.bite, duoFinish.clean);
  const run = progress(t, duoFinish.run, duoFinish.end);
  ctx.save();
  if (fly < 1) {
    ctx.translate(mix(x - face * 78, targetX - face * 45, fly),
      mix(y - 334, targetY - height + 46, fly) - 48 * Math.sin(Math.PI * fly));
    ctx.scale(face, 1);
    ctx.drawImage(dimasFrame(1, stage), -86, -42, 172, 84);
  } else if (t < duoFinish.run) {
    const side = Math.cos(bite * Math.PI * 6);
    ctx.translate(targetX - face * side * (34 + 13 * Math.sin(t * 35)), targetY - mix(height - 58, 61, bite));
    ctx.scale(side >= 0 ? face : -face, 1);
    ctx.rotate(.18 * Math.sin(t * 35));
    ctx.drawImage(dimasFrame(2, stage), -39, -78, 78, 156);
  } else {
    ctx.translate(mix(targetX - face * 48, x + face * 168, run), ground - Math.abs(Math.sin(run * Math.PI * 5)) * 13);
    ctx.scale(-face, 1);
    ctx.drawImage(dimasFrame(3 + Math.floor(run * 10) % 2, stage), -64, -148, 128, 148);
  }
  ctx.restore();
}

function drawDuoCelebration(x, face, t, solo) {
  if (solo) {
    paintDuoFinishFrame("sad", x, ground, face, 327, -.03 * Math.sin(t * 3));
    return;
  }
  const drinking = t % 1.8 > .88;
  const bounce = Math.abs(Math.sin(t * 7));
  paintDuoFinishFrame(drinking ? "drink" : "crunch", x, ground, face, 340 + 5 * bounce);
  const friendX = x + face * 168;
  finisherShadow(friendX, 46);
  paintDuoFinishFrame(drinking ? "miniDrink" : "miniCrunch", friendX, ground - 12 * bounce, -face, 167);
}

function cueDuoCelebration(crossed) {
  const { solo, face, readyX } = fatality;
  if (!solo && [.17, .58, 1.96, 2.35].some(crossed)) {
    burst(readyX + face * 42, ground - 270, "#ffcb4b", 9, 94);
    burst(readyX + face * 145, ground - 129, "#ffcb4b", 6, 73);
    noiseHit(.105, .09, 2200);
    arcadeVocal([529, 770, 680], .065);
  }
  if ([1.04, 1.44, 2.9, 3.25].some(crossed)) tone(114, 225, .14, "triangle", .12);
  if (solo && crossed(.24)) arcadeVocal([256, 195, 141, 89], .16);
}
