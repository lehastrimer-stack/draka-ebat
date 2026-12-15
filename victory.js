"use strict";

const victorySprites = ["bashik", "goshan", null, "abdullin", "igor"].map((name) => {
  if (!name) return null;
  const image = new Image();
  image.src = "assets/victory-" + name + ".png" + (name === "abdullin" ? "?v=7" : "");
  return image;
});
const victoryLengths = [3, 3.25, 0, 3.15, 3.35, 3.2, 0, 0, 0, 3.55];

function updateVictory(dt) {
  const { hero, readyX, face } = fatality;
  const before = fatality.victoryTime;
  const t = fatality.victoryTime = Math.min(victoryLengths[hero], before + dt);
  const crossed = (cue) => before < cue && t >= cue;
  if (hero === 9) cueDuoCelebration(crossed);
  if (hero === 0 && [.19, 1.03, 1.85].some(crossed)) {
    arcadeVocal([790, 1060, 930, 1350, 1130], .065);
    burst(readyX, ground - 12, "#ffd090", 11, 155);
  }
  if (hero === 1 && [.25, .75, 1.25, 1.75, 2.25, 2.70].some(crossed)) {
    tone(214, 121, .19, "triangle", .095);
    burst(readyX + face * 24, ground - 247, "#ffe291", 12, 118);
    burst(readyX, ground - 264, "#fff5c8", 8, 151);
  }
  if ((hero === 3 || hero === 4) && [.42, 1.08, 1.75, 2.42].some(crossed)) {
    const height = hero === 3 ? 261 : 211;
    for (const color of ["#f4cb70", "#c99b4c", "#e7ee8c"]) burst(readyX + face * 69, ground - height, color, 9, 190);
    tone(355, 88, .11, "triangle", .12);
    noiseHit(.10, .086, 770);
    if (hero === 4) {
      burst(readyX, ground - 127, "#ffc187", 12, 159);
      shake = Math.max(shake, 5);
      tone(130, 53, .16, "triangle", .13, .20);
    }
  }
  if (hero === 5 && [.39, .87, 1.33, 1.80, 2.29].some(crossed)) tone(171, 82, .10, "triangle", .055);
  if (t >= victoryLengths[hero]) showMatchEnd();
}

function drawVictory(layout) {
  const { hero, face, victoryTime: t } = fatality;
  const { x, targetX } = layout;
  if (hero === 0) drawWindFinish(layout);
  if (hero === 1) drawGasAndSkull(layout);
  if (hero === 3) drawSkeleton(targetX, fighters[fatality.loser].height * .89, 1, 1);
  if (hero === 5) {
    drawArtemFatality(layout);
    const travel = smooth(progress(t, .21, 2.98));
    const position = x - face * travel * (viewWidth / camera.zoom + 185);
    const pose = walkCycle[Math.floor(t * 8) % walkCycle.length];
    finisherShadow(position, 74);
    paintFinisherSprite(locomotion[5][pose], sprites[5], { x: position, y: ground, face: -face, height: fighters[5].height });
    return;
  }
  const bashikBounce = (t / .88) % 1;
  const jump = hero === 0 ? Math.sin(Math.PI * bashikBounce) * 154 * (1 - progress(t, 2.64, 3)) : 0;
  const flip = hero === 0 && t < 2.64 && !reduceMotion.matches ? smooth(progress(bashikBounce, .10, .90)) * Math.PI * 2 : 0;
  const pulse = hero === 0 ? Math.sin(t * 12) : Math.sin(t * (hero === 1 ? 13 : 10));
  const reaching = hero === 3 && t < .32;
  const height = hero === 3 ? 315 : hero === 0 ? 249 : fighters[hero].height;
  finisherShadow(x, 86 - jump * .25);
  paintFinisherSprite(reaching ? attackSprites[3].loot : victorySprites[hero], sprites[hero], {
    x, y: ground - jump, face, height, tilt: flip + pulse * (hero === 1 ? .052 : .032), pivot: hero === 0 ? .50 : 0,
    tall: 1 + .021 * pulse, stretch: 1 - .020 * pulse,
  });
  if (hero === 4) {
    const smack = (t / .66) % 1;
    if (smack > .61 && smack < .83) glint(x + face * 38, ground - 131, (1 - smack) * 114, "#ffe1aa");
  }
}
